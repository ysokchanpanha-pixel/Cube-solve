import { AppLanguage, MoveNotation } from './constants';

export function formatTimeMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return '0.00';
  const totalCentiseconds = Math.floor(ms / 10);
  const cs = totalCentiseconds % 100;
  const totalSeconds = Math.floor(totalCentiseconds / 100);
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);

  const csStr = cs.toString().padStart(2, '0');
  if (minutes > 0) {
    return `${minutes}:${seconds.toString().padStart(2, '0')}.${csStr}`;
  }
  return `${seconds}.${csStr}`;
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function getMoveExplanation(move: MoveNotation, lang: AppLanguage): string {
  const face = move[0];
  const modifier = move.slice(1);

  const faceNamesEn: Record<string, string> = {
    U: 'Top layer (White center)',
    D: 'Bottom layer (Yellow center)',
    R: 'Right layer (Red center)',
    L: 'Left layer (Orange center)',
    F: 'Front layer (Green center)',
    B: 'Back layer (Blue center)',
  };

  const faceNamesKm: Record<string, string> = {
    U: 'ស្រទាប់លើ (ផ្ចិតស)',
    D: 'ស្រទាប់ក្រោម (ផ្ចិតលឿង)',
    R: 'ស្រទាប់ស្តាំ (ផ្ចិតក្រហម)',
    L: 'ស្រទាប់ឆ្វេង (ផ្ចិតទឹកក្រូច)',
    F: 'ស្រទាប់មុខ (ផ្ចិតបៃតង)',
    B: 'ស្រទាប់ក្រោយ (ផ្ចិតខៀវ)',
  };

  if (lang === 'km') {
    const dir =
      modifier === "'"
        ? 'បង្វិល 90° បញ្ច្រាសទ្រនិចនាឡិកា'
        : modifier === '2'
        ? 'បង្វិល 180° (ពាក់កណ្តាលជុំ)'
        : 'បង្វិល 90° តាមទ្រនិចនាឡិកា';
    return `${faceNamesKm[face] ?? face} — ${dir}`;
  }

  const dir =
    modifier === "'"
      ? 'turn 90° counter-clockwise'
      : modifier === '2'
      ? 'turn 180° (half turn)'
      : 'turn 90° clockwise';
  return `${faceNamesEn[face] ?? face} — ${dir}`;
}

export function invertMove(move: MoveNotation): MoveNotation {
  if (move.endsWith('2')) return move;
  if (move.endsWith("'")) return move[0] as MoveNotation;
  return `${move}'` as MoveNotation;
}

export function calculateTrimmedAverage(times: number[], windowSize: number): number | null {
  if (times.length < windowSize) return null;
  const slice = times.slice(0, windowSize);
  const sorted = [...slice].sort((a, b) => a - b);
  const trimmed = sorted.slice(1, sorted.length - 1);
  const sum = trimmed.reduce((acc, v) => acc + v, 0);
  return sum / trimmed.length;
}
