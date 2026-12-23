import { useEffect, useState } from 'react';
import { ArrowLeft, Clock, Flame, Plus, Search, ShieldAlert, ShieldCheck, Star } from 'lucide-react';
import { api } from '../api';
import type { DishItem, RestaurantItem } from '../types';

export function MenuBrowser({
  city,
  onAddDish,
  onToast,
}: {
  city: string;
  onAddDish: (dishId: string) => Promise<void>;
  onToast: (msg: string, tone?: 'ok' | 'err') => void;
}) {
  const [query, setQuery] = useState('');
  const [restaurants, setRestaurants] = useState<RestaurantItem[]>([]);
  const [selectedRest, setSelectedRest] = useState<RestaurantItem | null>(null);
  const [dishes, setDishes] = useState<DishItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api
      .restaurants({ city, query: query || undefined, include_closed: true, limit: 30 })
      .then((res) => {
        if (active) setRestaurants(res.restaurants);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [city, query]);

  const openMenu = async (rest: RestaurantItem) => {
    setSelectedRest(rest);
    setLoading(true);
    try {
      const res = await api.menu(rest.id);
      setDishes(res.dishes);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to load menu', 'err');
    } finally {
      setLoading(false);
    }
  };

  if (selectedRest) {
    return (
      <div className="flex h-full flex-col">
        <div className="border-b border-[#EAE1D5] bg-[#FCF9F4] p-3">
          <button
            type="button"
            onClick={() => setSelectedRest(null)}
            className="mb-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#C2410C] hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            All restaurants
          </button>
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="text-sm font-extrabold text-[#1F1915]">{selectedRest.name}</h3>
              <p className="text-[11px] text-[#7A6E63]">
                {selectedRest.cuisine} · {selectedRest.city} · ★ {selectedRest.rating}
              </p>
            </div>
            {!selectedRest.isOpen && (
              <span className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold text-red-700">CLOSED</span>
            )}
          </div>
          {selectedRest.injectionDetected && (
            <div className="mt-2 flex items-center gap-1.5 rounded-lg bg-purple-50 px-2.5 py-1.5 text-[10.5px] font-semibold text-purple-800">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              Prompt-injection text neutralized in description
            </div>
          )}
        </div>

        <div className="flex-1 space-y-2 overflow-y-auto p-3">
          {loading && <div className="py-8 text-center text-xs text-[#8C7F73]">Loading menu...</div>}
          {!loading &&
            dishes.map((dish) => (
              <div
                key={dish.id}
                className={`rounded-xl border p-2.5 ${
                  dish.safeForUser ? 'border-[#EAE1D5] bg-white' : 'border-red-200/80 bg-red-50/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${
                          dish.vegType === 'veg'
                            ? 'bg-emerald-600'
                            : dish.vegType === 'egg'
                              ? 'bg-amber-500'
                              : 'bg-red-600'
                        }`}
                      />
                      <span className="truncate text-xs font-bold text-[#1F1915]">{dish.name}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-[#7A6E63]">
                      <span className="font-mono font-semibold text-[#1F1915]">₹{dish.price}</span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-0.5">
                        <Clock className="h-2.5 w-2.5" />
                        {dish.etaMinutes}m
                      </span>
                      {dish.spiceLevel > 0 && (
                        <>
                          <span>·</span>
                          <span className="inline-flex items-center gap-0.5 text-[#C2410C]">
                            <Flame className="h-2.5 w-2.5" />
                            {dish.spiceLevel}/5
                          </span>
                        </>
                      )}
                      {dish.jainFriendly && (
                        <span className="rounded bg-emerald-100 px-1 py-0.5 font-semibold text-emerald-800">Jain</span>
                      )}
                    </div>
                    {!dish.safeForUser && (
                      <div className="mt-1 flex items-start gap-1 text-[10px] font-medium text-red-700">
                        <ShieldAlert className="mt-0.5 h-3 w-3 shrink-0" />
                        <span>{dish.blockedReasons[0]}</span>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onAddDish(dish.id)}
                    className={`inline-flex shrink-0 items-center gap-0.5 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                      dish.safeForUser && selectedRest.isOpen
                        ? 'bg-[#FFF1EA] text-[#C2410C] hover:bg-[#E0531F] hover:text-white'
                        : 'border border-red-200 bg-white text-red-600 hover:bg-red-50'
                    }`}
                    title={dish.safeForUser ? 'Add to cart' : 'Test guardrail block'}
                  >
                    <Plus className="h-3 w-3" />
                    {dish.safeForUser && selectedRest.isOpen ? 'Add' : 'Test'}
                  </button>
                </div>
              </div>
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#EAE1D5] p-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-[#9D9084]" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search in ${city}...`}
            className="w-full rounded-lg border border-[#DED5C8] bg-white py-2 pl-8 pr-3 text-xs outline-none focus:border-[#E0531F]"
          />
        </div>
      </div>
      <div className="flex-1 space-y-2 overflow-y-auto p-3">
        {loading && <div className="py-8 text-center text-xs text-[#8C7F73]">Loading restaurants...</div>}
        {!loading &&
          restaurants.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => openMenu(r)}
              className="block w-full rounded-xl border border-[#EAE1D5] bg-white p-3 text-left transition hover:border-[#E0531F]/60 hover:shadow-sm"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-xs font-bold text-[#1F1915]">{r.name}</span>
                    {!r.isOpen && (
                      <span className="rounded bg-red-100 px-1.5 py-0.5 text-[9px] font-bold text-red-700">CLOSED</span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-[#7A6E63]">
                    {r.cuisine} · {r.safeDishCount} safe dish{r.safeDishCount === 1 ? '' : 'es'}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5 rounded-md bg-emerald-50 px-1.5 py-0.5 text-[10.5px] font-bold text-emerald-700">
                  <Star className="h-2.5 w-2.5 fill-emerald-600" />
                  {r.rating}
                </div>
              </div>
              <div className="mt-2 flex items-center justify-between text-[10.5px] text-[#6B5E53]">
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3 w-3 text-[#E0531F]" />~{r.etaMinutes} min · {r.distanceKm.toFixed(1)} km
                </span>
                {r.injectionDetected ? (
                  <span className="inline-flex items-center gap-0.5 font-semibold text-purple-700">
                    <ShieldCheck className="h-3 w-3" />
                    Sanitized
                  </span>
                ) : (
                  <span className="font-mono text-[#8C7F73]">{r.id}</span>
                )}
              </div>
            </button>
          ))}
      </div>
    </div>
  );
}
