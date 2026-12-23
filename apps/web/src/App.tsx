import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  CloudSun,
  Code2,
  Globe,
  History,
  LogOut,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Settings2,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Store,
  Terminal,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ApiError,
  api,
  getStoredSessionId,
  getStoredToken,
  setStoredSessionId,
  setStoredToken,
  streamGenieChat,
} from './api';
import { AuthModal } from './components/AuthModal';
import { CartPanel } from './components/CartPanel';
import { GroupOrderModal } from './components/GroupOrderModal';
import { GenieLogo } from './components/GenieLogo';
import { McpConnectModal } from './components/McpConnectModal';
import { MenuBrowser } from './components/MenuBrowser';
import { OrderTrackerCard, TrackOrderModal } from './components/OrderTrackerCard';
import { PaymentSelectorCard } from './components/PaymentSelectorCard';
import { ToolTraceList } from './components/ToolTrace';
import { useVoice } from './hooks/useVoice';
import { LANGUAGE_LIST, LANGUAGES, type AppLanguage } from './i18n';
import type {
  CartSummary,
  ChatMessage,
  MetaInfo,
  OrderPreview,
  OrderView,
  SuggestionsResponse,
  ToolTraceEvent,
  UserProfile,
} from './types';

function renderInlineMarkdown(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-bold text-[#1F1915]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-[#F3ECE2] px-1 py-0.5 font-mono text-[11px] text-[#9A3412]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#5E5247]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

const ROTATING_HEADINGS = [
  'Aapki craving, meri zimmedari 🍽️',
  'Bhookh lagi? Genie hai na! 🧞',
  'Aaj kya khaane ka mann hai? 😋',
  'Your food wish, my command ✨',
  'Good food, good mood 💛',
  'Dil maange kuch teekha? 🌶️',
  'Meetha ho jaaye? 🍮',
  'From craving to doorstep 🛵',
  'Sochna band, khaana shuru 🍛',
  "Tell me your craving, I'll find it 🔍",
];

function pickNextHeadingIndex(prevIndex: number): number {
  if (ROTATING_HEADINGS.length <= 1) return 0;
  let next = Math.floor(Math.random() * (ROTATING_HEADINGS.length - 1));
  if (next >= prevIndex) next += 1;
  return next;
}

export function App() {
  const [meta, setMeta] = useState<MetaInfo | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showMcpModal, setShowMcpModal] = useState(false);
  const [groupModalCode, setGroupModalCode] = useState<string | null | undefined>(() => {
    if (typeof window === 'undefined') return undefined;
    const code = new URLSearchParams(window.location.search).get('group');
    return code ? code.toUpperCase() : undefined;
  });

  const [cart, setCart] = useState<CartSummary | null>(null);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestionsResponse | null>(null);
  const [rightTab, setRightTab] = useState<'cart' | 'menu'>('cart');

  const [sessionId, setSessionId] = useState<string | null>(getStoredSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [statusLine, setStatusLine] = useState('');
  const [toast, setToast] = useState<{ msg: string; tone: 'ok' | 'err' } | null>(null);
  const [developerView, setDeveloperView] = useState(false);
  const [headingIndex, setHeadingIndex] = useState<number>(() =>
    Math.floor(Math.random() * ROTATING_HEADINGS.length),
  );
  const [language, setLanguage] = useState<AppLanguage>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = localStorage.getItem('twiggy_lang') as AppLanguage | null;
    return saved && saved in LANGUAGES ? saved : 'en';
  });
  const langCfg = LANGUAGES[language];
  const [trackedOrderIds, setTrackedOrderIds] = useState<string[]>([]);
  const [fullTrackerOrderId, setFullTrackerOrderId] = useState<string | null>(null);
  const [mixedPrompt, setMixedPrompt] = useState<{
    dishId: string;
    dishName: string;
    currentRestaurants: string[];
    incomingRestaurantName: string;
  } | null>(null);

  const chatEndRef = useRef<HTMLDivElement>(null);

  const showToast = useCallback((msg: string, tone: 'ok' | 'err' = 'ok') => {
    setToast({ msg, tone });
    setTimeout(() => setToast(null), 3400);
  }, []);

  const refreshWorkspace = useCallback(async () => {
    try {
      const [cartRes, ordersRes, suggRes] = await Promise.all([
        api.cart(),
        api.orders(),
        api.suggestions(),
      ]);
      setCart(cartRes.cart);
      setOrders(ordersRes.orders);
      setSuggestions(suggRes);
    } catch {
      // Ignore refresh errors
    }
  }, []);

  // Initial load
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.pathname !== '/') {
      window.history.replaceState(null, '', `/${window.location.search}`);
    }
    api.meta().then(setMeta).catch(() => {});
    const token = getStoredToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .me()
      .then((res) => {
        setUser(res.user);
      })
      .catch(() => {
        setStoredToken(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (user) void refreshWorkspace();
  }, [user, refreshWorkspace]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  // Live SSE Order Status Tracking pushed directly into chat cards
  useEffect(() => {
    if (!user || trackedOrderIds.length === 0) return;
    const token = getStoredToken();
    if (!token) return;

    const sources: EventSource[] = [];
    for (const oid of trackedOrderIds) {
      const es = new EventSource(`/api/orders/${encodeURIComponent(oid)}/events?token=${encodeURIComponent(token)}`);
      es.onmessage = (ev) => {
        try {
          const updated = JSON.parse(ev.data) as OrderView;
          setOrders((prev) => {
            const exists = prev.some((o) => o.id === updated.id);
            return exists ? prev.map((o) => (o.id === updated.id ? updated : o)) : [updated, ...prev];
          });
          setMessages((prev) =>
            prev.map((m) => (m.order?.id === updated.id ? { ...m, order: updated } : m)),
          );
          if (updated.status === 'DELIVERED' || updated.status === 'CANCELLED') {
            es.close();
            if (updated.status === 'DELIVERED') {
              setMessages((prev) => {
                const alreadyThanked = prev.some((m) => m.id === `thx_${updated.id}`);
                if (alreadyThanked) return prev;
                return [
                  ...prev,
                  {
                    id: `thx_${updated.id}`,
                    role: 'assistant',
                    content: `Thank you for ordering with Twiggy Genie! Your order **${updated.id}** has been delivered. Need anything else, or would you like to add more items?`,
                    quickActions: [
                      { label: 'Order more items', value: 'Show me something nice' },
                    ],
                  },
                ];
              });
            }
          }
        } catch {
          // Ignore malformed event
        }
      };
      sources.push(es);
    }

    return () => sources.forEach((es) => es.close());
  }, [user, trackedOrderIds]);

  const sendMessage = useCallback(
    async (textOverride?: string) => {
      const text = (textOverride ?? input).trim();
      if (!text || sending || !user) return;
      if (!textOverride) setInput('');
      setSending(true);
      setStatusLine('Connecting to Twiggy MCP...');

      const userMsgId = `u_${Date.now()}`;
      const botMsgId = `a_${Date.now()}`;

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', content: text },
        { id: botMsgId, role: 'assistant', content: '', toolTraces: [], streaming: true },
      ]);

      await streamGenieChat(text, sessionId, {
        onStatus: (msg) => setStatusLine(msg),
        onToolTrace: (trace: ToolTraceEvent) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId ? { ...m, toolTraces: [...(m.toolTraces ?? []), trace] } : m,
            ),
          );
        },
        onDelta: (chunk: string) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === botMsgId ? { ...m, content: m.content + chunk } : m)),
          );
        },
        onPreview: (preview: OrderPreview) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === botMsgId ? { ...m, preview } : m)),
          );
        },
        onOrder: (order: OrderView) => {
          setMessages((prev) =>
            prev.map((m) => (m.id === botMsgId ? { ...m, order } : m)),
          );
          setTrackedOrderIds((prev) => (prev.includes(order.id) ? prev : [...prev, order.id]));
          setOrders((prev) => {
            const exists = prev.some((o) => o.id === order.id);
            return exists ? prev.map((o) => (o.id === order.id ? order : o)) : [order, ...prev];
          });
        },
        onCart: (nextCart: CartSummary) => setCart(nextCart),
        onDone: (payload) => {
          setSessionId(payload.sessionId);
          setStoredSessionId(payload.sessionId);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? {
                    ...m,
                    content: payload.reply,
                    toolTraces: payload.toolTraces,
                    preview: payload.preview,
                    order: payload.order,
                    quickActions: payload.quickActions,
                    options: payload.options,
                    meta: payload.meta,
                    streaming: false,
                  }
                : m,
            ),
          );
          setCart(payload.cart);
          speak(payload.reply);
          void refreshWorkspace();
        },
        onError: (errMsg) => {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === botMsgId
                ? { ...m, content: `Sorry, something went wrong: ${errMsg}`, streaming: false }
                : m,
            ),
          );
        },
      }, language);

      setSending(false);
      setStatusLine('');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [input, sending, user, sessionId, refreshWorkspace, language],
  );

  const voice = useVoice((transcript) => {
    setInput(transcript);
    void sendMessage(transcript);
  }, langCfg.speechLang);
  const speak = voice.speak;

  const handleAuthSuccess = (token: string | null, nextUser: UserProfile) => {
    if (token) {
      setStoredToken(token);
      setStoredSessionId(null);
      setSessionId(null);
      setMessages([]);
    }
    setUser(nextUser);
    setShowProfileModal(false);
    showToast(`Signed in as ${nextUser.name} (${nextUser.diet.toUpperCase()})`);
  };

  const handleLogout = () => {
    setStoredToken(null);
    setStoredSessionId(null);
    setUser(null);
    setMessages([]);
    setCart(null);
    setOrders([]);
    setSessionId(null);
  };

  const handleAddDish = async (dishId: string, allowMixed = false) => {
    try {
      const res = await api.addToCart(dishId, 1, 'add', allowMixed);
      setCart(res.cart);
      setMixedPrompt(null);
      const added = res.cart.items.find((i) => i.dishId === dishId);
      if (added) {
        setMessages((prev) => [
          ...prev,
          {
            id: `add_${Date.now()}`,
            role: 'assistant',
            content: `Added ${added.name} (₹${added.unitPrice}). Anything else?`,
            quickActions: [
              { label: 'Add more', value: 'add more' },
              { label: 'Checkout', value: 'checkout' },
            ],
          },
        ]);
      }
      showToast('Added to cart safely!');
    } catch (err) {
      if (err instanceof ApiError && err.code === 'MIXED_RESTAURANT_CONFIRMATION_REQUIRED' && err.data) {
        const currentRests = ((err.data.currentRestaurants as Array<{ name: string }> | undefined) ?? []).map((r) => r.name);
        setMixedPrompt({
          dishId,
          dishName: String(err.data.dishName ?? dishId),
          currentRestaurants: currentRests,
          incomingRestaurantName: String(err.data.incomingRestaurantName ?? 'another restaurant'),
        });
        return;
      }
      showToast(err instanceof Error ? err.message : 'Blocked by guardrail', 'err');
    }
  };

  const handleUpdateQty = async (dishId: string, qty: number) => {
    try {
      const res = await api.updateCartQty(dishId, qty);
      setCart(res.cart);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed', 'err');
    }
  };

  const handlePreviewFromCart = async () => {
    try {
      const res = await api.previewOrder();
      setMessages((prev) => [
        ...prev,
        {
          id: `pv_${Date.now()}`,
          role: 'assistant',
          content: res.preview.requiresHighValueReconfirmation
            ? `Order preview ready! Total is **₹${res.preview.total}** (above ₹2,000), so I need explicit double confirmation before placing.`
            : `Order preview ready! Review the bill below and confirm to place your order.`,
          preview: res.preview,
        },
      ]);
      showToast('Preview ready — confirmation ID issued!');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Preview failed', 'err');
    }
  };

  const handleConfirmPreview = async (
    preview: OrderPreview,
    paymentMethod: 'COD' | 'UPI' | 'CARD' | 'PLUXEE' = 'COD',
    proofName?: string,
  ) => {
    if (preview.requiresHighValueReconfirmation) {
      // Push through chat confirmation gate for visible double confirmation
      void sendMessage(`Yes, I confirm ₹${preview.total}`);
      return;
    }
    try {
      const res = await api.placeOrder(preview.confirmationId, false, paymentMethod, proofName);
      setTrackedOrderIds((prev) => (prev.includes(res.order.id) ? prev : [...prev, res.order.id]));
      setOrders((prev) => [res.order, ...prev]);
      setMessages((prev) => [
        ...prev,
        {
          id: `ord_${Date.now()}`,
          role: 'assistant',
          content: `Order **${res.order.id}** is **PLACED**! Total **₹${res.order.total}**, ETA ~**${res.order.estimatedEtaMinutes} min**. Live status updates are streaming below.\n\nThank you for ordering with Twiggy Genie! Need anything else, or you can also add more items anytime.`,
          order: res.order,
        },
      ]);
      void refreshWorkspace();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Order failed', 'err');
    }
  };

  const handleAdvanceOrder = async (orderId: string) => {
    try {
      const res = await api.advanceOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setMessages((prev) => prev.map((m) => (m.order?.id === orderId ? { ...m, order: res.order } : m)));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to advance', 'err');
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      const res = await api.cancelOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
      setMessages((prev) => prev.map((m) => (m.order?.id === orderId ? { ...m, order: res.order } : m)));
      showToast(`Order ${orderId} cancelled`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not cancel', 'err');
    }
  };

  if (!authChecked) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#FAF7F2] text-sm font-semibold text-[#6B5E53]">
        Loading Twiggy Genie...
      </div>
    );
  }

  // First page: dedicated Login / Profile page before entering Assistant page
  if (!user && groupModalCode === undefined) {
    return (
      <div className="min-h-screen bg-[#FAF7F2]">
        <AuthModal meta={meta} existingUser={null} onSuccess={handleAuthSuccess} />
      </div>
    );
  }

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#FAF7F2] text-[#1F1915]">
      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] flex max-w-sm items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold shadow-lg ${
            toast.tone === 'err'
              ? 'border-red-200 bg-red-50 text-red-800'
              : 'border-emerald-200 bg-emerald-50 text-emerald-900'
          }`}
        >
          {toast.tone === 'err' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-red-600" />
          ) : (
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
          )}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Main 3-column Workbench */}
      <div className="flex flex-1 overflow-hidden">
        {/* LEFT SIDEBAR */}
        <aside className="hidden w-[276px] shrink-0 flex-col border-r border-[#EAE1D5] bg-[#FCF9F4] lg:flex">
          <div className="flex items-center gap-2.5 border-b border-[#EAE1D5] px-4 py-3.5">
            <GenieLogo size={38} className="shrink-0 shadow-sm rounded-[11px]" />
            <div>
              <div className="text-sm font-extrabold leading-tight tracking-tight text-[#1F1915]">
                Twiggy Genie
              </div>
              <div className="text-[10.5px] font-semibold text-[#8C7F73]">Good food, good mood.</div>
            </div>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto p-3.5">
            {/* Profile Safety Card */}
            {user && (
              <div className="rounded-xl border border-[#EAE1D5] bg-white p-3 shadow-xs">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-xs font-extrabold text-[#1F1915]">{user.name}</div>
                    <div className="text-[10.5px] text-[#7A6E63]">{user.city} · Budget ₹{user.budget}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowProfileModal(true)}
                    className="rounded-lg p-1 text-[#7A6E63] hover:bg-[#FAF6F0] hover:text-[#1F1915]"
                    title="Edit Profile"
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-800">
                    {user.diet}
                  </span>
                  {user.allergens.map((a) => (
                    <span
                      key={a}
                      className="rounded-full bg-red-100 px-2 py-0.5 text-[10px] font-bold capitalize text-red-700"
                    >
                      No {a.replace('_', ' ')}
                    </span>
                  ))}
                  {user.allergens.length === 0 && (
                    <span className="rounded-full bg-[#F4EFE7] px-2 py-0.5 text-[10px] font-semibold text-[#7A6E63]">
                      No allergens set
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Weather & Time-of-day Suggestion */}
            {suggestions && (
              <div className="rounded-xl border border-[#EAE1D5] bg-gradient-to-br from-[#FFF8F3] to-white p-3">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#C2410C]">
                  <CloudSun className="h-3.5 w-3.5" />
                  {suggestions.headline}
                </div>
                <button
                  type="button"
                  onClick={() => void sendMessage(`Suggest ${suggestions.promptSuggestion} under ₹${user?.budget ?? 400}`)}
                  className="mt-1.5 block w-full rounded-lg border border-[#F0DFD3] bg-white px-2.5 py-2 text-left text-[11px] font-medium text-[#3B312B] transition hover:border-[#E0531F]"
                >
                  Try: <span className="font-bold text-[#C2410C]">{suggestions.promptSuggestion}</span>
                </button>
                {suggestions.usual && (
                  <button
                    type="button"
                    onClick={() => void sendMessage(suggestions.usual!.prompt)}
                    className="mt-1.5 block w-full rounded-lg bg-[#FFF1EA] px-2.5 py-1.5 text-left text-[10.5px] font-semibold text-[#9A3412] hover:bg-[#FFE3D5]"
                  >
                    Your usual: {suggestions.usual.name} (₹{suggestions.usual.price})
                  </button>
                )}
              </div>
            )}

            {/* Actions */}
            <div className="space-y-1.5">
              <button
                type="button"
                onClick={() => setShowMcpModal(true)}
                className="flex w-full items-center gap-2 rounded-xl border border-[#EAE1D5] bg-white px-3 py-2 text-xs font-bold text-[#3B312B] transition hover:border-[#E0531F]"
              >
                <Terminal className="h-3.5 w-3.5 text-[#E0531F]" />
                Connect Claude / Cursor (MCP)
              </button>
              <button
                type="button"
                onClick={() => setGroupModalCode(null)}
                className="flex w-full items-center gap-2 rounded-xl border border-[#EAE1D5] bg-white px-3 py-2 text-xs font-bold text-[#3B312B] transition hover:border-[#E0531F]"
              >
                <Users className="h-3.5 w-3.5 text-[#E0531F]" />
                Start Group Order Link
              </button>
            </div>

            {/* Order History */}
            <div>
              <div className="mb-1.5 flex items-center gap-1.5 px-1 text-[10.5px] font-bold uppercase tracking-wide text-[#8C7F73]">
                <History className="h-3 w-3" />
                Recent Orders ({orders.length})
              </div>
              {orders.length === 0 ? (
                <div className="rounded-lg border border-dashed border-[#DDD3C5] px-3 py-3 text-center text-[11px] text-[#9D9084]">
                  No orders yet
                </div>
              ) : (
                <div className="space-y-1.5">
                  {orders.slice(0, 5).map((ord) => (
                    <button
                      key={ord.id}
                      type="button"
                      onClick={() => {
                        setTrackedOrderIds((prev) => (prev.includes(ord.id) ? prev : [...prev, ord.id]));
                        setFullTrackerOrderId(ord.id);
                        setMessages((prev) => [
                          ...prev,
                          {
                            id: `trk_${Date.now()}`,
                            role: 'assistant',
                            content: `Live tracker for **${ord.id}** (${ord.restaurantNames.join(', ')}):\n\nThank you for ordering with Twiggy Genie! Need anything else, or would you like to add more items?`,
                            order: ord,
                          },
                        ]);
                      }}
                      className="block w-full rounded-lg border border-[#EAE1D5] bg-white px-2.5 py-2 text-left text-[11px] transition hover:border-[#CFC2B2]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold text-[#1F1915]">{ord.id}</span>
                        <span className="font-mono font-semibold text-[#C2410C]">₹{ord.total}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[10px] text-[#7A6E63]">
                        {ord.status.replace(/_/g, ' ')} · {ord.restaurantNames.join(', ')}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#EAE1D5] px-3.5 py-2.5 text-[10.5px]">
            <div className="flex items-center gap-1.5 font-semibold text-[#6B5E53]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {meta?.llm.provider === 'fallback'
                ? 'MCP Planner Active'
                : `LLM: ${meta?.llm.provider ?? '...'}`}
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 font-semibold text-[#8C7F73] hover:text-red-600"
            >
              <LogOut className="h-3 w-3" />
              Switch
            </button>
          </div>
        </aside>

        {/* CENTER: GENIE STREAMING CHAT */}
        <main className="flex min-w-0 flex-1 flex-col bg-[#FAF7F2]">
          <header className="flex items-center justify-between border-b border-[#EAE1D5] bg-white/80 px-4 py-2.5 backdrop-blur-sm">
            <div className="flex items-center gap-2">
              <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FFF1EA] text-[#E0531F]">
                <Bot className="h-4 w-4" />
              </div>
              <div>
                <h1 className="text-xs font-extrabold text-[#1F1915]">{ROTATING_HEADINGS[headingIndex]}</h1>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              <div className="relative flex items-center rounded-lg border border-[#EAE1D5] bg-white px-2 py-1 text-[11px] font-semibold text-[#4E433A]">
                <Globe className="mr-1 h-3.5 w-3.5 shrink-0 text-[#E0531F]" />
                <select
                  aria-label="Language"
                  value={language}
                  onChange={(e) => {
                    const next = e.target.value as AppLanguage;
                    setLanguage(next);
                    localStorage.setItem('twiggy_lang', next);
                  }}
                  className="bg-transparent pr-1 text-[11px] font-semibold outline-none"
                >
                  {LANGUAGE_LIST.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label} ({l.cityHint})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={() => setDeveloperView((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                  developerView
                    ? 'border-[#1F1915] bg-[#1F1915] text-[#FAF7F2]'
                    : 'border-[#EAE1D5] bg-white text-[#5E5247] hover:border-[#C2B6A6]'
                }`}
                title="Show or hide raw JSON tool payloads"
              >
                <Code2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Developer view</span>
              </button>
              <button
                type="button"
                onClick={() => voice.setTtsEnabled((v) => !v)}
                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                  voice.ttsEnabled
                    ? 'border-[#E0531F] bg-[#FFF1EA] text-[#C2410C]'
                    : 'border-[#EAE1D5] bg-white text-[#7A6E63] hover:text-[#1F1915]'
                }`}
                title="Toggle voice replies (TTS)"
              >
                {voice.ttsEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => setShowMcpModal(true)}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAE1D5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#4E433A] hover:border-[#E0531F] lg:hidden"
              >
                <Terminal className="h-3 w-3 text-[#E0531F]" />
                MCP
              </button>
              <button
                type="button"
                onClick={() => {
                  setStoredSessionId(null);
                  setSessionId(null);
                  setMessages([]);
                  setHeadingIndex((prev) => pickNextHeadingIndex(prev));
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-[#EAE1D5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5E5247] hover:bg-[#FAF6F0]"
              >
                <RotateCcw className="h-3 w-3" />
                New Chat
              </button>
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-5">
            <div className="mx-auto max-w-2xl space-y-5">
              {messages.length === 0 && (
                <div className="py-8 text-center">
                  <div className="mx-auto mb-3 flex justify-center">
                    <GenieLogo size={64} className="rounded-2xl shadow-lg shadow-[#E0531F]/20" />
                  </div>
                  <h2 className="text-2xl font-extrabold tracking-tight text-[#1F1915]">
                    {ROTATING_HEADINGS[headingIndex]}
                  </h2>
                  <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-[#6B5E53]">
                    {langCfg.subtitle}
                  </p>
                  <div className="mx-auto mt-5 grid max-w-xl gap-2 sm:grid-cols-2">
                    {langCfg.samplePrompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => void sendMessage(p)}
                        className="rounded-xl border border-[#EAE1D5] bg-white px-3.5 py-2.5 text-left text-xs font-medium text-[#3B312B] shadow-2xs transition hover:border-[#E0531F] hover:bg-[#FFFBF8]"
                      >
                        “{p}”
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {messages.map((msg) => (
                <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  {msg.role === 'user' ? (
                    <div className="max-w-[82%] rounded-2xl rounded-br-sm bg-[#1F1915] px-4 py-2.5 text-[13px] leading-relaxed text-[#FAF7F2] shadow-xs">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full max-w-[92%]">
                      {msg.toolTraces && msg.toolTraces.length > 0 && (
                        <ToolTraceList traces={msg.toolTraces} developerView={developerView} />
                      )}

                      <div className="rounded-2xl rounded-tl-sm border border-[#EAE1D5] bg-white px-4 py-3 text-[13px] leading-relaxed text-[#2C241E] shadow-xs">
                        {msg.content ? (
                          <div className="space-y-1 whitespace-pre-wrap">
                            {msg.content.split('\n').map((line, idx) => (
                              <div key={idx}>{renderInlineMarkdown(line)}</div>
                            ))}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-xs text-[#8C7F73]">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#E0531F]" />
                            {statusLine || 'Working...'}
                          </span>
                        )}

                        {msg.options && msg.options.length > 0 && !msg.streaming && (
                          <div className="mt-3 space-y-1.5">
                            {msg.options.map((opt) => (
                              <div
                                key={`${opt.index}-${opt.dishId}`}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#EAE1D5] bg-[#FCF9F4] px-3 py-2 transition hover:border-[#E0531F]/60 hover:bg-[#FFF8F3]"
                              >
                                <div className="flex min-w-0 items-center gap-2.5">
                                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#FFF1EA] font-mono text-[11px] font-bold text-[#C2410C]">
                                    {opt.index}
                                  </span>
                                  <div className="min-w-0">
                                    <div className="truncate text-xs font-bold text-[#1F1915]">{opt.dishName}</div>
                                    <div className="truncate text-[10.5px] text-[#7A6E63]">
                                      {opt.restaurantName} · ₹{opt.price} · ~{opt.etaMinutes} min
                                    </div>
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={sending}
                                  onClick={() => void sendMessage(String(opt.index))}
                                  className="shrink-0 rounded-lg bg-[#E0531F] px-3 py-1.5 text-[11px] font-bold text-white shadow-xs transition hover:bg-[#C64516] disabled:opacity-50"
                                >
                                  + Add
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.quickActions && msg.quickActions.length > 0 && !msg.streaming && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {msg.quickActions.map((act) => (
                              <button
                                key={act.value}
                                type="button"
                                onClick={() => void sendMessage(act.value)}
                                disabled={sending}
                                className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition disabled:opacity-50 ${
                                  act.value === 'checkout'
                                    ? 'bg-[#E0531F] text-white hover:bg-[#C64516]'
                                    : 'border border-[#E2D8CB] bg-[#FAF6F0] text-[#3B312B] hover:border-[#E0531F] hover:bg-[#FFF1EA]'
                                }`}
                              >
                                {act.label}
                              </button>
                            ))}
                          </div>
                        )}

                        {msg.preview && (
                          <PaymentSelectorCard
                            preview={msg.preview}
                            onConfirm={(method, proofName) => void handleConfirmPreview(msg.preview!, method, proofName)}
                          />
                        )}

                        {msg.order && (
                          <OrderTrackerCard
                            order={msg.order}
                            onAdvance={handleAdvanceOrder}
                            onCancel={handleCancelOrder}
                            onOpenFullTracker={(id) => {
                              setTrackedOrderIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
                              setFullTrackerOrderId(id);
                            }}
                          />
                        )}
                      </div>

                      {msg.meta && !msg.streaming && (
                        <div className="mt-1 flex items-center gap-2 px-1 font-mono text-[10px] text-[#9D9084]">
                          <span>{msg.meta.toolCalls ?? 0} tool calls</span>
                          <span>·</span>
                          <span>{msg.meta.latencyMs ?? 0}ms</span>
                          {typeof msg.meta.estimatedCostUsd === 'number' && msg.meta.estimatedCostUsd > 0 && (
                            <>
                              <span>·</span>
                              <span>${msg.meta.estimatedCostUsd.toFixed(5)}</span>
                            </>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>
          </div>

          {/* Composer */}
          <div className="border-t border-[#EAE1D5] bg-white px-4 py-3">
            {(voice.listening || voice.speaking || voice.error) && (
              <div className="mx-auto mb-2 max-w-2xl">
                {voice.listening && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-red-600" />
                      Listening ({langCfg.speechLang})…
                      {voice.interimText && <span className="font-normal italic text-red-900">“{voice.interimText}”</span>}
                    </span>
                    <button
                      type="button"
                      onClick={voice.stopAll}
                      className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-red-700 border border-red-200"
                    >
                      Stop
                    </button>
                  </div>
                )}
                {!voice.listening && voice.speaking && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F0DFD3] bg-[#FFF8F3] px-3 py-1.5 text-xs font-semibold text-[#C2410C]">
                    <span>Speaking reply…</span>
                    <button
                      type="button"
                      onClick={voice.stopAll}
                      className="rounded bg-white px-2 py-0.5 text-[10px] font-bold text-[#C2410C] border border-[#F0DFD3]"
                    >
                      Stop
                    </button>
                  </div>
                )}
                {voice.error && (
                  <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs text-amber-900">
                    <span>{voice.error}</span>
                    <button
                      type="button"
                      onClick={voice.clearError}
                      className="shrink-0 font-bold text-amber-800 hover:underline"
                    >
                      Dismiss
                    </button>
                  </div>
                )}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage();
              }}
              className="mx-auto flex max-w-2xl items-center gap-2 rounded-2xl border border-[#DFD5C8] bg-[#FAF7F2] p-1.5 pl-3 focus-within:border-[#E0531F] focus-within:bg-white"
            >
              <button
                type="button"
                onClick={() => void voice.toggleListening()}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
                  voice.listening || voice.speaking
                    ? 'animate-pulse bg-red-600 text-white'
                    : 'text-[#6B5E53] hover:bg-[#EFE8DD] hover:text-[#1F1915]'
                }`}
                title={
                  voice.listening || voice.speaking
                    ? 'Tap to stop listening and speaking immediately'
                    : `Tap to speak (${langCfg.speechLang})`
                }
              >
                {voice.listening || voice.speaking ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={langCfg.placeholder}
                disabled={sending}
                className="min-w-0 flex-1 bg-transparent py-2 text-sm outline-none placeholder:text-[#9D9084]"
              />
              <button
                type="submit"
                disabled={sending || !input.trim()}
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#E0531F] text-white transition hover:bg-[#C64516] disabled:opacity-40"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>
        </main>

        {/* RIGHT PANEL: LIVE CART & EXPLORE MENU */}
        <aside className="hidden w-[340px] shrink-0 flex-col border-l border-[#EAE1D5] bg-[#FCF9F4] md:flex">
          <div className="grid grid-cols-2 border-b border-[#EAE1D5] bg-white p-1.5 text-xs font-bold">
            <button
              type="button"
              onClick={() => setRightTab('cart')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                rightTab === 'cart' ? 'bg-[#FFF1EA] text-[#C2410C]' : 'text-[#7A6E63] hover:text-[#1F1915]'
              }`}
            >
              <ShoppingBag className="h-3.5 w-3.5" />
              {langCfg.cartTab} ({cart?.itemCount ?? 0})
            </button>
            <button
              type="button"
              onClick={() => setRightTab('menu')}
              className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition ${
                rightTab === 'menu' ? 'bg-[#FFF1EA] text-[#C2410C]' : 'text-[#7A6E63] hover:text-[#1F1915]'
              }`}
            >
              <Store className="h-3.5 w-3.5" />
              {langCfg.exploreTab}
            </button>
          </div>

          <div className="flex-1 overflow-hidden">
            {rightTab === 'cart' ? (
              <CartPanel
                cart={cart}
                onUpdateQty={handleUpdateQty}
                onRemove={(id) => void api.removeCartItem(id).then((r) => setCart(r.cart))}
                onClear={() => void api.clearCart().then((r) => setCart(r.cart))}
                onPreview={() => void handlePreviewFromCart()}
              />
            ) : (
              <MenuBrowser
                city={user?.city ?? 'Bengaluru'}
                onAddDish={handleAddDish}
                onToast={showToast}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Modals */}
      {(!user || showProfileModal) && (
        <AuthModal
          meta={meta}
          existingUser={showProfileModal ? user : null}
          onSuccess={handleAuthSuccess}
          onClose={user ? () => setShowProfileModal(false) : undefined}
        />
      )}
      {showMcpModal && (
        <McpConnectModal
          publicBaseUrl={meta?.publicBaseUrl ?? 'http://localhost:3000'}
          onClose={() => setShowMcpModal(false)}
        />
      )}
      {fullTrackerOrderId && orders.find((o) => o.id === fullTrackerOrderId) && (
        <TrackOrderModal
          order={orders.find((o) => o.id === fullTrackerOrderId)!}
          onClose={() => setFullTrackerOrderId(null)}
          onAdvance={handleAdvanceOrder}
          onCancel={handleCancelOrder}
        />
      )}
      {groupModalCode !== undefined && (
        <GroupOrderModal
          user={user}
          initialCode={groupModalCode}
          onLoadedToCart={() => {
            void refreshWorkspace();
            setRightTab('cart');
            showToast('Group order loaded into your cart!');
          }}
          onClose={() => setGroupModalCode(undefined)}
        />
      )}
      {mixedPrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DDD0] bg-white p-5 shadow-2xl">
            <h3 className="text-sm font-extrabold text-[#1F1915]">Mix items from multiple restaurants?</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6B5E53]">
              Your cart currently has items from <strong>{mixedPrompt.currentRestaurants.join(', ')}</strong>. Adding{' '}
              <strong>{mixedPrompt.dishName}</strong> from <strong>{mixedPrompt.incomingRestaurantName}</strong> will
              combine two kitchens in one order.
            </p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setMixedPrompt(null)}
                className="rounded-lg border border-[#DED5C8] px-3 py-1.5 text-xs font-semibold text-[#5E5247] hover:bg-[#FAF6F0]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await api.clearCart();
                  await handleAddDish(mixedPrompt.dishId, true);
                }}
                className="rounded-lg border border-[#E0531F] px-3 py-1.5 text-xs font-bold text-[#C2410C] hover:bg-[#FFF1EA]"
              >
                Replace Cart
              </button>
              <button
                type="button"
                onClick={() => void handleAddDish(mixedPrompt.dishId, true)}
                className="rounded-lg bg-[#E0531F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#C64516]"
              >
                Keep Both
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
