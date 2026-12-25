import type { TwiggyDb } from '../db/index.js';
import {
  HIGH_VALUE_THRESHOLD_INR,
  computeEta,
  evaluateDishSafety,
  haversineDistanceKm,
  normalizeAllergens,
  type CartSummary,
  type OrderPreview,
  type UserProfile,
  type VegType,
} from '@twiggy/shared';

export interface SavedDishOption {
  index: number;
  dishId: string;
  dishName: string;
  restaurantId: string;
  restaurantName: string;
  price: number;
  etaMinutes: number;
  spiceLevel?: number;
}

export interface QuickActionButton {
  label: string;
  value: string;
}

export interface MatchResult {
  kind: 'exact' | 'confirm' | 'none';
  option?: SavedDishOption;
  score: number;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp: number[] = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[n];
}

function similarity(a: string, b: string): number {
  const cleanA = a.trim().toLowerCase();
  const cleanB = b.trim().toLowerCase();
  if (!cleanA || !cleanB) return 0;
  if (cleanA === cleanB) return 1;
  const maxLen = Math.max(cleanA.length, cleanB.length);
  return 1 - levenshtein(cleanA, cleanB) / maxLen;
}

export function stripSizeSuffix(name: string): string {
  return name.replace(/\s*\((regular|large|combo|special)\)\s*/gi, ' ').replace(/\s+/g, ' ').trim();
}

