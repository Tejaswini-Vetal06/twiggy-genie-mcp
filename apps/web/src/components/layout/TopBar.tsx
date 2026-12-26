import { useEffect, useState } from 'react';
import {
  Bell,
  Cloud,
  CloudRain,
  Gift,
  Globe,
  MapPin,
  ShoppingCart,
  Sun,
  Users,
  Wifi,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useChat, useI18n } from '../../context/ChatContext';
import { useToast } from '../../context/ToastContext';
import { LANGUAGE_LIST, translateOrderStatus } from '../../i18n';
import type { PrimaryLanguage } from '../../i18n/translations';
import { GenieLogo } from '../GenieLogo';
import { GroupOrderModal } from '../GroupOrderModal';
import { ReferAndEarnModal } from '../ReferAndEarnModal';

const DEFAULT_CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Pune', 'Chennai', 'Hyderabad'];

export function TopBar() {
  const { user, meta, updateProfile } = useAuth();
  const { cart, refreshCart } = useCart();
  const { orders, suggestions, sendMessage } = useChat();
  const { uiLanguage, setUiLanguage, t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [notifOpen, setNotifOpen] = useState(false);
  const [groupOpen, setGroupOpen] = useState(false);
  const [referOpen, setReferOpen] = useState(false);
  const [pendingGroupCode, setPendingGroupCode] = useState<string | null>(null);
  const [switchingCity, setSwitchingCity] = useState(false);

  useEffect(() => {
    if (!user) return;
    const pending = sessionStorage.getItem('twiggy_pending_group');
    if (pending) {
      sessionStorage.removeItem('twiggy_pending_group');
      setPendingGroupCode(pending);
      setGroupOpen(true);
    }
  }, [user]);

  const cities = meta?.cities.map((c) => c.name) ?? DEFAULT_CITIES;
  const recentAlerts = orders.slice(0, 4);
  const activeCount = orders.filter((o) =>
    ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'].includes(o.status),
  ).length;

  const weather = suggestions?.weather;
  const WeatherIcon = weather?.isRainy ? CloudRain : weather?.isHot || weather?.condition === 'Clear' ? Sun : Cloud;

  const handleCityChange = async (nextCity: string) => {
    if (!user || nextCity === user.city) return;
    setSwitchingCity(true);
    try {
      await updateProfile({ city: nextCity });
      await refreshCart();
      showToast(`Switched city to ${nextCity} — weather & restaurants updated`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to switch city', 'error');
    } finally {
      setSwitchingCity(false);
    }
  };

  const initials = (user?.name ?? 'TG')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header className="pt-safe sticky top-0 z-30 flex min-w-0 items-center gap-1.5 border-b border-[#E6E8EC] bg-white/95 px-2.5 py-2.5 backdrop-blur-md sm:gap-2 sm:px-5">
      {/* Mobile Logo */}
      <Link to="/assistant" className="flex shrink-0 items-center gap-2 lg:hidden">
        <GenieLogo size={32} className="rounded-xl shadow-xs sm:h-[34px] sm:w-[34px]" />
      </Link>

      {/* 6-City Quick Switcher */}
      <label
        title={user?.address}
        className="flex min-h-[36px] min-w-0 shrink items-center gap-1 rounded-full border border-[#E6E8EC] bg-[#F8F9FB] px-2 py-1 text-xs font-bold text-[#161616] transition hover:border-[#F7A623] sm:min-h-[38px] sm:gap-1.5 sm:px-3 sm:py-1.5"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F7A623]" />
        <select
          aria-label="Select City"
          disabled={switchingCity}
          value={user?.city ?? 'Hyderabad'}
          onChange={(e) => void handleCityChange(e.target.value)}
          className="w-full min-w-0 max-w-[88px] cursor-pointer truncate bg-transparent text-xs font-extrabold text-[#161616] outline-none sm:max-w-[165px]"
        >
          {cities.map((c) => (
            <option key={c} value={c}>
              {t('topbar.cityDefault', { city: c })}
            </option>
          ))}
        </select>
      </label>

      {/* Live City Weather Pill */}
      {weather && (
        <button
          type="button"
          onClick={() => {
            navigate('/assistant');
            void sendMessage(
              `Suggest something great for ${weather.temperatureC}°C ${weather.condition.toLowerCase()} weather in ${user?.city ?? 'my city'}`,
            );
          }}
          title={`${suggestions?.headline ?? ''} — Click for weather-matched dishes`}
          className="hidden min-h-[38px] shrink-0 items-center gap-1.5 rounded-full border border-[#F5CD7D] bg-[#FFF4DF] px-3 py-1.5 text-xs font-bold text-[#161616] transition hover:bg-[#FDE1A9] md:inline-flex"
        >
          <WeatherIcon
            className={`h-3.5 w-3.5 shrink-0 ${
              weather.isRainy ? 'text-sky-700' : 'text-[#D9820B]'
            }`}
          />
          <span className="font-extrabold">{weather.temperatureC}°C</span>
          <span className="hidden text-[11px] font-medium text-[#5C636A] xl:inline">{weather.condition}</span>
        </button>
      )}

      <div className="min-w-0 flex-1" />

      {/* Quick Actions */}
      <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 lg:gap-2">
        {/* Group Order Button */}
        <button
          type="button"
          onClick={() => {
            setPendingGroupCode(null);
            setGroupOpen(true);
          }}
          title="Start or join a live Group Order with friends"
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#F5CD7D] bg-[#FFF4DF] px-2.5 py-1.5 text-[11.5px] font-extrabold text-[#925206] transition hover:border-[#F7A623] hover:bg-[#FDE1A9] sm:min-h-[38px] sm:px-3"
        >
          <Users className="h-3.5 w-3.5 shrink-0 text-[#D9820B]" />
          <span className="hidden lg:inline">{t('topbar.groupOrder')}</span>
        </button>

        {/* Refer & Earn Button */}
        <button
          type="button"
          onClick={() => setReferOpen(true)}
          title={t('topbar.referEarn')}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#C6E49A] bg-[#F1F9E4] px-2.5 py-1.5 text-[11.5px] font-extrabold text-[#3E6816] transition hover:border-[#8CC63F] hover:bg-[#E1F3C6] sm:min-h-[38px] sm:px-3"
        >
          <Gift className="h-3.5 w-3.5 shrink-0 text-[#5F9920]" />
          <span className="hidden xl:inline">{t('topbar.referEarn')}</span>
        </button>

        {/* MCP Server Connected Badge */}
        <Link
          to="/profile"
          title="Remote Streamable HTTP MCP Server connected at /mcp — click to manage MCP tokens"
          className="hidden min-h-[38px] items-center gap-1.5 rounded-full border border-[#C6E49A] bg-[#F1F9E4] px-2.5 py-1.5 text-[11.5px] font-extrabold text-[#3E6816] transition hover:bg-[#E1F3C6] md:inline-flex lg:px-3"
        >
          <Wifi className="h-3.5 w-3.5 shrink-0 text-[#76AD2E]" />
          <span className="hidden xl:inline">{t('topbar.mcpConnected')}</span>
          <span className="xl:hidden">{t('topbar.mcpLive')}</span>
        </Link>

        {/* Global UI + AI Language Switcher */}
        <label
          title={t('topbar.uiLanguage')}
          className="inline-flex h-[36px] items-center gap-1 rounded-full border border-[#E6E8EC] bg-[#F8F9FB] px-2 text-xs font-extrabold text-[#161616] transition hover:border-[#8CC63F] sm:h-[38px] sm:px-2.5"
        >
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#76AD2E]" />
          <select
            aria-label={t('topbar.uiLanguage')}
            value={uiLanguage}
            onChange={(e) => setUiLanguage(e.target.value as PrimaryLanguage)}
            className="max-w-[72px] bg-transparent text-xs font-extrabold text-[#161616] outline-none sm:max-w-none"
          >
            {LANGUAGE_LIST.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>

        {/* Cart shortcut */}
        <Link
          to="/assistant"
          aria-label={t('nav.cart')}
          className="relative hidden h-[38px] w-[38px] items-center justify-center rounded-full border border-[#E6E8EC] bg-white text-[#161616] transition hover:border-[#8CC63F] hover:text-[#5F9920] sm:flex"
        >
          <ShoppingCart className="h-4 w-4" />
          {cart && cart.itemCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#8CC63F] px-1 text-[10px] font-black text-[#161616] shadow-xs">
              {cart.itemCount}
            </span>
          )}
        </Link>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            aria-label={t('topbar.notifications')}
            onClick={() => setNotifOpen((v) => !v)}
            className="relative flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[#E6E8EC] bg-white text-[#161616] transition hover:border-[#F7A623]"
          >
            <Bell className="h-4 w-4" />
            {activeCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#F7A623]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E6E8EC] bg-white p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#161616]">{t('topbar.recentUpdates')}</span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] font-bold text-[#5C636A] hover:text-[#161616]"
                >
                  {t('common.close')}
                </button>
              </div>
              {recentAlerts.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#5C636A]">{t('topbar.noOrderUpdates')}</p>
              ) : (
                <div className="space-y-2">
                  {recentAlerts.map((ord) => (
                    <Link
                      key={ord.id}
                      to={`/orders/${ord.id}`}
                      onClick={() => setNotifOpen(false)}
                      className="block rounded-xl border border-[#E6E8EC] bg-[#F8F9FB] p-2.5 text-xs transition hover:border-[#8CC63F]"
                    >
                      <div className="flex items-center justify-between font-bold text-[#161616]">
                        <span className="font-mono">{ord.id}</span>
                        <span className="text-[10px] font-extrabold text-[#5F9920]">
                          {translateOrderStatus(uiLanguage, ord.status)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#5C636A]">
                        {ord.restaurantNames.join(', ')} · ₹{ord.total}
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* User Avatar */}
        <Link
          to="/profile"
          title={user?.name ?? t('nav.profile')}
          className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-gradient-to-br from-[#F7A623] to-[#FFB83D] text-xs font-black text-[#161616] shadow-xs transition hover:brightness-95"
        >
          {initials || 'TG'}
        </Link>
      </div>

      {groupOpen && (
        <GroupOrderModal
          user={user}
          initialCode={pendingGroupCode}
          onLoadedToCart={() => {
            void refreshCart();
            showToast('Group order loaded into your cart!', 'success');
            navigate('/assistant');
          }}
          onClose={() => {
            setGroupOpen(false);
            setPendingGroupCode(null);
          }}
        />
      )}

      <ReferAndEarnModal open={referOpen} onClose={() => setReferOpen(false)} />
    </header>
  );
}
