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
import { useChat } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { formatInr } from '../utils/format';
import type { OrderStatus, OrderView } from '../types';

const TRACKING_STAGES: Array<{ status: OrderStatus; title: string; subtitle: string }> = [
  { status: 'PLACED', title: 'Order Confirmed', subtitle: 'Confirmed by Twiggy Genie & verified' },
  { status: 'ACCEPTED', title: 'Kitchen Accepted', subtitle: 'Restaurant acknowledged your ticket' },
  { status: 'PREPARING', title: 'Restaurant Preparing', subtitle: 'Chefs are cooking your dishes fresh' },
  { status: 'OUT_FOR_DELIVERY', title: 'Out for Delivery', subtitle: 'Delivery partner is en route' },
  { status: 'DELIVERED', title: 'Delivered', subtitle: 'Enjoy your meal!' },
];

export function OrderTrackingPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { orders, advanceOrder, cancelOrder, setDrawerOpen, sendMessage } = useChat();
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
        if (active) setError(err instanceof Error ? err.message : 'Order not found');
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
  }, [id]);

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
          title="Order not found"
          description={error || 'Check your Orders history to track an active delivery.'}
          action={
            <Button variant="primary" onClick={() => navigate('/orders')}>
              View My Orders
            </Button>
          }
        />
      </div>
    );
  }

  const isCancelled = order.status === 'CANCELLED';
  const currentIdx = TRACKING_STAGES.findIndex((s) => s.status === order.status);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => navigate('/orders')}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF6B2C] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to My Orders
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
                showToast(`Order moved to ${refreshed.order.status.replace(/_/g, ' ')}`, 'info');
              }}
            >
              Simulate Next Stage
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
              Cancel Order
            </Button>
          )}
        </div>
      </div>

      {/* Header Card */}
      <Card className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#F3E8E0] pb-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-xl font-extrabold text-[#242424]">{order.id}</h1>
              <Badge tone={isCancelled ? 'error' : order.status === 'DELIVERED' ? 'success' : 'accent'}>
                {order.status.replace(/_/g, ' ')}
              </Badge>
            </div>
            <p className="mt-1 text-xs font-semibold text-[#777777]">
              From <strong className="text-[#242424]">{order.restaurantNames.join(', ')}</strong> · Placed{' '}
              {new Date(order.createdAt).toLocaleString()}
            </p>
          </div>

          <div className="rounded-2xl bg-[#FFF1E8] px-4 py-2 text-right">
            <div className="text-[10.5px] font-bold uppercase text-[#FF6B2C]">Estimated Delivery</div>
            <div className="flex items-center justify-end gap-1 text-base font-extrabold text-[#242424]">
              <Clock className="h-4 w-4 text-[#FF6B2C]" />
              {isCancelled
                ? 'Cancelled'
                : order.status === 'DELIVERED'
                  ? 'Delivered!'
                  : `~${order.remainingMinutes} mins`}
            </div>
          </div>
        </div>

        {/* Simulated Rider Map */}
        <RiderMap
          status={order.status}
          restaurantName={order.restaurantNames[0] ?? 'Kitchen'}
          remainingMinutes={order.remainingMinutes}
        />

        {/* Delivery Partner Info Strip */}
        {!isCancelled && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] px-4 py-3 text-xs">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1E8] text-[#FF6B2C]">
                <UserCheck className="h-4 w-4" />
              </span>
              <div>
                <div className="font-extrabold text-[#242424]">
                  {order.status === 'PLACED'
                    ? 'Assigning nearby delivery partner...'
                    : 'Delivery Partner: Twiggy Genie Fleet (Simulated)'}
                </div>
                <div className="text-[11px] text-[#777777]">
                  Live status events stream automatically from the order simulator
                </div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1 rounded-xl border border-[#F0E3DA] bg-white px-3 py-1.5 font-bold text-[#777777]">
              <Phone className="h-3.5 w-3.5 text-[#FF6B2C]" />
              Simulated Dispatch
            </span>
          </div>
        )}

        {/* 5-Stage Progress */}
        {!isCancelled ? (
          <div className="grid gap-3 sm:grid-cols-5">
            {TRACKING_STAGES.map((stage, idx) => {
              const done = idx <= currentIdx;
              const active = idx === currentIdx;
              return (
                <div
                  key={stage.status}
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
                    {active && <Badge tone="primary">Live</Badge>}
                  </div>
                  <div className="mt-2 text-xs font-extrabold text-[#242424]">{stage.title}</div>
                  <div className="mt-0.5 text-[10.5px] text-[#777777]">{stage.subtitle}</div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="flex items-center gap-2 rounded-2xl border border-[#F7C9CB] bg-[#FDEEEE] px-4 py-3 text-xs font-bold text-[#E5484D]">
            <XCircle className="h-4 w-4 shrink-0" />
            <span>{order.cancelReason || 'Order was cancelled.'}</span>
          </div>
        )}

        {order.status === 'DELIVERED' && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#C5ECD9] bg-[#EAF8F1] px-4 py-3 text-xs">
            <span className="font-bold text-[#22A06B]">
              Thank you for ordering with Twiggy Genie! Need anything else, or would you like to add more items?
            </span>
            <Button
              variant="primary"
              size="sm"
              leftIcon={<Sparkles className="h-3.5 w-3.5" />}
              onClick={() => {
                setDrawerOpen(true);
                void sendMessage('Add more items');
              }}
            >
              Order More Items
            </Button>
          </div>
        )}
      </Card>

      {/* Bottom Split: Items + Timeline */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-3">
          <h2 className="text-sm font-extrabold text-[#242424]">Order Details</h2>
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
              <span>Subtotal</span>
              <span className="font-mono">{formatInr(order.subtotal)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>Delivery Fee</span>
              <span className="font-mono">{formatInr(order.deliveryFee)}</span>
            </div>
            <div className="flex justify-between text-[#777777]">
              <span>GST (5%)</span>
              <span className="font-mono">{formatInr(order.gst)}</span>
            </div>
            <div className="flex justify-between border-t border-[#F3E8E0] pt-2 text-sm font-extrabold text-[#242424]">
              <span>
                Total ({order.paymentMethod ?? 'COD'}
                {order.paymentStatus === 'UNVERIFIED_DEMO'
                  ? ' · Unverified (demo)'
                  : order.paymentStatus === 'DEMO_PAID'
                    ? ' · Demo'
                    : ''}
                )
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
          <h2 className="text-sm font-extrabold text-[#242424]">Status Timeline</h2>
          <div className="space-y-2.5">
            {order.timeline.map((ev, idx) => (
              <div
                key={`${ev.status}-${idx}`}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] p-3 text-xs"
              >
                <div>
                  <div className="font-extrabold text-[#FF6B2C]">{ev.status.replace(/_/g, ' ')}</div>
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
