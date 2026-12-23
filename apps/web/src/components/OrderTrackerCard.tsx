import { Check, Clock, FastForward, MapPin, XCircle } from 'lucide-react';
import type { OrderStatus, OrderView } from '../types';

const STEPS: Array<{ status: OrderStatus; label: string }> = [
  { status: 'PLACED', label: 'Placed' },
  { status: 'ACCEPTED', label: 'Accepted' },
  { status: 'PREPARING', label: 'Preparing' },
  { status: 'OUT_FOR_DELIVERY', label: 'On the way' },
  { status: 'DELIVERED', label: 'Delivered' },
];

export function OrderTrackerCard({
  order,
  onAdvance,
  onCancel,
}: {
  order: OrderView;
  onAdvance?: (orderId: string) => void;
  onCancel?: (orderId: string) => void;
}) {
  const isCancelled = order.status === 'CANCELLED';
  const currentIdx = STEPS.findIndex((s) => s.status === order.status);
  const latestNote = order.timeline[order.timeline.length - 1]?.note;

  return (
    <div className="mt-3 overflow-hidden rounded-xl border border-[#E6DDD0] bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0E9DE] bg-[#FCF9F4] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isCancelled
                ? 'bg-red-500'
                : order.status === 'DELIVERED'
                  ? 'bg-emerald-600'
                  : 'animate-pulse-dot bg-[#E0531F]'
            }`}
          />
          <span className="font-mono text-xs font-bold text-[#1F1915]">{order.id}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-bold tracking-wide ${
              isCancelled
                ? 'bg-red-100 text-red-700'
                : order.status === 'DELIVERED'
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-[#FFF1EA] text-[#C2410C]'
            }`}
          >
            {order.status.replace(/_/g, ' ')}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#5E5247]">
          {order.paymentMethod && (
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                order.paymentStatus === 'UNVERIFIED_DEMO'
                  ? 'bg-amber-100 text-amber-800'
                  : 'bg-[#F3ECE2] text-[#5E5247]'
              }`}
            >
              {order.paymentMethod}
              {order.paymentStatus === 'UNVERIFIED_DEMO' ? ' · Unverified (demo)' : ''}
            </span>
          )}
          <Clock className="h-3.5 w-3.5 text-[#E0531F]" />
          {isCancelled
            ? 'Cancelled'
            : order.status === 'DELIVERED'
              ? 'Arrived'
              : `~${order.remainingMinutes} min`}
          <span className="text-[#C7BBA9]">·</span>
          <span>₹{order.total}</span>
        </div>
      </div>

      <div className="px-3.5 py-3">
        {!isCancelled ? (
          <div className="relative mb-3 flex items-center justify-between">
            <div className="absolute left-3 right-3 top-3 h-0.5 bg-[#EAE1D5]" />
            <div
              className="absolute left-3 top-3 h-0.5 bg-[#E0531F] transition-all duration-500"
              style={{ width: `${Math.max(0, (currentIdx / (STEPS.length - 1)) * 92)}%` }}
            />
            {STEPS.map((step, idx) => {
              const done = idx <= currentIdx;
              const active = idx === currentIdx;
              return (
                <div key={step.status} className="relative z-10 flex flex-col items-center gap-1">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold transition ${
                      done
                        ? 'border-[#E0531F] bg-[#E0531F] text-white'
                        : 'border-[#DDD3C5] bg-white text-[#9D9084]'
                    } ${active ? 'ring-4 ring-[#FFE3D5]' : ''}`}
                  >
                    {done ? <Check className="h-3 w-3" /> : idx + 1}
                  </div>
                  <span
                    className={`text-[10px] font-semibold ${
                      active ? 'text-[#C2410C]' : done ? 'text-[#4E433A]' : 'text-[#A09488]'
                    }`}
                  >
                    {step.label}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="mb-3 flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{order.cancelReason || 'Order cancelled by user.'}</span>
          </div>
        )}

        {latestNote && <p className="mb-2.5 text-xs text-[#5E5247]">{latestNote}</p>}

        <div className="flex items-start gap-1.5 text-[11px] text-[#7A6E63]">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9E9082]" />
          <span className="truncate">{order.deliveryAddress}</span>
        </div>

        {(order.canCancel || (!isCancelled && order.status !== 'DELIVERED')) && (
          <div className="mt-3 flex flex-wrap gap-2 border-t border-[#F0E9DE] pt-2.5">
            {!isCancelled && order.status !== 'DELIVERED' && onAdvance && (
              <button
                type="button"
                onClick={() => onAdvance(order.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E5DACE] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-semibold text-[#3B312B] transition hover:bg-[#F2EAE0]"
              >
                <FastForward className="h-3 w-3 text-[#E0531F]" />
                Simulate Next Stage
              </button>
            )}
            {order.canCancel && onCancel && (
              <button
                type="button"
                onClick={() => onCancel(order.id)}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50"
              >
                <XCircle className="h-3 w-3" />
                Cancel Order
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
