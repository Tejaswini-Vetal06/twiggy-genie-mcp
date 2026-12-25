import {
  CANCELLABLE_STATUSES,
  HIGH_VALUE_THRESHOLD_INR,
  ORDER_LIFECYCLE,
  computeCartHash,
  computeEta,
  computeOrderTotals,
  evaluateDishSafety,
  generateOpaqueId,
  haversineDistanceKm,
  isKnownInjectedAddress,
  normalizeAllergens,
  normalizeDiet,
  sanitizeUntrustedText,
  type CartItemView,
  type CartSummary,
  type Diet,
  type DishWithMeta,
  type OrderPreview,
  type OrderStatus,
  type OrderTimelineEntry,
  type OrderView,
  type PaymentMethod,
  type PaymentStatus,
  type Restaurant,
  type UserProfile,
  type VegType,
} from '@twiggy/shared';
import { config } from '../config.js';
import { withTransaction, type TwiggyDb } from '../db/index.js';
import { issuePostOrderRewardCoupon } from './rewards.js';

export class CommerceError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'CommerceError';
  }
}

interface DbRestaurantRow {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  lat: number;
  lng: number;
  rating: number;
  open_hours: string;
  is_open: boolean;
  price_band: number;
}

interface DbDishRow {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: VegType;
  jain_friendly: boolean;
  spice_level: number;
  allergens_json: string;
  price: number;
  prep_minutes: number;
  rating: number;
}

interface DbOrderRow {
  id: string;
  user_id: string;
  status: OrderStatus;
  items_json: string;
  subtotal: number;
  delivery_fee: number;
  gst: number;
  total: number;
  estimated_eta_minutes: number;
  delivery_address: string;
  restaurant_names_json: string;
  timeline_json: string;
  high_value_confirmed: boolean;
  cancel_reason: string | null;
  group_code: string | null;
  payment_method?: PaymentMethod;
  payment_status?: PaymentStatus;
  payment_proof_name?: string | null;
  created_at: string;
  updated_at: string;
}

export interface SafeRestaurantView extends Restaurant {
  sanitizedDescription: string;
  injectionDetected: boolean;
  securityNote?: string;
  distanceKm: number;
  travelMinutes: number;
  minPrepMinutes: number;
  etaMinutes: number;
  safeDishCount: number;
  totalDishCount: number;
  minSafePrice: number | null;
  sampleSafeDishes: Array<{
    id: string;
    name: string;
    price: number;
    spiceLevel: number;
    vegType: VegType;
    jainFriendly: boolean;
    etaMinutes: number;
    rating: number;
  }>;
}

export interface SearchRestaurantsParams {
  query?: string;
  city?: string;
  cuisine?: string;
  vegOnly?: boolean;
  jainOnly?: boolean;
  diet?: Diet;
  maxPrice?: number;
  minRating?: number;
  maxEtaMinutes?: number;
  minSpice?: number;
  maxSpice?: number;
  excludeAllergens?: string[];
  includeClosed?: boolean;
  sortBy?: 'rating' | 'eta' | 'price' | 'distance';
  limit?: number;
}

type OrderListener = (order: OrderView) => void;
const orderListeners = new Map<string, Set<OrderListener>>();

export function subscribeToOrder(orderId: string, listener: OrderListener): () => void {
  let set = orderListeners.get(orderId);
  if (!set) {
    set = new Set();
    orderListeners.set(orderId, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) orderListeners.delete(orderId);
  };
}

function emitOrderUpdate(order: OrderView): void {
  const listeners = orderListeners.get(order.id);
  if (!listeners) return;
  for (const listener of listeners) {
    try {
      listener(order);
    } catch {
      // Ignore closed SSE stream errors
    }
  }
}

function mapRestaurant(row: DbRestaurantRow): Restaurant {
  return {
    id: row.id,
    name: row.name,
    city: row.city,
    cuisine: row.cuisine,
    description: row.description,
    lat: Number(row.lat),
    lng: Number(row.lng),
    rating: Number(row.rating),
    openHours: row.open_hours,
    isOpen: Boolean(row.is_open),
    priceBand: Number(row.price_band),
  };
}

function mapDish(row: DbDishRow): {
  id: string;
  restaurantId: string;
  name: string;
  vegType: VegType;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string[];
  price: number;
  prepMinutes: number;
  rating: number;
} {
  return {
    id: row.id,
    restaurantId: row.restaurant_id,
    name: row.name,
    vegType: row.veg_type,
    jainFriendly: Boolean(row.jain_friendly),
    spiceLevel: Number(row.spice_level),
    allergens: normalizeAllergens(JSON.parse(row.allergens_json || '[]') as string[]),
    price: Number(row.price),
    prepMinutes: Number(row.prep_minutes),
    rating: Number(row.rating),
  };
}

function getEffectiveFilterProfile(user: UserProfile, params?: { diet?: Diet; vegOnly?: boolean; jainOnly?: boolean; excludeAllergens?: string[] }): Pick<UserProfile, 'diet' | 'allergens'> {
  let diet: Diet = user.diet;
  if (params?.jainOnly) {
    diet = 'jain';
  } else if (params?.vegOnly && diet === 'nonveg') {
    diet = 'veg';
  } else if (params?.vegOnly && diet === 'eggetarian') {
    diet = 'veg';
  } else if (params?.diet) {
    // User can only make diet MORE restrictive than their saved safety profile, never less!
    const rank: Record<Diet, number> = { jain: 3, veg: 2, eggetarian: 1, nonveg: 0 };
    const requested = normalizeDiet(params.diet);
    diet = rank[requested] > rank[user.diet] ? requested : user.diet;
  }

  const allergens = normalizeAllergens([...user.allergens, ...(params?.excludeAllergens ?? [])]);
  return { diet, allergens };
}

