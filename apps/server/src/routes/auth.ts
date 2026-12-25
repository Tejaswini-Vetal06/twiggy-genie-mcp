import { Router } from 'express';
import { z } from 'zod';
import {
  createUser,
  issueApiToken,
  listUserTokens,
  mapUserRow,
  requireAuth,
  revokeApiToken,
  updateUserProfile,
  verifyPassword,
  type AuthedRequest,
  type DbUserRow,
} from '../auth/service.js';
import type { TwiggyDb } from '../db/index.js';
import { applySignupReferral, ensureWelcomeCoupon } from '../services/rewards.js';

const signupSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(128),
  name: z.string().min(1).max(120),
  city: z.string().optional(),
  address: z.string().max(300).optional(),
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).optional(),
  allergens: z.array(z.string()).optional(),
  budget: z.number().positive().max(100000).optional(),
  referral_code: z.string().max(40).optional(),
  referralCode: z.string().max(40).optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

const profilePatchSchema = z.object({
  name: z.string().min(1).max(120).optional(),
  address: z.string().min(3).max(300).optional(),
  city: z.string().optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).optional(),
  allergens: z.array(z.string()).optional(),
  budget: z.number().positive().max(100000).optional(),
  referral_code: z.string().max(40).optional(),
  referralCode: z.string().max(40).optional(),
});

export function createAuthRouter(db: TwiggyDb): Router {
  const router = Router();
  const auth = requireAuth(db);

  router.post('/signup', async (req, res) => {
    const parsed = signupSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
      return;
    }
    const existing = await db.queryOne<{ id: string }>(
      `SELECT id FROM users WHERE email = $1`,
      [parsed.data.email.trim().toLowerCase()],
    );
    if (existing) {
      res.status(409).json({ error: 'EMAIL_EXISTS', message: 'An account with this email already exists.' });
      return;
    }

    const user = await createUser(db, parsed.data);
    const refInput = parsed.data.referral_code ?? parsed.data.referralCode;
    const referralResult = await applySignupReferral(db, user, refInput);
    await ensureWelcomeCoupon(db, user);
    const { token } = await issueApiToken(db, user.id, 'web-session');
    res.status(201).json({ token, user, referral: referralResult });
  });

  router.post('/login', async (req, res) => {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
      return;
    }
    const row = await db.queryOne<DbUserRow>(
      `SELECT * FROM users WHERE email = $1`,
      [parsed.data.email.trim().toLowerCase()],
    );
    if (!row || !verifyPassword(parsed.data.password, row.password_hash)) {
      res.status(401).json({ error: 'INVALID_CREDENTIALS', message: 'Invalid email or password.' });
      return;
    }
    const user = mapUserRow(row);
    const { token } = await issueApiToken(db, user.id, 'web-session');
    res.json({ token, user });
  });

  router.post('/logout', auth, async (req: AuthedRequest, res) => {
    if (req.authToken && req.user) {
      await revokeApiToken(db, req.user.id, req.authToken.slice(0, 12));
    }
    res.json({ ok: true });
  });

  router.get('/me', auth, async (req: AuthedRequest, res) => {
    res.json({ user: req.user, tokens: await listUserTokens(db, req.user!.id) });
  });

  router.put('/profile', auth, async (req: AuthedRequest, res) => {
    const parsed = profilePatchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
      return;
    }
    const updated = await updateUserProfile(db, req.user!.id, parsed.data);
    res.json({ user: updated });
  });

  router.post('/tokens', auth, async (req: AuthedRequest, res) => {
    const label = typeof req.body?.label === 'string' ? req.body.label.trim().slice(0, 40) : 'mcp-client';
    const { token, prefix } = await issueApiToken(db, req.user!.id, label || 'mcp-client');
    res.status(201).json({ token, prefix, label });
  });

  router.delete('/tokens/:prefix', auth, async (req: AuthedRequest, res) => {
    const ok = await revokeApiToken(db, req.user!.id, String(req.params.prefix));
    res.json({ ok });
  });

  return router;
}
