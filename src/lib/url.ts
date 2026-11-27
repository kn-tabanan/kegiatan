export type UrlValidationResult =
  | { ok: true; url: string }
  | { ok: false; error: string };

const EXPLICIT_SCHEME_REGEX = /^([a-zA-Z][a-zA-Z0-9+.-]*):(.*)$/;

export function normalizeAndValidateUrl(raw: string): UrlValidationResult {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, error: 'Link tidak boleh kosong.' };
  }
  if (/\s/.test(trimmed)) {
    return {
      ok: false,
      error: `Link "${trimmed}" mengandung spasi dan tidak valid.`,
    };
  }

  let candidate = trimmed;
  const schemeMatch = trimmed.match(EXPLICIT_SCHEME_REGEX);

  if (schemeMatch) {
    const scheme = schemeMatch[1].toLowerCase();
    const rest = schemeMatch[2];
    if (scheme !== 'http' && scheme !== 'https') {
      return {
        ok: false,
        error: `Skema "${scheme}:" tidak diizinkan. Hanya http:// atau https:// yang diperbolehkan.`,
      };
    }
    if (!rest.startsWith('//')) {
      return {
        ok: false,
        error: `Format link "${trimmed}" tidak valid.`,
      };
    }
    candidate = `${scheme}:${rest}`;
  } else {
    candidate = `https://${trimmed}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        ok: false,
        error: 'Hanya link http:// atau https:// yang diperbolehkan.',
      };
    }

    const host = parsed.hostname;
    const isValidHost =
      host.length >= 3 &&
      host.includes('.') &&
      !host.startsWith('.') &&
      !host.endsWith('.') &&
      !host.includes('..');

    if (!isValidHost) {
      return {
        ok: false,
        error: `Domain pada link "${trimmed}" tidak valid.`,
      };
    }

    return { ok: true, url: parsed.toString() };
  } catch {
    return {
      ok: false,
      error: `Link "${trimmed}" tidak valid.`,
    };
  }
}

export function parseLinksInput(raw: string):
  | { ok: true; links: string[] }
  | { ok: false; error: string } {
  const tokens = raw
    .split(/[\r\n\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  const normalized: string[] = [];
  const seen = new Set<string>();

  for (const token of tokens) {
    const result = normalizeAndValidateUrl(token);
    if (!result.ok) {
      return result;
    }
    if (!seen.has(result.url)) {
      seen.add(result.url);
      normalized.push(result.url);
    }
  }

  return { ok: true, links: normalized };
}

export function getLinkLabel(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase().replace(/^www\./, '');
    if (host === 'drive.google.com') {
      return 'Google Drive';
    }
    if (host === 'photos.google.com' || host === 'photos.app.goo.gl') {
      return 'Google Foto';
    }
    return host;
  } catch {
    return url;
  }
}

export type TextSegment =
  | { type: 'text'; value: string }
  | { type: 'link'; href: string; display: string };

const INLINE_URL_REGEX = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;

export function tokenizeTextWithLinks(text: string): TextSegment[] {
  if (!text) return [];
  const segments: TextSegment[] = [];
  let lastIndex = 0;

  for (const match of text.matchAll(INLINE_URL_REGEX)) {
    const matchIndex = match.index ?? 0;
    let rawUrl = match[0];

    // Strip trailing sentence punctuation unless part of balanced parens
    while (rawUrl.length > 0 && /[.,;:!?)]$/.test(rawUrl)) {
      if (rawUrl.endsWith(')')) {
        const openCount = (rawUrl.match(/\(/g) ?? []).length;
        const closeCount = (rawUrl.match(/\)/g) ?? []).length;
        if (closeCount <= openCount) break;
      }
      rawUrl = rawUrl.slice(0, -1);
    }

    if (matchIndex > lastIndex) {
      segments.push({
        type: 'text',
        value: text.slice(lastIndex, matchIndex),
      });
    }

    const validated = normalizeAndValidateUrl(rawUrl);
    if (validated.ok) {
      segments.push({
        type: 'link',
        href: validated.url,
        display: rawUrl,
      });
    } else {
      segments.push({
        type: 'text',
        value: rawUrl,
      });
    }

    lastIndex = matchIndex + rawUrl.length;
  }

  if (lastIndex < text.length) {
    segments.push({
      type: 'text',
      value: text.slice(lastIndex),
    });
  }

  return segments;
}