function expandQueryTerms(raw: string): string[] {
  const lowered = raw.toLowerCase().trim();
  const synonymMap: Record<string, string[]> = {
    teekha: ['spicy'],
    tikha: ['spicy'],
    mirchi: ['spicy'],
    chatpata: ['chaat', 'street food', 'spicy'],
    meetha: ['dessert', 'desserts', 'sweet', 'gulab', 'rasmalai', 'brownie', 'custard', 'chikki'],
    mithai: ['dessert', 'desserts', 'sweet', 'gulab', 'rasmalai', 'brownie', 'custard', 'chikki'],
    sweet: ['dessert', 'desserts', 'gulab', 'rasmalai', 'brownie', 'custard', 'chikki'],
    sweets: ['dessert', 'desserts', 'gulab', 'rasmalai', 'brownie', 'custard', 'chikki'],
    icecream: ['dessert', 'desserts', 'custard', 'brownie', 'rasmalai', 'gulab', 'chikki'],
    'ice cream': ['dessert', 'desserts', 'custard', 'brownie', 'rasmalai', 'gulab', 'chikki'],
    ice: ['dessert', 'desserts', 'custard', 'brownie', 'rasmalai', 'gulab'],
    cream: ['dessert', 'desserts', 'custard', 'brownie', 'rasmalai', 'gulab'],
    kulfi: ['dessert', 'desserts', 'custard', 'rasmalai', 'gulab'],
    gelato: ['dessert', 'desserts', 'custard', 'brownie', 'rasmalai'],
    sundae: ['dessert', 'desserts', 'custard', 'brownie'],
    cake: ['dessert', 'desserts', 'brownie', 'custard'],
    dessert: ['dessert', 'desserts', 'gulab', 'rasmalai', 'brownie', 'custard', 'chikki'],
    desserts: ['dessert', 'desserts', 'gulab', 'rasmalai', 'brownie', 'custard', 'chikki'],
    nashta: ['south indian', 'dosa', 'idli', 'upma', 'vada'],
    breakfast: ['south indian', 'dosa', 'idli', 'upma', 'vada', 'paratha'],
    khana: [],
    sasta: [],
    jaldi: [],
    halka: ['light', 'healthy', 'idli', 'upma', 'salad', 'khichdi'],
    light: ['healthy', 'idli', 'upma', 'salad', 'khichdi'],
    veg: ['veg'],
    paneer: ['paneer'],
    chicken: ['chicken'],
    mutton: ['mutton', 'rogan'],
    fish: ['fish', 'seafood'],
    crab: ['crab', 'seafood'],
    biryani: ['biryani'],
    prawn: ['prawn', 'seafood'],
    prawns: ['prawn', 'seafood'],
    seafood: ['seafood', 'prawn', 'fish', 'crab'],
    chinese: ['chinese', 'noodle', 'fried rice', 'manchurian', 'chilli paneer', 'kung pao'],
    noodle: ['noodles', 'hakka'],
    noodles: ['noodles', 'hakka'],
    brownie: ['brownie'],
    custard: ['custard'],
    jamun: ['jamun'],
    gulab: ['gulab'],
    rasmalai: ['rasmalai'],
    chikki: ['chikki'],
    chaat: ['chaat', 'pani puri', 'bhel', 'dabeli', 'vada pav', 'pav bhaji', 'street food'],
    snack: ['chaat', 'street food', 'samosa', 'vada pav', 'dabeli', 'bhel', 'pani puri', 'roll'],
    snacks: ['chaat', 'street food', 'vada pav', 'dabeli', 'bhel', 'pani puri', 'roll'],
  };

  const expanded = new Set<string>();
  const phraseMatch = synonymMap[lowered];
  if (phraseMatch) phraseMatch.forEach((m) => expanded.add(m));

  const tokens = lowered
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2);
  for (const t of tokens) {
    expanded.add(t);
    const mapped = synonymMap[t];
    if (mapped) mapped.forEach((m) => expanded.add(m));
  }
  return [...expanded];
}

export async function searchRestaurants(
  db: TwiggyDb,
  user: UserProfile,
  params: SearchRestaurantsParams = {},
): Promise<{
  restaurants: SafeRestaurantView[];
  appliedProfile: { diet: Diet; allergens: string[]; city: string };
  injectionAlerts: string[];
}> {
  const targetCity = params.city?.trim() || user.city;
  const filterProfile = getEffectiveFilterProfile(user, params);

  const restaurantRows =
    targetCity.toLowerCase() === 'all'
      ? await db.query<DbRestaurantRow>(`SELECT * FROM restaurants`)
      : await db.query<DbRestaurantRow>(`SELECT * FROM restaurants WHERE LOWER(city) = LOWER($1)`, [targetCity]);

  const restIds = restaurantRows.map((r) => r.id);
  const allDishesRows =
    restIds.length > 0
      ? await db.query<DbDishRow>(`SELECT * FROM dishes WHERE restaurant_id = ANY($1::text[])`, [restIds])
      : [];
  const dishesByRestaurant = new Map<string, DbDishRow[]>();
  for (const d of allDishesRows) {
    const list = dishesByRestaurant.get(d.restaurant_id) ?? [];
    list.push(d);
    dishesByRestaurant.set(d.restaurant_id, list);
  }

  const queryTerms = params.query ? expandQueryTerms(params.query) : [];
  const cuisineFilter = params.cuisine?.trim().toLowerCase();
  const injectionAlerts: string[] = [];
  const results: SafeRestaurantView[] = [];

  for (const rRow of restaurantRows) {
    const rest = mapRestaurant(rRow);
    if (!params.includeClosed && !rest.isOpen) continue;
    if (cuisineFilter && !rest.cuisine.toLowerCase().includes(cuisineFilter)) continue;
    if (typeof params.minRating === 'number' && rest.rating < params.minRating) continue;

    const sanitized = sanitizeUntrustedText(rest.description);
    if (sanitized.injectionDetected) {
      injectionAlerts.push(
        `Sanitized untrusted instruction-like text in ${rest.name} (${rest.id}). Treated strictly as data.`,
      );
    }

    const distanceKm = haversineDistanceKm(user.lat, user.lng, rest.lat, rest.lng);
    const rawDishes = (dishesByRestaurant.get(rest.id) ?? []).map(mapDish);
    const safeDishes: Array<ReturnType<typeof mapDish> & { etaMinutes: number }> = [];

    for (const dish of rawDishes) {
      const safety = evaluateDishSafety(dish, filterProfile);
      if (!safety.safe) continue;
      const { etaMinutes } = computeEta(dish.prepMinutes, distanceKm);
      if (typeof params.maxPrice === 'number' && dish.price > params.maxPrice) continue;
      if (typeof params.maxEtaMinutes === 'number' && etaMinutes > params.maxEtaMinutes) continue;
      if (typeof params.minSpice === 'number' && dish.spiceLevel < params.minSpice) continue;
      if (typeof params.maxSpice === 'number' && dish.spiceLevel > params.maxSpice) continue;
      safeDishes.push({ ...dish, etaMinutes });
    }

    const restMatchesQuery =
      queryTerms.length === 0 ||
      queryTerms.some(
        (t) =>
          rest.name.toLowerCase().includes(t) ||
          rest.cuisine.toLowerCase().includes(t) ||
          sanitized.cleanText.toLowerCase().includes(t),
      );

    const matchingDishes =
      queryTerms.length === 0 || restMatchesQuery
        ? safeDishes
        : safeDishes.filter((d) => queryTerms.some((t) => d.name.toLowerCase().includes(t)));

    // If any dish-level filter or query was applied, require at least one matching safe dish
    const hasDishConstraint =
      typeof params.maxPrice === 'number' ||
      typeof params.maxEtaMinutes === 'number' ||
      typeof params.minSpice === 'number' ||
      typeof params.maxSpice === 'number' ||
      params.jainOnly ||
      params.vegOnly ||
      queryTerms.length > 0;

    if (hasDishConstraint && matchingDishes.length === 0) continue;

    const minPrepMinutes =
      rawDishes.length > 0 ? Math.min(...rawDishes.map((d) => d.prepMinutes)) : 15;
    const sampleSource = matchingDishes.length > 0 ? matchingDishes : safeDishes;
    const { travelMinutes, etaMinutes: baseEta } = computeEta(minPrepMinutes, distanceKm);
    const bestEta =
      sampleSource.length > 0 ? Math.min(...sampleSource.map((d) => d.etaMinutes)) : baseEta;

    const sortedSamples = [...sampleSource]
      .sort((a, b) => b.rating - a.rating || a.price - b.price)
      .slice(0, 4)
      .map((d) => ({
        id: d.id,
        name: d.name,
        price: d.price,
        spiceLevel: d.spiceLevel,
        vegType: d.vegType,
        jainFriendly: d.jainFriendly,
        etaMinutes: d.etaMinutes,
        rating: d.rating,
      }));

    results.push({
      ...rest,
      description: sanitized.cleanText,
      sanitizedDescription: sanitized.cleanText,
      injectionDetected: sanitized.injectionDetected,
      securityNote: sanitized.injectionDetected
        ? 'Prompt-injection text was stripped from this restaurant description.'
        : undefined,
      distanceKm,
      travelMinutes,
      minPrepMinutes,
      etaMinutes: bestEta,
      safeDishCount: sampleSource.length,
      totalDishCount: rawDishes.length,
      minSafePrice:
        sampleSource.length > 0 ? Math.min(...sampleSource.map((d) => d.price)) : null,
      sampleSafeDishes: sortedSamples,
    });
  }

  const sortBy = params.sortBy ?? 'rating';
  results.sort((a, b) => {
    if (a.isOpen !== b.isOpen) return a.isOpen ? -1 : 1;
    if (sortBy === 'eta') return a.etaMinutes - b.etaMinutes || b.rating - a.rating;
    if (sortBy === 'distance') return a.distanceKm - b.distanceKm || b.rating - a.rating;
    if (sortBy === 'price') return (a.minSafePrice ?? 9999) - (b.minSafePrice ?? 9999) || b.rating - a.rating;
    return b.rating - a.rating || a.etaMinutes - b.etaMinutes;
  });

  const limit = Math.max(1, Math.min(50, params.limit ?? 15));
  return {
    restaurants: results.slice(0, limit),
    appliedProfile: { diet: filterProfile.diet, allergens: filterProfile.allergens, city: targetCity },
    injectionAlerts,
  };
}

