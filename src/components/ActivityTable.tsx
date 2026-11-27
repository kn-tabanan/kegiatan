import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { ExternalLink, Link2, Trash2 } from 'lucide-react';
import {
  formatMonthYearIndo,
  formatTanggalIndo,
  formatTriwulanLabel,
  getMonthKey,
  isValidIsoDate,
} from '../lib/export';
import { getLinkLabel, parseLinksInput, tokenizeTextWithLinks } from '../lib/url';
import type { Kegiatan } from '../types/kegiatan';

type EditableField = 'tanggal' | 'nama' | 'kategori' | 'lokasi' | 'keterangan' | 'links';

interface ActiveEdit {
  id: string;
  field: EditableField;
}

interface ActivityTableProps {
  items: Kegiatan[];
  categorySuggestions: string[];
  isLoading: boolean;
  hasActiveFilters: boolean;
  onUpdateField: (
    id: string,
    patch: Partial<Pick<Kegiatan, 'tanggal' | 'nama' | 'kategori' | 'lokasi' | 'keterangan' | 'links'>>
  ) => Promise<void>;
  onRequestDelete: (item: Kegiatan) => void;
  onValidationError: (message: string) => void;
  onResetFilters: () => void;
}

function LinkedDescription({ text }: { text: string }) {
  const segments = useMemo(() => tokenizeTextWithLinks(text), [text]);

  return (
    <span className="whitespace-pre-wrap break-words">
      {segments.map((seg, idx) =>
        seg.type === 'link' ? (
          <a
            key={`${seg.href}-${idx}`}
            href={seg.href}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className="underline decoration-[#0F5E59]/50 underline-offset-2 text-[#0F5E59] hover:text-[#0B4A46] dark:text-teal-400 dark:decoration-teal-400/50 dark:hover:text-teal-300"
          >
            {seg.display}
          </a>
        ) : (
          <Fragment key={idx}>{seg.value}</Fragment>
        )
      )}
    </span>
  );
}

