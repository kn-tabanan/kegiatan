import { useState, type FormEvent } from 'react';
import type { AuthError } from '@supabase/supabase-js';
import { AlertCircle, BookOpenCheck, Eye, EyeOff, Lock, User } from 'lucide-react';
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
  usernameToEmail,
  validatePassword,
  validateUsername,
} from '../lib/supabase';
import { ThemeToggle } from './ThemeToggle';

interface LoginPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

function mapAuthError(error: AuthError): string {
  const msg = (error.message ?? '').toLowerCase();
  const code = ((error as { code?: string }).code ?? '').toLowerCase();

  if (
    msg.includes('invalid login credentials') ||
    msg.includes('invalid_credentials') ||
    code === 'invalid_credentials'
  ) {
    return 'Username atau password salah.';
  }

  if (msg.includes('email not confirmed') || code === 'email_not_confirmed') {
    return 'Akun belum dikonfirmasi. Buka Supabase Dashboard → Authentication → Users dan aktifkan "Auto Confirm User" pada akun ini.';
  }

  if (
    msg.includes('email logins are disabled') ||
    msg.includes('email_provider_disabled') ||
    code === 'email_provider_disabled'
  ) {
    return 'Provider Email sedang nonaktif di Supabase. Aktifkan kembali Email provider di Authentication → Providers (cukup matikan "Allow new users to sign up").';
  }

  if (
    msg.includes('invalid api key') ||
    msg.includes('no api key') ||
    msg.includes('apikey')
  ) {
    return 'VITE_SUPABASE_ANON_KEY tidak valid. Periksa kembali anon / publishable key dari Supabase Project Settings → API.';
  }

  if (
    error.name === 'AuthRetryableFetchError' ||
    msg.includes('failed to fetch') ||
    msg.includes('networkerror') ||
    msg.includes('load failed') ||
    msg.includes('fetch')
  ) {
    return 'Tidak dapat terhubung ke server Supabase. Pastikan VITE_SUPABASE_URL benar (https://<project-ref>.supabase.co), proyek Supabase aktif (tidak paused), dan koneksi internet stabil.';
  }

  if (msg.includes('too many requests') || error.status === 429) {
    return 'Terlalu banyak percobaan masuk. Silakan tunggu beberapa saat.';
  }

  return error.message
    ? `Gagal masuk ke akun: ${error.message}`
    : 'Gagal masuk ke akun. Silakan coba lagi.';
}

export function LoginPage({ theme, onToggleTheme }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const usernameError = validateUsername(username);
    if (usernameError) {
      setErrorMessage(usernameError);
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setErrorMessage(passwordError);
      return;
    }

    if (!supabase || !isSupabaseConfigured) {
      setErrorMessage(
        supabaseConfigError ??
          'Konfigurasi Supabase belum diisi. Atur VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY pada environment variable.'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const email = usernameToEmail(username);
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setErrorMessage(mapAuthError(error));
      }
    } catch {
      setErrorMessage('Terjadi kesalahan jaringan saat mencoba masuk ke server Supabase.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <div className="flex items-center justify-end px-6 py-4">
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="w-full max-w-md rounded-md border border-slate-200 bg-white p-6 shadow-sm sm:p-8 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-6 flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-[#0F5E59] text-white dark:bg-teal-700">
              <BookOpenCheck className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-50">
                Catatan Kegiatan &amp; Dokumentasi
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Masuk untuk mencatat dan merekap kegiatan kerja
              </p>
            </div>
          </div>

          {!isSupabaseConfigured && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded border border-amber-300 bg-amber-50 p-3 text-xs leading-relaxed text-amber-900 dark:border-amber-800 dark:bg-amber-950/50 dark:text-amber-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <div>
                <p className="font-medium">Konfigurasi Supabase bermasalah</p>
                <p className="mt-0.5">{supabaseConfigError}</p>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-5 flex items-start gap-2.5 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800/80 dark:bg-red-950/60 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Username
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  required
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="contoh: budi.santoso"
                  aria-describedby="login-username-hint"
                  className="w-full rounded border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus-visible:ring-teal-400/30"
                />
              </div>
              <p
                id="login-username-hint"
                className="mt-1 text-xs text-slate-500 dark:text-slate-400"
              >
                Huruf kecil, angka, titik, atau underscore (3–30 karakter, tanpa spasi).
              </p>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="mb-1.5 block text-sm font-medium text-slate-800 dark:text-slate-200"
              >
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="login-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimal 8 karakter"
                  className="w-full rounded border border-slate-300 bg-white py-2 pr-10 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400 dark:focus-visible:ring-teal-400/30"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  title={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  className="absolute top-1/2 right-1.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:outline-teal-400"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="mt-2 flex w-full items-center justify-center rounded bg-[#0F5E59] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0B4A46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-600 dark:focus-visible:outline-teal-400"
            >
              {isSubmitting ? 'Memeriksa akun...' : 'Masuk'}
            </button>
          </form>

          <p className="mt-6 border-t border-slate-200 pt-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Pendaftaran akun baru dikelola oleh administrator sistem.
          </p>
        </div>
      </main>
    </div>
  );
}
