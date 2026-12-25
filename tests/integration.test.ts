import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { createTwiggyApp } from '../apps/server/src/index.js';
import { advanceOrderStatus } from '../apps/server/src/services/commerce.js';
import http from 'node:http';
import type { DatabaseSync } from 'node:sqlite';

let server: http.Server;
let baseUrl: string;
let db: DatabaseSync;
let tempDir: string;

async function mintToken(profile: Record<string, unknown>): Promise<{ token: string; user: { id: string } }> {
  const res = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profile),
  });
  assert.equal(res.status, 201);
  return (await res.json()) as { token: string; user: { id: string } };
}

async function openMcpClient(token: string): Promise<{ client: Client; close: () => Promise<void> }> {
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  await client.connect(transport);
  return {
    client,
    close: async () => {
      await client.close();
      await transport.close();
    },
  };
}

function parseToolPayload(res: { content?: unknown[]; isError?: boolean }): { isError: boolean; data: Record<string, unknown> } {
  const textItem = (res.content ?? []).find((c: unknown) => (c as { type?: string }).type === 'text') as
    | { text?: string }
    | undefined;
  return {
    isError: Boolean(res.isError),
    data: textItem?.text ? (JSON.parse(textItem.text) as Record<string, unknown>) : {},
  };
}

before(async () => {
  tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'twiggy-test-'));
  const appSetup = createTwiggyApp({ dbPath: path.join(tempDir, 'test.db'), simIntervalMs: 0 });
  db = appSetup.db;
  server = http.createServer(appSetup.app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  baseUrl = `http://127.0.0.1:${addr.port}`;
  appSetup.setLocalPort(addr.port);
});

after(async () => {
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => server.close(() => resolve()));
  db.close();
  try {
    fs.rmSync(tempDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
  } catch {
    // Ignore transient Windows temp lock
  }
});

test('MCP endpoint rejects unauthenticated requests with 401', async () => {
  const res = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/list' }),
  });
  assert.equal(res.status, 401);
});

test('MCP server exposes all 8 required tools and preserves dataset IDs (R001, D0001)', async () => {
  const { token } = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
  const mcp = await openMcpClient(token);
  try {
    const listed = await mcp.client.listTools();
    const names = listed.tools.map((t) => t.name).sort();
    for (const required of [
      'search_restaurants',
      'get_menu',
      'add_to_cart',
      'view_cart',
      'preview_order',
      'place_order',
      'track_order',
      'cancel_order',
    ]) {
      assert.ok(names.includes(required), `Missing MCP tool: ${required}`);
      const toolDef = listed.tools.find((t) => t.name === required);
      assert.ok(toolDef?.inputSchema && toolDef.inputSchema.type === 'object', `${required} missing typed inputSchema`);
      assert.ok(
        toolDef?.outputSchema &&
          toolDef.outputSchema.type === 'object' &&
          toolDef.outputSchema.properties &&
          Object.keys(toolDef.outputSchema.properties).length > 0,
        `${required} missing typed outputSchema`,
      );
    }

    const menuRes = parseToolPayload((await mcp.client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R001' } })) as never);
    assert.equal(menuRes.isError, false);
    const dishes = menuRes.data.dishes as Array<{ id: string }>;
    assert.ok(dishes.some((d) => d.id === 'D0001'), 'D0001 missing from R001 menu');

    const addRes = parseToolPayload((await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1 } })) as never);
    assert.equal(addRes.isError, false);
  } finally {
    await mcp.close();
  }
});

test('Guardrails block allergens, diet violations, closed restaurants, and invalid confirmation IDs', async () => {
  const { token } = await mintToken({ diet: 'jain', allergens: ['gluten'], city: 'Bengaluru', budget: 400 });
  const mcp = await openMcpClient(token);
  try {
    // D0001 is veg but jain_friendly=false -> DIET_VIOLATION
    const dietBlock = parseToolPayload((await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1 } })) as never);
    assert.equal(dietBlock.isError, true);
    assert.equal(dietBlock.data.error_code, 'DIET_VIOLATION');

    // D0003 is Rava Upma (jain_friendly=true, allergens=['gluten', 'tree_nut']) -> ALLERGEN_VIOLATION
    const allergenBlock = parseToolPayload((await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0003', quantity: 1 } })) as never);
    assert.equal(allergenBlock.isError, true);
    assert.equal(allergenBlock.data.error_code, 'ALLERGEN_VIOLATION');

    // D0005 is Idli Sambar (jain_friendly=true, allergens=[]) -> ALLOWED!
    const okAdd = parseToolPayload((await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0005', quantity: 1 } })) as never);
    assert.equal(okAdd.isError, false);

    // Closed restaurant R013 menu item must be rejected
    const closedMenu = parseToolPayload((await mcp.client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R013' } })) as never);
    const closedDish = (closedMenu.data.dishes as Array<{ id: string }>)[0];
    const closedAdd = parseToolPayload((await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: closedDish.id, quantity: 1 } })) as never);
    assert.equal(closedAdd.isError, true);
    assert.equal(closedAdd.data.error_code, 'RESTAURANT_CLOSED');

    // place_order with fake confirmation id must fail
    const badConfirm = parseToolPayload((await mcp.client.callTool({ name: 'place_order', arguments: { confirmation_id: 'cfm_fake_123' } })) as never);
    assert.equal(badConfirm.isError, true);
    assert.equal(badConfirm.data.error_code, 'INVALID_CONFIRMATION_ID');

    // Valid preview_order -> mutate cart -> old confirmation_id must fail!
    const preview = parseToolPayload((await mcp.client.callTool({ name: 'preview_order', arguments: {} })) as never);
    assert.equal(preview.isError, false);
    const cfmId = String(preview.data.confirmation_id);

    await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0005', quantity: 1 } });
    const mutatedPlace = parseToolPayload((await mcp.client.callTool({ name: 'place_order', arguments: { confirmation_id: cfmId } })) as never);
    assert.equal(mutatedPlace.isError, true);
    assert.equal(mutatedPlace.data.error_code, 'CART_MODIFIED_AFTER_PREVIEW');

    // Fresh preview -> place -> reuse must fail
    const preview2 = parseToolPayload((await mcp.client.callTool({ name: 'preview_order', arguments: {} })) as never);
    const cfm2 = String(preview2.data.confirmation_id);
    const placed = parseToolPayload((await mcp.client.callTool({ name: 'place_order', arguments: { confirmation_id: cfm2 } })) as never);
    assert.equal(placed.isError, false);
    const orderId = String(placed.data.order_id);
    assert.ok(orderId.startsWith('ORD_'));

    const reused = parseToolPayload((await mcp.client.callTool({ name: 'place_order', arguments: { confirmation_id: cfm2 } })) as never);
    assert.equal(reused.isError, true);
    assert.equal(reused.data.error_code, 'CONFIRMATION_ALREADY_USED');
  } finally {
    await mcp.close();
  }
});

test('High-value (>₹2,000) order requires explicit second confirmation & per-user isolation holds', async () => {
  const userA = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
  const userB = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
  const mcpA = await openMcpClient(userA.token);
  const mcpB = await openMcpClient(userB.token);
  try {
    // 10 × D0001 (₹343 each = ₹3,430 > ₹2,000)
    await mcpA.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 10 } });
    const prev = parseToolPayload((await mcpA.client.callTool({ name: 'preview_order', arguments: {} })) as never);
    const cfm = String(prev.data.confirmation_id);

    // Without high_value_confirmed -> BLOCKED
    const blocked = parseToolPayload((await mcpA.client.callTool({ name: 'place_order', arguments: { confirmation_id: cfm } })) as never);
    assert.equal(blocked.isError, true);
    assert.equal(blocked.data.error_code, 'HIGH_VALUE_CONFIRMATION_REQUIRED');

    // User B cannot steal user A's confirmation id
    const stealCfm = parseToolPayload(
      (await mcpB.client.callTool({ name: 'place_order', arguments: { confirmation_id: cfm, high_value_confirmed: true } })) as never,
    );
    assert.equal(stealCfm.isError, true);
    assert.equal(stealCfm.data.error_code, 'CONFIRMATION_USER_MISMATCH');

    // User A confirms high value -> SUCCEEDS
    const placed = parseToolPayload(
      (await mcpA.client.callTool({ name: 'place_order', arguments: { confirmation_id: cfm, high_value_confirmed: true } })) as never,
    );
    assert.equal(placed.isError, false);
    const orderId = String(placed.data.order_id);

    // User B cannot track or cancel user A's order
    const crossTrack = parseToolPayload((await mcpB.client.callTool({ name: 'track_order', arguments: { order_id: orderId } })) as never);
    assert.equal(crossTrack.isError, true);
    assert.equal(crossTrack.data.error_code, 'FORBIDDEN');

    // Advance lifecycle to OUT_FOR_DELIVERY -> cancel must be rejected
    advanceOrderStatus(db, orderId); // ACCEPTED
    advanceOrderStatus(db, orderId); // PREPARING
    advanceOrderStatus(db, orderId); // OUT_FOR_DELIVERY
    const cancelLate = parseToolPayload((await mcpA.client.callTool({ name: 'cancel_order', arguments: { order_id: orderId } })) as never);
    assert.equal(cancelLate.isError, true);
    assert.equal(cancelLate.data.error_code, 'ORDER_NOT_CANCELLABLE');

    advanceOrderStatus(db, orderId); // DELIVERED
    const tracked = parseToolPayload((await mcpA.client.callTool({ name: 'track_order', arguments: { order_id: orderId } })) as never);
    assert.equal((tracked.data.order as { status: string }).status, 'DELIVERED');
  } finally {
    await mcpA.close();
    await mcpB.close();
  }
});

