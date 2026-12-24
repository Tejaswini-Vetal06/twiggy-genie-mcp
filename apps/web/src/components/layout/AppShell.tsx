import { useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useToast } from '../../context/ToastContext';
import { GroupOrderModal } from '../GroupOrderModal';
import { Button, Modal } from '../ui';
import { DesktopSidebar } from './DesktopSidebar';
import { FloatingAskTwiggy } from './FloatingAskTwiggy';
import { MobileBottomNav } from './MobileBottomNav';
import { TopBar } from './TopBar';

export function AppShell() {
  const { user } = useAuth();
  const { mixedPrompt, setMixedPrompt, addToCart, clearCart, refreshCart } = useCart();
  const { showToast } = useToast();

  const [groupModalCode, setGroupModalCode] = useState<string | null | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    const fromUrl = new URLSearchParams(window.location.search).get('group');
    const pending = sessionStorage.getItem('twiggy_pending_group');
    if (pending) sessionStorage.removeItem('twiggy_pending_group');
    const code = fromUrl ?? pending;
    return code ? code.toUpperCase() : undefined;
  });

  const { pathname } = useLocation();
  const isAssistantPage = pathname === '/assistant';

  return (
    <div
      className={`flex bg-[#FFFDFC] text-[#242424] ${
        isAssistantPage ? 'h-dvh overflow-hidden' : 'min-h-screen'
      }`}
    >
      <DesktopSidebar />

      <div className={`flex min-w-0 flex-1 flex-col ${isAssistantPage ? 'h-full overflow-hidden' : ''}`}>
        <TopBar />
        <main
          className={`min-w-0 flex-1 ${
            isAssistantPage ? 'overflow-hidden pb-14 lg:pb-0' : 'pb-32 lg:pb-24'
          }`}
        >
          <Outlet />
        </main>
      </div>

      <MobileBottomNav />
      <FloatingAskTwiggy />

      {/* Shared Mixed-Restaurant Confirmation Guardrail Modal */}
      <Modal
        open={Boolean(mixedPrompt)}
        onClose={() => setMixedPrompt(null)}
        title="Mix items from multiple restaurants?"
        subtitle="Your cart already contains items from another kitchen."
      >
        {mixedPrompt && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-[#777777]">
              Your cart currently has items from{' '}
              <strong className="text-[#242424]">{mixedPrompt.currentRestaurants.join(', ')}</strong>. Adding{' '}
              <strong className="text-[#242424]">{mixedPrompt.dishName}</strong> from{' '}
              <strong className="text-[#242424]">{mixedPrompt.incomingRestaurantName}</strong> will combine two
              kitchens in one order.
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => setMixedPrompt(null)}>
                Cancel
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={async () => {
                  const target = mixedPrompt;
                  await clearCart();
                  await addToCart(target.dishId, target.quantity, {
                    allowMixed: true,
                    notes: target.notes,
                  });
                }}
              >
                Replace Cart
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() =>
                  void addToCart(mixedPrompt.dishId, mixedPrompt.quantity, {
                    allowMixed: true,
                    notes: mixedPrompt.notes,
                  })
                }
              >
                Keep Both
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Group Order Invite Modal if ?group= is present */}
      {groupModalCode !== undefined && (
        <GroupOrderModal
          user={user}
          initialCode={groupModalCode}
          onLoadedToCart={() => {
            void refreshCart();
            showToast('Group order loaded into your cart!', 'success');
          }}
          onClose={() => setGroupModalCode(undefined)}
        />
      )}
    </div>
  );
}
