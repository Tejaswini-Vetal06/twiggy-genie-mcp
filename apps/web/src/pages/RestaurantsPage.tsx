import { useEffect, useMemo, useState } from 'react';
import { Filter, RotateCcw, Search, SlidersHorizontal, Sparkles } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import { RestaurantCard } from '../components/food';
import { Badge, Button, Card, EmptyState, RestaurantCardSkeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/ChatContext';
import { translateCategory, translateCuisine, translateDiet } from '../i18n';
import type { RestaurantItem } from '../types';
import { POPULAR_FOOD_CATEGORIES } from '../utils/format';

export function RestaurantsPage() {
  const { user, meta } = useAuth();
  const { uiLanguage, t } = useI18n();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [query, setQuery] = useState(searchParams.get('query') ?? '');
  const [city, setCity] = useState(searchParams.get('city') ?? user?.city ?? 'Bengaluru');
  const [cuisine, setCuisine] = useState(searchParams.get('cuisine') ?? '');
  const [minRating, setMinRating] = useState(searchParams.get('min_rating') ?? '');
  const [maxEta, setMaxEta] = useState(searchParams.get('max_eta') ?? '');
  const [priceBandFilter, setPriceBandFilter] = useState<number | null>(null);
  const [vegOnly, setVegOnly] = useState(false);
  const [jainOnly, setJainOnly] = useState(false);
  const [includeClosed, setIncludeClosed] = useState(false);
  const [sortBy, setSortBy] = useState<'rating' | 'eta' | 'distance' | 'price'>(
    (searchParams.get('sort_by') as 'rating' | 'eta' | 'distance' | 'price') || 'rating',
  );

  const [restaurants, setRestaurants] = useState<RestaurantItem[]>([]);
  const [injectionAlerts, setInjectionAlerts] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const qParam = searchParams.get('query') ?? '';
    setQuery(qParam);
  }, [searchParams]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .restaurants({
        city,
        query: query.trim() || undefined,
        cuisine: cuisine || undefined,
        min_rating: minRating ? Number(minRating) : undefined,
        max_eta_minutes: maxEta ? Number(maxEta) : undefined,
        veg_only: vegOnly || undefined,
        jain_only: jainOnly || undefined,
        include_closed: includeClosed || undefined,
        sort_by: sortBy,
        limit: 40,
      })
      .then((res) => {
        if (!active) return;
        setRestaurants(res.restaurants);
        setInjectionAlerts(res.injectionAlerts ?? []);
      })
      .catch(() => {
        if (active) setRestaurants([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city, query, cuisine, minRating, maxEta, vegOnly, jainOnly, includeClosed, sortBy]);

  const filteredRestaurants = useMemo(() => {
    if (!priceBandFilter) return restaurants;
    return restaurants.filter((r) => r.priceBand === priceBandFilter);
  }, [restaurants, priceBandFilter]);

  const cities = meta?.cities.map((c) => c.name) ?? ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
  const cuisines = meta?.cuisines ?? ['North Indian', 'South Indian', 'Biryani', 'Chinese', 'Street Food', 'Desserts'];

  const resetFilters = () => {
    setQuery('');
    setCuisine('');
    setMinRating('');
    setMaxEta('');
    setPriceBandFilter(null);
    setVegOnly(false);
    setJainOnly(false);
    setIncludeClosed(false);
    setSortBy('rating');
    setSearchParams({});
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">{t('restaurants.title')}</h1>
          <p className="text-xs text-[#777777]">
            {t('restaurants.subtitle', {
              city,
              diet: user ? translateDiet(uiLanguage, user.diet) : '',
            })}
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
          onClick={() => navigate('/assistant')}
        >
          {t('restaurants.askInstead')}
        </Button>
      </div>

      {/* Category Quick Chips */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          type="button"
          onClick={() => {
            setQuery('');
            setCuisine('');
          }}
          className={`shrink-0 rounded-full border px-3.5 py-2 text-xs font-extrabold transition ${
            !query && !cuisine
              ? 'border-[#FF6B2C] bg-[#FF6B2C] text-white'
              : 'border-[#F0E3DA] bg-white text-[#242424] hover:border-[#FFD2B8]'
          }`}
        >
          {t('cat.all')}
        </button>
        {POPULAR_FOOD_CATEGORIES.map((cat) => {
          const active = query.toLowerCase() === cat.query.toLowerCase();
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setQuery(active ? '' : cat.query)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-bold transition ${
                active
                  ? 'border-[#FF6B2C] bg-[#FFF1E8] text-[#FF6B2C]'
                  : 'border-[#F0E3DA] bg-white text-[#242424] hover:border-[#FFD2B8]'
              }`}
            >
              <span>{cat.emoji}</span>
              <span>{translateCategory(uiLanguage, cat.id, cat.label)}</span>
            </button>
          );
        })}
      </div>

      {/* Search & Filter Panel */}
      <Card padding="md" className="space-y-4">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#777777]" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('restaurants.searchPlaceholder')}
              className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] pl-10 pr-3 text-sm outline-none focus:border-[#FF6B2C] focus:bg-white"
            />
          </div>

          <select
            aria-label={t('login.cityLabel')}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="h-10 rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3 text-xs font-bold text-[#242424] outline-none focus:border-[#FF6B2C] md:col-span-2"
          >
            {cities.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>

          <select
            aria-label={t('restaurants.allCuisines')}
            value={cuisine}
            onChange={(e) => setCuisine(e.target.value)}
            className="h-10 rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3 text-xs font-bold text-[#242424] outline-none focus:border-[#FF6B2C] md:col-span-3"
          >
            <option value="">{t('restaurants.allCuisines')}</option>
            {cuisines.map((c) => (
              <option key={c} value={c}>
                {translateCuisine(uiLanguage, c)}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort by"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'rating' | 'eta' | 'distance' | 'price')}
            className="h-10 rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3 text-xs font-bold text-[#242424] outline-none focus:border-[#FF6B2C] md:col-span-2"
          >
            <option value="rating">{t('restaurants.sortRating')}</option>
            <option value="eta">{t('restaurants.sortEta')}</option>
            <option value="distance">{t('restaurants.sortDistance')}</option>
            <option value="price">{t('restaurants.sortPrice')}</option>
          </select>
        </div>

        {/* Fine-Grained Filter Pills */}
        <div className="flex flex-wrap items-center gap-2 border-t border-[#F5ECE4] pt-3">
          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#777777]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF6B2C]" />
            {t('restaurants.filters')}
          </span>

          <select
            aria-label="Rating filter"
            value={minRating}
            onChange={(e) => setMinRating(e.target.value)}
            className="h-8 rounded-lg border border-[#E8D5C7] bg-white px-2.5 text-xs font-semibold text-[#242424]"
          >
            <option value="">{t('restaurants.anyRating')}</option>
            <option value="4.0">{t('restaurants.rating40')}</option>
            <option value="4.4">{t('restaurants.rating44')}</option>
          </select>

          <select
            aria-label="Delivery time filter"
            value={maxEta}
            onChange={(e) => setMaxEta(e.target.value)}
            className="h-8 rounded-lg border border-[#E8D5C7] bg-white px-2.5 text-xs font-semibold text-[#242424]"
          >
            <option value="">{t('restaurants.anyEta')}</option>
            <option value="25">{t('restaurants.under25')}</option>
            <option value="35">{t('restaurants.under35')}</option>
            <option value="45">{t('restaurants.under45')}</option>
          </select>

          {[
            { band: 1, label: t('restaurants.band1') },
            { band: 2, label: t('restaurants.band2') },
            { band: 3, label: t('restaurants.band3') },
          ].map((p) => {
            const active = priceBandFilter === p.band;
            return (
              <button
                key={p.band}
                type="button"
                onClick={() => setPriceBandFilter(active ? null : p.band)}
                className={`h-8 rounded-lg border px-2.5 text-xs font-bold transition ${
                  active
                    ? 'border-[#FF6B2C] bg-[#FFF1E8] text-[#FF6B2C]'
                    : 'border-[#E8D5C7] bg-white text-[#242424]'
                }`}
              >
                {p.label}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setVegOnly((v) => !v)}
            className={`h-8 rounded-lg border px-2.5 text-xs font-bold transition ${
              vegOnly
                ? 'border-[#22A06B] bg-[#EAF8F1] text-[#22A06B]'
                : 'border-[#E8D5C7] bg-white text-[#242424]'
            }`}
          >
            {t('restaurants.vegOnly')}
          </button>

          <button
            type="button"
            onClick={() => setJainOnly((v) => !v)}
            className={`h-8 rounded-lg border px-2.5 text-xs font-bold transition ${
              jainOnly
                ? 'border-[#22A06B] bg-[#EAF8F1] text-[#22A06B]'
                : 'border-[#E8D5C7] bg-white text-[#242424]'
            }`}
          >
            {t('restaurants.jainFriendly')}
          </button>

          <button
            type="button"
            onClick={() => setIncludeClosed((v) => !v)}
            className={`h-8 rounded-lg border px-2.5 text-xs font-bold transition ${
              includeClosed
                ? 'border-[#FF6B2C] bg-[#FFF1E8] text-[#FF6B2C]'
                : 'border-[#E8D5C7] bg-white text-[#777777]'
            }`}
          >
            {t('restaurants.includeClosed')}
          </button>

          <button
            type="button"
            onClick={resetFilters}
            className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-[#FF6B2C] hover:underline"
          >
            <RotateCcw className="h-3 w-3" />
            {t('common.reset')}
          </button>
        </div>
      </Card>

      {/* Injection Security Notice */}
      {injectionAlerts.length > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-2xl border border-[#FFD2B8] bg-[#FFF1E8] px-4 py-2.5 text-xs text-[#242424]">
          <span>{t('restaurants.securityShield', { count: injectionAlerts.length })}</span>
          <Badge tone="success">{t('common.protected')}</Badge>
        </div>
      )}

      {/* Results Header */}
      <div className="flex items-center justify-between text-xs font-bold text-[#777777]">
        <span className="inline-flex items-center gap-1.5">
          <Filter className="h-3.5 w-3.5 text-[#FF6B2C]" />
          {t('restaurants.foundCount', { count: filteredRestaurants.length })}
        </span>
      </div>

      {/* Results Grid */}
      {loading ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <RestaurantCardSkeleton key={i} />
          ))}
        </div>
      ) : filteredRestaurants.length === 0 ? (
        <EmptyState
          mood="thinking"
          title={t('restaurants.noMatchTitle')}
          description={t('restaurants.noMatchDesc')}
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button variant="outline" onClick={resetFilters}>
                {t('restaurants.clearFilters')}
              </Button>
              <Button variant="primary" onClick={() => navigate('/assistant')}>
                {t('common.askTwiggyAi')}
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {filteredRestaurants.map((rest) => (
            <RestaurantCard key={rest.id} restaurant={rest} />
          ))}
        </div>
      )}
    </div>
  );
}
