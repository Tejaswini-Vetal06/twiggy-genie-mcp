import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  FastForward,
  Lock,
  MapPin,
  Phone,
  Radio,
  Sparkles,
  Star,
  Terminal,
  XCircle,
} from 'lucide-react';
import { useNavigate, useParams } from 'react-router-dom';
import { api, getStoredToken } from '../api';
import { RiderMap } from '../components/RiderMap';
import { Badge, Button, Card, EmptyState, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useChat, useI18n } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { translateOrderStatus } from '../i18n';
import type { OrderStatus, OrderView } from '../types';
import { formatInr } from '../utils/format';

const TRACKING_STATUS_ORDER: OrderStatus[] = [
  'PLACED',
  'ACCEPTED',
  'PREPARING',
  'OUT_FOR_DELIVERY',
  'DELIVERED',
];

function getRiderDetails(orderId: string, city?: string) {
  const names = ['Rohan Kulkarni', 'Vikram Reddy', 'Karthik Nair', 'Arjun Verma', 'Deepak Rao'];
  let hash = 0;
  for (let i = 0; i < orderId.length; i++) hash = (hash * 31 + orderId.charCodeAt(i)) % 10000;
  const name = names[hash % names.length];
  const initials = name
    .split(' ')
    .map((p) => p[0])
    .join('');
  const c = (city ?? '').toLowerCase();
  const stateCode = c.includes('hyderabad')
    ? 'TS-09'
    : c.includes('mumbai')
      ? 'MH-02'
      : c.includes('pune')
        ? 'MH-12'
        : c.includes('delhi')
          ? 'DL-01'
          : c.includes('chennai')
            ? 'TN-09'
            : 'KA-01';
  const plateNum = String(1000 + (hash % 8999));
  return {
    name,
    initials,
    rating: (4.8 + (hash % 2) * 0.1).toFixed(1),
    vehicle: `${stateCode}-EV-${plateNum}`,
    phone: `+91 98${String(10000000 + (hash % 89999999)).slice(0, 8)}`,
  };
}

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { orders, advanceOrder, cancelOrder, sendMessage } = useChat();
  const { uiLanguage, t } = useI18n();
  const { showToast } = useToast();

  const existingFromContext = orders.find((o) => o.id === id) ?? null;
  const [order, setOrder] = useState<OrderView | null>(existingFromContext);
  const [loading, setLoading] = useState(!existingFromContext);
  const [error, setError] = useState('');
  const [sseState, setSseState] = useState<'connecting' | 'connected' | 'polling' | 'closed'>('connecting');
  const [syncingMcp, setSyncingMcp] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!id) return;
    let active = true;
    let pollTimer: number | null = null;

    const fetchLatest = async () => {
      try {
        const res = await api.order(id);
        if (active) setOrder(res.order);
        if (res.order.status === 'DELIVERED' || res.order.status === 'CANCELLED') {
          if (active) setSseState('closed');
          if (pollTimer) {
            window.clearInterval(pollTimer);
            pollTimer = null;
          }
        }
      } catch (err) {
        if (active && !order) setError(err instanceof Error ? err.message : t('tracking.notFound'));
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchLatest();

    const token = getStoredToken();
    if (!token) return () => {
      active = false;
    };

    const es = new EventSource(`/api/orders/${encodeURIComponent(id)}/events?token=${encodeURIComponent(token)}`);
    es.onopen = () => {
      if (active) setSseState('connected');
    };
    es.onmessage = (ev) => {
      try {
        const next = JSON.parse(ev.data) as OrderView;
        if (active) {
          setOrder(next);
          setSseState(next.status === 'DELIVERED' || next.status === 'CANCELLED' ? 'closed' : 'connected');
        }
        if (next.status === 'DELIVERED' || next.status === 'CANCELLED') {
          es.close();
        }
      } catch {
        // Ignore malformed SSE frames
      }
    };
    es.onerror = () => {
      if (!active) return;
      es.close();
      setSseState('polling');
      if (!pollTimer) {
        pollTimer = window.setInterval(() => {
          void fetchLatest();
        }, 5000);
      }
    };

    return () => {
      active = false;
      es.close();
      if (pollTimer) window.clearInterval(pollTimer);
    };
  }, [id, t]);

  const rider = useMemo(() => getRiderDetails(order?.id ?? 'ORD_0000', user?.city), [order?.id, user?.city]);

  const handleTrackViaMcp = async () => {
    if (!order || syncingMcp) return;
    setSyncingMcp(true);
    try {
      const refreshed = await api.order(order.id);
      setOrder(refreshed.order);
      showToast(
        `MCP track_order(${order.id}) → ${translateOrderStatus(uiLanguage, refreshed.order.status)} (~${refreshed.order.remainingMinutes} min)`,
        'success',
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'MCP track_order sync failed', 'error');
    } finally {
      setSyncingMcp(false);
    }
  };

  const handleCancelOrder = async () => {
    if (!order || !order.canCancel || cancelling) return;
    setCancelling(true);
    try {
      await cancelOrder(order.id);
      const refreshed = await api.order(order.id);
      setOrder(refreshed.order);
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <Skeleton className="h-24 w-full rounded-2xl" />
        <div className="grid gap-6 lg:grid-cols-12">
          <Skeleton className="h-[460px] w-full rounded-2xl lg:col-span-6" />
          <Skeleton className="h-[460px] w-full rounded-2xl lg:col-span-6" />
        </div>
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
  const isDelivered = order.status === 'DELIVERED';
  const currentIdx = TRACKING_STATUS_ORDER.indexOf(order.status);
  const pickupEvent =
    order.timeline.find((e) => e.status === 'OUT_FOR_DELIVERY') ??
    order.timeline.find((e) => e.status === 'PREPARING') ??
    order.timeline[0];

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-4 py-5 sm:px-6">
      {/* Top Bar: Back + Header Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white px-4 py-3.5 shadow-xs sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 text-xs font-extrabold text-[#0F172A] transition hover:border-[#EA580C] hover:text-[#EA580C]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('nav.orders')}</span>
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-base font-extrabold text-[#0F172A] sm:text-lg">
                Order #{order.id}
              </h1>
              {/* Live SSE Connected Emerald Badge */}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                  sseState === 'connected'
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                    : sseState === 'polling'
                      ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]'
                      : 'border-[#E2E8F0] bg-[#F1F5F9] text-[#475569]'
                }`}
              >
                <Radio
                  className={`h-3 w-3 ${
                    sseState === 'connected' ? 'animate-pulse text-[#16A34A]' : ''
                  }`}
                />
                {sseState === 'connected'
                  ? 'Live SSE Connected'
                  : sseState === 'polling'
                    ? 'Live Polling Active'
                    : isDelivered
                      ? 'Delivered'
                      : isCancelled
                        ? 'Cancelled'
                        : 'Connecting SSE...'}
              </span>
            </div>
            <p className="mt-0.5 text-[11.5px] font-medium text-[#64748B]">
              {order.restaurantNames.join(', ')} · {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Track via MCP Saffron Pill */}
          <button
            type="button"
            disabled={syncingMcp}
            onClick={() => void handleTrackViaMcp()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#FED7AA] bg-[#FFEDD5] px-3 py-1.5 text-xs font-extrabold text-[#C2410C] transition hover:bg-[#EA580C] hover:text-white disabled:opacity-60"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>{syncingMcp ? 'Syncing MCP...' : 'Track via MCP'}</span>
          </button>

          {/* Estimated Delivery Time Chip */}
          <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#111526] px-3.5 py-1.5 text-xs font-extrabold text-white">
            <Clock className="h-3.5 w-3.5 text-[#FB923C]" />
            <span>
              {isCancelled
                ? 'Cancelled'
                : isDelivered
                  ? 'Delivered'
                  : `ETA: ~${order.remainingMinutes} mins`}
            </span>
          </div>
        </div>
      </div>

      {/* 2-Column Live Tracker Layout: Left Tracker Card + Right Map Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* LEFT TRACKER CARD */}
        <div className="space-y-4 lg:col-span-6">
          <Card className="space-y-5">
            {/* ETA Headline & Origin */}
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E2E8F0] pb-4">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#EA580C]">
                  {isCancelled
                    ? 'Order Cancelled'
                    : isDelivered
                      ? 'Order Completed'
                      : translateOrderStatus(uiLanguage, order.status)}
                </div>
                <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#0F172A]">
                  {isCancelled
                    ? 'Order was cancelled'
                    : isDelivered
                      ? 'Delivered! Enjoy your meal'
                      : `Arriving in ${order.remainingMinutes} mins`}
                </h2>
                <p className="mt-1 text-xs font-semibold text-[#475569]">
                  From <strong className="text-[#0F172A]">{order.restaurantNames.join(', ')}</strong>
                </p>
              </div>

              {!isCancelled && !isDelivered && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<FastForward className="h-3.5 w-3.5 text-[#EA580C]" />}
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
            </div>

            {/* 5-Step Horizontal Progress Stepper (Emerald done, #EA580C active, Slate pending) */}
            {!isCancelled ? (
              <div className="overflow-x-auto pb-1">
                <div className="relative grid min-w-[340px] grid-cols-5 gap-1">
                  {TRACKING_STATUS_ORDER.map((st, idx) => {
                    const completed = idx < currentIdx || (isDelivered && idx === currentIdx);
                    const active = idx === currentIdx && !isDelivered;
                    return (
                      <div key={st} className="flex flex-col items-center text-center">
                        <div className="relative flex w-full items-center justify-center">
                          {idx > 0 && (
                            <span
                              className={`absolute left-0 right-1/2 top-1/2 h-[3px] -translate-y-1/2 ${
                                idx <= currentIdx ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
                              }`}
                            />
                          )}
                          {idx < TRACKING_STATUS_ORDER.length - 1 && (
                            <span
                              className={`absolute left-1/2 right-0 top-1/2 h-[3px] -translate-y-1/2 ${
                                idx < currentIdx ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-extrabold transition ${
                              completed
                                ? 'border-[#16A34A] bg-[#16A34A] text-white'
                                : active
                                  ? 'border-[#EA580C] bg-[#EA580C] text-white ring-4 ring-[#FFEDD5]'
                                  : 'border-[#CBD5E1] bg-white text-[#64748B]'
                            }`}
                          >
                            {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                          </span>
                        </div>
                        <span
                          className={`mt-1.5 text-[10px] font-extrabold leading-tight ${
                            active ? 'text-[#EA580C]' : completed ? 'text-[#15803D]' : 'text-[#64748B]'
                          }`}
                        >
                          {translateOrderStatus(uiLanguage, st)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 rounded-xl border border-[#FECACA] bg-[#FEE2E2] px-4 py-3 text-xs font-bold text-[#B91C1C]">
                <XCircle className="h-4 w-4 shrink-0" />
                <span>{order.cancelReason || t('status.CANCELLED')}</span>
              </div>
            )}

            {/* Rider Card */}
            {!isCancelled && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#111526] text-xs font-extrabold text-white ring-2 ring-[#FED7AA]">
                    {rider.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-extrabold text-[#0F172A]">{rider.name}</span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-extrabold text-[#15803D]">
                        <Star className="h-3 w-3 fill-[#16A34A] text-[#16A34A]" />
                        {rider.rating}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-[#475569]">
                      <span className="font-mono font-bold text-[#0F172A]">{rider.vehicle}</span>
                      <span>·</span>
                      <span>
                        {pickupEvent
                          ? `Update ${new Date(pickupEvent.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : 'Assigned'}
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    showToast(`Simulated rider call: ${rider.name} (${rider.phone})`, 'info')
                  }
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3.5 text-xs font-extrabold text-[#0F172A] transition hover:border-[#EA580C] hover:text-[#EA580C]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#EA580C]" />
                  <span>Call Rider</span>
                </button>
              </div>
            )}

            {/* Delivered thank-you + order more CTA */}
            {isDelivered && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#BBF7D0] bg-[#DCFCE7] px-4 py-3 text-xs">
                <span className="font-extrabold text-[#15803D]">{t('tracking.deliveredThanks')}</span>
                <Button
                  variant="primary"
                  size="sm"
                  leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                  onClick={() => {
                    navigate('/assistant');
                    void sendMessage('Add more items');
                  }}
                >
                  {t('tracking.orderMoreItems')}
                </Button>
              </div>
            )}

            {/* Itemized Order Summary */}
            <div className="space-y-3 border-t border-[#E2E8F0] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#475569]">
                  {t('tracking.orderDetails')}
                </h3>
                <Badge tone="neutral">
                  {order.paymentMethod ?? 'COD'}
                  {order.paymentStatus === 'UNVERIFIED_DEMO' ? ` · ${t('payment.unverifiedDemo')}` : ''}
                </Badge>
              </div>

              <div className="space-y-2 text-xs">
                {order.items.map((item) => (
                  <div
                    key={item.dishId}
                    className="flex items-start justify-between gap-2 border-b border-[#F1F5F9] pb-2 last:border-0"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#0F172A]">
                        {item.quantity}× {item.name}
                      </div>
                      <div className="text-[11px] text-[#64748B]">{item.restaurantName}</div>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-[#0F172A]">
                      {formatInr(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 rounded-xl bg-[#F8FAFC] p-3 text-xs">
                <div className="flex justify-between text-[#475569]">
                  <span>{t('cart.itemSubtotal')}</span>
                  <span className="font-mono">{formatInr(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#475569]">
                  <span>Packaging &amp; Delivery + GST</span>
                  <span className="font-mono">{formatInr(order.deliveryFee + order.gst)}</span>
                </div>
                <div className="flex justify-between border-t border-[#E2E8F0] pt-2 text-sm font-extrabold text-[#0F172A]">
                  <span>{t('cart.totalAmount')}</span>
                  <span className="font-mono">{formatInr(order.total)}</span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs text-[#475569]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#EA580C]" />
                <span>{order.deliveryAddress}</span>
              </div>

              {/* Cancel Order Button (calls cancel_order while allowed; locked once OUT_FOR_DELIVERY or DELIVERED) */}
              {!isCancelled && (
                <div className="pt-1">
                  {order.canCancel ? (
                    <Button
                      variant="danger"
                      size="md"
                      loading={cancelling}
                      className="w-full"
                      leftIcon={<XCircle className="h-4 w-4" />}
                      onClick={() => void handleCancelOrder()}
                    >
                      {t('tracking.cancelOrder')}
                    </Button>
                  ) : (
                    <button
                      type="button"
                      disabled
                      className="flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#E2E8F0] bg-[#F1F5F9] px-4 text-xs font-bold text-[#64748B]"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>
                        Cancellation locked ({translateOrderStatus(uiLanguage, order.status)})
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* RIGHT MAP PANEL + TIMELINE */}
        <div className="flex flex-col gap-4 lg:col-span-6">
          <div className="flex-1">
            <RiderMap
              status={order.status}
              restaurantName={order.restaurantNames[0] ?? 'Kitchen'}
              remainingMinutes={order.remainingMinutes}
              city={user?.city}
              deliveryLabel={user?.city ?? 'Your Address'}
              tall
            />
          </div>

          <Card className="space-y-2.5">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#475569]">
              {t('tracking.statusTimeline')}
            </h3>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {order.timeline.map((ev, idx) => (
                <div
                  key={`${ev.status}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-extrabold text-[#EA580C]">
                      {translateOrderStatus(uiLanguage, ev.status)}
                    </div>
                    <div className="mt-0.5 text-[#0F172A]">{ev.note}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-[#64748B]">
                    {new Date(ev.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
