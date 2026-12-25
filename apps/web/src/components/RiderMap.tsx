import { useState } from 'react';
import { Crosshair, Minus, Plus } from 'lucide-react';
import type { OrderStatus } from '../types';

function routeProgress(status: OrderStatus): number {
  switch (status) {
    case 'PLACED':
      return 0.04;
    case 'ACCEPTED':
      return 0.14;
    case 'PREPARING':
      return 0.28;
    case 'OUT_FOR_DELIVERY':
      return 0.68;
    case 'DELIVERED':
      return 1;
    case 'CANCELLED':
      return 0;
  }
}

// Evaluate cubic Bezier point at t in [0, 1] along stylized delivery corridor
function routePoint(t: number) {
  const p0 = { x: 64, y: 214 };
  const p1 = { x: 155, y: 82 };
  const p2 = { x: 270, y: 192 };
  const p3 = { x: 386, y: 98 };
  const u = 1 - t;
  return {
    x:
      u * u * u * p0.x +
      3 * u * u * t * p1.x +
      3 * u * t * t * p2.x +
      t * t * t * p3.x,
    y:
      u * u * u * p0.y +
      3 * u * u * t * p1.y +
      3 * u * t * t * p2.y +
      t * t * t * p3.y,
  };
}

function cityBaseCoords(city?: string): { lat: number; lng: number } {
  const key = (city ?? '').toLowerCase();
  if (key.includes('hyderabad')) return { lat: 17.42, lng: 78.44 };
  if (key.includes('mumbai')) return { lat: 19.06, lng: 72.84 };
  if (key.includes('delhi')) return { lat: 28.61, lng: 77.21 };
  if (key.includes('chennai')) return { lat: 13.06, lng: 80.24 };
  if (key.includes('pune')) return { lat: 18.52, lng: 73.85 };
  return { lat: 12.97, lng: 77.61 };
}

function simulatedRiderCoords(
  restaurantName: string,
  t: number,
  city?: string,
): { lat: string; lng: string; zone: string } {
  let hash = 0;
  for (let i = 0; i < restaurantName.length; i++) {
    hash = (hash * 31 + restaurantName.charCodeAt(i)) % 10000;
  }
  const base = cityBaseCoords(city);
  const lat = (base.lat + (hash % 40) * 0.0007 + t * 0.015).toFixed(4);
  const lng = (base.lng + ((Math.floor(hash / 40) % 40) * 0.0007) + t * 0.019).toFixed(4);
  const zone =
    t <= 0.14
      ? 'Near kitchen pickup zone'
      : t <= 0.32
        ? 'Waiting at kitchen counter'
        : t < 0.95
          ? 'En route via main avenue'
          : 'Arrived at your doorstep';
  return { lat, lng, zone };
}