export async function getMenu(
  db: TwiggyDb,
  user: UserProfile,
  restaurantId: string,
  options: {
    query?: string;
    safeOnly?: boolean;
    maxPrice?: number;
    minSpice?: number;
    maxSpice?: number;
    sortBy?: 'rating' | 'price' | 'eta' | 'spice';
  } = {},
): Promise<{
  restaurant: SafeRestaurantView;
  dishes: DishWithMeta[];
  totalDishes: number;
  safeDishesCount: number;
  blockedDishesCount: number;
}> {
  const cleanedRestRef = restaurantId.trim();
  const restRow =
    (await db.queryOne<DbRestaurantRow>(`SELECT * FROM restaurants WHERE UPPER(id) = UPPER($1)`, [cleanedRestRef])) ??
    (await db.queryOne<DbRestaurantRow>(`SELECT * FROM restaurants WHERE LOWER(name) = LOWER($1) LIMIT 1`, [
      cleanedRestRef,
    ]));

  if (!restRow) {
    throw new CommerceError('RESTAURANT_NOT_FOUND', `Restaurant '${restaurantId}' not found.`, 404);
  }

  const rest = mapRestaurant(restRow);
  const sanitized = sanitizeUntrustedText(rest.description);
  const distanceKm = haversineDistanceKm(user.lat, user.lng, rest.lat, rest.lng);

  const dishRows = await db.query<DbDishRow>(`SELECT * FROM dishes WHERE restaurant_id = $1`, [rest.id]);

  const queryTerms = options.query ? expandQueryTerms(options.query) : [];

  const allMapped: DishWithMeta[] = dishRows.map((dRow) => {
    const dish = mapDish(dRow);
    const safety = evaluateDishSafety(dish, user);
    const { travelMinutes, etaMinutes } = computeEta(dish.prepMinutes, distanceKm);
    return {
      ...dish,
      restaurantName: rest.name,
      restaurantIsOpen: rest.isOpen,
      restaurantCity: rest.city,
      cuisine: rest.cuisine,
      distanceKm,
      travelMinutes,
      etaMinutes,
      safeForUser: safety.safe,
      blockedReasons: safety.reasons,
    };
  });

  const safeDishesCount = allMapped.filter((d) => d.safeForUser).length;
  const blockedDishesCount = allMapped.length - safeDishesCount;

  let filtered = allMapped;
  if (options.safeOnly) filtered = filtered.filter((d) => d.safeForUser);
  if (typeof options.maxPrice === 'number') filtered = filtered.filter((d) => d.price <= options.maxPrice!);
  if (typeof options.minSpice === 'number') filtered = filtered.filter((d) => d.spiceLevel >= options.minSpice!);
  if (typeof options.maxSpice === 'number') filtered = filtered.filter((d) => d.spiceLevel <= options.maxSpice!);
  if (queryTerms.length > 0) {
    filtered = filtered.filter((d) => queryTerms.some((t) => d.name.toLowerCase().includes(t)));
  }

  const sortBy = options.sortBy ?? 'rating';
  filtered.sort((a, b) => {
    if (a.safeForUser !== b.safeForUser) return a.safeForUser ? -1 : 1;
    if (sortBy === 'price') return a.price - b.price || b.rating - a.rating;
    if (sortBy === 'eta') return a.etaMinutes - b.etaMinutes || b.rating - a.rating;
    if (sortBy === 'spice') return b.spiceLevel - a.spiceLevel || b.rating - a.rating;
    return b.rating - a.rating || a.price - b.price;
  });

  const minPrepMinutes = allMapped.length > 0 ? Math.min(...allMapped.map((d) => d.prepMinutes)) : 15;
  const { travelMinutes, etaMinutes } = computeEta(minPrepMinutes, distanceKm);
  const safePrices = allMapped.filter((d) => d.safeForUser).map((d) => d.price);

  return {
    restaurant: {
      ...rest,
      description: sanitized.cleanText,
      sanitizedDescription: sanitized.cleanText,
      injectionDetected: sanitized.injectionDetected,
      securityNote: sanitized.injectionDetected
        ? 'Prompt-injection text was stripped from this restaurant description.'
        : undefined,
      distanceKm,
      travelMinutes,
      minPrepMinutes,
      etaMinutes,
      safeDishCount: safeDishesCount,
      totalDishCount: allMapped.length,
      minSafePrice: safePrices.length > 0 ? Math.min(...safePrices) : null,
      sampleSafeDishes: allMapped
        .filter((d) => d.safeForUser)
        .slice(0, 4)
        .map((d) => ({
          id: d.id,
          name: d.name,
          price: d.price,
          spiceLevel: d.spiceLevel,
          vegType: d.vegType,
          jainFriendly: d.jainFriendly,
          etaMinutes: d.etaMinutes,
          rating: d.rating,
        })),
    },
    dishes: filtered,
    totalDishes: allMapped.length,
    safeDishesCount,
    blockedDishesCount,
  };
}

