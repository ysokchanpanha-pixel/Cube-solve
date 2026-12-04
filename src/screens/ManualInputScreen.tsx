import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eraser,
  Play,
  RotateCcw,
  Shuffle,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useMemo, useRef, useState } from 'react';
import { applyMoves, createSolvedCube, FACE_OFFSET } from '../algorithms/cubeMoves';
import { validateCubeState } from '../algorithms/cubeValidator';
import { generateScramble } from '../algorithms/scrambleGenerator';
import { Cube3D } from '../components/Cube3D';
import { CustomButton } from '../components/CustomButton';
import { playTurnSound, triggerHaptic } from '../services/audioService';
import {
  AppLanguage,
  AppSettings,
  COLOR_META,
  CubeColor,
  CubeState,
  FaceId,
} from '../utils/constants';
import { t } from '../utils/i18n';

interface ManualInputScreenProps {
  initialState: (CubeColor | null)[];
  onSolveState: (state: CubeState) => void;
  settings: AppSettings;
}

const INPUT_FACES: { face: FaceId; label: string; centerColor: CubeColor; hint: string }[] = [
  { face: 'F', label: 'Front', centerColor: 'G', hint: 'Green center facing you · White on top' },
  { face: 'R', label: 'Right', centerColor: 'R', hint: 'Red center · Turn cube right side toward you' },
  { face: 'B', label: 'Back', centerColor: 'B', hint: 'Blue center · Turn cube back side toward you' },
  { face: 'L', label: 'Left', centerColor: 'O', hint: 'Orange center · Turn cube left side toward you' },
  { face: 'U', label: 'Top', centerColor: 'W', hint: 'White center · Tilt top toward you' },
  { face: 'D', label: 'Bottom', centerColor: 'Y', hint: 'Yellow center · Tilt bottom toward you' },
];

// Order matching user reference: White, Green, Red, Blue, Orange, Yellow
const CIRCLE_COLORS: CubeColor[] = ['W', 'G', 'R', 'B', 'O', 'Y'];

