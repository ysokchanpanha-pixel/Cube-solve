import {
  BookOpen,
  Camera,
  Edit3,
  Play,
  RotateCcw,
  Shuffle,
  Timer,
  Trophy,
} from 'lucide-react';
import { useState } from 'react';
import { Cube3D, QueuedMove } from '../components/Cube3D';
import { CustomButton } from '../components/CustomButton';
import {
  AppLanguage,
  AppScreen,
  AppSettings,
  CubeState,
  MoveNotation,
  SolveRecord,
} from '../utils/constants';
import { formatDateShort, formatTimeMs } from '../utils/helpers';
import { t } from '../utils/i18n';

interface HomeScreenProps {
  cubeState: CubeState;
  queuedMove: QueuedMove | null;
  isSolved: boolean;
  onPerformMove: (move: MoveNotation) => void;
  onScramble: () => void;
  onReset: () => void;
  onSolveCurrent: () => void;
  onNavigate: (screen: AppScreen) => void;
  history: SolveRecord[];
  settings: AppSettings;
}

const QUICK_MOVES: MoveNotation[] = ['U', "U'", 'R', "R'", 'F', "F'", 'L', "L'", 'D', "D'", 'B', "B'"];

export function HomeScreen({
  cubeState,
  queuedMove,
  isSolved,
  onPerformMove,
  onScramble,
  onReset,
  onSolveCurrent,
  onNavigate,
  history,
  settings,
}: HomeScreenProps) {
  const [autoRotate, setAutoRotate] = useState(true);
  const lang: AppLanguage = settings.language;

  const validSolves = history.filter((r) => !r.dnf);
  const bestRecord = validSolves.length
    ? validSolves.reduce((best, curr) => (curr.timeMs < best.timeMs ? curr : best))
    : null;
  const recentSolves = history.slice(0, 4);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
      {/* Primary Interactive 3D Cube Viewport */}
      <section className="lg:col-span-7 min-w-0 flex flex-col rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 pt-4 pb-2">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              3D Interactive Cube
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t(lang, 'interactiveCubeHint')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setAutoRotate((v) => !v)}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              autoRotate
                ? 'border-indigo-500/50 bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            {autoRotate ? 'Orbiting' : 'Manual Orbit'}
          </button>
        </div>

        <div className="relative h-[270px] sm:h-[390px] lg:h-[420px] w-full">
          <Cube3D
            cubeState={cubeState}
            queuedMove={queuedMove}
            autoRotate={autoRotate}
            animationSpeed={settings.animationSpeed}
            theme={settings.theme}
          />
        </div>

        {/* Manual Turn Bar & Scramble Controls */}
        <div className="px-4 sm:px-6 pb-4 pt-2 border-t border-slate-100 dark:border-white/5 space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {QUICK_MOVES.map((mv) => (
              <button
                key={mv}
                type="button"
                onClick={() => onPerformMove(mv)}
                className="min-w-[38px] min-h-[38px] px-2.5 rounded-lg font-mono-tabular text-xs font-semibold bg-slate-100 dark:bg-[#1A2030] text-slate-800 dark:text-slate-200 hover:bg-indigo-600 hover:text-white transition-colors cursor-pointer"
              >
                {mv}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <CustomButton
              variant="secondary"
              size="sm"
              icon={<Shuffle className="w-4 h-4" />}
              onClick={onScramble}
            >
              {t(lang, 'scrambleCube')}
            </CustomButton>
            <CustomButton
              variant="ghost"
              size="sm"
              icon={<RotateCcw className="w-4 h-4" />}
              onClick={onReset}
            >
              {t(lang, 'resetCube')}
            </CustomButton>
          </div>
        </div>
      </section>

      {/* Right Column: Hero Welcome, Actions & Best/Recent History */}
      <div className="lg:col-span-5 min-w-0 flex flex-col gap-5 sm:gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-6 space-y-5">
          <div className="space-y-2">
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white text-balance">
              {t(lang, 'welcomeTitle')}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
              {t(lang, 'welcomeSubtitle')}
            </p>
          </div>

          <div className="space-y-2.5">
            <CustomButton
              variant="primary"
              size="lg"
              className="w-full"
              icon={<Play className="w-4 h-4" />}
              onClick={() => (isSolved ? onNavigate('manual') : onSolveCurrent())}
            >
              {t(lang, 'solveMyCube')}
            </CustomButton>

            <div className="grid grid-cols-2 gap-2 sm:gap-2.5">
              <CustomButton
                variant="secondary"
                className="w-full px-2.5! sm:px-5!"
                icon={<Camera className="w-4 h-4 text-indigo-500" />}
                onClick={() => onNavigate('scan')}
              >
                {t(lang, 'scanCube')}
              </CustomButton>
              <CustomButton
                variant="secondary"
                className="w-full px-2.5! sm:px-5!"
                icon={<Edit3 className="w-4 h-4 text-indigo-500" />}
                onClick={() => onNavigate('manual')}
              >
                {t(lang, 'manualInput')}
              </CustomButton>
              <CustomButton
                variant="secondary"
                className="w-full px-2.5! sm:px-5!"
                icon={<Timer className="w-4 h-4 text-indigo-500" />}
                onClick={() => onNavigate('practice')}
              >
                {t(lang, 'practiceMode')}
              </CustomButton>
              <CustomButton
                variant="secondary"
                className="w-full px-2.5! sm:px-5!"
                icon={<BookOpen className="w-4 h-4 text-indigo-500" />}
                onClick={() => onNavigate('tutorial')}
              >
                {t(lang, 'learnToSolve')}
              </CustomButton>
            </div>
          </div>
        </section>

        {/* Personal Best + Recent History */}
        <section className="flex-1 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-6 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-3">
            <div className="flex items-center gap-2.5">
              <Trophy className="w-4 h-4 text-amber-500 shrink-0" />
              <span className="text-sm font-medium text-slate-600 dark:text-slate-300">
                {t(lang, 'bestTime')}
              </span>
            </div>
            <span className="text-2xl font-bold font-mono-tabular text-slate-900 dark:text-white">
              {bestRecord ? formatTimeMs(bestRecord.timeMs) : '--.--'}
            </span>
          </div>

          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t(lang, 'recentHistory')}
              </h3>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigate('history')}
                  className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                >
                  View all
                </button>
              )}
            </div>

            {recentSolves.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                {t(lang, 'noSolvesYet')}
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-white/5">
                {recentSolves.map((item) => (
                  <div
                    key={item.id}
                    className="py-2 flex items-center justify-between gap-3 text-xs"
                  >
                    <span className="font-mono-tabular font-semibold text-sm text-slate-900 dark:text-slate-100">
                      {item.dnf ? 'DNF' : formatTimeMs(item.timeMs)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 truncate">
                      {item.scramble || 'Solved cube'}
                    </span>
                    <span className="text-slate-400 dark:text-slate-500 whitespace-nowrap shrink-0">
                      {formatDateShort(item.date)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
