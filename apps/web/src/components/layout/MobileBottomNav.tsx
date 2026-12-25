import { Compass, Package, ShoppingCart, Sparkles, User } from 'lucide-react';
import { NavLink } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useChat, useI18n } from '../../context/ChatContext';

const ACTIVE_ORDER_STATUSES = new Set(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']);

export function MobileBottomNav() {
  const { cart } = useCart();
  const { orders } = useChat();
  const { t } = useI18n();
  const activeOrders = orders.filter((o) => ACTIVE_ORDER_STATUSES.has(o.status)).length;

  const items = [
    { to: '/restaurants', label: t('nav.exploreShort'), icon: Compass },
    { to: '/cart', label: t('nav.cart'), icon: ShoppingCart, badge: cart?.itemCount || 0 },
    { to: '/assistant', label: t('common.askTwiggy'), icon: Sparkles, center: true },
    { to: '/orders', label: t('nav.ordersShort'), icon: Package, badge: activeOrders },
    { to: '/profile', label: t('nav.profile'), icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-white/[0.08] bg-[#111526]/95 px-1.5 pt-1.5 backdrop-blur-md lg:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 text-[10.5px] font-bold transition ${
                item.center
                  ? isActive
                    ? 'bg-[#EA580C] text-white shadow-[0_4px_14px_rgba(234,88,12,0.4)]'
                    : 'bg-[#181D33] text-[#FB923C] ring-1 ring-white/10'
                  : isActive
                    ? 'text-[#FB923C]'
                    : 'text-[#94A3B8] hover:text-white'
              }`
            }
          >
            <div className="relative">
              <Icon className="h-4 w-4" />
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#EA580C] px-1 text-[9px] font-extrabold text-white">
                  {item.badge}
                </span>
              )}
            </div>
            <span className="truncate">{item.label}</span>
          </NavLink>
        );
      })}
    </nav>
  );
}
