export type FoodVisualCategory =
  | 'pizza'
  | 'burger'
  | 'biryani'
  | 'south_indian'
  | 'chinese'
  | 'desserts'
  | 'healthy'
  | 'indian'
  | 'chaat'
  | 'seafood';

const EXACT_DISH_IMAGE_MAP: Record<string, string> = {
  'aloo paratha': '/images/dishes/aloo-paratha.jpg',
  'bhel puri': '/images/dishes/bhel-puri.jpg',
  'butter chicken': '/images/dishes/butter-chicken.jpg',
  'chettinad chicken': '/images/dishes/chettinad-chicken.jpg',
  'chicken kathi roll': '/images/dishes/chicken-kathi-roll.jpg',
  'chilli paneer': '/images/dishes/chilli-paneer.jpg',
  'chocolate brownie': '/images/dishes/chocolate-brownie.jpg',
  'chole bhature': '/images/dishes/chole-bhature.jpg',
  'crab masala': '/images/dishes/crab-masala.jpg',
  dabeli: '/images/dishes/dabeli.jpg',
  'dal makhani': '/images/dishes/dal-makhani.jpg',
  'egg biryani': '/images/dishes/egg-biryani.jpg',
  'egg fried rice': '/images/dishes/egg-fried-rice.jpg',
  'fish fry': '/images/dishes/fish-fry.jpg',
  'fruit custard': '/images/dishes/fruit-custard.jpg',
  'grilled chicken bowl': '/images/dishes/grilled-chicken-bowl.jpg',
  'gulab jamun': '/images/dishes/gulab-jamun.jpg',
  'hyderabadi chicken biryani': '/images/dishes/hyderabadi-chicken-biryani.jpg',
  'idli sambar': '/images/dishes/idli-sambar.jpg',
  'jeera rice': '/images/dishes/jeera-rice.jpg',
  'kadai paneer': '/images/dishes/kadai-paneer.jpg',
  'kung pao chicken': '/images/dishes/kung-pao-chicken.jpg',
  'lemon rice': '/images/dishes/lemon-rice.jpg',
  'masala dosa': '/images/dishes/masala-dosa.jpg',
  'medu vada': '/images/dishes/medu-vada.jpg',
  'millet khichdi': '/images/dishes/millet-khichdi.jpg',
  'mutton biryani': '/images/dishes/mutton-biryani.jpg',
  'mysore masala dosa': '/images/dishes/mysore-masala-dosa.jpg',
  'paneer biryani': '/images/dishes/paneer-biryani.jpg',
  'paneer butter masala': '/images/dishes/paneer-butter-masala.jpg',
  'paneer tikka salad': '/images/dishes/paneer-tikka-salad.jpg',
  'pani puri': '/images/dishes/pani-puri.jpg',
  'pav bhaji': '/images/dishes/pav-bhaji.jpg',
  'peanut chikki': '/images/dishes/peanut-chikki.jpg',
  'prawn curry': '/images/dishes/prawn-curry.jpg',
  'quinoa salad': '/images/dishes/quinoa-salad.jpg',
  rasmalai: '/images/dishes/rasmalai.jpg',
  'rava upma': '/images/dishes/rava-upma.jpg',
  'rogan josh': '/images/dishes/rogan-josh.jpg',
  'schezwan fried rice': '/images/dishes/schezwan-fried-rice.jpg',
  'sprouts chaat': '/images/dishes/sprouts-chaat.jpg',
  'vada pav': '/images/dishes/vada-pav.jpg',
  'veg dum biryani': '/images/dishes/veg-dum-biryani.jpg',
  'veg hakka noodles': '/images/dishes/veg-hakka-noodles.jpg',
  'veg manchurian': '/images/dishes/veg-manchurian.jpg',
  'veg thali': '/images/dishes/veg-thali-coastal.jpg',
  'veg thali (coastal)': '/images/dishes/veg-thali-coastal.jpg',
};

interface MediaConfig {
  label: string;
  bg: string;
  accent: string;
  emoji: string;
  photos: string[];
}

