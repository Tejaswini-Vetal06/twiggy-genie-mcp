import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import type {
  FavouriteDishEntry,
  FavouriteRestaurantEntry,
  NotificationPrefs,
  SavedAddress,
} from '../types';
import { useAuth } from './AuthContext';

const ONBOARDING_KEY = 'twiggy_onboarding_seen_v1';

interface UserPrefsBlob {
  favouriteRestaurants: FavouriteRestaurantEntry[];
  favouriteDishes: FavouriteDishEntry[];
  savedAddresses: SavedAddress[];
  phone: string;
  notifications: NotificationPrefs;
}

const DEFAULT_PREFS: UserPrefsBlob = {
  favouriteRestaurants: [],
  favouriteDishes: [],
  savedAddresses: [],
  phone: '',
  notifications: {
    orderUpdates: true,
    offersAndDeals: true,
    aiRecommendations: true,
    soundEffects: false,
  },
};

interface PreferencesContextValue extends UserPrefsBlob {
  hasSeenOnboarding: boolean;
  completeOnboarding: () => void;
  resetOnboarding: () => void;
  isRestaurantFavourite: (id: string) => boolean;
  toggleFavouriteRestaurant: (rest: FavouriteRestaurantEntry) => void;
  isDishFavourite: (id: string) => boolean;
  toggleFavouriteDish: (dish: FavouriteDishEntry) => void;
  addSavedAddress: (addr: Omit<SavedAddress, 'id'>) => SavedAddress;
  removeSavedAddress: (id: string) => void;
  setDefaultAddress: (id: string) => void;
  setPhone: (phone: string) => void;
  updateNotifications: (patch: Partial<NotificationPrefs>) => void;
}

const PreferencesContext = createContext<PreferencesContextValue | null>(null);

function storageKey(userId: string): string {
  return `twiggy_prefs_${userId}`;
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [hasSeenOnboarding, setHasSeenOnboarding] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(ONBOARDING_KEY) === '1';
  });
  const [prefs, setPrefs] = useState<UserPrefsBlob>(DEFAULT_PREFS);

  useEffect(() => {
    if (!user) {
      setPrefs(DEFAULT_PREFS);
      return;
    }
    try {
      const raw = localStorage.getItem(storageKey(user.id));
      const parsed = raw ? (JSON.parse(raw) as Partial<UserPrefsBlob>) : {};
      const pendingPhone = sessionStorage.getItem('twiggy_pending_phone') ?? '';
      if (pendingPhone) sessionStorage.removeItem('twiggy_pending_phone');
      const resolvedPhone = parsed.phone || pendingPhone;
      const addresses =
        parsed.savedAddresses && parsed.savedAddresses.length > 0
          ? parsed.savedAddresses
          : [
              {
                id: 'addr_default',
                label: 'Home' as const,
                fullAddress: user.address,
                isDefault: true,
              },
            ];
      const nextPrefs: UserPrefsBlob = {
        favouriteRestaurants: parsed.favouriteRestaurants ?? [],
        favouriteDishes: parsed.favouriteDishes ?? [],
        savedAddresses: addresses,
        phone: resolvedPhone,
        notifications: { ...DEFAULT_PREFS.notifications, ...(parsed.notifications ?? {}) },
      };
      if (pendingPhone && !parsed.phone) {
        localStorage.setItem(storageKey(user.id), JSON.stringify(nextPrefs));
      }
      setPrefs(nextPrefs);
    } catch {
      setPrefs({
        ...DEFAULT_PREFS,
        savedAddresses: [
          {
            id: 'addr_default',
            label: 'Home',
            fullAddress: user.address,
            isDefault: true,
          },
        ],
      });
    }
  }, [user]);

  const persist = useCallback(
    (updater: (prev: UserPrefsBlob) => UserPrefsBlob) => {
      setPrefs((prev) => {
        const next = updater(prev);
        if (user) {
          localStorage.setItem(storageKey(user.id), JSON.stringify(next));
        }
        return next;
      });
    },
    [user],
  );

  const completeOnboarding = useCallback(() => {
    localStorage.setItem(ONBOARDING_KEY, '1');
    setHasSeenOnboarding(true);
  }, []);

  const resetOnboarding = useCallback(() => {
    localStorage.removeItem(ONBOARDING_KEY);
    setHasSeenOnboarding(false);
  }, []);

  const isRestaurantFavourite = useCallback(
    (id: string) => prefs.favouriteRestaurants.some((r) => r.id === id),
    [prefs.favouriteRestaurants],
  );

  const toggleFavouriteRestaurant = useCallback(
    (rest: FavouriteRestaurantEntry) => {
      persist((prev) => {
        const exists = prev.favouriteRestaurants.some((r) => r.id === rest.id);
        return {
          ...prev,
          favouriteRestaurants: exists
            ? prev.favouriteRestaurants.filter((r) => r.id !== rest.id)
            : [rest, ...prev.favouriteRestaurants],
        };
      });
    },
    [persist],
  );

  const isDishFavourite = useCallback(
    (id: string) => prefs.favouriteDishes.some((d) => d.id === id),
    [prefs.favouriteDishes],
  );

  const toggleFavouriteDish = useCallback(
    (dish: FavouriteDishEntry) => {
      persist((prev) => {
        const exists = prev.favouriteDishes.some((d) => d.id === dish.id);
        return {
          ...prev,
          favouriteDishes: exists
            ? prev.favouriteDishes.filter((d) => d.id !== dish.id)
            : [dish, ...prev.favouriteDishes],
        };
      });
    },
    [persist],
  );

  const addSavedAddress = useCallback(
    (addr: Omit<SavedAddress, 'id'>) => {
      const created: SavedAddress = { ...addr, id: `addr_${Date.now()}` };
      persist((prev) => {
        const base = addr.isDefault
          ? prev.savedAddresses.map((a) => ({ ...a, isDefault: false }))
          : prev.savedAddresses;
        return { ...prev, savedAddresses: [created, ...base] };
      });
      return created;
    },
    [persist],
  );

  const removeSavedAddress = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        savedAddresses: prev.savedAddresses.filter((a) => a.id !== id),
      }));
    },
    [persist],
  );

  const setDefaultAddress = useCallback(
    (id: string) => {
      persist((prev) => ({
        ...prev,
        savedAddresses: prev.savedAddresses.map((a) => ({ ...a, isDefault: a.id === id })),
      }));
    },
    [persist],
  );

  const setPhone = useCallback(
    (phone: string) => {
      persist((prev) => ({ ...prev, phone }));
    },
    [persist],
  );

  const updateNotifications = useCallback(
    (patch: Partial<NotificationPrefs>) => {
      persist((prev) => ({
        ...prev,
        notifications: { ...prev.notifications, ...patch },
      }));
    },
    [persist],
  );

  return (
    <PreferencesContext.Provider
      value={{
        ...prefs,
        hasSeenOnboarding,
        completeOnboarding,
        resetOnboarding,
        isRestaurantFavourite,
        toggleFavouriteRestaurant,
        isDishFavourite,
        toggleFavouriteDish,
        addSavedAddress,
        removeSavedAddress,
        setDefaultAddress,
        setPhone,
        updateNotifications,
      }}
    >
      {children}
    </PreferencesContext.Provider>
  );
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext);
  if (!ctx) throw new Error('usePreferences must be used within PreferencesProvider');
  return ctx;
}
