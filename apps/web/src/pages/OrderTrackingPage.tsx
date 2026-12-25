import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Clock,
  Copy,
  FastForward,
  Gift,
  Lock,
  MapPin,
  Phone,
  Radio,
  Share2,
  Sparkles,
  Star,
  Tag,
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
import type { OrderStatus, OrderUnlockedReward, OrderView } from '../types';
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
  const [orderReward, setOrderReward] = useState<OrderUnlockedReward | null>(null);
  const [copiedReward, setCopiedReward] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    api
      .orderReward(id)
      .then(setOrderReward)
      .catch(() => {});
  }, [id]);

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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7D2B9] bg-white px-4 py-3.5 shadow-xs sm:px-5">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => navigate('/orders')}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] px-3 text-xs font-extrabold text-[#2C1A10] transition hover:border-[#D96B1B] hover:text-[#D96B1B]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{t('nav.orders')}</span>
          </button>

          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-base font-extrabold text-[#2C1A10] sm:text-lg">
                Order #{order.id}
              </h1>
              {/* Live SSE Connected Emerald Badge */}
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-extrabold ${
                  sseState === 'connected'
                    ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#15803D]'
                    : sseState === 'polling'
                      ? 'border-[#FDE68A] bg-[#FEF3C7] text-[#B45309]'
                      : 'border-[#E7D2B9] bg-[#F5E8D6] text-[#6F5442]'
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
            <p className="mt-0.5 text-[11.5px] font-medium text-[#8F7360]">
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
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#E8C298] bg-[#FCE7CF] px-3 py-1.5 text-xs font-extrabold text-[#B85612] transition hover:bg-[#D96B1B] hover:text-white disabled:opacity-60"
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>{syncingMcp ? 'Syncing MCP...' : 'Track via MCP'}</span>
          </button>

          {/* Estimated Delivery Time Chip */}
          <div className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#332015] px-3.5 py-1.5 text-xs font-extrabold text-white">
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
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E7D2B9] pb-4">
              <div>
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#D96B1B]">
                  {isCancelled
                    ? 'Order Cancelled'
                    : isDelivered
                      ? 'Order Completed'
                      : translateOrderStatus(uiLanguage, order.status)}
                </div>
                <h2 className="mt-0.5 text-2xl font-extrabold tracking-tight text-[#2C1A10]">
                  {isCancelled
                    ? 'Order was cancelled'
                    : isDelivered
                      ? 'Delivered! Enjoy your meal'
                      : `Arriving in ${order.remainingMinutes} mins`}
                </h2>
                <p className="mt-1 text-xs font-semibold text-[#6F5442]">
                  From <strong className="text-[#2C1A10]">{order.restaurantNames.join(', ')}</strong>
                </p>
              </div>

              {!isCancelled && !isDelivered && (
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<FastForward className="h-3.5 w-3.5 text-[#D96B1B]" />}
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

            {/* 5-Step Horizontal Progress Stepper (Emerald done, #D96B1B active, Slate pending) */}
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
                                idx <= currentIdx ? 'bg-[#16A34A]' : 'bg-[#DFC4A6]'
                              }`}
                            />
                          )}
                          {idx < TRACKING_STATUS_ORDER.length - 1 && (
                            <span
                              className={`absolute left-1/2 right-0 top-1/2 h-[3px] -translate-y-1/2 ${
                                idx < currentIdx ? 'bg-[#16A34A]' : 'bg-[#DFC4A6]'
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 text-[11px] font-extrabold transition ${
                              completed
                                ? 'border-[#16A34A] bg-[#16A34A] text-white'
                                : active
                                  ? 'border-[#D96B1B] bg-[#D96B1B] text-white ring-4 ring-[#FCE7CF]'
                                  : 'border-[#DFC4A6] bg-white text-[#8F7360]'
                            }`}
                          >
                            {completed ? <Check className="h-3.5 w-3.5" /> : idx + 1}
                          </span>
                        </div>
                        <span
                          className={`mt-1.5 text-[10px] font-extrabold leading-tight ${
                            active ? 'text-[#D96B1B]' : completed ? 'text-[#15803D]' : 'text-[#8F7360]'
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
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E7D2B9] bg-[#FBF3E8] p-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#332015] text-xs font-extrabold text-white ring-2 ring-[#E8C298]">
                    {rider.initials}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-extrabold text-[#2C1A10]">{rider.name}</span>
                      <span className="inline-flex items-center gap-0.5 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-extrabold text-[#15803D]">
                        <Star className="h-3 w-3 fill-[#16A34A] text-[#16A34A]" />
                        {rider.rating}
                      </span>
                    </div>
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-[#6F5442]">
                      <span className="font-mono font-bold text-[#2C1A10]">{rider.vehicle}</span>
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
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DFC4A6] bg-white px-3.5 text-xs font-extrabold text-[#2C1A10] transition hover:border-[#D96B1B] hover:text-[#D96B1B]"
                >
                  <Phone className="h-3.5 w-3.5 text-[#D96B1B]" />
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
            <div className="space-y-3 border-t border-[#E7D2B9] pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#6F5442]">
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
                    className="flex items-start justify-between gap-2 border-b border-[#F5E8D6] pb-2 last:border-0"
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-[#2C1A10]">
                        {item.quantity}× {item.name}
                      </div>
                      <div className="text-[11px] text-[#8F7360]">{item.restaurantName}</div>
                    </div>
                    <span className="shrink-0 font-mono font-bold text-[#2C1A10]">
                      {formatInr(item.lineTotal)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 rounded-xl bg-[#FBF3E8] p-3 text-xs">
                <div className="flex justify-between text-[#6F5442]">
                  <span>{t('cart.itemSubtotal')}</span>
                  <span className="font-mono">{formatInr(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-[#6F5442]">
                  <span>Packaging &amp; Delivery + GST</span>
                  <span className="font-mono">{formatInr(order.deliveryFee + order.gst)}</span>
                </div>
                <div className="flex justify-between border-t border-[#E7D2B9] pt-2 text-sm font-extrabold text-[#2C1A10]">
                  <span>{t('cart.totalAmount')}</span>
                  <span className="font-mono">{formatInr(order.total)}</span>
                </div>
              </div>

              <div className="flex items-start gap-2 rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] p-2.5 text-xs text-[#6F5442]">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D96B1B]" />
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
                      className="flex min-h-[44px] w-full cursor-not-allowed items-center justify-center gap-2 rounded-xl border border-[#E7D2B9] bg-[#F5E8D6] px-4 text-xs font-bold text-[#8F7360]"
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
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#6F5442]">
              {t('tracking.statusTimeline')}
            </h3>
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {order.timeline.map((ev, idx) => (
                <div
                  key={`${ev.status}-${idx}`}
                  className="flex items-start justify-between gap-3 rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] p-2.5 text-xs"
                >
                  <div>
                    <div className="font-extrabold text-[#D96B1B]">
                      {translateOrderStatus(uiLanguage, ev.status)}
                    </div>
                    <div className="mt-0.5 text-[#2C1A10]">{ev.note}</div>
                  </div>
                  <span className="shrink-0 font-mono text-[10.5px] text-[#8F7360]">
                    {new Date(ev.at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* POST-ORDER EXCITING OFFER + REFER & EARN ₹100 CELEBRATION CARD */}
      {!isCancelled && orderReward && (
        <Card className="border-[#E8C298] bg-gradient-to-r from-[#FFFBF5] via-[#FCE7CF]/55 to-[#FEF0D6]/75">
          <div className="grid gap-4 md:grid-cols-2">
            {/* Unlocked Post-Order Offer */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-2xl border border-[#E8C298] bg-[#FFFBF5] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D96B1B]">
                  <Gift className="h-4 w-4" />
                  Post-Order Reward Unlocked!
                </span>
                <Badge tone="success">Active</Badge>
              </div>
              {orderReward.coupon ? (
                <>
                  <div>
                    <div className="text-base font-extrabold text-[#2C1A10]">{orderReward.coupon.title}</div>
                    <p className="mt-0.5 text-xs text-[#6F5442]">{orderReward.coupon.description}</p>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#DFC4A6] bg-[#FBF3E8] px-3 py-2">
                    <span className="inline-flex items-center gap-1.5 font-mono text-sm font-extrabold text-[#D96B1B]">
                      <Tag className="h-3.5 w-3.5" />
                      {orderReward.coupon.code}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        void navigator.clipboard.writeText(orderReward.coupon!.code);
                        setCopiedReward('coupon');
                        showToast(`Coupon ${orderReward.coupon!.code} copied!`, 'success');
                        setTimeout(() => setCopiedReward(null), 1800);
                      }}
                      className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#D96B1B] px-3 text-[11px] font-extrabold text-white transition hover:bg-[#B85612]"
                    >
                      {copiedReward === 'coupon' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {copiedReward === 'coupon' ? 'Copied!' : 'Copy Coupon'}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-[#6F5442]">
                  Check Group &amp; Rewards to view all your active post-order coupons!
                </p>
              )}
            </div>

            {/* Refer & Earn ₹100 Box */}
            <div className="flex flex-col justify-between space-y-2.5 rounded-2xl border border-[#E8C298] bg-[#FFFBF5] p-4">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2C1A10]">
                  <Sparkles className="h-4 w-4 text-[#D96B1B]" />
                  Refer a Friend &amp; Earn {formatInr(orderReward.rewardPerReferralInr)}
                </span>
                <button
                  type="button"
                  onClick={() => navigate('/rewards')}
                  className="text-[11px] font-bold text-[#D96B1B] hover:underline"
                >
                  All Offers →
                </button>
              </div>
              <p className="text-xs text-[#6F5442]">
                Share your invite link — when a friend signs up with{' '}
                <span className="font-mono font-extrabold text-[#2C1A10]">{orderReward.referralCode}</span>, BOTH of you earn a flat{' '}
                <strong className="text-[#17663E]">₹100 OFF coupon</strong>!
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const url =
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/signup?ref=${encodeURIComponent(orderReward.referralCode)}`
                        : orderReward.referralUrl;
                    void navigator.clipboard.writeText(url);
                    setCopiedReward('ref');
                    showToast('Referral invite link copied!', 'success');
                    setTimeout(() => setCopiedReward(null), 1800);
                  }}
                  className="inline-flex min-h-[36px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#2C1A10] px-3 text-xs font-extrabold text-[#FFFBF5] transition hover:bg-[#4A3222]"
                >
                  {copiedReward === 'ref' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedReward === 'ref' ? 'Link Copied!' : 'Copy Invite Link'}
                </button>
                <a
                  href={`https://wa.me/?text=${encodeURIComponent(
                    `Just ordered from Twiggy Genie AI! Join with my referral code ${orderReward.referralCode} so we BOTH get ₹100 OFF: ${
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/signup?ref=${encodeURIComponent(orderReward.referralCode)}`
                        : orderReward.referralUrl
                    }`,
                  )}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl border border-[#B6E2CA] bg-[#E4F5EC] px-3.5 text-xs font-extrabold text-[#17663E] transition hover:bg-[#D2EEDF]"
                >
                  <Share2 className="h-3.5 w-3.5" />
                  WhatsApp
                </a>
              </div>
            </div>
          </div>
        </Card>
      )}
    </div>
  );
}
