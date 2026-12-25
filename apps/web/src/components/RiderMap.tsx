import type { OrderStatus } from '../types';

function routeProgress(status: OrderStatus): number {
  switch (status) {
    case 'PLACED':
      return 0.04;
    case 'ACCEPTED':
      return 0.1;
    case 'PREPARING':
      return 0.2;
    case 'OUT_FOR_DELIVERY':
      return 0.68;
    case 'DELIVERED':
      return 1;
    case 'CANCELLED':
      return 0;
  }
}

// Evaluate quadratic Bezier point at t in [0, 1]
function bezierPoint(t: number) {
  const p0 = { x: 46, y: 112 };
  const p1 = { x: 180, y: 18 };
  const p2 = { x: 314, y: 88 };
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

function simulatedRiderCoords(restaurantName: string, t: number): { lat: string; lng: string; zone: string } {
  let hash = 0;
  for (let i = 0; i < restaurantName.length; i++) {
    hash = (hash * 31 + restaurantName.charCodeAt(i)) % 10000;
  }
  const baseLat = 12.92 + (hash % 50) * 0.0012;
  const baseLng = 77.56 + ((Math.floor(hash / 50) % 50) * 0.0012);
  const lat = (baseLat + t * 0.018).toFixed(4);
  const lng = (baseLng + t * 0.022).toFixed(4);
  const zone =
    t <= 0.12
      ? 'Near kitchen pickup zone'
      : t <= 0.3
        ? 'Waiting at kitchen counter'
        : t < 0.95
          ? 'In transit along delivery corridor'
          : 'Arrived at your doorstep';
  return { lat, lng, zone };
}

export function RiderMap({
  status,
  restaurantName,
  remainingMinutes,
  compact = false,
}: {
  status: OrderStatus;
  restaurantName: string;
  remainingMinutes: number;
  compact?: boolean;
}) {
  const t = routeProgress(status);
  const rider = bezierPoint(t);
  const isCancelled = status === 'CANCELLED';
  const isDelivered = status === 'DELIVERED';
  const simPos = simulatedRiderCoords(restaurantName, t);

  return (
    <div
      className={`relative overflow-hidden rounded-xl border border-[#E6DDD0] bg-[#F5EFE5] ${
        compact ? 'h-32' : 'h-48'
      }`}
    >
      <svg viewBox="0 0 360 150" className="h-full w-full" preserveAspectRatio="xMidYMid slice">
        {/* Stylized warm neighborhood blocks */}
        <rect width="360" height="150" fill="#F5EFE5" />
        <g stroke="#E9DFD1" strokeWidth="7" strokeLinecap="round">
          <line x1="0" y1="36" x2="360" y2="54" />
          <line x1="0" y1="104" x2="360" y2="120" />
          <line x1="78" y1="0" x2="62" y2="150" />
          <line x1="176" y1="0" x2="196" y2="150" />
          <line x1="278" y1="0" x2="262" y2="150" />
        </g>
        {/* Subtle park patch */}
        <rect x="210" y="64" width="44" height="30" rx="8" fill="#DFECDD" opacity="0.85" />
        <rect x="94" y="54" width="38" height="26" rx="7" fill="#DFECDD" opacity="0.7" />

        {/* Dashed planned route */}
        <path
          d="M 46 112 Q 180 18 314 88"
          fill="none"
          stroke={isCancelled ? '#DC2626' : '#C9BBA8'}
          strokeWidth="3.5"
          strokeDasharray="6 6"
          strokeLinecap="round"
        />

        {/* Active traveled route */}
        {!isCancelled && (
          <path
            d="M 46 112 Q 180 18 314 88"
            fill="none"
            stroke={isDelivered ? '#15803D' : '#E0531F'}
            strokeWidth="4"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${Math.round(t * 100)} 100`}
            style={{ transition: 'stroke-dasharray 700ms ease' }}
          />
        )}

        {/* Kitchen origin pin */}
        <g transform="translate(46, 112)">
          <circle r="10" fill="#1F1915" />
          <circle r="4" fill="#FFF7ED" />
          <text y="22" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#4E433A">
            {restaurantName.slice(0, 14)}
          </text>
        </g>

        {/* Home destination pin */}
        <g transform="translate(314, 88)">
          <circle r="10" fill={isDelivered ? '#15803D' : '#E0531F'} />
          <path d="M -4 1 L 0 -3 L 4 1 V 4 H -4 Z" fill="#FFFFFF" />
          <text y="22" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#4E433A">
            You
          </text>
        </g>

        {/* Animated rider marker */}
        {!isCancelled && (
          <g
            transform={`translate(${rider.x.toFixed(1)}, ${rider.y.toFixed(1)})`}
            style={{ transition: 'transform 700ms ease' }}
          >
            {status === 'OUT_FOR_DELIVERY' && (
              <circle r="16" fill="#E0531F" opacity="0.2">
                <animate attributeName="r" values="11;20;11" dur="1.8s" repeatCount="indefinite" />
                <animate attributeName="opacity" values="0.32;0.05;0.32" dur="1.8s" repeatCount="indefinite" />
              </circle>
            )}
            <circle r="11" fill="#FFFFFF" stroke={isDelivered ? '#15803D' : '#E0531F'} strokeWidth="2.5" />
            <text y="3.5" textAnchor="middle" fontSize="10">
              {isDelivered ? '✓' : '🛵'}
            </text>
          </g>
        )}
      </svg>

      {/* Top-left live status pill */}
      <div className="absolute left-2.5 top-2.5 inline-flex items-center gap-1.5 rounded-full border border-[#E6DDD0] bg-white/95 px-2.5 py-1 text-[10px] font-bold text-[#1F1915] shadow-xs backdrop-blur-xs">
        <span
          className={`h-1.5 w-1.5 rounded-full ${
            isCancelled
              ? 'bg-red-500'
              : isDelivered
                ? 'bg-emerald-600'
                : 'animate-pulse-dot bg-[#E0531F]'
          }`}
        />
        {isCancelled
          ? 'Route cancelled'
          : isDelivered
            ? 'Delivered to doorstep'
            : status === 'OUT_FOR_DELIVERY'
              ? `Rider en route · ~${remainingMinutes} min`
              : status === 'PREPARING'
                ? 'Rider waiting at kitchen'
                : 'Assigning rider'}
      </div>

      {/* Bottom-right simulated rider location pill */}
      {!isCancelled && (
        <div className="absolute bottom-2 right-2.5 max-w-[88%] truncate rounded-full border border-[#E6DDD0] bg-white/95 px-2.5 py-0.5 font-mono text-[9.5px] font-semibold text-[#5E5247] shadow-2xs backdrop-blur-xs">
          Rider loc (sim): {simPos.lat}°N, {simPos.lng}°E · {simPos.zone}
        </div>
      )}
    </div>
  );
}
