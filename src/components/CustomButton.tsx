import { ButtonHTMLAttributes, ReactNode } from 'react';

interface CustomButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  icon?: ReactNode;
  children: ReactNode;
}

export function CustomButton({
  variant = 'primary',
  size = 'md',
  icon,
  children,
  className = '',
  ...props
}: CustomButtonProps) {
  const base =
    'inline-flex items-center justify-center gap-2 font-medium rounded-xl transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-500 active:scale-[0.98]';

  const sizes: Record<NonNullable<CustomButtonProps['size']>, string> = {
    sm: 'min-h-[40px] px-3.5 py-2 text-xs',
    md: 'min-h-[44px] px-5 py-2.5 text-sm',
    lg: 'min-h-[48px] px-6 py-3 text-sm',
  };

  const variants: Record<NonNullable<CustomButtonProps['variant']>, string> = {
    primary: 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20',
    secondary:
      'bg-white dark:bg-[#131722] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-white/10 hover:bg-slate-50 dark:hover:bg-[#1A2030]',
    ghost:
      'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5',
    danger: 'bg-rose-600 hover:bg-rose-500 text-white',
  };

  return (
    <button
      type={props.type ?? 'button'}
      className={`${base} ${sizes[size]} ${variants[variant]} ${className}`}
      {...props}
    >
      {icon && <span className="shrink-0">{icon}</span>}
      <span>{children}</span>
    </button>
  );
}
