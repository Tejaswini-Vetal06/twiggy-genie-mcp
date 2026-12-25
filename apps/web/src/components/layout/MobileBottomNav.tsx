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
      className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-5 border-t border-[#E7D2B9] bg-[#FFFBF5]/95 px-1.5 pt-1.5 shadow-[0_-4px_18px_rgba(74,44,24,0.08)] backdrop-blur-md lg:hidden"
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
                    ? 'bg-[#D96B1B] text-white shadow-[0_4px_14px_rgba(217,107,27,0.35)]'
                    : 'bg-[#FCE7CF] text-[#B85612] ring-1 ring-[#E8C298]'
                  : isActive
                    ? 'text-[#D96B1B]'
                    : 'text-[#6F5442] hover:text-[#2C1A10]'
              }`
            }
          >
            <div className="relative">
              <Icon className="h-4 w-4" />
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#D96B1B] px-1 text-[9px] font-extrabold text-white">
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