export function ActivityTable({
  items,
  categorySuggestions,
  isLoading,
  hasActiveFilters,
  onUpdateField,
  onRequestDelete,
  onValidationError,
  onResetFilters,
}: ActivityTableProps) {
  const [activeEdit, setActiveEdit] = useState<ActiveEdit | null>(null);
  const [draftValue, setDraftValue] = useState('');
  const skipBlurCommitRef = useRef(false);

  const groupedByMonth = useMemo(() => {
    const groups: Array<{ monthKey: string; label: string; rows: Kegiatan[] }> = [];
    const map = new Map<string, Kegiatan[]>();

    for (const item of items) {
      const monthKey = getMonthKey(item.tanggal);
      const existing = map.get(monthKey);
      if (existing) {
        existing.push(item);
      } else {
        const list = [item];
        map.set(monthKey, list);
        groups.push({
          monthKey,
          label: formatMonthYearIndo(monthKey),
          rows: list,
        });
      }
    }

    return groups;
  }, [items]);

  useEffect(() => {
    skipBlurCommitRef.current = false;
  }, [activeEdit]);

  const startEdit = (item: Kegiatan, field: EditableField) => {
    skipBlurCommitRef.current = false;
    setActiveEdit({ id: item.id, field });

    if (field === 'links') {
      setDraftValue(item.links.join('\n'));
    } else if (field === 'tanggal') {
      setDraftValue(item.tanggal);
    } else if (field === 'nama') {
      setDraftValue(item.nama);
    } else if (field === 'kategori') {
      setDraftValue(item.kategori ?? '');
    } else if (field === 'lokasi') {
      setDraftValue(item.lokasi ?? '');
    } else {
      setDraftValue(item.keterangan ?? '');
    }
  };

  const cancelEdit = () => {
    skipBlurCommitRef.current = true;
    setActiveEdit(null);
    setDraftValue('');
  };

  const commitEdit = async (item: Kegiatan, field: EditableField) => {
    if (skipBlurCommitRef.current) {
      skipBlurCommitRef.current = false;
      return;
    }

    const currentDraft = draftValue;
    setActiveEdit(null);

    if (field === 'tanggal') {
      const trimmed = currentDraft.trim();
      if (trimmed === item.tanggal) return;
      if (!isValidIsoDate(trimmed)) {
        onValidationError('Tanggal tidak valid. Perubahan dibatalkan.');
        return;
      }
      await onUpdateField(item.id, { tanggal: trimmed });
      return;
    }

    if (field === 'nama') {
      const trimmed = currentDraft.trim();
      if (trimmed === item.nama) return;
      if (!trimmed) {
        onValidationError('Nama kegiatan tidak boleh kosong.');
        return;
      }
      if (trimmed.length > 200) {
        onValidationError('Nama kegiatan maksimal 200 karakter.');
        return;
      }
      await onUpdateField(item.id, { nama: trimmed });
      return;
    }

    if (field === 'kategori') {
      const nextVal = currentDraft.trim() || null;
      if (nextVal === (item.kategori ?? null)) return;
      await onUpdateField(item.id, { kategori: nextVal });
      return;
    }

    if (field === 'lokasi') {
      const nextVal = currentDraft.trim() || null;
      if (nextVal === (item.lokasi ?? null)) return;
      await onUpdateField(item.id, { lokasi: nextVal });
      return;
    }

    if (field === 'keterangan') {
      const nextVal = currentDraft.trim() || null;
      if (nextVal === (item.keterangan ?? null)) return;
      await onUpdateField(item.id, { keterangan: nextVal });
      return;
    }

    if (field === 'links') {
      const parsed = parseLinksInput(currentDraft);
      if (!parsed.ok) {
        onValidationError(parsed.error);
        return;
      }
      const sameLength = parsed.links.length === item.links.length;
      const sameValues =
        sameLength && parsed.links.every((url, index) => url === item.links[index]);
      if (sameValues) return;
      await onUpdateField(item.id, { links: parsed.links });
    }
  };

  const handleSingleLineKeyDown = (
    e: KeyboardEvent<HTMLInputElement>,
    item: Kegiatan,
    field: EditableField
  ) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.currentTarget.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
  };

  const handleTextareaKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancelEdit();
    }
    // Enter / Shift+Enter inside textarea inserts a newline naturally; blur saves
  };

  const handleCellActivateKeyDown = (
    e: KeyboardEvent<HTMLDivElement>,
    item: Kegiatan,
    field: EditableField
  ) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      startEdit(item, field);
    }
  };

  if (isLoading) {
    return (
      <div className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="divide-y divide-slate-200 dark:divide-slate-800">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="grid grid-cols-6 gap-4 px-4 py-3.5">
              <div className="h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="col-span-2 h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-4 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="rounded-md border border-slate-200 bg-white px-6 py-12 text-center dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
          {hasActiveFilters
            ? 'Tidak ada kegiatan yang cocok dengan filter saat ini.'
            : 'Belum ada kegiatan yang tercatat.'}
        </p>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {hasActiveFilters
            ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh data.'
            : 'Buka formulir "Tambah Kegiatan Baru" di atas untuk mulai mencatat kegiatan harian Anda.'}
        </p>
        {hasActiveFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="mt-4 rounded border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 dark:focus-visible:outline-teal-400"
          >
            Reset Filter
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-md border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <datalist id="kategori-suggestions-inline">
        {categorySuggestions.map((cat) => (
          <option key={cat} value={cat} />
        ))}
      </datalist>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[960px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-700 dark:border-slate-800 dark:bg-slate-900/90 dark:text-slate-300">
              <th scope="col" className="w-[130px] px-3.5 py-2.5">
                Tanggal
              </th>
              <th scope="col" className="min-w-[210px] px-3.5 py-2.5">
                Kegiatan
              </th>
              <th scope="col" className="w-[155px] px-3.5 py-2.5">
                Kategori
              </th>
              <th scope="col" className="w-[150px] px-3.5 py-2.5">
                Lokasi
              </th>
              <th scope="col" className="min-w-[220px] px-3.5 py-2.5">
                Keterangan
              </th>
              <th scope="col" className="min-w-[200px] px-3.5 py-2.5">
                Link dokumentasi
              </th>
              <th scope="col" className="w-[68px] px-3 py-2.5 text-right">
                Aksi
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {groupedByMonth.map((group) => (
              <Fragment key={group.monthKey}>
                <tr className="bg-slate-100/80 dark:bg-slate-800/60">
                  <td
                    colSpan={7}
                    className="px-3.5 py-2 text-xs font-semibold text-slate-700 tabular-nums dark:text-slate-200"
                  >
                    {group.label} · {group.rows.length} kegiatan
                  </td>
                </tr>

                {group.rows.map((item) => {
                  const isEditing = (field: EditableField) =>
                    activeEdit?.id === item.id && activeEdit.field === field;

                  return (
                    <tr
                      key={item.id}
                      className="align-top transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/35"
                    >
                      {/* Tanggal */}
                      <td className="px-3.5 py-2.5">
                        {isEditing('tanggal') ? (
                          <input
                            type="date"
                            aria-label="Edit tanggal kegiatan"
                            autoFocus
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onBlur={() => commitEdit(item, 'tanggal')}
                            onKeyDown={(e) => handleSingleLineKeyDown(e, item, 'tanggal')}
                            className="w-full rounded border border-[#0F5E59] bg-white px-2 py-1 text-xs text-slate-900 tabular-nums focus:outline-none dark:border-teal-400 dark:bg-slate-950 dark:text-slate-100"
                          />
                        ) : (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => startEdit(item, 'tanggal')}
                            onKeyDown={(e) => handleCellActivateKeyDown(e, item, 'tanggal')}
                            title="Klik untuk mengubah tanggal"
                            className="cursor-pointer rounded px-1 py-0.5 hover:bg-slate-200/60 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:hover:bg-slate-800 dark:focus-visible:outline-teal-400"
                          >
                            <div className="font-mono text-xs text-slate-700 tabular-nums dark:text-slate-300">
                              {formatTanggalIndo(item.tanggal)}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {formatTriwulanLabel(item.tanggal)}
                            </div>
                          </div>
                        )}
                      </td>

                      {/* Kegiatan */}
                      <td className="px-3.5 py-2.5">
                        {isEditing('nama') ? (
                          <input
                            type="text"
                            aria-label="Edit nama kegiatan"
                            maxLength={200}
                            autoFocus
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onBlur={() => commitEdit(item, 'nama')}
                            onKeyDown={(e) => handleSingleLineKeyDown(e, item, 'nama')}
                            className="w-full rounded border border-[#0F5E59] bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none dark:border-teal-400 dark:bg-slate-950 dark:text-slate-100"
                          />
                        ) : (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => startEdit(item, 'nama')}
                            onKeyDown={(e) => handleCellActivateKeyDown(e, item, 'nama')}
                            title="Klik untuk mengubah nama kegiatan"
                            className="cursor-pointer rounded px-1 py-0.5 font-medium text-slate-900 hover:bg-slate-200/60 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-slate-100 dark:hover:bg-slate-800 dark:focus-visible:outline-teal-400"
                          >
                            {item.nama}
                          </div>
                        )}
                      </td>

                      {/* Kategori */}
                      <td className="px-3.5 py-2.5">
                        {isEditing('kategori') ? (
                          <input
                            type="text"
                            aria-label="Edit kategori kegiatan"
                            list="kategori-suggestions-inline"
                            autoFocus
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onBlur={() => commitEdit(item, 'kategori')}
                            onKeyDown={(e) => handleSingleLineKeyDown(e, item, 'kategori')}
                            className="w-full rounded border border-[#0F5E59] bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none dark:border-teal-400 dark:bg-slate-950 dark:text-slate-100"
                          />
                        ) : (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => startEdit(item, 'kategori')}
                            onKeyDown={(e) => handleCellActivateKeyDown(e, item, 'kategori')}
                            title="Klik untuk mengubah kategori"
                            className="min-h-[26px] cursor-pointer rounded px-1 py-0.5 text-slate-700 hover:bg-slate-200/60 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-slate-300 dark:hover:bg-slate-800 dark:focus-visible:outline-teal-400"
                          >
                            {item.kategori ? (
                              <span>{item.kategori}</span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-600">—</span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Lokasi */}
                      <td className="px-3.5 py-2.5">
                        {isEditing('lokasi') ? (
                          <input
                            type="text"
                            aria-label="Edit lokasi kegiatan"
                            autoFocus
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onBlur={() => commitEdit(item, 'lokasi')}
                            onKeyDown={(e) => handleSingleLineKeyDown(e, item, 'lokasi')}
                            className="w-full rounded border border-[#0F5E59] bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none dark:border-teal-400 dark:bg-slate-950 dark:text-slate-100"
                          />
                        ) : (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => startEdit(item, 'lokasi')}
                            onKeyDown={(e) => handleCellActivateKeyDown(e, item, 'lokasi')}
                            title="Klik untuk mengubah lokasi"
                            className="min-h-[26px] cursor-pointer rounded px-1 py-0.5 text-slate-700 hover:bg-slate-200/60 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-slate-300 dark:hover:bg-slate-800 dark:focus-visible:outline-teal-400"
                          >
                            {item.lokasi ? (
                              <span>{item.lokasi}</span>
                            ) : (
                              <span className="text-slate-400 dark:text-slate-600">—</span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Keterangan */}
                      <td className="px-3.5 py-2.5">
                        {isEditing('keterangan') ? (
                          <textarea
                            aria-label="Edit keterangan kegiatan"
                            rows={3}
                            autoFocus
                            value={draftValue}
                            onChange={(e) => setDraftValue(e.target.value)}
                            onBlur={() => commitEdit(item, 'keterangan')}
                            onKeyDown={handleTextareaKeyDown}
                            className="w-full rounded border border-[#0F5E59] bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none dark:border-teal-400 dark:bg-slate-950 dark:text-slate-100"
                          />
                        ) : (
                          <div
                            role="button"
                            tabIndex={0}
                            onClick={() => startEdit(item, 'keterangan')}
                            onKeyDown={(e) => handleCellActivateKeyDown(e, item, 'keterangan')}
                            title="Klik untuk mengubah keterangan"
                            className="min-h-[26px] cursor-pointer rounded px-1 py-0.5 text-slate-700 hover:bg-slate-200/60 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-slate-300 dark:hover:bg-slate-800 dark:focus-visible:outline-teal-400"
                          >
                            {item.keterangan ? (
                              <LinkedDescription text={item.keterangan} />
                            ) : (
                              <span className="text-slate-400 dark:text-slate-600">—</span>
                            )}
                          </div>
                        )}
                      </td>

                      {/* Link dokumentasi */}
                      <td className="px-3.5 py-2.5">
                        {isEditing('links') ? (
                          <div>
                            <textarea
                              aria-label="Edit link dokumentasi"
                              rows={3}
                              autoFocus
                              value={draftValue}
                              onChange={(e) => setDraftValue(e.target.value)}
                              onBlur={() => commitEdit(item, 'links')}
                              onKeyDown={handleTextareaKeyDown}
                              placeholder="Satu link per baris"
                              className="w-full rounded border border-[#0F5E59] bg-white px-2 py-1 font-mono text-xs text-slate-900 focus:outline-none dark:border-teal-400 dark:bg-slate-950 dark:text-slate-100"
                            />
                            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                              Klik di luar untuk simpan · Esc untuk batal
                            </p>
                          </div>
                        ) : (
                          <div className="flex flex-col items-start gap-1.5">
                            {item.links.length > 0 && (
                              <div className="flex flex-wrap gap-1.5">
                                {item.links.map((url) => (
                                  <a
                                    key={url}
                                    href={url}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    title={url}
                                    className="inline-flex items-center gap-1 rounded border border-teal-200 bg-teal-50/80 px-2 py-0.5 text-xs font-medium text-[#0F5E59] transition-colors hover:border-[#0F5E59] hover:bg-teal-100/80 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:border-teal-800 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:border-teal-500 dark:hover:bg-teal-900/60 dark:focus-visible:outline-teal-400"
                                  >
                                    <span>{getLinkLabel(url)}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                                  </a>
                                ))}
                              </div>
                            )}
                            <button
                              type="button"
                              onClick={() => startEdit(item, 'links')}
                              className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-200/70 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 dark:focus-visible:outline-teal-400"
                            >
                              <Link2 className="h-3 w-3" aria-hidden="true" />
                              <span>Ubah link</span>
                            </button>
                          </div>
                        )}
                      </td>

                      {/* Aksi */}
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onRequestDelete(item)}
                          aria-label={`Hapus kegiatan ${item.nama}`}
                          title="Hapus kegiatan"
                          className="inline-flex h-8 w-8 items-center justify-center rounded text-slate-500 transition-colors hover:bg-red-50 hover:text-red-700 focus-visible:outline-2 focus-visible:outline-red-600 dark:text-slate-400 dark:hover:bg-red-950/60 dark:hover:text-red-400"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </Fragment>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
