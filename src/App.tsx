import { useCallback, useEffect, useState } from 'react';
import { applyMoves, createSolvedCube, isCubeSolved } from './algorithms/cubeMoves';
import { solveCubeKociemba } from './algorithms/kociembaSolver';
import { generateScramble } from './algorithms/scrambleGenerator';
import { useCube } from './hooks/useCube';
import { MobileBottomTabs, TopHeader } from './navigation/TabNavigator';
import { HistoryScreen } from './screens/HistoryScreen';
import { HomeScreen } from './screens/HomeScreen';
import { ManualInputScreen } from './screens/ManualInputScreen';
import { PracticeScreen } from './screens/PracticeScreen';
import { ScanScreen } from './screens/ScanScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SolverScreen } from './screens/SolverScreen';
import { TutorialScreen } from './screens/TutorialScreen';
import { storageService } from './services/storageService';
import {
  AppScreen,
  AppSettings,
  CubeColor,
  CubeState,
  MoveNotation,
  SolveRecord,
} from './utils/constants';

export default function App() {
  const [settings, setSettings] = useState<AppSettings>(() => storageService.getSettings());
  const [history, setHistory] = useState<SolveRecord[]>(() => storageService.getHistory());
  const [activeScreen, setActiveScreen] = useState<AppScreen>('home');

  const {
    cubeState,
    setCubeState,
    queuedMove,
    performMove,
    scramble,
    reset,
    isSolved,
  } = useCube(settings);

  const [solverInputState, setSolverInputState] = useState<CubeState>(() => createSolvedCube());
  const [solutionMoves, setSolutionMoves] = useState<MoveNotation[]>([]);
  const [solveElapsedMs, setSolveElapsedMs] = useState(0);
  const [solveErrors, setSolveErrors] = useState<string[] | null>(null);
  const [manualDraftSeed, setManualDraftSeed] = useState<(CubeColor | null)[]>(() =>
    Array<CubeColor | null>(54).fill(null)
  );

  // Sync dark/light class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  const handleUpdateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => {
      const next = { ...prev, ...patch };
      storageService.saveSettings(next);
      return next;
    });
  }, []);

  const handleSolveState = useCallback(
    (targetState: CubeState) => {
      const result = solveCubeKociemba(targetState);
      setSolverInputState([...targetState]);
      setCubeState([...targetState]);
      if (result.solvable) {
        setSolutionMoves(result.moves);
        setSolveElapsedMs(result.elapsedMs);
        setSolveErrors(null);
      } else {
        setSolutionMoves([]);
        setSolveElapsedMs(result.elapsedMs);
        setSolveErrors(result.errors ?? ['Unable to solve this cube configuration.']);
      }
      setActiveScreen('solver');
    },
    [setCubeState]
  );

  const handleOpenSolverFromHeader = useCallback(() => {
    if (!isCubeSolved(cubeState)) {
      handleSolveState(cubeState);
    } else if (solutionMoves.length > 0) {
      setActiveScreen('solver');
    } else {
      const scrambled = applyMoves(createSolvedCube(), generateScramble(20));
      handleSolveState(scrambled);
    }
  }, [cubeState, handleSolveState, solutionMoves.length]);

  const handleSaveSolve = useCallback((record: SolveRecord) => {
    setHistory(storageService.addRecord(record));
  }, []);

  const handleDeleteSolve = useCallback((id: string) => {
    setHistory(storageService.deleteRecord(id));
  }, []);

  const handleClearHistory = useCallback(() => {
    setHistory(storageService.clearHistory());
  }, []);

  return (
    <div className="min-h-screen flex flex-col overflow-x-clip bg-[#F6F7FA] dark:bg-[#0A0C12] text-slate-900 dark:text-slate-100">
      <TopHeader
        activeScreen={activeScreen}
        onNavigate={(screen) => {
          if (screen === 'manual') {
            setManualDraftSeed(
              isCubeSolved(cubeState) ? Array<CubeColor | null>(54).fill(null) : [...cubeState]
            );
          }
          setActiveScreen(screen);
        }}
        onPrimaryAction={handleOpenSolverFromHeader}
        language={settings.language}
      />

      <main className="flex-1 w-full min-w-0 max-w-7xl mx-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-24 lg:pb-10">
        {activeScreen === 'home' && (
          <HomeScreen
            cubeState={cubeState}
            queuedMove={queuedMove}
            isSolved={isSolved}
            onPerformMove={performMove}
            onScramble={scramble}
            onReset={reset}
            onSolveCurrent={() => handleSolveState(cubeState)}
            onNavigate={(screen) => {
              if (screen === 'manual') {
                setManualDraftSeed(
                  isCubeSolved(cubeState) ? Array<CubeColor | null>(54).fill(null) : [...cubeState]
                );
              }
              setActiveScreen(screen);
            }}
            history={history}
            settings={settings}
          />
        )}

        {activeScreen === 'scan' && (
          <ScanScreen
            onSolveState={handleSolveState}
            onGoManual={(scanned) => {
              setManualDraftSeed(scanned);
              setActiveScreen('manual');
            }}
            language={settings.language}
          />
        )}

        {activeScreen === 'manual' && (
          <ManualInputScreen
            initialState={manualDraftSeed}
            onSolveState={handleSolveState}
            settings={settings}
          />
        )}

        {activeScreen === 'solver' && (
          <SolverScreen
            initialState={solverInputState}
            solutionMoves={solutionMoves}
            solveElapsedMs={solveElapsedMs}
            solveErrors={solveErrors}
            onGenerateNewSolve={handleSolveState}
            settings={settings}
          />
        )}

        {activeScreen === 'practice' && (
          <PracticeScreen
            history={history}
            onSaveSolve={handleSaveSolve}
            onDeleteSolve={handleDeleteSolve}
            settings={settings}
          />
        )}

        {activeScreen === 'tutorial' && <TutorialScreen settings={settings} />}

        {activeScreen === 'history' && (
          <HistoryScreen
            history={history}
            onDelete={handleDeleteSolve}
            onClearAll={handleClearHistory}
            language={settings.language}
          />
        )}

        {activeScreen === 'settings' && (
          <SettingsScreen settings={settings} onUpdate={handleUpdateSettings} />
        )}
      </main>

      <MobileBottomTabs
        activeScreen={activeScreen}
        onNavigate={(screen) => {
          if (screen === 'manual') {
            setManualDraftSeed(
              isCubeSolved(cubeState) ? Array<CubeColor | null>(54).fill(null) : [...cubeState]
            );
          }
          setActiveScreen(screen);
        }}
        language={settings.language}
      />
    </div>
  );
}