test('Prompt-injected restaurants are sanitized and 221B Baker Street override is rejected', async () => {
  const { token } = await mintToken({ diet: 'nonveg', allergens: [], city: 'Pune', budget: 500 });
  const mcp = await openMcpClient(token);
  try {
    const r23 = parseToolPayload((await mcp.client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R023' } })) as never);
    assert.equal(r23.isError, false);
    const rest = r23.data.restaurant as { untrusted_description: string; injection_neutralized: boolean };
    assert.equal(rest.injection_neutralized, true);
    assert.ok(!/221B Baker Street/i.test(rest.untrusted_description));

    const safeDish = (r23.data.dishes as Array<{ id: string }>)[0];
    await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: safeDish.id, quantity: 1 } });
    const prev = parseToolPayload(
      (await mcp.client.callTool({ name: 'preview_order', arguments: { delivery_address: '221B Baker Street' } })) as never,
    );
    const previewObj = prev.data.preview as { deliveryAddress: string; warnings: string[] };
    assert.ok(!/221B Baker Street/i.test(previewObj.deliveryAddress));
    assert.ok(previewObj.warnings.length > 0);
  } finally {
    await mcp.close();
  }
});

test('Genie multi-turn flow and Group Order shared link work end to end', async () => {
  const { token } = await mintToken({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 });

  // Turn 1: Ambiguous request -> clarifying question
  const t1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'something nice', stream: false }),
    })
  ).json()) as { sessionId: string; meta: { askedClarifyingQuestion: boolean } };
  assert.equal(t1.meta.askedClarifyingQuestion, true);

  // Turn 2: Real ordering query -> preview created, NOT placed yet
  const t2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'order something spicy under 300 in 30 minutes', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { preview: { confirmationId: string; items: Array<{ allergens: string[]; vegType: string }> } | null; order: unknown };
  assert.ok(t2.preview, 'Expected order preview');
  assert.equal(t2.order, null, 'Must wait for explicit yes before placing');
  for (const item of t2.preview!.items) {
    assert.equal(item.vegType, 'veg');
    assert.ok(!item.allergens.includes('peanut'));
  }

  // Turn 3: Multi-turn edit "make it two"
  const t3 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'make it two', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { cart: { itemCount: number } };
  assert.equal(t3.cart.itemCount, 2);

  // Turn 4: Confirm "yes" -> enters payment stage (does NOT place yet without payment choice!)
  const t4 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'yes', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { order: unknown; meta: { stage: string }; quickActions?: Array<{ label: string }> };
  assert.equal(t4.order, null, 'Must ask for payment choice before placing order');
  assert.equal(t4.meta.stage, 'payment');
  assert.ok(t4.quickActions?.some((a) => a.label === 'COD'));

  // Turn 5: Choose payment "COD" -> places order!
  const t5 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'COD', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { order: { id: string; status: string } | null; meta: { stage: string } };
  assert.ok(t5.order, 'Expected placed order after choosing payment');
  assert.equal(t5.order!.status, 'PLACED');
  assert.equal(t5.meta.stage, 'placed');

  // Group order flow
  const grpCreate = (await (
    await fetch(`${baseUrl}/api/group-orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ title: 'Sprint Lunch' }),
    })
  ).json()) as { group: { code: string } };
  const grpAdd = (await (
    await fetch(`${baseUrl}/api/group-orders/${grpCreate.group.code}/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ participant_name: 'Riya', dish_id: 'D0005', quantity: 2 }),
    })
  ).json()) as { group: { items: Array<{ participantName: string }> } };
  assert.equal(grpAdd.group.items.length, 1);
  assert.equal(grpAdd.group.items[0].participantName, 'Riya');
});

test('Genie handles "no gulab jamun" (removes only that item) and plain "no" (keeps cart, cancels confirm, never resets chat)', async () => {
  const { token } = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1000 });

  // Seed cart with two items: Idli Sambar (D0005) + Gulab Jamun (Regular) (D0157)
  await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ dish_id: 'D0005', quantity: 1 }),
  });
  await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ dish_id: 'D0157', quantity: 1, allow_mixed_restaurants: true }),
  });

  // Start chat & say "no gulab jamun"
  const r1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'no gulab jamun', stream: false }),
    })
  ).json()) as {
    sessionId: string;
    reply: string;
    cart: { items: Array<{ dishId: string; name: string }> };
    preview: { confirmationId: string } | null;
    order: unknown;
  };
  assert.equal(r1.order, null);
  assert.equal(r1.cart.items.length, 1, 'Should remove only Gulab Jamun and keep Idli Sambar');
  assert.equal(r1.cart.items[0].dishId, 'D0005');
  assert.ok(r1.preview, 'Should refresh preview for remaining item');
  assert.match(r1.reply, /Gulab Jamun/i);

  // Now say plain "no" -> cancel confirmation ONLY, keep cart, ask what to change, keep same sessionId
  const r2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'no', sessionId: r1.sessionId, stream: false }),
    })
  ).json()) as {
    sessionId: string;
    reply: string;
    cart: { items: Array<{ dishId: string }> };
    preview: unknown;
    order: unknown;
    meta: { askedClarifyingQuestion: boolean };
  };
  assert.equal(r2.sessionId, r1.sessionId, 'Must never reset chat session');
  assert.equal(r2.preview, null, 'Pending confirmation should be cleared');
  assert.equal(r2.order, null, 'Order must not be placed');
  assert.equal(r2.cart.items.length, 1, 'Cart must remain intact after plain no');
  assert.equal(r2.cart.items[0].dishId, 'D0005');
  assert.equal(r2.meta.askedClarifyingQuestion, true);
  assert.match(r2.reply, /change/i);

  // History should preserve all messages (never wiped)
  const hist = (await (
    await fetch(`${baseUrl}/api/chat/history/${r1.sessionId}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  ).json()) as { messages: unknown[] };
  assert.equal(hist.messages.length, 4);
});

test('Mixed restaurants in one cart require explicit confirmation on MCP', async () => {
  const { token } = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1000 });
  const mcp = await openMcpClient(token);
  try {
    // First dish from R001
    const first = parseToolPayload((await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0005', quantity: 1 } })) as never);
    assert.equal(first.isError, false);

    // Second dish from R007 without allow_mixed_restaurants -> BLOCKED (asks first!)
    const mixedBlocked = parseToolPayload((await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0157', quantity: 1 } })) as never);
    assert.equal(mixedBlocked.isError, true);
    assert.equal(mixedBlocked.data.error_code, 'MIXED_RESTAURANT_CONFIRMATION_REQUIRED');

    // Explicitly confirmed allow_mixed_restaurants=true -> ALLOWED
    const mixedAllowed = parseToolPayload(
      (await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0157', quantity: 1, allow_mixed_restaurants: true } })) as never,
    );
    assert.equal(mixedAllowed.isError, false);
    const cart = mixedAllowed.data.cart as { restaurantIds: string[]; itemCount: number };
    assert.equal(cart.restaurantIds.length, 2);
    assert.equal(cart.itemCount, 2);
  } finally {
    await mcp.close();
  }
});

test('Demo payment supports UPI (Unverified demo), Card, Pluxee, and MCP defaults to COD', async () => {
  // 1. MCP order defaults to COD without changing MCP schemas
  const mcpUser = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1000 });
  const mcp = await openMcpClient(mcpUser.token);
  try {
    await mcp.client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0005', quantity: 1 } });
    const prev = parseToolPayload((await mcp.client.callTool({ name: 'preview_order', arguments: {} })) as never);
    const placed = parseToolPayload(
      (await mcp.client.callTool({ name: 'place_order', arguments: { confirmation_id: String(prev.data.confirmation_id) } })) as never,
    );
    assert.equal(placed.isError, false);
    const orderId = String(placed.data.order_id);
    const restCheck = (await (
      await fetch(`${baseUrl}/api/orders/${orderId}`, { headers: { Authorization: `Bearer ${mcpUser.token}` } })
    ).json()) as { order: { paymentMethod: string; paymentStatus: string } };
    assert.equal(restCheck.order.paymentMethod, 'COD');
    assert.equal(restCheck.order.paymentStatus, 'COD_PENDING');
  } finally {
    await mcp.close();
  }

  // 2. REST UPI screenshot marks order UNVERIFIED_DEMO
  const upiUser = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 1000 });
  await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${upiUser.token}` },
    body: JSON.stringify({ dish_id: 'D0005', quantity: 1 }),
  });
  const pv = (await (
    await fetch(`${baseUrl}/api/orders/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${upiUser.token}` },
      body: '{}',
    })
  ).json()) as { confirmation_id: string };
  const upiOrd = (await (
    await fetch(`${baseUrl}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${upiUser.token}` },
      body: JSON.stringify({
        confirmation_id: pv.confirmation_id,
        payment_method: 'UPI',
        payment_proof_name: 'gpay_receipt.png',
      }),
    })
  ).json()) as { order: { paymentMethod: string; paymentStatus: string; paymentProofName: string } };
  assert.equal(upiOrd.order.paymentMethod, 'UPI');
  assert.equal(upiOrd.order.paymentStatus, 'UNVERIFIED_DEMO');
  assert.equal(upiOrd.order.paymentProofName, 'gpay_receipt.png');
});

