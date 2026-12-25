import { Check, Clock, FastForward, Gift, Lock, MapPin, Navigation, X, XCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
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
  const isDelivered = order.status === 'DELIVERED';
  const currentIdx = STEP_STATUSES.indexOf(order.status);
  const latestNote = order.timeline[order.timeline.length - 1]?.note;

  return (
    <div className="mt-3 overflow-hidden rounded-2xl border border-[#E7D2B9] bg-[#FFFBF5] shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E7D2B9] bg-[#332015] px-3.5 py-2.5 text-[#FFFBF5]">
        <div className="flex items-center gap-2">
          <span
            className={`h-2 w-2 rounded-full ${
              isCancelled
                ? 'bg-[#DC2626]'
                : isDelivered
                  ? 'bg-[#16A34A]'
                  : 'animate-pulse-dot bg-[#EA580C]'
            }`}
          />
          <span className="font-mono text-xs font-extrabold text-white">Order #{order.id}</span>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tracking-wide ${
              isCancelled
                ? 'bg-[#FEE2E2] text-[#B91C1C]'
                : isDelivered
                  ? 'bg-[#DCFCE7] text-[#15803D]'
                  : 'bg-[#FFEDD5] text-[#C2410C]'
            }`}
          >
            {translateOrderStatus(uiLanguage, order.status)}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[#E2E8F0]">
          {order.paymentMethod && (
            <span
              className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${
                order.paymentStatus === 'UNVERIFIED_DEMO'
                  ? 'bg-[#FEF3C7] text-[#B45309]'
                  : 'bg-white/15 text-white'
              }`}
            >
              {order.paymentMethod}
              {order.paymentStatus === 'UNVERIFIED_DEMO' ? ` · ${t('payment.unverifiedDemo')}` : ''}
            </span>
          )}
          <Clock className="h-3.5 w-3.5 text-[#FB923C]" />
          {isCancelled
            ? t('status.CANCELLED')
            : isDelivered
              ? t('status.DELIVERED')
              : `~${order.remainingMinutes} ${t('common.min')}`}
          <span className="text-white/40">·</span>
          <span className="font-mono font-bold text-white">{formatInr(order.total)}</span>
        </div>
      </div>

      <div className="space-y-3 px-3.5 py-3">
        <RiderMap
          status={order.status}
          restaurantName={order.restaurantNames[0] ?? 'Kitchen'}
          remainingMinutes={order.remainingMinutes}
          city={order.deliveryAddress}
          compact={!expanded}
        />

        {!isCancelled ? (
          <div className="relative flex items-center justify-between">
            <div className="absolute left-3 right-3 top-3 h-0.5 bg-[#CBD5E1]" />
            <div
              className="absolute left-3 top-3 h-0.5 bg-[#16A34A] transition-all duration-500"
              style={{ width: `${Math.max(0, (currentIdx / (STEP_STATUSES.length - 1)) * 92)}%` }}
            />
            {STEP_STATUSES.map((st, idx) => {
              const completed = idx < currentIdx || (isDelivered && idx === currentIdx);
              const active = idx === currentIdx && !isDelivered;
              return (
                <div key={st} className="relative z-10 flex flex-col items-center gap-1">
                  <div
                    className={`flex h-6 w-6 items-center justify-center rounded-full border-2 text-[10px] font-bold transition ${
                      completed
                        ? 'border-[#16A34A] bg-[#16A34A] text-white'
                        : active
                          ? 'border-[#EA580C] bg-[#EA580C] text-white ring-4 ring-[#FFEDD5]'
                          : 'border-[#CBD5E1] bg-white text-[#64748B]'
                    }`}
                  >
                    {completed ? <Check className="h-3 w-3" /> : idx + 1}
                  </div>
                  <span
                    className={`max-w-[66px] truncate text-center text-[10px] font-bold ${
                      active ? 'text-[#EA580C]' : completed ? 'text-[#15803D]' : 'text-[#64748B]'
                    }`}
                  >
                    {translateOrderStatus(uiLanguage, st)}
                  </span>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-lg border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{order.cancelReason || t('status.CANCELLED')}</span>
          </div>
        )}

        {latestNote && <p className="text-xs text-[#334155]">{latestNote}</p>}

        {expanded && (
          <div className="space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
            <div className="text-[10px] font-bold uppercase tracking-wide text-[#64748B]">
              {t('tracking.statusTimeline')}
            </div>
            {order.timeline.map((entry, idx) => (
              <div key={`${entry.status}-${idx}`} className="flex items-start justify-between gap-2 text-[11px]">
                <span className="text-[#0F172A]">
                  <strong className="font-mono text-[10px] text-[#EA580C]">
                    {translateOrderStatus(uiLanguage, entry.status)}
                  </strong>{' '}
                  · {entry.note}
                </span>
                <span className="shrink-0 font-mono text-[10px] text-[#64748B]">
                  {new Date(entry.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        )}

        <div className="flex items-start gap-1.5 text-[11px] text-[#475569]">
          <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
          <span className="truncate">{order.deliveryAddress}</span>
        </div>

        <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-2.5">
          {!expanded && onOpenFullTracker && (
            <button
              type="button"
              onClick={() => onOpenFullTracker(order.id)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#D96B1B] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#B85612]"
            >
              <Navigation className="h-3.5 w-3.5" />
              Open Live Map Tracker
            </button>
          )}
          {!isCancelled && (
            <Link
              to="/rewards"
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#E8C298] bg-[#FCE7CF] px-3 py-1.5 text-[11px] font-extrabold text-[#9A420A] transition hover:bg-[#F7D7B5]"
            >
              <Gift className="h-3.5 w-3.5 text-[#D96B1B]" />
              Claim Post-Order Offer &amp; Refer ₹100
            </Link>
          )}
          {!isCancelled && !isDelivered && onAdvance && (
            <button
              type="button"
              onClick={() => onAdvance(order.id)}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-3 py-1.5 text-[11px] font-bold text-[#0F172A] transition hover:border-[#EA580C]"
            >
              <FastForward className="h-3.5 w-3.5 text-[#EA580C]" />
              {t('tracking.simulateNext')}
            </button>
          )}
          {!isCancelled && onCancel && (
            order.canCancel ? (
              <button
                type="button"
                onClick={() => onCancel(order.id)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-[#FECACA] bg-[#FEE2E2] px-3 py-1.5 text-[11px] font-bold text-[#B91C1C] transition hover:bg-[#FECACA]"
              >
                <XCircle className="h-3.5 w-3.5" />
                {t('tracking.cancelOrder')}
              </button>
            ) : (
              <span className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-3 py-1.5 text-[11px] font-semibold text-[#64748B]">
                <Lock className="h-3 w-3" />
                Cancel locked
              </span>
            )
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] bg-white px-5 py-3.5">
          <div>
            <h2 className="text-sm font-extrabold text-[#0F172A]">
              {t('assistant.trackOrder')} · #{order.id}
            </h2>
            <p className="text-[11px] text-[#64748B]">{t('tracking.liveSimulatorSub')}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-xl text-[#475569] hover:bg-[#F1F5F9]"
          >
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
