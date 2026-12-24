import { Star } from 'lucide-react';

export function RatingPill({ rating, className = '' }: { rating: number; className?: string }) {
  const isTop = rating >= 4.2;
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-xs font-bold ${
        isTop ? 'bg-[#EAF8F1] text-[#22A06B]' : 'bg-[#FFF1E8] text-[#FF6B2C]'
      } ${className}`}
    >
      <Star className="h-3 w-3 fill-current" />
      {rating.toFixed(1)}
    </span>
  );
}
