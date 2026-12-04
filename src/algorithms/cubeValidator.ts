import { ALL_COLORS, COLOR_META, CubeColor, CubeState, FACE_ORDER } from '../utils/constants';
import { CORNER_FACELETS, EDGE_FACELETS, FACE_OFFSET } from './cubeMoves';

export interface CubeValidationResult {
  valid: boolean;
  errors: string[];
  cubieData?: {
    cp: number[];
    co: number[];
    ep: number[];
    eo: number[];
  };
}

function permutationParity(perm: number[]): number {
  let parity = 0;
  for (let i = 0; i < perm.length; i++) {
    for (let j = i + 1; j < perm.length; j++) {
      if (perm[i] > perm[j]) parity ^= 1;
    }
  }
  return parity;
}

/**
 * Validates that a 54-facelet CubeState represents a physically solvable 3x3 Rubik's Cube.
 * Checks sticker counts, center uniqueness, corner/edge piece existence, twist parity,
 * flip parity, and permutation parity.
 */
export function validateCubeState(state: CubeState): CubeValidationResult {
  const errors: string[] = [];

  if (state.length !== 54) {
    return { valid: false, errors: [`Expected 54 stickers, got ${state.length}.`] };
  }

  // 1. Count each color (must be 9 each)
  const counts: Record<CubeColor, number> = { W: 0, Y: 0, G: 0, B: 0, R: 0, O: 0 };
  for (const c of state) {
    if (c in counts) counts[c]++;
  }
  for (const color of ALL_COLORS) {
    if (counts[color] !== 9) {
      errors.push(`${COLOR_META[color].name} has ${counts[color]} stickers (must be 9).`);
    }
  }

  // 2. Check centers are 6 distinct colors
  const centerColors: CubeColor[] = FACE_ORDER.map((face) => state[FACE_OFFSET[face] + 4]);
  const centerSet = new Set(centerColors);
  if (centerSet.size !== 6) {
    errors.push('All 6 center squares must have different colors.');
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // Map center colors to canonical face index (0=U, 1=R, 2=F, 3=D, 4=L, 5=B)
  const colorToFaceIdx = new Map<CubeColor, number>();
  centerColors.forEach((c, idx) => colorToFaceIdx.set(c, idx));

  // Verify opposite centers are actually opposite standard pairs (W-Y, R-O, G-B)
  const oppPairs: Record<CubeColor, CubeColor> = { W: 'Y', Y: 'W', R: 'O', O: 'R', G: 'B', B: 'G' };
  const [uC, rC, fC, dC, lC, bC] = centerColors;
  if (oppPairs[uC] !== dC || oppPairs[rC] !== lC || oppPairs[fC] !== bC) {
    errors.push('Center colors must follow opposite pairs (White/Yellow, Red/Orange, Green/Blue).');
    return { valid: false, errors };
  }

  // Build canonical corner and edge color definitions from centers
  const solvedCornerColors = CORNER_FACELETS.map((triplet) =>
    triplet.map((idx) => centerColors[Math.floor(idx / 9)])
  );
  const solvedEdgeColors = EDGE_FACELETS.map((pair) =>
    pair.map((idx) => centerColors[Math.floor(idx / 9)])
  );

  // 3. Identify all 8 corners and orientations
  const cp = new Array<number>(8).fill(-1);
  const co = new Array<number>(8).fill(0);
  const seenCorners = new Set<number>();

  for (let i = 0; i < 8; i++) {
    const facelets = CORNER_FACELETS[i].map((idx) => state[idx]);
    // Orientation: index (0, 1, or 2) where U or D center color sits
    let ori = -1;
    for (let k = 0; k < 3; k++) {
      if (facelets[k] === uC || facelets[k] === dC) {
        ori = k;
        break;
      }
    }
    if (ori === -1) {
      errors.push(`Corner at slot ${i + 1} is missing a Top/Bottom (${COLOR_META[uC].name}/${COLOR_META[dC].name}) sticker.`);
      continue;
    }

    const col0 = facelets[ori];
    const col1 = facelets[(ori + 1) % 3];
    const col2 = facelets[(ori + 2) % 3];

    let matched = -1;
    for (let j = 0; j < 8; j++) {
      const ref = solvedCornerColors[j];
      if (col0 === ref[0] && col1 === ref[1] && col2 === ref[2]) {
        matched = j;
        break;
      }
    }

    if (matched === -1) {
      errors.push(`Invalid corner piece with colors ${facelets.map((c) => COLOR_META[c].name).join('-')}.`);
    } else if (seenCorners.has(matched)) {
      errors.push(`Duplicate corner piece (${solvedCornerColors[matched].map((c) => COLOR_META[c].name).join('-')}).`);
    } else {
      seenCorners.add(matched);
      cp[i] = matched;
      co[i] = ori;
    }
  }

  // 4. Identify all 12 edges and orientations
  const ep = new Array<number>(12).fill(-1);
  const eo = new Array<number>(12).fill(0);
  const seenEdges = new Set<number>();

  for (let i = 0; i < 12; i++) {
    const [idx0, idx1] = EDGE_FACELETS[i];
    const c0 = state[idx0];
    const c1 = state[idx1];

    let matched = -1;
    let ori = 0;
    for (let j = 0; j < 12; j++) {
      const ref = solvedEdgeColors[j];
      if (c0 === ref[0] && c1 === ref[1]) {
        matched = j;
        ori = 0;
        break;
      }
      if (c0 === ref[1] && c1 === ref[0]) {
        matched = j;
        ori = 1;
        break;
      }
    }

    if (matched === -1) {
      errors.push(`Invalid edge piece with colors ${COLOR_META[c0].name}-${COLOR_META[c1].name}.`);
    } else if (seenEdges.has(matched)) {
      errors.push(`Duplicate edge piece (${COLOR_META[c0].name}-${COLOR_META[c1].name}).`);
    } else {
      seenEdges.add(matched);
      ep[i] = matched;
      eo[i] = ori;
    }
  }

  if (errors.length > 0) {
    return { valid: false, errors };
  }

  // 5. Twist parity (sum of co mod 3 must be 0)
  const twistSum = co.reduce((a, b) => a + b, 0);
  if (twistSum % 3 !== 0) {
    errors.push('Corner twist parity error: one corner is twisted in an impossible state.');
  }

  // 6. Edge flip parity (sum of eo mod 2 must be 0)
  const flipSum = eo.reduce((a, b) => a + b, 0);
  if (flipSum % 2 !== 0) {
    errors.push('Edge flip parity error: an odd number of edges are flipped.');
  }

  // 7. Permutation parity (corner parity must equal edge parity)
  if (permutationParity(cp) !== permutationParity(ep)) {
    errors.push('Permutation parity error: two pieces are swapped in an impossible configuration.');
  }

  return {
    valid: errors.length === 0,
    errors,
    cubieData: errors.length === 0 ? { cp, co, ep, eo } : undefined,
  };
}