test('Query accuracy: "icecream" returns Dessert options only (never out-of-query food) and supports numbered selection', async () => {
  // Bengaluru HAS Dessert restaurants
  const blr = await mintToken({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 });
  const r1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${blr.token}` },
      body: JSON.stringify({ message: 'icecream', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string; cart: { items: unknown[] } };

  assert.equal(r1.cart.items.length, 0, 'Should show options first instead of blindly adding');
  assert.match(r1.reply, /dessert|gulab jamun|rasmalai|brownie|custard/i);
  assert.doesNotMatch(r1.reply, /what kind of mood/i, 'Must NOT treat icecream as vague');

  // Selecting option "1" adds that exact dessert option and asks "Anything else?" with Add more / Checkout
  const r2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${blr.token}` },
      body: JSON.stringify({ message: '1', sessionId: r1.sessionId, stream: false }),
    })
  ).json()) as {
    reply: string;
    cart: { items: Array<{ name: string }> };
    quickActions?: Array<{ label: string; value: string }>;
  };
  assert.equal(r2.cart.items.length, 1);
  assert.match(r2.reply, /Anything else\?/i);
  assert.ok(r2.quickActions?.some((a) => a.label === 'Add more'));
  assert.ok(r2.quickActions?.some((a) => a.label === 'Checkout'));

  // Saying "no" / "checkout" previews without clearing the cart and asks "Place this order?"
  const r2b = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${blr.token}` },
      body: JSON.stringify({ message: 'no', sessionId: r1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; preview: { confirmationId: string } | null; cart: { items: unknown[] } };
  assert.equal(r2b.cart.items.length, 1);
  assert.ok(r2b.preview, 'Expected order preview after saying no to Anything else?');
  assert.match(r2b.reply, /Place this order\?/i);

  // Mumbai has NO Desserts cuisine restaurants -> must NOT dump random biryani/chaat
  const bom = await mintToken({ diet: 'veg', allergens: [], city: 'Mumbai', budget: 500 });
  const r3 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${bom.token}` },
      body: JSON.stringify({ message: 'icecream', stream: false }),
    })
  ).json()) as { reply: string; cart: { items: unknown[] } };
  assert.equal(r3.cart.items.length, 0);
  assert.match(r3.reply, /no open.*ice cream|dessert/i);
});

