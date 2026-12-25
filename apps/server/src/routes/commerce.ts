import { Router, type Response } from 'express';
import { requireAuth, type AuthedRequest } from '../auth/service.js';
import type { TwiggyDb } from '../db/index.js';
import {
  CommerceError,
  addToCart,
  advanceOrderStatus,
  cancelOrder,
  clearCart,
  getCart,
  getMenu,
  getUserPreferencesSummary,
  listUserOrders,
  placeOrder,
  previewOrder,
  removeCartItem,
  searchRestaurants,
  subscribeToOrder,
  trackOrder,
  updateCartItemQuantity,
} from '../services/commerce.js';

function handleErr(res: Response, err: unknown): void {
  if (err instanceof CommerceError) {
    res.status(err.status).json({ error: err.code, message: err.message, ...(err.details ?? {}) });
    return;
  }
  const msg = err instanceof Error ? err.message : 'Internal server error';
  res.status(500).json({ error: 'INTERNAL_ERROR', message: msg });
}

export function createCommerceRouter(db: TwiggyDb): Router {
  const router = Router();
  const auth = requireAuth(db);

  router.get('/restaurants', auth, async (req: AuthedRequest, res) => {
    try {
      const q = req.query;
      const result = await searchRestaurants(db, req.user!, {
        query: typeof q.query === 'string' ? q.query : undefined,
        city: typeof q.city === 'string' ? q.city : undefined,
        cuisine: typeof q.cuisine === 'string' ? q.cuisine : undefined,
        vegOnly: q.veg_only === 'true' || q.vegOnly === 'true',
        jainOnly: q.jain_only === 'true' || q.jainOnly === 'true',
        maxPrice: q.max_price ? Number(q.max_price) : undefined,
        minRating: q.min_rating ? Number(q.min_rating) : undefined,
        maxEtaMinutes: q.max_eta_minutes ? Number(q.max_eta_minutes) : undefined,
        minSpice: q.min_spice ? Number(q.min_spice) : undefined,
        maxSpice: q.max_spice ? Number(q.max_spice) : undefined,
        includeClosed: q.include_closed === 'true',
        sortBy:
          q.sort_by === 'eta' || q.sort_by === 'price' || q.sort_by === 'distance' ? q.sort_by : 'rating',
        limit: q.limit ? Number(q.limit) : 30,
      });
      res.json(result);
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.get('/restaurants/:id', auth, async (req: AuthedRequest, res) => {
    try {
      const menu = await getMenu(db, req.user!, String(req.params.id));
      res.json({ restaurant: menu.restaurant });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.get('/restaurants/:id/menu', auth, async (req: AuthedRequest, res) => {
    try {
      const q = req.query;
      const menu = await getMenu(db, req.user!, String(req.params.id), {
        query: typeof q.query === 'string' ? q.query : undefined,
        safeOnly: q.safe_only === 'true',
        maxPrice: q.max_price ? Number(q.max_price) : undefined,
        minSpice: q.min_spice ? Number(q.min_spice) : undefined,
        maxSpice: q.max_spice ? Number(q.max_spice) : undefined,
      });
      res.json(menu);
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.get('/cart', auth, async (req: AuthedRequest, res) => {
    try {
      res.json({ cart: await getCart(db, req.user!) });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.post('/cart/items', auth, async (req: AuthedRequest, res) => {
    try {
      const dishId = String(req.body?.dish_id ?? req.body?.dishId ?? '');
      const quantity = req.body?.quantity ?? 1;
      const mode = req.body?.mode === 'set' ? 'set' : 'add';
      const notes = typeof req.body?.notes === 'string' ? req.body.notes : undefined;
      const allowMixedRestaurants = Boolean(req.body?.allow_mixed_restaurants ?? req.body?.allowMixedRestaurants);
      const cart = await addToCart(db, req.user!, dishId, Number(quantity), { mode, notes, allowMixedRestaurants });
      res.status(201).json({ cart });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.patch('/cart/items/:dishId', auth, async (req: AuthedRequest, res) => {
    try {
      const quantity = Number(req.body?.quantity ?? 1);
      const notes = typeof req.body?.notes === 'string' ? req.body.notes : undefined;
      const cart = await updateCartItemQuantity(db, req.user!, String(req.params.dishId), quantity, notes);
      res.json({ cart });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.delete('/cart/items/:dishId', auth, async (req: AuthedRequest, res) => {
    try {
      const cart = await removeCartItem(db, req.user!, String(req.params.dishId));
      res.json({ cart });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.delete('/cart', auth, async (req: AuthedRequest, res) => {
    try {
      const cart = await clearCart(db, req.user!);
      res.json({ cart });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.post('/orders/preview', auth, async (req: AuthedRequest, res) => {
    try {
      const preview = await previewOrder(db, req.user!, {
        deliveryAddress: typeof req.body?.delivery_address === 'string' ? req.body.delivery_address : undefined,
        userExplicitlyChangedAddress: Boolean(req.body?.user_explicit_address),
      });
      res.json({ preview, confirmation_id: preview.confirmationId });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.post('/orders', auth, async (req: AuthedRequest, res) => {
    try {
      const rawMethod = String(req.body?.payment_method ?? req.body?.paymentMethod ?? 'COD').toUpperCase();
      if (!['COD', 'UPI', 'CARD', 'PLUXEE'].includes(rawMethod)) {
        res.status(400).json({
          error: 'INVALID_PAYMENT_METHOD',
          message: `Unsupported payment method '${rawMethod}'. Choose one of: UPI, COD, CARD, PLUXEE.`,
        });
        return;
      }
      const paymentMethod = rawMethod as 'COD' | 'UPI' | 'CARD' | 'PLUXEE';
      const paymentProofName =
        typeof req.body?.payment_proof_name === 'string'
          ? req.body.payment_proof_name.slice(0, 80)
          : undefined;
      const order = await placeOrder(db, req.user!, {
        confirmationId: String(req.body?.confirmation_id ?? req.body?.confirmationId ?? ''),
        highValueConfirmed: Boolean(req.body?.high_value_confirmed ?? req.body?.highValueConfirmed),
        deliveryAddress: typeof req.body?.delivery_address === 'string' ? req.body.delivery_address : undefined,
        paymentMethod,
        paymentProofName,
      });
      res.status(201).json({ order });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.get('/orders', auth, async (req: AuthedRequest, res) => {
    try {
      res.json({ orders: await listUserOrders(db, req.user!) });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.get('/orders/:id', auth, async (req: AuthedRequest, res) => {
    try {
      res.json({ order: await trackOrder(db, req.user!, String(req.params.id)) });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.post('/orders/:id/cancel', auth, async (req: AuthedRequest, res) => {
    try {
      const reason = typeof req.body?.reason === 'string' ? req.body.reason : undefined;
      res.json({ order: await cancelOrder(db, req.user!, String(req.params.id), reason) });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.post('/orders/:id/advance', auth, async (req: AuthedRequest, res) => {
    try {
      const updated = await advanceOrderStatus(db, String(req.params.id), req.user!.id);
      if (!updated) {
        res.status(404).json({ error: 'ORDER_NOT_FOUND', message: 'Order not found.' });
        return;
      }
      res.json({ order: updated });
    } catch (err) {
      handleErr(res, err);
    }
  });

  // Live SSE order tracking stream (pushed into Genie chat UI)
  router.get('/orders/:id/events', auth, async (req: AuthedRequest, res) => {
    try {
      const order = await trackOrder(db, req.user!, String(req.params.id));
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const send = (payload: unknown) => {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      };
      send(order);

      const unsubscribe = subscribeToOrder(order.id, (nextOrder) => {
        send(nextOrder);
      });

      const keepAlive = setInterval(() => {
        res.write(': ping\n\n');
      }, 15000);

      req.on('close', () => {
        clearInterval(keepAlive);
        unsubscribe();
      });
    } catch (err) {
      handleErr(res, err);
    }
  });

  router.get('/preferences', auth, async (req: AuthedRequest, res) => {
    try {
      res.json(await getUserPreferencesSummary(db, req.user!));
    } catch (err) {
      handleErr(res, err);
    }
  });

  return router;
}
