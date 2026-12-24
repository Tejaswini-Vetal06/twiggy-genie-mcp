import type { ReactNode } from 'react';
import { GenieMascot } from './GenieMascot';

export function EmptyState({
  title,
  description,
  action,
  mood = 'happy',
}: {
  title: string;
  description: string;
  action?: ReactNode;
  mood?: 'happy' | 'waving' | 'thinking';
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E8D5C7] bg-[#FFFDFC] px-6 py-12 text-center">
      <GenieMascot size={82} mood={mood} className="mb-3" />
      <h3 className="text-base font-extrabold text-[#242424]">{title}</h3>
      <p className="mt-1 max-w-md text-xs leading-relaxed text-[#777777]">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
