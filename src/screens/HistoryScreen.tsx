import { Trash2, Trophy } from 'lucide-react';
import { useMemo, useState } from 'react';
import { CustomButton } from '../components/CustomButton';
import { AppLanguage, SolveRecord } from '../utils/constants';
import { calculateTrimmedAverage, formatDateShort, formatTimeMs } from '../utils/helpers';
import { t } from '../utils/i18n';

interface HistoryScreenProps {
  history: SolveRecord[];
  onDelete: (id: string) => void;
  onClearAll: () => void;
  language: AppLanguage;
}

export function HistoryScreen({
  history,
  onDelete,
  onClearAll,
  language,
}: HistoryScreenProps) {
  const [confirmClear, setConfirmClear] = useState(false);

  const validTimes = useMemo(
    () => history.filter((r) => !r.dnf).map((r) => r.timeMs),
    [history]
  );

  const best = validTimes.length ? Math.min(...validTimes) : null;
  const mean = validTimes.length
    ? validTimes.reduce((a, b) => a + b, 0) / validTimes.length
    : null;
  const ao5 = calculateTrimmedAverage(validTimes, 5);
  const ao12 = calculateTrimmedAverage(validTimes, 12);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/5">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {t(language, 'historyTitle')}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {history.length} saved solves stored locally on this device
            </p>
          </div>
          {history.length > 0 && (
            <div className="flex items-center gap-2">
              {confirmClear ? (
                <>
                  <CustomButton
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      onClearAll();
                      setConfirmClear(false);
                    }}
                  >
                    Confirm Clear
                  </CustomButton>
                  <CustomButton
                    variant="ghost"
                    size="sm"
                    onClick={() => setConfirmClear(false)}
                  >
                    Cancel
                  </CustomButton>
                </>
              ) : (
                <CustomButton
                  variant="ghost"
                  size="sm"
                  icon={<Trash2 className="w-4 h-4" />}
                  onClick={() => setConfirmClear(true)}
                >
                  {t(language, 'clearAll')}
                </CustomButton>
              )}
            </div>
          )}
        </div>

        {/* Summary KPI Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-5">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(language, 'bestTime')}</p>
            <p className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {best !== null ? formatTimeMs(best) : '--.--'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(language, 'meanTime')}</p>
            <p className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {mean !== null ? formatTimeMs(mean) : '--.--'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(language, 'ao5')}</p>
            <p className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {ao5 !== null ? formatTimeMs(ao5) : '--.--'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">{t(language, 'ao12')}</p>
            <p className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white mt-0.5">
              {ao12 !== null ? formatTimeMs(ao12) : '--.--'}
            </p>
          </div>
        </div>
      </section>

      {/* Records List */}
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] overflow-hidden">
        {history.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Trophy className="w-8 h-8 mx-auto text-slate-400" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t(language, 'noSolvesYet')}
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-white/5">
            {history.map((item, idx) => {
              const isPb = best !== null && item.timeMs === best && !item.dnf;
              return (
                <div
                  key={item.id}
                  className="px-4 sm:px-5 py-3.5 flex items-center justify-between gap-3 sm:gap-4 hover:bg-slate-50 dark:hover:bg-white/[0.02]"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <span className="w-7 text-xs font-mono-tabular text-slate-400 dark:text-slate-500 shrink-0">
                      #{history.length - idx}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white">
                          {item.dnf ? 'DNF' : formatTimeMs(item.timeMs)}
                        </span>
                        {isPb && (
                          <span className="text-xs font-semibold text-amber-500">PB</span>
                        )}
                        <span className="text-xs text-slate-400 dark:text-slate-500">
                          · {formatDateShort(item.date)}
                        </span>
                      </div>
                      <p className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {item.scramble || 'Solved cube'}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onDelete(item.id)}
                    aria-label={t(language, 'deleteRecord')}
                    className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
