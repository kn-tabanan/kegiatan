import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import {
  AlertCircle,
  ClipboardCopy,
  Download,
  RotateCcw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { ActivityTable } from './components/ActivityTable';
import { AddActivityForm } from './components/AddActivityForm';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Header } from './components/Header';
import { ImportModal } from './components/ImportModal';
import { LoginPage } from './components/LoginPage';
import { ToastContainer } from './components/ToastContainer';
import { buildKegiatanTsv, exportKegiatanCsv, getTriwulanFromDate } from './lib/export';
import { emailToUsername, isSupabaseConfigured, supabase } from './lib/supabase';
import { TriwulanCards } from './components/TriwulanCards';
import {
  DEFAULT_KATEGORI_SUGGESTIONS,
  type Kegiatan,
  type KegiatanInput,
  type ToastMessage,
  type ToastVariant,
  type TriwulanNumber,
} from './types/kegiatan';

const THEME_STORAGE_KEY = 'catatan-kegiatan-theme';

function getInitialTheme(): 'light' | 'dark' {
  if (typeof window === 'undefined') return 'light';
  const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
  if (stored === 'light' || stored === 'dark') {
    return stored;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function sortKegiatan(list: Kegiatan[]): Kegiatan[] {
  return [...list].sort((a, b) => {
    if (a.tanggal !== b.tanggal) {
      return b.tanggal.localeCompare(a.tanggal);
    }
    return b.created_at.localeCompare(a.created_at);
  });
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(getInitialTheme);
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const [items, setItems] = useState<Kegiatan[]>([]);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedTriwulan, setSelectedTriwulan] = useState<TriwulanNumber | 'all'>('all');

  const [deleteTarget, setDeleteTarget] = useState<Kegiatan | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Sync theme class on document root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, variant: ToastVariant = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, variant }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3500);
  }, []);

  // Auth listener & route guard
  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) {
      setAuthLoading(false);
      return;
    }

    let isMounted = true;

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!isMounted) return;
        setSession(data.session ?? null);
        setAuthLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setSession(null);
        setAuthLoading(false);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!isMounted) return;
      setSession(nextSession);
      if (!nextSession) {
        setItems([]);
        setLoadError(null);
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const fetchKegiatan = useCallback(async (userId: string) => {
    if (!supabase) return;
    setIsLoadingData(true);
    setLoadError(null);

    try {
      const { data, error } = await supabase
        .from('kegiatan')
        .select('id, user_id, tanggal, nama, kategori, lokasi, keterangan, links, created_at, updated_at')
        .eq('user_id', userId)
        .order('tanggal', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) {
        if (error.code === 'PGRST205' || error.code === '42P01') {
          setLoadError(
            'Tabel "public.kegiatan" belum ditemukan di database Supabase. Jalankan file migrasi SQL (supabase/migrations/20261126000001_create_kegiatan.sql) di Supabase Dashboard → SQL Editor, lalu klik Muat ulang.'
          );
        } else if (
          error.code === '42501' ||
          error.message.toLowerCase().includes('permission denied')
        ) {
          setLoadError(
            'Izin akses tabel "public.kegiatan" untuk pengguna terautentikasi belum diberikan. Jalankan perintah GRANT di Supabase Dashboard → SQL Editor (lihat bagian akhir file migrasi SQL), lalu klik Muat ulang.'
          );
        } else {
          setLoadError(
            `Gagal memuat catatan kegiatan (${error.message}). Periksa koneksi atau coba muat ulang.`
          );
        }
        return;
      }

      const normalized = (data ?? []).map((row) => ({
        ...row,
        links: Array.isArray(row.links) ? row.links : [],
      })) as Kegiatan[];

      setItems(sortKegiatan(normalized));
    } catch {
      setLoadError('Terjadi kesalahan jaringan saat memuat data.');
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      fetchKegiatan(session.user.id);
    }
  }, [session?.user?.id, fetchKegiatan]);

  const handleSignOut = async () => {
    if (!supabase) return;
    setIsSigningOut(true);
    try {
      await supabase.auth.signOut();
      setSession(null);
      setItems([]);
    } catch {
      showToast('Gagal keluar dari sesi. Silakan coba lagi.', 'error');
    } finally {
      setIsSigningOut(false);
    }
  };

  // Category suggestions: defaults + previously used categories
  const categorySuggestions = useMemo(() => {
    const seen = new Set<string>(DEFAULT_KATEGORI_SUGGESTIONS);
    const extras: string[] = [];

    for (const item of items) {
      const cat = item.kategori?.trim();
      if (cat && !seen.has(cat)) {
        seen.add(cat);
        extras.push(cat);
      }
    }

    extras.sort((a, b) => a.localeCompare(b, 'id'));
    return [...DEFAULT_KATEGORI_SUGGESTIONS, ...extras];
  }, [items]);

  // Distinct years & categories for filters
  const availableYears = useMemo(() => {
    const years = new Set<string>();
    for (const item of items) {
      if (item.tanggal && item.tanggal.length >= 4) {
        years.add(item.tanggal.slice(0, 4));
      }
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [items]);

  const availableCategories = useMemo(() => {
    const categories = new Set<string>();
    for (const item of items) {
      const cat = item.kategori?.trim();
      if (cat) categories.add(cat);
    }
    return Array.from(categories).sort((a, b) => a.localeCompare(b, 'id'));
  }, [items]);

  // Items filtered by search, year, and category (used for Triwulan card counts)
  const triwulanBaseItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    return items.filter((item) => {
      if (selectedYear !== 'all' && !item.tanggal.startsWith(`${selectedYear}-`)) {
        return false;
      }
      if (selectedCategory !== 'all' && (item.kategori ?? '').trim() !== selectedCategory) {
        return false;
      }
      if (q) {
        const haystack = [
          item.nama,
          item.kategori ?? '',
          item.lokasi ?? '',
          item.keterangan ?? '',
        ]
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [items, searchQuery, selectedYear, selectedCategory]);

  const filteredItems = useMemo(() => {
    if (selectedTriwulan === 'all') {
      return triwulanBaseItems;
    }
    return triwulanBaseItems.filter(
      (item) => getTriwulanFromDate(item.tanggal) === selectedTriwulan
    );
  }, [triwulanBaseItems, selectedTriwulan]);

  const filteredLinksCount = useMemo(
    () => filteredItems.reduce((sum, item) => sum + item.links.length, 0),
    [filteredItems]
  );

  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    selectedYear !== 'all' ||
    selectedCategory !== 'all' ||
    selectedTriwulan !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setSelectedYear('all');
    setSelectedCategory('all');
    setSelectedTriwulan('all');
  };

  // Optimistic Create
  const handleAddActivity = async (input: KegiatanInput): Promise<boolean> => {
    if (!supabase || !session?.user?.id) return false;

    const tempId = `temp-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nowIso = new Date().toISOString();
    const optimisticItem: Kegiatan = {
      id: tempId,
      user_id: session.user.id,
      tanggal: input.tanggal,
      nama: input.nama,
      kategori: input.kategori,
      lokasi: input.lokasi,
      keterangan: input.keterangan,
      links: input.links,
      created_at: nowIso,
      updated_at: nowIso,
    };

    const previousItems = items;
    setItems((prev) => sortKegiatan([optimisticItem, ...prev]));

    try {
      const { data, error } = await supabase
        .from('kegiatan')
        .insert({
          tanggal: input.tanggal,
          nama: input.nama,
          kategori: input.kategori,
          lokasi: input.lokasi,
          keterangan: input.keterangan,
          links: input.links,
        })
        .select('id, user_id, tanggal, nama, kategori, lokasi, keterangan, links, created_at, updated_at')
        .single();

      if (error || !data) {
        setItems(previousItems);
        showToast('Gagal menyimpan kegiatan baru. Silakan coba lagi.', 'error');
        return false;
      }

      const savedRow: Kegiatan = {
        ...data,
        links: Array.isArray(data.links) ? data.links : [],
      };

      setItems((prev) =>
        sortKegiatan(prev.map((row) => (row.id === tempId ? savedRow : row)))
      );
      showToast('Kegiatan berhasil ditambahkan', 'success');
      return true;
    } catch {
      setItems(previousItems);
      showToast('Terjadi kesalahan jaringan saat menyimpan kegiatan.', 'error');
      return false;
    }
  };

  // Optimistic Inline Update with Rollback
  const handleUpdateField = async (
    id: string,
    patch: Partial<Pick<Kegiatan, 'tanggal' | 'nama' | 'kategori' | 'lokasi' | 'keterangan' | 'links'>>
  ) => {
    if (!supabase || !session?.user?.id) return;

    const previousItems = items;
    setItems((prev) =>
      sortKegiatan(
        prev.map((row) =>
          row.id === id ? { ...row, ...patch, updated_at: new Date().toISOString() } : row
        )
      )
    );

    try {
      const { data, error } = await supabase
        .from('kegiatan')
        .update(patch)
        .eq('id', id)
        .eq('user_id', session.user.id)
        .select('id, user_id, tanggal, nama, kategori, lokasi, keterangan, links, created_at, updated_at')
        .single();

      if (error || !data) {
        setItems(previousItems);
        showToast('Gagal menyimpan perubahan. Nilai dikembalikan.', 'error');
        return;
      }

      const updatedRow: Kegiatan = {
        ...data,
        links: Array.isArray(data.links) ? data.links : [],
      };

      setItems((prev) =>
        sortKegiatan(prev.map((row) => (row.id === id ? updatedRow : row)))
      );
      showToast('Perubahan tersimpan', 'success');
    } catch {
      setItems(previousItems);
      showToast('Koneksi terputus saat menyimpan perubahan. Nilai dikembalikan.', 'error');
    }
  };

  // Optimistic Delete with Rollback
  const handleConfirmDelete = async () => {
    if (!supabase || !session?.user?.id || !deleteTarget) return;

    const target = deleteTarget;
    setDeleteTarget(null);
    const previousItems = items;
    setItems((prev) => prev.filter((row) => row.id !== target.id));

    try {
      const { error } = await supabase
        .from('kegiatan')
        .delete()
        .eq('id', target.id)
        .eq('user_id', session.user.id);

      if (error) {
        setItems(previousItems);
        showToast('Gagal menghapus kegiatan. Data dikembalikan.', 'error');
        return;
      }

      showToast('Kegiatan dihapus', 'success');
    } catch {
      setItems(previousItems);
      showToast('Kesalahan jaringan saat menghapus kegiatan.', 'error');
    }
  };

  // Batch Import JSON
  const handleImportActivities = async (importedItems: KegiatanInput[]): Promise<boolean> => {
    if (!supabase || !session?.user?.id) return false;

    try {
      const { data, error } = await supabase
        .from('kegiatan')
        .insert(
          importedItems.map((item) => ({
            tanggal: item.tanggal,
            nama: item.nama,
            kategori: item.kategori,
            lokasi: item.lokasi,
            keterangan: item.keterangan,
            links: item.links,
          }))
        )
        .select('id, user_id, tanggal, nama, kategori, lokasi, keterangan, links, created_at, updated_at');

      if (error || !data) {
        showToast('Gagal mengimpor data ke server.', 'error');
        return false;
      }

      const inserted = data.map((row) => ({
        ...row,
        links: Array.isArray(row.links) ? row.links : [],
      })) as Kegiatan[];

      setItems((prev) => sortKegiatan([...inserted, ...prev]));
      showToast(`${inserted.length} kegiatan berhasil diimpor`, 'success');
      return true;
    } catch {
      showToast('Terjadi kesalahan jaringan saat mengimpor data.', 'error');
      return false;
    }
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      showToast('Tidak ada data untuk diekspor.', 'info');
      return;
    }
    exportKegiatanCsv(filteredItems, selectedYear, selectedTriwulan);
    showToast('File CSV berhasil diunduh', 'success');
  };

  const handleCopyTsv = async () => {
    if (filteredItems.length === 0) {
      showToast('Tidak ada data untuk disalin.', 'info');
      return;
    }
    const tsv = buildKegiatanTsv(filteredItems);
    try {
      await navigator.clipboard.writeText(tsv);
      showToast('Tabel disalin ke clipboard (siap ditempel ke Google Sheets)', 'success');
    } catch {
      showToast('Gagal menyalin ke clipboard. Periksa izin browser.', 'error');
    }
  };

  if (authLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600 dark:bg-slate-950 dark:text-slate-400">
        Memeriksa sesi...
      </div>
    );
  }

  if (!session) {
    return <LoginPage theme={theme} onToggleTheme={toggleTheme} />;
  }

  const displayUsername = emailToUsername(session.user.email);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Header
        username={displayUsername}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSignOut={handleSignOut}
        isSigningOut={isSigningOut}
      />

      <main className="mx-auto max-w-7xl space-y-4 px-4 py-6 sm:px-6">
        {/* Form Tambah Kegiatan (dapat dilipat) */}
        <AddActivityForm
          categorySuggestions={categorySuggestions}
          onAdd={handleAddActivity}
        />

        {/* Kartu Ringkasan & Filter Triwulan */}
        <TriwulanCards
          items={triwulanBaseItems}
          selectedTriwulan={selectedTriwulan}
          selectedYear={selectedYear}
          onSelectTriwulan={setSelectedTriwulan}
        />

        {/* Toolbar Pencarian, Filter, Ringkasan & Ekspor */}
        <section
          aria-label="Filter dan ekspor kegiatan"
          className="rounded-md border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
            <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {/* Pencarian Teks */}
              <div className="sm:col-span-2">
                <label
                  htmlFor="filter-search"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Cari kegiatan
                </label>
                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    id="filter-search"
                    type="search"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama kegiatan, lokasi, kategori, atau keterangan..."
                    className="w-full rounded border border-slate-300 bg-white py-2 pr-8 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Bersihkan pencarian"
                      className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              {/* Filter Tahun */}
              <div>
                <label
                  htmlFor="filter-tahun"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Tahun
                </label>
                <select
                  id="filter-tahun"
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400"
                >
                  <option value="all">Semua tahun</option>
                  {availableYears.map((year) => (
                    <option key={year} value={year}>
                      {year}
                    </option>
                  ))}
                </select>
              </div>

              {/* Filter Kategori */}
              <div>
                <label
                  htmlFor="filter-kategori"
                  className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  Kategori
                </label>
                <select
                  id="filter-kategori"
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400"
                >
                  <option value="all">Semua kategori</option>
                  {availableCategories.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Tombol Ekspor & Impor */}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setIsImportOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-medium whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-teal-400"
              >
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Impor JSON</span>
              </button>

              <button
                type="button"
                onClick={handleCopyTsv}
                disabled={filteredItems.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded border border-slate-300 bg-white px-3 text-xs font-medium whitespace-nowrap text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-teal-400"
              >
                <ClipboardCopy className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Salin sebagai tabel</span>
              </button>

              <button
                type="button"
                onClick={handleExportCsv}
                disabled={filteredItems.length === 0}
                className="inline-flex h-9 items-center gap-1.5 rounded bg-[#0F5E59] px-3.5 text-xs font-medium whitespace-nowrap text-white transition-colors hover:bg-[#0B4A46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-teal-700 dark:hover:bg-teal-600 dark:focus-visible:outline-teal-400"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Unduh CSV</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
            <p className="tabular-nums">
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {filteredItems.length}
              </span>{' '}
              dari{' '}
              <span className="font-semibold text-slate-900 dark:text-slate-100">
                {items.length}
              </span>{' '}
              kegiatan ({filteredLinksCount} link dokumentasi)
            </p>

            <div className="flex items-center gap-3">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
                Klik sel tabel untuk mengedit langsung
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 font-medium text-[#0F5E59] hover:underline focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-teal-400"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Reset filter</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Error banner bila gagal memuat data */}
        {loadError && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
          >
            <div className="flex items-center gap-2">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => session.user?.id && fetchKegiatan(session.user.id)}
              className="rounded border border-red-300 bg-white px-3 py-1 text-xs font-medium text-red-800 hover:bg-red-100 dark:border-red-700 dark:bg-red-900/50 dark:text-red-100 dark:hover:bg-red-900"
            >
              Muat ulang
            </button>
          </div>
        )}

        {/* Tabel Kegiatan */}
        <ActivityTable
          items={filteredItems}
          categorySuggestions={categorySuggestions}
          isLoading={isLoadingData}
          hasActiveFilters={hasActiveFilters}
          onUpdateField={handleUpdateField}
          onRequestDelete={setDeleteTarget}
          onValidationError={(msg) => showToast(msg, 'error')}
          onResetFilters={resetFilters}
        />
      </main>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Hapus kegiatan ini?"
        description={
          deleteTarget
            ? `Kegiatan "${deleteTarget.nama}" akan dihapus permanen beserta link dokumentasinya.`
            : ''
        }
        confirmLabel="Hapus"
        cancelLabel="Batal"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />

      <ImportModal
        open={isImportOpen}
        onClose={() => setIsImportOpen(false)}
        onImport={handleImportActivities}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