const MEDIA_CATALOG: Record<FoodVisualCategory, MediaConfig> = {
  pizza: {
    label: 'Fresh Bakes & Pizza',
    bg: '#FFF1E8',
    accent: '#FF6B2C',
    emoji: '🍕',
    photos: ['/images/dishes/paneer-tikka-salad.jpg', '/images/dishes/chilli-paneer.jpg'],
  },
  burger: {
    label: 'Burgers & Rolls',
    bg: '#FFF3E4',
    accent: '#E85A1B',
    emoji: '🍔',
    photos: ['/images/dishes/vada-pav.jpg', '/images/dishes/dabeli.jpg', '/images/dishes/chicken-kathi-roll.jpg'],
  },
  biryani: {
    label: 'Royal Biryani',
    bg: '#FFF2E6',
    accent: '#D95B1C',
    emoji: '🍛',
    photos: [
      '/images/dishes/hyderabadi-chicken-biryani.jpg',
      '/images/dishes/paneer-biryani.jpg',
      '/images/dishes/veg-dum-biryani.jpg',
      '/images/dishes/mutton-biryani.jpg',
    ],
  },
  south_indian: {
    label: 'South Indian Classics',
    bg: '#FFF4EA',
    accent: '#FF6B2C',
    emoji: '🥞',
    photos: [
      '/images/dishes/masala-dosa.jpg',
      '/images/dishes/idli-sambar.jpg',
      '/images/dishes/medu-vada.jpg',
      '/images/dishes/lemon-rice.jpg',
    ],
  },
  chinese: {
    label: 'Wok & Indo-Chinese',
    bg: '#FFF0E6',
    accent: '#FF6B2C',
    emoji: '🍜',
    photos: [
      '/images/dishes/veg-hakka-noodles.jpg',
      '/images/dishes/chilli-paneer.jpg',
      '/images/dishes/veg-manchurian.jpg',
      '/images/dishes/kung-pao-chicken.jpg',
    ],
  },
  desserts: {
    label: 'Sweet Desserts',
    bg: '#FFF0EC',
    accent: '#FF6B2C',
    emoji: '🍨',
    photos: [
      '/images/dishes/gulab-jamun.jpg',
      '/images/dishes/rasmalai.jpg',
      '/images/dishes/fruit-custard.jpg',
      '/images/dishes/chocolate-brownie.jpg',
    ],
  },
  healthy: {
    label: 'Fresh & Healthy',
    bg: '#EAF8F1',
    accent: '#22A06B',
    emoji: '🥗',
    photos: [
      '/images/dishes/quinoa-salad.jpg',
      '/images/dishes/paneer-tikka-salad.jpg',
      '/images/dishes/grilled-chicken-bowl.jpg',
      '/images/dishes/sprouts-chaat.jpg',
    ],
  },
  chaat: {
    label: 'Street Chaat & Snacks',
    bg: '#FFF1E8',
    accent: '#FF6B2C',
    emoji: '🥟',
    photos: [
      '/images/dishes/pav-bhaji.jpg',
      '/images/dishes/pani-puri.jpg',
      '/images/dishes/vada-pav.jpg',
      '/images/dishes/dabeli.jpg',
    ],
  },
  seafood: {
    label: 'Coastal Seafood',
    bg: '#FFF1E8',
    accent: '#FF6B2C',
    emoji: '🦐',
    photos: [
      '/images/dishes/prawn-curry.jpg',
      '/images/dishes/fish-fry.jpg',
      '/images/dishes/crab-masala.jpg',
    ],
  },
  indian: {
    label: 'North Indian Curries',
    bg: '#FFF1E8',
    accent: '#FF6B2C',
    emoji: '🍲',
    photos: [
      '/images/dishes/paneer-butter-masala.jpg',
      '/images/dishes/dal-makhani.jpg',
      '/images/dishes/butter-chicken.jpg',
      '/images/dishes/chole-bhature.jpg',
      '/images/dishes/kadai-paneer.jpg',
    ],
  },
};

function hashSeed(input: string): number {
  let h = 0;
  for (let i = 0; i < input.length; i += 1) {
    h = (h * 31 + input.charCodeAt(i)) >>> 0;
  }
  return h;
}

