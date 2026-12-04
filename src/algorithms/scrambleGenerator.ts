import { MoveNotation } from '../utils/constants';

const FACES = ['U', 'D', 'R', 'L', 'F', 'B'] as const;
const AXIS: Record<string, number> = {
  U: 0, D: 0,
  R: 1, L: 1,
  F: 2, B: 2,
};
const MODIFIERS = ['', "'", '2'] as const;

/**
 * Generates a WCA-style random 3x3 scramble without redundant consecutive or opposite-axis repeats.
 */
export function generateScramble(length = 20): MoveNotation[] {
  const moves: MoveNotation[] = [];
  let prevFace = '';
  let prevPrevFace = '';

  while (moves.length < length) {
    const face = FACES[Math.floor(Math.random() * FACES.length)];
    if (face === prevFace) continue;
    // Prevent U D U or R L R redundancy
    if (prevPrevFace && AXIS[face] === AXIS[prevFace] && face === prevPrevFace) {
      continue;
    }
    const mod = MODIFIERS[Math.floor(Math.random() * MODIFIERS.length)];
    moves.push(`${face}${mod}` as MoveNotation);
    prevPrevFace = prevFace;
    prevFace = face;
  }

  return moves;
}
