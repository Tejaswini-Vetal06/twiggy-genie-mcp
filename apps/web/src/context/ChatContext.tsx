import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import {
  api,
  getStoredSessionId,
  getStoredToken,
  setStoredSessionId,
  streamGenieChat,
} from '../api';
import { useVoice } from '../hooks/useVoice';
import { LANGUAGES, type AppLanguage } from '../i18n';
import type {
  CartSummary,
  ChatMessage,
  OrderPreview,
  OrderView,
  PaymentMethod,
  SuggestionsResponse,
  ToolTraceEvent,
} from '../types';
import { useAuth } from './AuthContext';
import { useCart } from './CartContext';
import { useToast } from './ToastContext';

export const ROTATING_HEADINGS = [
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

interface ChatContextValue {
  sessionId: string | null;
  messages: ChatMessage[];
  sending: boolean;
  statusLine: string;
  developerView: boolean;
  setDeveloperView: (val: boolean | ((prev: boolean) => boolean)) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  heading: string;
  orders: OrderView[];
  suggestions: SuggestionsResponse | null;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  sendMessage: (text: string) => Promise<void>;
  startNewChat: () => void;
  refreshOrdersAndSuggestions: () => Promise<void>;
  appendAssistantMessage: (msg: Omit<ChatMessage, 'id' | 'role'>) => void;
  confirmPreviewInChat: (preview: OrderPreview, method?: PaymentMethod, proofName?: string) => Promise<void>;
  advanceOrder: (orderId: string) => Promise<void>;
  cancelOrder: (orderId: string) => Promise<void>;
  trackOrderId: (orderId: string) => void;
  voice: ReturnType<typeof useVoice>;
}

const ChatContext = createContext<ChatContextValue | null>(null);

export function ChatProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { setCartDirectly, refreshCart } = useCart();
  const { showToast } = useToast();

  const [sessionId, setSessionId] = useState<string | null>(getStoredSessionId());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [sending, setSending] = useState(false);
  const [statusLine, setStatusLine] = useState('');
  const [developerView, setDeveloperView] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [orders, setOrders] = useState<OrderView[]>([]);
  const [suggestions, setSuggestions] = useState<SuggestionsResponse | null>(null);
  const [trackedOrderIds, setTrackedOrderIds] = useState<string[]>([]);
  const [headingIndex, setHeadingIndex] = useState<number>(() =>
    Math.floor(Math.random() * ROTATING_HEADINGS.length),
  );
  const [language, setLanguageState] = useState<AppLanguage>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = localStorage.getItem('twiggy_lang') as AppLanguage | null;
    return saved && saved in LANGUAGES ? saved : 'en';
  });

  const setLanguage = useCallback((next: AppLanguage) => {
    setLanguageState(next);
    localStorage.setItem('twiggy_lang', next);
  }, []);

  const refreshOrdersAndSuggestions = useCallback(async () => {
    if (!user) return;
    try {
      const [ordersRes, suggRes] = await Promise.all([api.orders(), api.suggestions()]);
      setOrders(ordersRes.orders);
      setSuggestions(suggRes);
    } catch {
      // Ignore transient errors
    }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setMessages([]);
      setOrders([]);
      setSuggestions(null);
      setSessionId(null);
      setTrackedOrderIds([]);
      return;
    }
    void refreshOrdersAndSuggestions();
  }, [user, refreshOrdersAndSuggestions]);

  // Live SSE Order Status Tracking
  useEffect(() => {
    if (!user || trackedOrderIds.length === 0) return;
    const token = getStoredToken();
    if (!token) return;

    const sources: EventSource[] = [];
    for (const oid of trackedOrderIds) {
      const es = new EventSource(
        `/api/orders/${encodeURIComponent(oid)}/events?token=${encodeURIComponent(token)}`,
      );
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
                if (prev.some((m) => m.id === `thx_${updated.id}`)) return prev;
                return [
                  ...prev,
                  {
                    id: `thx_${updated.id}`,
                    role: 'assistant',
                    content: `Thank you for ordering with Twiggy Genie! Your order **${updated.id}** has been delivered. Need anything else, or would you like to add more items?`,
                    createdAt: new Date().toISOString(),
                    quickActions: [{ label: 'Order more items', value: 'Add more items' }],
                  },
                ];
              });
            }
          }
        } catch {
          // Ignore malformed frame
        }
      };
      sources.push(es);
    }

    return () => sources.forEach((es) => es.close());
  }, [user, trackedOrderIds]);

  const trackOrderId = useCallback((orderId: string) => {
    setTrackedOrderIds((prev) => (prev.includes(orderId) ? prev : [...prev, orderId]));
  }, []);

  const appendAssistantMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'role'>) => {
    setMessages((prev) => [
      ...prev,
      {
        id: `ast_${Date.now()}`,
        role: 'assistant',
        createdAt: new Date().toISOString(),
        ...msg,
      },
    ]);
  }, []);

  const sendMessage = useCallback(
    async (rawText: string) => {
      const text = rawText.trim();
      if (!text || sending || !user) return;
      setSending(true);
      setStatusLine('Connecting to Twiggy MCP...');

      const userMsgId = `u_${Date.now()}`;
      const botMsgId = `a_${Date.now()}`;
      const nowIso = new Date().toISOString();

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', content: text, createdAt: nowIso },
        { id: botMsgId, role: 'assistant', content: '', createdAt: nowIso, toolTraces: [], streaming: true },
      ]);

      await streamGenieChat(
        text,
        sessionId,
        {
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
            trackOrderId(order.id);
            setOrders((prev) => {
              const exists = prev.some((o) => o.id === order.id);
              return exists ? prev.map((o) => (o.id === order.id ? order : o)) : [order, ...prev];
            });
          },
          onCart: (nextCart: CartSummary) => setCartDirectly(nextCart),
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
            setCartDirectly(payload.cart);
            speak(payload.reply);
            void refreshOrdersAndSuggestions();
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
        },
        language,
      );

      setSending(false);
      setStatusLine('');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sending, user, sessionId, language, trackOrderId, setCartDirectly, refreshOrdersAndSuggestions],
  );

  const langCfg = LANGUAGES[language];
  const voice = useVoice((transcript) => {
    void sendMessage(transcript);
  }, langCfg.speechLang);
  const speak = voice.speak;

  const startNewChat = useCallback(() => {
    setStoredSessionId(null);
    setSessionId(null);
    setMessages([]);
    setHeadingIndex((prev) => pickNextHeadingIndex(prev));
  }, []);

  const confirmPreviewInChat = useCallback(
    async (preview: OrderPreview, paymentMethod: PaymentMethod = 'COD', proofName?: string) => {
      if (preview.requiresHighValueReconfirmation) {
        await sendMessage(`Yes, I confirm ₹${preview.total} via ${paymentMethod}${proofName ? ` (${proofName})` : ''}`);
        return;
      }
      try {
        const res = await api.placeOrder(preview.confirmationId, false, paymentMethod, proofName);
        trackOrderId(res.order.id);
        setOrders((prev) => [res.order, ...prev]);
        appendAssistantMessage({
          content: `Order **${res.order.id}** is **PLACED**! Total **₹${res.order.total}**, ETA ~**${res.order.estimatedEtaMinutes} min**. Live status updates are streaming below.\n\nThank you for ordering with Twiggy Genie! Need anything else, or you can also add more items anytime.`,
          order: res.order,
        });
        await Promise.all([refreshCart(), refreshOrdersAndSuggestions()]);
        showToast(`Order ${res.order.id} placed!`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Order failed', 'error');
      }
    },
    [sendMessage, trackOrderId, appendAssistantMessage, refreshCart, refreshOrdersAndSuggestions, showToast],
  );

  const advanceOrder = useCallback(
    async (orderId: string) => {
      try {
        const res = await api.advanceOrder(orderId);
        setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
        setMessages((prev) => prev.map((m) => (m.order?.id === orderId ? { ...m, order: res.order } : m)));
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Failed to advance order', 'error');
      }
    },
    [showToast],
  );

  const cancelOrder = useCallback(
    async (orderId: string) => {
      try {
        const res = await api.cancelOrder(orderId);
        setOrders((prev) => prev.map((o) => (o.id === orderId ? res.order : o)));
        setMessages((prev) => prev.map((m) => (m.order?.id === orderId ? { ...m, order: res.order } : m)));
        showToast(`Order ${orderId} cancelled`, 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not cancel order', 'error');
      }
    },
    [showToast],
  );

  return (
    <ChatContext.Provider
      value={{
        sessionId,
        messages,
        sending,
        statusLine,
        developerView,
        setDeveloperView,
        language,
        setLanguage,
        heading: ROTATING_HEADINGS[headingIndex],
        orders,
        suggestions,
        drawerOpen,
        setDrawerOpen,
        sendMessage,
        startNewChat,
        refreshOrdersAndSuggestions,
        appendAssistantMessage,
        confirmPreviewInChat,
        advanceOrder,
        cancelOrder,
        trackOrderId,
        voice,
      }}
    >
      {children}
    </ChatContext.Provider>
  );
}

export function useChat(): ChatContextValue {
  const ctx = useContext(ChatContext);
  if (!ctx) throw new Error('useChat must be used within ChatProvider');
  return ctx;
}
