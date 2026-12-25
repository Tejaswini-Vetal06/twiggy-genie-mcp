import type { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'accent' | 'success' | 'error' | 'warning' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-[#D96B1B] text-white',
  accent: 'bg-[#FCE7CF] text-[#9A420A] border border-[#E8C298]',
  success: 'bg-[#E4F5EC] text-[#17663E] border border-[#B6E2CA]',
  error: 'bg-[#FDE8E6] text-[#9C2921] border border-[#F5B7B1]',
  warning: 'bg-[#FEF0D6] text-[#9A500C] border border-[#F3CF94]',
  neutral: 'bg-[#F5E8D6] text-[#6F5442] border border-[#E7D2B9]',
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