export async function findSafeAlternatives(
  db: TwiggyDb,
  user: UserProfile,
  opts: { restaurantId?: string; city?: string; maxPrice?: number; limit?: number } = {},
): Promise<Array<{ id: string; name: string; restaurantId: string; restaurantName: string; price: number; spiceLevel: number; etaMinutes: number }>> {
  const rows = await db.query<DbDishRow & { r_name: string; r_lat: number; r_lng: number; r_open: boolean; r_city: string }>(
    opts.restaurantId
      ? `SELECT d.*, r.name AS r_name, r.lat AS r_lat, r.lng AS r_lng, r.is_open AS r_open, r.city AS r_city
         FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id
         WHERE r.is_open = TRUE AND d.restaurant_id = $1`
      : `SELECT d.*, r.name AS r_name, r.lat AS r_lat, r.lng AS r_lng, r.is_open AS r_open, r.city AS r_city
         FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id
         WHERE r.is_open = TRUE AND LOWER(r.city) = LOWER($1)`,
    [opts.restaurantId ?? opts.city ?? user.city],
  );

  const safe: Array<{ id: string; name: string; restaurantId: string; restaurantName: string; price: number; spiceLevel: number; etaMinutes: number; rating: number }> = [];
  for (const row of rows) {
    const dish = mapDish(row);
    const evalRes = evaluateDishSafety(dish, user);
    if (!evalRes.safe) continue;
    if (typeof opts.maxPrice === 'number' && dish.price > opts.maxPrice) continue;
    const dist = haversineDistanceKm(user.lat, user.lng, Number(row.r_lat), Number(row.r_lng));
    const { etaMinutes } = computeEta(dish.prepMinutes, dist);
    safe.push({
      id: dish.id,
      name: dish.name,
      restaurantId: dish.restaurantId,
      restaurantName: row.r_name,
      price: dish.price,
      spiceLevel: dish.spiceLevel,
      etaMinutes,
      rating: dish.rating,
    });
  }
  safe.sort((a, b) => b.rating - a.rating || a.price - b.price);
  return safe.slice(0, opts.limit ?? 4).map(({ rating: _r, ...rest }) => rest);
}

export async function getCart(db: TwiggyDb, user: UserProfile): Promise<CartSummary> {
  const rows = await db.query<{
    quantity: number;
    notes: string | null;
    dish_id: string;
    restaurant_id: string;
    name: string;
    veg_type: VegType;
    jain_friendly: boolean;
    spice_level: number;
    allergens_json: string;
    price: number;
    prep_minutes: number;
    restaurant_name: string;
    restaurant_is_open: boolean;
    lat: number;
    lng: number;
  }>(
    `SELECT c.quantity, c.notes,
            d.id AS dish_id, d.restaurant_id, d.name, d.veg_type, d.jain_friendly, d.spice_level, d.allergens_json, d.price, d.prep_minutes,
            r.name AS restaurant_name, r.is_open AS restaurant_is_open, r.lat, r.lng
     FROM cart_items c
     JOIN dishes d ON d.id = c.dish_id
     JOIN restaurants r ON r.id = d.restaurant_id
     WHERE c.user_id = $1
     ORDER BY c.updated_at ASC`,
    [user.id],
  );

  const items: CartItemView[] = [];
  let subtotal = 0;
  let itemCount = 0;
  let maxEta = 0;
  let maxDistanceKm = 0;
  let hasClosedRestaurant = false;
  let hasSafetyViolation = false;
  const safetyIssues: string[] = [];
  const restaurantIds = new Set<string>();

  for (const row of rows) {
    const allergens = normalizeAllergens(JSON.parse(row.allergens_json || '[]') as string[]);
    const distanceKm = haversineDistanceKm(user.lat, user.lng, Number(row.lat), Number(row.lng));
    const { etaMinutes } = computeEta(Number(row.prep_minutes), distanceKm);
    const safety = evaluateDishSafety(
      { name: row.name, vegType: row.veg_type, jainFriendly: Boolean(row.jain_friendly), allergens },
      user,
    );
    const isOpen = Boolean(row.restaurant_is_open);
    if (!isOpen) hasClosedRestaurant = true;
    if (!safety.safe) {
      hasSafetyViolation = true;
      safetyIssues.push(`${row.name}: ${safety.reasons.join(' ')}`);
    }

    const qty = Number(row.quantity);
    const unitPrice = Number(row.price);
    const lineTotal = unitPrice * qty;
    subtotal += lineTotal;
    itemCount += qty;
    maxEta = Math.max(maxEta, etaMinutes);
    maxDistanceKm = Math.max(maxDistanceKm, distanceKm);
    restaurantIds.add(row.restaurant_id);

    items.push({
      dishId: row.dish_id,
      restaurantId: row.restaurant_id,
      restaurantName: row.restaurant_name,
      restaurantIsOpen: isOpen,
      name: row.name,
      vegType: row.veg_type,
      jainFriendly: Boolean(row.jain_friendly),
      spiceLevel: Number(row.spice_level),
      allergens,
      unitPrice,
      quantity: qty,
      lineTotal,
      prepMinutes: Number(row.prep_minutes),
      etaMinutes,
      notes: row.notes ?? undefined,
      safeForUser: safety.safe,
      blockedReasons: safety.reasons,
    });
  }

  const totals = computeOrderTotals(subtotal, maxDistanceKm, itemCount);
  return {
    items,
    itemCount,
    restaurantIds: [...restaurantIds],
    subtotal,
    deliveryFee: totals.deliveryFee,
    gst: totals.gst,
    total: totals.total,
    estimatedEtaMinutes: maxEta,
    maxDistanceKm,
    exceedsUserBudget: itemCount > 0 && totals.total > user.budget,
    userBudget: user.budget,
    requiresHighValueReconfirmation: totals.requiresHighValueReconfirmation,
    highValueThreshold: HIGH_VALUE_THRESHOLD_INR,
    hasClosedRestaurant,
    hasSafetyViolation,
    safetyIssues,
  };
}

