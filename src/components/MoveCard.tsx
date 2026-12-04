import { AppLanguage, MoveNotation } from '../utils/constants';
import { getMoveExplanation } from '../utils/helpers';

interface MoveCardProps {
  move: MoveNotation;
  stepNumber: number;
  isCurrent: boolean;
  isCompleted: boolean;
  language: AppLanguage;
  onClick?: () => void;
}

export function MoveCard({
  move,
  stepNumber,
  isCurrent,
  isCompleted,
  language,
  onClick,
}: MoveCardProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full min-h-[52px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
        isCurrent
          ? 'border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/15'
          : isCompleted
          ? 'border-slate-200/70 dark:border-white/5 bg-slate-50/70 dark:bg-[#131722]/60 opacity-65'
          : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] hover:border-slate-300 dark:hover:border-white/20'
      }`}
    >
      <span className="w-6 text-xs font-mono-tabular text-slate-400 dark:text-slate-500 shrink-0">
        {String(stepNumber).padStart(2, '0')}
      </span>
      <span
        className={`w-10 h-9 rounded-lg flex items-center justify-center font-mono-tabular text-sm font-bold shrink-0 ${
          isCurrent
            ? 'bg-indigo-600 text-white'
            : 'bg-slate-100 dark:bg-[#1A2030] text-slate-900 dark:text-slate-100'
        }`}
      >
        {move}
      </span>
      <span className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 truncate">
        {getMoveExplanation(move, language)}
      </span>
    </button>
  );
}
