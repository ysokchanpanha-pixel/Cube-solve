import { Check } from 'lucide-react';
import { ALL_COLORS, AppLanguage, COLOR_META, CubeColor } from '../utils/constants';

interface ColorPickerProps {
  selectedColor: CubeColor;
  onSelectColor: (color: CubeColor) => void;
  counts?: Record<CubeColor, number>;
  language?: AppLanguage;
}

export function ColorPicker({
  selectedColor,
  onSelectColor,
  counts,
  language = 'en',
}: ColorPickerProps) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
      {ALL_COLORS.map((color) => {
        const meta = COLOR_META[color];
        const isSelected = selectedColor === color;
        const count = counts?.[color];
        const isCountValid = count === 9;

        return (
          <button
            key={color}
            type="button"
            onClick={() => onSelectColor(color)}
            className={`min-h-[48px] flex items-center justify-between gap-2 px-3 py-2 rounded-xl border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-indigo-500 ${
              isSelected
                ? 'border-indigo-500 bg-indigo-500/10 dark:bg-indigo-500/15 ring-1 ring-indigo-500'
                : 'border-slate-200 dark:border-white/10 bg-white dark:bg-[#131722] hover:border-slate-300 dark:hover:border-white/20'
            }`}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="w-6 h-6 rounded-md border border-black/15 shrink-0 flex items-center justify-center"
                style={{ backgroundColor: meta.hex, color: meta.textOnColor }}
              >
                {isSelected && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
              </span>
              <span className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                {language === 'km' ? meta.nameKm : meta.name}
              </span>
            </div>
            {count !== undefined && (
              <span
                className={`text-xs font-mono-tabular ${
                  isCountValid
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : count > 9
                    ? 'text-rose-600 dark:text-rose-400 font-semibold'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {count}/9
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
