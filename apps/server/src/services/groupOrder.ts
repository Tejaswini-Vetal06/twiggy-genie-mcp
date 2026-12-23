import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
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

export function createGroupOrder(db: DatabaseSync, host: UserProfile, title?: string): GroupOrderView {
  const code = `GRP${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  const now = new Date().toISOString();
  const safeTitle = sanitizeUntrustedText(title?.trim() || `${host.name}'s Group Feast`).cleanText.slice(0, 80);

  db.prepare(`
    INSERT INTO group_orders (code, host_user_id, title, city, status, created_at, updated_at)
    VALUES (?, ?, ?, ?, 'OPEN', ?, ?)
  `).run(code, host.id, safeTitle, host.city, now, now);

  return getGroupOrder(db, code);
}

export function getGroupOrder(db: DatabaseSync, code: string): GroupOrderView {
  const group = db
    .prepare(`SELECT * FROM group_orders WHERE UPPER(code) = UPPER(?)`)
    .get(code.trim()) as
    | {
        code: string;
        host_user_id: string;
        title: string;
        city: string;
        status: 'OPEN' | 'CHECKED_OUT' | 'CANCELLED';
        order_id: string | null;
        created_at: string;
        updated_at: string;
      }
    | undefined;

  if (!group) {
    throw new CommerceError('GROUP_NOT_FOUND', `Group order '${code}' not found.`, 404);
  }

  const rows = db
    .prepare(`
      SELECT g.id, g.participant_name, g.dish_id, g.quantity, g.notes,
             d.name AS dish_name, d.restaurant_id, d.veg_type, d.price,
             r.name AS restaurant_name, r.lat, r.lng
      FROM group_order_items g
      JOIN dishes d ON d.id = g.dish_id
      JOIN restaurants r ON r.id = d.restaurant_id
      WHERE g.group_code = ?
      ORDER BY g.created_at ASC
    `)
    .all(group.code) as Array<{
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
  }>;

  const participantTotals: Record<string, number> = {};
  let subtotal = 0;
  let itemCount = 0;
  let maxDist = 0;
  const host = db.prepare(`SELECT lat, lng FROM users WHERE id = ?`).get(group.host_user_id) as
    | { lat: number; lng: number }
    | undefined;

  const items = rows.map((row) => {
    const lineTotal = row.price * row.quantity;
    subtotal += lineTotal;
    itemCount += row.quantity;
    participantTotals[row.participant_name] = (participantTotals[row.participant_name] ?? 0) + lineTotal;
    if (host) {
      maxDist = Math.max(maxDist, haversineDistanceKm(host.lat, host.lng, row.lat, row.lng));
    }
    return {
      id: row.id,
      participantName: row.participant_name,
      dishId: row.dish_id,
      dishName: row.dish_name,
      restaurantId: row.restaurant_id,
      restaurantName: row.restaurant_name,
      vegType: row.veg_type,
      unitPrice: row.price,
      quantity: row.quantity,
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

export function addItemToGroupOrder(
  db: DatabaseSync,
  code: string,
  input: { participantName: string; dishId: string; quantity?: number; notes?: string; user?: UserProfile },
): GroupOrderView {
  const group = getGroupOrder(db, code);
  if (group.status !== 'OPEN') {
    throw new CommerceError('GROUP_CLOSED', `Group order ${group.code} is already ${group.status}.`, 409);
  }

  const dish = db
    .prepare(`SELECT d.*, r.is_open, r.name AS r_name FROM dishes d JOIN restaurants r ON r.id = d.restaurant_id WHERE UPPER(d.id) = UPPER(?)`)
    .get(input.dishId.trim()) as
    | {
        id: string;
        name: string;
        veg_type: VegType;
        jain_friendly: number;
        allergens_json: string;
        is_open: number;
        r_name: string;
      }
    | undefined;

  if (!dish) throw new CommerceError('DISH_NOT_FOUND', `Dish '${input.dishId}' not found.`, 404);
  if (dish.is_open !== 1) {
    throw new CommerceError('RESTAURANT_CLOSED', `${dish.r_name} is currently closed.`, 409);
  }

  if (input.user) {
    const safety = evaluateDishSafety(
      {
        name: dish.name,
        vegType: dish.veg_type,
        jainFriendly: dish.jain_friendly === 1,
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

  db.prepare(`
    INSERT INTO group_order_items (id, group_code, participant_name, participant_user_id, dish_id, quantity, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(generateOpaqueId('gi', 6), group.code, safeParticipant, input.user?.id ?? null, dish.id, qty, safeNotes, now);

  db.prepare(`UPDATE group_orders SET updated_at = ? WHERE code = ?`).run(now, group.code);
  const updated = getGroupOrder(db, group.code);
  emitGroupUpdate(updated);
  return updated;
}

export function removeGroupOrderItem(db: DatabaseSync, code: string, itemId: string): GroupOrderView {
  const group = getGroupOrder(db, code);
  if (group.status !== 'OPEN') {
    throw new CommerceError('GROUP_CLOSED', `Group order ${group.code} is already ${group.status}.`, 409);
  }
  db.prepare(`DELETE FROM group_order_items WHERE group_code = ? AND id = ?`).run(group.code, itemId);
  const now = new Date().toISOString();
  db.prepare(`UPDATE group_orders SET updated_at = ? WHERE code = ?`).run(now, group.code);
  const updated = getGroupOrder(db, group.code);
  emitGroupUpdate(updated);
  return updated;
}

export function syncGroupOrderToHostCart(db: DatabaseSync, host: UserProfile, code: string): CartSummary {
  const group = getGroupOrder(db, code);
  if (group.hostUserId !== host.id) {
    throw new CommerceError('FORBIDDEN', 'Only the group host can load this group order into checkout.', 403);
  }
  if (group.items.length === 0) {
    throw new CommerceError('EMPTY_GROUP', 'No items in this group order yet.', 400);
  }
  clearCart(db, host);
  let lastCart: CartSummary | null = null;
  for (const item of group.items) {
    lastCart = addToCart(db, host, item.dishId, item.quantity, {
      mode: 'add',
      notes: `For ${item.participantName}${item.notes ? `: ${item.notes}` : ''}`,
      allowMixedRestaurants: true,
    });
  }
  return lastCart!;
}
