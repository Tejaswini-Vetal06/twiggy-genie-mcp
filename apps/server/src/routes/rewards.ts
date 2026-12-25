import { Router } from 'express';
import { requireAuth, type AuthedRequest } from '../auth/service.js';
import type { TwiggyDb } from '../db/index.js';
import {
  getOrderUnlockedReward,
  getUserRewardsSummary,
  validateUserCoupon,
} from '../services/rewards.js';

export function createRewardsRouter(db: TwiggyDb): Router {
  const router = Router();
  const auth = requireAuth(db);

  router.get('/', auth, async (req: AuthedRequest, res) => {
    try {
      const summary = await getUserRewardsSummary(db, req.user!);
      res.json(summary);
    } catch (err) {
      res.status(500).json({ error: 'REWARDS_ERROR', message: err instanceof Error ? err.message : 'Failed to load rewards' });
    }
  });

  router.get('/order/:orderId', auth, async (req: AuthedRequest, res) => {
    try {
      const reward = await getOrderUnlockedReward(db, req.user!, String(req.params.orderId));
      res.json(reward);
    } catch (err) {
      res.status(500).json({ error: 'REWARDS_ERROR', message: err instanceof Error ? err.message : 'Failed to load order reward' });
    }
  });

  router.post('/validate-coupon', auth, async (req: AuthedRequest, res) => {
    try {
      const code = typeof req.body?.code === 'string' ? req.body.code : '';
      const subtotal = Number(req.body?.subtotal ?? 0);
      const deliveryFee = Number(req.body?.delivery_fee ?? req.body?.deliveryFee ?? 0);
      const result = await validateUserCoupon(db, req.user!, code, subtotal, deliveryFee);
      res.json(result);
    } catch (err) {
      res.status(500).json({ error: 'COUPON_ERROR', message: err instanceof Error ? err.message : 'Failed to validate coupon' });
    }
  });

  return router;
}
