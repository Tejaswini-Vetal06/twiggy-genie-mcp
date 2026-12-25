import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Cloud,
  CloudRain,
  Code2,
  Coins,
  History,
  Leaf,
  Lock,
  MessageSquare,
  Mic,
  MicOff,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { GenieLogo } from '../components/GenieLogo';
import { OrderTrackerCard } from '../components/OrderTrackerCard';
import { PaymentSelectorCard } from '../components/PaymentSelectorCard';
import { ToolTraceList } from '../components/ToolTrace';
import { Badge, Button, Card, FoodImage, GenieMascot, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useChat } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import {
  LANGUAGE_LIST,
  LANGUAGES,
  translateAllergen,
  translateDiet,
  translateOrderStatus,
  type AiResponseLanguage,
} from '../i18n';
import type { OrderStatus } from '../types';
import { formatInr, getSpiceMeta } from '../utils/format';

const ACTIVE_ORDER_STATUSES = new Set(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']);
const STEPPER_STAGES: Array<{ key: OrderStatus; label: string }> = [
  { key: 'PLACED', label: 'PLACED' },
  { key: 'ACCEPTED', label: 'ACCEPTED' },
  { key: 'PREPARING', label: 'PREPARING' },
  { key: 'OUT_FOR_DELIVERY', label: 'OUT FOR DELIVERY' },
];

function renderFormattedLine(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-extrabold text-[#0F172A]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-[#FFEDD5] px-1 py-0.5 font-mono text-[11px] text-[#C2410C]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#475569]">
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function formatMessageTime(iso?: string): string {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function AssistantPage() {
  const { user } = useAuth();
  const { cart, updateQty, removeItem } = useCart();
  const {
    sessionId,
    messages,
    sending,
    statusLine,
    developerView,
    setDeveloperView,
    uiLanguage,
    aiLanguage,
    setAiLanguage,
    pendingVoiceDraft,
    clearPendingVoiceDraft,
    t,
    heading,
    orders,
    suggestions,
    sendMessage,
    startNewChat,
    appendAssistantMessage,
    confirmPreviewInChat,
    advanceOrder,
    cancelOrder,
    voice,
  } = useChat();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [input, setInput] = useState('');
  const [voiceDraftReady, setVoiceDraftReady] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [previewingCart, setPreviewingCart] = useState(false);
  const [selectedQtyByDish, setSelectedQtyByDish] = useState<Record<string, number>>({});
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const activePromptLang = aiLanguage !== 'auto' ? aiLanguage : uiLanguage;
  const langCfg = LANGUAGES[activePromptLang];
  const latestActiveOrder = orders.find((o) => ACTIVE_ORDER_STATUSES.has(o.status)) ?? null;
  const latestOrderForStepper = latestActiveOrder ?? orders[0] ?? null;

  const weather = suggestions?.weather;
  const WeatherIcon = weather?.isRainy ? CloudRain : weather?.isHot || weather?.condition === 'Clear' ? Sun : Cloud;

  const blockedConflictsCount = useMemo(() => {
    let count = 0;
    for (const m of messages) {
      for (const tr of m.toolTraces ?? []) {
        if (tr.status === 'blocked') count += 1;
      }
    }
    return count;
  }, [messages]);

  const userInitials = (user?.name ?? 'U')
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

  useEffect(() => {
    if (pendingVoiceDraft) {
      setInput(pendingVoiceDraft);
      setVoiceDraftReady(true);
      clearPendingVoiceDraft();
    }
  }, [pendingVoiceDraft, clearPendingVoiceDraft]);

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, sending]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    setVoiceDraftReady(false);
    void sendMessage(text);
  };

  const handleConfirmOrderViaMcp = async () => {
    if (!cart || cart.items.length === 0 || previewingCart) return;
    setPreviewingCart(true);
    try {
      const res = await api.previewOrder();
      setMobilePanelOpen(false);
      appendAssistantMessage({
        content: res.preview.requiresHighValueReconfirmation
          ? `Order preview ready! Total is **₹${res.preview.total}** (above ₹2,000), so explicit double confirmation is required. Choose a payment method below to confirm.`
          : `Order preview ready via MCP! Total is **₹${res.preview.total}** arriving in ~**${res.preview.estimatedEtaMinutes} min** to **${res.preview.deliveryAddress}**. Choose your payment method below or say **"Yes"** to place.`,
        preview: res.preview,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Preview failed', 'error');
    } finally {
      setPreviewingCart(false);
    }
  };

  const activeStageIdx = latestActiveOrder
    ? STEPPER_STAGES.findIndex((s) => s.key === latestActiveOrder.status)
    : -1;

  return (
    <div className="mx-auto flex h-full max-w-[1440px] flex-col gap-4 bg-[#F8FAFC] p-3 sm:p-4 md:flex-row">
      {/* LEFT / CENTER COLUMN: Ask Twiggy AI */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-extrabold tracking-tight text-[#0F172A] sm:text-lg">
              {t('nav.assistant')}
            </h1>
            {latestActiveOrder && (
              <button
                type="button"
                onClick={() => navigate(`/orders/${latestActiveOrder.id}`)}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#EA580C] px-3 py-1 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-[#C2410C]"
              >
                <Navigation className="h-3 w-3" />
                <span>Live Map: {latestActiveOrder.id}</span>
              </button>
            )}
          </div>

          {/* Mobile quick toggle for slide-up Live Cart & Guardrails sheet */}
          <button
            type="button"
            onClick={() => setMobilePanelOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#CBD5E1] bg-white px-3 py-1.5 text-xs font-extrabold text-[#0F172A] shadow-2xs transition hover:border-[#EA580C] hover:text-[#EA580C] md:hidden"
          >
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
            <span>Cart &amp; Guardrails</span>
            {(cart?.itemCount ?? 0) > 0 && (
              <span className="rounded-full bg-[#EA580C] px-1.5 py-0.5 text-[10px] text-white">
                {cart?.itemCount}
              </span>
            )}
          </button>
        </div>

        {/* Rounded Chat Card Container */}
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs">
          {/* Twiggy Genie Agent Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#EA580C] shadow-xs">
                <GenieLogo size={34} className="rounded-full" />
                <span
                  className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#16A34A]"
                  title={t('common.online')}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-extrabold text-[#0F172A]">Twiggy Genie Agent</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                    {t('common.online')}
                  </span>
                </div>
                <p className="truncate text-[11px] font-medium text-[#64748B]">
                  Your AI food companion across 6 cities (English &amp; Hinglish)
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Independent AI Reply Language Switcher */}
              <label
                title={t('settings.aiLanguageHint')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1 text-xs font-bold text-[#0F172A]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#EA580C]" />
                <select
                  aria-label={t('assistant.aiReplyLang')}
                  value={aiLanguage}
                  onChange={(e) => setAiLanguage(e.target.value as AiResponseLanguage)}
                  className="bg-transparent text-xs font-extrabold text-[#0F172A] outline-none"
                >
                  <option value="auto">{t('assistant.aiAuto')}</option>
                  {LANGUAGE_LIST.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
              </label>

              <button
                type="button"
                onClick={() => setDeveloperView((v) => !v)}
                className={`inline-flex min-h-[36px] items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-bold transition ${
                  developerView
                    ? 'border-[#1E243B] bg-[#1E243B] text-white'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:border-[#CBD5E1] hover:text-[#0F172A]'
                }`}
                title={t('settings.devViewTitle')}
              >
                <Code2 className="h-3.5 w-3.5" />
                <span className="hidden xl:inline">{t('assistant.developer')}</span>
              </button>

              <button
                type="button"
                onClick={() => voice.setTtsEnabled((v) => !v)}
                className={`flex h-9 w-9 items-center justify-center rounded-xl border transition ${
                  voice.ttsEnabled
                    ? 'border-[#EA580C] bg-[#FFEDD5] text-[#C2410C]'
                    : 'border-[#E2E8F0] bg-white text-[#475569] hover:text-[#0F172A]'
                }`}
                title={t('settings.ttsToggleTitle')}
              >
                {voice.ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>

              <Button
                variant="outline"
                size="sm"
                onClick={() => setHistoryOpen(true)}
                leftIcon={<History className="h-3.5 w-3.5" />}
              >
                <span className="hidden xl:inline">{t('assistant.history')}</span>
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={startNewChat}
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              >
                {t('assistant.newChat')}
              </Button>
            </div>
          </div>

          {/* Message Stream */}
          <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
            <div className="mx-auto max-w-3xl space-y-4">
              {messages.length === 0 && (
                <Card className="border-[#E2E8F0] bg-gradient-to-br from-[#FFEDD5]/45 via-white to-[#F8FAFC] text-center">
                  <div className="mx-auto mb-2 flex justify-center">
                    <GenieMascot size={78} mood="waving" />
                  </div>
                  <h2 className="text-base font-extrabold text-[#0F172A] sm:text-lg">{heading}</h2>
                  <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#475569] sm:text-sm">
                    {t('assistant.welcome')}
                  </p>

                  {/* Live Weather Craving Chip */}
                  {weather && suggestions && (
                    <div className="mt-3 flex justify-center">
                      <button
                        type="button"
                        onClick={() =>
                          void sendMessage(
                            `It is ${weather.temperatureC}°C and ${weather.condition.toLowerCase()} in ${user?.city ?? 'my city'}. Suggest ${suggestions.promptSuggestion}!`,
                          )
                        }
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#FED7AA] bg-white px-3.5 py-1.5 text-xs font-bold text-[#0F172A] shadow-2xs transition hover:border-[#EA580C] hover:bg-[#FFEDD5]/60"
                      >
                        <WeatherIcon
                          className={`h-3.5 w-3.5 ${
                            weather.isRainy ? 'text-sky-600' : weather.isHot ? 'text-[#EA580C]' : 'text-[#D97706]'
                          }`}
                        />
                        <span>
                          {suggestions.headline} · Try:{' '}
                          <strong className="text-[#EA580C]">{suggestions.promptSuggestion}</strong>
                        </span>
                      </button>
                    </div>
                  )}

                  <div className="mt-4 grid gap-2 sm:grid-cols-2">
                    {langCfg.samplePrompts.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="min-h-[44px] rounded-2xl border border-[#E2E8F0] bg-white px-3.5 py-2.5 text-left text-xs font-bold text-[#0F172A] shadow-2xs transition hover:border-[#EA580C] hover:bg-[#FFEDD5]/45"
                      >
                        <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-[#EA580C]" />
                        {prompt}
                      </button>
                    ))}
                  </div>
                </Card>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#EA580C] shadow-2xs">
                      <GenieLogo size={26} className="rounded-full" />
                    </div>
                  )}

                  {msg.role === 'user' ? (
                    <>
                      <div className="max-w-[80%] space-y-1 text-right">
                        {/* Soft Peach User Bubble (#FFEDD5) with Dark Slate Text */}
                        <div className="rounded-2xl rounded-tr-xs border border-[#FED7AA] bg-[#FFEDD5] px-4 py-2.5 text-left text-sm leading-relaxed text-[#0F172A] shadow-2xs">
                          {msg.content}
                        </div>
                        {msg.createdAt && (
                          <div className="px-1 text-[10px] font-medium text-[#64748B]">
                            {formatMessageTime(msg.createdAt)}
                          </div>
                        )}
                      </div>
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#111526] text-[11px] font-extrabold text-white shadow-2xs">
                        {userInitials || 'U'}
                      </div>
                    </>
                  ) : (
                    <div className="min-w-0 max-w-[92%] flex-1 space-y-1.5">
                      {msg.toolTraces && msg.toolTraces.length > 0 && (
                        <ToolTraceList traces={msg.toolTraces} developerView={developerView} />
                      )}

                      {/* Soft Slate Assistant Bubble (#F1F5F9) */}
                      <div className="rounded-2xl rounded-tl-xs border border-[#E2E8F0] bg-[#F1F5F9] px-4 py-3 text-sm leading-relaxed text-[#0F172A]">
                        {msg.content ? (
                          <div className="space-y-1 whitespace-pre-wrap">
                            {msg.content.split('\n').map((line, i) => (
                              <div key={i}>{renderFormattedLine(line)}</div>
                            ))}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#475569]">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#EA580C]" />
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#FB923C]" />
                            <span>{statusLine || t('assistant.thinking')}</span>
                          </div>
                        )}

                        {/* Rich Food Recommendation Cards */}
                        {msg.options && msg.options.length > 0 && !msg.streaming && (
                          <div className="mt-3.5 grid gap-2.5 sm:grid-cols-2">
                            {msg.options.map((opt) => {
                              const qty = selectedQtyByDish[opt.dishId] ?? 1;
                              const spice = getSpiceMeta(opt.spiceLevel ?? 0);
                              return (
                                <div
                                  key={`${opt.index}-${opt.dishId}`}
                                  className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white transition hover:border-[#FED7AA]"
                                >
                                  <div className="flex gap-2.5 p-2.5">
                                    <FoodImage
                                      nameOrCuisine={opt.dishName}
                                      seedId={opt.dishId}
                                      alt={opt.dishName}
                                      className="aspect-square h-16 w-16 shrink-0 rounded-xl"
                                    />
                                    <div className="min-w-0 flex-1">
                                      <div className="flex items-start justify-between gap-1">
                                        <span className="rounded-md bg-[#FFEDD5] px-1.5 py-0.5 text-[10px] font-extrabold text-[#C2410C]">
                                          #{opt.index}
                                        </span>
                                        <Badge tone="success" className="text-[10px]">
                                          {t('common.available')}
                                        </Badge>
                                      </div>
                                      <h4 className="mt-1 truncate text-xs font-extrabold text-[#0F172A]">
                                        {opt.dishName}
                                      </h4>
                                      <p className="truncate text-[11px] text-[#475569]">{opt.restaurantName}</p>
                                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className="font-extrabold text-[#0F172A]">{formatInr(opt.price)}</span>
                                        <span className="inline-flex items-center gap-0.5 text-[#475569]">
                                          <Clock className="h-3 w-3 text-[#EA580C]" />~{opt.etaMinutes}m
                                        </span>
                                        {spice.peppers && <span>{spice.peppers}</span>}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex items-center justify-between gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC] px-2.5 py-1.5">
                                    <div className="flex items-center gap-1.5">
                                      <select
                                        aria-label={`Quantity for ${opt.dishName}`}
                                        value={qty}
                                        onChange={(e) =>
                                          setSelectedQtyByDish((prev) => ({
                                            ...prev,
                                            [opt.dishId]: Number(e.target.value),
                                          }))
                                        }
                                        className="h-8 rounded-lg border border-[#CBD5E1] bg-white px-1.5 text-xs font-bold text-[#0F172A]"
                                      >
                                        {[1, 2, 3, 4, 5].map((n) => (
                                          <option key={n} value={n}>
                                            {t('common.qty')} {n}
                                          </option>
                                        ))}
                                      </select>
                                      <Link
                                        to={`/dishes/${opt.dishId}?restaurant=${encodeURIComponent(opt.restaurantId)}`}
                                        className="text-[11px] font-bold text-[#475569] hover:text-[#EA580C] hover:underline"
                                      >
                                        {t('common.customize')}
                                      </Link>
                                    </div>
                                    <Button
                                      variant="primary"
                                      size="sm"
                                      disabled={sending}
                                      onClick={() =>
                                        void sendMessage(qty > 1 ? `Add ${qty} of ${opt.index}` : String(opt.index))
                                      }
                                      leftIcon={<Plus className="h-3 w-3" />}
                                    >
                                      {t('common.addToCart')}
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {msg.quickActions && msg.quickActions.length > 0 && !msg.streaming && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {msg.quickActions.map((act) => (
                              <Button
                                key={act.value}
                                variant={act.value === 'checkout' ? 'primary' : 'secondary'}
                                size="sm"
                                disabled={sending}
                                onClick={() => void sendMessage(act.value)}
                              >
                                {act.label}
                              </Button>
                            ))}
                          </div>
                        )}

                        {msg.preview && (
                          <PaymentSelectorCard
                            preview={msg.preview}
                            onConfirm={(method, proofName) =>
                              void confirmPreviewInChat(msg.preview!, method, proofName)
                            }
                          />
                        )}

                        {msg.order && (
                          <OrderTrackerCard
                            order={msg.order}
                            onAdvance={(id) => void advanceOrder(id)}
                            onCancel={(id) => void cancelOrder(id)}
                            onOpenFullTracker={(id) => navigate(`/orders/${id}`)}
                          />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-[#64748B]">
                        <div className="flex flex-wrap items-center gap-2">
                          {msg.createdAt && <span>{formatMessageTime(msg.createdAt)}</span>}
                          {msg.meta && !msg.streaming && (
                            <span className="font-mono">
                              ·{' '}
                              {t('common.toolCallsMeta', {
                                calls: msg.meta.toolCalls ?? 0,
                                ms: msg.meta.latencyMs ?? 0,
                              })}
                            </span>
                          )}
                        </div>
                        {msg.content && !msg.streaming && (
                          <button
                            type="button"
                            onClick={() => voice.speakMessage(msg.id, msg.content, true)}
                            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#E2E8F0] bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#EA580C] transition hover:border-[#EA580C] hover:bg-[#FFEDD5]"
                          >
                            {voice.speaking && voice.speakingMessageId === msg.id ? (
                              <>
                                <Square className="h-2.5 w-2.5" />
                                {t('voice.stopReply')}
                              </>
                            ) : (
                              <>
                                <Volume2 className="h-3 w-3" />
                                {t('voice.playReply')}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Composer */}
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-3">
            {(voice.listening || voice.speaking || voice.error || voiceDraftReady) && (
              <div className="mx-auto mb-2 max-w-3xl space-y-1.5">
                {voice.listening && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#DC2626]" />
                      {t('voice.listening', { lang: voice.speechLang })}
                      {voice.interimText && <span className="font-normal italic text-[#0F172A]">“{voice.interimText}”</span>}
                    </span>
                    <button
                      type="button"
                      onClick={voice.stopAll}
                      className="min-h-[32px] rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#B91C1C]"
                    >
                      {t('common.stop')}
                    </button>
                  </div>
                )}
                {!voice.listening && voice.speaking && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FED7AA] bg-[#FFEDD5] px-3 py-2 text-xs font-bold text-[#C2410C]">
                    <span>{t('voice.speaking')}</span>
                    <button
                      type="button"
                      onClick={voice.stopAll}
                      className="min-h-[32px] rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#C2410C]"
                    >
                      {t('common.stop')}
                    </button>
                  </div>
                )}
                {voiceDraftReady && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-3 py-1.5 text-xs font-semibold text-[#15803D]">
                    <span>{t('voice.recognizedReady')}</span>
                    <button
                      type="button"
                      onClick={() => setVoiceDraftReady(false)}
                      className="font-bold hover:underline"
                    >
                      {t('common.dismiss')}
                    </button>
                  </div>
                )}
                {voice.error && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FDE68A] bg-[#FEF3C7] px-3 py-2 text-xs font-medium text-[#B45309]">
                    <span>{voice.error}</span>
                    <button type="button" onClick={voice.clearError} className="font-bold hover:underline">
                      {t('common.dismiss')}
                    </button>
                  </div>
                )}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-1.5 pl-3.5 focus-within:border-[#EA580C] focus-within:bg-white"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask Twiggy Genie... (e.g. make it two, kuch spicy veg under ₹300)"
                disabled={sending}
                className="min-h-[40px] min-w-0 flex-1 bg-transparent py-2 text-sm text-[#0F172A] outline-none placeholder:text-[#64748B]"
              />
              <button
                type="button"
                onClick={() => void voice.toggleListening()}
                title={voice.listening || voice.speaking ? t('common.stop') : `Voice (${voice.speechLang})`}
                className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl transition ${
                  voice.listening || voice.speaking
                    ? 'animate-pulse bg-[#DC2626] text-white'
                    : 'text-[#475569] hover:bg-[#FFEDD5] hover:text-[#EA580C]'
                }`}
              >
                {voice.listening || voice.speaking ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label={t('common.send')}
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#EA580C] text-white shadow-xs transition hover:bg-[#C2410C] disabled:opacity-45"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            <div className="mx-auto mt-1.5 flex max-w-3xl flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-[#64748B]">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={voice.editBeforeSend}
                  onChange={(e) => voice.setEditBeforeSend(e.target.checked)}
                  className="h-4 w-4 accent-[#EA580C]"
                />
                <span>{t('voice.editBeforeSend')}</span>
              </label>
              <span className="font-mono text-[10px]">STT/TTS: {voice.speechLang}</span>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Live Cart & Guardrails (md+ side panel; slide-up sheet on mobile) */}
      {mobilePanelOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#0F172A]/45 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobilePanelOpen(false)}
        />
      )}
      <aside
        className={`${
          mobilePanelOpen
            ? 'pb-safe fixed inset-x-0 bottom-0 z-50 flex max-h-[86dvh] rounded-t-3xl bg-[#F8FAFC] p-3.5 shadow-2xl'
            : 'hidden'
        } min-h-0 shrink-0 flex-col md:static md:z-auto md:flex md:max-h-none md:w-[304px] md:rounded-none md:bg-transparent md:p-0 md:shadow-none xl:w-[336px]`}
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-base font-extrabold tracking-tight text-[#0F172A] sm:text-lg">
            Live Cart &amp; Guardrails
          </h2>
          <div className="flex items-center gap-2">
            <Link to="/cart" className="text-xs font-bold text-[#EA580C] hover:underline">
              {t('assistant.fullCart')}
            </Link>
            <button
              type="button"
              onClick={() => setMobilePanelOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#475569] hover:bg-white hover:text-[#0F172A] md:hidden"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white p-3.5 shadow-xs">
          {/* 4 Color-Coded Semantic Guardrail Cards + Live Weather */}
          {user && (
            <div className="space-y-2 border-b border-[#E2E8F0] pb-3">
              {/* 1. Guardrails Active (Emerald) + Live City Weather */}
              <div className="flex items-center justify-between gap-2 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7] px-3 py-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#15803D]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#16A34A]" />
                  {t('nav.guardrailsActive')}
                </span>
                {weather ? (
                  <button
                    type="button"
                    onClick={() =>
                      void sendMessage(
                        `It is ${weather.temperatureC}°C and ${weather.condition.toLowerCase()} in ${user.city}. What should I eat?`,
                      )
                    }
                    title={`Live weather in ${user.city} — click for weather-matched dishes`}
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[10.5px] font-extrabold text-[#0F172A] shadow-2xs transition hover:text-[#EA580C]"
                  >
                    <WeatherIcon
                      className={`h-3 w-3 ${
                        weather.isRainy ? 'text-sky-600' : weather.isHot ? 'text-[#EA580C]' : 'text-[#D97706]'
                      }`}
                    />
                    {weather.temperatureC}°C {weather.condition}
                  </button>
                ) : (
                  <Link to="/profile" className="text-[10.5px] font-bold text-[#15803D] hover:underline">
                    {user.city}
                  </Link>
                )}
              </div>

              {/* 2. DIET Card (Emerald) */}
              <div className="flex items-center gap-2.5 rounded-xl border border-[#BBF7D0] bg-[#DCFCE7]/60 px-3 py-2">
                <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white text-[#16A34A]">
                  <Leaf className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-extrabold uppercase tracking-wide text-[#15803D]">
                    DIET: {translateDiet(uiLanguage, user.diet)}
                  </div>
                  <div className="text-[10.5px] font-semibold text-[#166534]">Strict enforce in MCP code</div>
                </div>
              </div>

              {/* 3. ALLERGENS Card (Warm Amber / Crimson on conflict) */}
              <div
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${
                  blockedConflictsCount > 0
                    ? 'border-[#FECACA] bg-[#FEE2E2]'
                    : 'border-[#FDE68A] bg-[#FEF3C7]'
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white ${
                    blockedConflictsCount > 0 ? 'text-[#DC2626]' : 'text-[#D97706]'
                  }`}
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[11.5px] font-extrabold text-[#0F172A]">
                    ALLERGENS:{' '}
                    {user.allergens.length > 0
                      ? `No ${user.allergens.map((a) => translateAllergen(uiLanguage, a)).join(', ')}`
                      : 'None set'}
                  </div>
                  <div
                    className={`text-[10.5px] font-semibold ${
                      blockedConflictsCount > 0 ? 'text-[#B91C1C]' : 'text-[#92400E]'
                    }`}
                  >
                    {blockedConflictsCount > 0
                      ? `${blockedConflictsCount} unsafe item(s) blocked safely`
                      : '0 conflicts'}
                  </div>
                </div>
              </div>

              {/* 4. BUDGET Card (Warm Amber / Crimson on >₹2,000 gate) */}
              <div
                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 ${
                  cart?.requiresHighValueReconfirmation
                    ? 'border-[#FECACA] bg-[#FEE2E2]'
                    : cart?.exceedsUserBudget
                      ? 'border-[#FCD34D] bg-[#FEF3C7]'
                      : 'border-[#FDE68A] bg-[#FEF3C7]/70'
                }`}
              >
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white ${
                    cart?.requiresHighValueReconfirmation ? 'text-[#DC2626]' : 'text-[#D97706]'
                  }`}
                >
                  <Coins className="h-3.5 w-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-extrabold text-[#0F172A]">
                    BUDGET: {formatInr(user.budget)} limit
                  </div>
                  <div
                    className={`text-[10.5px] font-semibold ${
                      cart?.requiresHighValueReconfirmation
                        ? 'text-[#B91C1C]'
                        : cart?.exceedsUserBudget
                          ? 'text-[#B45309]'
                          : 'text-[#92400E]'
                    }`}
                  >
                    {cart?.requiresHighValueReconfirmation
                      ? `Current: ${formatInr(cart.total)} — >₹2,000 re-confirm`
                      : cart?.exceedsUserBudget
                        ? `Current: ${formatInr(cart.total)} — Over budget`
                        : `Current: ${formatInr(cart?.total ?? 0)} — OK`}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Live Cart Items Scroll Area (1:1 square dish thumbnails) */}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto py-3">
            {!cart || cart.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-3 py-5 text-center text-xs text-[#64748B]">
                <ShoppingBag className="mx-auto mb-1.5 h-5 w-5 text-[#94A3B8]" />
                <div>{t('assistant.emptyCartHint')}</div>
              </div>
            ) : (
              cart.items.map((item) => (
                <div
                  key={item.dishId}
                  className="flex items-start gap-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2 text-xs"
                >
                  <FoodImage
                    nameOrCuisine={item.name}
                    seedId={item.dishId}
                    alt={item.name}
                    className="aspect-square h-12 w-12 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1.5 font-extrabold text-[#0F172A]">
                      <span className="line-clamp-1">
                        {item.name}{' '}
                        <span className="rounded bg-[#FFEDD5] px-1 text-[10px] text-[#C2410C]">
                          {item.quantity}×
                        </span>
                      </span>
                      <span className="shrink-0 font-mono">{formatInr(item.lineTotal)}</span>
                    </div>
                    <div className="truncate text-[10.5px] text-[#475569]">{item.restaurantName}</div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#CBD5E1] bg-white px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => void updateQty(item.dishId, item.quantity - 1)}
                          className="flex h-6 w-6 items-center justify-center rounded text-[#475569] hover:bg-[#FFEDD5] hover:text-[#EA580C]"
                          aria-label={`Decrease ${item.name}`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[16px] text-center text-[11px] font-extrabold text-[#0F172A]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => void updateQty(item.dishId, item.quantity + 1)}
                          className="flex h-6 w-6 items-center justify-center rounded text-[#475569] hover:bg-[#FFEDD5] hover:text-[#EA580C]"
                          aria-label={`Increase ${item.name}`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item.dishId)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
                        aria-label={`Remove ${item.name}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pricing Breakdown + Order Progress Stepper + Saffron CTA */}
          <div className="space-y-3 border-t border-[#E2E8F0] pt-3">
            {cart && cart.items.length > 0 && (
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-[#475569]">
                  <span>Packaging &amp; Delivery + GST</span>
                  <span className="font-mono font-bold text-[#0F172A]">{formatInr(cart.deliveryFee + cart.gst)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#0F172A]">
                  <span>Total</span>
                  <span className="font-mono">{formatInr(cart.total)}</span>
                </div>
              </div>
            )}

            {/* Live Order Status Stepper (active order) OR Cart Delivery ETA */}
            {(latestActiveOrder || (cart && cart.items.length > 0)) && (
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-2.5">
                <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-[#0F172A]">
                  <span className="truncate">
                    ETA:{' '}
                    <strong className="text-[#EA580C]">
                      {latestActiveOrder ? `${latestActiveOrder.remainingMinutes} mins` : `${cart?.estimatedEtaMinutes ?? 0} mins`}
                    </strong>{' '}
                    · {user?.city}
                  </span>
                  {latestActiveOrder && (
                    <button
                      type="button"
                      onClick={() => navigate(`/orders/${latestActiveOrder.id}`)}
                      className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-extrabold text-[#EA580C] hover:underline"
                    >
                      <Navigation className="h-3 w-3" />
                      Live Map
                    </button>
                  )}
                </div>

                {/* 4-dot horizontal stepper */}
                <div className="mt-2.5 grid grid-cols-4 gap-1">
                  {STEPPER_STAGES.map((st, idx) => {
                    const completed = latestActiveOrder ? idx < activeStageIdx : false;
                    const current = latestActiveOrder ? idx === activeStageIdx : false;
                    return (
                      <div key={st.key} className="flex flex-col items-center text-center">
                        <div className="relative flex w-full items-center justify-center">
                          {idx > 0 && (
                            <span
                              className={`absolute left-0 right-1/2 top-1/2 h-[2px] -translate-y-1/2 ${
                                completed || current ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
                              }`}
                            />
                          )}
                          {idx < STEPPER_STAGES.length - 1 && (
                            <span
                              className={`absolute left-1/2 right-0 top-1/2 h-[2px] -translate-y-1/2 ${
                                completed ? 'bg-[#16A34A]' : 'bg-[#CBD5E1]'
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 h-2.5 w-2.5 rounded-full border-2 ${
                              current
                                ? 'scale-110 border-[#EA580C] bg-[#EA580C] ring-2 ring-[#FED7AA]'
                                : completed
                                  ? 'border-[#16A34A] bg-[#16A34A]'
                                  : 'border-[#94A3B8] bg-white'
                            }`}
                          />
                        </div>
                        <span
                          className={`mt-1 text-[8.5px] font-extrabold leading-tight ${
                            current ? 'text-[#EA580C]' : completed ? 'text-[#15803D]' : 'text-[#64748B]'
                          }`}
                        >
                          {st.label}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Primary Saffron CTA Button */}
            {cart && cart.items.length > 0 ? (
              <button
                type="button"
                disabled={previewingCart}
                onClick={() => void handleConfirmOrderViaMcp()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(234,88,12,0.3)] transition hover:bg-[#C2410C] disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{previewingCart ? 'Generating MCP Preview...' : 'Confirm Order (via MCP)'}</span>
              </button>
            ) : latestOrderForStepper ? (
              <button
                type="button"
                onClick={() => navigate(`/orders/${latestOrderForStepper.id}`)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#EA580C] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(234,88,12,0.28)] transition hover:bg-[#C2410C]"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>
                  {translateOrderStatus(uiLanguage, latestOrderForStepper.status)} · Live Map {latestOrderForStepper.id}
                </span>
              </button>
            ) : (
              <Link
                to="/restaurants"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#CBD5E1] bg-[#F8FAFC] px-4 py-2.5 text-xs font-extrabold text-[#0F172A] transition hover:border-[#EA580C] hover:text-[#EA580C]"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-[#EA580C]" />
                <span>Browse Restaurants in {user?.city ?? 'your city'}</span>
              </Link>
            )}
          </div>
        </div>
      </aside>

      {/* Conversation History Modal */}
      <Modal
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        title={t('assistant.historyTitle')}
        subtitle={t('assistant.activeSession', { id: sessionId ?? '—', city: user?.city ?? '' })}
      >
        <div className="space-y-4 text-xs">
          <div>
            <h4 className="mb-2 font-extrabold text-[#0F172A]">
              {t('assistant.currentConv', { count: messages.length })}
            </h4>
            {messages.length === 0 ? (
              <p className="rounded-xl bg-[#F8FAFC] p-3 text-[#64748B]">{t('assistant.noMessages')}</p>
            ) : (
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#E2E8F0] p-2.5">
                {messages.map((m) => (
                  <div key={m.id} className="flex justify-between gap-2 border-b border-[#F1F5F9] pb-1.5 last:border-0">
                    <span className="truncate font-medium text-[#0F172A]">
                      <strong className="text-[#EA580C]">{m.role === 'user' ? t('common.you') : 'Twiggy'}:</strong>{' '}
                      {m.content}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#64748B]">{formatMessageTime(m.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 font-extrabold text-[#0F172A]">{t('assistant.pastOrders', { count: orders.length })}</h4>
            {orders.length === 0 ? (
              <p className="text-[#64748B]">{t('assistant.noPlacedOrders')}</p>
            ) : (
              <div className="space-y-1.5">
                {orders.slice(0, 5).map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => {
                      setHistoryOpen(false);
                      navigate(`/orders/${ord.id}`);
                    }}
                    className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-left hover:border-[#EA580C]"
                  >
                    <span>
                      <strong className="font-mono text-[#0F172A]">{ord.id}</strong> · {ord.restaurantNames.join(', ')}
                    </span>
                    <span className="font-mono font-bold text-[#EA580C]">{formatInr(ord.total)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
}
