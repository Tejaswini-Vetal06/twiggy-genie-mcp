import { Clock, Heart, MapPin, ShieldCheck, Tag } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useI18n } from '../../context/ChatContext';
import { usePreferences } from '../../context/PreferencesContext';
import { translateCuisine } from '../../i18n';
import type { RestaurantItem } from '../../types';
import { formatDeliveryFee, formatEta, formatInr, getRestaurantOfferBadge } from '../../utils/format';
import { Badge, Card, FoodImage, RatingPill } from '../ui';

export function RestaurantCard({ restaurant }: { restaurant: RestaurantItem }) {
  const { uiLanguage, t } = useI18n();
  const { isRestaurantFavourite, toggleFavouriteRestaurant } = usePreferences();
  const fav = isRestaurantFavourite(restaurant.id);
  const offer = getRestaurantOfferBadge(restaurant.id, restaurant.rating);
  const fee = formatDeliveryFee(restaurant.distanceKm);
  const localizedCuisine = translateCuisine(uiLanguage, restaurant.cuisine);

  return (
    <Card
      interactive
      padding="none"
      className={`group relative overflow-hidden ${!restaurant.isOpen ? 'opacity-80' : ''}`}
    >
      <Link to={`/restaurants/${restaurant.id}`} className="block">
        <div className="relative h-40 w-full overflow-hidden">
          <FoodImage
            nameOrCuisine={`${restaurant.cuisine} ${restaurant.name}`}
            seedId={restaurant.id}
            alt={restaurant.name}
            className="h-full w-full transition duration-300 group-hover:scale-105"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#242424]/70 via-transparent to-transparent" />

          {/* Top overlay badges */}
          <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
            {!restaurant.isOpen && <Badge tone="error">{t('common.closed')}</Badge>}
            {restaurant.injectionDetected && (
              <Badge tone="neutral" className="bg-white/95 text-[#242424]">
                <ShieldCheck className="h-3 w-3 text-[#22A06B]" />
                {t('common.sanitized')}
              </Badge>
            )}
          </div>

          {/* Bottom overlay offer & ETA */}
          <div className="absolute bottom-2.5 left-3 right-3 flex items-end justify-between gap-2">
            {offer ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#FF6B2C] px-2 py-1 text-[10.5px] font-extrabold text-white shadow-sm">
                <Tag className="h-3 w-3" />
                {offer}
              </span>
            ) : (
              <span />
            )}
            <span className="inline-flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-bold text-[#242424] shadow-sm">
              <Clock className="h-3 w-3 text-[#FF6B2C]" />
              {formatEta(restaurant.etaMinutes)}
            </span>
          </div>
        </div>

        <div className="p-3.5">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <h3 className="truncate text-sm font-extrabold text-[#242424] group-hover:text-[#FF6B2C]">
                {restaurant.name}
              </h3>
              <p className="mt-0.5 truncate text-xs font-medium text-[#777777]">
                {localizedCuisine} · {t('common.safeDishesCount', { count: restaurant.safeDishCount })}
              </p>
            </div>
            <RatingPill rating={restaurant.rating} />
          </div>

          <div className="mt-3 flex items-center justify-between border-t border-[#F5ECE4] pt-2.5 text-[11px] text-[#777777]">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3 w-3 text-[#FF6B2C]" />
              {t('common.deliveryFeeShort', { km: restaurant.distanceKm.toFixed(1), fee: formatInr(fee) })}
            </span>
            {restaurant.minSafePrice !== null && (
              <span className="font-semibold text-[#242424]">
                {t('common.fromPrice', { price: formatInr(restaurant.minSafePrice) })}
              </span>
            )}
          </div>
        </div>
      </Link>

      {/* Favourite Heart */}
      <button
        type="button"
        aria-label={fav ? `Remove ${restaurant.name} from favourites` : `Add ${restaurant.name} to favourites`}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          toggleFavouriteRestaurant({
            id: restaurant.id,
            name: restaurant.name,
            cuisine: restaurant.cuisine,
            city: restaurant.city,
            rating: restaurant.rating,
            etaMinutes: restaurant.etaMinutes,
            openHours: restaurant.openHours,
            isOpen: restaurant.isOpen,
          });
        }}
        className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border shadow-sm backdrop-blur-xs transition ${
          fav
            ? 'border-[#FF6B2C] bg-[#FF6B2C] text-white'
            : 'border-white/60 bg-white/90 text-[#242424] hover:border-[#FF6B2C] hover:text-[#FF6B2C]'
        }`}
      >
        <Heart className={`h-4 w-4 ${fav ? 'fill-current' : ''}`} />
      </button>
    </Card>
  );
}
