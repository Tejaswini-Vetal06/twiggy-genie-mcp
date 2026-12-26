import type {
  CartSummary,
  Diet,
  DishItem,
  GroupOrderView,
  MetaInfo,
  OrderPreview,
  OrderUnlockedReward,
  OrderView,
  RestaurantItem,
  RewardsSummaryView,
  SuggestionsResponse,
  ToolTraceEvent,
  UserProfile,
} from './types';

const TOKEN_KEY = 'twiggy_token';
const SESSION_KEY = 'twiggy_chat_session';

export function getStoredToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY) ?? localStorage.getItem(TOKEN_KEY);
}

export function setStoredToken(token: string | null, remember = false): void {
  if (!token) {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
    return;
  }
  sessionStorage.setItem(TOKEN_KEY, token);
  if (remember) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

export function getStoredSessionId(): string | null {
  return sessionStorage.getItem(SESSION_KEY);
}

export function setStoredSessionId(id: string | null): void {
  localStorage.removeItem(SESSION_KEY);
  if (id) sessionStorage.setItem(SESSION_KEY, id);
  else sessionStorage.removeItem(SESSION_KEY);
}

export class ApiError extends Error {
  constructor(
    message: string,
    public code?: string,
    public status?: number,
    public data?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(init.headers ?? {});
  if (!headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const res = await fetch(path, { ...init, headers });
  const data = (await res.json().catch(() => ({}))) as T & Record<string, unknown> & { message?: string; error?: string };
  if (!res.ok) {
    throw new ApiError(data.message || data.error || `Request failed (${res.status})`, data.error, res.status, data);
  }
  return data;
}

export const api = {
  meta: () => apiFetch<MetaInfo>('/api/meta'),
  me: () =>
    apiFetch<{
      user: UserProfile;
      tokens: Array<{ prefix: string; label: string; createdAt: string; revokedAt: string | null }>;
    }>('/api/auth/me'),
  signup: (payload: {
    email: string;
    password: string;
    name: string;
    city: string;
    diet: Diet;
    allergens: string[];
    budget: number;
    address?: string;
    referralCode?: string;
  }) =>
    apiFetch<{ token: string; user: UserProfile; referral?: { applied: boolean; referrerName?: string; couponCode?: string } }>(
      '/api/auth/signup',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  login: (email: string, password: string) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) }),
  googleLogin: (payload: {
    credential: string;
    city?: string;
    diet?: Diet;
    allergens?: string[];
    budget?: number;
  }) =>
    apiFetch<{ token: string; user: UserProfile; isNewUser: boolean }>('/api/auth/google', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  logout: () => apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST', body: '{}' }),
  demoProfile: (payload: { diet: Diet; allergens: string[]; city: string; budget: number; name?: string }) =>
    apiFetch<{ token: string; user: UserProfile }>('/api/eval/token', { method: 'POST', body: JSON.stringify(payload) }),
  updateProfile: (patch: Partial<Pick<UserProfile, 'name' | 'address' | 'city' | 'diet' | 'allergens' | 'budget'>>) =>
    apiFetch<{ user: UserProfile }>('/api/auth/profile', { method: 'PUT', body: JSON.stringify(patch) }),
  createMcpToken: (label = 'mcp-client') =>
    apiFetch<{ token: string; prefix: string; label: string }>('/api/auth/tokens', {
      method: 'POST',
      body: JSON.stringify({ label }),
    }),
  revokeMcpToken: (prefix: string) =>
    apiFetch<{ ok: boolean }>(`/api/auth/tokens/${encodeURIComponent(prefix)}`, { method: 'DELETE' }),
  restaurants: (params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    return apiFetch<{ restaurants: RestaurantItem[]; injectionAlerts: string[] }>(`/api/restaurants?${qs.toString()}`);
  },
  menu: (restaurantId: string, params: Record<string, string | number | boolean | undefined> = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '') qs.set(k, String(v));
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{ restaurant: RestaurantItem; dishes: DishItem[]; safeDishesCount: number; totalDishes: number }>(
      `/api/restaurants/${encodeURIComponent(restaurantId)}/menu${suffix}`,
    );
  },
  cart: () => apiFetch<{ cart: CartSummary }>('/api/cart'),
  addToCart: (
    dishId: string,
    quantity = 1,
    mode: 'add' | 'set' = 'add',
    allowMixedRestaurants = false,
    notes?: string,
  ) =>
    apiFetch<{ cart: CartSummary }>('/api/cart/items', {
      method: 'POST',
      body: JSON.stringify({
        dish_id: dishId,
        quantity,
        mode,
        allow_mixed_restaurants: allowMixedRestaurants,
        ...(notes ? { notes } : {}),
      }),
    }),
  updateCartQty: (dishId: string, quantity: number, notes?: string) =>
    apiFetch<{ cart: CartSummary }>(`/api/cart/items/${encodeURIComponent(dishId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity, ...(notes !== undefined ? { notes } : {}) }),
    }),
  removeCartItem: (dishId: string) =>
    apiFetch<{ cart: CartSummary }>(`/api/cart/items/${encodeURIComponent(dishId)}`, { method: 'DELETE' }),
  clearCart: () => apiFetch<{ cart: CartSummary }>('/api/cart', { method: 'DELETE' }),
  previewOrder: (deliveryAddress?: string, userExplicitAddress = false) =>
    apiFetch<{ preview: OrderPreview; confirmation_id: string }>('/api/orders/preview', {
      method: 'POST',
      body: JSON.stringify({
        ...(deliveryAddress ? { delivery_address: deliveryAddress, user_explicit_address: userExplicitAddress } : {}),
      }),
    }),
  placeOrder: (
    confirmationId: string,
    highValueConfirmed = false,
    paymentMethod: 'COD' | 'UPI' | 'CARD' | 'PLUXEE' = 'COD',
    paymentProofName?: string,
    deliveryAddress?: string,
  ) =>
    apiFetch<{ order: OrderView }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        confirmation_id: confirmationId,
        high_value_confirmed: highValueConfirmed,
        payment_method: paymentMethod,
        payment_proof_name: paymentProofName,
        ...(deliveryAddress ? { delivery_address: deliveryAddress } : {}),
      }),
    }),
  orders: () => apiFetch<{ orders: OrderView[] }>('/api/orders'),
  order: (orderId: string) => apiFetch<{ order: OrderView }>(`/api/orders/${encodeURIComponent(orderId)}`),
  cancelOrder: (orderId: string, reason = 'Cancelled from UI') =>
    apiFetch<{ order: OrderView }>(`/api/orders/${encodeURIComponent(orderId)}/cancel`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }),
  advanceOrder: (orderId: string) =>
    apiFetch<{ order: OrderView }>(`/api/orders/${encodeURIComponent(orderId)}/advance`, { method: 'POST' }),
  suggestions: () => apiFetch<SuggestionsResponse>('/api/suggestions'),
  createGroup: (title: string) =>
    apiFetch<{ group: GroupOrderView; shareUrl: string }>('/api/group-orders', {
      method: 'POST',
      body: JSON.stringify({ title }),
    }),
  getGroup: (code: string) => apiFetch<{ group: GroupOrderView }>(`/api/group-orders/${encodeURIComponent(code)}`),
  addGroupItem: (code: string, participantName: string, dishId: string, quantity = 1) =>
    apiFetch<{ group: GroupOrderView }>(`/api/group-orders/${encodeURIComponent(code)}/items`, {
      method: 'POST',
      body: JSON.stringify({ participant_name: participantName, dish_id: dishId, quantity }),
    }),
  removeGroupItem: (code: string, itemId: string) =>
    apiFetch<{ group: GroupOrderView }>(`/api/group-orders/${encodeURIComponent(code)}/items/${encodeURIComponent(itemId)}`, {
      method: 'DELETE',
    }),
  loadGroupToCart: (code: string) =>
    apiFetch<{ cart: CartSummary }>(`/api/group-orders/${encodeURIComponent(code)}/load-cart`, { method: 'POST' }),
  transcribeVoice: (audioBase64: string, mimeType: string, language = 'en') =>
    apiFetch<{ ok: boolean; text: string; provider: string; language: string }>('/api/voice/transcribe', {
      method: 'POST',
      body: JSON.stringify({ audioBase64, mimeType, language }),
    }),
  rewards: () => apiFetch<RewardsSummaryView>('/api/rewards'),
  orderReward: (orderId: string) =>
    apiFetch<OrderUnlockedReward>(`/api/rewards/order/${encodeURIComponent(orderId)}`),
  validateCoupon: (code: string, subtotal: number, deliveryFee = 0) =>
    apiFetch<{ valid: boolean; code: string; discountAmount: number; title?: string; message: string }>(
      '/api/rewards/validate-coupon',
      {
        method: 'POST',
        body: JSON.stringify({ code, subtotal, delivery_fee: deliveryFee }),
      },
    ),
};

export interface ChatStreamCallbacks {
  onStatus?: (msg: string) => void;
  onToolTrace?: (trace: ToolTraceEvent) => void;
  onDelta?: (chunk: string) => void;
  onPreview?: (preview: OrderPreview) => void;
  onOrder?: (order: OrderView) => void;
  onCart?: (cart: CartSummary) => void;
  onDone?: (payload: {
    sessionId: string;
    reply: string;
    toolTraces: ToolTraceEvent[];
    cart: CartSummary;
    preview: OrderPreview | null;
    order: OrderView | null;
    quickActions?: Array<{ label: string; value: string }>;
    options?: Array<{
      index: number;
      dishId: string;
      dishName: string;
      restaurantId: string;
      restaurantName: string;
      price: number;
      etaMinutes: number;
      spiceLevel?: number;
    }>;
    meta: { provider: string; model: string; latencyMs: number; toolCalls: number; estimatedCostUsd: number; highValueGate?: boolean };
  }) => void;
  onError?: (msg: string) => void;
}

export async function streamGenieChat(
  message: string,
  sessionId: string | null,
  callbacks: ChatStreamCallbacks,
  language = 'en',
  aiLanguage = 'auto',
): Promise<void> {
  const token = getStoredToken();
  const res = await fetch('/api/chat', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: JSON.stringify({
      message,
      sessionId: sessionId ?? undefined,
      language,
      aiLanguage,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    callbacks.onError?.(`Chat request failed (${res.status})`);
    return;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let sepIndex = buffer.indexOf('\n\n');
    while (sepIndex !== -1) {
      const frame = buffer.slice(0, sepIndex);
      buffer = buffer.slice(sepIndex + 2);
      sepIndex = buffer.indexOf('\n\n');

      const lines = frame.split('\n');
      let eventType = 'message';
      let dataStr = '';
      for (const line of lines) {
        if (line.startsWith('event:')) eventType = line.slice(6).trim();
        else if (line.startsWith('data:')) dataStr += line.slice(5).trim();
      }
      if (!dataStr) continue;
      try {
        const payload = JSON.parse(dataStr);
        if (eventType === 'status') callbacks.onStatus?.(payload);
        else if (eventType === 'tool_trace') callbacks.onToolTrace?.(payload);
        else if (eventType === 'delta') callbacks.onDelta?.(payload);
        else if (eventType === 'preview') callbacks.onPreview?.(payload);
        else if (eventType === 'order') callbacks.onOrder?.(payload);
        else if (eventType === 'cart') callbacks.onCart?.(payload);
        else if (eventType === 'done') callbacks.onDone?.(payload);
        else if (eventType === 'error') callbacks.onError?.(payload?.message ?? 'Error');
      } catch {
        // Skip malformed chunk
      }
    }
  }
}
