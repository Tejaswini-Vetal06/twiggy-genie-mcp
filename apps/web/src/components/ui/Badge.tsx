import type { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'accent' | 'success' | 'error' | 'warning' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-[#8CC63F] text-[#161616]',
  accent: 'bg-[#FFF4DF] text-[#925206] border border-[#F5CD7D]',
  success: 'bg-[#F1F9E4] text-[#3E6816] border border-[#C6E49A]',
  error: 'bg-[#FEF2F2] text-[#991B1B] border border-[#FECACA]',
  warning: 'bg-[#FFF6E0] text-[#925206] border border-[#F7D08A]',
  neutral: 'bg-[#F2F4F6] text-[#5C636A] border border-[#E6E8EC]',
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
