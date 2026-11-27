import { createClient, type SupabaseClient } from '@supabase/supabase-js';

function cleanEnvValue(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/^["']|["']$/g, '').trim();
}

const rawSupabaseUrl = cleanEnvValue(import.meta.env.VITE_SUPABASE_URL);
const supabaseUrl = rawSupabaseUrl.replace(/\/+$/, '');
const supabaseAnonKey = cleanEnvValue(import.meta.env.VITE_SUPABASE_ANON_KEY);

function getSupabaseConfigError(): string | null {
  if (
    !supabaseUrl ||
    !supabaseAnonKey ||
    supabaseUrl.includes('your-project-ref') ||
    supabaseAnonKey === 'your-supabase-anon-key'
  ) {
    return 'Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada environment variable / Secrets.';
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(supabaseUrl);
  } catch {
    return 'Format VITE_SUPABASE_URL tidak valid. Harus diawali https:// (contoh: https://xxxx.supabase.co).';
  }

  if (parsedUrl.protocol !== 'https:' && parsedUrl.protocol !== 'http:') {
    return 'VITE_SUPABASE_URL harus menggunakan protokol https://.';
  }

  if (parsedUrl.hostname === 'supabase.com' || parsedUrl.hostname === 'app.supabase.com') {
    return 'VITE_SUPABASE_URL berisi URL dashboard Supabase, bukan Project URL API. Salin Project URL (https://<project-ref>.supabase.co) dari Project Settings → API.';
  }

  if (supabaseAnonKey.startsWith('sb_secret_')) {
    return 'Jangan gunakan secret key di frontend. Gunakan anon / publishable key untuk VITE_SUPABASE_ANON_KEY.';
  }

  return null;
}

export const supabaseConfigError = getSupabaseConfigError();
export const isSupabaseConfigured = supabaseConfigError === null;

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false,
      },
    })
  : null;

const USERNAME_PATTERN = /^[a-z0-9._]{3,30}$/;
export const INTERNAL_EMAIL_DOMAIN = 'kegiatan.local';

export function validateUsername(raw: string): string | null {
  if (!raw) {
    return 'Username wajib diisi.';
  }
  if (/\s/.test(raw)) {
    return 'Username tidak boleh mengandung spasi.';
  }
  if (!USERNAME_PATTERN.test(raw)) {
    return 'Username harus 3–30 karakter dan hanya boleh huruf kecil, angka, titik (.), atau underscore (_).';
  }
  return null;
}

export function validatePassword(password: string): string | null {
  if (!password) {
    return 'Password wajib diisi.';
  }
  if (password.length < 8) {
    return 'Password minimal 8 karakter.';
  }
  return null;
}

export function usernameToEmail(username: string): string {
  return `${username.trim().toLowerCase()}@${INTERNAL_EMAIL_DOMAIN}`;
}

export function emailToUsername(email: string | undefined | null): string {
  if (!email) return 'Pengguna';
  const suffix = `@${INTERNAL_EMAIL_DOMAIN}`;
  if (email.toLowerCase().endsWith(suffix)) {
    return email.slice(0, email.length - suffix.length);
  }
  return email;
}
