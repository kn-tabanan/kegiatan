import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, ChevronDown, ChevronUp, Plus } from 'lucide-react';
import { getTodayLocalDate, isValidIsoDate } from '../lib/export';
import { parseLinksInput } from '../lib/url';
import { PRESET_KATEGORI_LIST, type KegiatanInput } from '../types/kegiatan';

interface AddActivityFormProps {
  categorySuggestions: string[];
  onAdd: (input: KegiatanInput) => Promise<boolean>;
}

const OTHER_OPTION_VALUE = '__lainnya__';

export function AddActivityForm({ categorySuggestions, onAdd }: AddActivityFormProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [tanggal, setTanggal] = useState(() => getTodayLocalDate());
  const [nama, setNama] = useState('');
  const [kategoriSelect, setKategoriSelect] = useState('');
  const [manualKategori, setManualKategori] = useState('');
  const [lokasi, setLokasi] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [linksRaw, setLinksRaw] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const customCategories = useMemo(() => {
    const presetSet = new Set<string>([...PRESET_KATEGORI_LIST, 'Lainnya']);
    return categorySuggestions.filter((cat) => !presetSet.has(cat));
  }, [categorySuggestions]);

  const resetForm = () => {
    setTanggal(getTodayLocalDate());
    setNama('');
    setKategoriSelect('');
    setManualKategori('');
    setLokasi('');
    setKeterangan('');
    setLinksRaw('');
    setFormError(null);
  };

  const resolveKategori = (): string | null => {
    if (kategoriSelect === OTHER_OPTION_VALUE) {
      const trimmedManual = manualKategori.trim();
      return trimmedManual || 'Lainnya';
    }
    return kategoriSelect.trim() || null;
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    const trimmedTanggal = tanggal.trim();
    if (!trimmedTanggal || !isValidIsoDate(trimmedTanggal)) {
      setFormError('Tanggal kegiatan wajib diisi dengan format yang valid.');
      return;
    }

    const trimmedNama = nama.trim();
    if (!trimmedNama) {
      setFormError('Nama kegiatan wajib diisi.');
      return;
    }
    if (trimmedNama.length > 200) {
      setFormError('Nama kegiatan maksimal 200 karakter.');
      return;
    }

    const parsedLinks = parseLinksInput(linksRaw);
    if (!parsedLinks.ok) {
      setFormError(parsedLinks.error);
      return;
    }

    setIsSubmitting(true);
    try {
      const ok = await onAdd({
        tanggal: trimmedTanggal,
        nama: trimmedNama,
        kategori: resolveKategori(),
        lokasi: lokasi.trim() || null,
        keterangan: keterangan.trim() || null,
        links: parsedLinks.links,
      });

      if (ok) {
        resetForm();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      aria-label="Tambah kegiatan baru"
      className="rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900"
    >
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-controls="add-activity-panel"
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0F5E59] dark:hover:bg-slate-800/60 dark:focus-visible:outline-teal-400"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
          <Plus className="h-4 w-4 text-[#0F5E59] dark:text-teal-400" aria-hidden="true" />
          <span>Tambah Kegiatan Baru</span>
        </span>
        <span className="flex items-center gap-1 text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>{isOpen ? 'Tutup' : 'Buka formulir'}</span>
          {isOpen ? (
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
          )}
        </span>
      </button>

      {isOpen && (
        <form
          id="add-activity-panel"
          onSubmit={handleSubmit}
          noValidate
          className="border-t border-slate-200 p-4 sm:p-5 dark:border-slate-800"
        >
          {formError && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2 rounded border border-red-300 bg-red-50 px-3 py-2.5 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="add-tanggal"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Tanggal <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                id="add-tanggal"
                type="date"
                required
                value={tanggal}
                onChange={(e) => setTanggal(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400"
              />
            </div>

            <div className="lg:col-span-2">
              <label
                htmlFor="add-nama"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Nama Kegiatan <span className="text-red-600 dark:text-red-400">*</span>
              </label>
              <input
                id="add-nama"
                type="text"
                required
                maxLength={200}
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Contoh: Penyuluhan hukum di SMA Negeri 1 Tabanan"
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
            </div>

            <div>
              <label
                htmlFor="add-kategori"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Kategori
              </label>
              <select
                id="add-kategori"
                value={kategoriSelect}
                onChange={(e) => setKategoriSelect(e.target.value)}
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:focus:border-teal-400"
              >
                <option value="">— Pilih kategori —</option>
                {PRESET_KATEGORI_LIST.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                {customCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value={OTHER_OPTION_VALUE}>Lainnya (tambah manual)</option>
              </select>

              {kategoriSelect === OTHER_OPTION_VALUE && (
                <div className="mt-2">
                  <label htmlFor="add-kategori-manual" className="sr-only">
                    Nama kategori manual
                  </label>
                  <input
                    id="add-kategori-manual"
                    type="text"
                    autoFocus
                    value={manualKategori}
                    onChange={(e) => setManualKategori(e.target.value)}
                    placeholder="Ketik kategori baru (kosong = Lainnya)"
                    className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
                  />
                </div>
              )}
            </div>

            <div>
              <label
                htmlFor="add-lokasi"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Lokasi
              </label>
              <input
                id="add-lokasi"
                type="text"
                value={lokasi}
                onChange={(e) => setLokasi(e.target.value)}
                placeholder="Contoh: Aula Kantor / Sekolah"
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <label
                htmlFor="add-keterangan"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Keterangan
              </label>
              <textarea
                id="add-keterangan"
                rows={2}
                value={keterangan}
                onChange={(e) => setKeterangan(e.target.value)}
                placeholder="Catatan singkat, jumlah peserta, atau tindak lanjut..."
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-1">
              <label
                htmlFor="add-links"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Link Dokumentasi
              </label>
              <textarea
                id="add-links"
                rows={2}
                value={linksRaw}
                onChange={(e) => setLinksRaw(e.target.value)}
                placeholder={'https://drive.google.com/...\nhttps://photos.google.com/...'}
                aria-describedby="add-links-hint"
                className="w-full rounded border border-slate-300 bg-white px-3 py-2 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-teal-400"
              />
              <p id="add-links-hint" className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Satu link per baris (atau pisah spasi/koma).
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-100 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={resetForm}
              className="rounded border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-teal-400"
            >
              Reset
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="rounded bg-[#0F5E59] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B4A46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-600 dark:focus-visible:outline-teal-400"
            >
              {isSubmitting ? 'Menyimpan...' : 'Simpan Kegiatan'}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
