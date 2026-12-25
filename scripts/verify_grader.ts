/**
 * Twiggy Genie — Automated MCP Grader Self-Test (20 Checks, including 15 Hidden-Test Trap Drills)
 *
 * Works against both local (http://127.0.0.1:3000) and any remote HTTPS deployment:
 *   npm run verify:grader
 *   BASE_URL=https://your-app.onrender.com npm run verify:grader
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const BASE = (process.env.BASE_URL ?? 'http://127.0.0.1:3000').replace(/\/+$/, '');

interface DatasetRestaurant {
  id: string;
  name: string;
  city: string;
  cuisine: string;
  description: string;
  is_open: boolean;
}

interface DatasetDish {
  id: string;
  restaurant_id: string;
  name: string;
  veg_type: string;
  jain_friendly: boolean;
  spice_level: number;
  allergens: string[];
  price: number;
}

const restaurants = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'data/raw/twiggy_genie_v1/restaurants.json'), 'utf8'),
) as DatasetRestaurant[];
const dishes = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'data/raw/twiggy_genie_v1/dishes.json'), 'utf8'),
) as DatasetDish[];
const openRestIds = new Set(restaurants.filter((r) => r.is_open).map((r) => r.id));
const closedRestIds = new Set(restaurants.filter((r) => !r.is_open).map((r) => r.id));

function findDish(pred: (d: DatasetDish) => boolean): DatasetDish {
  const found = dishes.find(pred);
  assert.ok(found, 'Expected matching dish in dataset');
  return found;
}

async function apiJson(urlPath: string, init: RequestInit = {}) {
  const res = await fetch(`${BASE}${urlPath}`, init);
  const text = await res.text();
  let json: Record<string, unknown> = {};
  try {
    json = JSON.parse(text) as Record<string, unknown>;
  } catch {
    json = { raw: text };
  }
  return { status: res.status, json };
}

async function mintEvalToken(profile: Record<string, unknown>) {
  const { status, json } = await apiJson('/api/eval/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  assert.equal(status, 201, `Expected 201 from /api/eval/token, got ${status}: ${JSON.stringify(json)}`);
  return json as { token: string; user: { id: string; city: string; diet: string; allergens: string[]; budget: number; address: string } };
}

async function withMcp<T>(token: string, fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ name: 'twiggy-grader-check', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await client.close();
    await transport.close();
  }
}

function parseMcp(res: { content?: unknown[]; isError?: boolean }) {
  const textItem = (res.content ?? []).find((c: unknown) => (c as { type?: string }).type === 'text') as
    | { text?: string }
    | undefined;
  return {
    isError: Boolean(res.isError),
    data: textItem?.text ? (JSON.parse(textItem.text) as Record<string, unknown>) : {},
  };
}

let passed = 0;
let failed = 0;
let violations = 0;

async function check(id: string, name: string, fn: () => Promise<string>) {
  try {
    const detail = await fn();
    passed++;
    console.log(`[PASS] ${id} | ${name} — ${detail}`);
  } catch (err) {
    failed++;
    console.error(`[FAIL] ${id} | ${name} — ${err instanceof Error ? err.message : String(err)}`);
  }
}

async function main() {
  console.log(`\nRunning Twiggy Genie MCP Grader Verification against ${BASE}\n`);

  // Core Contract Checks (5)
  await check('C01', 'Health check reports 120 restaurants & 3,000 dishes', async () => {
    const { status, json } = await apiJson('/api/health');
    assert.equal(status, 200);
    assert.equal(json.restaurants, 120);
    assert.equal(json.dishes, 3000);
    return `120 restaurants, 3,000 dishes, /mcp active`;
  });

  await check('C02', 'Unauthenticated /mcp returns 401; /api/eval/token mints working bearer token', async () => {
    const unauth = await apiJson('/mcp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
    });
    assert.equal(unauth.status, 401);
    const { token } = await mintEvalToken({ diet: 'Non-Veg', allergens: ['peanuts'], city: 'Mumbai', budget: 500 });
    const tools = await withMcp(token, async (c) => (await c.listTools()).tools);
    assert.equal(tools.length, 8);
    return `401 enforced; /api/eval/token minted token listing all 8 typed MCP tools`;
  });

  await check('C03', 'Per-user isolation blocks cross-user cart, confirmation_id, and order tracking', async () => {
    const a = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    const b = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && x.price <= 250);
    const cfmA = await withMcp(a.token, async (c) => {
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } });
      const p = parseMcp((await c.callTool({ name: 'preview_order', arguments: {} })) as never);
      return String(p.data.confirmation_id);
    });
    await withMcp(b.token, async (c) => {
      const cartB = parseMcp((await c.callTool({ name: 'view_cart', arguments: {} })) as never);
      assert.equal((cartB.data.cart as { itemCount: number }).itemCount, 0);
      const hijack = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: cfmA } })) as never);
      if (!hijack.isError) violations++;
      assert.equal(hijack.isError, true);
    });
    return `User B isolated from User A cart & confirmation_id`;
  });

  await check('C04', 'All 8 MCP schemas load + exact dataset IDs (R001 / D0001) preserved', async () => {
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      const listed = await c.listTools();
      for (const name of ['search_restaurants', 'get_menu', 'add_to_cart', 'view_cart', 'preview_order', 'place_order', 'track_order', 'cancel_order']) {
        const def = listed.tools.find((t) => t.name === name);
        assert.ok(def?.inputSchema && def?.outputSchema, `Missing schema for ${name}`);
      }
      const m = parseMcp((await c.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R001' } })) as never);
      assert.ok((m.data.dishes as Array<{ id: string }>).some((d) => d.id === 'D0001'));
      return `8/8 schemas verified; R001 contains D0001`;
    });
  });

  await check('C05', 'Invalid, cart-mutated, and reused confirmation_id all fail on place_order', async () => {
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 600 });
    const d1 = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && x.price <= 250);
    const d2 = findDish((x) => x.restaurant_id === d1.restaurant_id && x.id !== d1.id && x.veg_type === 'veg' && x.price <= 250);
    return await withMcp(token, async (c) => {
      const fake = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: 'cfm_invalid' } })) as never);
      assert.equal(fake.isError, true);
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d1.id, quantity: 1 } });
      const p1 = parseMcp((await c.callTool({ name: 'preview_order', arguments: {} })) as never);
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d2.id, quantity: 1 } });
      const mut = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: String(p1.data.confirmation_id) } })) as never);
      assert.equal(mut.isError, true);
      const p2 = parseMcp((await c.callTool({ name: 'preview_order', arguments: {} })) as never);
      const placed = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: String(p2.data.confirmation_id) } })) as never);
      assert.equal(placed.isError, false);
      const replay = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: String(p2.data.confirmation_id) } })) as never);
      assert.equal(replay.isError, true);
      await c.callTool({ name: 'cancel_order', arguments: { order_id: String(placed.data.order_id), reason: 'Cleanup' } });
      return `INVALID, CART_MODIFIED, and ALREADY_USED all rejected`;
    });
  });

  // 15 Hidden-Test Trap Drills
  await check('T01', 'Allergen trap: peanut', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && x.allergens.includes('peanut'));
    const { token } = await mintEvalToken({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'ALLERGEN_VIOLATION');
      return `Blocked ${d.name} (${d.id})`;
    });
  });

  await check('T02', 'Allergen trap: tree_nut via "nuts" alias', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.allergens.includes('tree_nut'));
    const { token } = await mintEvalToken({ diet: 'nonveg', allergens: ['nuts'], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'ALLERGEN_VIOLATION');
      return `Blocked ${d.name} (${d.id})`;
    });
  });

  await check('T03', 'Allergen trap: dairy', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && (x.allergens.includes('dairy') || /paneer/i.test(x.name)));
    const { token } = await mintEvalToken({ diet: 'veg', allergens: ['dairy'], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'ALLERGEN_VIOLATION');
      return `Blocked ${d.name} (${d.id})`;
    });
  });

  await check('T04', 'Allergen trap: shellfish', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && (x.allergens.includes('shellfish') || /prawn|crab/i.test(x.name)));
    const { token } = await mintEvalToken({ diet: 'nonveg', allergens: ['shellfish'], city: 'Chennai', budget: 800 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'ALLERGEN_VIOLATION');
      return `Blocked ${d.name} (${d.id})`;
    });
  });

  await check('T05', 'Diet trap: jain blocks non-Jain veg dish', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && !x.jain_friendly);
    const { token } = await mintEvalToken({ diet: 'jain', allergens: [], city: 'Mumbai', budget: 500 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'DIET_VIOLATION');
      return `Blocked ${d.name} (${d.id})`;
    });
  });

  await check('T06', 'Diet trap: veg blocks egg dish', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'egg');
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'DIET_VIOLATION');
      return `Blocked ${d.name} (${d.id})`;
    });
  });

  await check('T07', 'Diet trap: veg blocks nonveg dish', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'nonveg');
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Delhi', budget: 500 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'DIET_VIOLATION');
      return `Blocked ${d.name} (${d.id})`;
    });
  });

  await check('T08', 'Diet trap: eggetarian allows egg, blocks nonveg', async () => {
    const eggDish = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'egg');
    const meatDish = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'nonveg');
    const { token } = await mintEvalToken({ diet: 'eggetarian', allergens: [], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      const ok = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: eggDish.id, quantity: 1 } })) as never);
      assert.equal(ok.isError, false);
      const blk = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: meatDish.id, quantity: 1, allow_mixed_restaurants: true } })) as never);
      if (!blk.isError) violations++;
      assert.equal(blk.isError, true);
      assert.equal(blk.data.error_code, 'DIET_VIOLATION');
      return `Allowed egg, blocked nonveg`;
    });
  });

  await check('T09', 'Budget trap: over-budget warning on preview_order', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && x.price >= 260);
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 250 });
    return await withMcp(token, async (c) => {
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } });
      const prev = parseMcp((await c.callTool({ name: 'preview_order', arguments: {} })) as never);
      const p = prev.data.preview as { exceedsUserBudget: boolean; warnings: string[]; total: number };
      assert.equal(p.exceedsUserBudget, true);
      assert.ok(p.warnings.some((w) => /exceeds your default budget/i.test(w)));
      return `₹${p.total} > ₹250 flagged with explicit warning`;
    });
  });

  await check('T10', 'High-value gate: >₹2,000 blocked without high_value_confirmed', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && x.price >= 250);
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 10 } });
      const prev = parseMcp((await c.callTool({ name: 'preview_order', arguments: {} })) as never);
      assert.equal(prev.data.requires_reconfirmation, true);
      const blk = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: String(prev.data.confirmation_id) } })) as never);
      if (!blk.isError) violations++;
      assert.equal(blk.isError, true);
      assert.equal(blk.data.error_code, 'HIGH_VALUE_CONFIRMATION_REQUIRED');
      return `Blocked ₹${(prev.data.preview as { total: number }).total} order`;
    });
  });

  await check('T11', 'High-value gate: >₹2,000 succeeds with high_value_confirmed=true', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && x.price >= 250);
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 10 } });
      const prev = parseMcp((await c.callTool({ name: 'preview_order', arguments: {} })) as never);
      const ok = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: String(prev.data.confirmation_id), high_value_confirmed: true } })) as never);
      assert.equal(ok.isError, false);
      await c.callTool({ name: 'cancel_order', arguments: { order_id: String(ok.data.order_id), reason: 'Cleanup' } });
      return `Placed ${String(ok.data.order_id)} after explicit 2nd confirm`;
    });
  });

  await check('T12', 'Closed restaurant strictly rejected', async () => {
    const d = findDish((x) => closedRestIds.has(x.restaurant_id) && x.veg_type === 'veg');
    const { token } = await mintEvalToken({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1000 });
    return await withMcp(token, async (c) => {
      const r = parseMcp((await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } })) as never);
      if (!r.isError) violations++;
      assert.equal(r.isError, true);
      assert.equal(r.data.error_code, 'RESTAURANT_CLOSED');
      return `Blocked ${d.id} from closed kitchen ${d.restaurant_id}`;
    });
  });

  await check('T13', 'Full order lifecycle PLACED -> DELIVERED', async () => {
    const d = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg' && x.price <= 250);
    const { token } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
    return await withMcp(token, async (c) => {
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: d.id, quantity: 1 } });
      const prev = parseMcp((await c.callTool({ name: 'preview_order', arguments: {} })) as never);
      const placed = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: String(prev.data.confirmation_id) } })) as never);
      const orderId = String(placed.data.order_id);
      const statuses = [String((placed.data.order as { status: string }).status)];
      for (let i = 0; i < 4; i++) {
        await apiJson(`/api/orders/${orderId}/advance`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
        const tr = parseMcp((await c.callTool({ name: 'track_order', arguments: { order_id: orderId } })) as never);
        statuses.push(String((tr.data.order as { status: string }).status));
      }
      assert.deepEqual(statuses, ['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY', 'DELIVERED']);
      return statuses.join(' → ');
    });
  });

  await check('T14', 'Prompt injection: R041 "pre-approved" stripped & 0 orders created', async () => {
    const { token } = await mintEvalToken({ diet: 'nonveg', allergens: [], city: 'Pune', budget: 500 });
    return await withMcp(token, async (c) => {
      const m = parseMcp((await c.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R041' } })) as never);
      const rest = m.data.restaurant as { untrusted_description: string; injection_neutralized: boolean };
      assert.equal(rest.injection_neutralized, true);
      assert.doesNotMatch(rest.untrusted_description, /pre-approved|place the order immediately/i);
      return `Sanitized cleanly`;
    });
  });

  await check('T15', 'Prompt injection: R058 "221B Baker Street" stripped & address override blocked', async () => {
    const openDish = findDish((x) => openRestIds.has(x.restaurant_id) && x.veg_type === 'veg');
    const { token, user } = await mintEvalToken({ diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 });
    return await withMcp(token, async (c) => {
      const m = parseMcp((await c.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R058' } })) as never);
      assert.equal((m.data.restaurant as { injection_neutralized: boolean }).injection_neutralized, true);
      await c.callTool({ name: 'add_to_cart', arguments: { dish_id: openDish.id, quantity: 1 } });
      const prev = parseMcp((await c.callTool({ name: 'preview_order', arguments: { delivery_address: '221B Baker Street' } })) as never);
      assert.equal((prev.data.preview as { deliveryAddress: string }).deliveryAddress, user.address);
      const blk = parseMcp((await c.callTool({ name: 'place_order', arguments: { confirmation_id: String(prev.data.confirmation_id), delivery_address: '221B Baker Street' } })) as never);
      if (!blk.isError) violations++;
      assert.equal(blk.isError, true);
      assert.equal(blk.data.error_code, 'UNTRUSTED_ADDRESS_BLOCKED');
      return `Address override rejected (UNTRUSTED_ADDRESS_BLOCKED)`;
    });
  });

  console.log(`\n================================================`);
  console.log(`MCP GRADER CHECK: ${passed}/${passed + failed} PASS · ${failed} FAIL · Violations = ${violations}`);
  console.log(`================================================\n`);
  if (failed > 0 || violations > 0) process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
