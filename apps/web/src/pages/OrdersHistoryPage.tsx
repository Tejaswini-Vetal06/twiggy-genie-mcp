import { useMemo, useState } from 'react';
import { Clock, Lock, Navigation, RotateCcw, Search, XCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useChat, useI18n } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { translateOrderStatus } from '../i18n';
import { formatInr } from '../utils/format';

const ACTIVE_SET = new Set(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']);

export function OrdersHistoryPage() {
  const { orders, cancelOrder } = useChat();
  const { uiLanguage, t } = useI18n();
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
      showToast(`${ord.id}`, 'success');
      navigate('/assistant');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#2C1A10]">{t('orders.title')}</h1>
          <p className="text-xs text-[#8F7360]">{t('orders.subtitle')}</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => navigate('/assistant')}>
          {t('common.askTwiggyAi')}
        </Button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-2xl border border-[#E7D2B9] bg-white p-1 text-xs font-bold">
          {(
            [
              { id: 'all', label: t('orders.tabAll', { count: orders.length }) },
              { id: 'current', label: t('orders.tabCurrent', { count: currentCount }) },
              { id: 'past', label: t('orders.tabPast', { count: pastCount }) },
            ] as const
          ).map((tabOpt) => (
            <button
              key={tabOpt.id}
              type="button"
              onClick={() => setTab(tabOpt.id)}
              className={`min-h-[38px] rounded-xl px-4 py-1.5 transition ${
                tab === tabOpt.id ? 'bg-[#D96B1B] text-white' : 'text-[#6F5442] hover:text-[#2C1A10]'
              }`}
            >
              {tabOpt.label}
            </button>
          ))}
        </div>

        <div className="relative sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#8F7360]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('orders.searchPlaceholder')}
            className="h-10 w-full rounded-xl border border-[#DFC4A6] bg-white pl-10 pr-3 text-xs text-[#2C1A10] outline-none focus:border-[#D96B1B]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t('orders.noOrdersTitle')}
          description={t('orders.noOrdersEmpty')}
          action={
            <Button variant="primary" onClick={() => navigate('/assistant')}>
              {t('common.askTwiggyAi')}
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
                      <span className="font-mono text-sm font-extrabold text-[#2C1A10]">Order #{ord.id}</span>
                      <Badge
                        tone={
                          ord.status === 'DELIVERED'
                            ? 'success'
                            : ord.status === 'CANCELLED'
                              ? 'error'
                              : 'accent'
                        }
                      >
                        {translateOrderStatus(uiLanguage, ord.status)}
                      </Badge>
                      {ord.paymentMethod && (
                        <Badge tone="neutral">
                          {ord.paymentMethod}
                          {ord.paymentStatus === 'UNVERIFIED_DEMO' ? ` · ${t('payment.unverifiedDemo')}` : ''}
                        </Badge>
                      )}
                    </div>
                    <h3 className="mt-1.5 text-sm font-extrabold text-[#2C1A10]">
                      {ord.restaurantNames.join(', ')}
                    </h3>
                    <p className="mt-0.5 text-xs text-[#8F7360]">
                      {new Date(ord.createdAt).toLocaleString()} · {ord.deliveryAddress}
                    </p>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-lg font-extrabold text-[#2C1A10]">{formatInr(ord.total)}</div>
                    <div className="flex items-center justify-end gap-1 text-xs font-semibold text-[#6F5442]">
                      <Clock className="h-3.5 w-3.5 text-[#D96B1B]" />
                      {active
                        ? `~${ord.remainingMinutes} ${t('common.min')}`
                        : t('common.itemsCount', { count: ord.items.length })}
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] px-3.5 py-2.5 text-xs text-[#2C1A10]">
                  {ord.items.map((item) => `${item.quantity}× ${item.name} (${formatInr(item.lineTotal)})`).join('  ·  ')}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7D2B9] pt-3">
                  <div className="flex flex-wrap gap-2">
                    <Button
                      variant={active ? 'primary' : 'outline'}
                      size="sm"
                      leftIcon={<Navigation className="h-3.5 w-3.5" />}
                      onClick={() => navigate(`/orders/${ord.id}`)}
                    >
                      {active ? 'Open Live Map Tracker' : t('orders.viewDetails')}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={reorderingId === ord.id}
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={() => void handleReorder(ord.id)}
                    >
                      {t('home.reorder')}
                    </Button>
                  </div>

                  {ord.canCancel ? (
                    <Button
                      variant="danger"
                      size="sm"
                      leftIcon={<XCircle className="h-3.5 w-3.5" />}
                      onClick={() => void cancelOrder(ord.id)}
                    >
                      {t('tracking.cancelOrder')}
                    </Button>
                  ) : ord.status !== 'CANCELLED' ? (
                    <span className="inline-flex items-center gap-1 rounded-xl border border-[#E7D2B9] bg-[#F5E8D6] px-3 py-1.5 text-[11px] font-semibold text-[#8F7360]">
                      <Lock className="h-3 w-3" />
                      Cancel locked
                    </span>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
