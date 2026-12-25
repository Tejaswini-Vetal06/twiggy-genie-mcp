import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { ApiError, api } from '../api';
import type { CartSummary } from '../types';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';

export interface MixedRestaurantPromptState {
  dishId: string;
  dishName: string;
  quantity: number;
  notes?: string;
  currentRestaurants: string[];
  incomingRestaurantName: string;
}

interface CartContextValue {
  cart: CartSummary | null;
  loading: boolean;
  mixedPrompt: MixedRestaurantPromptState | null;
  setMixedPrompt: (state: MixedRestaurantPromptState | null) => void;
  refreshCart: () => Promise<CartSummary | null>;
  addToCart: (
    dishId: string,
    quantity?: number,
    options?: { allowMixed?: boolean; notes?: string; silent?: boolean },
  ) => Promise<CartSummary | null>;
  updateQty: (dishId: string, quantity: number, notes?: string) => Promise<CartSummary | null>;
  removeItem: (dishId: string) => Promise<CartSummary | null>;
  clearCart: () => Promise<CartSummary | null>;
  setCartDirectly: (next: CartSummary | null) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [cart, setCart] = useState<CartSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [mixedPrompt, setMixedPrompt] = useState<MixedRestaurantPromptState | null>(null);

  const refreshCart = useCallback(async () => {
    if (!user) {
      setCart(null);
      return null;
    }
    setLoading(true);
    try {
      const res = await api.cart();
      setCart(res.cart);
      return res.cart;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  const addToCart = useCallback(
    async (
      dishId: string,
      quantity = 1,
      options?: { allowMixed?: boolean; notes?: string; silent?: boolean },
    ) => {
      try {
        const res = await api.addToCart(
          dishId,
          quantity,
          'add',
          Boolean(options?.allowMixed),
          options?.notes,
        );
        setCart(res.cart);
        setMixedPrompt(null);
        if (!options?.silent) {
          showToast('Added to cart safely!', 'success');
        }
        return res.cart;
      } catch (err) {
        if (err instanceof ApiError && err.code === 'MIXED_RESTAURANT_CONFIRMATION_REQUIRED' && err.data) {
          const currentRests = ((err.data.currentRestaurants as Array<{ name: string }> | undefined) ?? []).map(
            (r) => r.name,
          );
          setMixedPrompt({
            dishId,
            dishName: String(err.data.dishName ?? dishId),
            quantity,
            notes: options?.notes,
            currentRestaurants: currentRests,
            incomingRestaurantName: String(err.data.incomingRestaurantName ?? 'another restaurant'),
          });
          return null;
        }
        showToast(err instanceof Error ? err.message : 'Blocked by safety guardrail', 'error');
        return null;
      }
    },
    [showToast],
  );

  const updateQty = useCallback(
    async (dishId: string, quantity: number, notes?: string) => {
      try {
        const res = await api.updateCartQty(dishId, quantity, notes);
        setCart(res.cart);
        return res.cart;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to update cart', 'error');
        return null;
      }
    },
    [showToast],
  );

  const removeItem = useCallback(
    async (dishId: string) => {
      try {
        const res = await api.removeCartItem(dishId);
        setCart(res.cart);
        return res.cart;
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to remove item', 'error');
        return null;
      }
    },
    [showToast],
  );

  const clearCart = useCallback(async () => {
    try {
      const res = await api.clearCart();
      setCart(res.cart);
      return res.cart;
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to clear cart', 'error');
      return null;
    }
  }, [showToast]);

  return (
    <CartContext.Provider
      value={{
        cart,
        loading,
        mixedPrompt,
        setMixedPrompt,
        refreshCart,
        addToCart,
        updateQty,
        removeItem,
        clearCart,
        setCartDirectly: setCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
