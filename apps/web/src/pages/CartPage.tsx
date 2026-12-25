import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Gift,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { GroupOrderModal } from '../components/GroupOrderModal';
import { Badge, Button, Card, EmptyState, FoodImage, VegBadge } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useChat, useI18n } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import type { UserCouponView } from '../types';
import { formatInr } from '../utils/format';

export function CartPage() {
  const { user } = useAuth();
  const { cart, updateQty, removeItem, clearCart, refreshCart } = useCart();
  const { setDrawerOpen } = useChat();
  const { showToast } = useToast();
  const { t } = useI18n();
  const navigate = useNavigate();

  const [couponCode, setCouponCode] = useState('');
  const [couponMessage, setCouponMessage] = useState<string | null>(null);
  const [couponValid, setCouponValid] = useState(false);
  const [discountAmount, setDiscountAmount] = useState(0);
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [availableCoupons, setAvailableCoupons] = useState<UserCouponView[]>([]);
  const [groupModalOpen, setGroupModalOpen] = useState(false);

  useEffect(() => {
    api
      .rewards()
      .then((res) => setAvailableCoupons(res.coupons.filter((c) => !c.isUsed && !c.isExpired)))
      .catch(() => {});
  }, []);

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <EmptyState
          mood="waving"
          title={t('cart.emptyTitle')}
          description={t('cart.emptyDesc')}
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="primary" onClick={() => navigate('/restaurants')}>
                {t('nav.restaurants')}
              </Button>
              <Button
                variant="secondary"
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => setDrawerOpen(true)}
              >
                {t('common.askTwiggyAi')}
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const budgetPct = Math.min(100, Math.round((cart.total / Math.max(1, cart.userBudget)) * 100));
  const primaryRestaurantId = cart.items[0]?.restaurantId;

  const applyCode = async (rawCode: string) => {
    const code = rawCode.trim().toUpperCase();
    setCouponCode(code);
    if (!code) {
      setCouponValid(false);
      setDiscountAmount(0);
      setCouponMessage(t('cart.couponPlaceholder'));
      return;
    }
    setApplyingCoupon(true);
    try {
      const res = await api.validateCoupon(code, cart.subtotal, cart.deliveryFee);
      setCouponValid(res.valid);
      setDiscountAmount(res.valid ? res.discountAmount : 0);
      setCouponMessage(res.message);
    } catch (err) {
      setCouponValid(false);
      setDiscountAmount(0);
      setCouponMessage(err instanceof Error ? err.message : 'Could not validate coupon');
    } finally {
      setApplyingCoupon(false);
    }
  };

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    void applyCode(couponCode);
  };

  const payableTotal = Math.max(0, cart.total - discountAmount);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#2C1A10]">{t('cart.title')}</h1>
          <p className="text-xs text-[#6F5442]">
            {t('cart.subtitle', { count: cart.itemCount, eta: cart.estimatedEtaMinutes })}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            leftIcon={<Users className="h-3.5 w-3.5 text-[#D96B1B]" />}
            onClick={() => setGroupModalOpen(true)}
          >
            Group Order Link
          </Button>
          {primaryRestaurantId && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/restaurants/${primaryRestaurantId}`)}
            >
              {t('cart.addMore')}
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => void clearCart()}
          >
            {t('cart.clearCart')}
          </Button>
        </div>
      </div>

      {cart.restaurantIds.length > 1 && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#FFD2B8] bg-[#FCE7CF] px-4 py-3 text-xs font-semibold text-[#2C1A10]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#D96B1B]" />
          <span>{t('cart.mixedWarning', { count: cart.restaurantIds.length })}</span>
        </div>
      )}

      {cart.hasSafetyViolation && cart.safetyIssues.length > 0 && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#F7C9CB] bg-[#FDEEEE] px-4 py-3 text-xs font-semibold text-[#E5484D]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{cart.safetyIssues.join('; ')}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {cart.items.map((item) => (
            <Card key={item.dishId} className="flex gap-4">
              <Link
                to={`/dishes/${item.dishId}?restaurant=${encodeURIComponent(item.restaurantId)}`}
                className="shrink-0"
              >
                <FoodImage
                  nameOrCuisine={item.name}
                  seedId={item.dishId}
                  alt={item.name}
                  className="h-24 w-24 rounded-2xl"
                />
              </Link>

              <div className="flex min-w-0 flex-1 flex-col justify-between">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <VegBadge vegType={item.vegType} jainFriendly={item.jainFriendly} />
                      {!item.restaurantIsOpen && <Badge tone="error">{t('cart.kitchenClosed')}</Badge>}
                    </div>
                    <Link
                      to={`/dishes/${item.dishId}?restaurant=${encodeURIComponent(item.restaurantId)}`}
                      className="mt-1 block truncate text-sm font-extrabold text-[#2C1A10] hover:text-[#D96B1B]"
                    >
                      {item.name}
                    </Link>
                    <Link
                      to={`/restaurants/${item.restaurantId}`}
                      className="text-xs font-semibold text-[#6F5442] hover:text-[#D96B1B]"
                    >
                      {item.restaurantName} · ~{item.etaMinutes}m
                    </Link>
                    {item.notes && (
                      <p className="mt-1 rounded-lg bg-[#FBF3E8] px-2 py-1 text-[11px] text-[#6F5442]">
                        {item.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`${t('common.remove')} ${item.name}`}
                    onClick={() => void removeItem(item.dishId)}
                    className="rounded-lg p-1.5 text-[#6F5442] transition hover:bg-[#FDEEEE] hover:text-[#E5484D]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#F5ECE4] pt-2.5">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-[#E8D5C7] bg-[#FBF3E8] p-0.5">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => void updateQty(item.dishId, item.quantity - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2C1A10] hover:bg-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-xs font-extrabold">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      onClick={() => void updateQty(item.dishId, item.quantity + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#2C1A10] hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-extrabold text-[#2C1A10]">{formatInr(item.lineTotal)}</div>
                    <div className="text-[10.5px] text-[#6F5442]">
                      {formatInr(item.unitPrice)} {t('common.each')}
                    </div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        <div className="space-y-4 lg:col-span-5">
          <Card className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#2C1A10]">
                <Tag className="h-3.5 w-3.5 text-[#D96B1B]" />
                {t('cart.couponTitle')}
              </div>
              <Link
                to="/rewards"
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#D96B1B] hover:underline"
              >
                <Gift className="h-3 w-3" />
                Refer &amp; Earn ₹100
              </Link>
            </div>
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder={t('cart.couponPlaceholder')}
                className="h-10 flex-1 rounded-xl border border-[#DFC4A6] bg-[#FBF3E8] px-3 font-mono text-xs font-bold uppercase text-[#2C1A10] outline-none focus:border-[#D96B1B]"
              />
              <Button type="submit" variant="secondary" size="sm" loading={applyingCoupon} className="h-10 px-4">
                {t('common.apply')}
              </Button>
            </form>
            {availableCoupons.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {availableCoupons.slice(0, 4).map((cpn) => (
                  <button
                    key={cpn.id}
                    type="button"
                    onClick={() => void applyCode(cpn.code)}
                    className="inline-flex items-center gap-1 rounded-full border border-[#E8C298] bg-[#FCE7CF]/70 px-2.5 py-1 text-[10.5px] font-extrabold text-[#9A420A] transition hover:bg-[#D96B1B] hover:text-white"
                  >
                    <Tag className="h-2.5 w-2.5" />
                    {cpn.code}
                  </button>
                ))}
              </div>
            )}
            {couponMessage && (
              <p
                className={`rounded-xl border px-3 py-2 text-[11px] font-semibold ${
                  couponValid
                    ? 'border-[#B6E2CA] bg-[#E4F5EC] text-[#17663E]'
                    : 'border-[#F3CF94] bg-[#FEF0D6] text-[#9A500C]'
                }`}
              >
                {couponMessage}
              </p>
            )}
          </Card>

          <Card className="space-y-4">
            <h2 className="text-base font-extrabold text-[#2C1A10]">{t('cart.billSummary')}</h2>

            <div className="rounded-xl border border-[#F0E3DA] bg-[#FBF3E8] p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[#6F5442]">{t('cart.budgetUsage')}</span>
                <span
                  className={`font-mono font-extrabold ${
                    cart.exceedsUserBudget ? 'text-[#E5484D]' : 'text-[#22A06B]'
                  }`}
                >
                  {formatInr(cart.total)} / {formatInr(cart.userBudget)}
                </span>
              </div>
              <div className="h-2 overflow-hidden rounded-full bg-[#F3E8E0]">
                <div
                  className={`h-full rounded-full transition-all ${
                    cart.requiresHighValueReconfirmation
                      ? 'bg-[#E5484D]'
                      : cart.exceedsUserBudget
                        ? 'bg-[#D97706]'
                        : 'bg-[#22A06B]'
                  }`}
                  style={{ width: `${budgetPct}%` }}
                />
              </div>
            </div>

            {cart.requiresHighValueReconfirmation && (
              <div className="flex items-start gap-2 rounded-xl border border-[#FDE2AD] bg-[#FFF7E6] p-3 text-xs text-[#B45309]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{t('cart.highValueNotice', { threshold: formatInr(cart.highValueThreshold) })}</span>
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.itemSubtotal')}</span>
                <span className="font-mono font-semibold text-[#2C1A10]">{formatInr(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.deliveryFee', { km: cart.maxDistanceKm.toFixed(1) })}</span>
                <span className="font-mono font-semibold text-[#2C1A10]">{formatInr(cart.deliveryFee)}</span>
              </div>
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.taxesGst')}</span>
                <span className="font-mono font-semibold text-[#2C1A10]">{formatInr(cart.gst)}</span>
              </div>
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.discount')}</span>
                <span className="font-mono font-semibold text-[#1E7E4E]">-{formatInr(discountAmount)}</span>
              </div>
              <div className="flex justify-between border-t border-[#E7D2B9] pt-3 text-base font-extrabold text-[#2C1A10]">
                <span>{t('cart.totalAmount')}</span>
                <span className="font-mono">{formatInr(payableTotal)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#22A06B]">
                <ShieldCheck className="h-4 w-4" />
                {t('cart.dietVerified')}
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#6F5442]">
                <Clock className="h-3.5 w-3.5 text-[#D96B1B]" />~{cart.estimatedEtaMinutes} {t('common.min')} ETA
              </span>
            </div>

            <Button
              variant="primary"
              size="lg"
              className="w-full"
              disabled={cart.hasClosedRestaurant || cart.hasSafetyViolation}
              onClick={() => navigate('/checkout')}
              rightIcon={<ArrowRight className="h-4 w-4" />}
            >
              {t('cart.proceedCheckout')}
            </Button>
          </Card>
        </div>
      </div>

      {groupModalOpen && (
        <GroupOrderModal
          user={user}
          onLoadedToCart={() => {
            void refreshCart();
            showToast('Group order loaded into your cart!', 'success');
          }}
          onClose={() => setGroupModalOpen(false)}
        />
      )}
    </div>
  );
}
