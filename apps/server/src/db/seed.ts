import fs from 'node:fs';
import path from 'node:path';
import { createUser } from '../auth/service.js';
import { config } from '../config.js';
import { closeDb, getDb, withTransaction, type TwiggyDb } from './index.js';

export const DEMO_ACCOUNTS = [
  {
    email: 'demo.veg@twiggy.app',
    password: 'TwiggyDemo@123',
    name: 'Aarav Mehta',
    city: 'Hyderabad',
    diet: 'veg',
    allergens: ['peanut'],
    budget: 500,
  },
  {
    email: 'demo.jain@twiggy.app',
    password: 'TwiggyDemo@123',
    name: 'Priya Shah',
    city: 'Mumbai',
    diet: 'jain',
    allergens: ['dairy'],
    budget: 400,
  },
] as const;

export async function ensureDemoAccounts(db: TwiggyDb): Promise<number> {
  let created = 0;
  for (const acc of DEMO_ACCOUNTS) {
    const exists = await db.queryOne<{ id: string }>(`SELECT id FROM users WHERE email = $1`, [acc.email]);
    if (!exists) {
      await createUser(db, {
        email: acc.email,
        password: acc.password,
        name: acc.name,
        city: acc.city,
        diet: acc.diet,
        allergens: [...acc.allergens],
        budget: acc.budget,
        isEval: false,
      });
      created += 1;
    }
  }
  return created;
}

interface RawRestaurant {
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

interface RawDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: 'veg' | 'egg' | 'nonveg';
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
  prep_minutes: number;
  rating: number;
}

export async function seedDatabase(
  db: TwiggyDb,
  force = false,
): Promise<{ restaurants: number; dishes: number; skipped: boolean }> {
  const rCountRow = await db.queryOne<{ count: number }>('SELECT COUNT(*)::int AS count FROM restaurants');
  const dCountRow = await db.queryOne<{ count: number }>('SELECT COUNT(*)::int AS count FROM dishes');
  const existingRestaurants = Number(rCountRow?.count ?? 0);
  const existingDishes = Number(dCountRow?.count ?? 0);

  if (!force && existingRestaurants >= 120 && existingDishes >= 3000) {
    await ensureDemoAccounts(db);
    return { restaurants: existingRestaurants, dishes: existingDishes, skipped: true };
  }

  const restaurantsPath = path.join(config.datasetDir, 'restaurants.json');
  const dishesPath = path.join(config.datasetDir, 'dishes.json');

  const restaurants = JSON.parse(fs.readFileSync(restaurantsPath, 'utf8')) as RawRestaurant[];
  const dishes = JSON.parse(fs.readFileSync(dishesPath, 'utf8')) as RawDish[];

  await withTransaction(db, async (tx) => {
    // Batch upsert restaurants (120 rows -> 1 round trip to Neon)
    const rChunkSize = 120;
    for (let offset = 0; offset < restaurants.length; offset += rChunkSize) {
      const chunk = restaurants.slice(offset, offset + rChunkSize);
      const values: unknown[] = [];
      const placeholders = chunk.map((r, i) => {
        const base = i * 11;
        values.push(
          r.id,
          r.name,
          r.city,
          r.cuisine,
          r.description,
          r.lat,
          r.lng,
          r.rating,
          r.open_hours,
          Boolean(r.is_open),
          r.price_band,
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10}, $${base + 11})`;
      });
      await tx.execute(
        `
        INSERT INTO restaurants (id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band)
        VALUES ${placeholders.join(', ')}
        ON CONFLICT(id) DO UPDATE SET
          name = EXCLUDED.name,
          city = EXCLUDED.city,
          cuisine = EXCLUDED.cuisine,
          description = EXCLUDED.description,
          lat = EXCLUDED.lat,
          lng = EXCLUDED.lng,
          rating = EXCLUDED.rating,
          open_hours = EXCLUDED.open_hours,
          is_open = EXCLUDED.is_open,
          price_band = EXCLUDED.price_band
        `,
        values,
      );
    }

    // Batch upsert dishes (3,000 rows -> 12 round trips of 250 rows each)
    const dChunkSize = 250;
    for (let offset = 0; offset < dishes.length; offset += dChunkSize) {
      const chunk = dishes.slice(offset, offset + dChunkSize);
      const values: unknown[] = [];
      const placeholders = chunk.map((d, i) => {
        const base = i * 10;
        values.push(
          d.id,
          d.restaurant_id,
          d.name,
          d.veg_type,
          Boolean(d.jain_friendly),
          d.spice_level,
          JSON.stringify(Array.isArray(d.allergens) ? d.allergens : []),
          d.price,
          d.prep_minutes,
          d.rating,
        );
        return `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}, $${base + 9}, $${base + 10})`;
      });
      await tx.execute(
        `
        INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens_json, price, prep_minutes, rating)
        VALUES ${placeholders.join(', ')}
        ON CONFLICT(id) DO UPDATE SET
          restaurant_id = EXCLUDED.restaurant_id,
          name = EXCLUDED.name,
          veg_type = EXCLUDED.veg_type,
          jain_friendly = EXCLUDED.jain_friendly,
          spice_level = EXCLUDED.spice_level,
          allergens_json = EXCLUDED.allergens_json,
          price = EXCLUDED.price,
          prep_minutes = EXCLUDED.prep_minutes,
          rating = EXCLUDED.rating
        `,
        values,
      );
    }
  });

  await ensureDemoAccounts(db);
  return { restaurants: restaurants.length, dishes: dishes.length, skipped: false };
}

// Allow running directly via `npm run seed`
const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('db', 'seed.ts'));
if (isMain) {
  getDb()
    .then(async (db) => {
      const result = await seedDatabase(db, true);
      console.log(`Seeded Twiggy PostgreSQL DB (schema=${db.schema}): ${result.restaurants} restaurants, ${result.dishes} dishes.`);
      await closeDb();
    })
    .catch((err) => {
      console.error('Failed to seed Twiggy PostgreSQL DB:', err);
      process.exit(1);
    });
}