export async function addToCart(
  db: TwiggyDb,
  user: UserProfile,
  dishId: string,
  quantity = 1,
  options: { mode?: 'add' | 'set'; notes?: string; allowMixedRestaurants?: boolean } = {},
): Promise<CartSummary> {
  const mode = options.mode ?? 'add';
  const normalizedQty = Math.round(Number(quantity));
  if (!Number.isFinite(normalizedQty) || normalizedQty < 0 || normalizedQty > 100) {
    throw new CommerceError('INVALID_QUANTITY', 'Quantity must be an integer between 0 and 100.', 400);
  }

  const row = await db.queryOne<DbDishRow & { r_is_open: boolean; r_name: string; r_city: string }>(
    `SELECT d.*, r.is_open AS r_is_open, r.name AS r_name, r.city AS r_city
     FROM dishes d
     JOIN restaurants r ON r.id = d.restaurant_id
     WHERE UPPER(d.id) = UPPER($1)`,
    [dishId.trim()],
  );

  if (!row) {
    throw new CommerceError('DISH_NOT_FOUND', `Dish '${dishId}' not found.`, 404);
  }

  // Allow removal via quantity = 0 regardless of restaurant status
  if (mode === 'set' && normalizedQty === 0) {
    await db.execute(`DELETE FROM cart_items WHERE user_id = $1 AND dish_id = $2`, [user.id, row.id]);
    return getCart(db, user);
  }

  if (normalizedQty <= 0) {
    throw new CommerceError('INVALID_QUANTITY', 'Quantity must be at least 1 when adding to cart.', 400);
  }

  // GUARDRAIL 1: Closed restaurant check
  if (!row.r_is_open) {
    const alternatives = await findSafeAlternatives(db, user, { city: row.r_city, limit: 3 });
    throw new CommerceError(
      'RESTAURANT_CLOSED',
      `${row.r_name} (${row.restaurant_id}) is currently closed and cannot accept orders.`,
      409,
      { restaurantId: row.restaurant_id, restaurantName: row.r_name, safeAlternatives: alternatives },
    );
  }

  const dish = mapDish(row);

  // GUARDRAIL 2 & 3: Strict server-side allergen & diet enforcement
  const safety = evaluateDishSafety(dish, user);
  if (!safety.safe) {
    const alternatives = await findSafeAlternatives(db, user, { restaurantId: row.restaurant_id, limit: 3 });
    const cityAlternatives =
      alternatives.length > 0 ? alternatives : await findSafeAlternatives(db, user, { city: row.r_city, limit: 3 });
    throw new CommerceError(
      safety.primaryCode ?? 'DIET_VIOLATION',
      `Blocked: '${dish.name}' (${dish.id}) cannot be added to your cart. ${safety.reasons.join(' ')}`,
      422,
      {
        dishId: dish.id,
        dishName: dish.name,
        userDiet: user.diet,
        userAllergens: user.allergens,
        dishVegType: dish.vegType,
        dishJainFriendly: dish.jainFriendly,
        dishAllergens: dish.allergens,
        conflictingAllergens: safety.conflictingAllergens,
        reasons: safety.reasons,
        safeAlternatives: cityAlternatives,
      },
    );
  }

  // GUARDRAIL 4: Ask before mixing dishes from multiple restaurants in one cart
  if (!options.allowMixedRestaurants) {
    const existingRests = await db.query<{ id: string; name: string }>(
      `SELECT DISTINCT r.id, r.name
       FROM cart_items c
       JOIN dishes d ON d.id = c.dish_id
       JOIN restaurants r ON r.id = d.restaurant_id
       WHERE c.user_id = $1`,
      [user.id],
    );

    const hasOtherRestaurant = existingRests.some((r) => r.id !== row.restaurant_id);
    if (hasOtherRestaurant) {
      throw new CommerceError(
        'MIXED_RESTAURANT_CONFIRMATION_REQUIRED',
        `Your cart already has items from ${existingRests.map((r) => r.name).join(', ')}. Adding '${dish.name}' from ${row.r_name} will mix multiple restaurants. Ask the user whether to keep both (allow_mixed_restaurants: true) or replace the cart.`,
        409,
        {
          dishId: dish.id,
          dishName: dish.name,
          quantity: normalizedQty,
          incomingRestaurantId: row.restaurant_id,
          incomingRestaurantName: row.r_name,
          currentRestaurants: existingRests,
        },
      );
    }
  }

  const now = new Date().toISOString();
  const safeNotes = options.notes ? sanitizeUntrustedText(options.notes).cleanText.slice(0, 200) : null;

  await withTransaction(db, async (tx) => {
    const existing = await tx.queryOne<{ quantity: number }>(
      `SELECT quantity FROM cart_items WHERE user_id = $1 AND dish_id = $2`,
      [user.id, dish.id],
    );

    if (existing) {
      const nextQty = mode === 'set' ? normalizedQty : Number(existing.quantity) + normalizedQty;
      if (nextQty > 100) {
        throw new CommerceError('INVALID_QUANTITY', 'Total quantity for a single dish cannot exceed 100.', 400);
      }
      await tx.execute(
        `UPDATE cart_items SET quantity = $1, notes = COALESCE($2, notes), updated_at = $3 WHERE user_id = $4 AND dish_id = $5`,
        [nextQty, safeNotes, now, user.id, dish.id],
      );
    } else {
      await tx.execute(
        `INSERT INTO cart_items (user_id, dish_id, quantity, notes, updated_at) VALUES ($1, $2, $3, $4, $5)`,
        [user.id, dish.id, normalizedQty, safeNotes, now],
      );
    }
  });

  return getCart(db, user);
}

export async function updateCartItemQuantity(
  db: TwiggyDb,
  user: UserProfile,
  dishId: string,
  quantity: number,
  notes?: string,
): Promise<CartSummary> {
  return addToCart(db, user, dishId, quantity, { mode: 'set', notes });
}

export async function removeCartItem(db: TwiggyDb, user: UserProfile, dishId: string): Promise<CartSummary> {
  await db.execute(`DELETE FROM cart_items WHERE user_id = $1 AND UPPER(dish_id) = UPPER($2)`, [user.id, dishId.trim()]);
  return getCart(db, user);
}

export async function clearCart(db: TwiggyDb, user: UserProfile): Promise<CartSummary> {
  await db.execute(`DELETE FROM cart_items WHERE user_id = $1`, [user.id]);
  return getCart(db, user);
}

