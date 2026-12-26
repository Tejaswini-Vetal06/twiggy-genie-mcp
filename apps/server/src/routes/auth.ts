import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { config } from '../config.js';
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

const googleLoginSchema = z.object({
  credential: z.string().min(20),
  city: z.string().optional(),
  diet: z.enum(['veg', 'jain', 'eggetarian', 'nonveg']).optional(),
  allergens: z.array(z.string()).optional(),
  budget: z.number().positive().max(100000).optional(),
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

  // Real Google Identity Services OAuth login/signup (verifies signed Google ID token server-side)
  router.post('/google', async (req, res) => {
    if (!config.googleClientId) {
      res.status(503).json({
        error: 'GOOGLE_AUTH_NOT_CONFIGURED',
        message:
          'Google Sign-In requires GOOGLE_CLIENT_ID in .env (OAuth 2.0 Web Client ID from Google Cloud Console).',
      });
      return;
    }

    const parsed = googleLoginSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
      return;
    }

    try {
      const verifyUrl = `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(parsed.data.credential)}`;
      const googleRes = await fetch(verifyUrl);
      const tokenInfo = (await googleRes.json().catch(() => ({}))) as {
        aud?: string;
        email?: string;
        email_verified?: string | boolean;
        name?: string;
        error_description?: string;
      };

      if (!googleRes.ok || !tokenInfo.email) {
        res.status(401).json({
          error: 'INVALID_GOOGLE_TOKEN',
          message: tokenInfo.error_description || 'Could not verify Google ID token.',
        });
        return;
      }

      if (tokenInfo.aud !== config.googleClientId) {
        res.status(401).json({
          error: 'GOOGLE_AUDIENCE_MISMATCH',
          message: 'Google ID token audience does not match this application.',
        });
        return;
      }

      const verified = tokenInfo.email_verified === true || tokenInfo.email_verified === 'true';
      if (!verified) {
        res.status(403).json({
          error: 'GOOGLE_EMAIL_UNVERIFIED',
          message: 'Your Google account email must be verified to sign in.',
        });
        return;
      }

      const normalizedEmail = tokenInfo.email.trim().toLowerCase();
      const existingRow = await db.queryOne<DbUserRow>(`SELECT * FROM users WHERE email = $1`, [normalizedEmail]);

      if (existingRow) {
        const user = mapUserRow(existingRow);
        const { token } = await issueApiToken(db, user.id, 'google-oauth');
        res.json({ token, user, isNewUser: false });
        return;
      }

      const created = await createUser(db, {
        email: normalizedEmail,
        password: crypto.randomBytes(24).toString('hex'),
        name: (tokenInfo.name || normalizedEmail.split('@')[0] || 'Twiggy Diner').slice(0, 120),
        city: parsed.data.city ?? 'Bengaluru',
        diet: parsed.data.diet ?? 'veg',
        allergens: parsed.data.allergens ?? [],
        budget: parsed.data.budget ?? 500,
      });
      await ensureWelcomeCoupon(db, created);
      const { token } = await issueApiToken(db, created.id, 'google-oauth');
      res.status(201).json({ token, user: created, isNewUser: true });
    } catch (err) {
      res.status(502).json({
        error: 'GOOGLE_VERIFY_ERROR',
        message: err instanceof Error ? err.message : 'Failed to verify Google Sign-In.',
      });
    }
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
