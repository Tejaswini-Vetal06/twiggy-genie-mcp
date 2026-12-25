import { Router, type Response } from 'express';
import { extractBearerToken, requireAuth, resolveUserFromToken, type AuthedRequest } from '../auth/service.js';
import { config } from '../config.js';
import type { TwiggyDb } from '../db/index.js';
import { CommerceError } from '../services/commerce.js';
import {
  addItemToGroupOrder,
  createGroupOrder,
  getGroupOrder,
  removeGroupOrderItem,
  subscribeToGroupOrder,
  syncGroupOrderToHostCart,
} from '../services/groupOrder.js';

function handleErr(res: Response, err: unknown): void {
  if (err instanceof CommerceError) {
    res.status(err.status).json({ error: err.code, message: err.message, ...(err.details ?? {}) });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: 'INTERNAL_ERROR', message: msg });
}

export function createGroupOrdersRouter(db: TwiggyDb): Router {
  const router = Router();
  const auth = requireAuth(db);

  router.post('/', auth, async (req: AuthedRequest, res) => {
    try {
      const title = typeof req.body?.title === 'string' ? req.body.title : undefined;
      const group = await createGroupOrder(db, req.user!, title);
      res.status(201).json({
        group,
        shareUrl: `${config.publicBaseUrl}/?group=${group.code}`,
      });
    } catch (err) {
      handleErr(res, err);
    }
  });

  // Shared link read endpoint — accessible by friends with the group code
  router.get('/:code', async (req, res) => {
    try {
      const group = await getGroupOrder(db, String(req.params.code));
      res.json({ group });
    } catch (err) {
      handleErr(res, err);
    }
  });

  // Shared link add-item endpoint — friends can join without logging in
  router.post('/:code/items', async (req, res) => {
    try {
      const token = extractBearerToken(req);
      const user = (await resolveUserFromToken(db, token)) ?? undefined;
      const participantName = String(req.body?.participant_name ?? req.body?.participantName ?? user?.name ?? 'Guest');
      const dishId = String(req.body?.dish_id ?? req.body?.dishId ?? '');
      const quantity = Number(req.body?.quantity ?? 1);
      const notes = typeof req.body?.notes === 'string' ? req.body.notes : undefined;
      const group = await addItemToGroupOrder(db, String(req.params.code), {
        participantName,
        dishId,
        quantity,
        notes,
        user,
      });
      res.status(201).json({ group });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.delete('/:code/items/:itemId', async (req, res) => {
    try {
      const group = await removeGroupOrderItem(db, String(req.params.code), String(req.params.itemId));
      res.json({ group });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.post('/:code/load-cart', auth, async (req: AuthedRequest, res) => {
    try {
      const cart = await syncGroupOrderToHostCart(db, req.user!, String(req.params.code));
      res.json({ cart });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.get('/:code/events', async (req, res) => {
    try {
      const group = await getGroupOrder(db, String(req.params.code));
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();
      res.write(`data: ${JSON.stringify(group)}\n\n`);

      const unsub = subscribeToGroupOrder(group.code, (next) => {
        res.write(`data: ${JSON.stringify(next)}\n\n`);
      });
      const keepAlive = setInterval(() => res.write(': ping\n\n'), 15000);
      req.on('close', () => {
        clearInterval(keepAlive);
        unsub();
      });
    } catch (err) {
      handleErr(res, err);
    }
  });

  return router;
}
