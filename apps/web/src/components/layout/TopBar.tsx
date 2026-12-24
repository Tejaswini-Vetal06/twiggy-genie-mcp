import { useState } from 'react';
import { Bell, ChevronDown, Globe, MapPin, Search, ShoppingCart, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useChat, useI18n } from '../../context/ChatContext';
import { LANGUAGE_LIST, translateOrderStatus } from '../../i18n';
import type { PrimaryLanguage } from '../../i18n/translations';
import { GenieLogo } from '../GenieLogo';

export function TopBar() {
  const { user } = useAuth();
  const { cart } = useCart();
  const { orders } = useChat();
  const { uiLanguage, setUiLanguage, t } = useI18n();
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);

  const recentAlerts = orders.slice(0, 4);
  const activeCount = orders.filter((o) =>
    ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY'].includes(o.status),
  ).length;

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
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-[#F0E3DA] bg-white/95 px-4 py-3 backdrop-blur-md sm:px-6">
      {/* Mobile Logo */}
      <Link to="/home" className="flex shrink-0 items-center gap-2 lg:hidden">
        <GenieLogo size={34} className="rounded-xl shadow-xs" />
      </Link>

      {/* Delivery Location */}
      <Link
        to="/profile"
        className="hidden max-w-[230px] shrink-0 items-center gap-2 rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] px-3 py-1.5 text-left transition hover:border-[#FFD2B8] sm:flex"
        title={user?.address}
      >
        <MapPin className="h-4 w-4 shrink-0 text-[#FF6B2C]" />
        <div className="min-w-0">
          <div className="flex items-center gap-1 text-xs font-extrabold text-[#242424]">
            <span>{user?.city ?? 'Bengaluru'}</span>
            <ChevronDown className="h-3 w-3 text-[#777777]" />
          </div>
          <div className="truncate text-[10.5px] text-[#777777]">{user?.address}</div>
        </div>
      </Link>

      {/* Search Bar */}
      <form onSubmit={handleSearchSubmit} className="relative min-w-0 flex-1">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('topbar.searchPlaceholder')}
          className="h-10 w-full rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] pl-10 pr-4 text-xs font-medium text-[#242424] outline-none transition placeholder:text-[#9E948C] focus:border-[#FF6B2C] focus:bg-white sm:text-sm"
        />
      </form>

      {/* Quick Actions */}
      <div className="flex shrink-0 items-center gap-2">
        {/* Global UI Language Switcher */}
        <label
          title={t('topbar.uiLanguage')}
          className="inline-flex h-10 items-center gap-1 rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] px-2.5 text-xs font-extrabold text-[#242424] transition hover:border-[#FF6B2C]"
        >
          <Globe className="h-3.5 w-3.5 shrink-0 text-[#FF6B2C]" />
          <select
            aria-label={t('topbar.uiLanguage')}
            value={uiLanguage}
            onChange={(e) => setUiLanguage(e.target.value as PrimaryLanguage)}
            className="bg-transparent text-xs font-extrabold text-[#242424] outline-none"
          >
            {LANGUAGE_LIST.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>

        <Link
          to="/assistant"
          className="hidden items-center gap-1.5 rounded-xl bg-[#FFF1E8] px-3 py-2 text-xs font-extrabold text-[#FF6B2C] transition hover:bg-[#FFD2B8]/70 md:inline-flex"
        >
          <Sparkles className="h-3.5 w-3.5" />
          {t('common.askTwiggy')}
        </Link>

        {/* Cart shortcut */}
        <Link
          to="/cart"
          aria-label={t('nav.cart')}
          className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#F0E3DA] bg-white text-[#242424] transition hover:border-[#FF6B2C] hover:text-[#FF6B2C]"
        >
          <ShoppingCart className="h-4 w-4" />
          {cart && cart.itemCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#FF6B2C] px-1 text-[10px] font-extrabold text-white">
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
            className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-[#F0E3DA] bg-white text-[#242424] transition hover:border-[#FF6B2C] hover:text-[#FF6B2C]"
          >
            <Bell className="h-4 w-4" />
            {activeCount > 0 && (
              <span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#FF6B2C]" />
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-72 overflow-hidden rounded-2xl border border-[#F0E3DA] bg-white shadow-xl">
              <div className="flex items-center justify-between border-b border-[#F3E8E0] bg-[#FFFDFC] px-4 py-2.5">
                <span className="text-xs font-extrabold text-[#242424]">{t('topbar.notifications')}</span>
                <Link
                  to="/settings"
                  onClick={() => setNotifOpen(false)}
                  className="text-[11px] font-bold text-[#FF6B2C] hover:underline"
                >
                  {t('topbar.preferences')}
                </Link>
              </div>
              <div className="max-h-64 divide-y divide-[#F5ECE4] overflow-y-auto">
                {recentAlerts.length === 0 ? (
                  <div className="px-4 py-6 text-center text-xs text-[#777777]">{t('topbar.noAlerts')}</div>
                ) : (
                  recentAlerts.map((ord) => (
                    <Link
                      key={ord.id}
                      to={`/orders/${ord.id}`}
                      onClick={() => setNotifOpen(false)}
                      className="block px-4 py-2.5 text-xs hover:bg-[#FFF1E8]/50"
                    >
                      <div className="flex items-center justify-between font-bold text-[#242424]">
                        <span>{ord.id}</span>
                        <span className="text-[#FF6B2C]">{translateOrderStatus(uiLanguage, ord.status)}</span>
                      </div>
                      <p className="mt-0.5 truncate text-[11px] text-[#777777]">
                        {ord.restaurantNames.join(', ')} · ₹{ord.total}
                      </p>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Profile */}
        <Link
          to="/profile"
          title={user?.name}
          className="flex h-10 items-center gap-2 rounded-xl border border-[#F0E3DA] bg-[#FFF1E8] px-2.5 text-xs font-extrabold text-[#242424] transition hover:border-[#FF6B2C]"
        >
          <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-[#FF6B2C] text-[10px] font-extrabold text-white">
            {initials || 'TG'}
          </span>
          <span className="hidden max-w-[90px] truncate xl:inline">{user?.name.split(' ')[0]}</span>
        </Link>
      </div>
    </header>
  );
}