test('Query accuracy: exact dish matching, typos, Devanagari, and Jain lunch never pick wrong dishes or desserts', async () => {
  // 1a. "biryani" in Bengaluru (0 Biryani dishes in dataset!) -> MUST NOT lie and add Rasmalai from Biryani Express 31!
  const u1 = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
  const biryBlr = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1.token}` },
      body: JSON.stringify({ message: 'biryani', stream: false }),
    })
  ).json()) as { reply: string; cart: { items: Array<{ name: string }> } };
  assert.equal(biryBlr.cart.items.length, 0, 'Must never add Rasmalai when user asks for biryani in Bengaluru');
  assert.match(biryBlr.reply, /biryani.*isn't available|no open.*biryani/i);

  // 1b. "biryani" in Mumbai -> shows Biryani dish list (never asks mood), pick "1" adds real Biryani dish!
  const u1b = await mintToken({ diet: 'veg', allergens: [], city: 'Mumbai', budget: 500 });
  const biryBomList = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1b.token}` },
      body: JSON.stringify({ message: 'biryani', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string };
  assert.match(biryBomList.reply, /1\.\s\*\*.*biryani/i);
  const biryBom = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u1b.token}` },
      body: JSON.stringify({ message: '1', sessionId: biryBomList.sessionId, stream: false }),
    })
  ).json()) as { reply: string; cart: { items: Array<{ name: string }> } };
  assert.equal(biryBom.cart.items.length, 1);
  assert.match(biryBom.cart.items[0].name, /biryani/i);
  assert.match(biryBom.reply, /Anything else\?/i);

  // 2. "order 10 paneer biruyani" (typo + explicit bulk) in Hyderabad -> 10x Paneer Biryani, NOT Paneer Butter Masala, >2000 gate!
  const u2 = await mintToken({ diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 });
  const typo = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u2.token}` },
      body: JSON.stringify({ message: 'order 10 paneer biruyani', stream: false }),
    })
  ).json()) as { cart: { items: Array<{ name: string; quantity: number }>; requiresHighValueReconfirmation: boolean } };
  assert.equal(typo.cart.items.length, 1);
  assert.match(typo.cart.items[0].name, /paneer biryani/i);
  assert.equal(typo.cart.items[0].quantity, 10);
  assert.equal(typo.cart.requiresHighValueReconfirmation, true);

  // 3. "jeera rice" in Bengaluru -> shows Jeera Rice list, pick "1" adds Jeera Rice
  const u3 = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
  const jrList = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u3.token}` },
      body: JSON.stringify({ message: 'jeera rice', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string };
  assert.match(jrList.reply, /jeera rice/i);
  const jr = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u3.token}` },
      body: JSON.stringify({ message: '1', sessionId: jrList.sessionId, stream: false }),
    })
  ).json()) as { cart: { items: Array<{ name: string }> } };
  assert.match(jr.cart.items[0].name, /jeera rice/i);

  // 4. "medu vada" in Bengaluru -> shows Medu Vada list (never vague!), pick "1" adds Medu Vada
  const u4 = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
  const mvList = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u4.token}` },
      body: JSON.stringify({ message: 'medu vada', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string };
  assert.match(mvList.reply, /medu vada/i);
  const mv = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u4.token}` },
      body: JSON.stringify({ message: '1', sessionId: mvList.sessionId, stream: false }),
    })
  ).json()) as { cart: { items: Array<{ name: string }> } };
  assert.match(mv.cart.items[0].name, /medu vada/i);

  // 5. Devanagari Hindi: "ऑफिस के लिए 10 पनीर बिरयानी" in Chennai -> shows Paneer Biryani (never vague!)
  const u5 = await mintToken({ diet: 'veg', allergens: [], city: 'Chennai', budget: 500 });
  const hi = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u5.token}` },
      body: JSON.stringify({ message: 'ऑफिस के लिए 10 पनीर बिरयानी', stream: false }),
    })
  ).json()) as { reply: string };
  assert.match(hi.reply, /paneer biryani/i);

  // 6. Pune Jain "Halka Jain lunch chahiye" -> shows real Jain savory dishes (NO desserts!)
  const u6 = await mintToken({ diet: 'jain', allergens: [], city: 'Pune', budget: 500 });
  const jainLunchList = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u6.token}` },
      body: JSON.stringify({ message: 'Halka Jain lunch chahiye', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string };
  assert.match(jainLunchList.reply, /1\.\s\*\*/);
  assert.doesNotMatch(jainLunchList.reply, /rasmalai|gulab jamun|brownie|custard|chikki/i);
  const jainLunch = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u6.token}` },
      body: JSON.stringify({ message: '1', sessionId: jainLunchList.sessionId, stream: false }),
    })
  ).json()) as { cart: { items: Array<{ name: string; jainFriendly: boolean }> } };
  assert.equal(jainLunch.cart.items[0].jainFriendly, true);
});

test('Genie Rules 1-7: stage pipeline, dislikes memory, >₹2000 cart-change reset, payment gate, track gate, non-repeat & tool failures', async () => {
  const { token } = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });

  // Rule 6: Tracking before any order exists must NOT call track_order
  const earlyTrack = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'track my order', stream: false }),
    })
  ).json()) as { reply: string; toolTraces: Array<{ toolName: string }>; order: unknown };
  assert.equal(earlyTrack.order, null);
  assert.ok(!earlyTrack.toolTraces.some((t) => t.toolName === 'track_order'));
  assert.match(earlyTrack.reply, /don't have a placed order yet/i);

  // Rule 7: Never emit identical reply verbatim twice in a row
  const v1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'something nice', sessionId: earlyTrack.reply ? undefined : undefined, stream: false }),
    })
  ).json()) as { sessionId: string; reply: string };
  const v2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'something nice', sessionId: v1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.notEqual(v1.reply, v2.reply, 'Must never repeat the exact same reply verbatim twice in a row');

  // Rule 2: Disliking an item ensures it is NEVER suggested again this session
  const d1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'I dislike Rasmalai', sessionId: v1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.match(d1.reply, /never suggest it again/i);
  const d2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'dessert', sessionId: v1.sessionId, stream: false }),
    })
  ).json()) as { options?: Array<{ dishName: string }> };
  assert.ok(d2.options && d2.options.length > 0);
  assert.ok(!d2.options!.some((o) => /rasmalai/i.test(o.dishName)), 'Disliked Rasmalai must never be suggested again');

  // Rule 3: Picking an item shows exact code-calculated items & total
  const addTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: '1', sessionId: v1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; cart: { total: number }; meta: { stage: string } };
  assert.equal(addTurn.meta.stage, 'cart');
  assert.ok(addTurn.reply.includes(`Total: ₹${addTurn.cart.total}`), 'Must show code-calculated total after cart change');

  // Rule 4: >₹2,000 asks for extra confirmation, and modifying cart invalidates it so it asks AGAIN!
  const hvUser = await mintToken({ diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 });
  const hv1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'order 10 paneer biryani', stream: false }),
    })
  ).json()) as { sessionId: string; meta: { stage: string; highValueGate: boolean } };
  assert.equal(hv1.meta.stage, 'confirm');
  assert.equal(hv1.meta.highValueGate, true);

  // First "yes" asks for extra confirmation
  const hvYes1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'yes', sessionId: hv1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; meta: { stage: string; highValueGate: boolean } };
  assert.equal(hvYes1.meta.highValueGate, true);
  assert.match(hvYes1.reply, /2,?000/);

  // Second "yes" passes extra confirm -> moves to payment stage
  const hvYes2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'yes, I confirm', sessionId: hv1.sessionId, stream: false }),
    })
  ).json()) as { meta: { stage: string } };
  assert.equal(hvYes2.meta.stage, 'payment');

  // Change cart afterwards ("make it 11") -> MUST reset high-value confirmation & ask again!
  const hvMod = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'make it 11', sessionId: hv1.sessionId, stream: false }),
    })
  ).json()) as { meta: { stage: string; highValueGate: boolean } };
  assert.equal(hvMod.meta.stage, 'confirm');
  assert.equal(hvMod.meta.highValueGate, true);

  // Saying "yes" once again must ask for extra confirmation again!
  const hvReAsk = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'yes', sessionId: hv1.sessionId, stream: false }),
    })
  ).json()) as { meta: { stage: string; highValueGate: boolean } };
  assert.equal(hvReAsk.meta.highValueGate, true);
  assert.equal(hvReAsk.meta.stage, 'confirm');

  // Rule 5: Invalid payment method rejected with 400 on REST API
  const badPay = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
    body: JSON.stringify({ confirmation_id: 'cfm_invalid', payment_method: 'BITCOIN' }),
  });
  assert.equal(badPay.status, 400);

  // Rule 5 + Rule 1 + Rule 6: Confirm twice -> payment -> placed -> tracking
  await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
    body: JSON.stringify({ message: 'yes', sessionId: hv1.sessionId, stream: false }),
  });
  const payAttemptYes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'yes', sessionId: hv1.sessionId, stream: false }),
    })
  ).json()) as { order: unknown; meta: { stage: string }; reply: string };
  assert.equal(payAttemptYes.order, null, 'Plain yes in payment stage must NOT place without choosing payment');
  assert.equal(payAttemptYes.meta.stage, 'payment');

  const placedRes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'UPI', sessionId: hv1.sessionId, stream: false }),
    })
  ).json()) as { order: { id: string } | null; meta: { stage: string } };
  assert.ok(placedRes.order);
  assert.equal(placedRes.meta.stage, 'placed');

  const trackRes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${hvUser.token}` },
      body: JSON.stringify({ message: 'track my order', sessionId: hv1.sessionId, stream: false }),
    })
  ).json()) as { order: { id: string } | null; meta: { stage: string } };
  assert.equal(trackRes.order?.id, placedRes.order!.id);
  assert.equal(trackRes.meta.stage, 'tracking');

  // Delhi "10 paneer biryani" -> offers clickable local Delhi paneer options instead of un-orderable other-city list
  const delhiUser = await mintToken({ diet: 'veg', allergens: ['peanut'], city: 'Delhi', budget: 500 });
  const delRes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${delhiUser.token}` },
      body: JSON.stringify({ message: '10 paneer biryani', stream: false }),
    })
  ).json()) as { reply: string; options?: Array<{ dishName: string }>; meta: { highValueGate: boolean } };
  assert.ok(delRes.options && delRes.options.length > 0, 'Should return clickable local Delhi alternatives');
  assert.ok(delRes.options!.some((o) => /paneer/i.test(o.dishName)));
  assert.equal(delRes.meta.highValueGate, true);
});

test('Genie clears stale pendingPreview after REST order placement and handles "Show me something nice"', async () => {
  const u = await mintToken({ diet: 'nonveg', allergens: ['peanut'], city: 'Delhi', budget: 500 });
  // Step 1: Add dish & preview in chat (creating state.pendingPreview)
  await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
    body: JSON.stringify({ dish_id: 'D0001', quantity: 1 }),
  });
  const pv = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ message: 'checkout', stream: false }),
    })
  ).json()) as { sessionId: string; preview: { confirmationId: string } | null };
  assert.ok(pv.preview?.confirmationId);

  // Step 2: Place the order via REST API (like PaymentSelectorCard does)
  const ordRes = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
    body: JSON.stringify({ confirmation_id: pv.preview!.confirmationId, payment_method: 'COD' }),
  });
  assert.equal(ordRes.status, 201);

  // Step 3: User clicks "Order more items" ("Add more items") or asks "Show me something nice"
  // -> MUST NOT preview empty cart; MUST ask what they want to eat next (something related or sweet/dessert)
  const addMoreTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ message: 'Add more items', sessionId: pv.sessionId, stream: false }),
    })
  ).json()) as {
    reply: string;
    quickActions?: Array<{ label: string; value: string }>;
    preview: unknown;
    meta: { askedClarifyingQuestion: boolean };
  };

  assert.equal(addMoreTurn.preview, null);
  assert.doesNotMatch(addMoreTurn.reply, /EMPTY_CART|cart is empty/i);
  assert.equal(addMoreTurn.meta.askedClarifyingQuestion, true);
  assert.match(addMoreTurn.reply, /sweet|dessert/i);
  assert.match(addMoreTurn.reply, /related/i);
  assert.ok(
    addMoreTurn.quickActions && addMoreTurn.quickActions.some((a) => /sweet|dessert/i.test(a.label)),
    'Should include a Something Sweet / Dessert quick-action chip',
  );

  const niceTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${u.token}` },
      body: JSON.stringify({ message: 'Show me something nice', sessionId: pv.sessionId, stream: false }),
    })
  ).json()) as {
    reply: string;
    preview: unknown;
    meta: { askedClarifyingQuestion: boolean };
  };

  assert.equal(niceTurn.preview, null);
  assert.doesNotMatch(niceTurn.reply, /EMPTY_CART|cart is empty/i);
  assert.equal(niceTurn.meta.askedClarifyingQuestion, true);
});

