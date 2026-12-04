import { CubeState, FaceId, MoveNotation, SOLVED_CUBE_STATE } from '../utils/constants';
import { applyMove, applyMoves, isCubeSolved } from './cubeMoves';
import { validateCubeState } from './cubeValidator';

interface CubieCube {
  cp: Uint8Array;
  co: Uint8Array;
  ep: Uint8Array;
  eo: Uint8Array;
}

const ALL_MOVES: MoveNotation[] = [
  'U', 'U2', "U'",
  'R', 'R2', "R'",
  'F', 'F2', "F'",
  'D', 'D2', "D'",
  'L', 'L2', "L'",
  'B', 'B2', "B'",
];

// Indices in ALL_MOVES that preserve the G1 subgroup <U, D, R2, L2, F2, B2>
const PHASE2_MOVE_INDICES = [0, 1, 2, 4, 7, 9, 10, 11, 13, 16] as const;

const N_TWIST = 2187; // 3^7
const N_FLIP = 2048;  // 2^11
const N_SLICE = 495;  // C(12,4)
const N_CP = 40320;   // 8!
const N_EP8 = 40320;  // 8!
const N_SP = 24;      // 4!

function comb(n: number, k: number): number {
  if (n < k || k < 0) return 0;
  if (k === 0 || k === n) return 1;
  let num = 1;
  let den = 1;
  for (let i = 1; i <= k; i++) {
    num *= n - i + 1;
    den *= i;
  }
  return Math.round(num / den);
}

function multiplyCubie(a: CubieCube, b: CubieCube): CubieCube {
  const cp = new Uint8Array(8);
  const co = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    cp[i] = a.cp[b.cp[i]];
    co[i] = (a.co[b.cp[i]] + b.co[i]) % 3;
  }
  const ep = new Uint8Array(12);
  const eo = new Uint8Array(12);
  for (let i = 0; i < 12; i++) {
    ep[i] = a.ep[b.ep[i]];
    eo[i] = (a.eo[b.ep[i]] + b.eo[i]) & 1;
  }
  return { cp, co, ep, eo };
}

function getTwist(co: Uint8Array): number {
  let ret = 0;
  for (let i = 0; i < 7; i++) {
    ret = ret * 3 + co[i];
  }
  return ret;
}

function setTwist(twist: number, co: Uint8Array): void {
  let parity = 0;
  let v = twist;
  for (let i = 6; i >= 0; i--) {
    const d = v % 3;
    co[i] = d;
    parity += d;
    v = Math.floor(v / 3);
  }
  co[7] = (3 - (parity % 3)) % 3;
}

function getFlip(eo: Uint8Array): number {
  let ret = 0;
  for (let i = 0; i < 11; i++) {
    ret = (ret << 1) | eo[i];
  }
  return ret;
}

function setFlip(flip: number, eo: Uint8Array): void {
  let parity = 0;
  let v = flip;
  for (let i = 10; i >= 0; i--) {
    const d = v & 1;
    eo[i] = d;
    parity ^= d;
    v >>= 1;
  }
  eo[11] = parity;
}

function getSlice(ep: Uint8Array): number {
  let a = 0;
  let x = 0;
  for (let j = 11; j >= 0; j--) {
    if (ep[j] >= 8) {
      a += comb(11 - j, x + 1);
      x++;
    }
  }
  return a;
}

function setSlice(slice: number, ep: Uint8Array): void {
  let a = slice;
  let x = 3;
  let sliceEdge = 8;
  let otherEdge = 0;
  for (let j = 0; j < 12; j++) {
    if (x >= 0 && a - comb(11 - j, x + 1) >= 0) {
      a -= comb(11 - j, x + 1);
      ep[j] = sliceEdge++;
      x--;
    } else {
      ep[j] = otherEdge++;
    }
  }
}

function permToIdx(perm: Uint8Array | number[], start: number, len: number, offset = 0): number {
  let idx = 0;
  for (let i = 0; i < len; i++) {
    let smaller = 0;
    const vi = perm[start + i] - offset;
    for (let j = i + 1; j < len; j++) {
      if (perm[start + j] - offset < vi) smaller++;
    }
    idx = idx * (len - i) + smaller;
  }
  return idx;
}

