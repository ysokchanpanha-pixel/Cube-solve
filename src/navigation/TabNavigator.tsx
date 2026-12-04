import {
  BookOpen,
  Box,
  Camera,
  Edit3,
  History,
  Home,
  Settings,
  Timer,
} from 'lucide-react';
import { AppLanguage, AppScreen } from '../utils/constants';
import { t } from '../utils/i18n';

interface TabNavigatorProps {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  onPrimaryAction: () => void;
  language: AppLanguage;
}

export function TopHeader({
  activeScreen,
  onNavigate,
  onPrimaryAction,
  language,
}: TabNavigatorProps) {
  const desktopNav: { id: AppScreen; label: string }[] = [
    { id: 'home', label: t(language, 'navHome') },
    { id: 'scan', label: t(language, 'navScan') },
    { id: 'manual', label: t(language, 'navInput') },
    { id: 'practice', label: t(language, 'navPractice') },
    { id: 'tutorial', label: t(language, 'navLearn') },
  ];

  return (
    <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-white/10 bg-[#F6F7FA]/95 dark:bg-[#0A0C12]/95 px-3 sm:px-6 flex items-center justify-between gap-3 lg:gap-8">
      {/* Zone 1: Brand Wordmark */}
      <button
        type="button"
        onClick={() => onNavigate('home')}
        className="flex items-center gap-2 text-lg font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Box className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
        <span>{t(language, 'appName')}</span>
      </button>

      {/* Zone 2: Concise single-line nav links (Desktop) */}
      <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
        {desktopNav.map((item) => {
          const active = activeScreen === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate(item.id)}
              className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors py-1 border-b-2 ${
                active
                  ? 'border-indigo-600 dark:border-indigo-400 text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => onNavigate('history')}
          className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors py-1 border-b-2 ${
            activeScreen === 'history'
              ? 'border-indigo-600 dark:border-indigo-400 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {t(language, 'navHistory')}
        </button>
        <button
          type="button"
          onClick={() => onNavigate('settings')}
          className={`whitespace-nowrap shrink-0 cursor-pointer transition-colors py-1 border-b-2 ${
            activeScreen === 'settings'
              ? 'border-indigo-600 dark:border-indigo-400 text-slate-900 dark:text-white'
              : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
          }`}
        >
          {t(language, 'navSettings')}
        </button>
      </nav>

      {/* Zone 3: Single Primary CTA */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="min-h-[38px] px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
        >
          {t(language, 'navSolver')}
        </button>
      </div>
    </header>
  );
}

export function MobileBottomTabs({
  activeScreen,
  onNavigate,
  language,
}: {
  activeScreen: AppScreen;
  onNavigate: (screen: AppScreen) => void;
  language: AppLanguage;
}) {
  const tabs: { id: AppScreen; label: string; icon: typeof Home }[] = [
    { id: 'home', label: t(language, 'navHome'), icon: Home },
    { id: 'scan', label: t(language, 'navScan'), icon: Camera },
    { id: 'manual', label: t(language, 'navInput'), icon: Edit3 },
    { id: 'practice', label: t(language, 'navPractice'), icon: Timer },
    { id: 'tutorial', label: t(language, 'navLearn'), icon: BookOpen },
    { id: 'history', label: t(language, 'navHistory'), icon: History },
    { id: 'settings', label: t(language, 'navSettings'), icon: Settings },
  ];

  return (
    <nav
      aria-label="Primary Mobile Navigation"
      className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe border-t border-slate-200 dark:border-white/10 bg-white/95 dark:bg-[#0A0C12]/95 grid grid-cols-7 items-center px-0.5"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeScreen === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onNavigate(tab.id)}
            className={`min-w-0 min-h-[44px] flex flex-col items-center justify-center gap-0.5 px-0.5 cursor-pointer transition-colors ${
              active
                ? 'text-indigo-600 dark:text-indigo-400'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Icon className="w-[18px] h-[18px] sm:w-5 sm:h-5 shrink-0" />
            <span className="text-[9px] sm:text-[10px] leading-tight font-medium truncate max-w-full">
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}