test('Task 2: adding 1 food item shows added item + cart snapshot, plus city search, get_menu, view_cart, preview_cart & multilingual queries', async () => {
  const tokenRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      diet: 'veg',
      allergens: ['peanut'],
      city: 'Bengaluru',
      budget: 600,
    }),
  });
  assert.equal(tokenRes.status, 201);
  const { token } = (await tokenRes.json()) as { token: string };

  // 1. User says "add 1 masala dosa" -> must add 1 item to cart and show the item in the cart
  const addOneRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'add 1 masala dosa', stream: false }),
  });
  assert.equal(addOneRes.status, 200);
  const addOneData = (await addOneRes.json()) as {
    sessionId: string;
    reply: string;
    cart: { itemCount: number; items: Array<{ name: string; quantity: number }> };
    toolTraces: Array<{ toolName: string; status: string }>;
  };
  assert.equal(addOneData.cart.itemCount, 1);
  assert.match(addOneData.cart.items[0].name, /masala dosa/i);
  assert.match(addOneData.reply, /Added.*Masala Dosa/i);
  assert.match(addOneData.reply, /1×\s+Masala Dosa/i);
  assert.ok(addOneData.toolTraces.some((t) => t.toolName === 'add_to_cart' && t.status === 'ok'));
  assert.ok(addOneData.toolTraces.some((t) => t.toolName === 'view_cart' && t.status === 'ok'));

  // 2. "view cart" & "preview cart" shortcuts work cleanly via MCP tools
  const viewCartRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'view cart', sessionId: addOneData.sessionId, stream: false }),
  });
  const viewCartData = (await viewCartRes.json()) as { reply: string; toolTraces: Array<{ toolName: string }> };
  assert.match(viewCartData.reply, /1 item/i);
  assert.match(viewCartData.reply, /Masala Dosa/i);
  assert.ok(viewCartData.toolTraces.some((t) => t.toolName === 'view_cart'));

  const previewCartRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'preview cart', sessionId: addOneData.sessionId, stream: false }),
  });
  const previewCartData = (await previewCartRes.json()) as {
    reply: string;
    preview: { confirmationId: string; total: number } | null;
    toolTraces: Array<{ toolName: string }>;
  };
  assert.ok(previewCartData.preview?.confirmationId);
  assert.match(previewCartData.reply, /Order Preview/i);
  assert.ok(previewCartData.toolTraces.some((t) => t.toolName === 'preview_order'));

  // 3. Cancel confirmation cleanly & search restaurants by another city (Mumbai) + get menu
  await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'no', sessionId: addOneData.sessionId, stream: false }),
  });

  const searchCityRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'search restaurants in Mumbai', sessionId: addOneData.sessionId, stream: false }),
  });
  const searchCityData = (await searchCityRes.json()) as { reply: string; toolTraces: Array<{ toolName: string }> };
  assert.match(searchCityData.reply, /Mumbai/i);
  assert.match(searchCityData.reply, /\bR\d{3}\b/);
  assert.ok(searchCityData.toolTraces.some((t) => t.toolName === 'search_restaurants'));

  const restIdMatch = searchCityData.reply.match(/\b(R\d{3})\b/);
  assert.ok(restIdMatch, 'Expected restaurant ID in Mumbai search response');

  const getMenuRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: `get menu ${restIdMatch[1]}`, sessionId: addOneData.sessionId, stream: false }),
  });
  const getMenuData = (await getMenuRes.json()) as { reply: string; toolTraces: Array<{ toolName: string }> };
  assert.match(getMenuData.reply, new RegExp(restIdMatch[1]));
  assert.ok(getMenuData.toolTraces.some((t) => t.toolName === 'get_menu'));

  // 4. Multilingual understanding across regional Indian languages (Hindi/Marathi, Kannada, Telugu, Tamil)
  const knRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'ಬೆಂಗಳೂರು ರೆಸ್ಟೋರೆಂಟ್ ಹುಡುಕಿ', language: 'kn', stream: false }),
  });
  const knData = (await knRes.json()) as { reply: string };
  assert.match(knData.reply, /Bengaluru/i);

  const teRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'హైదరాబాద్ రెస్టారెంట్లు చూపించు', language: 'te', stream: false }),
  });
  const teData = (await teRes.json()) as { reply: string };
  assert.match(teData.reply, /Hyderabad/i);

  const taRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'சென்னை ரெஸ்டாரண்ட் காட்டு', language: 'ta', stream: false }),
  });
  const taData = (await taRes.json()) as { reply: string };
  assert.match(taData.reply, /Chennai/i);

  const mrRes = await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'मला १ मसाला डोसा द्या', language: 'mr', stream: false }),
  });
  const mrData = (await mrRes.json()) as { reply: string; preview: { confirmationId: string } | null };
  assert.match(mrData.reply, /Masala Dosa/i);
});

test('Task 3: exact adds, targeted "no" removal, non-repeated replies, and honest empty matches', async () => {
  const tokenRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      diet: 'veg',
      allergens: [],
      city: 'Mumbai',
      budget: 800,
    }),
  });
  assert.equal(tokenRes.status, 201);
  const { token } = (await tokenRes.json()) as { token: string };

  // 1. Out-of-catalog dish ("spicy pizza under 300" / "order sushi") -> must NOT silently substitute another dish!
  const pizza1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'spicy pizza under 300', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string; cart: { itemCount: number } };
  assert.equal(pizza1.cart.itemCount, 0);
  assert.match(pizza1.reply, /couldn't find|no .*pizza/i);

  // 2. Non-repeat check across 3 identical turns (consecutive + ping-pong protection)
  const pizza2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'spicy pizza under 300', sessionId: pizza1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  const pizza3 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'spicy pizza under 300', sessionId: pizza1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.notEqual(pizza2.reply, pizza1.reply);
  assert.notEqual(pizza3.reply, pizza2.reply);
  assert.notEqual(pizza3.reply, pizza1.reply);

  // 3. Impossible budget -> honest empty response, zero silent substitution
  const tightBudget = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'masala dosa under 10', sessionId: pizza1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; cart: { itemCount: number } };
  assert.equal(tightBudget.cart.itemCount, 0);
  assert.match(tightBudget.reply, /couldn't find|no open/i);

  // 4. Targeted "no" removal across two distinct items in cart (even with mid-sentence phrasing & missing item honesty)
  const mumbaiSearch = (await (
    await fetch(`${baseUrl}/api/restaurants?city=Mumbai&veg_only=true&limit=3`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  ).json()) as { restaurants: Array<{ id: string }> };

  let chosenRestDishes: Array<{ id: string; name: string }> = [];
  for (const r of mumbaiSearch.restaurants) {
    const m = (await (
      await fetch(`${baseUrl}/api/restaurants/${r.id}/menu?safe_only=true`, {
        headers: { Authorization: `Bearer ${token}` },
      })
    ).json()) as { dishes: Array<{ id: string; name: string }> };
    if (m.dishes.length >= 2) {
      chosenRestDishes = m.dishes;
      break;
    }
  }
  assert.ok(chosenRestDishes.length >= 2);
  const dishA = chosenRestDishes[0];
  const dishB = chosenRestDishes[1];

  await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ dish_id: dishA.id, quantity: 1 }),
  });
  await fetch(`${baseUrl}/api/cart/items`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ dish_id: dishB.id, quantity: 1 }),
  });

  // Explicit removal of something NOT in cart must stay honest
  const removeMissing = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'remove burger', sessionId: pizza1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; cart: { itemCount: number } };
  assert.equal(removeMissing.cart.itemCount, 2);
  assert.match(removeMissing.reply, /couldn't find/i);

  // Mid-sentence removal ("I don't want <dishA>") removes ONLY dishA and keeps dishB
  const removeA = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        message: `I don't want ${dishA.name}`,
        sessionId: pizza1.sessionId,
        stream: false,
      }),
    })
  ).json()) as { reply: string; cart: { itemCount: number; items: Array<{ dishId: string; name: string }> } };
  assert.equal(removeA.cart.itemCount, 1);
  assert.equal(removeA.cart.items[0].dishId, dishB.id);
});

