import {
  Compass,
  Gift,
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
    { to: '/rewards', label: 'Group & Rewards', icon: Gift },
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
    <aside className="hidden w-[252px] shrink-0 flex-col border-r border-[#E7D2B9] bg-[#F6E9D7] text-[#2C1A10] lg:flex">
      {/* Heritage Brand Header */}
      <NavLink
        to="/assistant"
        className="flex items-center gap-3 border-b border-[#E7D2B9] px-4 py-4 transition hover:bg-[#EFE0CB]/60"
      >
        <GenieLogo size={38} className="shrink-0 rounded-xl shadow-xs ring-1 ring-[#D96B1B]/20" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold tracking-tight text-[#2C1A10]">{t('brand.name')}</div>
          <div className="truncate text-[11px] font-semibold text-[#B85612]">{t('brand.tagline')}</div>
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
                    ? 'bg-[#D96B1B] text-white shadow-[0_6px_16px_rgba(217,107,27,0.3)]'
                    : 'text-[#5A3F2E] hover:bg-[#EFE0CB] hover:text-[#2C1A10]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? 'text-white' : 'text-[#8F7360] group-hover:text-[#D96B1B]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                        isActive ? 'bg-white text-[#D96B1B]' : 'bg-[#D96B1B] text-white'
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

      {/* Sidebar Footer: Warm Ivory User Card + Logout + Guardrails Pills */}
      {user && (
        <div className="space-y-2.5 border-t border-[#E7D2B9] bg-[#F1E1CB]/80 p-3">
          <div className="rounded-2xl border border-[#E7D2B9] bg-[#FFFBF5] p-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#D96B1B] to-[#E98A3A] text-xs font-extrabold text-white ring-2 ring-[#FCE7CF]">
                {initials || 'TG'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-[#2C1A10]">{user.name}</div>
                <div className="truncate text-[11px] font-medium text-[#6F5442]">{user.city}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-2.5 flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] py-1.5 text-xs font-bold text-[#5A3F2E] transition hover:border-[#C0362C]/50 hover:bg-[#FDE8E6] hover:text-[#9C2921]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('nav.logout')}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 px-0.5">
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#B6E2CA] bg-[#E4F5EC] px-2 py-0.5 text-[10px] font-extrabold text-[#17663E]">
              <ShieldCheck className="h-3 w-3" />
              {t('nav.guardrailsActive')}
            </span>
            <span className="rounded-lg border border-[#B6E2CA] bg-[#E4F5EC] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#17663E]">
              {translateDiet(uiLanguage, user.diet)}
            </span>
            {user.allergens.slice(0, 2).map((a) => (
              <span
                key={a}
                className="rounded-lg border border-[#F3CF94] bg-[#FEF0D6] px-2 py-0.5 text-[10px] font-extrabold text-[#9A500C]"
              >
                No {translateAllergen(uiLanguage, a)}
              </span>
            ))}
            <span className="rounded-lg border border-[#E8C298] bg-[#FCE7CF] px-2 py-0.5 text-[10px] font-extrabold text-[#9A420A]">
              Budget: {formatInr(user.budget)}
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
