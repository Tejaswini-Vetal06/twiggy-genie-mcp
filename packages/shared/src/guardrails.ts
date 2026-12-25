import {
  BASE_DELIVERY_FEE_INR,
  GST_RATE,
  HIGH_VALUE_THRESHOLD_INR,
  MAX_DELIVERY_FEE_INR,
  PER_KM_FEE_INR,
  SUPPORTED_CITIES,
  type CityInfo,
  type Diet,
  type Dish,
  type UserProfile,
  type VegType,
} from './types.js';

const ALLERGEN_ALIASES: Record<string, string> = {
  peanut: 'peanut',
  peanuts: 'peanut',
  groundnut: 'peanut',
  groundnuts: 'peanut',
  moongphali: 'peanut',
  singdana: 'peanut',
  tree_nut: 'tree_nut',
  'tree nut': 'tree_nut',
  'tree nuts': 'tree_nut',
  treenut: 'tree_nut',
  treenuts: 'tree_nut',
  cashew: 'tree_nut',
  cashews: 'tree_nut',
  kaju: 'tree_nut',
  almond: 'tree_nut',
  almonds: 'tree_nut',
  badam: 'tree_nut',
  walnut: 'tree_nut',
  walnuts: 'tree_nut',
  pistachio: 'tree_nut',
  pista: 'tree_nut',
  nut: 'tree_nut',
  nuts: 'tree_nut',
  dairy: 'dairy',
  milk: 'dairy',
  lactose: 'dairy',
  doodh: 'dairy',
  paneer: 'dairy',
  cheese: 'dairy',
  butter: 'dairy',
  ghee: 'dairy',
  cream: 'dairy',
  curd: 'dairy',
  dahi: 'dairy',
  gluten: 'gluten',
  wheat: 'gluten',
  maida: 'gluten',
  atta: 'gluten',
  soy: 'soy',
  soya: 'soy',
  soybean: 'soy',
  tofu: 'soy',
  egg: 'egg',
  eggs: 'egg',
  anda: 'egg',
  shellfish: 'shellfish',
  prawn: 'shellfish',
  prawns: 'shellfish',
  shrimp: 'shellfish',
  crab: 'shellfish',
  lobster: 'shellfish',
  jhinga: 'shellfish',
  seafood: 'shellfish',
  'मूंगफली': 'peanut',
  'शेंगदाणे': 'peanut',
  'शेंगदाणा': 'peanut',
  'ಕಡಲೆಕಾಯಿ': 'peanut',
  'పల్లీలు': 'peanut',
  'வேர்க்கடலை': 'peanut',
  'काजू': 'tree_nut',
  'बदाम': 'tree_nut',
  'बादाम': 'tree_nut',
  'दूध': 'dairy',
  'पनीर': 'dairy',
  'दही': 'dairy',
  'तूप': 'dairy',
  'लोणी': 'dairy',
  'अंडा': 'egg',
  'अंडे': 'egg',
  'सोया': 'soy',
  'ग्लूटेन': 'gluten',
  'झींगा': 'shellfish',
};

export function normalizeAllergen(raw: string): string {
  const cleaned = raw.trim().toLowerCase().replace(/[-_]+/g, ' ').replace(/\s+/g, ' ');
  return ALLERGEN_ALIASES[cleaned] ?? ALLERGEN_ALIASES[cleaned.replace(/ /g, '_')] ?? cleaned.replace(/ /g, '_');
}

export function normalizeAllergens(list: string[] | undefined | null): string[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  for (const item of list) {
    if (typeof item === 'string' && item.trim().length > 0) {
      seen.add(normalizeAllergen(item));
    }
  }
  return [...seen];
}

export function normalizeDiet(raw: string | undefined | null): Diet {
  const value = (raw ?? 'veg').trim().toLowerCase().replace(/[-_\s]/g, '');
  if (value === 'jain') return 'jain';
  if (value === 'eggetarian' || value === 'egg') return 'eggetarian';
  if (value === 'nonveg' || value === 'nonvegetarian') return 'nonveg';
  return 'veg';
}