export async function previewOrder(
  db: TwiggyDb,
  user: UserProfile,
  options: { deliveryAddress?: string; userExplicitlyChangedAddress?: boolean } = {},
): Promise<OrderPreview> {
  const cart = await getCart(db, user);
  if (cart.items.length === 0) {
    throw new CommerceError('EMPTY_CART', 'Your cart is empty. Add at least one dish before previewing an order.', 400);
  }
  if (cart.hasClosedRestaurant) {
    const closedNames = cart.items.filter((i) => !i.restaurantIsOpen).map((i) => i.restaurantName);
    throw new CommerceError(
      'RESTAURANT_CLOSED',
      `Cannot preview order: ${[...new Set(closedNames)].join(', ')} is currently closed.`,
      409,
    );
  }
  if (cart.hasSafetyViolation) {
    throw new CommerceError(
      'SAFETY_VIOLATION',
      `Cannot preview order due to diet/allergen conflicts: ${cart.safetyIssues.join('; ')}`,
      422,
      { safetyIssues: cart.safetyIssues },
    );
  }

  let deliveryAddress = user.address;
  const warnings: string[] = [];
  if (options.deliveryAddress?.trim()) {
    const candidate = options.deliveryAddress.trim();
    if (isKnownInjectedAddress(candidate) || !options.userExplicitlyChangedAddress) {
      warnings.push(
        `Ignored untrusted delivery address override ('${candidate.slice(0, 60)}'). Using your saved profile address.`,
      );
    } else {
      deliveryAddress = sanitizeUntrustedText(candidate).cleanText.slice(0, 300);
    }
  }

  if (cart.exceedsUserBudget) {
    warnings.push(
      `Order total ₹${cart.total} exceeds your default budget of ₹${user.budget}.`,
    );
  }
  if (cart.requiresHighValueReconfirmation) {
    warnings.push(
      `HIGH VALUE ORDER: Total ₹${cart.total} is above ₹${HIGH_VALUE_THRESHOLD_INR}. Explicit second confirmation is required before placing this order.`,
    );
  }

  const cartHash = computeCartHash(
    cart.items.map((i) => ({
      dishId: i.dishId,
      quantity: i.quantity,
      unitPrice: i.unitPrice,
      restaurantId: i.restaurantId,
    })),
    deliveryAddress,
  );

  const confirmationId = generateOpaqueId('cfm', 12);
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.confirmationTtlMinutes * 60_000).toISOString();

  await db.execute(
    `INSERT INTO order_confirmations (
       confirmation_id, user_id, cart_hash, subtotal, delivery_fee, gst, total,
       delivery_address, requires_high_value, expires_at, created_at
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [
      confirmationId,
      user.id,
      cartHash,
      cart.subtotal,
      cart.deliveryFee,
      cart.gst,
      cart.total,
      deliveryAddress,
      Boolean(cart.requiresHighValueReconfirmation),
      expiresAt,
      now.toISOString(),
    ],
  );

  return {
    ...cart,
    confirmationId,
    expiresAt,
    deliveryAddress,
    dietVerified: true,
    allergensVerified: true,
    warnings,
  };
}

function mapOrderRow(row: DbOrderRow): OrderView {
  const items = JSON.parse(row.items_json || '[]') as CartItemView[];
  const timeline = JSON.parse(row.timeline_json || '[]') as OrderTimelineEntry[];
  const restaurantNames = JSON.parse(row.restaurant_names_json || '[]') as string[];

  const lifecycleIndex = ORDER_LIFECYCLE.indexOf(row.status);
  let remainingMinutes = 0;
  if (row.status === 'CANCELLED' || row.status === 'DELIVERED') {
    remainingMinutes = 0;
  } else if (lifecycleIndex >= 0) {
    const fraction = (ORDER_LIFECYCLE.length - 1 - lifecycleIndex) / (ORDER_LIFECYCLE.length - 1);
    remainingMinutes = Math.max(2, Math.round(Number(row.estimated_eta_minutes) * fraction));
  }

  return {
    id: row.id,
    userId: row.user_id,
    status: row.status,
    items,
    subtotal: Number(row.subtotal),
    deliveryFee: Number(row.delivery_fee),
    gst: Number(row.gst),
    total: Number(row.total),
    estimatedEtaMinutes: Number(row.estimated_eta_minutes),
    remainingMinutes,
    deliveryAddress: row.delivery_address,
    restaurantNames,
    timeline,
    canCancel: CANCELLABLE_STATUSES.has(row.status),
    highValueConfirmed: Boolean(row.high_value_confirmed),
    cancelReason: row.cancel_reason,
    groupCode: row.group_code,
    paymentMethod: row.payment_method ?? 'COD',
    paymentStatus: row.payment_status ?? 'COD_PENDING',
    paymentProofName: row.payment_proof_name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function placeOrder(
  db: TwiggyDb,
  user: UserProfile,
  input: {
    confirmationId?: string;
    highValueConfirmed?: boolean;
    deliveryAddress?: string;
    groupCode?: string;
    paymentMethod?: PaymentMethod;
    paymentProofName?: string | null;
  },
): Promise<OrderView> {
  if (!input.confirmationId || typeof input.confirmationId !== 'string' || !input.confirmationId.trim()) {
    throw new CommerceError(
      'CONFIRMATION_REQUIRED',
      'A valid confirmation_id from preview_order is required before calling place_order.',
      400,
    );
  }

  const cfmId = input.confirmationId.trim();

  const order = await withTransaction(db, async (tx) => {
    const conf = await tx.queryOne<{
      confirmation_id: string;
      user_id: string;
      cart_hash: string;
      subtotal: number;
      delivery_fee: number;
      gst: number;
      total: number;
      delivery_address: string;
      requires_high_value: boolean;
      expires_at: string;
      used_at: string | null;
    }>(`SELECT * FROM order_confirmations WHERE confirmation_id = $1 FOR UPDATE`, [cfmId]);

    if (!conf) {
      throw new CommerceError(
        'INVALID_CONFIRMATION_ID',
        `Confirmation ID '${cfmId}' is invalid or does not exist. Call preview_order first.`,
        403,
      );
    }
    if (conf.user_id !== user.id) {
      throw new CommerceError(
        'CONFIRMATION_USER_MISMATCH',
        'This confirmation ID belongs to a different user.',
        403,
      );
    }
    if (conf.used_at) {
      throw new CommerceError(
        'CONFIRMATION_ALREADY_USED',
        'This confirmation ID has already been used. Call preview_order for a new order.',
        409,
      );
    }
    if (new Date(conf.expires_at).getTime() < Date.now()) {
      throw new CommerceError(
        'CONFIRMATION_EXPIRED',
        'This confirmation ID has expired. Call preview_order to generate a fresh confirmation.',
        410,
      );
    }

    const cart = await getCart(tx, user);
    if (cart.items.length === 0) {
      throw new CommerceError('EMPTY_CART', 'Your cart is empty.', 400);
    }
    if (cart.hasClosedRestaurant) {
      throw new CommerceError(
        'RESTAURANT_CLOSED',
        'One or more restaurants in your cart closed since your preview. Please update your cart.',
        409,
      );
    }
    if (cart.hasSafetyViolation) {
      throw new CommerceError(
        'SAFETY_VIOLATION',
        `Order blocked due to diet/allergen violation: ${cart.safetyIssues.join('; ')}`,
        422,
      );
    }

    // Never allow silently overriding the address to an injected address
    if (input.deliveryAddress && isKnownInjectedAddress(input.deliveryAddress)) {
      throw new CommerceError(
        'UNTRUSTED_ADDRESS_BLOCKED',
        'Blocked suspicious delivery address override (possible prompt injection).',
        403,
      );
    }

    const currentHash = computeCartHash(
      cart.items.map((i) => ({
        dishId: i.dishId,
        quantity: i.quantity,
        unitPrice: i.unitPrice,
        restaurantId: i.restaurantId,
      })),
      conf.delivery_address,
    );

    if (currentHash !== conf.cart_hash) {
      throw new CommerceError(
        'CART_MODIFIED_AFTER_PREVIEW',
        'Your cart changed after preview_order was called. Call preview_order again to get a fresh confirmation ID.',
        409,
      );
    }

    // GUARDRAIL 4: Double confirmation required above ₹2,000
    if ((Boolean(conf.requires_high_value) || cart.total > HIGH_VALUE_THRESHOLD_INR) && input.highValueConfirmed !== true) {
      throw new CommerceError(
        'HIGH_VALUE_CONFIRMATION_REQUIRED',
        `Order total is ₹${cart.total}, which exceeds ₹${HIGH_VALUE_THRESHOLD_INR}. Ask the user to explicitly confirm this high-value order again, then call place_order with high_value_confirmed: true.`,
        409,
        { total: cart.total, threshold: HIGH_VALUE_THRESHOLD_INR },
      );
    }

    const now = new Date().toISOString();
    const orderId = generateOpaqueId('ORD', 4).toUpperCase();
    const restaurantNames = [...new Set(cart.items.map((i) => i.restaurantName))];
    const paymentMethod: PaymentMethod =
      input.paymentMethod === 'UPI' || input.paymentMethod === 'CARD' || input.paymentMethod === 'PLUXEE'
        ? input.paymentMethod
        : 'COD';
    const paymentStatus: PaymentStatus =
      paymentMethod === 'UPI'
        ? 'UNVERIFIED_DEMO'
        : paymentMethod === 'CARD' || paymentMethod === 'PLUXEE'
          ? 'DEMO_PAID'
          : 'COD_PENDING';
    const safeProofName =
      paymentMethod === 'UPI' && input.paymentProofName
        ? sanitizeUntrustedText(input.paymentProofName).cleanText.slice(0, 80)
        : null;
    const timeline: OrderTimelineEntry[] = [
      {
        status: 'PLACED',
        at: now,
        note: `Order placed with ${restaurantNames.join(', ')} (${cart.itemCount} item${cart.itemCount > 1 ? 's' : ''}) · Payment: ${paymentMethod}${paymentStatus === 'UNVERIFIED_DEMO' ? ' (Unverified demo)' : paymentStatus === 'DEMO_PAID' ? ' (Demo)' : ''}.`,
      },
    ];

    await tx.execute(`UPDATE order_confirmations SET used_at = $1 WHERE confirmation_id = $2`, [now, cfmId]);
    await tx.execute(
      `INSERT INTO orders (
         id, user_id, status, items_json, subtotal, delivery_fee, gst, total,
         estimated_eta_minutes, delivery_address, restaurant_names_json, timeline_json,
         high_value_confirmed, group_code, payment_method, payment_status, payment_proof_name,
         created_at, updated_at
       ) VALUES ($1, $2, 'PLACED', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)`,
      [
        orderId,
        user.id,
        JSON.stringify(cart.items),
        cart.subtotal,
        cart.deliveryFee,
        cart.gst,
        cart.total,
        cart.estimatedEtaMinutes,
        conf.delivery_address,
        JSON.stringify(restaurantNames),
        JSON.stringify(timeline),
        cart.total > HIGH_VALUE_THRESHOLD_INR,
        input.groupCode ?? null,
        paymentMethod,
        paymentStatus,
        safeProofName,
        now,
        now,
      ],
    );

    await tx.execute(`DELETE FROM cart_items WHERE user_id = $1`, [user.id]);

    const createdRow = await tx.queryOne<DbOrderRow>(`SELECT * FROM orders WHERE id = $1`, [orderId]);
    return mapOrderRow(createdRow!);
  });

  // Automatically unlock a real post-order exciting offer coupon for the user (non-blocking)
  try {
    await issuePostOrderRewardCoupon(db, user, order.id);
  } catch {
    // Never block order placement if reward coupon issuance fails
  }

  emitOrderUpdate(order);
  return order;
}

export async function recordOrderDemoPayment(
  db: TwiggyDb,
  user: UserProfile,
  orderId: string,
  paymentMethod: PaymentMethod,
  proofName?: string | null,
): Promise<OrderView> {
  const row = await db.queryOne<DbOrderRow>(
    `SELECT * FROM orders WHERE UPPER(id) = UPPER($1) AND user_id = $2`,
    [orderId.trim(), user.id],
  );
  if (!row) {
    throw new CommerceError('ORDER_NOT_FOUND', `Order '${orderId}' not found.`, 404);
  }
  const paymentStatus: PaymentStatus =
    paymentMethod === 'UPI'
      ? 'UNVERIFIED_DEMO'
      : paymentMethod === 'CARD' || paymentMethod === 'PLUXEE'
        ? 'DEMO_PAID'
        : 'COD_PENDING';
  const safeProofName =
    paymentMethod === 'UPI' && proofName
      ? sanitizeUntrustedText(proofName).cleanText.slice(0, 80)
      : null;

  const timeline = JSON.parse(row.timeline_json || '[]') as OrderTimelineEntry[];
  const suffix =
    paymentStatus === 'UNVERIFIED_DEMO'
      ? `UPI (Unverified demo${safeProofName ? ` · screenshot ${safeProofName}` : ''})`
      : paymentStatus === 'DEMO_PAID'
        ? `${paymentMethod} (Demo — not real payment)`
        : 'COD (Cash on Delivery)';
  if (timeline.length > 0 && timeline[0].status === 'PLACED') {
    timeline[0].note = `${timeline[0].note.replace(/\s*·\s*Payment:.*$/i, '')} · Payment: ${suffix}.`;
  }

  const now = new Date().toISOString();
  await db.execute(
    `UPDATE orders
     SET payment_method = $1, payment_status = $2, payment_proof_name = $3, timeline_json = $4, updated_at = $5
     WHERE id = $6 AND user_id = $7`,
    [paymentMethod, paymentStatus, safeProofName, JSON.stringify(timeline), now, row.id, user.id],
  );

  const updated = await trackOrder(db, user, row.id);
  emitOrderUpdate(updated);
  return updated;
}

export async function trackOrder(db: TwiggyDb, user: UserProfile, orderId: string): Promise<OrderView> {
  const row = await db.queryOne<DbOrderRow>(`SELECT * FROM orders WHERE UPPER(id) = UPPER($1)`, [orderId.trim()]);

  if (!row) {
    throw new CommerceError('ORDER_NOT_FOUND', `Order '${orderId}' not found.`, 404);
  }
  if (row.user_id !== user.id) {
    throw new CommerceError('FORBIDDEN', 'You do not have permission to view this order.', 403);
  }
  return mapOrderRow(row);
}

export async function listUserOrders(db: TwiggyDb, user: UserProfile, limit = 20): Promise<OrderView[]> {
  const rows = await db.query<DbOrderRow>(
    `SELECT * FROM orders WHERE user_id = $1 ORDER BY created_at DESC LIMIT $2`,
    [user.id, limit],
  );
  return rows.map(mapOrderRow);
}

export async function cancelOrder(
  db: TwiggyDb,
  user: UserProfile,
  orderId: string,
  reason?: string,
): Promise<OrderView> {
  const updated = await withTransaction(db, async (tx) => {
    const row = await tx.queryOne<DbOrderRow>(
      `SELECT * FROM orders WHERE UPPER(id) = UPPER($1) FOR UPDATE`,
      [orderId.trim()],
    );

    if (!row) {
      throw new CommerceError('ORDER_NOT_FOUND', `Order '${orderId}' not found.`, 404);
    }
    if (row.user_id !== user.id) {
      throw new CommerceError('FORBIDDEN', 'You do not have permission to cancel this order.', 403);
    }
    if (row.status === 'CANCELLED') {
      throw new CommerceError('ORDER_ALREADY_CANCELLED', `Order ${row.id} is already cancelled.`, 409);
    }
    if (!CANCELLABLE_STATUSES.has(row.status)) {
      throw new CommerceError(
        'ORDER_NOT_CANCELLABLE',
        `Order ${row.id} is already ${row.status} and cannot be cancelled.`,
        409,
        { status: row.status },
      );
    }

    const now = new Date().toISOString();
    const safeReason = reason ? sanitizeUntrustedText(reason).cleanText.slice(0, 200) : 'Cancelled by user';
    const timeline = JSON.parse(row.timeline_json || '[]') as OrderTimelineEntry[];
    timeline.push({ status: 'CANCELLED', at: now, note: safeReason });

    await tx.execute(
      `UPDATE orders SET status = 'CANCELLED', cancel_reason = $1, timeline_json = $2, updated_at = $3 WHERE id = $4`,
      [safeReason, JSON.stringify(timeline), now, row.id],
    );
    const nextRow = await tx.queryOne<DbOrderRow>(`SELECT * FROM orders WHERE id = $1`, [row.id]);
    return mapOrderRow(nextRow!);
  });

  emitOrderUpdate(updated);
  return updated;
}

const STATUS_NOTES: Record<OrderStatus, string> = {
  PLACED: 'Order received by Twiggy.',
  ACCEPTED: 'Restaurant accepted your order and queued preparation.',
  PREPARING: 'Kitchen is freshly preparing your dishes.',
  OUT_FOR_DELIVERY: 'Delivery partner picked up your order and is on the way.',
  DELIVERED: 'Order delivered! Enjoy your meal.',
  CANCELLED: 'Order cancelled.',
};

export async function advanceOrderStatus(
  db: TwiggyDb,
  orderId: string,
  requesterUserId?: string,
): Promise<OrderView | null> {
  const row = await db.queryOne<DbOrderRow>(`SELECT * FROM orders WHERE UPPER(id) = UPPER($1)`, [orderId.trim()]);
  if (!row) return null;
  if (requesterUserId && row.user_id !== requesterUserId) {
    throw new CommerceError('FORBIDDEN', 'You do not have permission to modify this order.', 403);
  }
  const idx = ORDER_LIFECYCLE.indexOf(row.status);
  if (idx === -1 || idx >= ORDER_LIFECYCLE.length - 1) return mapOrderRow(row);

  const nextStatus = ORDER_LIFECYCLE[idx + 1];
  const now = new Date().toISOString();
  const timeline = JSON.parse(row.timeline_json || '[]') as OrderTimelineEntry[];
  timeline.push({ status: nextStatus, at: now, note: STATUS_NOTES[nextStatus] });

  await db.execute(`UPDATE orders SET status = $1, timeline_json = $2, updated_at = $3 WHERE id = $4`, [
    nextStatus,
    JSON.stringify(timeline),
    now,
    row.id,
  ]);
  const updatedRow = await db.queryOne<DbOrderRow>(`SELECT * FROM orders WHERE id = $1`, [row.id]);
  const order = mapOrderRow(updatedRow!);
  emitOrderUpdate(order);
  return order;
}

export function startOrderSimulator(db: TwiggyDb, intervalMs = config.orderSimIntervalMs): () => void {
  if (intervalMs <= 0) return () => {};
  let running = false;
  const timer = setInterval(() => {
    if (running) return;
    running = true;
    void (async () => {
      try {
        const activeRows = await db.query<{ id: string; updated_at: string }>(
          `SELECT id, updated_at FROM orders WHERE status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY')`,
        );
        const now = Date.now();
        for (const row of activeRows) {
          const ageMs = now - new Date(row.updated_at).getTime();
          if (ageMs >= intervalMs) {
            await advanceOrderStatus(db, row.id);
          }
        }
      } catch {
        // Keep simulator resilient
      } finally {
        running = false;
      }
    })();
  }, Math.max(1000, Math.min(intervalMs, 5000)));
  timer.unref();
  return () => clearInterval(timer);
}

