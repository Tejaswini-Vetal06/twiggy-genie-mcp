import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { after, before, test } from 'node:test';
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { startServer, type AppInstance } from '../apps/server/src/index.js';

let instance: AppInstance;
let baseUrl: string;
const testSchema = `twiggy_sec_${crypto.randomBytes(4).toString('hex')}`;

async function jsonReq<T = Record<string, unknown>>(
  pathUrl: string,
  init: RequestInit = {},
): Promise<{ status: number; data: T; headers: Headers }> {
  const res = await fetch(`${baseUrl}${pathUrl}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init.headers ?? {}),
    },
  });
  const data = (await res.json().catch(() => ({}))) as T;
  return { status: res.status, data, headers: res.headers };
}

async function mintEvalUser(profile: Record<string, unknown>): Promise<{ token: string; user: { id: string } }> {
  const res = await jsonReq<{ token: string; user: { id: string } }>('/api/eval/token', {
    method: 'POST',
    body: JSON.stringify(profile),
  });
  assert.equal(res.status, 201);
  return res.data;
}

async function withMcpClient<T>(token: string, fn: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ name: 'twiggy-security-test', version: '1.0.0' }, { capabilities: {} });
  const transport = new StreamableHTTPClientTransport(new URL(`${baseUrl}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  await client.connect(transport);
  try {
    return await fn(client);
  } finally {
    await transport.close().catch(() => {});
    await client.close().catch(() => {});
  }
}

function parseMcpToolResult(res: unknown): { isError: boolean; payload: Record<string, unknown> } {
  const r = res as { isError?: boolean; content?: Array<{ type: string; text?: string }>; structuredContent?: Record<string, unknown> };
  const text = r.content?.find((c) => c.type === 'text')?.text ?? '{}';
  let payload: Record<string, unknown> = {};
  try {
    payload = (r.structuredContent as Record<string, unknown>) ?? (JSON.parse(text) as Record<string, unknown>);
  } catch {
    payload = { raw: text };
  }
  return { isError: Boolean(r.isError), payload };
}

before(async () => {
  process.env.ENABLE_LIVE_WEATHER = 'false';
  process.env.LLM_PROVIDER = 'fallback';
  instance = await startServer({ port: 0, schema: testSchema, simIntervalMs: 600_000 });
  baseUrl = instance.getBaseUrl();
});

after(async () => {
  await instance?.stop();
});

test('Strict MCP outputSchema validation passes across all 8 tools after listTools()', async () => {
  const { token } = await mintEvalUser({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1500 });

  await withMcpClient(token, async (client) => {
    // Calling listTools() caches outputSchema on the SDK Client and enforces strict AJV validation on every subsequent callTool()
    const listed = await client.listTools();
    assert.equal(listed.tools.length, 8);
    for (const tool of listed.tools) {
      assert.ok(tool.inputSchema, `Missing inputSchema on ${tool.name}`);
      assert.ok(tool.outputSchema, `Missing outputSchema on ${tool.name}`);
    }

    const search = parseMcpToolResult(await client.callTool({ name: 'search_restaurants', arguments: { city: 'Bengaluru', limit: 3 } }));
    assert.equal(search.isError, false);

    const menu = parseMcpToolResult(await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R001' } }));
    assert.equal(menu.isError, false);

    const add = parseMcpToolResult(await client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1 } }));
    assert.equal(add.isError, false);

    const cart = parseMcpToolResult(await client.callTool({ name: 'view_cart', arguments: {} }));
    assert.equal(cart.isError, false);

    const prev = parseMcpToolResult(await client.callTool({ name: 'preview_order', arguments: {} }));
    assert.equal(prev.isError, false);
    const confirmationId = String(prev.payload.confirmation_id);

    const placed = parseMcpToolResult(await client.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } }));
    assert.equal(placed.isError, false);
    const orderId = String(placed.payload.order_id);
    assert.match(orderId, /^ORD_/);

    const tracked = parseMcpToolResult(await client.callTool({ name: 'track_order', arguments: { order_id: orderId } }));
    assert.equal(tracked.isError, false);

    const cancelled = parseMcpToolResult(await client.callTool({ name: 'cancel_order', arguments: { order_id: orderId, reason: 'Strict schema test' } }));
    assert.equal(cancelled.isError, false);
  });
});