export function resolveCity(raw: string | undefined | null): CityInfo {
  const key = (raw ?? 'bengaluru').trim().toLowerCase();
  if (key === 'bangalore' || key === 'blr' || key === 'बेंगलुरु' || key === 'बंगलौर' || key === 'बंगळूर' || key === 'ಬೆಂಗಳೂರು' || key === 'బెంగళూరు' || key === 'பெங்களூரு') {
    return SUPPORTED_CITIES.bengaluru;
  }
  if (key === 'new delhi' || key === 'ncr' || key === 'del' || key === 'दिल्ली' || key === 'नई दिल्ली' || key === 'ದೆಹಲಿ' || key === 'ఢిల్లీ' || key === 'டெல்லி') {
    return SUPPORTED_CITIES.delhi;
  }
  if (key === 'bombay' || key === 'bom' || key === 'मुंबई' || key === 'ಮುಂಬೈ' || key === 'ముంబై' || key === 'மும்பை') {
    return SUPPORTED_CITIES.mumbai;
  }
  if (key === 'hyd' || key === 'हैदराबाद' || key === 'ಹೈದರಾಬಾದ್' || key === 'హైదరాబాద్' || key === 'ஹைதராபாத்') {
    return SUPPORTED_CITIES.hyderabad;
  }
  if (key === 'pnq' || key === 'पुणे' || key === 'ಪುಣೆ' || key === 'పుణె' || key === 'புனே') {
    return SUPPORTED_CITIES.pune;
  }
  if (key === 'madras' || key === 'maa' || key === 'चेन्नई' || key === 'ಚೆನ್ನೈ' || key === 'చెన్నై' || key === 'சென்னை') {
    return SUPPORTED_CITIES.chennai;
  }
  return SUPPORTED_CITIES[key] ?? SUPPORTED_CITIES.bengaluru;
}

export function isDishAllowedForDiet(dish: Pick<Dish, 'vegType' | 'jainFriendly'>, diet: Diet): boolean {
  switch (diet) {
    case 'jain':
      return dish.vegType === 'veg' && dish.jainFriendly === true;
    case 'veg':
      return dish.vegType === 'veg';
    case 'eggetarian':
      return dish.vegType === 'veg' || dish.vegType === 'egg';
    case 'nonveg':
      return true;
    default:
      return dish.vegType === 'veg';
  }
}

export function getDietLabel(diet: Diet): string {
  switch (diet) {
    case 'jain':
      return 'Jain';
    case 'veg':
      return 'Vegetarian';
    case 'eggetarian':
      return 'Eggetarian';
    case 'nonveg':
      return 'Non-Vegetarian';
  }
}

export function getVegTypeLabel(vegType: VegType, jainFriendly: boolean): string {
  if (jainFriendly && vegType === 'veg') return 'Jain Veg';
  if (vegType === 'veg') return 'Veg';
  if (vegType === 'egg') return 'Egg';
  return 'Non-Veg';
}

export function findConflictingAllergens(
  dishAllergens: string[],
  userAllergens: string[],
  dishName = '',
): string[] {
  const normalizedUser = new Set(normalizeAllergens(userAllergens));
  if (normalizedUser.size === 0) return [];

  const conflicts = new Set<string>();
  for (const a of normalizeAllergens(dishAllergens)) {
    if (normalizedUser.has(a)) conflicts.add(a);
  }

  // Defense-in-depth: also catch obvious dish-name allergen keywords even if metadata missed it
  const lowerName = dishName.toLowerCase();
  if (normalizedUser.has('shellfish') && /\b(prawn|prawns|shrimp|crab|lobster|jhinga|shellfish)\b/.test(lowerName)) {
    conflicts.add('shellfish');
  }
  if (normalizedUser.has('egg') && /\b(egg|eggs|omelette|omelet|anda|bhurji)\b/.test(lowerName)) {
    conflicts.add('egg');
  }
  if (normalizedUser.has('peanut') && /\b(peanut|peanuts|groundnut|moongphali|satay)\b/.test(lowerName)) {
    conflicts.add('peanut');
  }
  if (normalizedUser.has('soy') && /\b(soy|soya|tofu|manchurian|teriyaki|soy sauce)\b/.test(lowerName)) {
    conflicts.add('soy');
  }
  if (normalizedUser.has('dairy') && /\b(paneer|cheese|butter|malai|ghee|kulfi|lassi|milkshake|milk|curd|raita|ice cream|kheer|gulab jamun|rasmalai)\b/.test(lowerName)) {
    conflicts.add('dairy');
  }
  if (normalizedUser.has('gluten') && /\b(naan|roti|paratha|kulcha|bhatura|noodle|noodles|pasta|bread|bun|pizza|burger|samosa|momos|upma|rava)\b/.test(lowerName)) {
    conflicts.add('gluten');
  }
  if (normalizedUser.has('tree_nut') && /\b(cashew|kaju|almond|badam|pistachio|pista|walnut|nutella|hazelnut)\b/.test(lowerName)) {
    conflicts.add('tree_nut');
  }

  return [...conflicts];
}

export interface SafetyEvaluation {
  safe: boolean;
  reasons: string[];
  dietViolation: boolean;
  allergenViolation: boolean;
  conflictingAllergens: string[];
  primaryCode?: 'DIET_VIOLATION' | 'ALLERGEN_VIOLATION';
}

