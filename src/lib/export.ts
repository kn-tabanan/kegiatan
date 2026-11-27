import type { Kegiatan, KegiatanInput, TriwulanNumber } from '../types/kegiatan';
import { TRIWULAN_LIST } from '../types/kegiatan';
import { normalizeAndValidateUrl, parseLinksInput } from './url';

const BULAN_INDO = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const BULAN_SINGKAT_INDO = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export function getTodayLocalDate(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return (
    date.getUTCFullYear() === y &&
    date.getUTCMonth() === m - 1 &&
    date.getUTCDate() === d
  );
}

export function getMonthKey(tanggal: string): string {
  return tanggal.slice(0, 7);
}

export function getTriwulanFromDate(tanggal: string): TriwulanNumber | null {
  if (!tanggal || tanggal.length < 7) return null;
  const month = Number(tanggal.slice(5, 7));
  if (Number.isNaN(month) || month < 1 || month > 12) return null;
  if (month <= 3) return 1;
  if (month <= 6) return 2;
  if (month <= 9) return 3;
  return 4;
}

export function formatTriwulanLabel(tanggal: string): string {
  const tw = getTriwulanFromDate(tanggal);
  if (!tw) return '';
  const match = TRIWULAN_LIST.find((item) => item.id === tw);
  return match ? match.label : '';
}

export function formatMonthYearIndo(monthKey: string): string {
  const [yearStr, monthStr] = monthKey.split('-');
  const monthIdx = Number(monthStr) - 1;
  const monthName = BULAN_INDO[monthIdx] ?? monthStr;
  return `${monthName} ${yearStr}`;
}

export function formatTanggalIndo(tanggal: string): string {
  const parts = tanggal.split('-');
  if (parts.length !== 3) return tanggal;
  const [yearStr, monthStr, dayStr] = parts;
  const monthIdx = Number(monthStr) - 1;
  const monthShort = BULAN_SINGKAT_INDO[monthIdx] ?? monthStr;
  return `${Number(dayStr)} ${monthShort} ${yearStr}`;
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r\n/g, '\n');
  if (/[",\n\r]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function exportKegiatanCsv(
  items: Kegiatan[],
  tahunLabel?: string,
  triwulan?: TriwulanNumber | 'all'
): void {
  const headers = [
    'Tanggal',
    'Kegiatan',
    'Kategori',
    'Lokasi',
    'Keterangan',
    'Link dokumentasi',
  ];

  const rows = items.map((item) => [
    item.tanggal,
    item.nama,
    item.kategori ?? '',
    item.lokasi ?? '',
    item.keterangan ?? '',
    item.links.join('\n'),
  ]);

  const csvLines = [headers, ...rows].map((row) =>
    row.map((cell) => escapeCsvCell(cell)).join(',')
  );

  // UTF-8 BOM so Microsoft Excel reads Indonesian characters properly
  const csvContent = '\uFEFF' + csvLines.join('\r\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  const yearSuffix = tahunLabel && tahunLabel !== 'all' ? `-${tahunLabel}` : '';
  const twSuffix = triwulan && triwulan !== 'all' ? `-TW${triwulan}` : '';
  const dateStamp = getTodayLocalDate();
  link.href = url;
  link.setAttribute('download', `catatan-kegiatan${yearSuffix}${twSuffix}-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeTsvCell(value: string): string {
  const normalized = value.replace(/\r\n/g, '\n');
  if (/[\t\n\r"]/.test(normalized)) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function buildKegiatanTsv(items: Kegiatan[]): string {
  const headers = [
    'Tanggal',
    'Kegiatan',
    'Kategori',
    'Lokasi',
    'Keterangan',
    'Link dokumentasi',
  ];

  const rows = items.map((item) => [
    item.tanggal,
    item.nama,
    item.kategori ?? '',
    item.lokasi ?? '',
    item.keterangan ?? '',
    item.links.join('\n'),
  ]);

  return [headers, ...rows]
    .map((row) => row.map((cell) => escapeTsvCell(cell)).join('\t'))
    .join('\n');
}

export function parseImportJson(raw: string):
  | { ok: true; items: KegiatanInput[] }
  | { ok: false; error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      ok: false,
      error: 'Format JSON tidak valid. Periksa kembali tanda kurung dan koma.',
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      ok: false,
      error: 'Data JSON harus berupa array ([ ... ]).',
    };
  }

  if (parsed.length === 0) {
    return {
      ok: false,
      error: 'Array JSON kosong. Masukkan minimal satu kegiatan.',
    };
  }

  if (parsed.length > 500) {
    return {
      ok: false,
      error: 'Maksimal 500 baris per impor untuk menjaga performa.',
    };
  }

  const items: KegiatanInput[] = [];

  for (let i = 0; i < parsed.length; i += 1) {
    const row = parsed[i];
    const rowNum = i + 1;

    if (!row || typeof row !== 'object' || Array.isArray(row)) {
      return {
        ok: false,
        error: `Baris ke-${rowNum} harus berupa objek JSON.`,
      };
    }

    const record = row as Record<string, unknown>;
    const tanggal = typeof record.tanggal === 'string' ? record.tanggal.trim() : '';
    const nama = typeof record.nama === 'string' ? record.nama.trim() : '';

    if (!isValidIsoDate(tanggal)) {
      return {
        ok: false,
        error: `Baris ke-${rowNum}: tanggal harus berformat YYYY-MM-DD yang valid.`,
      };
    }

    if (!nama || nama.length > 200) {
      return {
        ok: false,
        error: `Baris ke-${rowNum}: nama kegiatan wajib diisi (1–200 karakter).`,
      };
    }

    const kategori =
      typeof record.kategori === 'string' && record.kategori.trim()
        ? record.kategori.trim()
        : null;
    const lokasi =
      typeof record.lokasi === 'string' && record.lokasi.trim()
        ? record.lokasi.trim()
        : null;
    const keterangan =
      typeof record.keterangan === 'string' && record.keterangan.trim()
        ? record.keterangan.trim()
        : null;

    let links: string[] = [];
    if (Array.isArray(record.links)) {
      const seen = new Set<string>();
      for (const rawLink of record.links) {
        if (typeof rawLink !== 'string') {
          return {
            ok: false,
            error: `Baris ke-${rowNum}: semua elemen pada "links" harus berupa teks URL.`,
          };
        }
        if (!rawLink.trim()) continue;
        const validated = normalizeAndValidateUrl(rawLink);
        if (!validated.ok) {
          return {
            ok: false,
            error: `Baris ke-${rowNum}: ${validated.error}`,
          };
        }
        if (!seen.has(validated.url)) {
          seen.add(validated.url);
          links.push(validated.url);
        }
      }
    } else if (typeof record.links === 'string' && record.links.trim()) {
      const parsedLinks = parseLinksInput(record.links);
      if (!parsedLinks.ok) {
        return {
          ok: false,
          error: `Baris ke-${rowNum}: ${parsedLinks.error}`,
        };
      }
      links = parsedLinks.links;
    }

    items.push({
      tanggal,
      nama,
      kategori,
      lokasi,
      keterangan,
      links,
    });
  }

  return { ok: true, items };
}
