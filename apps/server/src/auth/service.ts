import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import {
  generateOpaqueId,
  normalizeAllergens,
  normalizeDiet,
  resolveCity,
  type Diet,
  type UserProfile,
} from '@twiggy/shared';
import { config } from '../config.js';
import type { TwiggyDb } from '../db/index.js';

export interface DbUserRow {
  id: string;
  email: string;
  password_hash: string;
  name: string;
  address: string;
  city: string;
  lat: number;
  lng: number;
  diet: Diet;
  allergens_json: string;
  budget: number;
  is_eval: boolean;
  created_at: string;
}

export function mapUserRow(row: DbUserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    address: row.address,
    city: row.city,
    lat: Number(row.lat),
    lng: Number(row.lng),
    diet: normalizeDiet(row.diet),
    allergens: normalizeAllergens(JSON.parse(row.allergens_json || '[]') as string[]),
    budget: Number(row.budget),
    isEval: Boolean(row.is_eval),
    createdAt: row.created_at,
  };
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(token: string): string {
  return crypto.createHmac('sha256', config.authSecret).update(token).digest('hex');
}

export async function issueApiToken(
  db: TwiggyDb,
  userId: string,
  label = 'session',
): Promise<{ token: string; prefix: string }> {
  const token = `twg_${crypto.randomBytes(24).toString('base64url')}`;
  const prefix = token.slice(0, 12);
  const tokenHash = hashToken(token);
  await db.execute(
    `INSERT INTO api_tokens (token_hash, token_prefix, user_id, label, created_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [tokenHash, prefix, userId, label, new Date().toISOString()],
  );
  return { token, prefix };
}

export async function revokeApiToken(db: TwiggyDb, userId: string, prefix: string): Promise<boolean> {
  const info = await db.execute(
    `UPDATE api_tokens SET revoked_at = $1 WHERE user_id = $2 AND token_prefix = $3 AND revoked_at IS NULL`,
    [new Date().toISOString(), userId, prefix],
  );
  return info.rowCount > 0;
}

export async function listUserTokens(
  db: TwiggyDb,
  userId: string,
): Promise<Array<{ prefix: string; label: string; createdAt: string; revokedAt: string | null }>> {
  const rows = await db.query<{ token_prefix: string; label: string; created_at: string; revoked_at: string | null }>(
    `SELECT token_prefix, label, created_at, revoked_at FROM api_tokens WHERE user_id = $1 ORDER BY created_at DESC LIMIT 20`,
    [userId],
  );
  return rows.map((r) => ({
    prefix: r.token_prefix,
    label: r.label,
    createdAt: r.created_at,
    revokedAt: r.revoked_at,
  }));
}

export async function resolveUserFromToken(db: TwiggyDb, token: string | undefined | null): Promise<UserProfile | null> {
  if (!token || typeof token !== 'string' || token.trim().length < 10) return null;
  const tokenHash = hashToken(token.trim());
  const row = await db.queryOne<DbUserRow>(
    `SELECT u.*
     FROM api_tokens t
     JOIN users u ON u.id = t.user_id
     WHERE t.token_hash = $1 AND t.revoked_at IS NULL`,
    [tokenHash],
  );
  return row ? mapUserRow(row) : null;
}

export async function getUserById(db: TwiggyDb, userId: string): Promise<UserProfile | null> {
  const row = await db.queryOne<DbUserRow>(`SELECT * FROM users WHERE id = $1`, [userId]);
  return row ? mapUserRow(row) : null;
}

export async function createUser(
  db: TwiggyDb,
  input: {
    email: string;
    password: string;
    name: string;
    city?: string;
    address?: string;
    lat?: number;
    lng?: number;
    diet?: string;
    allergens?: string[];
    budget?: number;
    isEval?: boolean;
  },
): Promise<UserProfile> {
  const cityInfo = resolveCity(input.city);
  const id = generateOpaqueId('usr', 8);
  const now = new Date().toISOString();
  const diet = normalizeDiet(input.diet);
  const allergens = normalizeAllergens(input.allergens);
  const budget = Math.max(50, Math.min(100000, Math.round(Number(input.budget ?? 500) || 500)));
  const address = (input.address?.trim() || cityInfo.defaultAddress).slice(0, 300);
  const lat = typeof input.lat === 'number' && Number.isFinite(input.lat) ? input.lat : cityInfo.lat;
  const lng = typeof input.lng === 'number' && Number.isFinite(input.lng) ? input.lng : cityInfo.lng;

  await db.execute(
    `INSERT INTO users (id, email, password_hash, name, address, city, lat, lng, diet, allergens_json, budget, is_eval, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [
      id,
      input.email.trim().toLowerCase(),
      hashPassword(input.password),
      input.name.trim().slice(0, 120) || 'Twiggy Diner',
      address,
      cityInfo.name,
      lat,
      lng,
      diet,
      JSON.stringify(allergens),
      budget,
      Boolean(input.isEval),
      now,
    ],
  );

  const created = await getUserById(db, id);
  if (!created) throw new Error('Failed to load created user');
  return created;
}

export async function updateUserProfile(
  db: TwiggyDb,
  userId: string,
  patch: {
    name?: string;
    address?: string;
    city?: string;
    lat?: number;
    lng?: number;
    diet?: string;
    allergens?: string[];
    budget?: number;
  },
): Promise<UserProfile> {
  const current = await getUserById(db, userId);
  if (!current) throw new Error('User not found');

  const nextCityInfo = patch.city ? resolveCity(patch.city) : resolveCity(current.city);
  const cityChanged = Boolean(patch.city && nextCityInfo.name !== current.city);
  const nextCity = patch.city ? nextCityInfo.name : current.city;
  const nextLat =
    typeof patch.lat === 'number' && Number.isFinite(patch.lat)
      ? patch.lat
      : cityChanged
        ? nextCityInfo.lat
        : current.lat;
  const nextLng =
    typeof patch.lng === 'number' && Number.isFinite(patch.lng)
      ? patch.lng
      : cityChanged
        ? nextCityInfo.lng
        : current.lng;
  const trimmedAddress = patch.address?.trim();
  const nextAddress =
    cityChanged && (!trimmedAddress || trimmedAddress === current.address)
      ? nextCityInfo.defaultAddress
      : trimmedAddress || (cityChanged ? nextCityInfo.defaultAddress : current.address);
  const nextDiet = patch.diet ? normalizeDiet(patch.diet) : current.diet;
  const nextAllergens = patch.allergens !== undefined ? normalizeAllergens(patch.allergens) : current.allergens;
  const nextBudget =
    patch.budget !== undefined ? Math.max(50, Math.min(100000, Math.round(Number(patch.budget)))) : current.budget;
  const nextName = patch.name?.trim().slice(0, 120) || current.name;

  await db.execute(
    `UPDATE users
     SET name = $1, address = $2, city = $3, lat = $4, lng = $5, diet = $6, allergens_json = $7, budget = $8
     WHERE id = $9`,
    [nextName, nextAddress, nextCity, nextLat, nextLng, nextDiet, JSON.stringify(nextAllergens), nextBudget, userId],
  );

  const updated = await getUserById(db, userId);
  if (!updated) throw new Error('User not found after update');
  return updated;
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.toLowerCase().startsWith('bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const queryToken = req.query.token;
  if (typeof queryToken === 'string' && queryToken.trim().length > 10) {
    return queryToken.trim();
  }
  return null;
}

export interface AuthedRequest extends Request {
  user?: UserProfile;
  authToken?: string;
}

export function requireAuth(db: TwiggyDb) {
  return async (req: AuthedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const token = extractBearerToken(req);
      const user = await resolveUserFromToken(db, token);
      if (!user || !token) {
        res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'Valid bearer token required. Log in or call POST /api/eval/token to get a token.',
        });
        return;
      }
      req.user = user;
      req.authToken = token;
      next();
    } catch (err) {
      next(err);
    }
  };
}