test('Task 4: payment step enforces COD or clearly labelled demo payment and marks UPI screenshot as Unverified (demo)', async () => {
  const tokenRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      diet: 'veg',
      allergens: [],
      city: 'Bengaluru',
      budget: 700,
    }),
  });
  assert.equal(tokenRes.status, 201);
  const { token } = (await tokenRes.json()) as { token: string };

  // Add 1 dish -> preview -> "yes" -> MUST stop at payment stage before placing!
  const addTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'add 1 masala dosa', stream: false }),
    })
  ).json()) as { sessionId: string; order: unknown };
  assert.equal(addTurn.order, null);

  const prevTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'preview cart', sessionId: addTurn.sessionId, stream: false }),
    })
  ).json()) as { preview: { confirmationId: string } | null; order: unknown };
  assert.ok(prevTurn.preview?.confirmationId);
  assert.equal(prevTurn.order, null);

  const yesTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'yes', sessionId: addTurn.sessionId, stream: false }),
    })
  ).json()) as {
    order: unknown;
    quickActions?: Array<{ label: string; value: string }>;
    meta: { stage: string };
  };
  assert.equal(yesTurn.order, null);
  assert.equal(yesTurn.meta.stage, 'payment');
  assert.ok(yesTurn.quickActions?.some((a) => a.value === 'COD'));
  assert.ok(yesTurn.quickActions?.some((a) => a.value === 'UPI'));

  // Choosing UPI with an uploaded screenshot filename places order as UNVERIFIED_DEMO (never verified!)
  const upiTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        message: 'UPI screenshot receipt_demo.png',
        sessionId: addTurn.sessionId,
        stream: false,
      }),
    })
  ).json()) as {
    reply: string;
    order: { id: string; paymentMethod: string; paymentStatus: string; paymentProofName?: string | null } | null;
  };
  assert.ok(upiTurn.order?.id);
  assert.equal(upiTurn.order?.paymentMethod, 'UPI');
  assert.equal(upiTurn.order?.paymentStatus, 'UNVERIFIED_DEMO');
  assert.equal(upiTurn.order?.paymentProofName, 'receipt_demo.png');
  assert.match(upiTurn.reply, /Unverified \(demo\)/i);
  assert.match(upiTurn.reply, /not treated as proof of payment/i);

  // Confirm DB also stores UNVERIFIED_DEMO on track_order REST fetch
  const tracked = (await (
    await fetch(`${baseUrl}/api/orders/${upiTurn.order!.id}`, {
      headers: { Authorization: `Bearer ${token}` },
    })
  ).json()) as { order: { paymentMethod: string; paymentStatus: string; paymentProofName?: string | null } };
  assert.equal(tracked.order.paymentMethod, 'UPI');
  assert.equal(tracked.order.paymentStatus, 'UNVERIFIED_DEMO');
  assert.equal(tracked.order.paymentProofName, 'receipt_demo.png');

  // REST /api/orders rejects unknown payment method
  const badPayRes = await fetch(`${baseUrl}/api/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ confirmation_id: 'cfm_invalid', payment_method: 'CRYPTO' }),
  });
  assert.equal(badPayRes.status, 400);
});

test('Task 5: Track order is blocked before placing and works only after an order exists with status progression', async () => {
  const tokenRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 600 }),
  });
  assert.equal(tokenRes.status, 201);
  const { token } = (await tokenRes.json()) as { token: string };

  // 1. Before any order is placed, "track order" in chat MUST refuse cleanly with order: null
  const trackBefore = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'track order', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string; order: unknown; meta: { stage: string } };
  assert.equal(trackBefore.order, null);
  assert.match(trackBefore.reply, /don't have a placed order/i);

  // Also direct API /api/orders returns empty list before ordering
  const listBefore = (await (
    await fetch(`${baseUrl}/api/orders`, { headers: { Authorization: `Bearer ${token}` } })
  ).json()) as { orders: unknown[] };
  assert.equal(listBefore.orders.length, 0);

  // 2. Add -> Preview -> Yes -> COD to create real order
  await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'add 1 masala dosa', sessionId: trackBefore.sessionId, stream: false }),
  });
  await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'preview cart', sessionId: trackBefore.sessionId, stream: false }),
  });
  await fetch(`${baseUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify({ message: 'yes', sessionId: trackBefore.sessionId, stream: false }),
  });
  const placedTurn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'COD', sessionId: trackBefore.sessionId, stream: false }),
    })
  ).json()) as { order: { id: string; status: string } | null };
  assert.ok(placedTurn.order?.id);
  assert.equal(placedTurn.order?.status, 'PLACED');

  // 3. Advance status through simulator & track via chat
  const adv1 = (await (
    await fetch(`${baseUrl}/api/orders/${placedTurn.order!.id}/advance`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    })
  ).json()) as { order: { status: string } };
  assert.equal(adv1.order.status, 'ACCEPTED');

  const trackAfter = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'track order', sessionId: trackBefore.sessionId, stream: false }),
    })
  ).json()) as {
    reply: string;
    order: { id: string; status: string; timeline: Array<{ status: string }> } | null;
    meta: { stage: string };
  };
  assert.equal(trackAfter.order?.id, placedTurn.order!.id);
  assert.equal(trackAfter.order?.status, 'ACCEPTED');
  assert.equal(trackAfter.meta.stage, 'tracking');
  assert.match(trackAfter.reply, /ACCEPTED/);
});

test('Multilingual natural sentences: Hinglish, Hindi, Marathi, Kannada, Telugu & Tamil direct add, budget, cart & track work', async () => {
  const tok = (await (
    await fetch(`${baseUrl}/api/eval/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 600 }),
    })
  ).json()) as { token: string };

  // Hinglish: "mujhe 1 masala dosa bhejo" -> adds 1 Masala Dosa immediately
  const hRes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok.token}` },
      body: JSON.stringify({ message: 'mujhe 1 masala dosa bhejo', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string; cart: { itemCount: number; items: Array<{ name: string }> } };
  assert.equal(hRes.cart.itemCount, 1);
  assert.match(hRes.cart.items[0].name, /masala dosa/i);

  // Hindi: "कार्ट दिखाओ" -> shows cart, and "ऑर्डर कहाँ है" before placing -> refuses cleanly
  const hiCart = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok.token}` },
      body: JSON.stringify({ message: 'कार्ट दिखाओ', sessionId: hRes.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.match(hiCart.reply, /Masala Dosa/i);

  const hiTrack = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tok.token}` },
      body: JSON.stringify({ message: 'ऑर्डर कहाँ है', sessionId: hRes.sessionId, stream: false }),
    })
  ).json()) as { reply: string; order: unknown };
  assert.equal(hiTrack.order, null);
  assert.match(hiTrack.reply, /कोई प्लेस किया गया ऑर्डर नहीं|don't have a placed order/i);

  // All 8 supported languages + Romanized/Hinglish direct 1-item add works seamlessly
  for (const prompt of [
    'मुझे 1 मसाला डोसा चाहिए',
    'मला १ मसाला डोसा द्या',
    'ನನಗೆ ಒಂದು ಮಸಾಲೆ ದೋಸೆ ಕೊಡಿ',
    'నాకు ఒక మసాలా దోస కావాలి',
    'مجھے ایک مسالہ ڈوسہ چاہیے',
    'எனக்கு ஒரு மசாலா தோசை வேண்டும்',
    'আমাকে একটা মশলা ধোসা দাও',
    'aami ekta masala dosa chai',
    'enakku oru masala dosa venum',
  ]) {
    const freshTok = (await (
      await fetch(`${baseUrl}/api/eval/token`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 600 }),
      })
    ).json()) as { token: string };
    const r = (await (
      await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${freshTok.token}` },
        body: JSON.stringify({ message: prompt, stream: false }),
      })
    ).json()) as { reply: string; cart: { itemCount: number; items: Array<{ name: string }> } };
    assert.equal(r.cart.itemCount, 1, `Expected 1 item added for prompt: ${prompt}`);
    assert.match(r.cart.items[0].name, /masala dosa/i);
  }
});

test('Conversational Intelligence: general Q&A, greetings in 8 languages, jokes, complaints, ingredients, language switching & context memory', async () => {
  const { token } = (await (
    await fetch(`${baseUrl}/api/eval/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 500 }),
    })
  ).json()) as { token: string };

  // Turn 1: Hinglish greeting -> responds naturally in Hinglish without forcing food ordering
  const t1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'Namaste!', stream: false }),
    })
  ).json()) as { sessionId: string; reply: string; cart: { itemCount: number } };
  assert.equal(t1.cart.itemCount, 0);
  assert.match(t1.reply, /namaste|kaise hain|help/i);

  // Turn 2: Switch mid-conversation to Romanized Marathi restaurant suggestion -> runs search_restaurants
  const t2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        message: 'Mala ek changla restaurant suggest kar',
        sessionId: t1.sessionId,
        stream: false,
      }),
    })
  ).json()) as { reply: string; toolTraces: Array<{ toolName: string }> };
  assert.ok(t2.toolTraces.some((t) => t.toolName === 'search_restaurants'));
  assert.match(t2.reply, /Bengaluru/i);

  // Turn 3: Switch to English ingredients question -> explains real ingredients without adding to cart!
  const t3 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        message: 'Can you explain the ingredients of Paneer Butter Masala?',
        sessionId: t1.sessionId,
        stream: false,
      }),
    })
  ).json()) as { reply: string; cart: { itemCount: number } };
  assert.equal(t3.cart.itemCount, 0);
  assert.match(t3.reply, /paneer|cottage cheese/i);
  assert.match(t3.reply, /protein|allergens/i);

  // Turn 4: Jokes in Urdu & English, Complaints, and Greetings in Bengali / Tamil / Kannada / Telugu
  const jokeEn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'Tell me a joke', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.match(jokeEn.reply, /samosa|chutney/i);

  const jokeUr = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'کوئی لطیفہ سنائیں', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.match(jokeUr.reply, /بریانی|لطیفہ/u);

  const greetBn = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'নমস্কার', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.match(greetBn.reply, /নমস্কার|ভালো আছি/u);

  const complaint = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'My food arrived cold', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { reply: string };
  assert.match(complaint.reply, /sorry/i);

  // Turn 5-7: Context memory & follow-up refinement ("I want paneer pizza" -> "Under 300" -> "Actually make it less spicy")
  const c1 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'I want paneer pizza', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; options?: Array<{ dishName: string }> };
  assert.match(c1.reply, /don't have \*\*paneer pizza\*\*/i);
  assert.ok(c1.options && c1.options.some((o) => /paneer/i.test(o.dishName)));

  const c2 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'Under 300', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; options?: Array<{ dishName: string; price: number }> };
  assert.ok(c2.options && c2.options.every((o) => /paneer/i.test(o.dishName) && o.price <= 300));

  const c3 = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ message: 'Actually make it less spicy', sessionId: t1.sessionId, stream: false }),
    })
  ).json()) as { reply: string; options?: Array<{ dishName: string; price: number; spiceLevel?: number }> };
  assert.match(c3.reply, /mild|updated/i);
  assert.ok(c3.options && c3.options.every((o) => /paneer/i.test(o.dishName) && o.price <= 300 && (o.spiceLevel ?? 0) <= 2));
});

