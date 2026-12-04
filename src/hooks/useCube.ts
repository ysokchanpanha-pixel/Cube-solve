import { useCallback, useRef, useState } from 'react';
import { applyMove, applyMoves, createSolvedCube, isCubeSolved } from '../algorithms/cubeMoves';
import { generateScramble } from '../algorithms/scrambleGenerator';
import { QueuedMove } from '../components/Cube3D';
import { playSolvedChime, playTurnSound, triggerHaptic } from '../services/audioService';
import { AppSettings, CubeState, MoveNotation } from '../utils/constants';

export function useCube(settings: AppSettings) {
  const [cubeState, setCubeState] = useState<CubeState>(() => createSolvedCube());
  const [queuedMove, setQueuedMove] = useState<QueuedMove | null>(null);
  const moveCounterRef = useRef(0);

  const performMove = useCallback(
    (move: MoveNotation, reverse = false) => {
      const actualMove: MoveNotation = reverse
        ? move.endsWith('2')
          ? move
          : move.endsWith("'")
          ? (move[0] as MoveNotation)
          : (`${move}'` as MoveNotation)
        : move;

      setCubeState((prev) => {
        const next = applyMove(prev, actualMove);
        if (isCubeSolved(next)) {
          playSolvedChime(settings.soundEnabled);
        } else {
          playTurnSound(settings.soundEnabled);
        }
        return next;
      });

      triggerHaptic(settings.hapticsEnabled, 10);
      moveCounterRef.current += 1;
      setQueuedMove({ id: moveCounterRef.current, move, reverse });
    },
    [settings.hapticsEnabled, settings.soundEnabled]
  );

  const scramble = useCallback(() => {
    const seq = generateScramble(20);
    setCubeState(applyMoves(createSolvedCube(), seq));
    playTurnSound(settings.soundEnabled);
    triggerHaptic(settings.hapticsEnabled, 15);
    return seq;
  }, [settings.hapticsEnabled, settings.soundEnabled]);

  const reset = useCallback(() => {
    setCubeState(createSolvedCube());
    triggerHaptic(settings.hapticsEnabled, 10);
  }, [settings.hapticsEnabled]);

  return {
    cubeState,
    setCubeState,
    queuedMove,
    performMove,
    scramble,
    reset,
    isSolved: isCubeSolved(cubeState),
  };
}