test('Concurrent duplicate place_order race allows strictly ONE order via PostgreSQL FOR UPDATE lock', async () => {
  const { token } = await mintEvalUser({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1500 });

  await withMcpClient(token, async (client) => {
    const add = parseMcpToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1 } }),
    );
    assert.equal(add.isError, false);

    const prev = parseMcpToolResult(await client.callTool({ name: 'preview_order', arguments: {} }));
    assert.equal(prev.isError, false);
    const confirmationId = String(prev.payload.confirmation_id ?? (prev.payload.preview as { confirmationId?: string })?.confirmationId);
    assert.ok(confirmationId.startsWith('cfm_'));

    // Fire two concurrent place_order requests with the exact same confirmation_id
    const [r1, r2] = await Promise.all([
      client.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } }).then(parseMcpToolResult),
      client.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } }).then(parseMcpToolResult),
    ]);

    const successes = [r1, r2].filter((r) => !r.isError);
    const failures = [r1, r2].filter((r) => r.isError);
    assert.equal(successes.length, 1, 'Exactly one concurrent place_order call must succeed');
    assert.equal(failures.length, 1, 'Second concurrent place_order call must fail');
    assert.equal(failures[0].payload.error_code, 'CONFIRMATION_ALREADY_USED');
  });
});

test('Custom user-entered allergens (lemon, mango, potato) are strictly blocked over /mcp', async () => {
  const { token } = await mintEvalUser({
    diet: 'nonveg',
    allergens: ['lemon', 'mango', 'potato'],
    city: 'Bengaluru',
    budget: 1000,
  });

  // Find an actual open restaurant dish in the official dataset containing lemon, mango, or aloo/potato
  const customDish = await instance.db.queryOne<{ id: string; name: string }>(
    `SELECT d.id, d.name
     FROM dishes d
     JOIN restaurants r ON r.id = d.restaurant_id
     WHERE r.is_open = TRUE AND (LOWER(d.name) LIKE '%lemon%' OR LOWER(d.name) LIKE '%mango%' OR LOWER(d.name) LIKE '%aloo%')
     LIMIT 1`,
  );
  assert.ok(customDish, 'Official dataset should contain at least one lemon, mango, or aloo dish');

  await withMcpClient(token, async (client) => {
    const blocked = parseMcpToolResult(
      await client.callTool({ name: 'add_to_cart', arguments: { dish_id: customDish.id, quantity: 1 } }),
    );
    assert.equal(blocked.isError, true, `Expected ${customDish.name} to be blocked by custom allergen`);
    assert.equal(blocked.payload.error_code, 'ALLERGEN_VIOLATION');

    const cart = parseMcpToolResult(await client.callTool({ name: 'view_cart', arguments: {} }));
    assert.equal((cart.payload.cart as { itemCount: number }).itemCount, 0);
  });
});

test('Order lifecycle transition & cancellation lock reject cancel once OUT_FOR_DELIVERY and prevent advancing DELIVERED', async () => {
  const { token } = await mintEvalUser({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1500 });
  let orderId = '';

  await withMcpClient(token, async (client) => {
    await client.callTool({ name: 'add_to_cart', arguments: { dish_id: 'D0001', quantity: 1 } });
    const prev = parseMcpToolResult(await client.callTool({ name: 'preview_order', arguments: {} }));
    const confirmationId = String(prev.payload.confirmation_id ?? (prev.payload.preview as { confirmationId?: string })?.confirmationId);
    const placed = parseMcpToolResult(
      await client.callTool({ name: 'place_order', arguments: { confirmation_id: confirmationId } }),
    );
    assert.equal(placed.isError, false);
    orderId = String((placed.payload.order as { id: string }).id);
  });

  const authHeaders = { Authorization: `Bearer ${token}` };
  // PLACED -> ACCEPTED -> PREPARING -> OUT_FOR_DELIVERY
  const s1 = await jsonReq<{ order: { status: string } }>(`/api/orders/${orderId}/advance`, { method: 'POST', headers: authHeaders });
  assert.equal(s1.data.order.status, 'ACCEPTED');
  const s2 = await jsonReq<{ order: { status: string } }>(`/api/orders/${orderId}/advance`, { method: 'POST', headers: authHeaders });
  assert.equal(s2.data.order.status, 'PREPARING');
  const s3 = await jsonReq<{ order: { status: string } }>(`/api/orders/${orderId}/advance`, { method: 'POST', headers: authHeaders });
  assert.equal(s3.data.order.status, 'OUT_FOR_DELIVERY');

  // Cancel must be strictly rejected via /mcp once OUT_FOR_DELIVERY
  await withMcpClient(token, async (client) => {
    const cancelRes = parseMcpToolResult(
      await client.callTool({ name: 'cancel_order', arguments: { order_id: orderId, reason: 'Too late' } }),
    );
    assert.equal(cancelRes.isError, true);
    assert.equal(cancelRes.payload.error_code, 'ORDER_NOT_CANCELLABLE');
  });

  // OUT_FOR_DELIVERY -> DELIVERED, then advancing again stays safely at DELIVERED (no invalid status)
  const s4 = await jsonReq<{ order: { status: string } }>(`/api/orders/${orderId}/advance`, { method: 'POST', headers: authHeaders });
  assert.equal(s4.data.order.status, 'DELIVERED');
  const s5 = await jsonReq<{ order: { status: string } }>(`/api/orders/${orderId}/advance`, { method: 'POST', headers: authHeaders });
  assert.equal(s5.data.order.status, 'DELIVERED');
});

