import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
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
import {
  LANGUAGES,
  PRIMARY_LANGUAGE_CODES,
  t as translateKey,
  toPrimaryLanguage,
  type AiResponseLanguage,
  type AppLanguage,
  type VoicePreferenceLanguage,
} from '../i18n';
import type { PrimaryLanguage } from '../i18n/translations';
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

function pickNextHeadingIndex(prevIndex: number, total: number): number {
  if (total <= 1) return 0;
  let next = Math.floor(Math.random() * (total - 1));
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
  /** Application UI Language (7 modes). Also aliased as `language` for backward compatibility. */
  uiLanguage: PrimaryLanguage;
  setUiLanguage: (lang: PrimaryLanguage) => void;
  language: AppLanguage;
  setLanguage: (lang: AppLanguage) => void;
  /** Independent AI conversation response language ('auto' or specific language). */
  aiLanguage: AiResponseLanguage;
  setAiLanguage: (lang: AiResponseLanguage) => void;
  /** Independent Voice STT/TTS language ('auto' follows AI/UI language, or specific language). */
  voiceLanguage: VoicePreferenceLanguage;
  setVoiceLanguage: (lang: VoicePreferenceLanguage) => void;
  effectiveVoiceLang: PrimaryLanguage;
  pendingVoiceDraft: string;
  clearPendingVoiceDraft: () => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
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
  const { user, meta } = useAuth();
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
  const [pendingVoiceDraft, setPendingVoiceDraft] = useState('');
  const [headingIndex, setHeadingIndex] = useState<number>(() =>
    Math.floor(Math.random() * ROTATING_HEADINGS.length),
  );

  // 1. Independent UI Language
  const [uiLanguage, setUiLanguageState] = useState<PrimaryLanguage>(() => {
    if (typeof window === 'undefined') return 'en';
    const saved = (localStorage.getItem('twiggy_ui_lang') ?? localStorage.getItem('twiggy_lang')) as string | null;
    return saved && (PRIMARY_LANGUAGE_CODES as string[]).includes(saved) ? (saved as PrimaryLanguage) : 'en';
  });

  // 2. Independent AI Response Language ('auto' detects from message without changing UI language)
  const [aiLanguage, setAiLanguageState] = useState<AiResponseLanguage>(() => {
    if (typeof window === 'undefined') return 'auto';
    const saved = localStorage.getItem('twiggy_ai_lang');
    if (saved === 'auto') return 'auto';
    return saved && (PRIMARY_LANGUAGE_CODES as string[]).includes(saved) ? (saved as PrimaryLanguage) : 'auto';
  });

  // 3. Independent Voice Input/Output Language
  const [voiceLanguage, setVoiceLanguageState] = useState<VoicePreferenceLanguage>(() => {
    if (typeof window === 'undefined') return 'auto';
    const saved = localStorage.getItem('twiggy_voice_lang');
    if (saved === 'auto') return 'auto';
    return saved && (PRIMARY_LANGUAGE_CODES as string[]).includes(saved) ? (saved as PrimaryLanguage) : 'auto';
  });

  const setUiLanguage = useCallback((next: PrimaryLanguage) => {
    const normalized = toPrimaryLanguage(next);
    setUiLanguageState(normalized);
    // Keep AI reply language & voice language in sync immediately when user changes language selector
    setAiLanguageState(normalized);
    setVoiceLanguageState(normalized);
    if (typeof window !== 'undefined') {
      localStorage.setItem('twiggy_ui_lang', normalized);
      localStorage.setItem('twiggy_lang', normalized);
      localStorage.setItem('twiggy_ai_lang', normalized);
      localStorage.setItem('twiggy_voice_lang', normalized);
      document.documentElement.lang = normalized === 'hinglish' ? 'en-IN' : normalized;
    }
    // If Sound (TTS) is currently ON, immediately speak a short confirmation in the newly selected language
    if (typeof window !== 'undefined' && localStorage.getItem('twiggy_tts_enabled') === '1') {
      const greeting = translateKey(normalized, 'assistant.welcomeMessage');
      setTimeout(() => {
        speakMessageRef.current(null, greeting, true, normalized);
      }, 60);
    }
  }, []);

  const setLanguage = useCallback(
    (next: AppLanguage) => {
      setUiLanguage(toPrimaryLanguage(next));
    },
    [setUiLanguage],
  );

  const setAiLanguage = useCallback((next: AiResponseLanguage) => {
    setAiLanguageState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('twiggy_ai_lang', next);
    }
  }, []);

  const setVoiceLanguage = useCallback((next: VoicePreferenceLanguage) => {
    setVoiceLanguageState(next);
    if (typeof window !== 'undefined') {
      localStorage.setItem('twiggy_voice_lang', next);
    }
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = uiLanguage === 'hinglish' ? 'en-IN' : uiLanguage;
    }
  }, [uiLanguage]);

  const effectiveVoiceLang: PrimaryLanguage = useMemo(() => {
    if (voiceLanguage !== 'auto') return voiceLanguage;
    if (aiLanguage !== 'auto') return aiLanguage;
    return uiLanguage;
  }, [voiceLanguage, aiLanguage, uiLanguage]);

  const t = useCallback(
    (key: string, vars?: Record<string, string | number>) => translateKey(uiLanguage, key, vars),
    [uiLanguage],
  );

  const clearPendingVoiceDraft = useCallback(() => setPendingVoiceDraft(''), []);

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
                    content: `${translateKey(uiLanguage, 'tracking.deliveredThanks')} (**${updated.id}**)`,
                    createdAt: new Date().toISOString(),
                    quickActions: [
                      {
                        label: translateKey(uiLanguage, 'tracking.orderMoreItems'),
                        value: 'Add more items',
                      },
                    ],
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
  }, [user, trackedOrderIds, uiLanguage]);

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
      setStatusLine(translateKey(uiLanguage, 'assistant.connectingMcp'));

      const userMsgId = `u_${Date.now()}`;
      const botMsgId = `a_${Date.now()}`;
      const nowIso = new Date().toISOString();

      setMessages((prev) => [
        ...prev,
        { id: userMsgId, role: 'user', content: text, createdAt: nowIso },
        { id: botMsgId, role: 'assistant', content: '', createdAt: nowIso, toolTraces: [], streaming: true },
      ]);

      const preferredHint = aiLanguage === 'auto' ? uiLanguage : aiLanguage;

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
            speakMessageRef.current(botMsgId, payload.reply, false);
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
        preferredHint,
        aiLanguage,
      );

      setSending(false);
      setStatusLine('');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [sending, user, sessionId, uiLanguage, aiLanguage, trackOrderId, setCartDirectly, refreshOrdersAndSuggestions],
  );

  const voice = useVoice(
    (transcript, metaInfo) => {
      if (metaInfo.editBeforeSend) {
        setPendingVoiceDraft(transcript);
      } else {
        void sendMessage(transcript);
      }
    },
    effectiveVoiceLang,
    Boolean(meta?.voice?.serverStt),
  );
  const speakMessageRef = useRef(voice.speakMessage);
  speakMessageRef.current = voice.speakMessage;

  const localizedHeadings = useMemo(() => {
    const cfgHeadings = LANGUAGES[uiLanguage]?.headings;
    return cfgHeadings && cfgHeadings.length > 0 ? cfgHeadings : ROTATING_HEADINGS;
  }, [uiLanguage]);

  const startNewChat = useCallback(() => {
    setStoredSessionId(null);
    setSessionId(null);
    setMessages([]);
    setHeadingIndex((prev) => pickNextHeadingIndex(prev, localizedHeadings.length));
  }, [localizedHeadings.length]);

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
          content: `${translateKey(uiLanguage, 'checkout.placedWith', {
            id: `**${res.order.id}**`,
            restaurants: res.order.restaurantNames.join(', '),
          })} **₹${res.order.total}** · ~**${res.order.estimatedEtaMinutes} ${translateKey(uiLanguage, 'common.min')}**.\n\n${translateKey(uiLanguage, 'tracking.deliveredThanks')}`,
          order: res.order,
        });
        await Promise.all([refreshCart(), refreshOrdersAndSuggestions()]);
        showToast(`${res.order.id} — ${translateKey(uiLanguage, 'checkout.confirmedBadge')}`, 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Order failed', 'error');
      }
    },
    [sendMessage, trackOrderId, appendAssistantMessage, uiLanguage, refreshCart, refreshOrdersAndSuggestions, showToast],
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
        showToast(`${orderId} — ${translateKey(uiLanguage, 'status.CANCELLED')}`, 'info');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not cancel order', 'error');
      }
    },
    [showToast, uiLanguage],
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
        uiLanguage,
        setUiLanguage,
        language: uiLanguage,
        setLanguage,
        aiLanguage,
        setAiLanguage,
        voiceLanguage,
        setVoiceLanguage,
        effectiveVoiceLang,
        pendingVoiceDraft,
        clearPendingVoiceDraft,
        t,
        heading: localizedHeadings[headingIndex % localizedHeadings.length],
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

export function useI18n() {
  const {
    uiLanguage,
    setUiLanguage,
    aiLanguage,
    setAiLanguage,
    voiceLanguage,
    setVoiceLanguage,
    effectiveVoiceLang,
    t,
  } = useChat();
  return {
    uiLanguage,
    setUiLanguage,
    aiLanguage,
    setAiLanguage,
    voiceLanguage,
    setVoiceLanguage,
    effectiveVoiceLang,
    t,
  };
}
