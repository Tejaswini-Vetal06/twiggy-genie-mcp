import {
  Compass,
  Heart,
  LogOut,
  Package,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  User,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useChat, useI18n } from '../../context/ChatContext';
import { usePreferences } from '../../context/PreferencesContext';
import { translateAllergen, translateDiet } from '../../i18n';
import { formatInr } from '../../utils/format';
import { GenieLogo } from '../GenieLogo';

const ACTIVE_ORDER_STATUSES = new Set(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']);

export function DesktopSidebar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const { orders } = useChat();
  const { uiLanguage, t } = useI18n();
  const { favouriteRestaurants, favouriteDishes } = usePreferences();
  const navigate = useNavigate();

  const activeOrderCount = orders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status)).length;
  const favCount = favouriteRestaurants.length + favouriteDishes.length;

  const navItems = [
    { to: '/assistant', label: t('nav.assistant'), icon: Sparkles },
    { to: '/restaurants', label: t('nav.restaurants'), icon: Compass },
    { to: '/cart', label: t('nav.cart'), icon: ShoppingCart, badge: cart?.itemCount || 0 },
    { to: '/orders', label: t('nav.orders'), icon: Package, badge: activeOrderCount },
    { to: '/favourites', label: t('nav.favourites'), icon: Heart, badge: favCount },
    { to: '/profile', label: t('nav.profile'), icon: User },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = (user?.name ?? 'TG')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  return (
    <aside className="hidden w-[248px] shrink-0 flex-col border-r border-white/[0.08] bg-[#111526] text-[#F8FAFC] lg:flex">
      {/* Brand Header */}
      <NavLink
        to="/assistant"
        className="flex items-center gap-3 border-b border-white/[0.08] px-4 py-4 transition hover:bg-[#181D33]"
      >
        <GenieLogo size={38} className="shrink-0 rounded-xl shadow-sm ring-1 ring-white/10" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold tracking-tight text-white">{t('brand.name')}</div>
          <div className="truncate text-[11px] font-semibold text-[#FB923C]">{t('brand.tagline')}</div>
        </div>
      </NavLink>

      {/* Primary Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group flex min-h-[44px] items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                  isActive
                    ? 'bg-[#EA580C] text-white shadow-[0_6px_18px_rgba(234,88,12,0.35)]'
                    : 'text-[#CBD5E1] hover:bg-[#181D33] hover:text-white'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? 'text-white' : 'text-[#94A3B8] group-hover:text-[#FB923C]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                        isActive ? 'bg-white text-[#EA580C]' : 'bg-[#EA580C] text-white'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Sidebar Footer: User Card + Logout + Compact Guardrails Pills */}
      {user && (
        <div className="space-y-2.5 border-t border-white/[0.08] bg-[#0D1120]/70 p-3">
          <div className="rounded-2xl border border-white/[0.08] bg-[#181D33] p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#EA580C] to-[#F97316] text-xs font-extrabold text-white ring-2 ring-white/10">
                {initials || 'TG'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-white">{user.name}</div>
                <div className="truncate text-[11px] font-medium text-[#94A3B8]">{user.city}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-white/[0.1] bg-[#111526] py-1.5 text-xs font-bold text-[#E2E8F0] transition hover:border-[#DC2626]/60 hover:bg-[#DC2626]/15 hover:text-[#FCA5A5]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('nav.logout')}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 px-0.5">
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#16A34A]/35 bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-extrabold text-[#15803D]">
              <ShieldCheck className="h-3 w-3" />
              {t('nav.guardrailsActive')}
            </span>
            <span className="rounded-lg border border-[#16A34A]/35 bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#15803D]">
              {translateDiet(uiLanguage, user.diet)}
            </span>
            {user.allergens.slice(0, 2).map((a) => (
              <span
                key={a}
                className="rounded-lg border border-[#D97706]/35 bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#B45309]"
              >
                No {translateAllergen(uiLanguage, a)}
              </span>
            ))}
            <span className="rounded-lg border border-[#D97706]/35 bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-extrabold text-[#B45309]">
              Budget: {formatInr(user.budget)}
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