test('Multi-item cart calculations verify exact subtotal, GST (5%), delivery fee bounds, and total', async () => {
  const { token } = await mintEvalUser({ diet: 'nonveg', allergens: [], city: 'Bengaluru', budget: 1500 });

  await withMcpClient(token, async (client) => {
    const menu = parseMcpToolResult(
      await client.callTool({ name: 'get_menu', arguments: { restaurant_id: 'R001', safe_only: true } }),
    );
    const dishes = menu.payload.dishes as Array<{ id: string; price: number }>;
    assert.ok(dishes.length >= 2);

    await client.callTool({ name: 'add_to_cart', arguments: { dish_id: dishes[0].id, quantity: 2 } });
    await client.callTool({ name: 'add_to_cart', arguments: { dish_id: dishes[1].id, quantity: 1 } });

    const view = parseMcpToolResult(await client.callTool({ name: 'view_cart', arguments: {} }));
    const cart = view.payload.cart as {
      itemCount: number;
      subtotal: number;
      deliveryFee: number;
      gst: number;
      total: number;
    };
    const expectedSubtotal = dishes[0].price * 2 + dishes[1].price;
    const expectedGst = Math.round(expectedSubtotal * 0.05);

    assert.equal(cart.itemCount, 3);
    assert.equal(cart.subtotal, expectedSubtotal);
    assert.equal(cart.gst, expectedGst);
    assert.ok(cart.deliveryFee >= 25 && cart.deliveryFee <= 75);
    assert.equal(cart.total, cart.subtotal + cart.deliveryFee + cart.gst);
  });
});

test('Voice STT endpoint enforces bearer auth (401) and payload validation (400)', async () => {
  const unauth = await jsonReq('/api/voice/transcribe', {
    method: 'POST',
    body: JSON.stringify({ audioBase64: 'AAAA' }),
  });
  assert.equal(unauth.status, 401);

  const { token } = await mintEvalUser({ diet: 'veg', allergens: [], city: 'Hyderabad', budget: 500 });
  const missingAudio = await jsonReq('/api/voice/transcribe', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: JSON.stringify({}),
  });
  assert.equal(missingAudio.status, 400);
  assert.equal(missingAudio.data.error, 'AUDIO_REQUIRED');
});

test('HTTP security headers and structured malformed-JSON error handler are active', async () => {
  const health = await jsonReq('/api/health');
  assert.equal(health.status, 200);
  assert.equal(health.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(health.headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(health.headers.get('x-powered-by'), null);

  const badJsonRes = await fetch(`${baseUrl}/api/eval/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{bad json',
  });
  assert.equal(badJsonRes.status, 400);
  const badData = (await badJsonRes.json()) as { error: string };
  assert.equal(badData.error, 'INVALID_JSON');
});

test('Google OAuth endpoint enforces server-side config and never fakes authentication', async () => {
  const res = await jsonReq('/api/auth/google', {
    method: 'POST',
    body: JSON.stringify({ credential: 'fake.id.token.value.1234567890' }),
  });
  // Without GOOGLE_CLIENT_ID configured it returns 503; with it configured a fake token returns 401
  assert.ok(res.status === 503 || res.status === 401, `Expected 503 or 401 for unconfigured/fake Google token, got ${res.status}`);
});
