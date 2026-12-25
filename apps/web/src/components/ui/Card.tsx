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
      className={`rounded-2xl border border-[#E2E8F0] bg-white shadow-[0_4px_14px_rgba(15,23,42,0.04)] ${
        interactive
          ? 'transition duration-200 hover:-translate-y-0.5 hover:border-[#FED7AA] hover:shadow-[0_10px_24px_rgba(15,23,42,0.08)]'
          : ''
      } ${padClass} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}
