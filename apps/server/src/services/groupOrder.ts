import crypto from 'node:crypto';
import {
  HIGH_VALUE_THRESHOLD_INR,
  computeOrderTotals,
  evaluateDishSafety,
  generateOpaqueId,
  haversineDistanceKm,
  sanitizeUntrustedText,
  type CartSummary,
  type UserProfile,
  type VegType,
} from '@twiggy/shared';
import type { TwiggyDb } from '../db/index.js';
import { CommerceError, addToCart, clearCart } from './commerce.js';

export interface GroupOrderView {
  code: string;
  title: string;
  city: string;
  status: 'OPEN' | 'CHECKED_OUT' | 'CANCELLED';
  hostUserId: string;
  orderId: string | null;
  items: Array<{
    id: string;
    participantName: string;
    dishId: string;
    dishName: string;
    restaurantId: string;
    restaurantName: string;
    vegType: VegType;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
    notes?: string;
  }>;
  participantTotals: Record<string, number>;
  subtotal: number;
  deliveryFee: number;
  gst: number;
  total: number;
  requiresHighValueReconfirmation: boolean;
  createdAt: string;
  updatedAt: string;
}

type GroupListener = (view: GroupOrderView) => void;
const groupListeners = new Map<string, Set<GroupListener>>();

export function subscribeToGroupOrder(code: string, listener: GroupListener): () => void {
  const key = code.toUpperCase();
  let set = groupListeners.get(key);
  if (!set) {
    set = new Set();
    groupListeners.set(key, set);
  }
  set.add(listener);
  return () => {
    set?.delete(listener);
    if (set && set.size === 0) groupListeners.delete(key);
  };
}

function emitGroupUpdate(view: GroupOrderView): void {
  const set = groupListeners.get(view.code.toUpperCase());
  if (!set) return;
  for (const listener of set) {
    try {
      listener(view);
    } catch {
      // Ignore closed SSE
    }
  }
}

export async function createGroupOrder(db: TwiggyDb, host: UserProfile, title?: string): Promise<GroupOrderView> {
  const code = `GRP${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const safeTitle = sanitizeUntrustedText(title?.trim() || `${host.name}'s Group Feast`).cleanText.slice(0, 80);

  await db.execute(
    `INSERT INTO group_orders (code, host_user_id, title, city, status, created_at, updated_at)
     VALUES ($1, $2, $3, $4, 'OPEN', $5, $6)`,
    [code, host.id, safeTitle, host.city, now, now],
  );

  return getGroupOrder(db, code);
}

export async function getGroupOrder(db: TwiggyDb, code: string): Promise<GroupOrderView> {
  const group = await db.queryOne<{
    code: string;
    host_user_id: string;
    title: string;
    city: string;
    status: 'OPEN' | 'CHECKED_OUT' | 'CANCELLED';
    order_id: string | null;
    created_at: string;
    updated_at: string;
  }>(`SELECT * FROM group_orders WHERE UPPER(code) = UPPER($1)`, [code.trim()]);

  if (!group) {
    throw new CommerceError('GROUP_NOT_FOUND', `Group order '${code}' not found.`, 404);
  }

  const rows = await db.query<{
    id: string;
    participant_name: string;
    dish_id: string;
    quantity: number;
    notes: string | null;
    dish_name: string;
    restaurant_id: string;
    veg_type: VegType;
    price: number;
    restaurant_name: string;
    lat: number;
    lng: number;
  }>(
    `SELECT g.id, g.participant_name, g.dish_id, g.quantity, g.notes,
            d.name AS dish_name, d.restaurant_id, d.veg_type, d.price,
            r.name AS restaurant_name, r.lat, r.lng
     FROM group_order_items g
     JOIN dishes d ON d.id = g.dish_id
     JOIN restaurants r ON r.id = d.restaurant_id
     WHERE g.group_code = $1
     ORDER BY g.created_at ASC`,
    [group.code],
  );

  const participantTotals: Record<string, number> = {};
  let subtotal = 0;
  let itemCount = 0;
  let maxDist = 0;
  const host = await db.queryOne<{ lat: number; lng: number }>(`SELECT lat, lng FROM users WHERE id = $1`, [
    group.host_user_id,
  ]);

  const items = rows.map((row) => {
    const lineTotal = Number(row.price) * Number(row.quantity);
    subtotal += lineTotal;
    itemCount += Number(row.quantity);
    participantTotals[row.participant_name] = (participantTotals[row.participant_name] ?? 0) + lineTotal;
    if (host) {
      maxDist = Math.max(maxDist, haversineDistanceKm(Number(host.lat), Number(host.lng), Number(row.lat), Number(row.lng)));
    }
    return {
      id: row.id,
      participantName: row.participant_name,
      dishId: row.dish_id,
      dishName: row.dish_name,
      restaurantId: row.restaurant_id,
      restaurantName: row.restaurant_name,
      vegType: row.veg_type,
      unitPrice: Number(row.price),
      quantity: Number(row.quantity),
      lineTotal,
      notes: row.notes ?? undefined,
    };
  });

  const totals = computeOrderTotals(subtotal, maxDist, itemCount);

  return {
    code: group.code,
    title: group.title,
    city: group.city,
    status: group.status,
    hostUserId: group.host_user_id,
    orderId: group.order_id,
    items,
    participantTotals,
    subtotal,
    deliveryFee: totals.deliveryFee,
    gst: totals.gst,
    total: totals.total,
    requiresHighValueReconfirmation: totals.total > HIGH_VALUE_THRESHOLD_INR,
    createdAt: group.created_at,
    updatedAt: group.updated_at,
  };
}

