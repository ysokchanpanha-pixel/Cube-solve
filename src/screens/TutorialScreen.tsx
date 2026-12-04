import { ChevronRight, Play, RotateCcw } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { applyMoves, createSolvedCube, parseMoveSequence } from '../algorithms/cubeMoves';
import { Cube3D, QueuedMove } from '../components/Cube3D';
import { CustomButton } from '../components/CustomButton';
import { playTurnSound, triggerHaptic } from '../services/audioService';
import { ANIMATION_DURATION_MS, AppLanguage, AppSettings, MoveNotation } from '../utils/constants';
import { invertMove } from '../utils/helpers';
import { t } from '../utils/i18n';

interface Lesson {
  id: number;
  title: string;
  goal: string;
  explanation: string;
  algorithm: string;
  steps: string[];
}

const LESSONS: Lesson[] = [
  {
    id: 1,
    title: '01. Understand the Cube',
    goal: 'Learn center pieces, edges, corners, and standard move notation.',
    explanation:
      'Center pieces never move relative to each other—they define each face color. Standard notation uses R (Right), L (Left), U (Up), D (Down), F (Front), B (Back). An apostrophe (e.g. R\') means counter-clockwise; 2 means a 180° half-turn.',
    algorithm: "R U R' U'",
    steps: [
      'Identify the 6 fixed center colors: White opposite Yellow, Green opposite Blue, Red opposite Orange.',
      'Edges have 2 stickers (12 total); Corners have 3 stickers (8 total).',
      'Practice the foundational 4-move trigger (R U R\' U\') on the 3D cube.',
    ],
  },
  {
    id: 2,
    title: '02. Make the White Cross',
    goal: 'Align all four white edge pieces with their matching side centers.',
    explanation:
      'Place White on Top (U). Move each white edge onto the U layer so both its white sticker touches the White center AND its side sticker matches the F, R, B, or L center below it.',
    algorithm: "F2 R U' R' F2",
    steps: [
      'Hold the White center on top (U).',
      'Bring a white edge to the bottom (D) layer directly beneath its matching side center.',
      'Rotate that front face 180° (F2) to bring it into the White cross.',
      'If an edge is flipped in place, use F\' U L\' U\' to orient it cleanly.',
    ],
  },
  {
    id: 3,
    title: '03. Solve White Corners',
    goal: 'Complete the entire first layer using the Right-Hand Trigger.',
    explanation:
      'Find a corner containing White in the bottom layer, position it directly below its target top-front-right slot, and repeat R\' D\' R D (or with White on bottom: R U R\' U\') until it locks in.',
    algorithm: "R U R' U'",
    steps: [
      'Keep Yellow on top (U) or White on top depending on preference; with White on bottom, place target corner at UFR.',
      'Inspect the 3 colors of the corner and align it above the matching centers.',
      'Repeat R U R\' U\' (1, 3, or 5 times) until the white corner sits solved.',
    ],
  },
  {
    id: 4,
    title: '04. Solve the Middle Layer',
    goal: 'Insert the four middle-layer edge pieces without disturbing the White face.',
    explanation:
      'With White on bottom (D) and Yellow on top (U), find an edge on the U layer that has NO Yellow sticker. Match its front sticker to its center, then insert it Left or Right.',
    algorithm: "U R U' R' U' F' U F",
    steps: [
      'Match the front color of a non-yellow top edge with its center.',
      'To insert to the RIGHT slot: U R U\' R\' U\' F\' U F.',
      'To insert to the LEFT slot: U\' L\' U L U F U\' F\'.',
    ],
  },
  {
    id: 5,
    title: '05. Make the Yellow Cross',
    goal: 'Form a yellow plus-sign on the top (U) layer.',
    explanation:
      'Ignore corner yellow stickers for now and look only at the 4 yellow edges on top. You will see a Dot, an L-shape (hold at back-left), or a horizontal Line.',
    algorithm: "F R U R' U' F'",
    steps: [
      'Dot: Run F R U R\' U\' F\' once to get an L-shape.',
      'L-shape: Hold the L at 9 and 12 o\'clock (back-left), then run F R U R\' U\' F\'.',
      'Horizontal Line: Hold the line left-to-right, then run F R U R\' U\' F\' to finish the Yellow Cross.',
    ],
  },
  {
    id: 6,
    title: '06. Complete the Yellow Face',
    goal: 'Orient all four top corners so the entire U face is yellow (Sune).',
    explanation:
      'Use the Sune algorithm (R U R\' U R U2 R\') while watching how many yellow corners are already facing up.',
    algorithm: "R U R' U R U2 R'",
    steps: [
      'If 1 yellow corner is solved (Fish pattern), place it at Front-Left and run Sune.',
      'If 0 yellow corners are solved, make sure a yellow sticker faces Left at Front-Left, then run Sune.',
      'If 2 yellow corners are solved, place a yellow sticker facing you at Front-Left and run Sune.',
    ],
  },
  {
    id: 7,
    title: '07. Position Last-Layer Corners',
    goal: 'Permute the top four corners into their correct corner slots.',
    explanation:
      'Look for two corners on the same side with matching side colors ("headlights") and put them on the Back face before running the corner-cycle algorithm.',
    algorithm: "U R U' L' U R' U' L",
    steps: [
      'Find matching corner headlights on one side and rotate U until they sit on the Back (B) or Left.',
      'Run R\' F R\' B2 R F\' R\' B2 R2 (or Niklas: U R U\' L\' U R\' U\' L) to cycle corners.',
      'Align the top corners with their side centers.',
    ],
  },
  {
    id: 8,
    title: '08. Complete the Final Layer',
    goal: 'Cycle the last 3 or 4 top edges to finish the solved Rubik\'s Cube.',
    explanation:
      'If one side of the top layer is already completely solved, place it in the Back (B) and cycle the remaining 3 edges clockwise or counter-clockwise.',
    algorithm: "R2 U R U R' U' R' U' R' U R'",
    steps: [
      'Place any solved top bar at the Back (B) face.',
      'Run the U-Perm (R2 U R U R\' U\' R\' U\' R\' U R\') once or twice to cycle the 3 remaining edges.',
      'Rotate U if needed to align all four sides and finish the solve.',
    ],
  },
];

