import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { createUser } from '../auth/service.js';
import { config } from '../config.js';
import { getDb, withTransaction } from './index.js';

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

export function ensureDemoAccounts(db: DatabaseSync): number {
  let created = 0;
  for (const acc of DEMO_ACCOUNTS) {
    const exists = db.prepare(`SELECT id FROM users WHERE email = ?`).get(acc.email);
    if (!exists) {
      createUser(db, {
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

export function seedDatabase(db: DatabaseSync, force = false): { restaurants: number; dishes: number; skipped: boolean } {
  const existingRestaurants = (db.prepare('SELECT COUNT(*) AS count FROM restaurants').get() as { count: number }).count;
  const existingDishes = (db.prepare('SELECT COUNT(*) AS count FROM dishes').get() as { count: number }).count;

  if (!force && existingRestaurants >= 120 && existingDishes >= 3000) {
    ensureDemoAccounts(db);
    return { restaurants: existingRestaurants, dishes: existingDishes, skipped: true };
  }

  const restaurantsPath = path.join(config.datasetDir, 'restaurants.json');
  const dishesPath = path.join(config.datasetDir, 'dishes.json');

  const restaurants = JSON.parse(fs.readFileSync(restaurantsPath, 'utf8')) as RawRestaurant[];
  const dishes = JSON.parse(fs.readFileSync(dishesPath, 'utf8')) as RawDish[];

  const upsertRestaurant = db.prepare(`
    INSERT INTO restaurants (id, name, city, cuisine, description, lat, lng, rating, open_hours, is_open, price_band)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      city = excluded.city,
      cuisine = excluded.cuisine,
      description = excluded.description,
      lat = excluded.lat,
      lng = excluded.lng,
      rating = excluded.rating,
      open_hours = excluded.open_hours,
      is_open = excluded.is_open,
      price_band = excluded.price_band
  `);

  const upsertDish = db.prepare(`
    INSERT INTO dishes (id, restaurant_id, name, veg_type, jain_friendly, spice_level, allergens_json, price, prep_minutes, rating)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      restaurant_id = excluded.restaurant_id,
      name = excluded.name,
      veg_type = excluded.veg_type,
      jain_friendly = excluded.jain_friendly,
      spice_level = excluded.spice_level,
      allergens_json = excluded.allergens_json,
      price = excluded.price,
      prep_minutes = excluded.prep_minutes,
      rating = excluded.rating
  `);

  withTransaction(db, () => {
    for (const r of restaurants) {
      upsertRestaurant.run(
        r.id,
        r.name,
        r.city,
        r.cuisine,
        r.description,
        r.lat,
        r.lng,
        r.rating,
        r.open_hours,
        r.is_open ? 1 : 0,
        r.price_band,
      );
    }
    for (const d of dishes) {
      upsertDish.run(
        d.id,
        d.restaurant_id,
        d.name,
        d.veg_type,
        d.jain_friendly ? 1 : 0,
        d.spice_level,
        JSON.stringify(Array.isArray(d.allergens) ? d.allergens : []),
        d.price,
        d.prep_minutes,
        d.rating,
      );
    }
  });

  ensureDemoAccounts(db);
  return { restaurants: restaurants.length, dishes: dishes.length, skipped: false };
}

// Allow running directly via `npm run seed`
const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('db', 'seed.ts'));
if (isMain) {
  const db = getDb();
  const result = seedDatabase(db, true);
  console.log(`Seeded Twiggy DB: ${result.restaurants} restaurants, ${result.dishes} dishes.`);
}
