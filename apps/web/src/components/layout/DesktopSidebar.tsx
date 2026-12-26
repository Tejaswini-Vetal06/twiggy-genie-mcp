import {
  Compass,
  LogOut,
  Package,
  ShieldCheck,
  Sparkles,
  User,
} from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useChat, useI18n } from '../../context/ChatContext';
import { translateAllergen, translateDiet } from '../../i18n';
import { formatInr } from '../../utils/format';
import { GenieLogo } from '../GenieLogo';

const ACTIVE_ORDER_STATUSES = new Set(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']);

export function DesktopSidebar() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const { orders } = useChat();
  const { uiLanguage, t } = useI18n();
  const navigate = useNavigate();

  const activeOrderCount = orders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status)).length;

  const navItems = [
    { to: '/assistant', label: t('nav.assistant'), icon: Sparkles, badge: cart?.itemCount || 0 },
    { to: '/restaurants', label: t('nav.restaurants'), icon: Compass },
    { to: '/orders', label: t('nav.orders'), icon: Package, badge: activeOrderCount },
    { to: '/profile', label: t('nav.profile'), icon: User },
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
    <aside className="hidden w-[252px] shrink-0 flex-col border-r border-[#E6E8EC] bg-white text-[#161616] lg:flex">
      {/* Mango-Gold Brand Header Strip */}
      <NavLink
        to="/assistant"
        className="flex items-center gap-3 border-b border-[#F5CD7D]/60 bg-gradient-to-r from-[#F7A623] to-[#FFB83D] px-4 py-4 transition hover:brightness-[0.98]"
      >
        <GenieLogo size={38} className="shrink-0 rounded-xl shadow-xs ring-2 ring-white/80" />
        <div className="min-w-0">
          <div className="truncate text-sm font-black tracking-tight text-[#161616]">{t('brand.name')}</div>
          <div className="truncate text-[11px] font-bold text-[#161616]/80">{t('brand.tagline')}</div>
        </div>
      </NavLink>

      {/* Primary Navigation */}
      <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `group flex min-h-[44px] items-center justify-between rounded-full px-4 py-2.5 text-sm font-extrabold transition ${
                  isActive
                    ? 'bg-[#8CC63F] text-[#161616] shadow-[0_6px_16px_rgba(140,198,63,0.3)]'
                    : 'text-[#5C636A] hover:bg-[#FFF4DF] hover:text-[#161616]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <span className="flex items-center gap-3">
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? 'text-[#161616]' : 'text-[#848C94] group-hover:text-[#F7A623]'
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10.5px] font-extrabold ${
                        isActive ? 'bg-[#161616] text-white' : 'bg-[#F7A623] text-[#161616]'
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

      {/* Sidebar Footer: Crisp User Card + Guardrail Pills */}
      {user && (
        <div className="space-y-2.5 border-t border-[#E6E8EC] bg-[#F8F9FB] p-3">
          <div className="rounded-2xl border border-[#E6E8EC] bg-white p-3 shadow-2xs">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#F7A623] to-[#FFB83D] text-xs font-black text-[#161616] ring-2 ring-[#FFF4DF]">
                {initials || 'TG'}
              </div>
              <div className="min-w-0">
                <div className="truncate text-xs font-extrabold text-[#161616]">{user.name}</div>
                <div className="truncate text-[11px] font-medium text-[#5C636A]">{user.city}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleLogout()}
              className="mt-2.5 flex min-h-[36px] w-full items-center justify-center gap-1.5 rounded-full border border-[#E6E8EC] bg-[#F8F9FB] py-1.5 text-xs font-bold text-[#5C636A] transition hover:border-[#FECACA] hover:bg-[#FEF2F2] hover:text-[#991B1B]"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t('nav.logout')}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5 px-0.5">
            <span className="inline-flex items-center gap-1 rounded-full border border-[#C6E49A] bg-[#F1F9E4] px-2 py-0.5 text-[10px] font-extrabold text-[#3E6816]">
              <ShieldCheck className="h-3 w-3 text-[#76AD2E]" />
              {t('nav.guardrailsActive')}
            </span>
            <span className="rounded-full border border-[#C6E49A] bg-[#F1F9E4] px-2 py-0.5 text-[10px] font-extrabold uppercase text-[#3E6816]">
              {translateDiet(uiLanguage, user.diet)}
            </span>
            {user.allergens.slice(0, 2).map((a) => (
              <span
                key={a}
                className="rounded-full border border-[#F5CD7D] bg-[#FFF4DF] px-2 py-0.5 text-[10px] font-extrabold text-[#925206]"
              >
                {t('nav.noAllergenPrefix', { list: translateAllergen(uiLanguage, a) })}
              </span>
            ))}
            <span className="rounded-full border border-[#E6E8EC] bg-white px-2 py-0.5 text-[10px] font-extrabold text-[#161616]">
              {t('sidebar.budgetBadge', { budget: formatInr(user.budget) })}
            </span>
          </div>
        </div>
      )}
    </aside>
  );
}