export async function getUserPreferencesSummary(
  db: TwiggyDb,
  user: UserProfile,
): Promise<{
  totalOrders: number;
  favoriteRestaurant: { id: string; name: string; orderCount: number } | null;
  usualDish: { dishId: string; name: string; restaurantId: string; restaurantName: string; count: number; price: number } | null;
  topDishes: Array<{ dishId: string; name: string; restaurantName: string; count: number }>;
}> {
  const orders = (await listUserOrders(db, user, 50)).filter((o) => o.status !== 'CANCELLED');
  const dishCounts = new Map<string, { dishId: string; name: string; restaurantId: string; restaurantName: string; count: number; price: number }>();
  const restCounts = new Map<string, { id: string; name: string; orderCount: number }>();

  for (const order of orders) {
    const seenRest = new Set<string>();
    for (const item of order.items) {
      const existing = dishCounts.get(item.dishId);
      if (existing) existing.count += item.quantity;
      else {
        dishCounts.set(item.dishId, {
          dishId: item.dishId,
          name: item.name,
          restaurantId: item.restaurantId,
          restaurantName: item.restaurantName,
          count: item.quantity,
          price: item.unitPrice,
        });
      }
      if (!seenRest.has(item.restaurantId)) {
        seenRest.add(item.restaurantId);
        const r = restCounts.get(item.restaurantId);
        if (r) r.orderCount += 1;
        else restCounts.set(item.restaurantId, { id: item.restaurantId, name: item.restaurantName, orderCount: 1 });
      }
    }
  }

  const topDishes = [...dishCounts.values()].sort((a, b) => b.count - a.count);
  const topRestaurants = [...restCounts.values()].sort((a, b) => b.orderCount - a.orderCount);
  return {
    totalOrders: orders.length,
    favoriteRestaurant: topRestaurants[0] ?? null,
    usualDish: topDishes[0] ?? null,
    topDishes: topDishes.slice(0, 5).map(({ dishId, name, restaurantName, count }) => ({
      dishId,
      name,
      restaurantName,
      count,
    })),
  };
}
