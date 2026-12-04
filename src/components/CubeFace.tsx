import { Lock } from 'lucide-react';
import { COLOR_META, CubeColor, FaceId } from '../utils/constants';

interface CubeFaceProps {
  face: FaceId;
  label?: string;
  colors: CubeColor[];
  onStickerTap?: (index: number) => void;
  lockCenter?: boolean;
  compact?: boolean;
  isActive?: boolean;
}

export function CubeFace({
  face,
  label,
  colors,
  onStickerTap,
  lockCenter = true,
  compact = false,
  isActive = false,
}: CubeFaceProps) {
  return (
    <div
      className={`flex flex-col items-center gap-1.5 rounded-xl p-2 transition-colors ${
        isActive
          ? 'bg-indigo-500/10 ring-1 ring-indigo-500/60'
          : 'bg-slate-100/70 dark:bg-[#131722]'
      }`}
    >
      {label && (
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap">
          {label} ({face})
        </span>
      )}
      <div
        className={`grid grid-cols-3 rounded-lg bg-slate-900 p-1 ${
          compact ? 'gap-1 w-20 h-20' : 'gap-1.5 w-32 h-32 sm:w-36 sm:h-36'
        }`}
      >
        {colors.map((color, idx) => {
          const isCenter = idx === 4;
          const locked = lockCenter && isCenter;
          const meta = COLOR_META[color];
          return (
            <button
              key={idx}
              type="button"
              disabled={locked || !onStickerTap}
              onClick={() => onStickerTap?.(idx)}
              aria-label={`${face} sticker ${idx + 1}: ${meta.name}`}
              style={{ backgroundColor: meta.hex, color: meta.textOnColor }}
              className={`relative flex items-center justify-center rounded-[5px] transition-transform focus-visible:outline-2 focus-visible:outline-indigo-500 ${
                locked || !onStickerTap
                  ? 'cursor-default'
                  : 'cursor-pointer hover:scale-[0.96] active:scale-90'
              }`}
            >
              {locked && (
                <Lock
                  className={compact ? 'w-2.5 h-2.5 opacity-60' : 'w-3.5 h-3.5 opacity-60'}
                  aria-hidden="true"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
