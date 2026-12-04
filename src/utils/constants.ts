export type FaceId = 'U' | 'R' | 'F' | 'D' | 'L' | 'B';

export type CubeColor = 'W' | 'R' | 'G' | 'Y' | 'O' | 'B';

/**
 * 54-facelet cube representation in standard Kociemba face order:
 * U (0..8), R (9..17), F (18..26), D (27..35), L (36..44), B (45..53)
 */
export type CubeState = CubeColor[];

export type MoveNotation =
  | 'U' | "U'" | 'U2'
  | 'R' | "R'" | 'R2'
  | 'F' | "F'" | 'F2'
  | 'D' | "D'" | 'D2'
  | 'L' | "L'" | 'L2'
  | 'B' | "B'" | 'B2';

export interface SolveRecord {
  id: string;
  timeMs: number;
  scramble: string;
  date: string;
  dnf?: boolean;
  plusTwo?: boolean;
  source?: 'practice' | 'solver';
  movesCount?: number;
}

export type AnimationSpeed = 'slow' | 'normal' | 'fast';
export type AppLanguage = 'en' | 'km';
export type ThemeMode = 'dark' | 'light';

export interface AppSettings {
  theme: ThemeMode;
  language: AppLanguage;
  soundEnabled: boolean;
  hapticsEnabled: boolean;
  animationSpeed: AnimationSpeed;
}

export type AppScreen =
  | 'home'
  | 'scan'
  | 'manual'
  | 'solver'
  | 'practice'
  | 'tutorial'
  | 'history'
  | 'settings';

export const FACE_ORDER: FaceId[] = ['U', 'R', 'F', 'D', 'L', 'B'];

export const FACE_DEFAULT_COLOR: Record<FaceId, CubeColor> = {
  U: 'W',
  R: 'R',
  F: 'G',
  D: 'Y',
  L: 'O',
  B: 'B',
};

export const COLOR_META: Record<
  CubeColor,
  {
    name: string;
    nameKm: string;
    hex: string;
    threeHex: number;
    textOnColor: string;
    face: FaceId;
  }
> = {
  W: { name: 'White', nameKm: 'ស', hex: '#F8FAFC', threeHex: 0xf4f6f8, textOnColor: '#0F172A', face: 'U' },
  Y: { name: 'Yellow', nameKm: 'លឿង', hex: '#FACC15', threeHex: 0xf5c818, textOnColor: '#0F172A', face: 'D' },
  G: { name: 'Green', nameKm: 'បៃតង', hex: '#16A34A', threeHex: 0x169c47, textOnColor: '#FFFFFF', face: 'F' },
  B: { name: 'Blue', nameKm: 'ខៀវ', hex: '#2563EB', threeHex: 0x1d5ce0, textOnColor: '#FFFFFF', face: 'B' },
  R: { name: 'Red', nameKm: 'ក្រហម', hex: '#DC2626', threeHex: 0xd62424, textOnColor: '#FFFFFF', face: 'R' },
  O: { name: 'Orange', nameKm: 'ទឹកក្រូច', hex: '#F97316', threeHex: 0xf56a14, textOnColor: '#0F172A', face: 'L' },
};

export const ALL_COLORS: CubeColor[] = ['W', 'Y', 'G', 'B', 'R', 'O'];

export const ANIMATION_DURATION_MS: Record<AnimationSpeed, number> = {
  slow: 520,
  normal: 300,
  fast: 160,
};

export const SOLVED_CUBE_STATE: CubeState = [
  ...Array(9).fill('W'),
  ...Array(9).fill('R'),
  ...Array(9).fill('G'),
  ...Array(9).fill('Y'),
  ...Array(9).fill('O'),
  ...Array(9).fill('B'),
] as CubeState;
