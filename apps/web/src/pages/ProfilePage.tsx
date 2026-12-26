import { useEffect, useState } from 'react';
import {
  Briefcase,
  Compass,
  CreditCard,
  Gift,
  Home,
  LogOut,
  MapPin,
  Package,
  Plus,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
  Users,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AllergenSelector } from '../components/AllergenSelector';
import { GroupOrderModal } from '../components/GroupOrderModal';
import { ConnectAssistantPanel } from '../components/McpConnectModal';
import { ReferAndEarnModal } from '../components/ReferAndEarnModal';
import { Badge, Button, Card, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import { translateAddressLabel, translateAllergen, translateDiet } from '../i18n';
import type { Diet } from '../types';
import { formatInr } from '../utils/format';

const DIET_VALUES: Diet[] = ['veg', 'jain', 'eggetarian', 'nonveg'];

export function ProfilePage() {
  const { user, meta, updateProfile, logout } = useAuth();
  const { refreshCart } = useCart();
  const { uiLanguage, t } = useI18n();
  const {
    savedAddresses,
    addSavedAddress,
    removeSavedAddress,
    setDefaultAddress,
    phone,
    setPhone,
  } = usePreferences();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState(user?.name ?? '');
  const [phoneInput, setPhoneInput] = useState(phone);
  const [city, setCity] = useState(user?.city ?? 'Bengaluru');
  const [address, setAddress] = useState(user?.address ?? '');
  const [diet, setDiet] = useState<Diet>(user?.diet ?? 'veg');
  const [allergens, setAllergens] = useState<string[]>(user?.allergens ?? []);
  const [budget, setBudget] = useState(user?.budget ?? 500);
  const [saving, setSaving] = useState(false);

  const [addrModalOpen, setAddrModalOpen] = useState(false);
  const [newLabel, setNewLabel] = useState<'Home' | 'Work' | 'Other'>('Home');
  const [newFullAddr, setNewFullAddr] = useState('');
  const [newLandmark, setNewLandmark] = useState('');
  const [newContact, setNewContact] = useState(phone || '');

  const [groupOpen, setGroupOpen] = useState(false);
  const [referOpen, setReferOpen] = useState(false);

  useEffect(() => {
    if (!user) return;
    setName(user.name);
    setCity(user.city);
    setAddress(user.address);
    setDiet(user.diet);
    setAllergens(user.allergens);
    setBudget(user.budget);
  }, [user]);

  useEffect(() => {
    setPhoneInput(phone);
  }, [phone]);

  if (!user) return null;

  const cities = meta?.cities.map((c) => c.name) ?? ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
  const availableAllergens = meta?.allergens ?? ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'];
  const initials = user.name
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({
        name: name.trim(),
        city,
        address: address.trim(),
        diet,
        allergens,
        budget,
      });
      setPhone(phoneInput.trim());
      await refreshCart();
      showToast(t('profile.saveChanges'), 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFullAddr.trim().length < 5) return;
    addSavedAddress({
      label: newLabel,
      fullAddress: newFullAddr.trim(),
      landmark: newLandmark.trim() || undefined,
      contactNumber: newContact.trim() || undefined,
      isDefault: true,
    });
    setAddrModalOpen(false);
    setNewFullAddr('');
    setNewLandmark('');
    showToast(t('checkout.saveAddress'), 'success');
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <Card className="flex flex-wrap items-center justify-between gap-4 border-[#FFD2B8] bg-gradient-to-r from-[#FFF4DF] via-white to-[#F8F9FB]">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-[#6FA42A] text-xl font-extrabold text-white shadow-md">
            {initials || 'TG'}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-extrabold text-[#161616]">{user.name}</h1>
              <Badge tone="success">{translateDiet(uiLanguage, user.diet)}</Badge>
              {user.isEval && <Badge tone="accent">{t('login.instantTab')}</Badge>}
            </div>
            <p className="mt-0.5 text-xs text-[#5C636A]">
              {user.email} {phone ? `· ${phone}` : ''}
            </p>
            <p className="mt-0.5 text-xs font-semibold text-[#6FA42A]">
              {t('nav.budgetLine', { city: user.city, budget: formatInr(user.budget) })}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="primary"
            size="sm"
            leftIcon={<Gift className="h-3.5 w-3.5" />}
            onClick={() => setReferOpen(true)}
          >
            Refer &amp; Earn ₹100
          </Button>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Users className="h-3.5 w-3.5" />}
            onClick={() => setGroupOpen(true)}
          >
            {t('profile.startGroupOrder')}
          </Button>
          <Button
            variant="danger"
            size="sm"
            leftIcon={<LogOut className="h-3.5 w-3.5" />}
            onClick={() => void handleLogout()}
          >
            {t('nav.logout')}
          </Button>
        </div>
      </Card>

      <div className="grid grid-cols-3 gap-3">
        {[
          { to: '/assistant', label: t('nav.assistant'), icon: Sparkles },
          { to: '/restaurants', label: t('nav.restaurants'), icon: Compass },
          { to: '/orders', label: t('nav.orders'), icon: Package },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="flex items-center gap-2.5 rounded-2xl border border-[#E6E8EC] bg-white px-4 py-3 text-xs font-extrabold text-[#161616] transition hover:border-[#6FA42A] hover:bg-[#FFF4DF]/50"
            >
              <Icon className="h-4 w-4 text-[#6FA42A]" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <Card className="space-y-4">
            <div className="flex items-center justify-between border-b border-[#F3E8E0] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-[#22A06B]" />
                <h2 className="text-base font-extrabold text-[#161616]">{t('profile.editTitle')}</h2>
              </div>
            </div>

            <form onSubmit={handleSaveProfile} className="space-y-4 text-xs">
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-bold text-[#161616]">{t('signup.fullName')}</span>
                  <input
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#DDE2E8] px-3 text-sm outline-none focus:border-[#6FA42A]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block font-bold text-[#161616]">{t('profile.phoneLocal')}</span>
                  <input
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder="+91 98765 43210"
                    className="h-10 w-full rounded-xl border border-[#DDE2E8] px-3 text-sm outline-none focus:border-[#6FA42A]"
                  />
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block">
                  <span className="mb-1 block font-bold text-[#161616]">{t('login.cityLabel')}</span>
                  <select
                    value={city}
                    onChange={(e) => {
                      const nextCityName = e.target.value;
                      setCity(nextCityName);
                      const nextCityObj = meta?.cities.find((c) => c.name === nextCityName);
                      if (nextCityObj?.defaultAddress) {
                        setAddress(nextCityObj.defaultAddress);
                      }
                    }}
                    className="h-10 w-full rounded-xl border border-[#DDE2E8] bg-white px-3 text-sm outline-none focus:border-[#6FA42A]"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="mb-1 block font-bold text-[#161616]">{t('login.defaultBudget')}</span>
                  <input
                    type="number"
                    min={50}
                    max={100000}
                    value={budget}
                    onChange={(e) => setBudget(Number(e.target.value) || 500)}
                    className="h-10 w-full rounded-xl border border-[#DDE2E8] px-3 text-sm outline-none focus:border-[#6FA42A]"
                  />
                </label>
              </div>

              <label className="block">
                <span className="mb-1 block font-bold text-[#161616]">{t('profile.primaryAddress')}</span>
                <input
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="h-10 w-full rounded-xl border border-[#DDE2E8] px-3 text-sm outline-none focus:border-[#6FA42A]"
                />
              </label>

              <div>
                <span className="mb-1.5 block font-bold text-[#161616]">{t('signup.dietPreference')}</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DIET_VALUES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDiet(d)}
                      className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
                        diet === d
                          ? 'border-[#6FA42A] bg-[#FFF4DF] text-[#6FA42A]'
                          : 'border-[#DDE2E8] bg-white text-[#161616]'
                      }`}
                    >
                      {translateDiet(uiLanguage, d)}
                    </button>
                  ))}
                </div>
              </div>

              <AllergenSelector
                label={t('profile.blockedAllergens')}
                selected={allergens}
                onChange={setAllergens}
                presets={availableAllergens}
                uiLanguage={uiLanguage}
              />

              <Button type="submit" loading={saving} size="md">
                {t('profile.saveChanges')}
              </Button>
            </form>
          </Card>

          <Card className="space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-[#6FA42A]" />
                <h2 className="text-base font-extrabold text-[#161616]">{t('profile.savedAddresses')}</h2>
              </div>
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-3.5 w-3.5" />}
                onClick={() => setAddrModalOpen(true)}
              >
                {t('profile.addAddress')}
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              {savedAddresses.map((addr) => {
                const Icon = addr.label === 'Home' ? Home : addr.label === 'Work' ? Briefcase : MapPin;
                return (
                  <div
                    key={addr.id}
                    className={`rounded-2xl border p-3.5 text-xs ${
                      addr.isDefault ? 'border-[#6FA42A] bg-[#FFF4DF]/50' : 'border-[#E6E8EC] bg-[#F8F9FB]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 font-extrabold text-[#161616]">
                        <Icon className="h-3.5 w-3.5 text-[#6FA42A]" />
                        {translateAddressLabel(uiLanguage, addr.label)}
                      </span>
                      {addr.isDefault ? (
                        <Badge tone="primary">{t('common.default')}</Badge>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDefaultAddress(addr.id)}
                          className="font-bold text-[#6FA42A] hover:underline"
                        >
                          {t('common.setDefault')}
                        </button>
                      )}
                    </div>
                    <p className="mt-1.5 text-[#161616]">{addr.fullAddress}</p>
                    {addr.landmark && <p className="mt-0.5 text-[11px] text-[#5C636A]">{addr.landmark}</p>}
                    <div className="mt-2.5 flex justify-end">
                      {savedAddresses.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeSavedAddress(addr.id)}
                          className="inline-flex items-center gap-1 text-[11px] font-bold text-[#5C636A] hover:text-[#E5484D]"
                        >
                          <Trash2 className="h-3 w-3" />
                          {t('common.delete')}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="space-y-3">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-[#6FA42A]" />
              <h2 className="text-base font-extrabold text-[#161616]">{t('profile.paymentMethodsTitle')}</h2>
            </div>
            <div className="flex flex-wrap gap-2">
              {[
                `UPI · twiggy.demo@upi`,
                t('payment.codLabel'),
                t('payment.cardLabel'),
                t('payment.pluxeeLabel'),
              ].map((pm) => (
                <Badge key={pm} tone="accent">
                  {pm}
                </Badge>
              ))}
            </div>
          </Card>
        </div>

        <div className="lg:col-span-5">
          <Card padding="none" className="overflow-hidden">
            <div className="flex items-center gap-2 border-b border-[#F3E8E0] bg-[#F8F9FB] px-5 py-4">
              <Terminal className="h-4 w-4 text-[#6FA42A]" />
              <div>
                <h2 className="text-sm font-extrabold text-[#161616]">{t('profile.connectMcpTitle')}</h2>
                <p className="text-[11px] text-[#5C636A]">{t('profile.connectMcpSub')}</p>
              </div>
            </div>
            <ConnectAssistantPanel publicBaseUrl={meta?.publicBaseUrl ?? 'http://localhost:3000'} />
          </Card>
        </div>
      </div>

      <Modal open={addrModalOpen} onClose={() => setAddrModalOpen(false)} title={t('checkout.addAddrTitle')}>
        <form onSubmit={handleAddAddress} className="space-y-3 text-xs">
          <div className="flex gap-2">
            {(['Home', 'Work', 'Other'] as const).map((lbl) => (
              <button
                key={lbl}
                type="button"
                onClick={() => setNewLabel(lbl)}
                className={`rounded-xl border px-3.5 py-2 font-bold ${
                  newLabel === lbl ? 'border-[#6FA42A] bg-[#FFF4DF] text-[#6FA42A]' : 'border-[#DDE2E8]'
                }`}
              >
                {translateAddressLabel(uiLanguage, lbl)}
              </button>
            ))}
          </div>
          <textarea
            required
            rows={2}
            value={newFullAddr}
            onChange={(e) => setNewFullAddr(e.target.value)}
            placeholder={t('checkout.fullAddress')}
            className="w-full rounded-xl border border-[#DDE2E8] p-3 text-sm outline-none focus:border-[#6FA42A]"
          />
          <input
            value={newLandmark}
            onChange={(e) => setNewLandmark(e.target.value)}
            placeholder={t('checkout.landmark')}
            className="h-10 w-full rounded-xl border border-[#DDE2E8] px-3 text-sm outline-none focus:border-[#6FA42A]"
          />
          <input
            value={newContact}
            onChange={(e) => setNewContact(e.target.value)}
            placeholder={t('checkout.contactNumber')}
            className="h-10 w-full rounded-xl border border-[#DDE2E8] px-3 text-sm outline-none focus:border-[#6FA42A]"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => setAddrModalOpen(false)}>
              {t('common.cancel')}
            </Button>
            <Button type="submit" variant="primary" size="sm">
              {t('common.save')}
            </Button>
          </div>
        </form>
      </Modal>

      {groupOpen && (
        <GroupOrderModal
          user={user}
          onLoadedToCart={() => {
            void refreshCart();
            showToast(t('nav.cart'), 'success');
            navigate('/assistant');
          }}
          onClose={() => setGroupOpen(false)}
        />
      )}

      <ReferAndEarnModal open={referOpen} onClose={() => setReferOpen(false)} />
    </div>
  );
}
