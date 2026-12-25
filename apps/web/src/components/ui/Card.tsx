import type { HTMLAttributes, ReactNode } from 'react';

export function Card({
  children,
  interactive = false,
  padding = 'md',
  className = '',
  ...props
}: HTMLAttributes<HTMLDivElement> & {
  children: ReactNode;
  interactive?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
}) {
  const padClass =
    padding === 'none' ? '' : padding === 'sm' ? 'p-3' : padding === 'lg' ? 'p-6' : 'p-4 sm:p-5';

  return (
    <div
      className={`rounded-2xl border border-[#E7D2B9] bg-[#FFFBF5] shadow-[0_6px_18px_rgba(74,44,24,0.06)] ${
        interactive
          ? 'transition duration-200 hover:-translate-y-0.5 hover:border-[#D96B1B]/60 hover:shadow-[0_12px_26px_rgba(74,44,24,0.1)]'
          : ''
      } ${padClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
