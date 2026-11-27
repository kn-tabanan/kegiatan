import { getTriwulanFromDate } from '../lib/export';
import {
  TRIWULAN_LIST,
  type Kegiatan,
  type TriwulanNumber,
} from '../types/kegiatan';

interface TriwulanCardsProps {
  items: Kegiatan[];
  selectedTriwulan: TriwulanNumber | 'all';
  selectedYear: string;
  onSelectTriwulan: (tw: TriwulanNumber | 'all') => void;
}

export function TriwulanCards({
  items,
  selectedTriwulan,
  selectedYear,
  onSelectTriwulan,
}: TriwulanCardsProps) {
  const counts = new Map<TriwulanNumber, { activities: number; links: number }>([
    [1, { activities: 0, links: 0 }],
    [2, { activities: 0, links: 0 }],
    [3, { activities: 0, links: 0 }],
    [4, { activities: 0, links: 0 }],
  ]);

  for (const item of items) {
    const tw = getTriwulanFromDate(item.tanggal);
    if (!tw) continue;
    const entry = counts.get(tw);
    if (entry) {
      entry.activities += 1;
      entry.links += item.links.length;
    }
  }

  const scopeLabel =
    selectedYear !== 'all' ? `Tahun ${selectedYear}` : 'Semua tahun';

  return (
    <section aria-label="Ringkasan kegiatan per triwulan" className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400">
          <h2 className="font-semibold text-slate-800 dark:text-slate-200">
            Rekap Triwulan
          </h2>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{scopeLabel}</span>
        </div>

        {selectedTriwulan !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectTriwulan('all')}
            className="text-xs font-medium text-[#0F5E59] hover:underline focus-visible:outline-2 focus-visible:outline-[#0F5E59] dark:text-teal-400 dark:focus-visible:outline-teal-400"
          >
            Tampilkan semua triwulan
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {TRIWULAN_LIST.map((tw) => {
          const stat = counts.get(tw.id) ?? { activities: 0, links: 0 };
          const isSelected = selectedTriwulan === tw.id;

          return (
            <button
              key={tw.id}
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectTriwulan(isSelected ? 'all' : tw.id)}
              className={`group flex flex-col justify-between rounded-md border p-4 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0F5E59] dark:focus-visible:outline-teal-400 ${
                isSelected
                  ? 'border-[#0F5E59] bg-teal-50/70 dark:border-teal-500 dark:bg-teal-950/40'
                  : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/80 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700 dark:hover:bg-slate-800/50'
              }`}
            >
              <div className="flex w-full items-baseline justify-between gap-2">
                <span
                  className={`text-sm font-semibold ${
                    isSelected
                      ? 'text-[#0F5E59] dark:text-teal-300'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                >
                  {tw.label}
                </span>
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  {tw.period}
                </span>
              </div>

              <div className="mt-2.5 flex items-baseline justify-between gap-2">
                <span className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums dark:text-slate-50">
                  {stat.activities}{' '}
                  <span className="text-sm font-normal text-slate-600 dark:text-slate-400">
                    kegiatan
                  </span>
                </span>
                <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                  {stat.links} link
                </span>
              </div>

              <div className="mt-2 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                {isSelected ? (
                  <span className="text-[#0F5E59] dark:text-teal-300">
                    Filter aktif · Klik untuk batalkan
                  </span>
                ) : (
                  <span className="group-hover:text-slate-700 dark:group-hover:text-slate-300">
                    Klik untuk saring {tw.label}
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
