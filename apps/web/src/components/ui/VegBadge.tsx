import type { VegType } from '../../types';

export function VegBadge({
  vegType,
  jainFriendly = false,
  showLabel = false,
}: {
  vegType: VegType;
  jainFriendly?: boolean;
  showLabel?: boolean;
}) {
  const color = vegType === 'veg' ? '#22A06B' : vegType === 'egg' ? '#D97706' : '#E5484D';
  const label = vegType === 'veg' ? 'Veg' : vegType === 'egg' ? 'Egg' : 'Non-Veg';

  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[4px] border bg-white"
        style={{ borderColor: color }}
        title={label}
        aria-label={label}
      >
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      </span>
      {showLabel && (
        <span className="text-[11px] font-semibold text-[#777777]">{label}</span>
      )}
      {jainFriendly && (
        <span className="rounded-full bg-[#EAF8F1] px-1.5 py-0.5 text-[10px] font-bold text-[#22A06B]">
          Jain
        </span>
      )}
    </span>
  );
}
