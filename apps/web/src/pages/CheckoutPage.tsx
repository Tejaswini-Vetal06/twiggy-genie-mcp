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
import { useChat, useI18n } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import { translateAddressLabel } from '../i18n';
import type { OrderView, PaymentMethod, SavedAddress } from '../types';
import { formatInr } from '../utils/format';

export function CheckoutPage() {
  const { user, updateProfile } = useAuth();
  const { cart, refreshCart } = useCart();
  const { refreshOrdersAndSuggestions, trackOrderId } = useChat();
  const { uiLanguage, t } = useI18n();
  const { savedAddresses, addSavedAddress, phone } = usePreferences();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const defaultAddr = savedAddresses.find((a) => a.isDefault) ?? savedAddresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState<string>(defaultAddr?.id ?? '');
  const [addressModalOpen, setAddressModalOpen] = useState(false);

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

  const paymentOptions: Array<{
    id: PaymentMethod;
    label: string;
    subtitle: string;
    icon: React.ReactNode;
  }> = [
    { id: 'UPI', label: 'UPI (Demo)', subtitle: t('payment.upiSub'), icon: <Smartphone className="h-4 w-4" /> },
    { id: 'COD', label: t('payment.codLabel'), subtitle: t('payment.codSub'), icon: <Banknote className="h-4 w-4" /> },
    { id: 'CARD', label: t('payment.cardLabel'), subtitle: t('payment.cardSub'), icon: <CreditCard className="h-4 w-4" /> },
    { id: 'PLUXEE', label: t('payment.pluxeeLabel'), subtitle: t('payment.pluxeeSub'), icon: <Utensils className="h-4 w-4" /> },
  ];

  const selectedAddrObj: SavedAddress | undefined =
    savedAddresses.find((a) => a.id === selectedAddressId) ?? defaultAddr;
  const effectiveAddress = selectedAddrObj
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
            <Badge tone="success">{t('checkout.confirmedBadge')}</Badge>
            <h1 className="mt-2 text-2xl font-extrabold text-[#2C1A10]">{t('checkout.thankYou')}</h1>
            <p className="mt-1 text-xs text-[#6F5442]">
              {t('checkout.placedWith', {
                id: confirmedOrder.id,
                restaurants: confirmedOrder.restaurantNames.join(', '),
              })}
            </p>
          </div>

          <div className="space-y-1.5 rounded-2xl border border-[#F0E3DA] bg-[#FBF3E8] p-4 text-left text-xs">
            <div className="flex justify-between">
              <span className="text-[#6F5442]">
                {confirmedOrder.paymentMethod}
                {confirmedOrder.paymentStatus === 'UNVERIFIED_DEMO' ? ` · ${t('payment.unverifiedDemo')}` : ''}
              </span>
              <span className="font-mono font-extrabold text-[#2C1A10]">{formatInr(confirmedOrder.total)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[#6F5442]">{t('checkout.estimatedArrival')}</span>
              <span className="font-bold text-[#D96B1B]">
                ~{confirmedOrder.estimatedEtaMinutes} {t('common.mins')}
              </span>
            </div>
            <div className="flex justify-between gap-4">
              <span className="shrink-0 text-[#6F5442]">{t('checkout.deliveringTo')}</span>
              <span className="text-right font-medium text-[#2C1A10]">{confirmedOrder.deliveryAddress}</span>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3">
            <Button variant="primary" size="lg" onClick={() => navigate(`/orders/${confirmedOrder.id}`)}>
              {t('checkout.trackLiveOrder')}
            </Button>
            <Button variant="outline" size="lg" onClick={() => navigate('/assistant')}>
              {t('checkout.backToHome')}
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
          title={t('checkout.nothingTitle')}
          description={t('checkout.nothingDesc')}
          action={
            <Button variant="primary" onClick={() => navigate('/restaurants')}>
              {t('nav.restaurants')}
            </Button>
          }
        />
      </div>
    );
  }

  const handleSaveAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newFullAddress.trim().length < 5) {
      setError(t('checkout.fullAddress'));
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
        // Keep local saved address
      }
    }
    setAddressModalOpen(false);
    setNewFullAddress('');
    setNewLandmark('');
    showToast(t('checkout.saveAddress'), 'success');
  };

  const handlePlaceOrder = async () => {
    setError('');
    if (!effectiveAddress || effectiveAddress.trim().length < 5) {
      setError(t('checkout.deliveryAddress'));
      return;
    }
    if (!paymentMethod) {
      setError(t('payment.selectMethodBtn'));
      return;
    }
    if (paymentMethod === 'UPI' && !upiProofName) {
      setError(t('payment.uploadScreenshot'));
      return;
    }
    if (cart.requiresHighValueReconfirmation && !highValueAck) {
      setError(
        t('checkout.highValueAck', {
          total: formatInr(cart.total),
          threshold: formatInr(cart.highValueThreshold),
        }),
      );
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
      showToast(`${ordRes.order.id} — ${t('checkout.confirmedBadge')}`, 'success');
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
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D96B1B] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('checkout.backToCart')}
      </button>

      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#2C1A10]">{t('checkout.title')}</h1>
        <p className="text-xs text-[#6F5442]">{t('checkout.subtitle')}</p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          {/* Delivery Address */}
          <Card className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#D96B1B]" />
                <h2 className="text-base font-extrabold text-[#2C1A10]">{t('checkout.deliveryAddress')}</h2>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setAddressModalOpen(true)}
              >
                {t('checkout.addNewAddress')}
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
                        ? 'border-[#D96B1B] bg-[#FCE7CF]'
                        : 'border-[#F0E3DA] bg-[#FBF3E8] hover:border-[#FFD2B8]'
                    }`}
                  >
                    <div className="flex w-full items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#2C1A10]">
                        <Icon className="h-3.5 w-3.5 text-[#D96B1B]" />
                        {translateAddressLabel(uiLanguage, addr.label)}
                      </span>
                      {addr.isDefault && <Badge tone="accent">{t('common.default')}</Badge>}
                    </div>
                    <p className="text-xs leading-relaxed text-[#2C1A10]">{addr.fullAddress}</p>
                    {addr.landmark && <p className="text-[11px] text-[#6F5442]">{addr.landmark}</p>}
                    {addr.contactNumber && <p className="text-[11px] text-[#6F5442]">📞 {addr.contactNumber}</p>}
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Payment Method */}
          <Card className="space-y-4">
            <h2 className="text-base font-extrabold text-[#2C1A10]">{t('checkout.paymentMethodDemo')}</h2>
            <div className="grid gap-3 sm:grid-cols-2">
              {paymentOptions.map((opt) => {
                const active = paymentMethod === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setPaymentMethod(opt.id)}
                    className={`flex items-start gap-3 rounded-2xl border p-3.5 text-left transition ${
                      active
                        ? 'border-[#D96B1B] bg-[#FCE7CF]'
                        : 'border-[#F0E3DA] bg-[#FBF3E8] hover:border-[#FFD2B8]'
                    }`}
                  >
                    <span
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl ${
                        active ? 'bg-[#D96B1B] text-white' : 'bg-white text-[#6F5442]'
                      }`}
                    >
                      {opt.icon}
                    </span>
                    <div>
                      <div className="text-xs font-extrabold text-[#2C1A10]">{opt.label}</div>
                      <div className="mt-0.5 text-[11px] text-[#6F5442]">{opt.subtitle}</div>
                    </div>
                  </button>
                );
              })}
            </div>

            {paymentMethod === 'UPI' && (
              <div className="space-y-2.5 rounded-2xl border border-[#FDE2AD] bg-[#FFF7E6] p-4 text-xs text-[#2C1A10]">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span>
                    Demo UPI ID: <code className="rounded bg-white px-1.5 py-0.5 font-mono font-bold">twiggy.demo@upi</code>
                  </span>
                  <Badge tone="warning">{t('payment.unverifiedDemo')}</Badge>
                </div>
                <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#D97706] bg-white px-3 py-2.5 font-semibold hover:bg-[#FBF3E8]">
                  <ImagePlus className="h-4 w-4 text-[#D97706]" />
                  <span className="truncate">
                    {upiProofName
                      ? t('payment.screenshotAttached', { name: upiProofName })
                      : t('payment.uploadScreenshot')}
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
                <p className="text-[11px] font-medium text-[#B45309]">{t('payment.upiDisclaimer')}</p>
              </div>
            )}
          </Card>
        </div>

        {/* Right: Order Summary & Confirm */}
        <div className="lg:col-span-5">
          <Card className="sticky top-20 space-y-4">
            <h2 className="text-base font-extrabold text-[#2C1A10]">{t('checkout.orderSummary')}</h2>

            <div className="max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
              {cart.items.map((item) => (
                <div key={item.dishId} className="flex items-start justify-between gap-2 border-b border-[#F5ECE4] pb-2">
                  <div>
                    <div className="font-bold text-[#2C1A10]">
                      {item.quantity}× {item.name}
                    </div>
                    <div className="text-[11px] text-[#6F5442]">{item.restaurantName}</div>
                  </div>
                  <span className="font-mono font-bold text-[#2C1A10]">{formatInr(item.lineTotal)}</span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5 text-xs">
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.itemSubtotal')}</span>
                <span className="font-mono">{formatInr(cart.subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.deliveryFee', { km: cart.maxDistanceKm.toFixed(1) })}</span>
                <span className="font-mono">{formatInr(cart.deliveryFee)}</span>
              </div>
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.taxesGst')}</span>
                <span className="font-mono">{formatInr(cart.gst)}</span>
              </div>
              <div className="flex justify-between text-[#6F5442]">
                <span>{t('cart.discount')}</span>
                <span className="font-mono text-[#22A06B]">-₹0</span>
              </div>
              <div className="flex justify-between border-t border-[#F3E8E0] pt-2.5 text-base font-extrabold text-[#2C1A10]">
                <span>{t('checkout.finalAmount')}</span>
                <span className="font-mono">{formatInr(cart.total)}</span>
              </div>
            </div>

            {cart.requiresHighValueReconfirmation && (
              <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#FDE2AD] bg-[#FFF7E6] p-3 text-xs font-semibold text-[#B45309]">
                <input
                  type="checkbox"
                  checked={highValueAck}
                  onChange={(e) => setHighValueAck(e.target.checked)}
                  className="mt-0.5 h-4 w-4 accent-[#D96B1B]"
                />
                <span>
                  {t('checkout.highValueAck', {
                    total: formatInr(cart.total),
                    threshold: formatInr(cart.highValueThreshold),
                  })}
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
              {t('checkout.serverTokenNote')}
            </div>

            <Button
              variant="primary"
              size="lg"
              loading={placing}
              onClick={() => void handlePlaceOrder()}
              className="w-full"
            >
              {t('checkout.placeOrderBtn', { total: formatInr(cart.total) })}
            </Button>
          </Card>
        </div>
      </div>

      {/* Add New Address Modal */}
      <Modal open={addressModalOpen} onClose={() => setAddressModalOpen(false)} title={t('checkout.addAddrTitle')}>
        <form onSubmit={handleSaveAddress} className="space-y-3.5 text-xs">
          <div className="flex gap-2">
            {(['Home', 'Work', 'Other'] as const).map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setNewLabel(lbl)}
                className={`rounded-xl border px-4 py-2 font-bold transition ${
                  newLabel === lbl
                    ? 'border-[#D96B1B] bg-[#FCE7CF] text-[#D96B1B]'
                    : 'border-[#E8D5C7] bg-white text-[#2C1A10]'
                }`}
              >
                {translateAddressLabel(uiLanguage, lbl)}
              </button>
            ))}
          </div>

          <label className="block">
            <span className="mb-1 block font-bold text-[#2C1A10]">{t('checkout.fullAddress')}</span>
            <textarea
              required
              rows={2}
              value={newFullAddress}
              onChange={(e) => setNewFullAddress(e.target.value)}
              className="w-full rounded-xl border border-[#E8D5C7] p-3 text-sm outline-none focus:border-[#D96B1B]"
            />
          </label>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block font-bold text-[#2C1A10]">{t('checkout.landmark')}</span>
              <input
                value={newLandmark}
                onChange={(e) => setNewLandmark(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#D96B1B]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block font-bold text-[#2C1A10]">{t('checkout.contactNumber')}</span>
              <input
                value={newContact}
                onChange={(e) => setNewContact(e.target.value)}
                className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#D96B1B]"
              />
            </label>
          </div>

          <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#2C1A10]">
            <input
              type="checkbox"
              checked={syncToProfile}
              onChange={(e) => setSyncToProfile(e.target.checked)}
              className="h-4 w-4 accent-[#D96B1B]"
            />
            {t('checkout.setDefaultAddr')}
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddressModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm">
              {t('checkout.saveAddress')}
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
