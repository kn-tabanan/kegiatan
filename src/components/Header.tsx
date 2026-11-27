import { BookOpenCheck, LogOut, User } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';

interface HeaderProps {
  username: string;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onSignOut: () => void;
  isSigningOut: boolean;
}

export function Header({
  username,
  theme,
  onToggleTheme,
  onSignOut,
  isSigningOut,
}: HeaderProps) {
  return (
    <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-[#0F5E59] text-white dark:bg-teal-700">
            <BookOpenCheck className="h-4 w-4" aria-hidden="true" />
          </div>
          <h1 className="truncate text-base font-semibold tracking-tight text-slate-900 sm:text-lg dark:text-slate-50">
            Catatan Kegiatan &amp; Dokumentasi
          </h1>
        </div>

        <div className="flex shrink-0 items-center gap-2.5 sm:gap-3">
          <div className="hidden items-center gap-1.5 text-sm text-slate-700 sm:flex dark:text-slate-300">
            <User className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
            <span className="max-w-[160px] truncate font-medium">{username}</span>
          </div>

          <ThemeToggle theme={theme} onToggle={onToggleTheme} />

          <button
            type="button"
            onClick={onSignOut}
            disabled={isSigningOut}
            className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-sm font-medium whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 dark:focus-visible:outline-teal-400"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>{isSigningOut ? 'Keluar...' : 'Keluar'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
