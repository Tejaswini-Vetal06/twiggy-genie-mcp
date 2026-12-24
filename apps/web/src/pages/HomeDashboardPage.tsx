import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Clock,
  CloudSun,
  Flame,
  History,
  RotateCcw,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { DishCard, RestaurantCard, type DishCardItem } from '../components/food';
import { Badge, Button, Card, EmptyState, GenieMascot, RestaurantCardSkeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useChat } from '../context/ChatContext';
import { formatInr, POPULAR_FOOD_CATEGORIES } from '../utils/format';
import type { RestaurantItem } from '../types';

const AI_PROMPT_EXAMPLES = [
  'Find me spicy paneer pizza under ₹300.',
  'I want healthy vegetarian food.',
  'Show me the best-rated restaurants nearby.',
  'Order something for two people.',
  'Find food under ₹200.',
];

export function HomeDashboardPage() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const { orders, suggestions, sendMessage, setDrawerOpen } = useChat();
  const navigate = useNavigate();

  const [restaurants, setRestaurants] = useState<RestaurantItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickPrompt, setQuickPrompt] = useState('');

  useEffect(() => {
    if (!user) return;
    let active = true;
    setLoading(true);
    api
      .restaurants({ city: user.city, sort_by: 'rating', limit: 12 })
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
  }, [user]);

  const askTwiggyPrompt = (promptText: string) => {
    const clean = promptText.trim();
    if (!clean) {
      navigate('/assistant');
      return;
    }
    setDrawerOpen(true);
    void sendMessage(clean);
  };

  // Extract real dishes from top restaurants in user's city
  const trendingDishes = useMemo<DishCardItem[]>(() => {
    const items: DishCardItem[] = [];
    for (const rest of restaurants) {
      for (const d of rest.sampleSafeDishes ?? []) {
        items.push({
          id: d.id,
          restaurantId: rest.id,
          restaurantName: rest.name,
          restaurantIsOpen: rest.isOpen,
          name: d.name,
          vegType: d.vegType,
          jainFriendly: d.jainFriendly,
          spiceLevel: d.spiceLevel,
          price: d.price,
          etaMinutes: d.etaMinutes,
          rating: d.rating,
          safeForUser: true,
          cuisineHint: rest.cuisine,
        });
      }
    }
    return items.slice(0, 8);
  }, [restaurants]);

  const bestsellers = useMemo(
    () => [...trendingDishes].sort((a, b) => b.rating - a.rating).slice(0, 4),
    [trendingDishes],
  );

  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-6 sm:px-6">
      {/* MAIN HERO SECTION + AI ASSISTANT BANNER */}
      <section className="relative overflow-hidden rounded-3xl border border-[#FFD2B8] bg-gradient-to-br from-[#FFF1E8] via-[#FFFFFF] to-[#FFD2B8]/40 p-6 shadow-[0_14px_38px_rgba(255,107,44,0.1)] sm:p-8">
        <div className="grid items-center gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="primary">
                <Sparkles className="h-3 w-3" />
                Craving? Just Ask Twiggy!
              </Badge>
              {suggestions && (
                <Badge tone="neutral" className="bg-white">
                  <CloudSun className="h-3 w-3 text-[#FF6B2C]" />
                  {suggestions.headline}
                </Badge>
              )}
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-[#242424] sm:text-4xl">
              Hey{user ? `, ${user.name.split(' ')[0]}` : ''}! What are you craving today?
            </h1>
            <p className="max-w-2xl text-sm leading-relaxed text-[#777777]">
              Tell Twiggy Genie your craving, budget, or spice level in natural language. Every recommendation is
              verified against your <strong className="text-[#242424]">{user?.diet.toUpperCase()}</strong> diet
              {user && user.allergens.length > 0 ? ` and blocks ${user.allergens.join(', ')}` : ''}.
            </p>

            {/* Quick AI Input */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                askTwiggyPrompt(quickPrompt || 'Suggest something delicious under my budget');
                setQuickPrompt('');
              }}
              className="flex flex-col gap-2.5 sm:flex-row"
            >
              <input
                value={quickPrompt}
                onChange={(e) => setQuickPrompt(e.target.value)}
                placeholder="Try “spicy paneer pizza under ₹300” or “healthy vegetarian food”..."
                className="h-12 flex-1 rounded-2xl border border-[#FFD2B8] bg-white px-4 text-sm text-[#242424] shadow-xs outline-none transition placeholder:text-[#9E948C] focus:border-[#FF6B2C]"
              />
              <Button
                type="submit"
                size="lg"
                leftIcon={<Sparkles className="h-4 w-4" />}
                className="shrink-0"
              >
                Ask Twiggy
              </Button>
            </form>

            {/* AI Prompt Examples */}
            <div className="flex flex-wrap gap-2 pt-1">
              {AI_PROMPT_EXAMPLES.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => askTwiggyPrompt(prompt)}
                  className="rounded-full border border-[#FFD2B8] bg-white px-3 py-1.5 text-xs font-semibold text-[#242424] shadow-2xs transition hover:border-[#FF6B2C] hover:bg-[#FFF1E8] hover:text-[#FF6B2C]"
                >
                  ✨ {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-col items-center justify-center rounded-3xl border border-[#FFD2B8]/70 bg-white/85 p-5 text-center lg:col-span-4">
            <GenieMascot size={118} mood="waving" />
            <div className="mt-2 text-sm font-extrabold text-[#242424]">Twiggy AI Assistant</div>
            <div className="mt-0.5 text-xs text-[#777777]">Live MCP ordering · Voice &amp; Multi-turn</div>
            <Button
              variant="secondary"
              size="sm"
              className="mt-3 w-full"
              onClick={() => navigate('/assistant')}
              rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
            >
              Open Full AI Chat
            </Button>
          </div>
        </div>
      </section>

      {/* POPULAR FOOD CATEGORIES */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-extrabold text-[#242424]">Popular Categories</h2>
          <Link to="/restaurants" className="text-xs font-bold text-[#FF6B2C] hover:underline">
            Explore all
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8">
          {POPULAR_FOOD_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => navigate(`/restaurants?query=${encodeURIComponent(cat.query)}`)}
              className="flex flex-col items-center justify-center gap-2 rounded-2xl border border-[#F0E3DA] bg-white p-3.5 text-center shadow-2xs transition hover:-translate-y-0.5 hover:border-[#FF6B2C] hover:bg-[#FFF1E8]/55"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#FFF1E8] text-2xl">
                {cat.emoji}
              </span>
              <span className="text-xs font-extrabold text-[#242424]">{cat.label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* OFFERS & PERSONALIZED RECOMMENDATIONS */}
      <section className="grid gap-4 lg:grid-cols-3">
        <Card className="border-[#FFD2B8] bg-gradient-to-br from-[#FF6B2C] to-[#FF8A52] text-white lg:col-span-2">
          <div className="flex h-full flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-1 text-[11px] font-extrabold">
                <Tag className="h-3 w-3" /> Offers &amp; Discounts
              </span>
              <h2 className="text-xl font-extrabold">Flat ₹50 OFF &amp; Priority Prep in {user?.city}</h2>
              <p className="max-w-md text-xs text-[#FFF1E8]">
                Browse top-rated kitchens near {user?.address} or let Twiggy build a fast meal combo under ₹300.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => navigate('/restaurants?sort_by=rating')}
                  className="rounded-xl bg-white px-4 py-2 text-xs font-extrabold text-[#FF6B2C] transition hover:bg-[#FFF1E8]"
                >
                  Browse Top Offers
                </button>
                <button
                  type="button"
                  onClick={() => askTwiggyPrompt('Find spicy veg food under ₹300')}
                  className="rounded-xl border border-white/40 bg-white/15 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-white/25"
                >
                  Ask Genie for Deals
                </button>
              </div>
            </div>
            <div className="shrink-0 rounded-2xl bg-white/15 px-4 py-3 text-center backdrop-blur-xs">
              <div className="text-[11px] font-bold uppercase text-[#FFF1E8]">Your Budget</div>
              <div className="text-2xl font-extrabold">{formatInr(user?.budget ?? 500)}</div>
              <div className="text-[10.5px] text-[#FFF1E8]">Auto-enforced by Genie</div>
            </div>
          </div>
        </Card>

        {/* Personalized Pick / Usual */}
        <Card className="flex flex-col justify-between bg-[#FFFDFC]">
          <div>
            <div className="flex items-center gap-1.5 text-xs font-extrabold text-[#FF6B2C]">
              <Sparkles className="h-4 w-4" />
              Personalized for You
            </div>
            {suggestions?.usual ? (
              <>
                <h3 className="mt-2 text-base font-extrabold text-[#242424]">
                  Your Usual: {suggestions.usual.name}
                </h3>
                <p className="mt-1 text-xs text-[#777777]">
                  From {suggestions.usual.restaurantName} · {formatInr(suggestions.usual.price)}
                </p>
              </>
            ) : (
              <>
                <h3 className="mt-2 text-base font-extrabold text-[#242424]">
                  {suggestions?.promptSuggestion
                    ? `Try ${suggestions.promptSuggestion}`
                    : `Handpicked for ${user?.city ?? 'your city'}`}
                </h3>
                <p className="mt-1 text-xs text-[#777777]">
                  Curated from {suggestions?.mealSlot ?? 'today’s'} weather and your safety profile.
                </p>
              </>
            )}
          </div>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4 w-full"
            onClick={() =>
              askTwiggyPrompt(
                suggestions?.usual?.prompt ??
                  `Suggest ${suggestions?.promptSuggestion ?? 'something delicious'} under ₹${user?.budget ?? 400}`,
              )
            }
          >
            Order Personalized Pick
          </Button>
        </Card>
      </section>

      {/* RECOMMENDED RESTAURANTS */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-extrabold text-[#242424]">Recommended Restaurants in {user?.city}</h2>
            <p className="text-xs text-[#777777]">Sorted by highest rating with verified allergen &amp; diet menus</p>
          </div>
          <Link to="/restaurants" className="inline-flex items-center gap-1 text-xs font-bold text-[#FF6B2C] hover:underline">
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <RestaurantCardSkeleton key={i} />
            ))}
          </div>
        ) : restaurants.length === 0 ? (
          <EmptyState
            title={`No restaurants loaded in ${user?.city ?? 'your city'}`}
            description="Try exploring all cities or updating your profile city."
            action={
              <Button variant="primary" size="sm" onClick={() => navigate('/restaurants')}>
                Explore Restaurants
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {restaurants.slice(0, 6).map((rest) => (
              <RestaurantCard key={rest.id} restaurant={rest} />
            ))}
          </div>
        )}
      </section>

      {/* TRENDING DISHES & BESTSELLERS */}
      {trendingDishes.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-[#FF6B2C]" />
              <div>
                <h2 className="text-lg font-extrabold text-[#242424]">Trending Dishes</h2>
                <p className="text-xs text-[#777777]">Safe picks ready to add in one tap</p>
              </div>
            </div>
            <Link to="/restaurants" className="text-xs font-bold text-[#FF6B2C] hover:underline">
              Browse menus
            </Link>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {trendingDishes.slice(0, 4).map((dish) => (
              <DishCard key={dish.id} dish={dish} />
            ))}
          </div>
        </section>
      )}

      {/* BESTSELLERS */}
      {bestsellers.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <Flame className="h-5 w-5 text-[#FF6B2C]" />
            <div>
              <h2 className="text-lg font-extrabold text-[#242424]">Bestsellers Near You</h2>
              <p className="text-xs text-[#777777]">Top-rated dishes across {user?.city}</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {bestsellers.map((dish) => (
              <DishCard key={`best-${dish.id}`} dish={dish} />
            ))}
          </div>
        </section>
      )}

      {/* RECENTLY ORDERED */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <History className="h-5 w-5 text-[#FF6B2C]" />
            <h2 className="text-lg font-extrabold text-[#242424]">Recently Ordered</h2>
          </div>
          <Link to="/orders" className="text-xs font-bold text-[#FF6B2C] hover:underline">
            All orders
          </Link>
        </div>

        {orders.length === 0 ? (
          <Card className="flex flex-col items-center justify-between gap-3 bg-[#FFFDFC] sm:flex-row">
            <div>
              <h3 className="text-sm font-extrabold text-[#242424]">No recent orders yet</h3>
              <p className="text-xs text-[#777777]">
                Order from any restaurant or ask Twiggy Genie — your live &amp; past orders will appear here.
              </p>
            </div>
            <Button variant="primary" size="sm" onClick={() => navigate('/assistant')}>
              Order with Genie
            </Button>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {orders.slice(0, 2).map((ord) => (
              <Card key={ord.id} className="flex flex-col justify-between gap-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#242424]">{ord.id}</span>
                      <Badge tone={ord.status === 'DELIVERED' ? 'success' : ord.status === 'CANCELLED' ? 'error' : 'accent'}>
                        {ord.status.replace(/_/g, ' ')}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-[#777777]">
                      {ord.restaurantNames.join(', ')} · {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                    </p>
                  </div>
                  <span className="text-sm font-extrabold text-[#242424]">{formatInr(ord.total)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-[#F5ECE4] pt-2.5 text-xs">
                  <span className="inline-flex items-center gap-1 text-[#777777]">
                    <Clock className="h-3.5 w-3.5 text-[#FF6B2C]" />
                    {new Date(ord.createdAt).toLocaleDateString()}
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={async () => {
                        for (const item of ord.items) {
                          await addToCart(item.dishId, item.quantity, { silent: true });
                        }
                        navigate('/cart');
                      }}
                      leftIcon={<RotateCcw className="h-3 w-3" />}
                    >
                      Reorder
                    </Button>
                    <Button variant="secondary" size="sm" onClick={() => navigate(`/orders/${ord.id}`)}>
                      Track
                    </Button>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