function normalizeDishLookupKey(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/\s*\((regular|large|combo|special)\)\s*/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function findExactDishImageUrl(nameOrCuisine: string): string | null {
  const clean = normalizeDishLookupKey(nameOrCuisine);
  if (EXACT_DISH_IMAGE_MAP[clean]) return EXACT_DISH_IMAGE_MAP[clean];

  // Match dish names contained inside longer strings (e.g. "Gulab Jamun · Biryani Express")
  let bestKey = '';
  for (const key of Object.keys(EXACT_DISH_IMAGE_MAP)) {
    if (clean.includes(key) && key.length > bestKey.length) {
      bestKey = key;
    }
  }
  return bestKey ? EXACT_DISH_IMAGE_MAP[bestKey] : null;
}

function matchCategoryStrict(text: string): FoodVisualCategory | null {
  const s = text.toLowerCase();
  if (
    /(ice cream|icecream|custard|gulab jamun|rasmalai|brownie|cake|kulfi|dessert|halwa|sweet|pastry|chikki)/.test(
      s,
    )
  ) {
    return 'desserts';
  }
  if (/(prawn|crab|fish|seafood)/.test(s)) return 'seafood';
  if (/(pizza|margherita|pepperoni|calzone)/.test(s)) return 'pizza';
  if (/(burger|slider|fries|patty)/.test(s)) return 'burger';
  if (/(dosa|idli|vada|upma|uttapam|south indian|pongal|sambar|lemon rice)/.test(s)) return 'south_indian';
  if (/(noodle|hakka|fried rice|manchurian|momos|dim sum|chinese|schezwan|chilli|kung pao)/.test(s)) {
    return 'chinese';
  }
  if (/(salad|bowl|healthy|quinoa|oats|sprout|grilled|khichdi|smoothie)/.test(s)) return 'healthy';
  if (/(chaat|samosa|pav bhaji|pani puri|bhel|pakora|snack|street|vada pav|dabeli)/.test(s)) return 'chaat';
  if (/(biryani|pulao|dum rice)/.test(s)) return 'biryani';
  return null;
}

export function inferFoodCategory(nameOrCuisine: string, fallbackCuisine = ''): FoodVisualCategory {
  return matchCategoryStrict(nameOrCuisine) ?? matchCategoryStrict(fallbackCuisine) ?? 'indian';
}

export function getFoodPhotoUrl(nameOrCuisine: string, seedId = '', fallbackCuisine = ''): string {
  const exact = findExactDishImageUrl(nameOrCuisine);
  if (exact) return exact;

  const cat = inferFoodCategory(nameOrCuisine, fallbackCuisine);
  const pool = MEDIA_CATALOG[cat].photos;
  const idx = hashSeed(`${nameOrCuisine}:${seedId}`) % pool.length;
  return pool[idx];
}

export function getFoodFallbackDataUri(nameOrCuisine: string, title?: string, fallbackCuisine = ''): string {
  const cat = inferFoodCategory(nameOrCuisine, fallbackCuisine);
  const cfg = MEDIA_CATALOG[cat];
  const shortTitle = (title || cfg.label).slice(0, 22).replace(/[<>&"]/g, '');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 260">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${cfg.bg}"/>
        <stop offset="100%" stop-color="#FFD2B8"/>
      </linearGradient>
    </defs>
    <rect width="400" height="260" fill="url(#g)"/>
    <circle cx="330" cy="48" r="56" fill="#FFFFFF" opacity="0.35"/>
    <circle cx="66" cy="212" r="42" fill="#FF6B2C" opacity="0.12"/>
    <circle cx="200" cy="112" r="48" fill="#FFFFFF" opacity="0.92"/>
    <text x="200" y="128" text-anchor="middle" font-size="44">${cfg.emoji}</text>
    <text x="200" y="196" text-anchor="middle" font-family="system-ui, sans-serif" font-size="16" font-weight="700" fill="#242424">${shortTitle}</text>
  </svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function inferDishDescription(dishName: string, vegType: string, spiceLevel: number, allergens: string[]): string {
  const spiceDesc =
    spiceLevel >= 4 ? 'Fiery spiced' : spiceLevel >= 2 ? 'Aromatic medium-spiced' : 'Mild & comforting';
  const dietaryDesc = vegType === 'veg' ? '100% vegetarian' : vegType === 'egg' ? 'eggetarian' : 'protein-rich';
  const allergenNote =
    allergens.length > 0 ? ` Contains ${allergens.map((a) => a.replace('_', ' ')).join(', ')}.` : ' Free from common listed allergens.';
  return `${spiceDesc} ${dishName}, freshly prepared (${dietaryDesc}).${allergenNote}`;
}

export function inferDishIngredients(dishName: string, cuisineHint = ''): string[] {
  const s = `${dishName} ${cuisineHint}`.toLowerCase();
  const list = new Set<string>(['Fresh herbs', 'House spice blend']);
  if (s.includes('paneer')) list.add('Cottage cheese (Paneer)');
  if (s.includes('chicken')) list.add('Tender chicken');
  if (s.includes('biryani') || s.includes('rice') || s.includes('pulao')) list.add('Aged basmati rice');
  if (s.includes('dosa') || s.includes('idli')) list.add('Fermented rice & lentil batter');
  if (s.includes('pizza')) list.add('Mozzarella & hand-stretched crust');
  if (s.includes('burger')) list.add('Brioche bun & crisp patty');
  if (s.includes('noodle') || s.includes('hakka')) list.add('Wok-tossed noodles & veggies');
  if (s.includes('dal') || s.includes('sambar')) list.add('Slow-simmered lentils');
  if (s.includes('custard') || s.includes('ice')) list.add('Chilled cream & fruit');
  return Array.from(list).slice(0, 5);
}
