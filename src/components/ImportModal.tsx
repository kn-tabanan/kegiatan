import { useEffect, useState, type FormEvent } from 'react';
import { AlertCircle, Upload, X } from 'lucide-react';
import { parseImportJson } from '../lib/export';
import type { KegiatanInput } from '../types/kegiatan';

interface ImportModalProps {
  open: boolean;
  onClose: () => void;
  onImport: (items: KegiatanInput[]) => Promise<boolean>;
}

const SAMPLE_JSON = `[
  {
    "tanggal": "2026-11-20",
    "nama": "Rapat evaluasi layanan publik",
    "kategori": "Rapat",
    "lokasi": "Ruang Rapat Utama",
    "keterangan": "Pembahasan target triwulan IV",
    "links": ["https://drive.google.com/file/d/contoh"]
  }
]`;

export function ImportModal({ open, onClose, onImport }: ImportModalProps) {
  const [jsonText, setJsonText] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isImporting) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, isImporting, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage(null);

    const parsed = parseImportJson(jsonText);
    if (!parsed.ok) {
      setErrorMessage(parsed.error);
      return;
    }

    setIsImporting(true);
    try {
      const ok = await onImport(parsed.items);
      if (ok) {
        setJsonText('');
        setErrorMessage(null);
        onClose();
      }
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-modal-title"
    >
      <div className="w-full max-w-2xl rounded-md border border-slate-200 bg-white p-5 shadow-lg dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-3 dark:border-slate-800">
          <div>
            <h2
              id="import-modal-title"
              className="text-base font-semibold text-slate-900 dark:text-slate-100"
            >
              Impor Data Kegiatan (JSON)
            </h2>
            <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-400">
              Tempel array JSON dengan struktur{' '}
              <code className="font-mono">
                {'{ tanggal, nama, kategori, lokasi, keterangan, links[] }'}
              </code>
              .
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isImporting}
            aria-label="Tutup dialog impor"
            className="rounded p-1 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-800 dark:border-red-800 dark:bg-red-950/60 dark:text-red-200"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div>
            <div className="mb-1.5 flex items-center justify-between">
              <label
                htmlFor="import-json-input"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Data JSON
              </label>
              <button
                type="button"
                onClick={() => {
                  setJsonText(SAMPLE_JSON);
                  setErrorMessage(null);
                }}
                className="text-xs font-medium text-[#0F5E59] hover:underline focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-teal-400"
              >
                Isi contoh format
              </button>
            </div>
            <textarea
              id="import-json-input"
              rows={10}
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder={SAMPLE_JSON}
              className="w-full rounded border border-slate-300 bg-slate-50 p-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#0F5E59] focus:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F5E59]/30 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 dark:placeholder:text-slate-600 dark:focus:border-teal-400"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={isImporting}
              className="rounded border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isImporting || !jsonText.trim()}
              className="inline-flex items-center gap-1.5 rounded bg-[#0F5E59] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0B4A46] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] disabled:cursor-not-allowed disabled:opacity-60 dark:bg-teal-700 dark:hover:bg-teal-600"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{isImporting ? 'Mengimpor...' : 'Impor Kegiatan'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
