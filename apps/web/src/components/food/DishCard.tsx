import { Clock, Heart, Plus, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useI18n } from '../../context/ChatContext';
import { usePreferences } from '../../context/PreferencesContext';
import { translateSpiceLabel } from '../../i18n';
import type { VegType } from '../../types';
import { formatInr, getSpiceMeta } from '../../utils/format';
import { Card, FoodImage, RatingPill, VegBadge } from '../ui';

export interface DishCardItem {
  id: string;
  restaurantId: string;
  restaurantName: string;
  restaurantIsOpen?: boolean;
  name: string;
  vegType: VegType;
  jainFriendly?: boolean;
  spiceLevel: number;
  price: number;
  etaMinutes: number;
  rating: number;
  safeForUser?: boolean;
  blockedReasons?: string[];
  cuisineHint?: string;
}

export function DishCard({ dish }: { dish: DishCardItem }) {
  const { addToCart } = useCart();
  const { uiLanguage, t } = useI18n();
  const { isDishFavourite, toggleFavouriteDish } = usePreferences();
  const fav = isDishFavourite(dish.id);
  const spice = getSpiceMeta(dish.spiceLevel);
  const spiceLabel = translateSpiceLabel(uiLanguage, dish.spiceLevel);
  const isSafe = dish.safeForUser !== false;
  const isOpen = dish.restaurantIsOpen !== false;

  return (
    <Card
      interactive
      padding="none"
      className={`group relative flex flex-col overflow-hidden ${!isSafe ? 'border-[#F7C9CB] bg-[#FFF9F9]' : ''}`}
    >
      <Link to={`/dishes/${dish.id}?restaurant=${encodeURIComponent(dish.restaurantId)}`} className="block">
        <div className="relative h-36 w-full overflow-hidden">
          <FoodImage
            nameOrCuisine={`${dish.name} ${dish.cuisineHint ?? ''}`}
            seedId={dish.id}
            alt={dish.name}
            className="h-full w-full transition duration-300 group-hover:scale-105"
          />
          <div className="absolute left-2.5 top-2.5 rounded-lg bg-white/95 px-1.5 py-1 shadow-xs">
            <VegBadge vegType={dish.vegType} jainFriendly={dish.jainFriendly} />
          </div>
          {spice.peppers && (
            <span className="absolute bottom-2 left-2.5 rounded-lg bg-[#242424]/75 px-2 py-0.5 text-[10.5px] font-bold text-white backdrop-blur-xs">
              {spice.peppers} {spiceLabel}
            </span>
          )}
        </div>
      </Link>

      <button
        type="button"
        aria-label={fav ? `Remove ${dish.name} from favourites` : `Add ${dish.name} to favourites`}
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
        className={`absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full border shadow-xs transition ${
          fav
            ? 'border-[#FF6B2C] bg-[#FF6B2C] text-white'
            : 'border-white/70 bg-white/90 text-[#242424] hover:border-[#FF6B2C] hover:text-[#FF6B2C]'
        }`}
      >
        <Heart className={`h-3.5 w-3.5 ${fav ? 'fill-current' : ''}`} />
      </button>

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          <div className="flex items-start justify-between gap-2">
            <Link
              to={`/dishes/${dish.id}?restaurant=${encodeURIComponent(dish.restaurantId)}`}
              className="line-clamp-1 text-sm font-extrabold text-[#242424] hover:text-[#FF6B2C]"
            >
              {dish.name}
            </Link>
            <RatingPill rating={dish.rating} className="shrink-0" />
          </div>
          <p className="mt-0.5 truncate text-xs text-[#777777]">{dish.restaurantName}</p>

          {!isSafe && dish.blockedReasons?.[0] && (
            <div className="mt-2 flex items-start gap-1 rounded-lg bg-[#FDEEEE] px-2 py-1 text-[10.5px] font-semibold text-[#E5484D]">
              <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
              <span className="line-clamp-2">{dish.blockedReasons[0]}</span>
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#F5ECE4] pt-2.5">
          <div>
            <div className="text-sm font-extrabold text-[#242424]">{formatInr(dish.price)}</div>
            <div className="flex items-center gap-1 text-[10.5px] text-[#777777]">
              <Clock className="h-3 w-3 text-[#FF6B2C]" />~{dish.etaMinutes} {t('common.min')}
            </div>
          </div>

          <button
            type="button"
            onClick={() => void addToCart(dish.id, 1)}
            className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-xs font-extrabold transition ${
              isSafe && isOpen
                ? 'border border-[#FFD2B8] bg-[#FFF1E8] text-[#FF6B2C] hover:bg-[#FF6B2C] hover:text-white'
                : 'border border-[#F7C9CB] bg-white text-[#E5484D] hover:bg-[#FDEEEE]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            {isSafe && isOpen ? t('common.add') : t('common.blocked')}
          </button>
        </div>
      </div>
    </Card>
  );
}
