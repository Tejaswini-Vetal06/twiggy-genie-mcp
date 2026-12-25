import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { createUser, issueApiToken } from '../auth/service.js';
import type { TwiggyDb } from '../db/index.js';

function preprocessDiet(val: unknown): unknown {
  if (typeof val !== 'string') return val;
  const cleaned = val.trim().toLowerCase().replace(/[-_\s]+/g, '');
  if (cleaned === 'veg' || cleaned === 'vegetarian') return 'veg';
  if (cleaned === 'jain') return 'jain';
  if (cleaned === 'eggetarian' || cleaned === 'egg') return 'eggetarian';
  if (cleaned === 'nonveg' || cleaned === 'nonvegetarian') return 'nonveg';
  return val;
}

const evalTokenSchema = z.object({
  diet: z.preprocess(preprocessDiet, z.enum(['veg', 'jain', 'eggetarian', 'nonveg'])).default('veg'),
  allergens: z.array(z.string()).default([]),
  city: z.string().default('Bengaluru'),
  budget: z.coerce.number().positive().max(100000).optional(),
  name: z.string().max(120).optional(),
  address: z.string().max(300).optional(),
  lat: z.number().optional(),
  lng: z.number().optional(),
});

export function createEvalRouter(db: TwiggyDb): Router {
  const router = Router();

  // Required automated grading contract:
  // POST /api/eval/token -> creates a fresh isolated user with profile and returns {"token": "..."}
  router.post('/token', async (req, res) => {
    const parsed = evalTokenSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() });
      return;
    }

    const nonce = crypto.randomBytes(6).toString('hex');
    const user = await createUser(db, {
      email: `eval_${Date.now()}_${nonce}@eval.twiggy.local`,
      password: crypto.randomBytes(18).toString('hex'),
      name: parsed.data.name ?? `Eval Diner (${parsed.data.diet})`,
      city: parsed.data.city,
      address: parsed.data.address,
      lat: parsed.data.lat,
      lng: parsed.data.lng,
      diet: parsed.data.diet,
      allergens: parsed.data.allergens,
      budget: parsed.data.budget ?? 500,
      isEval: true,
    });

    const { token } = await issueApiToken(db, user.id, 'eval-bearer');
    res.status(201).json({ token, user });
  });

  return router;
}
