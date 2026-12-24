import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  Briefcase,
  CheckCircle2,
  CreditCard,
  Home,
  ImagePlus,
  MapPin,
  Plus,
  ShieldCheck,
  Smartphone,
  Utensils,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { Badge, Button, Card, EmptyState, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useChat } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import { formatInr } from '../utils/format';
import type { OrderView, PaymentMethod, SavedAddress } from '../types';

const PAYMENT_OPTIONS: Array<{
  id: PaymentMethod;
  label: string;
  subtitle: string;
  icon: React.ReactNode;
}> = [
  { id: 'UPI', label: 'UPI (Demo)', subtitle: 'Upload screenshot · Unverified demo', icon: <Smartphone className="h-4 w-4" /> },
  { id: 'COD', label: 'Cash on Delivery', subtitle: 'Pay cash/UPI at doorstep', icon: <Banknote className="h-4 w-4" /> },
  { id: 'CARD', label: 'Credit / Debit Card', subtitle: 'Demo card checkout · No real card data', icon: <CreditCard className="h-4 w-4" /> },
  { id: 'PLUXEE', label: 'Pluxee Meal Card', subtitle: 'Demo corporate meal wallet', icon: <Utensils className="h-4 w-4" /> },
];

export function CheckoutPage() {
  const { user, updateProfile } = useAuth();
  const { cart, refreshCart } = useCart();
  const { refreshOrdersAndSuggestions, trackOrderId } = useChat();
  const { savedAddresses, addSavedAddress, phone } = usePreferences();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const defaultAddr = savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState<string>(defaultAddr?.id ?? '');
  const [addressModalOpen, setAddressModalOpen] = useState(false);

  // Add new address form state
  const [newLabel, setNewLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [newFullAddress, setNewFullAddress] = useState('');
  const [newLandmark, setNewLandmark] = useState('');
  const [newContact, setNewContact] = useState(phone || '');
  const [syncToProfile, setSyncToProfile] = useState(true);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>('COD');
  const [upiProofName, setUpiProofName] = useState('');
  const [upiPreviewUrl, setUpiPreviewUrl] = useState('');
  const [highValueAck, setHighValueAck] = useState(false);

  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<OrderView | null>(null);

  const selectedAddrObj: SavedAddress | undefined =
    savedAddresses.find((a) => a.id === selectedAddressId) ?? defaultAddr;
  const effectiveAddress =
    selectedAddrObj
      ? [selectedAddrObj.fullAddress, selectedAddrObj.landmark ? `Near ${selectedAddrObj.landmark}` : '']
          .filter(Boolean)
          .join(', ')
      : user?.address ?? '';

  if (confirmedOrder) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6">
        <Card className="space-y-5 border-[#C5ECD9] text-center" padding="lg">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#EAF8F1] text-[#22A06B]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <div>
            <Badge tone="success">Order Confirmed</Badge>
            <h1 className="mt-2 text-2xl font-extrabold text-[#242424]">Thank you for ordering!</h1>
            <p className="mt-1 text-xs text-[#777777]">
              Order <strong className="font-mono text-[#242424]">{confirmedOrder.id}</strong> has been placed with{' '}
              {confirmedOrder.restaurantNames.join(', ')}.
            </p>
          </div>

          <div className="rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-4 text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-[#777777]">
                Payment ({confirmedOrder.paymentMethod}
                {confirmedOrder.paymentStatus === 'UNVERIFIED_DEMO'
                  ? ' · Unverified (demo)'
                  : confirmedOrder.paymentStatus === 'DEMO_PAID'
                    ? ' · Demo'
                    : ''}
                )
              </span>
              <span className="font-mono font-extrabold text-[#242424]">{formatInr(confirmedOrder.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#777777]">Estimated Arrival</span>
              <span className="font-bold text-[#FF6B2C]">~{confirmedOrder.estimatedEtaMinutes} mins</span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="shrink-0 text-[#777777]">Delivering to</span>
              <span className="text-right font-medium text-[#242424]">{confirmedOrder.deliveryAddress}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="lg" onClick={() => navigate(`/orders/${confirmedOrder.id}`)}>
              Track Live Order
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate('/home')}>
              Back to Home
            </Button>
          </div>
        </Card>
      </div>
    );
  }

  if (!cart || cart.items.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          title="Nothing to checkout"
          description="Your cart is currently empty. Add some dishes before heading to checkout."
          action={
            <Button variant="primary" onClick={() => navigate('/restaurants')}>
              Explore Restaurants
            </Button>
          }
        />
      </div>
    );
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newFullAddress.trim().length < 5) {
      setError('Please enter a complete delivery address (at least 5 characters).');
      return;
    }
    const created = addSavedAddress({
      label: newLabel,
      fullAddress: newFullAddress.trim(),
      landmark: newLandmark.trim() || undefined,
      contactNumber: newContact.trim() || undefined,
      isDefault: true,
    });
    setSelectedAddressId(created.id);
    if (syncToProfile) {
      try {
        await updateProfile({ address: newFullAddress.trim() });
      } catch {
        // Keep local saved address if profile update fails
      }
    }
    setAddressModalOpen(false);
    setNewFullAddress('');
    setNewLandmark('');
    showToast('Delivery address saved!', 'success');
  };

  const handlePlaceOrder = async () => {
    setError('');
    if (!effectiveAddress || effectiveAddress.trim().length < 5) {
      setError('Please select or add a valid delivery address.');
      return;
    }
    if (!paymentMethod) {
      setError('Please select a payment method.');
      return;
    }
    if (paymentMethod === 'UPI' && !upiProofName) {
      setError('Please upload a demo UPI payment screenshot before placing.');
      return;
    }
    if (cart.requiresHighValueReconfirmation && !highValueAck) {
      setError(`Order total exceeds ${formatInr(cart.highValueThreshold)}. Check the high-value confirmation box.`);
      return;
    }

    setPlacing(true);
    try {
      const addressChanged = Boolean(user && effectiveAddress !== user.address);
      const prevRes = await api.previewOrder(effectiveAddress, addressChanged);
      const ordRes = await api.placeOrder(
        prevRes.confirmation_id,
        cart.requiresHighValueReconfirmation ? highValueAck : false,
        paymentMethod,
        paymentMethod === 'UPI' ? upiProofName : undefined,
        effectiveAddress,
      );
      trackOrderId(ordRes.order.id);
      setConfirmedOrder(ordRes.order);
      await Promise.all([refreshCart(), refreshOrdersAndSuggestions()]);
      showToast(`Order ${ordRes.order.id} placed!`, 'success');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout failed.');
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <button
        type="button"
        onClick={() => navigate('/cart')}
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF6B2C] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        Back to Cart
      </button>

      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">Checkout</h1>
        <p className="text-xs text-[#777777]">Confirm your delivery address, choose a payment method, and place your order.</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Delivery Address & Payment Method */}
        <div className="space-y-5 lg:col-span-7">
          {/* Delivery Address */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#FF6B2C]" />
                <h2 className="text-base font-extrabold text-[#242424]">Delivery Address</h2>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setAddressModalOpen(true)}
              >
                Add New Address
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {savedAddresses.map((addr) => {
                const selected = addr.id === selectedAddrObj?.id;
                const Icon = addr.label === 'Home' ? Home : addr.label === 'Work' ? Briefcase : MapPin;
                return (
                  <button
                    key={addr.id}
                    type="button"
                    onClick={() => setSelectedAddressId(addr.id)}
                    className={`flex flex-col items-start gap-1.5 rounded-2xl border p-3.5 text-left transition ${
                      selected
                        ? 'border-[#FF6B2C] bg-[#FFF1E8]'
                        : 'border-[#F0E3DA] bg-[#FFFDFC] hover:border-[#FFD2B8]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#242424]">
                        <Icon className="h-3.5 w-3.5 text-[#FF6B2C]" />
                        {addr.label}
                      </span>
                      {addr.isDefault && <Badge tone="accent">Default</Badge>}
                    </div>
                    <p className="text-xs leading-relaxed text-[#242424]">{addr.fullAddress}</p>
                    {addr.landmark && <p className="text-[11px] text-[#777777]">Landmark: {addr.landmark}</p>}
                    {addr.contactNumber && <p className="text-[11px] text-[#777777]">📞 {addr.contactNumber}</p>}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Payment Method */}
          <Card className="space-y-4">
            <h2 className="text-base font-extrabold text-[#242424]">Payment Method (Demo)</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {PAYMENT_OPTIONS.map((opt) => {
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#FF6B2C] bg-[#FFF1E8]'
                        : 'border-[#F0E3DA] bg-[#FFFDFC] hover:border-[#FFD2B8]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-[#FF6B2C] text-white' : 'bg-white text-[#777777]'
                      }`}
                    >
                      {opt.icon}
                    </span>
                    <div>
                      <div className="text-xs font-extrabold text-[#242424]">{opt.label}</div>
                      <div className="mt-0.5 text-[11px] text-[#777777]">{opt.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'UPI' && (
              <div className="space-y-2.5 rounded-2xl border border-[#FDE2AD] bg-[#FFF7E6] p-4 text-xs text-[#242424]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Pay to Demo UPI ID: <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">twiggy.demo@upi</code>
                  </span>
                  <Badge tone="warning">Unverified (demo)</Badge>
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#D97706] bg-white px-3 py-2.5 font-semibold hover:bg-[#FFFDFC]">
                  <ImagePlus className="h-4 w-4 text-[#D97706]" />
                  <span className="truncate">
                    {upiProofName ? `Attached: ${upiProofName}` : 'Upload UPI payment screenshot (required for UPI demo)'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      setUpiProofName(file.name);
                      if (upiPreviewUrl) URL.revokeObjectURL(upiPreviewUrl);
                      setUpiPreviewUrl(URL.createObjectURL(file));
                    }}
                    className="sr-only"
                  />
                </label>
                {upiPreviewUrl && (
                  <img
                    src={upiPreviewUrl}
                    alt="Demo UPI payment screenshot"
                    className="h-24 w-auto rounded-xl border border-[#FDE2AD] object-cover"
                  />
                )}
                <p className="text-[11px] font-medium text-[#B45309]">
                  Demo mode: uploaded screenshots are marked <strong>Unverified (demo)</strong> and are never treated as verified payment proof.
                </p>
              </div>
            )}

            {(paymentMethod === 'CARD' || paymentMethod === 'PLUXEE') && (
              <div className="rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] px-3.5 py-2.5 text-xs text-[#777777]">
                <strong className="text-[#242424]">
                  {paymentMethod === 'CARD' ? 'Demo Card Mode' : 'Demo Pluxee Wallet'}:
                </strong>{' '}
                No real card numbers or CVV credentials are collected or transmitted.
              </div>
            )}
          </Card>
        </div>

        {/* Right: Order Summary & Confirm */}
        <div className="lg:col-span-5">
          <Card className="sticky top-20 space-y-4">
            <h2 className="text-base font-extrabold text-[#242424]">Order Summary</h2>

            <div className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
              {cart.items.map((item) => (
                <div key={item.dishId} className="flex items-start justify-between gap-2 border-b border-[#F5ECE4] pb-2">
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

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#777777]">
                <span>Subtotal</span>
                <span className="font-mono">{formatInr(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#777777]">
                <span>Delivery Fee</span>
                <span className="font-mono">{formatInr(cart.deliveryFee)}</span>
              </div>
              <div className="flex justify-between text-[#777777]">
                <span>Taxes (GST 5%)</span>
                <span className="font-mono">{formatInr(cart.gst)}</span>
              </div>
              <div className="flex justify-between text-[#777777]">
                <span>Discount</span>
                <span className="font-mono text-[#22A06B]">-₹0</span>
              </div>
              <div className="flex justify-between border-t border-[#F3E8E0] pt-2.5 text-base font-extrabold text-[#242424]">
                <span>Final Amount</span>
                <span className="font-mono">{formatInr(cart.total)}</span>
              </div>
            </div>

            {cart.requiresHighValueReconfirmation && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#FDE2AD] bg-[#FFF7E6] p-3 text-xs font-semibold text-[#B45309]">
                <input
                  type="checkbox"
                  checked={highValueAck}
                  onChange={(e) => setHighValueAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#FF6B2C]"
                />
                <span>
                  I explicitly confirm placing this high-value order totaling{' '}
                  <strong>{formatInr(cart.total)}</strong> (above {formatInr(cart.highValueThreshold)}).
                </span>
              </label>
            )}

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] p-3 text-xs font-semibold text-[#E5484D]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#22A06B]">
              <ShieldCheck className="h-4 w-4" />
              Server confirmation token &amp; safety checks run automatically on Place Order.
            </div>

            <Button
              variant="primary"
              size="lg"
              loading={placing}
              onClick={() => void handlePlaceOrder()}
              className="w-full"
            >
              Place Order · {formatInr(cart.total)}
            </Button>
          </Card>
        </div>
      </div>

      {/* Add New Address Modal */}
      <Modal
        open={addressModalOpen}
        onClose={() => setAddressModalOpen(false)}
        title="Add Delivery Address"
        subtitle="Select Home, Work, or Other and enter landmark details"
      >
        <form onSubmit={handleSaveAddress} className="space-y-3.5 text-xs">
          <div className="flex gap-2">
            {(['Home', 'Work', 'Other'] as const).map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setNewLabel(lbl)}
                className={`rounded-xl border px-4 py-2 font-bold transition ${
                  newLabel === lbl
                    ? 'border-[#FF6B2C] bg-[#FFF1E8] text-[#FF6B2C]'
                    : 'border-[#E8D5C7] bg-white text-[#242424]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="mb-1 block font-bold text-[#242424]">Full Address</span>
            <textarea
              required
              rows={2}
              value={newFullAddress}
              onChange={(e) => setNewFullAddress(e.target.value)}
              placeholder="House/Flat No, Building, Street, Area"
              className="w-full rounded-xl border border-[#E8D5C7] p-3 text-sm outline-none focus:border-[#FF6B2C]"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-bold text-[#242424]">Landmark (Optional)</span>
              <input
                value={newLandmark}
                onChange={(e) => setNewLandmark(e.target.value)}
                placeholder="Near Metro Pillar 42"
                className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#FF6B2C]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-bold text-[#242424]">Contact Number</span>
              <input
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                placeholder="+91 98765 43210"
                className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#FF6B2C]"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#242424]">
            <input
              type="checkbox"
              checked={syncToProfile}
              onChange={(e) => setSyncToProfile(e.target.checked)}
              className="h-4 w-4 accent-[#FF6B2C]"
            />
            Also set as my default account address
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddressModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" size="sm">
              Save Address
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
