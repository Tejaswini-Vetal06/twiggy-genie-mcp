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
  const { user, meta, logout } = useAuth();
  const { cart } = useCart();
  const { orders } = useChat();
  const { uiLanguage, t } = useI18n();
  const { favouriteRestaurants, favouriteDishes } = usePreferences();
  const navigate = useNavigate();

  const activeOrderCount = orders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status)).length;
  const favCount = favouriteRestaurants.length + favouriteDishes.length;

  const navItems = [
    { to: '/home', label: t('nav.home'), icon: Home },
    { to: '/assistant', label: t('nav.assistant'), icon: Sparkles, highlight: true },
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

  return (
    <aside className="hidden w-[264px] shrink-0 flex-col border-r border-[#F0E3DA] bg-white lg:flex">
      {/* Brand Header */}
      <NavLink
        to="/home"
        className="flex items-center gap-3 border-b border-[#F3E8E0] px-5 py-4 transition hover:bg-[#FFFDFC]"
      >
        <GenieLogo size={40} className="shrink-0 rounded-xl shadow-sm" />
        <div className="min-w-0">
          <div className="truncate text-sm font-extrabold tracking-tight text-[#242424]">{t('brand.name')}</div>
          <div className="truncate text-[11px] font-semibold text-[#FF6B2C]">{t('brand.tagline')}</div>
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
                `group flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-bold transition ${
                  isActive
                    ? 'bg-[#FF6B2C] text-white shadow-[0_6px_16px_rgba(255,107,44,0.22)]'
                    : item.highlight
                      ? 'border border-[#FFD2B8]/80 bg-[#FFFDFC] text-[#FF6B2C] hover:bg-[#FFF1E8]'
                      : 'text-[#242424] hover:bg-[#FFF1E8]/70 hover:text-[#FF6B2C]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? 'text-white' : item.highlight ? 'text-[#FF6B2C]' : 'text-[#777777] group-hover:text-[#FF6B2C]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                        isActive ? 'bg-white text-[#FF6B2C]' : 'bg-[#FFF1E8] text-[#FF6B2C]'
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

      {/* Guardrail Summary + Sign Out */}
      {user && (
        <div className="border-t border-[#F3E8E0] p-3.5">
          <div className="rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#22A06B]">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{t('nav.guardrailsActive')}</span>
              </div>
              <span className="rounded-full bg-[#EAF8F1] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#22A06B]">
                {translateDiet(uiLanguage, user.diet)}
              </span>
            </div>
            <p className="mt-1 truncate text-[11px] text-[#777777]">
              {t('nav.budgetLine', { city: user.city, budget: formatInr(user.budget) })}
              {user.allergens.length > 0
                ? ` · ${t('nav.noAllergenPrefix', {
                    list: user.allergens.map((a) => translateAllergen(uiLanguage, a)).join(', '),
                  })}`
                : ''}
            </p>
            <div className="mt-2.5 flex items-center justify-between border-t border-[#F3E8E0] pt-2 text-[11px]">
              <span className="inline-flex items-center gap-1.5 font-medium text-[#777777]">
                <span className="h-2 w-2 rounded-full bg-[#22A06B]" />
                {meta?.llm.provider === 'fallback' ? 'MCP Planner' : meta?.llm.provider ?? 'MCP'}
              </span>
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1 font-bold text-[#777777] hover:text-[#E5484D]"
              >
                <LogOut className="h-3 w-3" />
                {t('nav.logout')}
              </button>
            </div>
          </div>
        </div>
      )}
    </aside>
  );
}
