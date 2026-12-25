import { useState } from 'react';
import { Clock, Heart, Plus, Trash2 } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { Badge, Button, Card, EmptyState, FoodImage, RatingPill, VegBadge } from '../components/ui';
import { useCart } from '../context/CartContext';
import { useI18n } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { translateCuisine } from '../i18n';
import { formatEta, formatInr } from '../utils/format';

export function FavouritesPage() {
  const {
    favouriteRestaurants,
    favouriteDishes,
    toggleFavouriteRestaurant,
    toggleFavouriteDish,
  } = usePreferences();
  const { addToCart } = useCart();
  const { uiLanguage, t } = useI18n();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'all' | 'restaurants' | 'dishes'>('all');
  const totalCount = favouriteRestaurants.length + favouriteDishes.length;

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#2C1A10]">{t('favourites.title')}</h1>
          <p className="text-xs text-[#6F5442]">{t('favourites.subtitle')}</p>
        </div>
        <Button variant="primary" size="sm" onClick={() => navigate('/restaurants')}>
          {t('favourites.discoverMore')}
        </Button>
      </div>

      <div className="inline-flex rounded-2xl border border-[#F0E3DA] bg-white p-1 text-xs font-bold">
        {(
          [
            { id: 'all', label: `${t('common.all')} (${totalCount})` },
            { id: 'restaurants', label: t('favourites.tabRestaurants', { count: favouriteRestaurants.length }) },
            { id: 'dishes', label: t('favourites.tabDishes', { count: favouriteDishes.length }) },
          ] as const
        ).map((tabOpt) => (
          <button
            key={tabOpt.id}
            type="button"
            onClick={() => setTab(tabOpt.id)}
            className={`rounded-xl px-4 py-2 transition ${
              tab === tabOpt.id ? 'bg-[#D96B1B] text-white' : 'text-[#6F5442] hover:text-[#2C1A10]'
            }`}
          >
            {tabOpt.label}
          </button>
        ))}
      </div>

      {totalCount === 0 ? (
        <EmptyState
          mood="waving"
          title={t('favourites.emptyTitle')}
          description={t('favourites.emptyDesc')}
          action={
            <Button variant="primary" onClick={() => navigate('/restaurants')}>
              {t('nav.restaurants')}
            </Button>
          }
        />
      ) : (
        <div className="space-y-8">
          {(tab === 'all' || tab === 'restaurants') && favouriteRestaurants.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-extrabold text-[#2C1A10]">
                {t('favourites.favRestaurants', { count: favouriteRestaurants.length })}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {favouriteRestaurants.map((rest) => (
                  <Card key={rest.id} interactive padding="none" className="overflow-hidden">
                    <Link to={`/restaurants/${rest.id}`} className="block">
                      <div className="relative h-36 w-full">
                        <FoodImage
                          nameOrCuisine={`${rest.cuisine} ${rest.name}`}
                          seedId={rest.id}
                          alt={rest.name}
                          className="h-full w-full"
                        />
                        {!rest.isOpen && (
                          <div className="absolute left-3 top-3">
                            <Badge tone="error">{t('common.closed')}</Badge>
                          </div>
                        )}
                      </div>
                      <div className="p-3.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="truncate text-sm font-extrabold text-[#2C1A10]">{rest.name}</h3>
                            <p className="text-xs text-[#6F5442]">
                              {translateCuisine(uiLanguage, rest.cuisine)} · {rest.city}
                            </p>
                          </div>
                          <RatingPill rating={rest.rating} />
                        </div>
                        <div className="mt-2 flex items-center gap-1.5 text-[11px] text-[#6F5442]">
                          <Clock className="h-3 w-3 text-[#D96B1B]" />
                          <span>{formatEta(rest.etaMinutes)}</span>
                          <span>·</span>
                          <span>{rest.openHours}</span>
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-center justify-between border-t border-[#F5ECE4] px-3.5 py-2.5">
                      <Link
                        to={`/restaurants/${rest.id}`}
                        className="text-xs font-extrabold text-[#D96B1B] hover:underline"
                      >
                        {t('favourites.viewMenu')}
                      </Link>
                      <button
                        type="button"
                        onClick={() => toggleFavouriteRestaurant(rest)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#6F5442] hover:text-[#E5484D]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        {t('common.remove')}
                      </button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}

          {(tab === 'all' || tab === 'dishes') && favouriteDishes.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-base font-extrabold text-[#2C1A10]">
                {t('favourites.favDishes', { count: favouriteDishes.length })}
              </h2>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {favouriteDishes.map((dish) => (
                  <Card key={dish.id} padding="none" className="overflow-hidden">
                    <div className="flex gap-3 p-3.5">
                      <Link
                        to={`/dishes/${dish.id}?restaurant=${encodeURIComponent(dish.restaurantId)}`}
                        className="shrink-0"
                      >
                        <FoodImage
                          nameOrCuisine={dish.name}
                          seedId={dish.id}
                          alt={dish.name}
                          className="h-24 w-24 rounded-2xl"
                        />
                      </Link>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <VegBadge vegType={dish.vegType} />
                          <RatingPill rating={dish.rating} />
                        </div>
                        <Link
                          to={`/dishes/${dish.id}?restaurant=${encodeURIComponent(dish.restaurantId)}`}
                          className="mt-1 block truncate text-sm font-extrabold text-[#2C1A10] hover:text-[#D96B1B]"
                        >
                          {dish.name}
                        </Link>
                        <p className="truncate text-xs text-[#6F5442]">{dish.restaurantName}</p>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-sm font-extrabold text-[#2C1A10]">{formatInr(dish.price)}</span>
                          <span className="text-[11px] text-[#6F5442]">
                            ~{dish.etaMinutes} {t('common.min')}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-[#F5ECE4] bg-[#FBF3E8] px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => toggleFavouriteDish(dish)}
                        className="inline-flex items-center gap-1 text-xs font-bold text-[#6F5442] hover:text-[#E5484D]"
                      >
                        <Heart className="h-3.5 w-3.5 fill-[#D96B1B] text-[#D96B1B]" />
                        {t('common.remove')}
                      </button>

                      <Button
                        variant="primary"
                        size="sm"
                        leftIcon={<Plus className="h-3.5 w-3.5" />}
                        onClick={() => void addToCart(dish.id, 1)}
                      >
                        {t('common.addToCart')}
                      </Button>
                    </div>
                  </Card>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
