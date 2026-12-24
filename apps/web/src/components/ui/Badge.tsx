import type { ReactNode } from 'react';

export type BadgeTone = 'primary' | 'accent' | 'success' | 'error' | 'warning' | 'neutral';

const TONE_CLASSES: Record<BadgeTone, string> = {
  primary: 'bg-[#FF6B2C] text-white',
  accent: 'bg-[#FFF1E8] text-[#FF6B2C] border border-[#FFD2B8]',
  success: 'bg-[#EAF8F1] text-[#22A06B] border border-[#C5ECD9]',
  error: 'bg-[#FDEEEE] text-[#E5484D] border border-[#F8C9CA]',
  warning: 'bg-[#FFF7E6] text-[#B45309] border border-[#FDE2AD]',
  neutral: 'bg-[#F5F2EF] text-[#777777] border border-[#EAE3DC]',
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