function idxToPerm(idx: number, out: Uint8Array, start: number, len: number, offset = 0): void {
  const digits = new Array<number>(len);
  let v = idx;
  for (let i = len - 1; i >= 0; i--) {
    const base = len - i;
    digits[i] = v % base;
    v = Math.floor(v / base);
  }
  const pool: number[] = [];
  for (let i = 0; i < len; i++) pool.push(i + offset);
  for (let i = 0; i < len; i++) {
    const d = digits[i];
    out[start + i] = pool[d];
    pool.splice(d, 1);
  }
}

interface SolverTables {
  moveCubies: CubieCube[];
  twistMove: Int32Array;
  flipMove: Int32Array;
  sliceMove: Int32Array;
  cpMove: Int32Array;
  ep8Move: Int32Array;
  spMove: Int32Array;
  prunTwistSlice: Uint8Array;
  prunFlipSlice: Uint8Array;
  prunCpSp: Uint8Array;
  prunEpSp: Uint8Array;
}

let cachedTables: SolverTables | null = null;

function buildBaseMoveCubies(): CubieCube[] {
  const faces: FaceId[] = ['U', 'R', 'F', 'D', 'L', 'B'];
  const cubies: CubieCube[] = [];

  for (const face of faces) {
    const moved = applyMove(SOLVED_CUBE_STATE, face);
    const val = validateCubeState(moved);
    if (!val.valid || !val.cubieData) {
      throw new Error(`Internal move table error on face ${face}`);
    }
    const base: CubieCube = {
      cp: Uint8Array.from(val.cubieData.cp),
      co: Uint8Array.from(val.cubieData.co),
      ep: Uint8Array.from(val.cubieData.ep),
      eo: Uint8Array.from(val.cubieData.eo),
    };
    const double = multiplyCubie(base, base);
    const prime = multiplyCubie(double, base);
    cubies.push(base, double, prime);
  }

  return cubies;
}

function buildPrunTable(
  sizeA: number,
  sizeB: number,
  moveA: Int32Array,
  moveB: Int32Array,
  moveIndices: readonly number[],
  stride: number
): Uint8Array {
  const total = sizeA * sizeB;
  const dist = new Uint8Array(total).fill(255);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  dist[0] = 0;
  queue[tail++] = 0;

  while (head < tail) {
    const state = queue[head++];
    const d = dist[state];
    const a = Math.floor(state / sizeB);
    const b = state % sizeB;
    const nextD = d + 1;

    for (let m = 0; m < moveIndices.length; m++) {
      const mv = moveIndices[m];
      const na = moveA[a * stride + (stride === 18 ? mv : m)];
      const nb = moveB[b * stride + (stride === 18 ? mv : m)];
      const nState = na * sizeB + nb;
      if (dist[nState] === 255) {
        dist[nState] = nextD;
        queue[tail++] = nState;
      }
    }
  }

  return dist;
}

