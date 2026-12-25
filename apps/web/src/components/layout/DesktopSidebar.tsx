import {
  Compass,
  Heart,
  Home,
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
    { to: '/assistant', label: t('nav.assistant'), icon: Sparkles, highlight: true },
    { to: '/restaurants', label: t('nav.restaurants'), icon: Compass },
    { to: '/cart', label: t('nav.cart'), icon: ShoppingCart, badge: cart?.itemCount || 0 },
    { to: '/orders', label: t('nav.orders'), icon: Package, badge: activeOrderCount },
    { to: '/favourites', label: t('nav.favourites'), icon: Heart, badge: favCount },
    { to: '/profile', label: t('nav.profile'), icon: User },
    { to: '/settings', label: t('nav.settings'), icon: Settings },
    { to: '/home', label: t('nav.home'), icon: Home },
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
    <aside className="hidden w-[238px] shrink-0 flex-col border-r border-[#F0E3DA] bg-[#FFFBF7] lg:flex">
      {/* Brand Header */}
      <NavLink
        to="/assistant"
        className="flex items-center gap-3 border-b border-[#F3E8E0] px-4 py-4 transition hover:bg-white"
      >
        <GenieLogo size={38} className="shrink-0 rounded-xl shadow-xs" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold tracking-tight text-[#242424]">{t('brand.name')}</div>
          <div className="truncate text-[11px] font-semibold text-[#FF6B2C]">{t('brand.tagline')}</div>
        </div>
      </NavLink>

      {/* Primary Navigation */}
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3.5" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                  isActive
                    ? 'border border-[#FFD2B8] bg-[#FFF1E8] text-[#FF6B2C] shadow-2xs'
                    : 'text-[#242424] hover:bg-white hover:text-[#FF6B2C]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? 'text-[#FF6B2C]' : 'text-[#777777] group-hover:text-[#FF6B2C]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                        isActive ? 'bg-[#FF6B2C] text-white' : 'bg-[#FFF1E8] text-[#FF6B2C]'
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

      {/* User Card + Guardrail Badges (matching reference layout) */}
      {user && (
        <div className="space-y-2.5 border-t border-[#F3E8E0] p-3">
          <div className="rounded-2xl border border-[#F0E3DA] bg-white p-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#FF6B2C] to-[#FF8A54] text-xs font-extrabold text-white">
                {initials || 'TG'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-[#242424]">{user.name}</div>
                <div className="truncate text-[11px] font-medium text-[#777777]">{user.city}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] py-1.5 text-xs font-bold text-[#242424] transition hover:border-[#E5484D] hover:bg-[#FDEEEE] hover:text-[#E5484D]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('nav.logout')}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 px-0.5">
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#C5ECD9] bg-[#EAF8F1] px-2 py-0.5 text-[10px] font-extrabold text-[#1E7E53]">
              <ShieldCheck className="h-3 w-3" />
              {t('nav.guardrailsActive')}
            </span>
            <span className="rounded-lg border border-[#C5ECD9] bg-[#EAF8F1] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#1E7E53]">
              {translateDiet(uiLanguage, user.diet)}
            </span>
            {user.allergens.slice(0, 2).map((a) => (
              <span
                key={a}
                className="rounded-lg border border-[#FFD2B8] bg-[#FFF1E8] px-2 py-0.5 text-[10px] font-bold text-[#C2410C]"
              >
                No {translateAllergen(uiLanguage, a)}
              </span>
            ))}
            <span className="rounded-lg border border-[#FDE2AD] bg-[#FFF7E6] px-2 py-0.5 text-[10px] font-bold text-[#B45309]">
              Budget: {formatInr(user.budget)}
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