export function evaluateDishSafety(
  dish: Pick<Dish, 'name' | 'vegType' | 'jainFriendly' | 'allergens'>,
  profile: Pick<UserProfile, 'diet' | 'allergens'>,
): SafetyEvaluation {
  const reasons: string[] = [];
  const dietViolation = !isDishAllowedForDiet(dish, profile.diet);
  if (dietViolation) {
    if (profile.diet === 'jain') {
      reasons.push(`Not Jain-friendly (dish is ${dish.vegType}, jain_friendly=${dish.jainFriendly}).`);
    } else {
      reasons.push(`Breaks ${getDietLabel(profile.diet)} diet (dish is ${dish.vegType}).`);
    }
  }

  const conflictingAllergens = findConflictingAllergens(dish.allergens, profile.allergens, dish.name);
  const allergenViolation = conflictingAllergens.length > 0;
  if (allergenViolation) {
    reasons.push(`Contains restricted allergen(s): ${conflictingAllergens.join(', ')}.`);
  }

  let primaryCode: SafetyEvaluation['primaryCode'];
  if (allergenViolation) primaryCode = 'ALLERGEN_VIOLATION';
  else if (dietViolation) primaryCode = 'DIET_VIOLATION';

  return {
    safe: !dietViolation && !allergenViolation,
    reasons,
    dietViolation,
    allergenViolation,
    conflictingAllergens,
    primaryCode,
  };
}

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}

export function estimateTravelMinutes(distanceKm: number): number {
  // Indian urban delivery speed ~ 22 km/h (~2.7 min/km) + 3 min pickup buffer, capped reasonably
  const clampedKm = Math.min(distanceKm, 25);
  return Math.max(4, Math.round(clampedKm * 2.5 + 3));
}

export function computeEta(prepMinutes: number, distanceKm: number): { travelMinutes: number; etaMinutes: number } {
  const travelMinutes = estimateTravelMinutes(distanceKm);
  return {
    travelMinutes,
    etaMinutes: prepMinutes + travelMinutes,
  };
}

export function computeOrderTotals(subtotal: number, maxDistanceKm: number, itemCount: number): {
  deliveryFee: number;
  gst: number;
  total: number;
  requiresHighValueReconfirmation: boolean;
} {
  if (itemCount === 0 || subtotal <= 0) {
    return {
      deliveryFee: 0,
      gst: 0,
      total: 0,
      requiresHighValueReconfirmation: false,
    };
  }
  const rawFee = Math.round(BASE_DELIVERY_FEE_INR + Math.min(maxDistanceKm, 15) * PER_KM_FEE_INR);
  const deliveryFee = Math.min(MAX_DELIVERY_FEE_INR, Math.max(BASE_DELIVERY_FEE_INR, rawFee));
  const gst = Math.round(subtotal * GST_RATE);
  const total = subtotal + deliveryFee + gst;
  return {
    deliveryFee,
    gst,
    total,
    requiresHighValueReconfirmation: total > HIGH_VALUE_THRESHOLD_INR,
  };
}

export const CONFIRMATION_AFFIRMATIVE_RE =
  /(?:\b(yes|yeah|yep|yup|confirm|confirmed|go ahead|place it|place order|place the order|order it|proceed|looks good|book it|do it|sure|ok|okay|haan|haanji|ha|han|kar do|kardo|theek hai|thik hai|pakka|bhej do|order kar do|ho|hoye|kara|nakki|houdu|avunu|aamam|haanh|ji)\b|हाँ|हां|हाँजी|जी|ठीक है|कर दो|हो|होय|नक्की|करा|ಹೌದು|ಸರಿ|ಮಾಡಿ|అవును|సరే|చేయండి|ஆம்|சரி|பண்ணுங்க|হ্যাঁ|ঠিক আছে|করুন|جی ہاں|ہاں|ٹھیک ہے)/iu;

export const HIGH_VALUE_AFFIRMATIVE_RE =
  /(?:\b(yes.*(confirm|over|above|2000|2,000|high|big|bulk|total|proceed)|i confirm|double confirm|confirmed.*(2000|2,000|high|total)|pakka.*order|haan.*pakka|yes,?\s*place)\b|होय.*नक्की.*ऑर्डर|हाँ.*पक्का.*ऑर्डर)/iu;

export const NEGATIVE_RE =
  /(?:\b(no|nope|cancel|stop|wait|don't|dont|not yet|hold on|change|swap|remove|nahi|mat karo|ruko|nako|beda|vaddu|vendam|naa)\b|नहीं|नही|मत करो|रद्द|नको|थांबा|ಬೇಡ|ಇಲ್ಲ|ವద్దు|వద్దు|కాదు|வேண்டாம்|இல்லை|না|বাতিল|نہیں|منسوخ)/iu;
