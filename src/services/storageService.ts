import { AppSettings, SolveRecord } from '../utils/constants';

const HISTORY_KEY = 'cubemaster_solve_history_v1';
const SETTINGS_KEY = 'cubemaster_settings_v1';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  language: 'en',
  soundEnabled: true,
  hapticsEnabled: true,
  animationSpeed: 'normal',
};

export const storageService = {
  getHistory(): SolveRecord[] {
    try {
      const raw = localStorage.getItem(HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  },

  saveHistory(records: SolveRecord[]): void {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(records));
    } catch {
      // Ignore storage quota errors gracefully
    }
  },

  addRecord(record: SolveRecord): SolveRecord[] {
    const current = this.getHistory();
    const next = [record, ...current].slice(0, 200);
    this.saveHistory(next);
    return next;
  },

  deleteRecord(id: string): SolveRecord[] {
    const next = this.getHistory().filter((r) => r.id !== id);
    this.saveHistory(next);
    return next;
  },

  clearHistory(): SolveRecord[] {
    this.saveHistory([]);
    return [];
  },

  getSettings(): AppSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) return DEFAULT_SETTINGS;
      return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
    } catch {
      return DEFAULT_SETTINGS;
    }
  },

  saveSettings(settings: AppSettings): void {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors gracefully
    }
  },
};