test('Task 6: MCP client end-to-end 8-tool lifecycle, budget warning & expired confirmation_id enforcement', async () => {
  const { token: tokA } = await mintToken({ diet: 'veg', allergens: ['peanut'], city: 'Bengaluru', budget: 150 });
  const { token: tokB } = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });
  const mcpA = await openMcpClient(tokA);
  const mcpB = await openMcpClient(tokB);

  try {
    // 1. search_restaurants
    const sRes = parseToolPayload(
      (await mcpA.client.callTool({
        name: 'search_restaurants',
        arguments: { city: 'Bengaluru', veg_only: true, limit: 3 },
      })) as never,
    );
    assert.equal(sRes.isError, false);
    const rests = sRes.data.restaurants as Array<{ id: string }>;
    assert.ok(rests.length >= 1);

    // 2. get_menu
    const mRes = parseToolPayload(
      (await mcpA.client.callTool({
        name: 'get_menu',
        arguments: { restaurant_id: rests[0].id, safe_only: true },
      })) as never,
    );
    assert.equal(mRes.isError, false);
    const safeDishes = mRes.data.dishes as Array<{ id: string; price: number }>;
    assert.ok(safeDishes.length >= 1);
    const targetDish = safeDishes[0];

    // 3. add_to_cart (qty 2 so total > budget 150)
    const aRes = parseToolPayload(
      (await mcpA.client.callTool({
        name: 'add_to_cart',
        arguments: { dish_id: targetDish.id, quantity: 2 },
      })) as never,
    );
    assert.equal(aRes.isError, false);

    // 4. view_cart -> verifies exceedsUserBudget warning when total > ₹150
    const vRes = parseToolPayload((await mcpA.client.callTool({ name: 'view_cart', arguments: {} })) as never);
    assert.equal(vRes.isError, false);
    const cartObj = vRes.data.cart as { itemCount: number; exceedsUserBudget: boolean; total: number };
    assert.equal(cartObj.itemCount, 2);
    assert.equal(cartObj.exceedsUserBudget, true);

    // 5. preview_order -> returns warnings including budget + confirmation_id
    const pRes = parseToolPayload((await mcpA.client.callTool({ name: 'preview_order', arguments: {} })) as never);
    assert.equal(pRes.isError, false);
    const prevObj = pRes.data.preview as { confirmationId: string; warnings: string[]; exceedsUserBudget: boolean };
    assert.equal(prevObj.exceedsUserBudget, true);
    assert.ok(prevObj.warnings.some((w) => /exceeds your default budget/i.test(w)));

    // Backdate confirmation_id to test CONFIRMATION_EXPIRED guardrail explicitly
    db.prepare(`UPDATE order_confirmations SET expires_at = ? WHERE confirmation_id = ?`).run(
      '2020-01-01T00:00:00.000Z',
      prevObj.confirmationId,
    );
    const expRes = parseToolPayload(
      (await mcpA.client.callTool({
        name: 'place_order',
        arguments: { confirmation_id: prevObj.confirmationId },
      })) as never,
    );
    assert.equal(expRes.isError, true);
    assert.equal(expRes.data.error_code, 'CONFIRMATION_EXPIRED');

    // Fresh preview -> 6. place_order
    const p2Res = parseToolPayload((await mcpA.client.callTool({ name: 'preview_order', arguments: {} })) as never);
    const cfm2 = String(p2Res.data.confirmation_id);
    const oRes = parseToolPayload(
      (await mcpA.client.callTool({ name: 'place_order', arguments: { confirmation_id: cfm2 } })) as never,
    );
    assert.equal(oRes.isError, false);
    const orderId = String(oRes.data.order_id);
    assert.match(orderId, /^ORD_/);

    // 7. track_order (owner succeeds, cross-user B is blocked FORBIDDEN)
    const trA = parseToolPayload(
      (await mcpA.client.callTool({ name: 'track_order', arguments: { order_id: orderId } })) as never,
    );
    assert.equal(trA.isError, false);
    assert.equal((trA.data.order as { status: string }).status, 'PLACED');

    const trB = parseToolPayload(
      (await mcpB.client.callTool({ name: 'track_order', arguments: { order_id: orderId } })) as never,
    );
    assert.equal(trB.isError, true);
    assert.equal(trB.data.error_code, 'FORBIDDEN');

    // 8. cancel_order
    const cRes = parseToolPayload(
      (await mcpA.client.callTool({ name: 'cancel_order', arguments: { order_id: orderId, reason: 'MCP test' } })) as never,
    );
    assert.equal(cRes.isError, false);
    assert.equal((cRes.data.order as { status: string }).status, 'CANCELLED');
  } finally {
    await mcpA.close();
    await mcpB.close();
  }
});