export function TutorialScreen({ settings }: { settings: AppSettings }) {
  const [selectedId, setSelectedId] = useState(1);
  const [demoStep, setDemoStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [queuedMove, setQueuedMove] = useState<QueuedMove | null>(null);
  const moveIdRef = useRef(0);
  const lang: AppLanguage = settings.language;

  const lesson = LESSONS.find((l) => l.id === selectedId) ?? LESSONS[0];
  const algoMoves = useMemo(() => parseMoveSequence(lesson.algorithm), [lesson.algorithm]);

  // Setup state = inverse of algorithm applied to solved cube so running the algorithm solves it!
  const setupState = useMemo(() => {
    const inverse = [...algoMoves].reverse().map(invertMove);
    return applyMoves(createSolvedCube(), inverse);
  }, [algoMoves]);

  const statesByStep = useMemo(() => {
    const list = [setupState];
    let curr = setupState;
    for (const mv of algoMoves) {
      curr = applyMoves(curr, [mv]);
      list.push(curr);
    }
    return list;
  }, [algoMoves, setupState]);

  useEffect(() => {
    setDemoStep(0);
    setIsPlaying(false);
  }, [selectedId]);

  const handleStepForward = () => {
    if (demoStep >= algoMoves.length) {
      setIsPlaying(false);
      return;
    }
    const mv: MoveNotation = algoMoves[demoStep];
    setDemoStep((s) => s + 1);
    moveIdRef.current += 1;
    setQueuedMove({ id: moveIdRef.current, move: mv, reverse: false });
    playTurnSound(settings.soundEnabled);
    triggerHaptic(settings.hapticsEnabled, 10);
  };

  useEffect(() => {
    if (!isPlaying) return;
    if (demoStep >= algoMoves.length) {
      setIsPlaying(false);
      return;
    }
    const timer = window.setTimeout(
      handleStepForward,
      ANIMATION_DURATION_MS[settings.animationSpeed] + 150
    );
    return () => window.clearTimeout(timer);
  });

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Lesson Sidebar */}
      <aside className="lg:col-span-4 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-3.5 sm:p-4 space-y-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            {t(lang, 'tutorialTitle')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t(lang, 'tutorialSubtitle')}
          </p>
        </div>

        <div className="space-y-1.5">
          {LESSONS.map((item) => {
            const active = item.id === selectedId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSelectedId(item.id)}
                className={`w-full min-h-[46px] flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-left text-xs sm:text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5'
                }`}
              >
                <span className="truncate">{item.title}</span>
                <ChevronRight className="w-4 h-4 shrink-0 opacity-70" />
              </button>
            );
          })}
        </div>
      </aside>

      {/* Active Lesson Content + Live 3D Algorithm Demonstration */}
      <section className="lg:col-span-8 min-w-0 rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-6 space-y-5">
        <div className="space-y-1.5">
          <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white">
            {lesson.title}
          </h2>
          <p className="text-sm font-medium text-indigo-600 dark:text-indigo-400">
            {lesson.goal}
          </p>
        </div>

        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {lesson.explanation}
        </p>

        {/* Live 3D Demonstration Box */}
        <div className="rounded-xl border border-slate-200 dark:border-white/10 bg-slate-50 dark:bg-[#0A0C12] p-3.5 sm:p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <span className="text-xs text-slate-500 dark:text-slate-400">Key Algorithm</span>
              <p className="font-mono-tabular text-base font-bold text-slate-900 dark:text-white break-words">
                {lesson.algorithm}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <CustomButton
                variant="primary"
                size="sm"
                icon={<Play className="w-4 h-4" />}
                onClick={() => {
                  if (demoStep >= algoMoves.length) {
                    setDemoStep(0);
                  }
                  setIsPlaying(true);
                }}
              >
                {t(lang, 'demonstrateMove')}
              </CustomButton>
              <CustomButton
                variant="secondary"
                size="sm"
                onClick={handleStepForward}
                disabled={demoStep >= algoMoves.length}
              >
                Step ({demoStep}/{algoMoves.length})
              </CustomButton>
              <CustomButton
                variant="ghost"
                size="sm"
                icon={<RotateCcw className="w-4 h-4" />}
                onClick={() => {
                  setIsPlaying(false);
                  setDemoStep(0);
                }}
              >
                {t(lang, 'resetDemo')}
              </CustomButton>
            </div>
          </div>

          <div className="h-[230px] sm:h-[300px] w-full">
            <Cube3D
              cubeState={statesByStep[demoStep] ?? setupState}
              queuedMove={queuedMove}
              highlightFace={
                demoStep < algoMoves.length ? (algoMoves[demoStep][0] as 'U' | 'R' | 'F' | 'D' | 'L' | 'B') : null
              }
              animationSpeed={settings.animationSpeed}
              theme={settings.theme}
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {algoMoves.map((mv, idx) => (
              <span
                key={idx}
                className={`px-2.5 py-1 rounded-md font-mono-tabular text-xs font-semibold ${
                  idx === demoStep
                    ? 'bg-indigo-600 text-white'
                    : idx < demoStep
                    ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                    : 'bg-white dark:bg-[#131722] text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-white/10'
                }`}
              >
                {mv}
              </span>
            ))}
          </div>
        </div>

        {/* Step-by-Step Instructions */}
        <div className="space-y-2.5">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Step-by-Step Instructions
          </h3>
          <ol className="space-y-2">
            {lesson.steps.map((step, i) => (
              <li
                key={i}
                className="flex items-start gap-3 text-sm text-slate-700 dark:text-slate-300"
              >
                <span className="w-6 h-6 rounded-full bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-mono-tabular text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">
                  {i + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </div>
  );
}
