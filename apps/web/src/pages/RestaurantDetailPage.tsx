import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Heart,
  MapPin,
  Plus,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
} from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  FoodImage,
  RatingPill,
  Skeleton,
  VegBadge,
} from '../components/ui';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import {
  translateCuisine,
  translateDishDescription,
  translateRestaurantSummary,
} from '../i18n';
import type { DishItem, RestaurantItem } from '../types';
import { formatDeliveryFee, formatEta, formatInr, getSpiceMeta } from '../utils/format';

type MenuFilter = 'all' | 'safe' | 'veg' | 'jain' | 'spicy';

export function RestaurantDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { cart, addToCart } = useCart();
  const { uiLanguage, t } = useI18n();
  const { isRestaurantFavourite, toggleFavouriteRestaurant } = usePreferences();

  const [restaurant, setRestaurant] = useState<RestaurantItem | null>(null);
  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [menuQuery, setMenuQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MenuFilter>('all');

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .menu(id)
      .then((res) => {
        if (!active) return;
        setRestaurant(res.restaurant);
        setDishes(res.dishes);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load restaurant menu');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const filteredDishes = useMemo(() => {
    return dishes.filter((d) => {
      if (menuQuery.trim() && !d.name.toLowerCase().includes(menuQuery.trim().toLowerCase())) {
        return false;
      }
      if (categoryFilter === 'safe' && !d.safeForUser) return false;
      if (categoryFilter === 'veg' && d.vegType !== 'veg') return false;
      if (categoryFilter === 'jain' && !d.jainFriendly) return false;
      if (categoryFilter === 'spicy' && d.spiceLevel < 3) return false;
      return true;
    });
  }, [dishes, menuQuery, categoryFilter]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-5 px-4 py-6 sm:px-6">
        <Skeleton className="h-56 w-full rounded-3xl" />
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error || !restaurant) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          mood="thinking"
          title={t('restDetail.unavailable')}
          description={error || t('restDetail.unavailable')}
          action={
            <Button variant="primary" onClick={() => navigate('/restaurants')}>
              {t('nav.restaurants')}
            </Button>
          }
        />
      </div>
    );
  }

  const fav = isRestaurantFavourite(restaurant.id);
  const fee = formatDeliveryFee(restaurant.distanceKm);

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <button
        type="button"
        onClick={() => navigate('/restaurants')}
        className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FF6B2C] hover:underline"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        {t('restDetail.backToExplore')}
      </button>

      {/* Cover Hero */}
      <Card padding="none" className="overflow-hidden">
        <div className="relative h-52 w-full sm:h-64">
          <FoodImage
            nameOrCuisine={`${restaurant.cuisine} ${restaurant.name}`}
            seedId={restaurant.id}
            alt={restaurant.name}
            className="h-full w-full"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#242424]/85 via-[#242424]/30 to-transparent" />

          <button
            type="button"
            onClick={() =>
              toggleFavouriteRestaurant({
                id: restaurant.id,
                name: restaurant.name,
                cuisine: restaurant.cuisine,
                city: restaurant.city,
                rating: restaurant.rating,
                etaMinutes: restaurant.etaMinutes,
                openHours: restaurant.openHours,
                isOpen: restaurant.isOpen,
              })
            }
            className={`absolute right-4 top-4 flex h-10 w-10 items-center justify-center rounded-full border shadow-md transition ${
              fav ? 'border-[#FF6B2C] bg-[#FF6B2C] text-white' : 'border-white/70 bg-white/95 text-[#242424]'
            }`}
            aria-label="Toggle favourite restaurant"
          >
            <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
          </button>

          <div className="absolute bottom-4 left-5 right-5 flex flex-wrap items-end justify-between gap-3 text-white">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={restaurant.isOpen ? 'success' : 'error'}>
                  {restaurant.isOpen ? t('common.openNow') : t('common.currentlyClosed')}
                </Badge>
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-bold backdrop-blur-xs">
                  {translateCuisine(uiLanguage, restaurant.cuisine)}
                </span>
              </div>
              <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">{restaurant.name}</h1>
              <p className="mt-1 text-xs text-white/90">
                {translateRestaurantSummary(
                  uiLanguage,
                  restaurant.sanitizedDescription,
                  restaurant.cuisine,
                  restaurant.city,
                )}
              </p>
            </div>
            <RatingPill rating={restaurant.rating} className="px-3 py-1.5 text-sm" />
          </div>
        </div>

        {/* Delivery & Hours Strip */}
        <div className="grid gap-3 border-t border-[#F3E8E0] bg-[#FFFDFC] px-5 py-4 text-xs sm:grid-cols-3">
          <div className="flex items-center gap-2 text-[#242424]">
            <MapPin className="h-4 w-4 shrink-0 text-[#FF6B2C]" />
            <div>
              <div className="font-bold">{restaurant.city}</div>
              <div className="text-[11px] text-[#777777]">
                {t('restDetail.kmAway', { km: restaurant.distanceKm.toFixed(1) })}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[#242424]">
            <Clock className="h-4 w-4 shrink-0 text-[#FF6B2C]" />
            <div>
              <div className="font-bold">{t('restDetail.hours', { hours: restaurant.openHours })}</div>
              <div className="text-[11px] text-[#777777]">
                ETA {formatEta(restaurant.etaMinutes)} · {formatInr(fee)}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 text-[#242424]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#22A06B]" />
            <div>
              <div className="font-bold">
                {t('restDetail.safeCount', {
                  safe: dishes.filter((d) => d.safeForUser).length,
                  total: dishes.length,
                })}
              </div>
              <div className="text-[11px] text-[#777777]">{t('restDetail.guardrailsActive')}</div>
            </div>
          </div>
        </div>
      </Card>

      {restaurant.injectionDetected && (
        <div className="flex items-center gap-2.5 rounded-2xl border border-[#FFD2B8] bg-[#FFF1E8] px-4 py-3 text-xs text-[#242424]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#22A06B]" />
          <span>{t('restDetail.injectionShield')}</span>
        </div>
      )}

      {/* Search & Menu Category Pills */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
          <input
            value={menuQuery}
            onChange={(e) => setMenuQuery(e.target.value)}
            placeholder={t('restDetail.searchMenu')}
            className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-white pl-10 pr-4 text-sm outline-none focus:border-[#FF6B2C]"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: t('restDetail.filterAll', { count: dishes.length }) },
              { id: 'safe', label: t('restDetail.filterSafe') },
              { id: 'veg', label: t('restDetail.filterVeg') },
              { id: 'jain', label: t('restDetail.filterJain') },
              { id: 'spicy', label: t('restDetail.filterSpicy') },
            ] as Array<{ id: MenuFilter; label: string }>
          ).map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setCategoryFilter(f.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                categoryFilter === f.id
                  ? 'border-[#FF6B2C] bg-[#FF6B2C] text-white'
                  : 'border-[#F0E3DA] bg-white text-[#242424] hover:border-[#FFD2B8]'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Menu Items List */}
      {filteredDishes.length === 0 ? (
        <EmptyState
          mood="thinking"
          title={t('restDetail.noMenuMatch')}
          description={t('restDetail.noMenuMatchDesc')}
          action={
            <Button
              variant="outline"
              onClick={() => {
                setMenuQuery('');
                setCategoryFilter('all');
              }}
            >
              {t('restDetail.resetMenuFilter')}
            </Button>
          }
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filteredDishes.map((dish) => {
            const spice = getSpiceMeta(dish.spiceLevel);
            const desc = translateDishDescription(
              uiLanguage,
              dish.name,
              dish.vegType,
              dish.spiceLevel,
              dish.allergens,
            );
            return (
              <Card
                key={dish.id}
                className={`flex gap-4 ${!dish.safeForUser ? 'border-[#F7C9CB] bg-[#FFF9F9]' : ''}`}
              >
                <Link
                  to={`/dishes/${dish.id}?restaurant=${encodeURIComponent(restaurant.id)}`}
                  state={{ dish, restaurant }}
                  className="shrink-0"
                >
                  <FoodImage
                    nameOrCuisine={dish.name}
                    fallbackCuisine={restaurant.cuisine}
                    seedId={dish.id}
                    alt={dish.name}
                    className="h-28 w-28 rounded-2xl"
                  />
                </Link>

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <VegBadge vegType={dish.vegType} jainFriendly={dish.jainFriendly} />
                        {spice.peppers && (
                          <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${spice.colorClass}`}>
                            {spice.peppers}
                          </span>
                        )}
                      </div>
                      <RatingPill rating={dish.rating} />
                    </div>

                    <Link
                      to={`/dishes/${dish.id}?restaurant=${encodeURIComponent(restaurant.id)}`}
                      state={{ dish, restaurant }}
                      className="mt-1.5 block truncate text-sm font-extrabold text-[#242424] hover:text-[#FF6B2C]"
                    >
                      {dish.name}
                    </Link>
                    <p className="mt-0.5 line-clamp-2 text-[11.5px] leading-relaxed text-[#777777]">{desc}</p>

                    {!dish.safeForUser && dish.blockedReasons[0] && (
                      <div className="mt-1.5 flex items-start gap-1 rounded-lg bg-[#FDEEEE] px-2 py-1 text-[10.5px] font-semibold text-[#E5484D]">
                        <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{dish.blockedReasons[0]}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F5ECE4] pt-2.5">
                    <span className="text-sm font-extrabold text-[#242424]">{formatInr(dish.price)}</span>
                    <div className="flex items-center gap-2">
                      <Link
                        to={`/dishes/${dish.id}?restaurant=${encodeURIComponent(restaurant.id)}`}
                        state={{ dish, restaurant }}
                        className="text-xs font-bold text-[#777777] hover:text-[#FF6B2C]"
                      >
                        {t('common.customize')}
                      </Link>
                      <Button
                        variant={dish.safeForUser && restaurant.isOpen ? 'primary' : 'danger'}
                        size="sm"
                        onClick={() => void addToCart(dish.id, 1)}
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                      >
                        {dish.safeForUser && restaurant.isOpen ? t('common.add') : t('common.guardrail')}
                      </Button>
                    </div>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Quick Cart Bar */}
      {cart && cart.itemCount > 0 && (
        <div className="sticky bottom-20 z-20 flex items-center justify-between gap-3 rounded-2xl bg-[#FF6B2C] px-5 py-3.5 text-white shadow-lg lg:bottom-6">
          <div className="flex items-center gap-3 text-xs font-extrabold sm:text-sm">
            <ShoppingCart className="h-4 w-4" />
            <span>
              {t('common.itemsCount', { count: cart.itemCount })} · {formatInr(cart.total)}
            </span>
          </div>
          <Button
            variant="outline"
            size="sm"
            className="border-white bg-white text-[#FF6B2C] hover:bg-[#FFF1E8]"
            onClick={() => navigate('/cart')}
          >
            {t('restDetail.viewCartCheckout')}
          </Button>
        </div>
      )}
    </div>
  );
}