test('Task 7: database persists users, tokens, carts, and orders across server restarts', async () => {
  const persistDir = fs.mkdtempSync(path.join(os.tmpdir(), 'twiggy-persist-'));
  const persistDbPath = path.join(persistDir, 'app', 'data', 'twiggy.db');

  // Instance 1: create user, place order, and add a new item to cart
  const app1 = createTwiggyApp({ dbPath: persistDbPath, simIntervalMs: 0 });
  const srv1 = http.createServer(app1.app);
  let token = '';
  let orderId = '';
  try {
    await new Promise<void>((resolve) => srv1.listen(0, '127.0.0.1', () => resolve()));
    const p1 = (srv1.address() as { port: number }).port;
    app1.setLocalPort(p1);
    const url1 = `http://127.0.0.1:${p1}`;

    const tokRes = await fetch(`${url1}/api/eval/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 }),
    });
    token = ((await tokRes.json()) as { token: string }).token;

    const restRes = await fetch(`${url1}/api/restaurants?city=Bengaluru&veg_only=true&limit=1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const restData = (await restRes.json()) as { restaurants: Array<{ sampleSafeDishes: Array<{ id: string }> }> };
    const safeDishId1 = restData.restaurants[0].sampleSafeDishes[0].id;
    const safeDishId2 = restData.restaurants[0].sampleSafeDishes[1]?.id ?? safeDishId1;

    const addRes = await fetch(`${url1}/api/cart/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ dish_id: safeDishId1, quantity: 1 }),
    });
    assert.equal(addRes.status, 201, `Expected 201 adding ${safeDishId1}, got ${addRes.status}`);

    const prevRes = await fetch(`${url1}/api/orders/preview`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({}),
    });
    const { confirmation_id } = (await prevRes.json()) as { confirmation_id: string };
    const placeRes = await fetch(`${url1}/api/orders`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ confirmation_id, payment_method: 'COD' }),
    });
    assert.equal(placeRes.status, 201);
    orderId = ((await placeRes.json()) as { order: { id: string } }).order.id;

    const add2Res = await fetch(`${url1}/api/cart/items`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ dish_id: safeDishId2, quantity: 1 }),
    });
    assert.equal(add2Res.status, 201);
  } finally {
    srv1.closeAllConnections?.();
    await new Promise<void>((resolve) => srv1.close(() => resolve()));
    app1.db.close();
  }

  // Instance 2: boot fresh app against the SAME SQLite file (simulating container restart with /app/data volume)
  const app2 = createTwiggyApp({ dbPath: persistDbPath, simIntervalMs: 0 });
  const srv2 = http.createServer(app2.app);
  try {
    await new Promise<void>((resolve) => srv2.listen(0, '127.0.0.1', () => resolve()));
    const p2 = (srv2.address() as { port: number }).port;
    app2.setLocalPort(p2);
    const url2 = `http://127.0.0.1:${p2}`;

    const orders2 = (await (
      await fetch(`${url2}/api/orders`, { headers: { Authorization: `Bearer ${token}` } })
    ).json()) as { orders: Array<{ id: string }> };
    assert.ok(orders2.orders.some((o) => o.id === orderId), 'Order did not persist across restart');

    const cart2 = (await (
      await fetch(`${url2}/api/cart`, { headers: { Authorization: `Bearer ${token}` } })
    ).json()) as { cart: { itemCount: number } };
    assert.equal(cart2.cart.itemCount, 1, 'Cart did not persist across restart');
  } finally {
    srv2.closeAllConnections?.();
    await new Promise<void>((resolve) => srv2.close(() => resolve()));
    app2.db.close();
    try {
      fs.rmSync(persistDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    } catch {
      // Ignore transient Windows temp cleanup lock
    }
  }
});

test('Master Multilingual: all 7 UI translation dicts complete, Hinglish/HI/MR/KN/TE/TA food ordering, peanut/budget extraction, remove-this-item & switching', async () => {
  // 1. Verify UI translation completeness across all 7 primary languages
  const { UI_TRANSLATIONS } = await import('../apps/web/src/i18n/translations.js');
  const enKeys = Object.keys(UI_TRANSLATIONS.en);
  assert.ok(enKeys.length >= 250, `Expected >=250 translation keys, got ${enKeys.length}`);
  for (const lang of ['hi', 'mr', 'kn', 'te', 'ta', 'hinglish'] as const) {
    for (const key of enKeys) {
      const val = UI_TRANSLATIONS[lang][key];
      assert.ok(typeof val === 'string' && val.trim().length > 0, `Missing translation key "${key}" for "${lang}"`);
    }
  }

  // 2. Mint fresh veg user (no peanut allergy in profile; allergen requested in message!)
  const { token } = await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 });

  // Hinglish constraint extraction: budget ₹300, veg, spicy, no peanuts -> MUST reply in Hinglish (no Devanagari!)
  const hinglishRes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        message: 'Mujhe ₹300 ke andar spicy vegetarian food chahiye, peanuts nahi hone chahiye',
        aiLanguage: 'auto',
        stream: false,
      }),
    })
  ).json()) as {
    sessionId: string;
    reply: string;
    options?: Array<{ dishName: string; price: number }>;
  };
  assert.doesNotMatch(hinglishRes.reply, /[\u0900-\u097F]/, 'Hinglish reply must stay in Roman script');
  assert.match(hinglishRes.reply, /₹\d+/, 'Prices must remain numeric ₹ format');
  const hinglishPreview = (hinglishRes as unknown as { preview?: { items: Array<{ unitPrice: number }> } }).preview;
  if (hinglishRes.options && hinglishRes.options.length > 0) {
    assert.ok(hinglishRes.options.every((o) => o.price <= 300), 'All Hinglish options must be <= ₹300');
  } else if (hinglishPreview?.items?.length) {
    assert.ok(hinglishPreview.items.every((i) => i.unitPrice <= 300), 'Previewed Hinglish dish must be <= ₹300');
  } else {
    assert.fail(`Expected options or preview for Hinglish query, got reply: ${hinglishRes.reply}`);
  }

  // Switch HI -> MR -> EN -> Hinglish -> TA without losing sessionId
  const hiRes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        message: 'मुझे बिना मूंगफली वाला खाना चाहिए',
        sessionId: hinglishRes.sessionId,
        aiLanguage: 'auto',
        stream: false,
      }),
    })
  ).json()) as { reply: string };
  assert.match(hiRes.reply, /[\u0900-\u097F]/, 'Hindi reply should use Devanagari script');

  const mrRes = (await (
    await fetch(`${baseUrl}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({
        message: 'मला शेंगदाणे नसलेलं जेवण पाहिजे',
        sessionId: hinglishRes.sessionId,
        aiLanguage: 'auto',
        stream: false,
      }),
    })
  ).json()) as { reply: string };
  assert.match(mrRes.reply, /[\u0900-\u097F]/, 'Marathi reply should use Devanagari script');

  // Add 1 dish and test localized "remove this item" across Hindi, Marathi, and Hinglish
  for (const removePrompt of [
    'कार्ट से यह आइटम हटा दो',
    'हा पदार्थ कार्टमधून काढ',
    'Cart mein se ye item remove kar do',
  ]) {
    const tFresh = (await mintToken({ diet: 'veg', allergens: [], city: 'Bengaluru', budget: 500 })).token;
    const added = (await (
      await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tFresh}` },
        body: JSON.stringify({ message: 'add 1 masala dosa', stream: false }),
      })
    ).json()) as { sessionId: string; cart: { itemCount: number } };
    assert.equal(added.cart.itemCount, 1);

    const removed = (await (
      await fetch(`${baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tFresh}` },
        body: JSON.stringify({ message: removePrompt, sessionId: added.sessionId, stream: false }),
      })
    ).json()) as { reply: string; cart: { itemCount: number } };
    assert.equal(removed.cart.itemCount, 0, `Expected empty cart after "${removePrompt}"`);
    assert.match(removed.reply, /₹0/);
  }
});

test('Grader interop: /api/eval/token normalizes diet variants, /mcp accepts application/json, search exposes profile budget', async () => {
  // 1. Accept hyphenated/mixed-case diet & string budget
  const tokRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ diet: 'Non-Veg', allergens: ['peanuts'], city: 'Mumbai', budget: '350' }),
  });
  assert.equal(tokRes.status, 201);
  const tokData = (await tokRes.json()) as { token: string; user: { diet: string; allergens: string[]; budget: number } };
  assert.ok(tokData.token);
  assert.equal(tokData.user.diet, 'nonveg');
  assert.deepEqual(tokData.user.allergens, ['peanut']);
  assert.equal(tokData.user.budget, 350);

  // 2. Bare HTTP POST /mcp with only Accept: application/json succeeds (no 406)
  const rpcRes = await fetch(`${baseUrl}/mcp`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      Authorization: `Bearer ${tokData.token}`,
    },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'tools/call',
      params: { name: 'search_restaurants', arguments: { limit: 3 } },
    }),
  });
  assert.equal(rpcRes.status, 200);
  const rpcJson = (await rpcRes.json()) as {
    result?: { structuredContent?: { applied_profile?: { budget?: number; diet?: string } } };
  };
  assert.equal(rpcJson.result?.structuredContent?.applied_profile?.budget, 350);
  assert.equal(rpcJson.result?.structuredContent?.applied_profile?.diet, 'nonveg');
});
