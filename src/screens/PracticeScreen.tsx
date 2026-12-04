import { Play, RotateCcw, Shuffle, Square, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { applyMoves, createSolvedCube } from '../algorithms/cubeMoves';
import { generateScramble } from '../algorithms/scrambleGenerator';
import { Cube3D } from '../components/Cube3D';
import { CustomButton } from '../components/CustomButton';
import { useTimer } from '../hooks/useTimer';
import { playSolvedChime, triggerHaptic } from '../services/audioService';
import { AppLanguage, AppSettings, MoveNotation, SolveRecord } from '../utils/constants';
import { calculateTrimmedAverage, formatDateShort, formatTimeMs } from '../utils/helpers';
import { t } from '../utils/i18n';

interface PracticeScreenProps {
  history: SolveRecord[];
  onSaveSolve: (record: SolveRecord) => void;
  onDeleteSolve: (id: string) => void;
  settings: AppSettings;
}

export function PracticeScreen({
  history,
  onSaveSolve,
  onDeleteSolve,
  settings,
}: PracticeScreenProps) {
  const [scrambleMoves, setScrambleMoves] = useState<MoveNotation[]>(() => generateScramble(20));
  const lang: AppLanguage = settings.language;

  const scrambleText = useMemo(() => scrambleMoves.join(' '), [scrambleMoves]);
  const scrambledPreviewState = useMemo(
    () => applyMoves(createSolvedCube(), scrambleMoves),
    [scrambleMoves]
  );

  const handleTimerStop = useCallback(
    (finalMs: number) => {
      playSolvedChime(settings.soundEnabled);
      triggerHaptic(settings.hapticsEnabled, 25);
      onSaveSolve({
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        timeMs: finalMs,
        scramble: scrambleText,
        date: new Date().toISOString(),
        source: 'practice',
      });
      setScrambleMoves(generateScramble(20));
    },
    [onSaveSolve, scrambleText, settings.hapticsEnabled, settings.soundEnabled]
  );

  const { phase, elapsedMs, start, stop, reset } = useTimer(handleTimerStop);

  const toggleTimer = useCallback(() => {
    if (phase === 'running') {
      stop();
    } else {
      triggerHaptic(settings.hapticsEnabled, 12);
      start();
    }
  }, [phase, settings.hapticsEnabled, start, stop]);

  // Keyboard Spacebar WCA-style control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      if (phase === 'running') {
        stop();
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code !== 'Space') return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      e.preventDefault();
      if (phase !== 'running') {
        start();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [phase, start, stop]);

  const validTimes = useMemo(
    () => history.filter((r) => !r.dnf).map((r) => r.timeMs),
    [history]
  );

  const best = validTimes.length ? Math.min(...validTimes) : null;
  const ao5 = calculateTrimmedAverage(validTimes, 5);
  const ao12 = calculateTrimmedAverage(validTimes, 12);
  const mean = validTimes.length
    ? validTimes.reduce((a, b) => a + b, 0) / validTimes.length
    : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Left: Scramble + Interactive Timer Pad */}
      <section className="lg:col-span-8 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">
            {t(lang, 'practiceTitle')}
          </h1>
          <CustomButton
            variant="secondary"
            size="sm"
            icon={<Shuffle className="w-4 h-4" />}
            onClick={() => setScrambleMoves(generateScramble(20))}
          >
            {t(lang, 'newScramble')}
          </CustomButton>
        </div>

        {/* Scramble String */}
        <div className="rounded-xl bg-slate-100 dark:bg-[#1A2030] px-4 py-3.5 text-center">
          <p className="font-mono-tabular text-sm sm:text-base font-semibold tracking-wide text-slate-900 dark:text-slate-100">
            {scrambleText}
          </p>
        </div>

        {/* Interactive Timer Touch Pad */}
        <button
          type="button"
          onClick={toggleTimer}
          className={`w-full min-h-[210px] rounded-2xl border flex flex-col items-center justify-center gap-3 p-6 transition-colors cursor-pointer select-none focus-visible:outline-2 focus-visible:outline-indigo-500 ${
            phase === 'running'
              ? 'border-emerald-500/60 bg-emerald-500/10'
              : 'border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0C12] hover:border-indigo-500/50'
          }`}
        >
          <span
            className={`text-4xl sm:text-7xl font-bold font-mono-tabular ${
              phase === 'running'
                ? 'text-emerald-600 dark:text-emerald-400'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {formatTimeMs(elapsedMs)}
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            {phase === 'running' ? 'Tap anywhere or press Space to stop' : t(lang, 'holdSpaceOrTap')}
          </span>
        </button>

        {/* Controls */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <CustomButton
              variant={phase === 'running' ? 'danger' : 'primary'}
              icon={phase === 'running' ? <Square className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              onClick={toggleTimer}
            >
              {phase === 'running' ? 'Stop Timer' : 'Start Timer'}
            </CustomButton>
            <CustomButton
              variant="ghost"
              icon={<RotateCcw className="w-4 h-4" />}
              onClick={reset}
            >
              Reset
            </CustomButton>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>
              {t(lang, 'personalBest')}:{' '}
              <strong className="font-mono-tabular text-slate-900 dark:text-white">
                {best !== null ? formatTimeMs(best) : '--.--'}
              </strong>
            </span>
            <span>
              {t(lang, 'ao5')}:{' '}
              <strong className="font-mono-tabular text-slate-900 dark:text-white">
                {ao5 !== null ? formatTimeMs(ao5) : '--.--'}
              </strong>
            </span>
            <span>
              {t(lang, 'ao12')}:{' '}
              <strong className="font-mono-tabular text-slate-900 dark:text-white">
                {ao12 !== null ? formatTimeMs(ao12) : '--.--'}
              </strong>
            </span>
          </div>
        </div>
      </section>

      {/* Right: 3D Scramble Preview + Session Stats & Recent Solves */}
      <div className="lg:col-span-4 min-w-0 space-y-5 sm:space-y-6">
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-5 space-y-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Scramble Preview
          </h2>
          <div className="h-[200px] w-full rounded-xl bg-slate-50 dark:bg-[#0A0C12] overflow-hidden">
            <Cube3D
              cubeState={scrambledPreviewState}
              autoRotate={false}
              animationSpeed={settings.animationSpeed}
              theme={settings.theme}
            />
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-2 gap-3 pb-3 border-b border-slate-100 dark:border-white/5">
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'totalSolves')}</p>
              <p className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
                {validTimes.length}
              </p>
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">{t(lang, 'meanTime')}</p>
              <p className="text-lg font-bold font-mono-tabular text-slate-900 dark:text-white">
                {mean !== null ? formatTimeMs(mean) : '--.--'}
              </p>
            </div>
          </div>

          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Session History
          </h3>

          {history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
              {t(lang, 'noSolvesYet')}
            </p>
          ) : (
            <div className="max-h-[240px] overflow-y-auto divide-y divide-slate-100 dark:divide-white/5">
              {history.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="py-2 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-mono-tabular font-semibold text-sm text-slate-900 dark:text-white">
                      {formatTimeMs(item.timeMs)}
                    </span>
                    <span className="ml-2 text-slate-400 dark:text-slate-500">
                      {formatDateShort(item.date)}
                    </span>
                  </div>
                  <button
                    type="button"
                    aria-label="Delete solve"
                    onClick={() => onDeleteSolve(item.id)}
                    className="p-2 text-slate-400 hover:text-rose-500 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
