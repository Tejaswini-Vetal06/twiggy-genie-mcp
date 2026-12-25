import { Check, Clock, FastForward, MapPin, Navigation, X, XCircle } from 'lucide-react';
import { useI18n } from '../context/ChatContext';
import { translateOrderStatus } from '../i18n';
import type { OrderStatus, OrderView } from '../types';
import { formatInr } from '../utils/format';
import { RiderMap } from './RiderMap';

const STEP_STATUSES: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export function OrderTrackerCard({
  order,
  onAdvance,
  onCancel,
  onOpenFullTracker,
  expanded = false,
}: {
  order: OrderView;
  onAdvance?: (orderId: string) => void;
  onCancel?: (orderId: string) => void;
  onOpenFullTracker?: (orderId: string) => void;
  expanded?: boolean;
}) {
  const { uiLanguage, t } = useI18n();
  const isCancelled = order.status === 'CANCELLED';
  const currentIdx = STEP_STATUSES.indexOf(order.status);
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
            {translateOrderStatus(uiLanguage, order.status)}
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
              {order.paymentStatus === 'UNVERIFIED_DEMO' ? ` · ${t('payment.unverifiedDemo')}` : ''}
            </span>
          )}
          <Clock className="h-3.5 w-3.5 text-[#E0531F]" />
          {isCancelled
            ? t('status.CANCELLED')
            : order.status === 'DELIVERED'
              ? t('status.DELIVERED')
              : `~${order.remainingMinutes} ${t('common.min')}`}
          <span className="text-[#C7BBA9]">·</span>
          <span>{formatInr(order.total)}</span>
        </div>
      </div>

      <div className="space-y-3 px-3.5 py-3">
        <RiderMap
          status={order.status}
          restaurantName={order.restaurantNames[0] ?? 'Kitchen'}
          remainingMinutes={order.remainingMinutes}
          compact={!expanded}
        />

        {!isCancelled ? (
          <div className="relative flex items-center justify-between">
            <div className="absolute left-3 right-3 top-3 h-0.5 bg-[#EAE1D5]" />
            <div
              className="absolute left-3 top-3 h-0.5 bg-[#E0531F] transition-all duration-500"
              style={{ width: `${Math.max(0, (currentIdx / (STEP_STATUSES.length - 1)) * 92)}%` }}
            />
            {STEP_STATUSES.map((st, idx) => {
              const done = idx <= currentIdx;
              const active = idx === currentIdx;
              return (
                <div key={st} className="relative z-10 flex flex-col items-center gap-1">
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
                    className={`max-w-[66px] truncate text-center text-[10px] font-semibold ${
                      active ? 'text-[#C2410C]' : done ? 'text-[#4E433A]' : 'text-[#A09488]'
                    }`}
                  >
                    {translateOrderStatus(uiLanguage, st)}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{order.cancelReason || t('status.CANCELLED')}</span>
          </div>
        )}

        {latestNote && <p className="text-xs text-[#5E5247]">{latestNote}</p>}

        {expanded && (
          <div className="space-y-1.5 rounded-xl border border-[#F0E9DE] bg-[#FCF9F4] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#8C7F73]">
              {t('tracking.statusTimeline')}
            </div>
            {order.timeline.map((entry, idx) => (
              <div key={`${entry.status}-${idx}`} className="flex items-start justify-between gap-2 text-[11px]">
                <span className="text-[#3B312B]">
                  <strong className="font-mono text-[10px] text-[#C2410C]">
                    {translateOrderStatus(uiLanguage, entry.status)}
                  </strong>{' '}
                  · {entry.note}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-[#8C7F73]">
                  {new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-start gap-1.5 text-[11px] text-[#7A6E63]">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9E9082]" />
          <span className="truncate">{order.deliveryAddress}</span>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[#F0E9DE] pt-2.5">
          {!expanded && onOpenFullTracker && (
            <button
              type="button"
              onClick={() => onOpenFullTracker(order.id)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#E0531F] px-2.5 py-1 text-[11px] font-bold text-white transition hover:bg-[#C64516]"
            >
              <Navigation className="h-3 w-3" />
              {t('assistant.trackOrder')}
            </button>
          )}
          {!isCancelled && order.status !== 'DELIVERED' && onAdvance && (
            <button
              type="button"
              onClick={() => onAdvance(order.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E5DACE] bg-[#FAF6F0] px-2.5 py-1 text-[11px] font-semibold text-[#3B312B] transition hover:bg-[#F2EAE0]"
            >
              <FastForward className="h-3 w-3 text-[#E0531F]" />
              {t('tracking.simulateNext')}
            </button>
          )}
          {order.canCancel && onCancel && (
            <button
              type="button"
              onClick={() => onCancel(order.id)}
              className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-red-600 transition hover:bg-red-50"
            >
              <XCircle className="h-3 w-3" />
              {t('tracking.cancelOrder')}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function TrackOrderModal({
  order,
  onClose,
  onAdvance,
  onCancel,
}: {
  order: OrderView;
  onClose: () => void;
  onAdvance: (orderId: string) => void;
  onCancel: (orderId: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E6DDD0] bg-[#FAF7F2] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#EAE1D5] bg-white px-5 py-3.5">
          <div>
            <h2 className="text-sm font-extrabold text-[#1F1915]">
              {t('assistant.trackOrder')} · {order.id}
            </h2>
            <p className="text-[11px] text-[#7A6E63]">{t('tracking.liveSimulatorSub')}</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#8C7F73] hover:bg-[#EFE8DD]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[82vh] overflow-y-auto p-4 pt-1">
          <OrderTrackerCard order={order} expanded onAdvance={onAdvance} onCancel={onCancel} />
        </div>
      </div>
    </div>
  );
}
