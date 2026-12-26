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
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { AllergenSelector } from '../components/AllergenSelector';
import { GenieLogo } from '../components/GenieLogo';
import { GroupOrderModal } from '../components/GroupOrderModal';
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
} from '../i18n';
import type { PrimaryLanguage } from '../i18n/translations';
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
        <strong key={idx} className="font-extrabold text-[#161616]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="rounded bg-[#FFF4DF] px-1 py-0.5 font-mono text-[11px] text-[#5A891E] [overflow-wrap:anywhere]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#5C636A]">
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
  const { user, meta, updateProfile } = useAuth();
  const { cart, updateQty, removeItem, refreshCart } = useCart();
  const {
    sessionId,
    messages,
    sending,
    statusLine,
    developerView,
    setDeveloperView,
    uiLanguage,
    setUiLanguage,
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
  const [groupOpen, setGroupOpen] = useState(false);
  const [allergiesOpen, setAllergiesOpen] = useState(false);
  const [draftAllergens, setDraftAllergens] = useState<string[]>([]);
  const [savingAllergens, setSavingAllergens] = useState(false);
  const [mobilePanelOpen, setMobilePanelOpen] = useState(false);
  const [previewingCart, setPreviewingCart] = useState(false);
  const [selectedQtyByDish, setSelectedQtyByDish] = useState<Record<string, number>>({});
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const langCfg = LANGUAGES[uiLanguage];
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
    if (!user || sending || messages.length > 0) return;
    const initialPrompt = sessionStorage.getItem('twiggy_initial_prompt');
    if (initialPrompt) {
      sessionStorage.removeItem('twiggy_initial_prompt');
      void sendMessage(initialPrompt);
    }
  }, [user, sending, messages.length, sendMessage]);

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
          ? t('assistant.previewReadyHighValue', { total: res.preview.total })
          : t('assistant.previewReady', {
              total: res.preview.total,
              eta: res.preview.estimatedEtaMinutes,
              address: res.preview.deliveryAddress,
            }),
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
    <div className="mx-auto flex h-full w-full min-w-0 max-w-[1440px] flex-col gap-4 bg-[#F8F9FB] p-3 sm:p-4 md:flex-row">
      {/* LEFT / CENTER COLUMN: Ask Twiggy AI */}
      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        <div className="mb-2 flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <h1 className="text-base font-extrabold tracking-tight text-[#161616] sm:text-lg">
              {t('nav.assistant')}
            </h1>
            {latestActiveOrder && (
              <button
                type="button"
                onClick={() => navigate(`/orders/${latestActiveOrder.id}`)}
                className="inline-flex min-h-[32px] items-center gap-1.5 rounded-full bg-[#6FA42A] px-3 py-1 text-[11px] font-extrabold text-white shadow-xs transition hover:bg-[#5A891E]"
              >
                <Navigation className="h-3 w-3" />
                <span>{t('assistant.liveMapOrder', { id: latestActiveOrder.id })}</span>
              </button>
            )}
          </div>

          {/* Mobile quick toggle for slide-up Live Cart & Guardrails sheet */}
          <button
            type="button"
            onClick={() => setMobilePanelOpen(true)}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#DDE2E8] bg-white px-3 py-1.5 text-xs font-extrabold text-[#161616] shadow-2xs transition hover:border-[#6FA42A] hover:text-[#6FA42A] md:hidden"
          >
            <ShieldCheck className="h-4 w-4 text-[#16A34A]" />
            <span>{t('assistant.cartAndGuardrails')}</span>
            {(cart?.itemCount ?? 0) > 0 && (
              <span className="rounded-full bg-[#6FA42A] px-1.5 py-0.5 text-[10px] text-white">
                {cart?.itemCount}
              </span>
            )}
          </button>
        </div>

        {/* Rounded Chat Card Container */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E6E8EC] bg-white shadow-xs">
          {/* Twiggy Genie Agent Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6E8EC] bg-white px-4 py-3">
            <div className="flex min-w-0 items-center gap-3">
              <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#6FA42A] shadow-xs">
                <GenieLogo size={34} className="rounded-full" />
                <span
                  className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#16A34A]"
                  title={t('common.online')}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-extrabold text-[#161616]">{t('assistant.agentName')}</span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#DCFCE7] px-2 py-0.5 text-[10.5px] font-bold text-[#15803D]">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#16A34A]" />
                    {t('common.online')}
                  </span>
                </div>
                <p className="truncate text-[11px] font-medium text-[#848C94]">
                  {t('assistant.agentSubtitle')}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {/* Shared App & AI Language Switcher (synced with TopBar) */}
              <label
                title={t('topbar.uiLanguage')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-[#E6E8EC] bg-[#F8F9FB] px-2.5 py-1 text-xs font-bold text-[#161616]"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#6FA42A]" />
                <select
                  aria-label={t('assistant.aiReplyLang')}
                  value={uiLanguage}
                  onChange={(e) => setUiLanguage(e.target.value as PrimaryLanguage)}
                  className="bg-transparent text-xs font-extrabold text-[#161616] outline-none"
                >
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
                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white'
                    : 'border-[#E6E8EC] bg-white text-[#5C636A] hover:border-[#DDE2E8] hover:text-[#161616]'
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
                    ? 'border-[#6FA42A] bg-[#FFF4DF] text-[#5A891E]'
                    : 'border-[#E6E8EC] bg-white text-[#5C636A] hover:text-[#161616]'
                }`}
                title={t('settings.ttsToggleTitle')}
              >
                {voice.ttsEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
              </button>

              <Button
                variant="secondary"
                size="sm"
                onClick={() => setGroupOpen(true)}
                leftIcon={<Users className="h-3.5 w-3.5" />}
                title={t('topbar.groupOrder')}
              >
                <span className="hidden sm:inline">{t('topbar.groupOrder')}</span>
              </Button>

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
          <div ref={scrollContainerRef} className="min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-4 py-4 sm:px-5">
            <div className="mx-auto w-full min-w-0 max-w-3xl space-y-4">
              {messages.length === 0 && (
                <Card className="border-[#E6E8EC] bg-gradient-to-br from-[#FFF4DF]/45 via-white to-[#F8F9FB] text-center">
                  <div className="mx-auto mb-2 flex justify-center">
                    <GenieMascot size={78} mood="waving" />
                  </div>
                  <h2 className="text-base font-extrabold text-[#161616] sm:text-lg">{heading}</h2>
                  <p className="mx-auto mt-1.5 max-w-lg text-xs leading-relaxed text-[#5C636A] sm:text-sm">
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
                        className="inline-flex min-h-[38px] items-center gap-2 rounded-full border border-[#F5CD7D] bg-white px-3.5 py-1.5 text-xs font-bold text-[#161616] shadow-2xs transition hover:border-[#6FA42A] hover:bg-[#FFF4DF]/60"
                      >
                        <WeatherIcon
                          className={`h-3.5 w-3.5 ${
                            weather.isRainy ? 'text-sky-600' : weather.isHot ? 'text-[#6FA42A]' : 'text-[#D97706]'
                          }`}
                        />
                        <span>
                          {suggestions.headline} · {t('assistant.weatherTry')}{' '}
                          <strong className="text-[#6FA42A]">{suggestions.promptSuggestion}</strong>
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
                        className="min-h-[44px] rounded-2xl border border-[#E6E8EC] bg-white px-3.5 py-2.5 text-left text-xs font-bold text-[#161616] shadow-2xs transition hover:border-[#6FA42A] hover:bg-[#FFF4DF]/45"
                      >
                        <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-[#6FA42A]" />
                        {prompt}
                      </button>
                    ))}
                  </div>
                </Card>
              )}

              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex w-full min-w-0 items-start gap-2.5 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  {msg.role === 'assistant' && (
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#6FA42A] shadow-2xs">
                      <GenieLogo size={26} className="rounded-full" />
                    </div>
                  )}

                  {msg.role === 'user' ? (
                    <>
                      <div className="min-w-0 max-w-[80%] space-y-1 text-right">
                        {/* Soft Peach User Bubble (#FFF4DF) with Dark Slate Text */}
                        <div className="max-w-full whitespace-pre-wrap [overflow-wrap:anywhere] rounded-2xl rounded-tr-xs border border-[#F5CD7D] bg-[#FFF4DF] px-4 py-2.5 text-left text-sm leading-relaxed text-[#161616] shadow-2xs">
                          {msg.content}
                        </div>
                        {msg.createdAt && (
                          <div className="px-1 text-[10px] font-medium text-[#848C94]">
                            {formatMessageTime(msg.createdAt)}
                          </div>
                        )}
                      </div>
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#1A1A1A] text-[11px] font-extrabold text-white shadow-2xs">
                        {userInitials || 'U'}
                      </div>
                    </>
                  ) : (
                    <div className="min-w-0 max-w-[80%] flex-1 space-y-1.5">
                      {msg.toolTraces && msg.toolTraces.length > 0 && (
                        <ToolTraceList traces={msg.toolTraces} developerView={developerView} />
                      )}

                      {/* Soft Slate Assistant Bubble (#F2F4F6) */}
                      <div className="min-w-0 max-w-full rounded-2xl rounded-tl-xs border border-[#E6E8EC] bg-[#F2F4F6] px-4 py-3 text-sm leading-relaxed text-[#161616]">
                        {msg.content ? (
                          <div className="min-w-0 max-w-full space-y-1 whitespace-pre-wrap [overflow-wrap:anywhere]">
                            {msg.content.split('\n').map((line, i) => (
                              <div key={i} className="min-w-0 [overflow-wrap:anywhere]">
                                {renderFormattedLine(line)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#5C636A]">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#6FA42A]" />
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#FB923C]" />
                            <span>{statusLine || t('assistant.thinking')}</span>
                          </div>
                        )}

                        {/* Rich Food Recommendation Cards */}
                        {msg.options && msg.options.length > 0 && !msg.streaming && (
                          <div className="mt-3.5 grid grid-cols-1 gap-2.5 xl:grid-cols-2">
                            {msg.options.map((opt) => {
                              const qty = selectedQtyByDish[opt.dishId] ?? 1;
                              const spice = getSpiceMeta(opt.spiceLevel ?? 0);
                              return (
                                <div
                                  key={`${opt.index}-${opt.dishId}`}
                                  className="flex min-w-0 flex-col justify-between overflow-hidden rounded-2xl border border-[#E6E8EC] bg-white transition hover:border-[#F5CD7D]"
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
                                        <span className="rounded-md bg-[#FFF4DF] px-1.5 py-0.5 text-[10px] font-extrabold text-[#5A891E]">
                                          #{opt.index}
                                        </span>
                                        <Badge tone="success" className="text-[10px]">
                                          {t('common.available')}
                                        </Badge>
                                      </div>
                                      <h4 className="mt-1 truncate text-xs font-extrabold text-[#161616]">
                                        {opt.dishName}
                                      </h4>
                                      <p className="truncate text-[11px] text-[#5C636A]">{opt.restaurantName}</p>
                                      <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                                        <span className="font-extrabold text-[#161616]">{formatInr(opt.price)}</span>
                                        <span className="inline-flex items-center gap-0.5 text-[#5C636A]">
                                          <Clock className="h-3 w-3 text-[#6FA42A]" />~{opt.etaMinutes}m
                                        </span>
                                        {spice.peppers && <span>{spice.peppers}</span>}
                                      </div>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6E8EC] bg-[#F8F9FB] px-2.5 py-1.5">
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
                                        className="h-8 rounded-lg border border-[#DDE2E8] bg-white px-1.5 text-xs font-bold text-[#161616]"
                                      >
                                        {[1, 2, 3, 4, 5].map((n) => (
                                          <option key={n} value={n}>
                                            {t('common.qty')} {n}
                                          </option>
                                        ))}
                                      </select>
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

                      <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-[#848C94]">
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
                            className="inline-flex min-h-[28px] items-center gap-1 rounded-lg border border-[#E6E8EC] bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#6FA42A] transition hover:border-[#6FA42A] hover:bg-[#FFF4DF]"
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
          <div className="min-w-0 border-t border-[#E6E8EC] bg-white px-3 py-3 sm:px-4">
            {(voice.voiceChatActive || voice.listening || voice.transcribing || voice.speaking || voice.error || voiceDraftReady) && (
              <div className="mx-auto mb-2 max-w-3xl space-y-1.5">
                {voice.voiceChatActive && !voice.listening && !voice.transcribing && !voice.speaking && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#B6E2CA] bg-[#E4F5EC] px-3 py-2 text-xs font-bold text-[#17663E]">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#1E7E4E]" />
                      {t('voice.handsFreeActive')}
                    </span>
                    <button
                      type="button"
                      onClick={voice.stopAll}
                      className="min-h-[30px] rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#9C2921]"
                    >
                      {t('voice.endTalk')}
                    </button>
                  </div>
                )}
                {voice.listening && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-bold text-[#B91C1C]">
                    <span className="inline-flex items-center gap-2">
                      <span className="h-2 w-2 animate-pulse rounded-full bg-[#DC2626]" />
                      {t('voice.listening', { lang: voice.speechLang })}
                      {voice.interimText && <span className="font-normal italic text-[#161616]">“{voice.interimText}”</span>}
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
                {!voice.listening && voice.transcribing && (
                  <div className="flex items-center gap-2 rounded-xl border border-[#F5CD7D] bg-[#FFF4DF] px-3 py-2 text-xs font-bold text-[#5A891E]">
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#6FA42A] border-t-transparent" />
                    <span>{t('voice.transcribing', { lang: voice.speechLang })}</span>
                  </div>
                )}
                {!voice.listening && voice.speaking && (
                  <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F5CD7D] bg-[#FFF4DF] px-3 py-2 text-xs font-bold text-[#5A891E]">
                    <span>{t('voice.speaking')}</span>
                    <button
                      type="button"
                      onClick={voice.stopAll}
                      className="min-h-[32px] rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#5A891E]"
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
              className="mx-auto flex w-full min-w-0 max-w-3xl items-center gap-1.5 rounded-2xl border border-[#DDE2E8] bg-[#F8F9FB] p-1.5 pl-3 focus-within:border-[#6FA42A] focus-within:bg-white sm:gap-2 sm:pl-3.5"
            >
              <input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={langCfg.placeholder}
                disabled={sending}
                className="min-h-[40px] min-w-0 flex-1 bg-transparent py-2 text-sm text-[#161616] outline-none placeholder:text-[#848C94]"
              />
              <button
                type="button"
                onClick={() => void voice.toggleVoiceChat()}
                title={voice.voiceChatActive ? t('voice.handsFreeStopTitle') : t('voice.handsFreeStartTitle')}
                className={`inline-flex h-10 shrink-0 items-center gap-1 rounded-xl px-2.5 text-xs font-extrabold transition sm:h-11 sm:gap-1.5 sm:px-3 ${
                  voice.voiceChatActive
                    ? 'bg-[#DC2626] text-white shadow-xs hover:bg-[#B91C1C]'
                    : 'border border-[#F5CD7D] bg-[#FFF4DF] text-[#3E6816] hover:border-[#6FA42A] hover:bg-[#FDE1A9]'
                }`}
              >
                {voice.voiceChatActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                <span>{voice.voiceChatActive ? t('voice.stopTalk') : t('voice.talk')}</span>
              </button>
              <button
                type="button"
                onClick={() => void voice.toggleListening()}
                title={voice.listening || voice.speaking ? t('common.stop') : t('voice.speakOnceTitle', { lang: voice.speechLang })}
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition sm:h-11 sm:w-11 ${
                  voice.listening || voice.speaking
                    ? 'animate-pulse bg-[#DC2626] text-white'
                    : 'text-[#5C636A] hover:bg-[#FFF4DF] hover:text-[#6FA42A]'
                }`}
              >
                {voice.listening || voice.speaking ? <MicOff className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <button
                type="submit"
                disabled={sending || !input.trim()}
                aria-label={t('common.send')}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#6FA42A] text-white shadow-xs transition hover:bg-[#5A891E] disabled:opacity-45 sm:h-11 sm:w-11"
              >
                <Send className="h-4 w-4" />
              </button>
            </form>

            <div className="mx-auto mt-1.5 flex max-w-3xl flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-[#848C94]">
              <label className="inline-flex cursor-pointer items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={voice.editBeforeSend}
                  onChange={(e) => voice.setEditBeforeSend(e.target.checked)}
                  className="h-4 w-4 accent-[#6FA42A]"
                />
                <span>{t('voice.editBeforeSend')}</span>
              </label>
              <span className="font-mono text-[10px]">{t('voice.sttTtsLabel', { lang: voice.speechLang })}</span>
            </div>
          </div>
        </div>
      </section>

      {/* RIGHT COLUMN: Live Cart & Guardrails (md+ side panel; slide-up sheet on mobile) */}
      {mobilePanelOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#161616]/45 backdrop-blur-[1px] md:hidden"
          onClick={() => setMobilePanelOpen(false)}
        />
      )}
      <aside
        className={`${
          mobilePanelOpen
            ? 'pb-safe fixed inset-x-0 bottom-0 z-50 flex max-h-[86dvh] rounded-t-3xl bg-[#F8F9FB] p-3.5 shadow-2xl'
            : 'hidden'
        } min-h-0 shrink-0 flex-col md:static md:z-auto md:flex md:max-h-none md:w-[280px] md:rounded-none md:bg-transparent md:p-0 md:shadow-none lg:w-[300px] xl:w-[336px]`}
      >
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-base font-extrabold tracking-tight text-[#161616] sm:text-lg">
            {t('panel.liveCartGuardrails')}
          </h2>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMobilePanelOpen(false)}
              className="flex h-10 w-10 items-center justify-center rounded-xl text-[#5C636A] hover:bg-white hover:text-[#161616] md:hidden"
              aria-label="Close panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-[#E6E8EC] bg-white p-3.5 shadow-xs">
          {/* 4 Color-Coded Semantic Guardrail Cards + Live Weather */}
          {user && (
            <div className="space-y-2 border-b border-[#E6E8EC] pb-3">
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
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[10.5px] font-extrabold text-[#161616] shadow-2xs transition hover:text-[#6FA42A]"
                  >
                    <WeatherIcon
                      className={`h-3 w-3 ${
                        weather.isRainy ? 'text-sky-600' : weather.isHot ? 'text-[#6FA42A]' : 'text-[#D97706]'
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
                    {t('panel.dietLabel', { diet: translateDiet(uiLanguage, user.diet) })}
                  </div>
                  <div className="text-[10.5px] font-semibold text-[#166534]">{t('panel.strictEnforce')}</div>
                </div>
              </div>

              {/* 3. ALLERGENS Card (Warm Amber / Crimson on conflict) + Live Edit/Add Custom Allergy */}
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
                  <div className="truncate text-[11.5px] font-extrabold text-[#161616]">
                    {t('panel.allergensLabel', {
                      list:
                        user.allergens.length > 0
                          ? t('nav.noAllergenPrefix', {
                              list: user.allergens.map((a) => translateAllergen(uiLanguage, a)).join(', '),
                            })
                          : t('panel.noneSet'),
                    })}
                  </div>
                  <div
                    className={`text-[10.5px] font-semibold ${
                      blockedConflictsCount > 0 ? 'text-[#B91C1C]' : 'text-[#92400E]'
                    }`}
                  >
                    {blockedConflictsCount > 0
                      ? t('panel.conflictsBlocked', { count: blockedConflictsCount })
                      : t('panel.zeroConflicts')}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setDraftAllergens([...user.allergens]);
                    setAllergiesOpen(true);
                  }}
                  className="shrink-0 rounded-lg border border-[#D97706]/30 bg-white px-2 py-1 text-[10.5px] font-extrabold text-[#5A891E] transition hover:border-[#6FA42A] hover:bg-[#FFF4DF]"
                  title={t('assistant.manageAllergiesSub')}
                >
                  {t('panel.addAllergy')}
                </button>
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
                  <div className="text-[11.5px] font-extrabold text-[#161616]">
                    {t('panel.budgetLimit', { budget: formatInr(user.budget) })}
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
                      ? t('panel.currentHighValue', { total: formatInr(cart.total) })
                      : cart?.exceedsUserBudget
                        ? t('panel.currentOverBudget', { total: formatInr(cart.total) })
                        : t('panel.currentOk', { total: formatInr(cart?.total ?? 0) })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Live Cart Items Scroll Area (1:1 square dish thumbnails) */}
          <div className="min-h-0 flex-1 space-y-2 overflow-y-auto py-3">
            {!cart || cart.items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DDE2E8] bg-[#F8F9FB] px-3 py-5 text-center text-xs text-[#848C94]">
                <ShoppingBag className="mx-auto mb-1.5 h-5 w-5 text-[#A68A75]" />
                <div>{t('assistant.emptyCartHint')}</div>
              </div>
            ) : (
              cart.items.map((item) => (
                <div
                  key={item.dishId}
                  className="flex items-start gap-2.5 rounded-xl border border-[#E6E8EC] bg-[#F8F9FB] p-2 text-xs"
                >
                  <FoodImage
                    nameOrCuisine={item.name}
                    seedId={item.dishId}
                    alt={item.name}
                    className="aspect-square h-12 w-12 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-start justify-between gap-1.5 font-extrabold text-[#161616]">
                      <span className="line-clamp-1">
                        {item.name}{' '}
                        <span className="rounded bg-[#FFF4DF] px-1 text-[10px] text-[#5A891E]">
                          {item.quantity}×
                        </span>
                      </span>
                      <span className="shrink-0 font-mono">{formatInr(item.lineTotal)}</span>
                    </div>
                    <div className="truncate text-[10.5px] text-[#5C636A]">{item.restaurantName}</div>
                    <div className="mt-1.5 flex items-center justify-between">
                      <div className="inline-flex items-center gap-1 rounded-lg border border-[#DDE2E8] bg-white px-1 py-0.5">
                        <button
                          type="button"
                          onClick={() => void updateQty(item.dishId, item.quantity - 1)}
                          className="flex h-6 w-6 items-center justify-center rounded text-[#5C636A] hover:bg-[#FFF4DF] hover:text-[#6FA42A]"
                          aria-label={`Decrease ${item.name}`}
                        >
                          <Minus className="h-3 w-3" />
                        </button>
                        <span className="min-w-[16px] text-center text-[11px] font-extrabold text-[#161616]">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => void updateQty(item.dishId, item.quantity + 1)}
                          className="flex h-6 w-6 items-center justify-center rounded text-[#5C636A] hover:bg-[#FFF4DF] hover:text-[#6FA42A]"
                          aria-label={`Increase ${item.name}`}
                        >
                          <Plus className="h-3 w-3" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => void removeItem(item.dishId)}
                        className="flex h-7 w-7 items-center justify-center rounded-lg text-[#848C94] hover:bg-[#FEE2E2] hover:text-[#DC2626]"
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
          <div className="space-y-3 border-t border-[#E6E8EC] pt-3">
            {cart && cart.items.length > 0 && (
              <div className="space-y-1 text-xs">
                <div className="flex justify-between text-[#5C636A]">
                  <span>{t('panel.packagingDeliveryGst')}</span>
                  <span className="font-mono font-bold text-[#161616]">{formatInr(cart.deliveryFee + cart.gst)}</span>
                </div>
                <div className="flex justify-between text-sm font-extrabold text-[#161616]">
                  <span>{t('panel.total')}</span>
                  <span className="font-mono">{formatInr(cart.total)}</span>
                </div>
              </div>
            )}

            {/* Live Order Status Stepper (active order) OR Cart Delivery ETA */}
            {(latestActiveOrder || (cart && cart.items.length > 0)) && (
              <div className="rounded-xl border border-[#E6E8EC] bg-[#F8F9FB] p-2.5">
                <div className="flex items-center justify-between gap-1 text-[10.5px] font-bold text-[#161616]">
                  <span className="truncate">
                    {t('panel.etaLabel')}{' '}
                    <strong className="text-[#6FA42A]">
                      {latestActiveOrder
                        ? `${latestActiveOrder.remainingMinutes} ${t('common.mins')}`
                        : `${cart?.estimatedEtaMinutes ?? 0} ${t('common.mins')}`}
                    </strong>{' '}
                    · {user?.city}
                  </span>
                  {latestActiveOrder && (
                    <button
                      type="button"
                      onClick={() => navigate(`/orders/${latestActiveOrder.id}`)}
                      className="inline-flex shrink-0 items-center gap-0.5 text-[10.5px] font-extrabold text-[#6FA42A] hover:underline"
                    >
                      <Navigation className="h-3 w-3" />
                      {t('panel.liveMap')}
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
                                completed || current ? 'bg-[#16A34A]' : 'bg-[#DDE2E8]'
                              }`}
                            />
                          )}
                          {idx < STEPPER_STAGES.length - 1 && (
                            <span
                              className={`absolute left-1/2 right-0 top-1/2 h-[2px] -translate-y-1/2 ${
                                completed ? 'bg-[#16A34A]' : 'bg-[#DDE2E8]'
                              }`}
                            />
                          )}
                          <span
                            className={`relative z-10 h-2.5 w-2.5 rounded-full border-2 ${
                              current
                                ? 'scale-110 border-[#6FA42A] bg-[#6FA42A] ring-2 ring-[#F5CD7D]'
                                : completed
                                  ? 'border-[#16A34A] bg-[#16A34A]'
                                  : 'border-[#A68A75] bg-white'
                            }`}
                          />
                        </div>
                        <span
                          className={`mt-1 line-clamp-2 text-[8.5px] font-extrabold leading-tight ${
                            current ? 'text-[#6FA42A]' : completed ? 'text-[#15803D]' : 'text-[#848C94]'
                          }`}
                        >
                          {translateOrderStatus(uiLanguage, st.key)}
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
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#6FA42A] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(234,88,12,0.3)] transition hover:bg-[#5A891E] disabled:opacity-60"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>{previewingCart ? t('panel.generatingPreview') : t('panel.confirmOrderMcp')}</span>
              </button>
            ) : latestOrderForStepper ? (
              <button
                type="button"
                onClick={() => navigate(`/orders/${latestOrderForStepper.id}`)}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#6FA42A] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_6px_18px_rgba(234,88,12,0.28)] transition hover:bg-[#5A891E]"
              >
                <Navigation className="h-3.5 w-3.5" />
                <span>
                  {t('panel.statusLiveMap', {
                    status: translateOrderStatus(uiLanguage, latestOrderForStepper.status),
                    id: latestOrderForStepper.id,
                  })}
                </span>
              </button>
            ) : (
              <Link
                to="/restaurants"
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#DDE2E8] bg-[#F8F9FB] px-4 py-2.5 text-xs font-extrabold text-[#161616] transition hover:border-[#6FA42A] hover:text-[#6FA42A]"
              >
                <ShoppingBag className="h-3.5 w-3.5 text-[#6FA42A]" />
                <span>{t('panel.browseRestaurantsCity', { city: user?.city ?? '' })}</span>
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
            <h4 className="mb-2 font-extrabold text-[#161616]">
              {t('assistant.currentConv', { count: messages.length })}
            </h4>
            {messages.length === 0 ? (
              <p className="rounded-xl bg-[#F8F9FB] p-3 text-[#848C94]">{t('assistant.noMessages')}</p>
            ) : (
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#E6E8EC] p-2.5">
                {messages.map((m) => (
                  <div key={m.id} className="flex justify-between gap-2 border-b border-[#F2F4F6] pb-1.5 last:border-0">
                    <span className="truncate font-medium text-[#161616]">
                      <strong className="text-[#6FA42A]">{m.role === 'user' ? t('common.you') : 'Twiggy'}:</strong>{' '}
                      {m.content}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#848C94]">{formatMessageTime(m.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 font-extrabold text-[#161616]">{t('assistant.pastOrders', { count: orders.length })}</h4>
            {orders.length === 0 ? (
              <p className="text-[#848C94]">{t('assistant.noPlacedOrders')}</p>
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
                    className="flex min-h-[42px] w-full items-center justify-between rounded-xl border border-[#E6E8EC] bg-[#F8F9FB] px-3 py-2 text-left hover:border-[#6FA42A]"
                  >
                    <span>
                      <strong className="font-mono text-[#161616]">{ord.id}</strong> · {ord.restaurantNames.join(', ')}
                    </span>
                    <span className="font-mono font-bold text-[#6FA42A]">{formatInr(ord.total)}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </Modal>
      {/* Group Order Modal */}
      {groupOpen && (
        <GroupOrderModal
          user={user}
          onLoadedToCart={() => {
            void refreshCart();
            showToast('Group order loaded into your cart! Click Confirm Order to checkout.', 'success');
          }}
          onClose={() => setGroupOpen(false)}
        />
      )}

      {/* Live Custom Allergies Modal */}
      <Modal
        open={allergiesOpen}
        onClose={() => setAllergiesOpen(false)}
        title={t('assistant.manageAllergiesTitle')}
        subtitle={t('assistant.manageAllergiesSub')}
      >
        <div className="space-y-4 text-xs">
          <AllergenSelector
            selected={draftAllergens}
            onChange={setDraftAllergens}
            presets={meta?.allergens}
            uiLanguage={uiLanguage}
          />
          <div className="flex justify-end gap-2 border-t border-[#E6E8EC] pt-3">
            <Button variant="outline" size="sm" onClick={() => setAllergiesOpen(false)}>
              {t('common.close')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={savingAllergens}
              onClick={async () => {
                setSavingAllergens(true);
                try {
                  await updateProfile({ allergens: draftAllergens });
                  await refreshCart();
                  setAllergiesOpen(false);
                  showToast(
                    draftAllergens.length > 0
                      ? `Allergy guardrails active: blocking ${draftAllergens.map((a) => a.replace(/_/g, ' ')).join(', ')}`
                      : 'Allergy restrictions cleared',
                    'success',
                  );
                } catch (err) {
                  showToast(err instanceof Error ? err.message : 'Failed to save allergies', 'error');
                } finally {
                  setSavingAllergens(false);
                }
              }}
            >
              {t('assistant.saveAllergies')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