export function initKociembaTables(): SolverTables {
  if (cachedTables) return cachedTables;

  const moveCubies = buildBaseMoveCubies();

  const twistMove = new Int32Array(N_TWIST * 18);
  const flipMove = new Int32Array(N_FLIP * 18);
  const sliceMove = new Int32Array(N_SLICE * 18);

  const identity = (): CubieCube => ({
    cp: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]),
    co: new Uint8Array(8),
    ep: new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]),
    eo: new Uint8Array(12),
  });

  // Twist move table
  for (let i = 0; i < N_TWIST; i++) {
    const c = identity();
    setTwist(i, c.co);
    for (let m = 0; m < 18; m++) {
      const res = multiplyCubie(c, moveCubies[m]);
      twistMove[i * 18 + m] = getTwist(res.co);
    }
  }

  // Flip move table
  for (let i = 0; i < N_FLIP; i++) {
    const c = identity();
    setFlip(i, c.eo);
    for (let m = 0; m < 18; m++) {
      const res = multiplyCubie(c, moveCubies[m]);
      flipMove[i * 18 + m] = getFlip(res.eo);
    }
  }

  // Slice move table
  for (let i = 0; i < N_SLICE; i++) {
    const c = identity();
    setSlice(i, c.ep);
    for (let m = 0; m < 18; m++) {
      const res = multiplyCubie(c, moveCubies[m]);
      sliceMove[i * 18 + m] = getSlice(res.ep);
    }
  }

  // Phase 2 move tables (10 moves)
  const cpMove = new Int32Array(N_CP * 10);
  const ep8Move = new Int32Array(N_EP8 * 10);
  const spMove = new Int32Array(N_SP * 10);

  for (let i = 0; i < N_CP; i++) {
    const c = identity();
    idxToPerm(i, c.cp, 0, 8, 0);
    for (let m = 0; m < 10; m++) {
      const res = multiplyCubie(c, moveCubies[PHASE2_MOVE_INDICES[m]]);
      cpMove[i * 10 + m] = permToIdx(res.cp, 0, 8, 0);
    }
  }

  for (let i = 0; i < N_EP8; i++) {
    const c = identity();
    idxToPerm(i, c.ep, 0, 8, 0);
    for (let m = 0; m < 10; m++) {
      const res = multiplyCubie(c, moveCubies[PHASE2_MOVE_INDICES[m]]);
      ep8Move[i * 10 + m] = permToIdx(res.ep, 0, 8, 0);
    }
  }

  for (let i = 0; i < N_SP; i++) {
    const c = identity();
    idxToPerm(i, c.ep, 8, 4, 8);
    for (let m = 0; m < 10; m++) {
      const res = multiplyCubie(c, moveCubies[PHASE2_MOVE_INDICES[m]]);
      spMove[i * 10 + m] = permToIdx(res.ep, 8, 4, 8);
    }
  }

  const all18 = Array.from({ length: 18 }, (_, i) => i);
  const p2Idx = Array.from({ length: 10 }, (_, i) => i);

  const prunTwistSlice = buildPrunTable(N_TWIST, N_SLICE, twistMove, sliceMove, all18, 18);
  const prunFlipSlice = buildPrunTable(N_FLIP, N_SLICE, flipMove, sliceMove, all18, 18);
  const prunCpSp = buildPrunTable(N_CP, N_SP, cpMove, spMove, p2Idx, 10);
  const prunEpSp = buildPrunTable(N_EP8, N_SP, ep8Move, spMove, p2Idx, 10);

  cachedTables = {
    moveCubies,
    twistMove,
    flipMove,
    sliceMove,
    cpMove,
    ep8Move,
    spMove,
    prunTwistSlice,
    prunFlipSlice,
    prunCpSp,
    prunEpSp,
  };

  return cachedTables;
}

export interface SolveResult {
  solvable: boolean;
  moves: MoveNotation[];
  errors?: string[];
  elapsedMs: number;
}

/**
 * Solves any valid 54-facelet CubeState using the Two-Phase Kociemba Algorithm.
 * Guarantees a verified solution (moves applied to input state produce a solved cube).
 */
