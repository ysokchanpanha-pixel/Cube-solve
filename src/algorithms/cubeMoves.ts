import { CubeColor, CubeState, FaceId, MoveNotation, SOLVED_CUBE_STATE } from '../utils/constants';

/**
 * Facelet indices for each of the 6 faces (0..53):
 * U: 0..8, R: 9..17, F: 18..26, D: 27..35, L: 36..44, B: 45..53
 */
export const FACE_OFFSET: Record<FaceId, number> = {
  U: 0,
  R: 9,
  F: 18,
  D: 27,
  L: 36,
  B: 45,
};

/**
 * Corner facelet triplets in clockwise order (U/D sticker first).
 */
export const CORNER_FACELETS: readonly [number, number, number][] = [
  [8, 9, 20],   // URF
  [6, 18, 38],  // UFL
  [0, 36, 47],  // ULB
  [2, 45, 11],  // UBR
  [29, 26, 15], // DFR
  [27, 44, 24], // DLF
  [33, 53, 42], // DBL
  [35, 17, 51], // DRB
];

/**
 * Edge facelet pairs (primary U/D or F/B sticker first).
 */
export const EDGE_FACELETS: readonly [number, number][] = [
  [5, 10],  // UR
  [7, 19],  // UF
  [3, 37],  // UL
  [1, 46],  // UB
  [32, 16], // DR
  [28, 25], // DF
  [30, 43], // DL
  [34, 52], // DB
  [23, 12], // FR
  [21, 41], // FL
  [50, 39], // BL
  [48, 14], // BR
];

const ADJACENT_CYCLES: Record<FaceId, [number[], number[], number[], number[]]> = {
  U: [
    [18, 19, 20],
    [36, 37, 38],
    [45, 46, 47],
    [9, 10, 11],
  ],
  D: [
    [24, 25, 26],
    [15, 16, 17],
    [51, 52, 53],
    [42, 43, 44],
  ],
  R: [
    [20, 23, 26],
    [2, 5, 8],
    [51, 48, 45],
    [29, 32, 35],
  ],
  L: [
    [0, 3, 6],
    [18, 21, 24],
    [27, 30, 33],
    [53, 50, 47],
  ],
  F: [
    [6, 7, 8],
    [9, 12, 15],
    [29, 28, 27],
    [44, 41, 38],
  ],
  B: [
    [2, 1, 0],
    [36, 39, 42],
    [33, 34, 35],
    [17, 14, 11],
  ],
};

function rotateFaceCW(state: CubeState, face: FaceId): void {
  const b = FACE_OFFSET[face];
  const s = [...state];

  // Rotate 3x3 face stickers clockwise
  state[b + 0] = s[b + 6];
  state[b + 1] = s[b + 3];
  state[b + 2] = s[b + 0];
  state[b + 3] = s[b + 7];
  state[b + 5] = s[b + 1];
  state[b + 6] = s[b + 8];
  state[b + 7] = s[b + 5];
  state[b + 8] = s[b + 2];

  // Rotate adjacent 4 strips
  const [c0, c1, c2, c3] = ADJACENT_CYCLES[face];
  for (let i = 0; i < 3; i++) {
    state[c1[i]] = s[c0[i]];
    state[c2[i]] = s[c1[i]];
    state[c3[i]] = s[c2[i]];
    state[c0[i]] = s[c3[i]];
  }
}

export function applyMove(state: CubeState, move: MoveNotation): CubeState {
  const next = [...state] as CubeState;
  const face = move[0] as FaceId;
  const suffix = move.slice(1);
  const turns = suffix === '2' ? 2 : suffix === "'" ? 3 : 1;
  for (let i = 0; i < turns; i++) {
    rotateFaceCW(next, face);
  }
  return next;
}

export function applyMoves(state: CubeState, moves: MoveNotation[]): CubeState {
  let curr = [...state] as CubeState;
  for (const move of moves) {
    curr = applyMove(curr, move);
  }
  return curr;
}

export function parseMoveSequence(sequence: string): MoveNotation[] {
  const valid = new Set<string>([
    'U', "U'", 'U2',
    'R', "R'", 'R2',
    'F', "F'", 'F2',
    'D', "D'", 'D2',
    'L', "L'", 'L2',
    'B', "B'", 'B2',
  ]);
  return sequence
    .trim()
    .split(/\s+/)
    .filter((tok): tok is MoveNotation => valid.has(tok));
}

export function isCubeSolved(state: CubeState): boolean {
  for (let f = 0; f < 6; f++) {
    const start = f * 9;
    const center = state[start + 4];
    for (let i = 0; i < 9; i++) {
      if (state[start + i] !== center) return false;
    }
  }
  return true;
}

export function createSolvedCube(): CubeState {
  return [...SOLVED_CUBE_STATE] as CubeState;
}

export function getFaceGrid(state: CubeState, face: FaceId): CubeColor[] {
  const start = FACE_OFFSET[face];
  return state.slice(start, start + 9);
}

export function setFaceGrid(state: CubeState, face: FaceId, grid: CubeColor[]): CubeState {
  const next = [...state];
  const start = FACE_OFFSET[face];
  for (let i = 0; i < 9; i++) {
    next[start + i] = grid[i];
  }
  return next;
}