export async function addItemToGroupOrder(
  db: TwiggyDb,
  code: string,
  input: { participantName: string; dishId: string; quantity?: number; notes?: string; user?: UserProfile },
): Promise<GroupOrderView> {
  const group = await getGroupOrder(db, code);
  if (group.status !== 'OPEN') {
    throw new CommerceError('GROUP_CLOSED', `Group order ${group.code} is already ${group.status}.`, 409);
  }

  const dish = await db.queryOne<{
    id: string;
    name: string;
    veg_type: VegType;
    jain_friendly: boolean;
    allergens_json: string;
    is_open: boolean;
    r_name: string;
  }>(
    `SELECT d.*, r.is_open, r.name AS r_name FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id WHERE UPPER(d.id) = UPPER($1)`,
    [input.dishId.trim()],
  );

  if (!dish) throw new CommerceError('DISH_NOT_FOUND', `Dish '${input.dishId}' not found.`, 404);
  if (!dish.is_open) {
    throw new CommerceError('RESTAURANT_CLOSED', `${dish.r_name} is currently closed.`, 409);
  }

  if (input.user) {
    const safety = evaluateDishSafety(
      {
        name: dish.name,
        vegType: dish.veg_type,
        jainFriendly: Boolean(dish.jain_friendly),
        allergens: JSON.parse(dish.allergens_json || '[]') as string[],
      },
      input.user,
    );
    if (!safety.safe) {
      throw new CommerceError(safety.primaryCode ?? 'DIET_VIOLATION', safety.reasons.join(' '), 422);
    }
  }

  const qty = Math.max(1, Math.min(50, Math.round(Number(input.quantity ?? 1) || 1)));
  const safeParticipant = sanitizeUntrustedText(input.participantName.trim() || 'Guest').cleanText.slice(0, 40);
  const safeNotes = input.notes ? sanitizeUntrustedText(input.notes).cleanText.slice(0, 120) : null;
  const now = new Date().toISOString();

  await db.execute(
    `INSERT INTO group_order_items (id, group_code, participant_name, participant_user_id, dish_id, quantity, notes, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [generateOpaqueId('gi', 6), group.code, safeParticipant, input.user?.id ?? null, dish.id, qty, safeNotes, now],
  );

  await db.execute(`UPDATE group_orders SET updated_at = $1 WHERE code = $2`, [now, group.code]);
  const updated = await getGroupOrder(db, group.code);
  emitGroupUpdate(updated);
  return updated;
}

export async function removeGroupOrderItem(db: TwiggyDb, code: string, itemId: string): Promise<GroupOrderView> {
  const group = await getGroupOrder(db, code);
  if (group.status !== 'OPEN') {
    throw new CommerceError('GROUP_CLOSED', `Group order ${group.code} is already ${group.status}.`, 409);
  }
  await db.execute(`DELETE FROM group_order_items WHERE group_code = $1 AND id = $2`, [group.code, itemId]);
  const now = new Date().toISOString();
  await db.execute(`UPDATE group_orders SET updated_at = $1 WHERE code = $2`, [now, group.code]);
  const updated = await getGroupOrder(db, group.code);
  emitGroupUpdate(updated);
  return updated;
}

export async function syncGroupOrderToHostCart(db: TwiggyDb, host: UserProfile, code: string): Promise<CartSummary> {
  const group = await getGroupOrder(db, code);
  if (group.hostUserId !== host.id) {
    throw new CommerceError('FORBIDDEN', 'Only the group host can load this group order into checkout.', 403);
  }
  if (group.items.length === 0) {
    throw new CommerceError('EMPTY_GROUP', 'No items in this group order yet.', 400);
  }
  await clearCart(db, host);
  let lastCart: CartSummary | null = null;
  for (const item of group.items) {
    lastCart = await addToCart(db, host, item.dishId, item.quantity, {
      mode: 'add',
      notes: `For ${item.participantName}${item.notes ? `: ${item.notes}` : ''}`,
      allowMixedRestaurants: true,
    });
  }
  return lastCart!;
}