export function solveCubeKociemba(state: CubeState, maxTimeMs = 1500): SolveResult {
  const startTime = performance.now();

  if (isCubeSolved(state)) {
    return { solvable: true, moves: [], elapsedMs: 0 };
  }

  const validation = validateCubeState(state);
  if (!validation.valid || !validation.cubieData) {
    return {
      solvable: false,
      moves: [],
      errors: validation.errors,
      elapsedMs: performance.now() - startTime,
    };
  }

  const tables = initKociembaTables();
  const searchStart = performance.now();
  const initialCubie: CubieCube = {
    cp: Uint8Array.from(validation.cubieData.cp),
    co: Uint8Array.from(validation.cubieData.co),
    ep: Uint8Array.from(validation.cubieData.ep),
    eo: Uint8Array.from(validation.cubieData.eo),
  };

  const twist0 = getTwist(initialCubie.co);
  const flip0 = getFlip(initialCubie.eo);
  const slice0 = getSlice(initialCubie.ep);

  const p1Path: number[] = [];
  const p2Path: number[] = [];
  const bestResult: { moves: MoveNotation[] | null } = { moves: null };
  let maxDepthTotal = 28;
  const deadline = searchStart + Math.min(maxTimeMs, 450);

  function solvePhase2(cp: number, ep8: number, sp: number, maxP2Depth: number): boolean {
    function dfs2(c: number, e: number, s: number, g: number, bound: number, lastFace: number): boolean {
      const h1 = tables.prunCpSp[c * N_SP + s];
      const h2 = tables.prunEpSp[e * N_SP + s];
      const h = h1 > h2 ? h1 : h2;
      if (g + h > bound) return false;
      if (h === 0 && c === 0 && e === 0 && s === 0) return true;

      for (let m = 0; m < 10; m++) {
        const globalMove = PHASE2_MOVE_INDICES[m];
        const face = Math.floor(globalMove / 3);
        if (face === lastFace) continue;
        // Canonical ordering for opposite faces: U/D (0,3), R/L (1,4), F/B (2,5)
        if (lastFace !== -1 && face % 3 === lastFace % 3 && face < lastFace) continue;

        p2Path.push(globalMove);
        if (
          dfs2(
            tables.cpMove[c * 10 + m],
            tables.ep8Move[e * 10 + m],
            tables.spMove[s * 10 + m],
            g + 1,
            bound,
            face
          )
        ) {
          return true;
        }
        p2Path.pop();
      }
      return false;
    }

    const hInit = Math.max(tables.prunCpSp[cp * N_SP + sp], tables.prunEpSp[ep8 * N_SP + sp]);
    for (let bound = hInit; bound <= maxP2Depth; bound++) {
      p2Path.length = 0;
      if (dfs2(cp, ep8, sp, 0, bound, -1)) {
        return true;
      }
    }
    return false;
  }

  function searchPhase1(
    twist: number,
    flip: number,
    slice: number,
    g: number,
    bound: number,
    lastFace: number
  ): boolean {
    if (bestResult.moves && performance.now() > deadline) return true;

    const h1 = tables.prunTwistSlice[twist * N_SLICE + slice];
    const h2 = tables.prunFlipSlice[flip * N_SLICE + slice];
    const h = h1 > h2 ? h1 : h2;
    if (g + h > bound) return false;

    if (h === 0 && twist === 0 && flip === 0 && slice === 0) {
      // Prevent trivial phase 1 exit when last move was already in G1 if p1Path > 0
      if (p1Path.length > 0) {
        const lastM = p1Path[p1Path.length - 1];
        if ((PHASE2_MOVE_INDICES as readonly number[]).includes(lastM) && g < bound) {
          // Still valid G1 entry; evaluate Phase 2
        }
      }

      // Compute exact Phase 2 state by applying p1Path to initialCubie
      let g1Cubie = initialCubie;
      for (let i = 0; i < p1Path.length; i++) {
        g1Cubie = multiplyCubie(g1Cubie, tables.moveCubies[p1Path[i]]);
      }

      const cp = permToIdx(g1Cubie.cp, 0, 8, 0);
      const ep8 = permToIdx(g1Cubie.ep, 0, 8, 0);
      const sp = permToIdx(g1Cubie.ep, 8, 4, 8);

      const maxP2 = Math.min(18, maxDepthTotal - g - 1);
      if (maxP2 >= 0 && solvePhase2(cp, ep8, sp, maxP2)) {
        const combined = [...p1Path, ...p2Path].map((idx) => ALL_MOVES[idx]);
        if (!bestResult.moves || combined.length < bestResult.moves.length) {
          bestResult.moves = combined;
          maxDepthTotal = combined.length;
          // Stop early once we have a crisp <= 21 move solution
          if (bestResult.moves.length <= 21) return true;
        }
      }
      return false;
    }

    for (let m = 0; m < 18; m++) {
      const face = Math.floor(m / 3);
      if (face === lastFace) continue;
      if (lastFace !== -1 && face % 3 === lastFace % 3 && face < lastFace) continue;

      p1Path.push(m);
      const done = searchPhase1(
        tables.twistMove[twist * 18 + m],
        tables.flipMove[flip * 18 + m],
        tables.sliceMove[slice * 18 + m],
        g + 1,
        bound,
        face
      );
      p1Path.pop();
      if (done && bestResult.moves) return true;
    }
    return false;
  }

  const h1Start = Math.max(
    tables.prunTwistSlice[twist0 * N_SLICE + slice0],
    tables.prunFlipSlice[flip0 * N_SLICE + slice0]
  );

  for (let p1Bound = h1Start; p1Bound <= 14; p1Bound++) {
    p1Path.length = 0;
    searchPhase1(twist0, flip0, slice0, 0, p1Bound, -1);
    if (bestResult.moves && (bestResult.moves.length <= 21 || performance.now() > deadline)) {
      break;
    }
  }

  if (!bestResult.moves) {
    return {
      solvable: false,
      moves: [],
      errors: ['Solver could not find a solution within the time limit.'],
      elapsedMs: performance.now() - startTime,
    };
  }

  // Verify the solution directly on the 54-facelet state
  const finalState = applyMoves(state, bestResult.moves);
  if (!isCubeSolved(finalState)) {
    return {
      solvable: false,
      moves: [],
      errors: ['Solution verification failed. Please check the cube configuration.'],
      elapsedMs: performance.now() - startTime,
    };
  }

  return {
    solvable: true,
    moves: bestResult.moves,
    elapsedMs: performance.now() - startTime,
  };
}
