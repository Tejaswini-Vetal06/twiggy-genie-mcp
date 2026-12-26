import { Compass, Package, Sparkles, User } from 'lucide-react';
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
    { to: '/assistant', label: t('common.askTwiggy'), icon: Sparkles, center: true, badge: cart?.itemCount || 0 },
    { to: '/restaurants', label: t('nav.exploreShort'), icon: Compass },
    { to: '/orders', label: t('nav.ordersShort'), icon: Package, badge: activeOrders },
    { to: '/profile', label: t('nav.profile'), icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="pb-safe fixed bottom-0 left-0 right-0 z-40 grid grid-cols-4 border-t border-[#E6E8EC] bg-white/95 px-1.5 pt-1.5 shadow-[0_-4px_18px_rgba(22,22,22,0.06)] backdrop-blur-md lg:hidden"
    >
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `relative flex min-h-[46px] flex-col items-center justify-center gap-0.5 rounded-full py-1 text-[10.5px] font-extrabold transition ${
                item.center
                  ? isActive
                    ? 'bg-[#8CC63F] text-[#161616] shadow-[0_4px_12px_rgba(140,198,63,0.35)]'
                    : 'bg-[#FFF4DF] text-[#925206] ring-1 ring-[#F5CD7D]'
                  : isActive
                    ? 'text-[#5F9920]'
                    : 'text-[#5C636A] hover:text-[#161616]'
              }`
            }
          >
            <div className="relative">
              <Icon className="h-4 w-4" />
              {item.badge !== undefined && item.badge > 0 && (
                <span className="absolute -right-2 -top-1 flex h-3.5 min-w-3.5 items-center justify-center rounded-full bg-[#F7A623] px-1 text-[9px] font-black text-[#161616]">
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