export function RiderMap({
  status,
  restaurantName,
  remainingMinutes,
  city,
  deliveryLabel = 'Delivery Pin',
  compact = false,
  tall = false,
}: {
  status: OrderStatus;
  restaurantName: string;
  remainingMinutes: number;
  city?: string;
  deliveryLabel?: string;
  compact?: boolean;
  tall?: boolean;
}) {
  const [zoom, setZoom] = useState(1);
  const [focusRider, setFocusRider] = useState(false);

  const t = routeProgress(status);
  const rider = routePoint(t);
  const isCancelled = status === 'CANCELLED';
  const isDelivered = status === 'DELIVERED';
  const simPos = simulatedRiderCoords(restaurantName, t, city);

  const tx = focusRider ? (225 - rider.x) * (zoom - 1 + 0.35) : 0;
  const ty = focusRider ? (145 - rider.y) * (zoom - 1 + 0.35) : 0;

  const heightClass = compact ? 'h-36' : tall ? 'h-[360px] sm:h-[440px] lg:h-full lg:min-h-[520px]' : 'h-56';

  return (
    <div
      className={`relative overflow-hidden rounded-2xl border border-[#DFC4A6] bg-[#F4E7D4] ${heightClass}`}
    >
      {/* Muted Slate-and-Cream Interactive Vector Map (Works 100% offline with zero API keys) */}
      <svg
        viewBox="0 0 450 290"
        className="h-full w-full select-none"
        preserveAspectRatio="xMidYMid slice"
      >
        <g
          style={{
            transform: `translate(${tx.toFixed(1)}px, ${ty.toFixed(1)}px) scale(${zoom})`,
            transformOrigin: '225px 145px',
            transition: 'transform 350ms cubic-bezier(0.22, 1, 0.36, 1)',
          }}
        >
          {/* Base cream-slate landmass */}
          <rect width="450" height="290" fill="#EFECE4" />

          {/* Subtle urban city blocks */}
          <g fill="#E4E2DA">
            <rect x="16" y="18" width="76" height="44" rx="6" />
            <rect x="112" y="14" width="92" height="40" rx="6" />
            <rect x="224" y="18" width="84" height="52" rx="6" />
            <rect x="330" y="16" width="98" height="46" rx="6" />
            <rect x="20" y="96" width="66" height="62" rx="6" />
            <rect x="122" y="124" width="72" height="56" rx="6" />
            <rect x="234" y="196" width="82" height="66" rx="6" />
            <rect x="336" y="162" width="92" height="72" rx="6" />
          </g>

          {/* Soft sage green park patches */}
          <rect x="242" y="88" width="62" height="46" rx="12" fill="#D5E8D4" opacity="0.9" />
          <rect x="92" y="214" width="68" height="42" rx="10" fill="#D5E8D4" opacity="0.82" />

          {/* Muted water channel */}
          <path
            d="M 0 264 Q 140 248 250 272 T 450 256"
            fill="none"
            stroke="#CBDCEB"
            strokeWidth="16"
            strokeLinecap="round"
          />

          {/* Muted slate-white road network */}
          <g stroke="#FFFFFF" strokeWidth="10" strokeLinecap="round">
            <line x1="0" y1="74" x2="450" y2="90" />
            <line x1="0" y1="184" x2="450" y2="150" />
            <line x1="98" y1="0" x2="78" y2="290" />
            <line x1="212" y1="0" x2="228" y2="290" />
            <line x1="322" y1="0" x2="310" y2="290" />
          </g>
          <g stroke="#CBD5E1" strokeWidth="1.2" strokeDasharray="4 5" opacity="0.75">
            <line x1="0" y1="74" x2="450" y2="90" />
            <line x1="0" y1="184" x2="450" y2="150" />
            <line x1="212" y1="0" x2="228" y2="290" />
          </g>

          {/* Subtle street labels */}
          <text x="150" y="72" fontSize="7.5" fontWeight="700" fill="#94A3B8" letterSpacing="1.2">
            {(city ?? 'METRO').toUpperCase()} CORRIDOR
          </text>
          <text x="248" y="114" fontSize="7" fontWeight="700" fill="#648B6B">
            CENTRAL PARK
          </text>

          {/* Planned route dashed slate polyline */}
          <path
            d="M 64 214 C 155 82, 270 192, 386 98"
            fill="none"
            stroke={isCancelled ? '#DC2626' : '#94A3B8'}
            strokeWidth="4.5"
            strokeDasharray="7 7"
            strokeLinecap="round"
          />

          {/* Active Saffron Orange (#EA580C) route polyline */}
          {!isCancelled && (
            <path
              d="M 64 214 C 155 82, 270 192, 386 98"
              fill="none"
              stroke={isDelivered ? '#1E7E4E' : '#D96B1B'}
              strokeWidth="5"
              strokeLinecap="round"
              pathLength="100"
              strokeDasharray={`${Math.round(t * 100)} 100`}
              style={{ transition: 'stroke-dasharray 750ms ease' }}
            />
          )}

          {/* Restaurant Origin Pin */}
          <g transform="translate(64, 214)">
            <circle r="14" fill="#2C1A10" stroke="#FFFBF5" strokeWidth="2.5" />
            <circle r="5" fill="#D96B1B" />
            <rect x="-42" y="18" width="118" height="18" rx="6" fill="#2C1A10" opacity="0.94" />
            <text x="17" y="30" textAnchor="middle" fontSize="8" fontWeight="700" fill="#FBF3E8">
              {restaurantName.length > 20 ? `${restaurantName.slice(0, 19)}…` : restaurantName}
            </text>
          </g>

          {/* User Delivery Pin */}
          <g transform="translate(386, 98)">
            <circle r="14" fill={isDelivered ? '#1E7E4E' : '#D96B1B'} stroke="#FFFBF5" strokeWidth="2.5" />
            <path d="M -5 1.5 L 0 -4 L 5 1.5 V 5 H -5 Z" fill="#FFFBF5" />
            <rect x="-38" y="18" width="76" height="17" rx="6" fill="#FFFBF5" stroke="#DFC4A6" strokeWidth="1" />
            <text y="29.5" textAnchor="middle" fontSize="8" fontWeight="800" fill="#2C1A10">
              {deliveryLabel.slice(0, 13)}
            </text>
          </g>

          {/* Animated Rider Scooter Marker */}
          {!isCancelled && (
            <g
              transform={`translate(${rider.x.toFixed(1)}, ${rider.y.toFixed(1)})`}
              style={{ transition: 'transform 750ms ease' }}
            >
              {status === 'OUT_FOR_DELIVERY' && (
                <circle r="20" fill="#EA580C" opacity="0.22">
                  <animate attributeName="r" values="13;24;13" dur="1.7s" repeatCount="indefinite" />
                  <animate attributeName="opacity" values="0.35;0.04;0.35" dur="1.7s" repeatCount="indefinite" />
                </circle>
              )}
              <circle
                r="13.5"
                fill="#FFFFFF"
                stroke={isDelivered ? '#16A34A' : '#EA580C'}
                strokeWidth="3"
              />
              <text y="4" textAnchor="middle" fontSize="11.5">
                {isDelivered ? '✓' : '🛵'}
              </text>
            </g>
          )}
        </g>
      </svg>

      {/* Top-Left Floating "X mins away" Chip */}
      <div className="absolute left-3 top-3 inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#111526]/95 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-md backdrop-blur-xs">
        <span
          className={`h-2 w-2 rounded-full ${
            isCancelled
              ? 'bg-[#DC2626]'
              : isDelivered
                ? 'bg-[#16A34A]'
                : 'animate-pulse-dot bg-[#EA580C]'
          }`}
        />
        {isCancelled
          ? 'Route cancelled'
          : isDelivered
            ? 'Delivered at doorstep'
            : status === 'OUT_FOR_DELIVERY'
              ? `${remainingMinutes} mins away`
              : status === 'PREPARING'
                ? `Preparing · ~${remainingMinutes} mins`
                : `~${remainingMinutes} mins ETA`}
      </div>

      {/* Top-Right Zoom & Recenter Controls */}
      {!compact && (
        <div className="absolute right-3 top-3 flex flex-col gap-1.5">
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(1.6, Number((z + 0.2).toFixed(2))))}
            aria-label="Zoom in map"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white/95 text-[#0F172A] shadow-sm transition hover:border-[#EA580C] hover:text-[#EA580C]"
          >
            <Plus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.9, Number((z - 0.2).toFixed(2))))}
            aria-label="Zoom out map"
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CBD5E1] bg-white/95 text-[#0F172A] shadow-sm transition hover:border-[#EA580C] hover:text-[#EA580C]"
          >
            <Minus className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={() => {
              setFocusRider((f) => !f);
              setZoom((z) => (z === 1 ? 1.25 : 1));
            }}
            aria-label="Recenter on rider"
            title="Recenter on rider"
            className={`flex h-9 w-9 items-center justify-center rounded-xl border shadow-sm transition ${
              focusRider
                ? 'border-[#EA580C] bg-[#EA580C] text-white'
                : 'border-[#CBD5E1] bg-white/95 text-[#0F172A] hover:border-[#EA580C] hover:text-[#EA580C]'
            }`}
          >
            <Crosshair className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Bottom-Right Live Simulated GPS Bar */}
      {!isCancelled && (
        <div className="absolute bottom-2.5 right-3 max-w-[88%] truncate rounded-full border border-[#CBD5E1] bg-white/95 px-2.5 py-1 font-mono text-[10px] font-semibold text-[#334155] shadow-xs backdrop-blur-xs">
          {simPos.lat}°N, {simPos.lng}°E · {simPos.zone}
        </div>
      )}
    </div>
  );
}
