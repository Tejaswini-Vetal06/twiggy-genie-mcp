import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import type { DatabaseSync } from 'node:sqlite';
import {
  generateOpaqueId,
  normalizeAllergens,
  normalizeDiet,
  resolveCity,
  type Diet,
  type UserProfile,
} from '@twiggy/shared';
import { config } from '../config.js';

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
  is_eval: number;
  created_at: string;
}

export function mapUserRow(row: DbUserRow): UserProfile {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    address: row.address,
    city: row.city,
    lat: row.lat,
    lng: row.lng,
    diet: normalizeDiet(row.diet),
    allergens: normalizeAllergens(JSON.parse(row.allergens_json || '[]') as string[]),
    budget: row.budget,
    isEval: row.is_eval === 1,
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

export function issueApiToken(db: DatabaseSync, userId: string, label = 'session'): { token: string; prefix: string } {
  const token = `twg_${crypto.randomBytes(24).toString('base64url')}`;
  const prefix = token.slice(0, 12);
  const tokenHash = hashToken(token);
  db.prepare(`
    INSERT INTO api_tokens (token_hash, token_prefix, user_id, label, created_at)
    VALUES (?, ?, ?, ?, ?)
  `).run(tokenHash, prefix, userId, label, new Date().toISOString());
  return { token, prefix };
}

export function revokeApiToken(db: DatabaseSync, userId: string, prefix: string): boolean {
  const info = db
    .prepare(`UPDATE api_tokens SET revoked_at = ? WHERE user_id = ? AND token_prefix = ? AND revoked_at IS NULL`)
    .run(new Date().toISOString(), userId, prefix);
  return info.changes > 0;
}

export function listUserTokens(
  db: DatabaseSync,
  userId: string,
): Array<{ prefix: string; label: string; createdAt: string; revokedAt: string | null }> {
  const rows = db
    .prepare(`SELECT token_prefix, label, created_at, revoked_at FROM api_tokens WHERE user_id = ? ORDER BY created_at DESC LIMIT 20`)
    .all(userId) as Array<{ token_prefix: string; label: string; created_at: string; revoked_at: string | null }>;
  return rows.map((r) => ({
    prefix: r.token_prefix,
    label: r.label,
    createdAt: r.created_at,
    revokedAt: r.revoked_at,
  }));
}

export function resolveUserFromToken(db: DatabaseSync, token: string | undefined | null): UserProfile | null {
  if (!token || typeof token !== 'string' || token.trim().length < 10) return null;
  const tokenHash = hashToken(token.trim());
  const row = db
    .prepare(`
      SELECT u.*
      FROM api_tokens t
      JOIN users u ON u.id = t.user_id
      WHERE t.token_hash = ? AND t.revoked_at IS NULL
    `)
    .get(tokenHash) as DbUserRow | undefined;
  return row ? mapUserRow(row) : null;
}

export function getUserById(db: DatabaseSync, userId: string): UserProfile | null {
  const row = db.prepare(`SELECT * FROM users WHERE id = ?`).get(userId) as DbUserRow | undefined;
  return row ? mapUserRow(row) : null;
}

export function createUser(
  db: DatabaseSync,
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
): UserProfile {
  const cityInfo = resolveCity(input.city);
  const id = generateOpaqueId('usr', 8);
  const now = new Date().toISOString();
  const diet = normalizeDiet(input.diet);
  const allergens = normalizeAllergens(input.allergens);
  const budget = Math.max(50, Math.min(100000, Math.round(Number(input.budget ?? 500) || 500)));
  const address = (input.address?.trim() || cityInfo.defaultAddress).slice(0, 300);
  const lat = typeof input.lat === 'number' && Number.isFinite(input.lat) ? input.lat : cityInfo.lat;
  const lng = typeof input.lng === 'number' && Number.isFinite(input.lng) ? input.lng : cityInfo.lng;

  db.prepare(`
    INSERT INTO users (id, email, password_hash, name, address, city, lat, lng, diet, allergens_json, budget, is_eval, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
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
    input.isEval ? 1 : 0,
    now,
  );

  return getUserById(db, id)!;
}

export function updateUserProfile(
  db: DatabaseSync,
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
): UserProfile {
  const current = getUserById(db, userId);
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

  db.prepare(`
    UPDATE users
    SET name = ?, address = ?, city = ?, lat = ?, lng = ?, diet = ?, allergens_json = ?, budget = ?
    WHERE id = ?
  `).run(nextName, nextAddress, nextCity, nextLat, nextLng, nextDiet, JSON.stringify(nextAllergens), nextBudget, userId);

  return getUserById(db, userId)!;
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

export function requireAuth(db: DatabaseSync) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    const token = extractBearerToken(req);
    const user = resolveUserFromToken(db, token);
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
  };
}
