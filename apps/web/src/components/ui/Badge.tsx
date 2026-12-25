import type { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'accent' | 'success' | 'error' | 'warning' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-[#EA580C] text-white',
  accent: 'bg-[#FFEDD5] text-[#C2410C] border border-[#FED7AA]',
  success: 'bg-[#DCFCE7] text-[#15803D] border border-[#BBF7D0]',
  error: 'bg-[#FEE2E2] text-[#B91C1C] border border-[#FECACA]',
  warning: 'bg-[#FEF3C7] text-[#B45309] border border-[#FDE68A]',
  neutral: 'bg-[#F1F5F9] text-[#475569] border border-[#E2E8F0]',
};

export function Badge({
  tone = 'accent',
  children,
  className = '',
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold leading-tight ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
