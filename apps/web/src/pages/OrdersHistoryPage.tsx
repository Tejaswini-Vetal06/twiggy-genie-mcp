import { useMemo, useState } from 'react';
import { Clock, Navigation, RotateCcw, Search, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useChat } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { formatInr } from '../utils/format';

const ACTIVE_SET = new Set(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']);

export function OrdersHistoryPage() {
  const { orders, cancelOrder } = useChat();
  const { addToCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'all' | 'current' | 'past'>('all');
  const [search, setSearch] = useState('');
  const [reorderingId, setReorderingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return orders.filter((ord) => {
      if (tab === 'current' && !ACTIVE_SET.has(ord.status)) return false;
      if (tab === 'past' && ACTIVE_SET.has(ord.status)) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${ord.id} ${ord.restaurantNames.join(' ')} ${ord.items.map((i) => i.name).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [orders, tab, search]);

  const currentCount = orders.filter((o) => ACTIVE_SET.has(o.status)).length;
  const pastCount = orders.length - currentCount;

  const handleReorder = async (orderId: string) => {
    const ord = orders.find((o) => o.id === orderId);
    if (!ord) return;
    setReorderingId(orderId);
    let addedCount = 0;
    for (const item of ord.items) {
      const res = await addToCart(item.dishId, item.quantity, { silent: true });
      if (res) addedCount += 1;
    }
    setReorderingId(null);
    if (addedCount > 0) {
      showToast(`Added items from ${ord.id} to your cart!`, 'success');
      navigate('/cart');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">My Orders</h1>
          <p className="text-xs text-[#777777]">Track active deliveries, review past bills, or reorder in one tap.</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => navigate('/restaurants')}>
          Order Something New
        </Button>
      </div>

      {/* Tabs + Search */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-2xl border border-[#F0E3DA] bg-white p-1 text-xs font-bold">
          {(
            [
              { id: 'all', label: `All (${orders.length})` },
              { id: 'current', label: `Current (${currentCount})` },
              { id: 'past', label: `Previous (${pastCount})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`rounded-xl px-4 py-2 transition ${
                tab === t.id ? 'bg-[#FF6B2C] text-white' : 'text-[#777777] hover:text-[#242424]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order ID, dish, restaurant..."
            className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-white pl-10 pr-3 text-xs outline-none focus:border-[#FF6B2C]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="No orders match this view"
          description={
            orders.length === 0
              ? 'You have not placed any orders yet. Ask Twiggy Genie to find a delicious meal!'
              : 'Try switching tabs or clearing the search box.'
          }
          action={
            <Button variant="primary" onClick={() => navigate('/assistant')}>
              Ask Twiggy AI
            </Button>
          }
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((ord) => {
            const active = ACTIVE_SET.has(ord.status);
            return (
              <Card key={ord.id} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-extrabold text-[#242424]">{ord.id}</span>
                      <Badge
                        tone={
                          ord.status === 'DELIVERED'
                            ? 'success'
                            : ord.status === 'CANCELLED'
                              ? 'error'
                              : 'accent'
                        }
                      >
                        {ord.status.replace(/_/g, ' ')}
                      </Badge>
                      {ord.paymentMethod && (
                        <Badge tone="neutral">
                          {ord.paymentMethod}
                          {ord.paymentStatus === 'UNVERIFIED_DEMO' ? ' · Unverified (demo)' : ''}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-extrabold text-[#242424]">
                      {ord.restaurantNames.join(', ')}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#777777]">
                      {new Date(ord.createdAt).toLocaleString()} · {ord.deliveryAddress}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-lg font-extrabold text-[#242424]">{formatInr(ord.total)}</div>
                    <div className="flex items-center justify-end gap-1 text-xs font-semibold text-[#777777]">
                      <Clock className="h-3.5 w-3.5 text-[#FF6B2C]" />
                      {active ? `~${ord.remainingMinutes} min remaining` : `${ord.items.length} item(s)`}
                    </div>
                  </div>
                </div>

                {/* Items summary */}
                <div className="rounded-xl border border-[#F5ECE4] bg-[#FFFDFC] px-3.5 py-2.5 text-xs text-[#242424]">
                  {ord.items.map((item) => `${item.quantity}× ${item.name} (${formatInr(item.lineTotal)})`).join('  ·  ')}
                </div>

                {/* Actions */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F3E8E0] pt-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant={active ? 'primary' : 'outline'}
                      size="sm"
                      leftIcon={<Navigation className="h-3.5 w-3.5" />}
                      onClick={() => navigate(`/orders/${ord.id}`)}
                    >
                      {active ? 'Track Live Order' : 'View Order Details'}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={reorderingId === ord.id}
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={() => void handleReorder(ord.id)}
                    >
                      Reorder
                    </Button>
                  </div>

                  {ord.canCancel && (
                    <Button
                      variant="danger"
                      size="sm"
                      leftIcon={<XCircle className="h-3.5 w-3.5" />}
                      onClick={() => void cancelOrder(ord.id)}
                    >
                      Cancel Order
                    </Button>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
