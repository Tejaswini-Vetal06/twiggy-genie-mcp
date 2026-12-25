import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Clock,
  Heart,
  Minus,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom';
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
import { useChat, useI18n } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { translateAllergen, translateDishDescription, translateSpiceLabel } from '../i18n';
import type { DishItem, RestaurantItem } from '../types';
import { inferDishIngredients } from '../utils/dishMedia';
import { formatInr, getSpiceMeta } from '../utils/format';

const PORTION_OPTIONS = ['Regular', 'Large Portion', 'Chef Special Bowl'];
const SPICE_OPTIONS = [
  { id: 'Mild', level: 1 },
  { id: 'Medium', level: 2 },
  { id: 'Extra Spicy', level: 4 },
];
const ADDON_OPTIONS = ['Extra Cheese / Paneer', 'Mint Chutney', 'Fresh Raita', 'No Onion / Garlic Note'];

export function FoodDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();

  const { addToCart } = useCart();
  const { sendMessage, setDrawerOpen } = useChat();
  const { uiLanguage, t } = useI18n();
  const { isDishFavourite, toggleFavouriteDish } = usePreferences();

  const statePayload = (location.state ?? {}) as { dish?: DishItem; restaurant?: RestaurantItem };
  const restaurantQueryId = searchParams.get('restaurant') ?? statePayload.restaurant?.id ?? '';

  const [dish, setDish] = useState<DishItem | null>(statePayload.dish ?? null);
  const [restaurant, setRestaurant] = useState<RestaurantItem | null>(statePayload.restaurant ?? null);
  const [loading, setLoading] = useState(!statePayload.dish);
  const [error, setError] = useState('');

  const [portion, setPortion] = useState('Regular');
  const [spiceChoice, setSpiceChoice] = useState('Medium');
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [qty, setQty] = useState(1);
  const [instructions, setInstructions] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!id) return;
    if (dish && dish.id === id && restaurant) {
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');

    async function loadDish() {
      try {
        if (restaurantQueryId) {
          const menuRes = await api.menu(restaurantQueryId);
          const found = menuRes.dishes.find((d) => d.id === id);
          if (active && found) {
            setRestaurant(menuRes.restaurant);
            setDish(found);
            return;
          }
        }
        const restRes = await api.restaurants({ include_closed: true, limit: 120 });
        for (const r of restRes.restaurants) {
          if (r.sampleSafeDishes?.some((sd) => sd.id === id)) {
            const menuRes = await api.menu(r.id);
            const found = menuRes.dishes.find((d) => d.id === id);
            if (active && found) {
              setRestaurant(menuRes.restaurant);
              setDish(found);
              return;
            }
          }
        }
        if (active) setError('Dish details could not be loaded.');
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Failed to load dish');
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadDish();
    return () => {
      active = false;
    };
  }, [id, restaurantQueryId, dish, restaurant]);

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-5 px-4 py-6 sm:px-6">
        <Skeleton className="h-72 w-full rounded-3xl" />
        <Skeleton className="h-44 w-full rounded-2xl" />
      </div>
    );
  }

  if (error || !dish) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState
          mood="thinking"
          title={t('foodDetail.notFound')}
          description={error || t('foodDetail.notFound')}
          action={
            <Button variant="primary" onClick={() => navigate('/restaurants')}>
              {t('nav.restaurants')}
            </Button>
          }
        />
      </div>
    );
  }

  const fav = isDishFavourite(dish.id);
  const spice = getSpiceMeta(dish.spiceLevel);
  const description = translateDishDescription(
    uiLanguage,
    dish.name,
    dish.vegType,
    dish.spiceLevel,
    dish.allergens,
  );
  const ingredients = inferDishIngredients(dish.name, restaurant?.cuisine);
  const isOrderable = dish.safeForUser && dish.restaurantIsOpen;

  const toggleAddon = (addon: string) => {
    setSelectedAddons((prev) => (prev.includes(addon) ? prev.filter((a) => a !== addon) : [...prev, addon]));
  };

  const handleAddToCart = async () => {
    setAdding(true);
    const noteParts = [
      `Portion: ${portion}`,
      `Spice: ${spiceChoice}`,
      selectedAddons.length > 0 ? `Add-ons: ${selectedAddons.join(', ')}` : '',
      instructions.trim() ? `Note: ${instructions.trim()}` : '',
    ].filter(Boolean);

    const nextCart = await addToCart(dish.id, qty, { notes: noteParts.join(' · ') });
    setAdding(false);
    if (nextCart) {
      navigate('/cart');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => navigate(`/restaurants/${dish.restaurantId}`)}
          className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#D96B1B] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          {t('foodDetail.backToRest', { name: dish.restaurantName })}
        </button>

        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => {
            setDrawerOpen(true);
            void sendMessage(`Add ${qty} ${dish.name} from ${dish.restaurantName}`);
          }}
        >
          {t('foodDetail.orderViaAsk')}
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Large Photo & Ingredients */}
        <div className="space-y-4 lg:col-span-5">
          <Card padding="none" className="relative overflow-hidden">
            <FoodImage
              nameOrCuisine={dish.name}
              fallbackCuisine={restaurant?.cuisine ?? ''}
              seedId={dish.id}
              alt={dish.name}
              className="h-72 w-full sm:h-80"
            />
            <button
              type="button"
              aria-label="Toggle favourite dish"
              onClick={() =>
                toggleFavouriteDish({
                  id: dish.id,
                  restaurantId: dish.restaurantId,
                  restaurantName: dish.restaurantName,
                  name: dish.name,
                  price: dish.price,
                  vegType: dish.vegType,
                  spiceLevel: dish.spiceLevel,
                  rating: dish.rating,
                  etaMinutes: dish.etaMinutes,
                })
              }
              className={`absolute right-3 top-3 flex h-10 w-10 items-center justify-center rounded-full border shadow-md transition ${
                fav ? 'border-[#D96B1B] bg-[#D96B1B] text-white' : 'border-white/70 bg-white/95 text-[#2C1A10]'
              }`}
            >
              <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
            </button>
          </Card>

          <Card className="space-y-3">
            <h3 className="text-xs font-extrabold uppercase tracking-wide text-[#6F5442]">
              {t('foodDetail.ingredientsTitle')}
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {ingredients.map((ing) => (
                <Badge key={ing} tone="neutral">
                  {ing}
                </Badge>
              ))}
            </div>
            {dish.allergens.length > 0 ? (
              <div className="text-xs text-[#6F5442]">
                <strong className="text-[#2C1A10]">{t('foodDetail.declaredAllergens')}</strong>{' '}
                {dish.allergens.map((a) => translateAllergen(uiLanguage, a)).join(', ')}
              </div>
            ) : (
              <div className="text-xs font-semibold text-[#22A06B]">{t('foodDetail.noAllergens')}</div>
            )}
          </Card>
        </div>

        {/* Right: Dish Meta & Customizations */}
        <div className="space-y-4 lg:col-span-7">
          <Card className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <VegBadge vegType={dish.vegType} jainFriendly={dish.jainFriendly} showLabel />
                {spice.peppers && (
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${spice.colorClass}`}>
                    {spice.peppers} {translateSpiceLabel(uiLanguage, dish.spiceLevel)}
                  </span>
                )}
              </div>
              <RatingPill rating={dish.rating} />
            </div>

            <div>
              <h1 className="text-2xl font-extrabold text-[#2C1A10]">{dish.name}</h1>
              <Link
                to={`/restaurants/${dish.restaurantId}`}
                className="mt-0.5 inline-block text-xs font-bold text-[#D96B1B] hover:underline"
              >
                {dish.restaurantName}
              </Link>
              <p className="mt-2 text-sm leading-relaxed text-[#6F5442]">{description}</p>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-y border-[#F3E8E0] py-3">
              <div>
                <div className="text-[11px] font-bold uppercase text-[#6F5442]">{t('foodDetail.unitPrice')}</div>
                <div className="text-xl font-extrabold text-[#2C1A10]">{formatInr(dish.price)}</div>
              </div>
              <div>
                <div className="text-[11px] font-bold uppercase text-[#6F5442]">
                  {t('foodDetail.deliveryEstimate')}
                </div>
                <div className="flex items-center gap-1 text-sm font-bold text-[#2C1A10]">
                  <Clock className="h-4 w-4 text-[#D96B1B]" />~{dish.etaMinutes} {t('common.mins')}
                </div>
              </div>
            </div>

            {isOrderable ? (
              <div className="flex items-center gap-2 rounded-xl border border-[#C5ECD9] bg-[#EAF8F1] px-3.5 py-2.5 text-xs font-bold text-[#22A06B]">
                <ShieldCheck className="h-4 w-4 shrink-0" />
                <span>{t('foodDetail.verifiedSafe')}</span>
              </div>
            ) : (
              <div className="flex items-start gap-2 rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] px-3.5 py-2.5 text-xs font-bold text-[#E5484D]">
                <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
                <span>
                  {!dish.restaurantIsOpen
                    ? t('foodDetail.closedNotice', { name: dish.restaurantName })
                    : dish.blockedReasons.join(' ')}
                </span>
              </div>
            )}

            <div className="space-y-3">
              <div>
                <span className="mb-1.5 block text-xs font-extrabold text-[#2C1A10]">
                  {t('foodDetail.portionPref')}
                </span>
                <div className="flex flex-wrap gap-2">
                  {PORTION_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setPortion(opt)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        portion === opt
                          ? 'border-[#D96B1B] bg-[#FCE7CF] text-[#D96B1B]'
                          : 'border-[#E8D5C7] bg-white text-[#2C1A10]'
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-extrabold text-[#2C1A10]">{t('foodDetail.spicePref')}</span>
                <div className="flex flex-wrap gap-2">
                  {SPICE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setSpiceChoice(opt.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                        spiceChoice === opt.id
                          ? 'border-[#D96B1B] bg-[#FCE7CF] text-[#D96B1B]'
                          : 'border-[#E8D5C7] bg-white text-[#2C1A10]'
                      }`}
                    >
                      {translateSpiceLabel(uiLanguage, opt.level)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-extrabold text-[#2C1A10]">
                  {t('foodDetail.addonsTitle')}{' '}
                  <span className="font-normal text-[#6F5442]">{t('foodDetail.savedToNotes')}</span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {ADDON_OPTIONS.map((addon) => {
                    const active = selectedAddons.includes(addon);
                    return (
                      <button
                        key={addon}
                        type="button"
                        onClick={() => toggleAddon(addon)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                          active
                            ? 'border-[#D96B1B] bg-[#FCE7CF] text-[#D96B1B]'
                            : 'border-[#E8D5C7] bg-white text-[#6F5442]'
                        }`}
                      >
                        {active ? `✓ ${addon}` : `+ ${addon}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-extrabold text-[#2C1A10]" htmlFor="dish-instructions">
                  {t('foodDetail.specialInstructions')}
                </label>
                <textarea
                  id="dish-instructions"
                  rows={2}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder={t('foodDetail.instructionsPlaceholder')}
                  className="w-full rounded-xl border border-[#E8D5C7] bg-[#FBF3E8] p-3 text-xs outline-none focus:border-[#D96B1B] focus:bg-white"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F3E8E0] pt-4">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[#E8D5C7] bg-[#FBF3E8] p-1">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#2C1A10] hover:bg-white"
                >
                  <Minus className="h-4 w-4" />
                </button>
                <span className="w-8 text-center text-sm font-extrabold">{qty}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQty((q) => Math.min(20, q + 1))}
                  className="flex h-9 w-9 items-center justify-center rounded-xl text-[#2C1A10] hover:bg-white"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </div>

              <Button
                variant={isOrderable ? 'primary' : 'danger'}
                size="lg"
                loading={adding}
                onClick={() => void handleAddToCart()}
                className="flex-1 sm:flex-initial sm:min-w-[220px]"
              >
                {isOrderable
                  ? `${t('common.addToCart')} · ${formatInr(dish.price * qty)}`
                  : t('foodDetail.blockedBtn')}
              </Button>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
