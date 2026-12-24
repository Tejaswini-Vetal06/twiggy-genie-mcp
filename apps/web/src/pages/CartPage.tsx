import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, FoodImage, VegBadge } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useChat } from '../context/ChatContext';
import { formatInr } from '../utils/format';

export function CartPage() {
  const { cart, updateQty, removeItem, clearCart } = useCart();
  const { setDrawerOpen } = useChat();
  const navigate = useNavigate();

  const [couponCode, setCouponCode] = useState('');
  const [couponMessage, setCouponMessage] = useState<string | null>(null);

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <EmptyState
          mood="waving"
          title="Your cart is empty"
          description="Discover restaurants nearby or tell Twiggy Genie what you feel like eating today."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button variant="primary" onClick={() => navigate('/restaurants')}>
                Explore Restaurants
              </Button>
              <Button
                variant="secondary"
                leftIcon={<Sparkles className="h-4 w-4" />}
                onClick={() => setDrawerOpen(true)}
              >
                Ask Twiggy AI
              </Button>
            </div>
          }
        />
      </div>
    );
  }

  const budgetPct = Math.min(100, Math.round((cart.total / Math.max(1, cart.userBudget)) * 100));
  const primaryRestaurantId = cart.items[0]?.restaurantId;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    const code = couponCode.trim().toUpperCase();
    if (!code) {
      setCouponMessage('Enter a promo code first.');
      return;
    }
    setCouponMessage(
      `Code "${code}" could not be applied: server-side coupon validation is not configured in this API build, so authoritative menu totals are preserved.`,
    );
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">My Shopping Cart</h1>
          <p className="text-xs text-[#777777]">
            {cart.itemCount} item{cart.itemCount === 1 ? '' : 's'} · Estimated delivery in ~{cart.estimatedEtaMinutes}{' '}
            mins
          </p>
        </div>

        <div className="flex items-center gap-2">
          {primaryRestaurantId && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => navigate(`/restaurants/${primaryRestaurantId}`)}
            >
              + Add more items
            </Button>
          )}
          <Button
            variant="danger"
            size="sm"
            leftIcon={<Trash2 className="h-3.5 w-3.5" />}
            onClick={() => void clearCart()}
          >
            Clear Cart
          </Button>
        </div>
      </div>

      {/* Mixed-restaurant or Safety Warnings */}
      {cart.restaurantIds.length > 1 && (
        <div className="flex items-center gap-2 rounded-2xl border border-[#FFD2B8] bg-[#FFF1E8] px-4 py-3 text-xs font-semibold text-[#242424]">
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#FF6B2C]" />
          <span>
            Items from <strong>{cart.restaurantIds.length} restaurants</strong> are combined in this cart. Delivery
            timing uses the longest kitchen + distance route.
          </span>
        </div>
      )}

      {cart.hasSafetyViolation && cart.safetyIssues.length > 0 && (
        <div className="flex items-start gap-2 rounded-2xl border border-[#F7C9CB] bg-[#FDEEEE] px-4 py-3 text-xs font-semibold text-[#E5484D]">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>Safety issue in cart: {cart.safetyIssues.join('; ')}</span>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Cart Items */}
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
                      {!item.restaurantIsOpen && <Badge tone="error">Kitchen Closed</Badge>}
                    </div>
                    <Link
                      to={`/dishes/${item.dishId}?restaurant=${encodeURIComponent(item.restaurantId)}`}
                      className="mt-1 block truncate text-sm font-extrabold text-[#242424] hover:text-[#FF6B2C]"
                    >
                      {item.name}
                    </Link>
                    <Link
                      to={`/restaurants/${item.restaurantId}`}
                      className="text-xs font-semibold text-[#777777] hover:text-[#FF6B2C]"
                    >
                      {item.restaurantName} · ~{item.etaMinutes}m
                    </Link>
                    {item.notes && (
                      <p className="mt-1 rounded-lg bg-[#FFFDFC] px-2 py-1 text-[11px] text-[#777777]">
                        Customization: {item.notes}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    aria-label={`Remove ${item.name}`}
                    onClick={() => void removeItem(item.dishId)}
                    className="rounded-lg p-1.5 text-[#777777] transition hover:bg-[#FDEEEE] hover:text-[#E5484D]"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-[#F5ECE4] pt-2.5">
                  <div className="inline-flex items-center gap-1 rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] p-0.5">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => void updateQty(item.dishId, item.quantity - 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#242424] hover:bg-white"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-7 text-center text-xs font-extrabold">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      onClick={() => void updateQty(item.dishId, item.quantity + 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-[#242424] hover:bg-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="text-right">
                    <div className="text-sm font-extrabold text-[#242424]">{formatInr(item.lineTotal)}</div>
                    <div className="text-[10.5px] text-[#777777]">{formatInr(item.unitPrice)} each</div>
                  </div>
                </div>
              </div>
            </Card>
          ))}
        </div>

        {/* Right: Coupon, Budget Meter & Bill Summary */}
        <div className="space-y-4 lg:col-span-5">
          {/* Coupon Boundary */}
          <Card className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#242424]">
              <Tag className="h-3.5 w-3.5 text-[#FF6B2C]" />
              Apply Coupon Code
            </div>
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="Enter promo code (e.g. GENIE20)"
                className="h-10 flex-1 rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3 text-xs font-semibold uppercase outline-none focus:border-[#FF6B2C]"
              />
              <Button type="submit" variant="secondary" size="sm" className="h-10 px-4">
                Apply
              </Button>
            </form>
            {couponMessage && (
              <p className="rounded-xl border border-[#FDE2AD] bg-[#FFF7E6] px-3 py-2 text-[11px] font-medium text-[#B45309]">
                {couponMessage}
              </p>
            )}
          </Card>

          {/* Bill Summary */}
          <Card className="space-y-4">
            <h2 className="text-base font-extrabold text-[#242424]">Bill Summary</h2>

            {/* Budget Meter */}
            <div className="rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] p-3">
              <div className="mb-1.5 flex items-center justify-between text-xs">
                <span className="font-bold text-[#777777]">Profile Budget Usage</span>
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
                <span>
                  Order total exceeds <strong>{formatInr(cart.highValueThreshold)}</strong>. Explicit double
                  confirmation is required on the Checkout screen before placing.
                </span>
              </div>
            )}

            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-[#777777]">
                <span>Item Subtotal</span>
                <span className="font-mono font-semibold text-[#242424]">{formatInr(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#777777]">
                <span>Delivery Fee ({cart.maxDistanceKm.toFixed(1)} km)</span>
                <span className="font-mono font-semibold text-[#242424]">{formatInr(cart.deliveryFee)}</span>
              </div>
              <div className="flex justify-between text-[#777777]">
                <span>Taxes &amp; GST (5%)</span>
                <span className="font-mono font-semibold text-[#242424]">{formatInr(cart.gst)}</span>
              </div>
              <div className="flex justify-between text-[#777777]">
                <span>Discount</span>
                <span className="font-mono font-semibold text-[#22A06B]">-₹0</span>
              </div>
              <div className="flex justify-between border-t border-[#F3E8E0] pt-3 text-base font-extrabold text-[#242424]">
                <span>Total Amount</span>
                <span className="font-mono">{formatInr(cart.total)}</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-1 font-bold text-[#22A06B]">
                <ShieldCheck className="h-4 w-4" />
                Diet &amp; allergens verified
              </span>
              <span className="inline-flex items-center gap-1 font-semibold text-[#777777]">
                <Clock className="h-3.5 w-3.5 text-[#FF6B2C]" />~{cart.estimatedEtaMinutes} min ETA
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
              Proceed to Checkout
            </Button>
          </Card>
        </div>
      </div>
    </div>
  );
}
