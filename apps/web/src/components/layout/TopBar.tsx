import { useState } from 'react';
import {
  Bell,
  Cloud,
  CloudRain,
  Globe,
  MapPin,
  Search,
  ShoppingCart,
  Sun,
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

const DEFAULT_CITIES = ['Mumbai', 'Delhi', 'Bengaluru', 'Pune', 'Chennai', 'Hyderabad'];

export function TopBar() {
  const { user, meta, updateProfile } = useAuth();
  const { cart, refreshCart } = useCart();
  const { orders, suggestions, sendMessage } = useChat();
  const { uiLanguage, setUiLanguage, t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const [switchingCity, setSwitchingCity] = useState(false);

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

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/restaurants?query=${encodeURIComponent(q)}` : '/restaurants');
  };

  const initials = (user?.name ?? 'TG')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <header className="pt-safe sticky top-0 z-30 flex items-center gap-2 border-b border-[#E2E8F0] bg-white/95 px-3 py-2.5 backdrop-blur-md sm:px-5">
      {/* Mobile Logo */}
      <Link to="/assistant" className="flex shrink-0 items-center gap-2 lg:hidden">
        <GenieLogo size={34} className="rounded-xl shadow-xs" />
      </Link>

      {/* 6-City Quick Switcher (Defaults to English) */}
      <label
        title={user?.address}
        className="flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#0F172A] transition hover:border-[#CBD5E1]"
      >
        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
        <select
          aria-label="Select City"
          disabled={switchingCity}
          value={user?.city ?? 'Hyderabad'}
          onChange={(e) => void handleCityChange(e.target.value)}
          className="max-w-[138px] cursor-pointer bg-transparent text-xs font-extrabold text-[#0F172A] outline-none sm:max-w-[190px]"
        >
          {cities.map((c) => (
            <option key={c} value={c}>
              {c} (Default: English)
            </option>
          ))}
        </select>
      </label>

      {/* Quick 6-City Strip (Desktop 2xl) */}
      <div className="hidden items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2 py-1 text-[11px] font-semibold text-[#64748B] 2xl:flex">
        {cities.map((c, idx) => (
          <span key={c} className="inline-flex items-center">
            {idx > 0 && <span className="mx-1 text-[#CBD5E1]">·</span>}
            <button
              type="button"
              disabled={switchingCity}
              onClick={() => void handleCityChange(c)}
              className={`rounded px-1 py-0.5 transition ${
                user?.city === c ? 'font-extrabold text-[#EA580C]' : 'hover:text-[#0F172A]'
              }`}
            >
              {c}
            </button>
          </span>
        ))}
      </div>

      {/* Live City Weather Pill (Detected per City via Open-Meteo) */}
      {weather && (
        <button
          type="button"
          onClick={() => {
            navigate('/assistant');
            void sendMessage(
              `Suggest something great for ${weather.temperatureC}°C ${weather.condition.toLowerCase()} weather in ${user?.city ?? 'my city'}`,
            );
          }}
          title={`${suggestions?.headline ?? ''} (${weather.source === 'open-meteo' ? 'Live Open-Meteo weather' : 'Estimated'}) — Click for weather-matched dishes`}
          className="hidden min-h-[40px] shrink-0 items-center gap-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5 text-xs font-bold text-[#0F172A] transition hover:border-[#EA580C] hover:bg-[#FFEDD5]/50 md:inline-flex"
        >
          <WeatherIcon
            className={`h-3.5 w-3.5 shrink-0 ${
              weather.isRainy ? 'text-sky-600' : weather.isHot ? 'text-[#EA580C]' : 'text-[#D97706]'
            }`}
          />
          <span className="font-extrabold">{weather.temperatureC}°C</span>
          <span className="hidden text-[11px] font-medium text-[#475569] xl:inline">{weather.condition}</span>
        </button>
      )}

      {/* Global Search Bar */}
      <form onSubmit={handleSearchSubmit} className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('topbar.searchPlaceholder')}
          className="h-10 w-full rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] pl-9 pr-3 text-xs font-medium text-[#0F172A] outline-none transition placeholder:text-[#64748B] focus:border-[#EA580C] focus:bg-white sm:text-sm"
        />
      </form>

      {/* Quick Actions */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {/* MCP Server Connected Emerald Pill */}
        <Link
          to="/profile"
          title="Remote Streamable HTTP MCP Server connected at /mcp — click to manage MCP tokens"
          className="hidden min-h-[40px] items-center gap-1.5 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-2.5 py-1.5 text-[11.5px] font-extrabold text-[#15803D] transition hover:bg-[#BBF7D0]/80 md:inline-flex"
        >
          <Wifi className="h-3.5 w-3.5 shrink-0 text-[#16A34A]" />
          <span className="hidden lg:inline">MCP Server: Connected</span>
          <span className="lg:hidden">MCP Live</span>
        </Link>

        {/* Global UI Language Switcher */}
        <label
          title={t('topbar.uiLanguage')}
          className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2 text-xs font-extrabold text-[#0F172A] transition hover:border-[#EA580C]"
        >
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#EA580C]" />
          <select
            aria-label={t('topbar.uiLanguage')}
            value={uiLanguage}
            onChange={(e) => setUiLanguage(e.target.value as PrimaryLanguage)}
            className="bg-transparent text-xs font-extrabold text-[#0F172A] outline-none"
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
          to="/cart"
          aria-label={t('nav.cart')}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#EA580C] hover:text-[#EA580C]"
        >
          <ShoppingCart className="h-4 w-4" />
          {cart && cart.itemCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EA580C] px-1 text-[10px] font-extrabold text-white shadow-xs">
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
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#E2E8F0] bg-white text-[#0F172A] transition hover:border-[#EA580C] hover:text-[#EA580C]"
          >
            <Bell className="h-4 w-4" />
            {activeCount > 0 && (
              <span className="absolute right-1.5 top-1.5 h-2 w-2 rounded-full bg-[#EA580C]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 rounded-2xl border border-[#E2E8F0] bg-white p-3 shadow-xl">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-extrabold text-[#0F172A]">{t('topbar.recentUpdates')}</span>
                <button
                  type="button"
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] font-bold text-[#64748B] hover:text-[#0F172A]"
                >
                  {t('common.close')}
                </button>
              </div>
              {recentAlerts.length === 0 ? (
                <p className="py-4 text-center text-xs text-[#64748B]">{t('topbar.noOrderUpdates')}</p>
              ) : (
                <div className="space-y-2">
                  {recentAlerts.map((ord) => (
                    <Link
                      key={ord.id}
                      to={`/orders/${ord.id}`}
                      onClick={() => setNotifOpen(false)}
                      className="block rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs transition hover:border-[#EA580C]"
                    >
                      <div className="flex items-center justify-between font-bold text-[#0F172A]">
                        <span className="font-mono">{ord.id}</span>
                        <span className="text-[10px] font-extrabold text-[#EA580C]">
                          {translateOrderStatus(uiLanguage, ord.status)}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#475569]">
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
          className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#EA580C] to-[#F97316] text-xs font-extrabold text-white shadow-xs transition hover:opacity-95"
        >
          {initials || 'TG'}
        </Link>
      </div>
    </header>
  );
}