function normalizePhrase(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\b(please|pls|add|order|give me|pick|choose|select|i want|want|from|at|the|a|an|one|plate|of|option|number|no)\b/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function buildSavedOptionsFromDishes(
  dishes: Array<{
    id: string;
    name: string;
    restaurantId: string;
    restaurantName: string;
    price: number;
    etaMinutes: number;
    spiceLevel?: number;
  }>,
  maxItems = 5,
): SavedDishOption[] {
  const seenRestDish = new Set<string>();
  const dedupedByRest: typeof dishes = [];
  const restSeen = new Set<string>();

  for (const d of dishes) {
    const key = `${d.restaurantId}:${d.id}`;
    if (seenRestDish.has(key)) continue;
    seenRestDish.add(key);
    if (!restSeen.has(d.restaurantId)) {
      restSeen.add(d.restaurantId);
      dedupedByRest.push(d);
    }
  }

  const chosen = dedupedByRest.length >= Math.min(3, maxItems) ? dedupedByRest : dishes;
  return chosen.slice(0, maxItems).map((d, idx) => ({
    index: idx + 1,
    dishId: d.id,
    dishName: d.name,
    restaurantId: d.restaurantId,
    restaurantName: d.restaurantName,
    price: d.price,
    etaMinutes: d.etaMinutes,
    spiceLevel: d.spiceLevel,
  }));
}

export function formatOptionsMessage(intro: string, options: SavedDishOption[], footerNote = ''): string {
  const lines = options.map(
    (o) => `${o.index}. **${o.dishName}** from **${o.restaurantName}** — ₹${o.price} (~${o.etaMinutes} min)`,
  );
  return `${intro}\n${lines.join('\n')}${footerNote}\n\nReply with a **number**, **dish name** (typos okay!), or **"this one"**.`;
}

const ORDINAL_MAP: Record<string, number> = {
  first: 1, pehla: 1, one: 1,
  second: 2, dusra: 2, doosra: 2, two: 2,
  third: 3, teesra: 3, three: 3,
  fourth: 4, chautha: 4, four: 4,
  fifth: 5, paanchva: 5, five: 5,
};

export function matchReplyToSavedList(rawMessage: string, options: SavedDishOption[]): MatchResult {
  if (!options || options.length === 0) return { kind: 'none', score: 0 };
  const lower = rawMessage.trim().toLowerCase();

  // 1. Direct numeric pick ("1", "option 2", "#3", "first", "dusra")
  const numPick = lower.match(/^(?:option\s+|number\s+|no\.?\s*|#)?([1-9])(?:\s*st|\s*nd|\s*rd|\s*th)?[.!?]*$/);
  const ordPick = lower.match(/^(?:the\s+)?(first|second|third|fourth|fifth|pehla|dusra|doosra|teesra|chautha|paanchva)(?:\s+one)?[.!?]*$/);
  const idx = numPick ? Number(numPick[1]) : ordPick ? ORDINAL_MAP[ordPick[1]] : null;
  if (idx !== null) {
    const found = options.find((o) => o.index === idx);
    if (found) return { kind: 'exact', option: found, score: 1 };
  }

  // 2. "this one" / "that one" / "yes" / "add it" -> select top/only option
  if (/^(this one|that one|this|yes|yeah|yep|yup|haan|ha|ok|okay|sure|add it|pick it|go with it|ये वाला|हेच|ಈ ಒಂದು|ಇದು|ಇది|இது)[.!?]*$/iu.test(lower)) {
    return { kind: 'exact', option: options[0], score: 0.95 };
  }

  // 3. Name / partial / restaurant+dish / typo-tolerant Levenshtein match
  const userNorm = normalizePhrase(lower);
  if (!userNorm || userNorm.length < 2) return { kind: 'none', score: 0 };
  const userTokens = userNorm.split(' ').filter((t) => t.length >= 2);

  let best: { option: SavedDishOption; score: number } | null = null;
  let secondBestScore = 0;

  for (const opt of options) {
    const dishFull = opt.dishName.toLowerCase();
    const dishBase = stripSizeSuffix(opt.dishName).toLowerCase();
    const restBase = opt.restaurantName.toLowerCase();
    const combo = `${dishBase} ${restBase}`.replace(/\s+/g, ' ').trim();
    const dishTokens = dishBase.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
    const restTokens = restBase.split(/[^a-z0-9]+/).filter((t) => t.length >= 2);
    const allTokens = [...dishTokens, ...restTokens];

    let score = 0;

    // Exact match or clean substring on dish name
    if (dishFull === userNorm || dishBase === userNorm || combo === userNorm) {
      score = 1.0;
    } else if (dishBase.includes(userNorm) && userNorm.length >= 4) {
      score = 0.94;
    } else if (userNorm.includes(dishBase) && dishBase.length >= 4) {
      // e.g., "rasmalai green cafe" -> contains "rasmalai", boost if restaurant matches too!
      const restHit = restTokens.some((rt) => rt.length >= 3 && userTokens.some((ut) => similarity(ut, rt) >= 0.78));
      score = restHit ? 0.99 : 0.88;
    } else {
      // Full-phrase Levenshtein similarity (catches "fruit custart", "gulab jamoon", etc.)
      const phraseSim = Math.max(similarity(userNorm, dishBase), similarity(userNorm, combo));
      if (phraseSim > score) score = phraseSim;

      // Token-level fuzzy match (catches "custrd", "rasmalai green cafe", "gulab jamoon")
      if (userTokens.length > 0) {
        let matchedSum = 0;
        let dishTokenHits = 0;
        let restTokenHits = 0;
        for (const ut of userTokens) {
          let bestDishSim = 0;
          for (const dt of dishTokens) {
            bestDishSim = Math.max(bestDishSim, similarity(ut, dt));
          }
          let bestRestSim = 0;
          for (const rt of restTokens) {
            bestRestSim = Math.max(bestRestSim, similarity(ut, rt));
          }
          const bestTok = Math.max(bestDishSim, bestRestSim);
          matchedSum += bestTok;
          if (bestDishSim >= 0.66) dishTokenHits++;
          if (bestRestSim >= 0.72) restTokenHits++;
        }
        const avgTokSim = matchedSum / userTokens.length;
        // Require at least one real dish-token match (never match solely on common restaurant words like "cafe" or "hub")
        if (dishTokenHits > 0) {
          const bonus = restTokenHits > 0 ? 0.08 : 0;
          const tokenScore = Math.min(0.99, avgTokSim * 0.95 + bonus);
          if (tokenScore > score) score = tokenScore;
        } else if (userTokens.length === 1 && restTokenHits === 0) {
          // Single misspelled dish token like "custrd" -> compare against every individual dish word
          let maxSingle = 0;
          for (const dt of dishTokens) {
            maxSingle = Math.max(maxSingle, similarity(userTokens[0], dt));
          }
          if (maxSingle >= 0.62) score = Math.max(score, maxSingle);
        }
      }
      void allTokens;
    }

    if (!best || score > best.score) {
      if (best) secondBestScore = Math.max(secondBestScore, best.score);
      best = { option: opt, score };
    } else if (score > secondBestScore) {
      secondBestScore = score;
    }
  }

  if (!best || best.score < 0.62) return { kind: 'none', score: best?.score ?? 0 };

  // Clear typo match (high confidence, e.g. "fruit custart", "gulab jamoon", "rasmalai green cafe")
  if (best.score >= 0.88 || (best.score >= 0.8 && best.score - secondBestScore >= 0.05)) {
    return { kind: 'exact', option: best.option, score: best.score };
  }

  // Borderline typo (e.g. "custrd" when unsure or two close options) -> ask "Did you mean ...?"
  return { kind: 'confirm', option: best.option, score: best.score };
}

export async function getSameRestaurantSuggestions(
  db: TwiggyDb,
  user: UserProfile,
  cart: CartSummary,
  limit = 5,
  exclude?: { dishIds?: string[]; dishNames?: string[] },
): Promise<SavedDishOption[]> {
  if (cart.items.length === 0) return [];
  const restId = cart.items[cart.items.length - 1].restaurantId;
  const inCartIds = new Set(cart.items.map((i) => i.dishId));
  const excludedIds = new Set((exclude?.dishIds ?? []).map((id) => id.toUpperCase()));
  const excludedNames = new Set((exclude?.dishNames ?? []).map((n) => stripSizeSuffix(n).toLowerCase()));

  const rows = await db.query<{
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
    r_name: string;
    r_lat: number;
    r_lng: number;
    r_open: boolean;
  }>(
    `SELECT d.*, r.name AS r_name, r.lat AS r_lat, r.lng AS r_lng, r.is_open AS r_open
     FROM dishes d
     JOIN restaurants r ON r.id = d.restaurant_id
     WHERE d.restaurant_id = $1 AND r.is_open = TRUE
     ORDER BY d.rating DESC, d.price ASC`,
    [restId],
  );

  const suggestions: SavedDishOption[] = [];
  const seenNames = new Set<string>();
  for (const row of rows) {
    if (inCartIds.has(row.id) || excludedIds.has(row.id.toUpperCase())) continue;
    const baseName = stripSizeSuffix(row.name).toLowerCase();
    if (seenNames.has(baseName) || excludedNames.has(baseName)) continue;
    const allergens = normalizeAllergens(JSON.parse(row.allergens_json || '[]') as string[]);
    const safety = evaluateDishSafety(
      { name: row.name, vegType: row.veg_type, jainFriendly: Boolean(row.jain_friendly), allergens },
      user,
    );
    if (!safety.safe) continue;
    const dist = haversineDistanceKm(user.lat, user.lng, Number(row.r_lat), Number(row.r_lng));
    const { etaMinutes } = computeEta(Number(row.prep_minutes), dist);
    seenNames.add(baseName);
    suggestions.push({
      index: suggestions.length + 1,
      dishId: row.id,
      dishName: row.name,
      restaurantId: row.restaurant_id,
      restaurantName: row.r_name,
      price: Number(row.price),
      etaMinutes,
      spiceLevel: Number(row.spice_level),
    });
    if (suggestions.length >= limit) break;
  }
  return suggestions;
}

export function formatCartSnapshot(cart: CartSummary): string {
  if (cart.items.length === 0) return 'Cart is empty (Total: ₹0).';
  const lines = cart.items.map((i) => `• ${i.quantity}× ${i.name} — ₹${i.lineTotal}`);
  return `${lines.join('\n')}\nSubtotal: ₹${cart.subtotal} · Delivery: ₹${cart.deliveryFee} · GST: ₹${cart.gst} · **Total: ₹${cart.total}**`;
}

export function formatAddedAnythingElseReply(
  dishName: string,
  unitPrice: number,
  quantity = 1,
  cart?: CartSummary,
): string {
  const qtyPrefix = quantity > 1 ? `${quantity}× ` : '';
  const summary = cart ? `\n\n${formatCartSnapshot(cart)}` : '';
  return `Added ${qtyPrefix}${dishName} (₹${unitPrice * quantity}). Anything else?${summary}`;
}

export const ANYTHING_ELSE_ACTIONS: QuickActionButton[] = [
  { label: 'Add more', value: 'add more' },
  { label: 'Checkout', value: 'checkout' },
];

export function formatPreviewAskPlaceReply(preview: OrderPreview, lead = ''): string {
  const lines = preview.items.map((i) => `• ${i.quantity}× ${i.name} (${i.restaurantName}) — ₹${i.lineTotal}`);
  const warningBlock = preview.warnings.length > 0 ? `\n\n⚠️ ${preview.warnings.join('\n⚠️ ')}` : '';
  const confirmPrompt = preview.requiresHighValueReconfirmation
    ? `\n\nBecause this total (**₹${preview.total}**) is above **₹${HIGH_VALUE_THRESHOLD_INR.toLocaleString('en-IN')}**, please confirm twice before placing. Place this order?`
    : `\n\n**Place this order?** (Reply **"yes"** or **"no"**.)`;
  return [
    lead,
    lead ? '' : undefined,
    '**Order Preview**',
    ...lines,
    `Subtotal: ₹${preview.subtotal} · Delivery: ₹${preview.deliveryFee} · GST: ₹${preview.gst}`,
    `**Total: ₹${preview.total}** · ETA: ~${preview.estimatedEtaMinutes} min`,
    `Delivering to: *${preview.deliveryAddress}*`,
    `Safety: Diet verified ✓ · Allergens verified ✓`,
    warningBlock || undefined,
    confirmPrompt,
  ]
    .filter((s) => s !== undefined)
    .join('\n');
}

export function isDoneAddingReply(text: string): boolean {
  const cleaned = text.trim().toLowerCase().replace(/[.!?,।]+/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(no|nope|nah|nahi|na|bas|bass|that'?s all|thats all|that is all|nothing else|done|checkout|check out|place order|proceed|bill|preview|preview cart|preview order|finish|no thanks|nahi bas|बस|नहीं|नको|पुरे|ಬೇಡ|ಸಾಕು|వద్దు|చాలు|வேண்டாம்|போதும்)$/iu.test(
    cleaned,
  );
}

export function isAddMoreReply(text: string): boolean {
  const cleaned = text.trim().toLowerCase().replace(/[.!?,।]+/g, ' ').replace(/\s+/g, ' ').trim();
  return /^(add more|more|more items|order more|yes|yeah|haan|haanji|aur|aur kuch|show more|yes add more|हाँ|और|अजून|ಇನ್ನಷ್ಟು|మరిన్ని|மேலும்)$/iu.test(
    cleaned,
  );
}
