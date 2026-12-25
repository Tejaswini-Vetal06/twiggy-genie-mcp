import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  FastForward,
  MapPin,
  Phone,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, getStoredToken } from '../api';
import { RiderMap } from '../components/RiderMap';
import { Badge, Button, Card, EmptyState, Skeleton } from '../components/ui';
import { useChat, useI18n } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { translateOrderStatus } from '../i18n';
import type { OrderStatus, OrderView } from '../types';
import { formatInr } from '../utils/format';

const TRACKING_STATUS_ORDER: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED'];

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { orders, advanceOrder, cancelOrder, setDrawerOpen, sendMessage } = useChat();
  const { uiLanguage, t } = useI18n();
  const { showToast } = useToast();

  const existingFromContext = orders.find((o) => o.id === id) ?? null;
  const [order, setOrder] = useState<OrderView | null>(existingFromContext);
  const [loading, setLoading] = useState(!existingFromContext);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    let active = true;
    api
      .order(id)
      .then((res) => {
        if (active) setOrder(res.order);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : t('tracking.notFound'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    const token = getStoredToken();
    if (!token) return;
    const es = new EventSource(`/api/orders/${encodeURIComponent(id)}/events?token=${encodeURIComponent(token)}`);
    es.onmessage = (ev) => {
      try {
        const next = JSON.parse(ev.data) as OrderView;
        if (active) setOrder(next);
        if (next.status === 'DELIVERED' || next.status === 'CANCELLED') {
          es.close();
        }
      } catch {
        // Ignore malformed
      }
    };
    return () => {
      active = false;
      es.close();
    };
  }, [id, t]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        <Skeleton className="h-56 w-full rounded-3xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          mood="thinking"
          title={t('tracking.notFound')}
          description={error || t('tracking.notFound')}
          action={
            <Button variant="primary" onClick={() => navigate('/orders')}>
              {t('nav.orders')}
            </Button>
          }
        />
      </div>
    );
  }

  const isCancelled = order.status === 'CANCELLED';
  const currentIdx = TRACKING_STATUS_ORDER.indexOf(order.status);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF6B2C] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('tracking.backToOrders')}
        </button>

        <div className="flex flex-wrap gap-2">
          {!isCancelled && order.status !== 'DELIVERED' && (
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<FastForward className="h-3.5 w-3.5" />}
              onClick={async () => {
                await advanceOrder(order.id);
                const refreshed = await api.order(order.id);
                setOrder(refreshed.order);
                showToast(translateOrderStatus(uiLanguage, refreshed.order.status), 'info');
              }}
            >
              {t('tracking.simulateNext')}
            </Button>
          )}
          {order.canCancel && (
            <Button
              variant="danger"
              size="sm"
              leftIcon={<XCircle className="h-3.5 w-3.5" />}
              onClick={async () => {
                await cancelOrder(order.id);
                const refreshed = await api.order(order.id);
                setOrder(refreshed.order);
              }}
            >
              {t('tracking.cancelOrder')}
            </Button>
          )}
        </div>
      </div>

      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F3E8E0] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl font-extrabold text-[#242424]">{order.id}</h1>
              <Badge tone={isCancelled ? 'error' : order.status === 'DELIVERED' ? 'success' : 'accent'}>
                {translateOrderStatus(uiLanguage, order.status)}
              </Badge>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#777777]">
              <strong className="text-[#242424]">{order.restaurantNames.join(', ')}</strong> ·{' '}
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FFF1E8] px-4 py-2 text-right">
            <div className="text-[10.5px] font-bold uppercase text-[#FF6B2C]">{t('tracking.estimatedDelivery')}</div>
            <div className="flex items-center justify-end gap-1 text-base font-extrabold text-[#242424]">
              <Clock className="h-4 w-4 text-[#FF6B2C]" />
              {isCancelled
                ? t('status.CANCELLED')
                : order.status === 'DELIVERED'
                  ? t('status.DELIVERED')
                  : `~${order.remainingMinutes} ${t('common.mins')}`}
            </div>
          </div>
        </div>

        <RiderMap
          status={order.status}
          restaurantName={order.restaurantNames[0] ?? 'Kitchen'}
          remainingMinutes={order.remainingMinutes}
        />

        {!isCancelled && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] px-4 py-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1E8] text-[#FF6B2C]">
                <UserCheck className="h-4 w-4" />
              </span>
              <div>
                <div className="font-extrabold text-[#242424]">
                  {order.status === 'PLACED' ? t('tracking.assigningPartner') : t('tracking.partnerFleet')}
                </div>
                <div className="text-[11px] text-[#777777]">{t('tracking.liveSimulatorSub')}</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl border border-[#F0E3DA] bg-white px-3 py-1.5 font-bold text-[#777777]">
              <Phone className="h-3.5 w-3.5 text-[#FF6B2C]" />
              {t('tracking.simulatedDispatch')}
            </span>
          </div>
        )}

        {!isCancelled ? (
          <div className="grid gap-3 sm:grid-cols-5">
            {TRACKING_STATUS_ORDER.map((st, idx) => {
              const done = idx <= currentIdx;
              const active = idx === currentIdx;
              return (
                <div
                  key={st}
                  className={`rounded-2xl border p-3 transition ${
                    active
                      ? 'border-[#FF6B2C] bg-[#FFF1E8]'
                      : done
                        ? 'border-[#C5ECD9] bg-[#EAF8F1]/60'
                        : 'border-[#F0E3DA] bg-white opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-extrabold ${
                        done ? 'bg-[#FF6B2C] text-white' : 'bg-[#F5ECE4] text-[#777777]'
                      }`}
                    >
                      {done ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                    </span>
                    {active && <Badge tone="primary">{t('common.live')}</Badge>}
                  </div>
                  <div className="mt-2 text-xs font-extrabold text-[#242424]">
                    {translateOrderStatus(uiLanguage, st)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-2xl border border-[#F7C9CB] bg-[#FDEEEE] px-4 py-3 text-xs font-bold text-[#E5484D]">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{order.cancelReason || t('status.CANCELLED')}</span>
          </div>
        )}

        {order.status === 'DELIVERED' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C5ECD9] bg-[#EAF8F1] px-4 py-3 text-xs">
            <span className="font-bold text-[#22A06B]">{t('tracking.deliveredThanks')}</span>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => {
                setDrawerOpen(true);
                void sendMessage('Add more items');
              }}
            >
              {t('tracking.orderMoreItems')}
            </Button>
          </div>
        )}
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-sm font-extrabold text-[#242424]">{t('tracking.orderDetails')}</h2>
          <div className="space-y-2 text-xs">
            {order.items.map((item) => (
              <div key={item.dishId} className="flex justify-between gap-2 border-b border-[#F5ECE4] pb-2">
                <div>
                  <div className="font-bold text-[#242424]">
                    {item.quantity}× {item.name}
                  </div>
                  <div className="text-[11px] text-[#777777]">{item.restaurantName}</div>
                </div>
                <span className="font-mono font-bold text-[#242424]">{formatInr(item.lineTotal)}</span>
              </div>
            ))}
          </div>

          <div className="space-y-1 pt-1 text-xs">
            <div className="flex justify-between text-[#777777]">
              <span>{t('cart.itemSubtotal')}</span>
              <span className="font-mono">{formatInr(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>{t('cart.deliveryFee', { km: '—' })}</span>
              <span className="font-mono">{formatInr(order.deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>{t('cart.taxesGst')}</span>
              <span className="font-mono">{formatInr(order.gst)}</span>
            </div>
            <div className="flex justify-between border-t border-[#F3E8E0] pt-2 text-sm font-extrabold text-[#242424]">
              <span>
                {t('cart.totalAmount')} ({order.paymentMethod ?? 'COD'}
                {order.paymentStatus === 'UNVERIFIED_DEMO' ? ` · ${t('payment.unverifiedDemo')}` : ''})
              </span>
              <span className="font-mono">{formatInr(order.total)}</span>
            </div>
          </div>

          <div className="flex items-start gap-2 rounded-xl bg-[#FFFDFC] p-2.5 text-xs text-[#777777]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#FF6B2C]" />
            <span>{order.deliveryAddress}</span>
          </div>
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-extrabold text-[#242424]">{t('tracking.statusTimeline')}</h2>
          <div className="space-y-2.5">
            {order.timeline.map((ev, idx) => (
              <div
                key={`${ev.status}-${idx}`}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] p-3 text-xs"
              >
                <div>
                  <div className="font-extrabold text-[#FF6B2C]">{translateOrderStatus(uiLanguage, ev.status)}</div>
                  <div className="mt-0.5 text-[#242424]">{ev.note}</div>
                </div>
                <span className="shrink-0 font-mono text-[10.5px] text-[#777777]">
                  {new Date(ev.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
