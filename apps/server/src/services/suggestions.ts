import type { UserProfile } from '@twiggy/shared';
import { config } from '../config.js';
import type { TwiggyDb } from '../db/index.js';
import { getUserPreferencesSummary, searchRestaurants } from './commerce.js';

interface WeatherSnapshot {
  temperatureC: number;
  condition: string;
  isRainy: boolean;
  isHot: boolean;
  source: 'open-meteo' | 'fallback';
}

const weatherCache = new Map<string, { at: number; data: WeatherSnapshot }>();

function mapWmoCode(code: number): { condition: string; isRainy: boolean } {
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99].includes(code)) {
    return { condition: 'Rainy', isRainy: true };
  }
  if ([0, 1].includes(code)) return { condition: 'Clear', isRainy: false };
  if ([2, 3].includes(code)) return { condition: 'Partly cloudy', isRainy: false };
  return { condition: 'Pleasant', isRainy: false };
}

export async function getCityWeather(lat: number, lng: number): Promise<WeatherSnapshot> {
  const key = `${lat.toFixed(1)},${lng.toFixed(1)}`;
  const cached = weatherCache.get(key);
  if (cached && Date.now() - cached.at < 15 * 60_000) return cached.data;

  if (config.enableLiveWeather) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,weather_code`;
      const res = await fetch(url, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const json = (await res.json()) as { current?: { temperature_2m?: number; weather_code?: number } };
        const temp = Math.round(json.current?.temperature_2m ?? 28);
        const wmo = mapWmoCode(json.current?.weather_code ?? 2);
        const snap: WeatherSnapshot = {
          temperatureC: temp,
          condition: wmo.condition,
          isRainy: wmo.isRainy,
          isHot: temp >= 32,
          source: 'open-meteo',
        };
        weatherCache.set(key, { at: Date.now(), data: snap });
        return snap;
      }
    } catch {
      // Fall back gracefully
    }
  }

  const hour = new Date().getHours();
  const fallback: WeatherSnapshot = {
    temperatureC: hour >= 12 && hour <= 16 ? 31 : 25,
    condition: hour >= 18 ? 'Breezy evening' : 'Warm',
    isRainy: false,
    isHot: hour >= 12 && hour <= 16,
    source: 'fallback',
  };
  weatherCache.set(key, { at: Date.now(), data: fallback });
  return fallback;
}

export async function getSmartSuggestions(db: TwiggyDb, user: UserProfile) {
  const now = new Date();
  const hour = now.getHours();
  const weather = await getCityWeather(user.lat, user.lng);
  const prefs = await getUserPreferencesSummary(db, user);

  let mealSlot = 'Dinner';
  let moodPrompt = 'comforting dinner';
  let preferredQuery = 'biryani';
  let minSpice: number | undefined;
  let maxPrice = Math.min(user.budget, 400);

  if (hour >= 6 && hour < 11) {
    mealSlot = 'Breakfast';
    moodPrompt = 'crispy South Indian breakfast';
    preferredQuery = 'dosa';
    maxPrice = Math.min(user.budget, 300);
  } else if (hour >= 11 && hour < 15) {
    mealSlot = 'Lunch';
    moodPrompt = 'quick filling lunch';
    preferredQuery = user.diet === 'jain' ? 'jain' : 'thali';
  } else if (hour >= 15 && hour < 19) {
    mealSlot = 'Chai-Time Snacks';
    moodPrompt = 'chatpata evening snacks';
    preferredQuery = 'chaat';
    minSpice = 2;
    maxPrice = Math.min(user.budget, 250);
  }

  if (weather.isRainy) {
    moodPrompt = `rainy-day spicy comfort (${weather.temperatureC}°C)`;
    preferredQuery = 'street food';
    minSpice = 3;
  } else if (weather.isHot) {
    moodPrompt = `cool & light for ${weather.temperatureC}°C weather`;
    preferredQuery = hour >= 14 ? 'dessert' : 'healthy';
    minSpice = undefined;
  }

  const found = await searchRestaurants(db, user, {
    query: preferredQuery,
    maxPrice,
    minSpice,
    limit: 3,
    sortBy: 'rating',
  });

  const source = found.restaurants.length > 0 ? found : await searchRestaurants(db, user, { limit: 3, sortBy: 'rating' });
  const picks = source.restaurants
    .flatMap((r) =>
      r.sampleSafeDishes.slice(0, 1).map((d) => ({
        dishId: d.id,
        dishName: d.name,
        restaurantId: r.id,
        restaurantName: r.name,
        price: d.price,
        etaMinutes: d.etaMinutes,
        spiceLevel: d.spiceLevel,
        reason: weather.isRainy ? 'Perfect for rainy weather' : weather.isHot ? 'Light & refreshing' : `${mealSlot} pick`,
      })),
    )
    .slice(0, 3);

  return {
    mealSlot,
    weather,
    headline: `${mealSlot} in ${user.city} · ${weather.temperatureC}°C ${weather.condition}`,
    promptSuggestion: moodPrompt,
    usual: prefs.usualDish
      ? {
          ...prefs.usualDish,
          prompt: `Order my usual ${prefs.usualDish.name} from ${prefs.usualDish.restaurantName}`,
        }
      : null,
    favoriteRestaurant: prefs.favoriteRestaurant,
    picks,
  };
}