export function ManualInputScreen({
  initialState,
  onSolveState,
  settings,
}: ManualInputScreenProps) {
  const [draftState, setDraftState] = useState<(CubeColor | null)[]>(() => [...initialState]);
  const [activeFaceIdx, setActiveFaceIdx] = useState(0);
  const [slideDir, setSlideDir] = useState(1);
  const [cameraPreset, setCameraPreset] = useState<{ id: number; face: FaceId } | null>({
    id: 1,
    face: 'F',
  });
  const presetCounterRef = useRef(1);
  const [selectedColor, setSelectedColor] = useState<CubeColor>('G');
  const lang: AppLanguage = settings.language;

  const currentFaceInfo = INPUT_FACES[activeFaceIdx];
  const currentFace = currentFaceInfo.face;
  const faceOffset = FACE_OFFSET[currentFace];

  const selectFace = (nextIdx: number) => {
    if (nextIdx === activeFaceIdx || nextIdx < 0 || nextIdx >= INPUT_FACES.length) return;
    setSlideDir(nextIdx > activeFaceIdx ? 1 : -1);
    setActiveFaceIdx(nextIdx);
    presetCounterRef.current += 1;
    setCameraPreset({ id: presetCounterRef.current, face: INPUT_FACES[nextIdx].face });
  };

  const counts = useMemo(() => {
    const map: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
    draftState.forEach((c) => {
      if (c) map[c]++;
    });
    return map;
  }, [draftState]);

  const filledCount = useMemo(
    () => draftState.filter((c) => c !== null).length,
    [draftState]
  );

  const validation = useMemo(() => {
    if (filledCount < 54) {
      return {
        valid: false,
        errors: [`${54 - filledCount} squares still need a color (${filledCount}/54 filled).`],
      };
    }
    return validateCubeState(draftState as CubeState);
  }, [draftState, filledCount]);

  const handleTapSquare = (cellIdx: number) => {
    const globalIdx = faceOffset + cellIdx;
    setDraftState((prev) => {
      const next = [...prev];
      next[globalIdx] = selectedColor;
      return next;
    });
    playTurnSound(settings.soundEnabled);
    triggerHaptic(settings.hapticsEnabled, 8);
  };

  const handleClearBlank = () => {
    setDraftState(Array<CubeColor | null>(54).fill(null));
    selectFace(0);
  };

  const handleLoadScramble = () => {
    const seq = generateScramble(20);
    setDraftState(applyMoves(createSolvedCube(), seq));
    playTurnSound(settings.soundEnabled);
  };

  const handleFillSolved = () => {
    setDraftState(createSolvedCube());
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Main Sleek 3x3 Face Pad + 6 Circular Color Buttons */}
      <section className="lg:col-span-7 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-[#0A0E17] text-white p-4 sm:p-7 space-y-5 sm:space-y-6">
        {/* Top Header + Quick Utilities */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg sm:text-xl font-bold text-white">
              {t(lang, 'manualInputTitle')}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Face {activeFaceIdx + 1} of 6 · {currentFaceInfo.label} ({currentFace}) — {currentFaceInfo.hint}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleClearBlank}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Eraser className="w-3.5 h-3.5" />
              <span>Clear</span>
            </button>
            <button
              type="button"
              onClick={handleLoadScramble}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>{t(lang, 'randomScramble')}</span>
            </button>
            <button
              type="button"
              onClick={handleFillSolved}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Solved</span>
            </button>
          </div>
        </div>

        {/* Face Selector Tabs */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {INPUT_FACES.map((item, idx) => {
            const offset = FACE_OFFSET[item.face];
            const faceFilled = draftState
              .slice(offset, offset + 9)
              .filter((c) => c !== null).length;
            const active = idx === activeFaceIdx;
            return (
              <button
                key={item.face}
                type="button"
                onClick={() => selectFace(idx)}
                className={`min-h-[42px] rounded-xl px-2 py-1.5 text-center transition-colors cursor-pointer border ${
                  active
                    ? 'bg-indigo-600 border-indigo-500 text-white'
                    : 'bg-[#141B29] border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-semibold">{item.label}</div>
                <div className="text-[10px] font-mono-tabular opacity-75">{faceFilled}/9</div>
              </button>
            );
          })}
        </div>

        {/* Center Single 3x3 Sticker Grid with Slow, Easy-to-Follow Side-Change Animation */}
        <div
          className="flex flex-col items-center justify-center py-3 sm:py-5 overflow-hidden"
          style={{ perspective: '900px' }}
        >
          <AnimatePresence mode="wait" custom={slideDir}>
            <motion.div
              key={`${currentFace}-label`}
              custom={slideDir}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="mb-3.5 inline-flex items-center gap-2 text-xs font-medium text-slate-300"
            >
              <span
                className="w-3 h-3 rounded-sm border border-white/25 shrink-0"
                style={{ backgroundColor: COLOR_META[currentFaceInfo.centerColor].hex }}
              />
              <span className="font-semibold text-white">{currentFaceInfo.label} Side</span>
              <span className="text-slate-400">· {COLOR_META[currentFaceInfo.centerColor].name} Center</span>
            </motion.div>
          </AnimatePresence>

          <AnimatePresence mode="wait" custom={slideDir}>
            <motion.div
              key={currentFace}
              custom={slideDir}
              initial={{ opacity: 0, x: slideDir * 56, rotateY: slideDir * 22, scale: 0.94 }}
              animate={{ opacity: 1, x: 0, rotateY: 0, scale: 1 }}
              exit={{ opacity: 0, x: -slideDir * 56, rotateY: -slideDir * 22, scale: 0.94 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="w-[228px] h-[228px] sm:w-[294px] sm:h-[294px] grid grid-cols-3 gap-2 sm:gap-3"
            >
              {Array.from({ length: 9 }, (_, idx) => {
                const color = draftState[faceOffset + idx];
                const hex = color ? COLOR_META[color].hex : '#1E293B';
                return (
                  <motion.button
                    key={idx}
                    type="button"
                    whileTap={{ scale: 0.93 }}
                    transition={{ duration: 0.2 }}
                    onClick={() => handleTapSquare(idx)}
                    aria-label={`${currentFaceInfo.label} square ${idx + 1}${
                      color ? `: ${COLOR_META[color].name}` : ': empty'
                    }`}
                    style={{ backgroundColor: hex }}
                    className="w-full h-full rounded-xl transition-colors duration-300 cursor-pointer hover:brightness-110 focus-visible:outline-2 focus-visible:outline-indigo-400 shadow-inner border border-white/5"
                  />
                );
              })}
            </motion.div>
          </AnimatePresence>

          {/* Prev / Next Face Navigation */}
          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              disabled={activeFaceIdx === 0}
              onClick={() => selectFace(activeFaceIdx - 1)}
              className="min-h-[40px] px-4 rounded-xl bg-[#141B29] border border-white/10 text-xs font-medium text-slate-200 disabled:opacity-35 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors hover:border-white/25"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Prev Face</span>
            </button>
            <button
              type="button"
              disabled={activeFaceIdx === INPUT_FACES.length - 1}
              onClick={() => selectFace(activeFaceIdx + 1)}
              className="min-h-[40px] px-4 rounded-xl bg-[#141B29] border border-white/10 text-xs font-medium text-slate-200 disabled:opacity-35 inline-flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed transition-colors hover:border-white/25"
            >
              <span>Next Face</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Hairline Divider + 6 Circular Color Buttons with Live Counts */}
        <div className="pt-5 border-t border-white/15">
          <div className="flex items-center justify-between sm:justify-around gap-1.5 sm:gap-2 max-w-lg mx-auto">
            {CIRCLE_COLORS.map((color) => {
              const meta = COLOR_META[color];
              const isSelected = selectedColor === color;
              const count = counts[color];

              return (
                <button
                  key={color}
                  type="button"
                  onClick={() => setSelectedColor(color)}
                  aria-label={`Select ${meta.name} (${count} placed)`}
                  style={{
                    backgroundColor: meta.hex,
                    color: meta.textOnColor,
                  }}
                  className={`w-10 h-10 sm:w-14 sm:h-14 rounded-full font-mono-tabular text-xs sm:text-base font-bold flex items-center justify-center transition-transform cursor-pointer focus-visible:outline-2 focus-visible:outline-white shrink-0 ${
                    isSelected
                      ? 'ring-4 ring-white/55 scale-105'
                      : 'opacity-90 hover:opacity-100 hover:scale-105'
                  }`}
                >
                  {count}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Right Column: Live 3D Preview + Mini 6-Face Summary + Solve Action */}
      <section className="lg:col-span-5 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-5 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Live 3D Preview
          </h2>
          <span className="text-xs font-mono-tabular text-slate-500 dark:text-slate-400">
            {filledCount}/54 filled
          </span>
        </div>

        <div className="h-[240px] w-full rounded-xl bg-slate-50 dark:bg-[#0A0C12] overflow-hidden">
          <Cube3D
            cubeState={draftState}
            cameraViewPreset={cameraPreset}
            cameraPresetDurationMs={950}
            highlightFace={currentFace}
            autoRotate={false}
            animationSpeed={settings.animationSpeed}
            theme={settings.theme}
          />
        </div>

        {/* Mini 6-Face Progress Thumbnails */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {INPUT_FACES.map((item, idx) => {
            const offset = FACE_OFFSET[item.face];
            const active = idx === activeFaceIdx;
            return (
              <button
                key={item.face}
                type="button"
                onClick={() => selectFace(idx)}
                className={`flex flex-col items-center gap-1 p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  active
                    ? 'border-indigo-500 bg-indigo-500/10'
                    : 'border-slate-200 dark:border-white/10'
                }`}
              >
                <div className="grid grid-cols-3 gap-0.5 w-9 h-9 bg-slate-900 p-0.5 rounded">
                  {Array.from({ length: 9 }, (_, i) => {
                    const col = draftState[offset + i];
                    return (
                      <span
                        key={i}
                        className="rounded-[1px]"
                        style={{ backgroundColor: col ? COLOR_META[col].hex : '#1E293B' }}
                      />
                    );
                  })}
                </div>
                <span className="text-[10px] font-medium text-slate-600 dark:text-slate-300">
                  {item.face}
                </span>
              </button>
            );
          })}
        </div>

        {/* Validation Status */}
        <div
          className={`rounded-xl p-3.5 border text-xs space-y-1.5 ${
            validation.valid
              ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
              : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
          }`}
        >
          <div className="flex items-center gap-2 font-semibold">
            {validation.valid ? (
              <>
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Valid cube state! Ready for Kociemba solver.</span>
              </>
            ) : (
              <>
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>Complete all 6 faces to validate:</span>
              </>
            )}
          </div>
          {!validation.valid && (
            <ul className="list-disc pl-5 space-y-1">
              {validation.errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          )}
        </div>

        <CustomButton
          variant="primary"
          size="lg"
          className="w-full"
          disabled={!validation.valid}
          icon={<Play className="w-4 h-4" />}
          onClick={() => onSolveState(draftState as CubeState)}
        >
          {t(lang, 'validateAndSolve')}
        </CustomButton>
      </section>
    </div>
  );
}
