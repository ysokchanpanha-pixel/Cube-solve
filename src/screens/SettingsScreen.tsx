import { Globe, Moon, Smartphone, Sun, Volume2, Zap } from 'lucide-react';
import { AnimationSpeed, AppLanguage, AppSettings, ThemeMode } from '../utils/constants';
import { t } from '../utils/i18n';

interface SettingsScreenProps {
  settings: AppSettings;
  onUpdate: (patch: Partial<AppSettings>) => void;
}

export function SettingsScreen({ settings, onUpdate }: SettingsScreenProps) {
  const lang = settings.language;

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <section className="rounded-2xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] p-4 sm:p-6 space-y-6">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">
          {t(lang, 'settingsTitle')}
        </h1>

        {/* Theme Mode */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-3">
            {settings.theme === 'dark' ? (
              <Moon className="w-5 h-5 text-indigo-400" />
            ) : (
              <Sun className="w-5 h-5 text-amber-500" />
            )}
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t(lang, 'themeLabel')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Switch between Dark and Light surfaces
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#1A2030]">
            {(['dark', 'light'] as ThemeMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => onUpdate({ theme: mode })}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  settings.theme === mode
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {mode === 'dark' ? t(lang, 'darkMode') : t(lang, 'lightMode')}
              </button>
            ))}
          </div>
        </div>

        {/* Language */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-3">
            <Globe className="w-5 h-5 text-indigo-500" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t(lang, 'languageLabel')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                English / ភាសាខ្មែរ
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#1A2030]">
            {(
              [
                { id: 'en', label: 'English' },
                { id: 'km', label: 'ភាសាខ្មែរ' },
              ] as { id: AppLanguage; label: string }[]
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onUpdate({ language: item.id })}
                className={`min-h-[38px] px-4 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  settings.language === item.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3D Animation Speed */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-3">
            <Zap className="w-5 h-5 text-indigo-500" />
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t(lang, 'animationSpeed')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Controls 3D turn speed during solving and demos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-[#1A2030]">
            {(
              [
                { id: 'slow', label: t(lang, 'speedSlow') },
                { id: 'normal', label: t(lang, 'speedNormal') },
                { id: 'fast', label: t(lang, 'speedFast') },
              ] as { id: AnimationSpeed; label: string }[]
            ).map((sp) => (
              <button
                key={sp.id}
                type="button"
                onClick={() => onUpdate({ animationSpeed: sp.id })}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  settings.animationSpeed === sp.id
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>

        {/* Sound Effects */}
        <div className="flex items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-white/5">
          <div className="flex items-center gap-3 min-w-0">
            <Volume2 className="w-5 h-5 text-indigo-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t(lang, 'soundEffects')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Play subtle turn clicks and completion chimes
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.soundEnabled}
            onClick={() => onUpdate({ soundEnabled: !settings.soundEnabled })}
            className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
              settings.soundEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                settings.soundEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Haptic Feedback */}
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Smartphone className="w-5 h-5 text-indigo-500 shrink-0" />
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                {t(lang, 'hapticFeedback')}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Tactile vibration on supported mobile devices
              </p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.hapticsEnabled}
            onClick={() => onUpdate({ hapticsEnabled: !settings.hapticsEnabled })}
            className={`w-12 h-7 rounded-full transition-colors p-0.5 cursor-pointer shrink-0 ${
              settings.hapticsEnabled ? 'bg-indigo-600' : 'bg-slate-300 dark:bg-white/15'
            }`}
          >
            <span
              className={`block w-6 h-6 rounded-full bg-white shadow transition-transform ${
                settings.hapticsEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>
      </section>
    </div>
  );
}
