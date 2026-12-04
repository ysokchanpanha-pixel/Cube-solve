import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyMoves, createSolvedCube, isCubeSolved } from '../algorithms/cubeMoves';
import { generateScramble } from '../algorithms/scrambleGenerator';
import { Cube3D, QueuedMove } from '../components/Cube3D';
import { CustomButton } from '../components/CustomButton';
import { MoveCard } from '../components/MoveCard';
import { ProgressBar } from '../components/ProgressBar';
import { playSolvedChime, playTurnSound, triggerHaptic } from '../services/audioService';
import {
  ANIMATION_DURATION_MS,
  AppLanguage,
  AppSettings,
  CubeState,
  FaceId,
  MoveNotation,
} from '../utils/constants';
import { getMoveExplanation } from '../utils/helpers';
import { t } from '../utils/i18n';

interface SolverScreenProps {
  initialState: CubeState;
  solutionMoves: MoveNotation[];
  solveElapsedMs: number;
  solveErrors: string[] | null;
  onGenerateNewSolve: (state: CubeState) => void;
  settings: AppSettings;
}

export function SolverScreen({
  initialState,
  solutionMoves,
  solveElapsedMs,
  solveErrors,
  onGenerateNewSolve,
  settings,
}: SolverScreenProps) {
  const [stepIndex, setStepIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [queuedMove, setQueuedMove] = useState<QueuedMove | null>(null);
  const moveIdRef = useRef(0);
  const lang: AppLanguage = settings.language;

  // Reset playback when a new solution arrives
  useEffect(() => {
    setStepIndex(0);
    setIsPlaying(false);
  }, [initialState, solutionMoves]);

  // Precompute all intermediate cube states for instant step synchronization
  const statesByStep = useMemo(() => {
    const list: CubeState[] = [initialState];
    let curr = initialState;
    for (const mv of solutionMoves) {
      curr = applyMoves(curr, [mv]);
      list.push(curr);
    }
    return list;
  }, [initialState, solutionMoves]);

  const currentCubeState = statesByStep[stepIndex] ?? initialState;
  const totalMoves = solutionMoves.length;
  const isFinished = stepIndex >= totalMoves;
  const activeMove = stepIndex < totalMoves ? solutionMoves[stepIndex] : null;
  const highlightFace = activeMove ? (activeMove[0] as FaceId) : null;

  const handleNext = useCallback(() => {
    if (stepIndex >= totalMoves) {
      setIsPlaying(false);
      return;
    }
    const mv = solutionMoves[stepIndex];
    const nextIdx = stepIndex + 1;
    setStepIndex(nextIdx);
    moveIdRef.current += 1;
    setQueuedMove({ id: moveIdRef.current, move: mv, reverse: false });

    if (nextIdx >= totalMoves) {
      playSolvedChime(settings.soundEnabled);
      setIsPlaying(false);
    } else {
      playTurnSound(settings.soundEnabled);
    }
    triggerHaptic(settings.hapticsEnabled, 10);
  }, [settings.hapticsEnabled, settings.soundEnabled, solutionMoves, stepIndex, totalMoves]);

  const handlePrev = useCallback(() => {
    if (stepIndex <= 0) return;
    setIsPlaying(false);
    const mv = solutionMoves[stepIndex - 1];
    setStepIndex((i) => i - 1);
    moveIdRef.current += 1;
    setQueuedMove({ id: moveIdRef.current, move: mv, reverse: true });
    playTurnSound(settings.soundEnabled);
    triggerHaptic(settings.hapticsEnabled, 10);
  }, [settings.hapticsEnabled, settings.soundEnabled, solutionMoves, stepIndex]);

  const handleRestart = useCallback(() => {
    setIsPlaying(false);
    setStepIndex(0);
    triggerHaptic(settings.hapticsEnabled, 12);
  }, [settings.hapticsEnabled]);

  // Autoplay loop synchronized with animation duration
  useEffect(() => {
    if (!isPlaying) return;
    if (stepIndex >= totalMoves) {
      setIsPlaying(false);
      return;
    }
    const delay = ANIMATION_DURATION_MS[settings.animationSpeed] + 130;
    const timer = window.setTimeout(() => {
      handleNext();
    }, delay);
    return () => window.clearTimeout(timer);
  }, [handleNext, isPlaying, settings.animationSpeed, stepIndex, totalMoves]);

  const handleDemoScramble = () => {
    const scr = generateScramble(20);
    const scrambled = applyMoves(createSolvedCube(), scr);
    onGenerateNewSolve(scrambled);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Left: 3D Cube + Active Step Instruction & Playback Controls */}
      <section className="lg:col-span-7 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              {t(lang, 'solverTitle')}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {totalMoves} {t(lang, 'totalMoves').toLowerCase()}
              {solveElapsedMs > 0 ? ` · Computed in ${solveElapsedMs.toFixed(0)} ms` : ''}
            </p>
          </div>
          <CustomButton
            variant="secondary"
            size="sm"
            icon={<Shuffle className="w-4 h-4" />}
            onClick={handleDemoScramble}
          >
            New Scramble
          </CustomButton>
        </div>

        {solveErrors && solveErrors.length > 0 && (
          <div className="rounded-xl p-3.5 border border-rose-500/30 bg-rose-500/10 text-xs text-rose-700 dark:text-rose-300 space-y-1">
            {solveErrors.map((err, i) => (
              <p key={i}>{err}</p>
            ))}
          </div>
        )}

        <div className="h-[270px] sm:h-[380px] w-full rounded-xl bg-slate-50 dark:bg-[#0A0C12] overflow-hidden">
          <Cube3D
            cubeState={currentCubeState}
            queuedMove={queuedMove}
            highlightFace={highlightFace}
            animationSpeed={settings.animationSpeed}
            theme={settings.theme}
          />
        </div>

        <ProgressBar
          current={stepIndex}
          total={totalMoves}
          label={`${t(lang, 'currentStep')}: ${stepIndex}/${totalMoves} · ${t(lang, 'remainingMoves')}: ${Math.max(0, totalMoves - stepIndex)}`}
        />

        {/* Current Move Explanation Box */}
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#1A2030] p-3.5 sm:p-4 flex items-center justify-between gap-3">
          {totalMoves === 0 && isCubeSolved(initialState) ? (
            <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 font-medium text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>Cube is already solved. Tap New Scramble to test the Kociemba solver.</span>
            </div>
          ) : isFinished ? (
            <div className="flex items-center gap-2.5 text-emerald-600 dark:text-emerald-400 font-semibold text-sm">
              <CheckCircle2 className="w-5 h-5 shrink-0" />
              <span>{t(lang, 'solvedStateReached')}</span>
            </div>
          ) : activeMove ? (
            <div className="flex items-center gap-3 min-w-0">
              <span className="w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-indigo-600 text-white font-mono-tabular text-lg font-bold flex items-center justify-center shrink-0">
                {activeMove}
              </span>
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Step {stepIndex + 1} of {totalMoves}
                </p>
                <p className="text-sm font-medium text-slate-900 dark:text-white leading-snug">
                  {getMoveExplanation(activeMove, lang)}
                </p>
              </div>
            </div>
          ) : null}
        </div>

        {/* Playback Controls */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <CustomButton
            variant="secondary"
            className="w-full px-3!"
            disabled={stepIndex <= 0}
            icon={<ChevronLeft className="w-4 h-4" />}
            onClick={handlePrev}
          >
            {t(lang, 'prevStep')}
          </CustomButton>
          <CustomButton
            variant="primary"
            className="w-full px-3!"
            disabled={totalMoves === 0}
            icon={isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            onClick={() => {
              if (isFinished) {
                setStepIndex(0);
                setIsPlaying(true);
              } else {
                setIsPlaying((p) => !p);
              }
            }}
          >
            {isPlaying ? t(lang, 'pause') : t(lang, 'play')}
          </CustomButton>
          <CustomButton
            variant="secondary"
            className="w-full px-3!"
            disabled={isFinished}
            icon={<ChevronRight className="w-4 h-4" />}
            onClick={handleNext}
          >
            {t(lang, 'nextStep')}
          </CustomButton>
          <CustomButton
            variant="ghost"
            className="w-full px-3!"
            disabled={stepIndex === 0}
            icon={<RotateCcw className="w-4 h-4" />}
            onClick={handleRestart}
          >
            {t(lang, 'restart')}
          </CustomButton>
        </div>
      </section>

      {/* Right: Complete Move Sequence & Step Cards */}
      <section className="lg:col-span-5 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Move Sequence
          </h2>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {totalMoves} moves
          </span>
        </div>

        {totalMoves > 0 && (
          <div className="flex flex-wrap gap-1.5 pb-2 border-b border-slate-100 dark:border-white/5">
            {solutionMoves.map((mv, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(idx);
                }}
                className={`min-w-[34px] h-8 px-2 rounded-lg font-mono-tabular text-xs font-semibold transition-colors cursor-pointer ${
                  idx === stepIndex
                    ? 'bg-indigo-600 text-white'
                    : idx < stepIndex
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-slate-100 dark:bg-[#1A2030] text-slate-700 dark:text-slate-300'
                }`}
              >
                {mv}
              </button>
            ))}
          </div>
        )}

        <div className="max-h-[430px] overflow-y-auto space-y-2 pr-1">
          {solutionMoves.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-6 text-center">
              Scramble or scan a cube to generate a step-by-step Kociemba solution.
            </p>
          ) : (
            solutionMoves.map((mv, idx) => (
              <MoveCard
                key={idx}
                move={mv}
                stepNumber={idx + 1}
                isCurrent={idx === stepIndex}
                isCompleted={idx < stepIndex}
                language={lang}
                onClick={() => {
                  setIsPlaying(false);
                  setStepIndex(idx);
                }}
              />
            ))
          )}
        </div>
      </section>
    </div>
  );
}
