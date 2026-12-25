import { useEffect, useRef, useState } from 'react';
import {
  Clock,
  Code2,
  History,
  MessageSquare,
  Mic,
  MicOff,
  Navigation,
  Plus,
  RotateCcw,
  Send,
  ShoppingBag,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { OrderTrackerCard } from '../components/OrderTrackerCard';
import { PaymentSelectorCard } from '../components/PaymentSelectorCard';
import { ToolTraceList } from '../components/ToolTrace';
import { Badge, Button, Card, FoodImage, GenieMascot, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useChat } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_LIST, LANGUAGES, type AiResponseLanguage } from '../i18n';
import { formatInr, getSpiceMeta } from '../utils/format';

const ACTIVE_ORDER_STATUSES = new Set(['PLACED', 'ACCEPTED', 'PREPARING', 'OUT_FOR_DELIVERY']);

function renderFormattedLine(line: string): React.ReactNode[] {
  const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-extrabold text-[#242424]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code key={idx} className="rounded bg-[#FFF1E8] px-1 py-0.5 font-mono text-[11px] text-[#FF6B2C]">
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith('*') && part.endsWith('*')) {
      return (
        <em key={idx} className="italic text-[#777777]">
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
  const { cart } = useCart();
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
  const [selectedQtyByDish, setSelectedQtyByDish] = useState<Record<string, number>>({});
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  const activePromptLang = aiLanguage !== 'auto' ? aiLanguage : uiLanguage;
  const langCfg = LANGUAGES[activePromptLang];
  const latestActiveOrder = orders.find((o) => ACTIVE_ORDER_STATUSES.has(o.status)) ?? null;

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

  const handlePreviewCartFromPanel = async () => {
    try {
      const res = await api.previewOrder();
      appendAssistantMessage({
        content: res.preview.requiresHighValueReconfirmation
          ? `Order preview ready! Total is **₹${res.preview.total}** (above ₹2,000), so explicit double confirmation is required.`
          : `${t('assistant.preview')} — **₹${res.preview.total}**`,
        preview: res.preview,
      });
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Preview failed', 'error');
    }
  };

  return (
    <div className="mx-auto flex h-full max-w-7xl flex-col lg:flex-row">
      {/* Main Conversational Column */}
      <div className="flex min-w-0 flex-1 flex-col bg-[#FFFDFC]">
        {/* Assistant Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0E3DA] bg-white px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="relative flex h-10 w-10 items-center justify-center rounded-2xl bg-[#FFF1E8]">
              <GenieMascot size={36} animated={false} />
              <span
                className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-white bg-[#22A06B]"
                title={t('common.online')}
              />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-sm font-extrabold text-[#242424]">{t('brand.name')}</h1>
                <Badge tone="success" className="text-[10px]">
                  {t('common.online')}
                </Badge>
              </div>
              <p className="text-[11px] font-medium text-[#777777]">{heading}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {/* Independent AI Reply Language Switcher (does not override UI language!) */}
            <label
              title={t('settings.aiLanguageHint')}
              className="inline-flex items-center gap-1 rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] px-2.5 py-1.5 text-xs font-bold text-[#242424]"
            >
              <MessageSquare className="h-3.5 w-3.5 text-[#FF6B2C]" />
              <span className="hidden text-[11px] text-[#777777] sm:inline">{t('assistant.aiReplyLang')}:</span>
              <select
                aria-label={t('assistant.aiReplyLang')}
                value={aiLanguage}
                onChange={(e) => setAiLanguage(e.target.value as AiResponseLanguage)}
                className="bg-transparent font-extrabold text-[#242424] outline-none"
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
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${
                developerView
                  ? 'border-[#242424] bg-[#242424] text-white'
                  : 'border-[#F0E3DA] bg-white text-[#777777] hover:text-[#242424]'
              }`}
              title={t('settings.devViewTitle')}
            >
              <Code2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">{t('assistant.developer')}</span>
            </button>

            <button
              type="button"
              onClick={() => voice.setTtsEnabled((v) => !v)}
              className={`rounded-xl border p-2 transition ${
                voice.ttsEnabled
                  ? 'border-[#FF6B2C] bg-[#FFF1E8] text-[#FF6B2C]'
                  : 'border-[#F0E3DA] bg-white text-[#777777]'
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
              <span className="hidden sm:inline">{t('assistant.history')}</span>
            </Button>

            <Button
              variant="secondary"
              size="sm"
              onClick={startNewChat}
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              {t('assistant.newChat')}
            </Button>

            {latestActiveOrder && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate(`/orders/${latestActiveOrder.id}`)}
                leftIcon={<Navigation className="h-3.5 w-3.5" />}
              >
                {t('assistant.trackOrder')}
              </Button>
            )}
          </div>
        </div>

        {/* Message Stream */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto px-4 py-5 sm:px-6">
          <div className="mx-auto max-w-3xl space-y-5">
            {messages.length === 0 && (
              <Card className="border-[#FFD2B8] bg-gradient-to-br from-[#FFF1E8]/70 via-white to-[#FFFDFC] text-center">
                <div className="mx-auto mb-3 flex justify-center">
                  <GenieMascot size={86} mood="waving" />
                </div>
                <h2 className="text-lg font-extrabold text-[#242424]">{heading}</h2>
                <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-[#777777]">
                  {t('assistant.welcome')}
                </p>
                <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                  {langCfg.samplePrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="rounded-2xl border border-[#F0E3DA] bg-white px-4 py-3 text-left text-xs font-bold text-[#242424] shadow-2xs transition hover:border-[#FF6B2C] hover:bg-[#FFF1E8]"
                    >
                      <Sparkles className="mr-1.5 inline h-3.5 w-3.5 text-[#FF6B2C]" />
                      {prompt}
                    </button>
                  ))}
                </div>
              </Card>
            )}

            {messages.map((msg) => (
              <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                {msg.role === 'user' ? (
                  <div className="max-w-[82%] space-y-1 text-right">
                    <div className="rounded-2xl rounded-br-xs bg-[#242424] px-4 py-2.5 text-sm leading-relaxed text-white shadow-xs">
                      {msg.content}
                    </div>
                    {msg.createdAt && (
                      <div className="px-1 text-[10px] font-medium text-[#777777]">
                        {formatMessageTime(msg.createdAt)}
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="w-full max-w-[94%] space-y-1.5">
                    {msg.toolTraces && msg.toolTraces.length > 0 && (
                      <ToolTraceList traces={msg.toolTraces} developerView={developerView} />
                    )}

                    <div className="rounded-2xl rounded-tl-xs border border-[#F0E3DA] bg-white px-4 py-3.5 text-sm leading-relaxed text-[#242424] shadow-xs">
                      {msg.content ? (
                        <div className="space-y-1 whitespace-pre-wrap">
                          {msg.content.split('\n').map((line, i) => (
                            <div key={i}>{renderFormattedLine(line)}</div>
                          ))}
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#777777]">
                          <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF6B2C]" />
                          <span className="h-2 w-2 animate-pulse rounded-full bg-[#FFD2B8]" />
                          <span>{statusLine || t('assistant.thinking')}</span>
                        </div>
                      )}

                      {/* Rich Food Recommendation Cards */}
                      {msg.options && msg.options.length > 0 && !msg.streaming && (
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {msg.options.map((opt) => {
                            const qty = selectedQtyByDish[opt.dishId] ?? 1;
                            const spice = getSpiceMeta(opt.spiceLevel ?? 0);
                            return (
                              <div
                                key={`${opt.index}-${opt.dishId}`}
                                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] transition hover:border-[#FFD2B8]"
                              >
                                <div className="flex gap-3 p-3">
                                  <FoodImage
                                    nameOrCuisine={opt.dishName}
                                    seedId={opt.dishId}
                                    alt={opt.dishName}
                                    className="h-20 w-20 shrink-0 rounded-xl"
                                  />
                                  <div className="min-w-0 flex-1">
                                    <div className="flex items-start justify-between gap-1">
                                      <span className="rounded-md bg-[#FFF1E8] px-1.5 py-0.5 text-[10px] font-extrabold text-[#FF6B2C]">
                                        #{opt.index}
                                      </span>
                                      <Badge tone="success" className="text-[10px]">
                                        {t('common.available')}
                                      </Badge>
                                    </div>
                                    <h4 className="mt-1 truncate text-xs font-extrabold text-[#242424]">
                                      {opt.dishName}
                                    </h4>
                                    <p className="truncate text-[11px] text-[#777777]">{opt.restaurantName}</p>
                                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px]">
                                      <span className="font-extrabold text-[#242424]">{formatInr(opt.price)}</span>
                                      <span className="inline-flex items-center gap-0.5 text-[#777777]">
                                        <Clock className="h-3 w-3 text-[#FF6B2C]" />~{opt.etaMinutes}m
                                      </span>
                                      {spice.peppers && <span>{spice.peppers}</span>}
                                    </div>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between gap-2 border-t border-[#F3E8E0] bg-white px-3 py-2">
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
                                      className="h-7 rounded-lg border border-[#E8D5C7] bg-[#FFFDFC] px-1.5 text-xs font-bold"
                                    >
                                      {[1, 2, 3, 4, 5].map((n) => (
                                        <option key={n} value={n}>
                                          {t('common.qty')} {n}
                                        </option>
                                      ))}
                                    </select>
                                    <Link
                                      to={`/dishes/${opt.dishId}?restaurant=${encodeURIComponent(opt.restaurantId)}`}
                                      className="text-[11px] font-bold text-[#777777] hover:text-[#FF6B2C] hover:underline"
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

                    <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[10.5px] text-[#777777]">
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
                          className="inline-flex items-center gap-1 rounded-lg border border-[#F0E3DA] bg-white px-2 py-0.5 text-[10.5px] font-bold text-[#FF6B2C] transition hover:border-[#FF6B2C] hover:bg-[#FFF1E8]"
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
        <div className="border-t border-[#F0E3DA] bg-white px-4 py-3 sm:px-6">
          {(voice.listening || voice.speaking || voice.error || voiceDraftReady) && (
            <div className="mx-auto mb-2.5 max-w-3xl space-y-1.5">
              {voice.listening && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] px-3 py-2 text-xs font-bold text-[#E5484D]">
                  <span className="inline-flex items-center gap-2">
                    <span className="h-2 w-2 animate-pulse rounded-full bg-[#E5484D]" />
                    {t('voice.listening', { lang: voice.speechLang })}
                    {voice.interimText && <span className="font-normal italic text-[#242424]">“{voice.interimText}”</span>}
                  </span>
                  <button
                    type="button"
                    onClick={voice.stopAll}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#E5484D]"
                  >
                    {t('common.stop')}
                  </button>
                </div>
              )}
              {!voice.listening && voice.speaking && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FFD2B8] bg-[#FFF1E8] px-3 py-2 text-xs font-bold text-[#FF6B2C]">
                  <span>{t('voice.speaking')}</span>
                  <button
                    type="button"
                    onClick={voice.stopAll}
                    className="rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#FF6B2C]"
                  >
                    {t('common.stop')}
                  </button>
                </div>
              )}
              {voiceDraftReady && (
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C5ECD9] bg-[#EAF8F1] px-3 py-1.5 text-xs font-semibold text-[#22A06B]">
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
                <div className="flex items-center justify-between gap-2 rounded-xl border border-[#FDE2AD] bg-[#FFF7E6] px-3 py-2 text-xs font-medium text-[#B45309]">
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
            className="mx-auto flex max-w-3xl items-center gap-2 rounded-2xl border border-[#E8D5C7] bg-[#FFFDFC] p-1.5 pl-3 focus-within:border-[#FF6B2C] focus-within:bg-white"
          >
            <button
              type="button"
              onClick={() => void voice.toggleListening()}
              title={voice.listening || voice.speaking ? t('common.stop') : `Voice (${voice.speechLang})`}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                voice.listening || voice.speaking
                  ? 'animate-pulse bg-[#E5484D] text-white'
                  : 'text-[#777777] hover:bg-[#FFF1E8] hover:text-[#FF6B2C]'
              }`}
            >
              {voice.listening || voice.speaking ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={langCfg.placeholder}
              disabled={sending}
              className="min-w-0 flex-1 bg-transparent py-2 text-sm text-[#242424] outline-none placeholder:text-[#9E948C]"
            />
            <Button
              type="submit"
              disabled={sending || !input.trim()}
              size="md"
              className="h-10 rounded-xl px-4"
              rightIcon={<Send className="h-4 w-4" />}
            >
              {t('common.send')}
            </Button>
          </form>

          <div className="mx-auto mt-1.5 flex max-w-3xl flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-[#777777]">
            <label className="inline-flex cursor-pointer items-center gap-1.5">
              <input
                type="checkbox"
                checked={voice.editBeforeSend}
                onChange={(e) => voice.setEditBeforeSend(e.target.checked)}
                className="h-3.5 w-3.5 accent-[#FF6B2C]"
              />
              <span>{t('voice.editBeforeSend')}</span>
            </label>
            <span className="font-mono text-[10.5px]">STT/TTS: {voice.speechLang}</span>
          </div>
        </div>
      </div>

      {/* Live Cart & Safety Context Side Panel (Desktop xl) */}
      <aside className="hidden w-80 shrink-0 flex-col border-l border-[#F0E3DA] bg-white p-4 xl:flex">
        <div className="flex items-center justify-between border-b border-[#F3E8E0] pb-3">
          <div className="flex items-center gap-2 text-sm font-extrabold text-[#242424]">
            <ShoppingBag className="h-4 w-4 text-[#FF6B2C]" />
            {t('assistant.liveCart', { count: cart?.itemCount ?? 0 })}
          </div>
          <Link to="/cart" className="text-xs font-bold text-[#FF6B2C] hover:underline">
            {t('assistant.fullCart')}
          </Link>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto py-3">
          {!cart || cart.items.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E8D5C7] bg-[#FFFDFC] p-5 text-center text-xs text-[#777777]">
              {t('assistant.emptyCartHint')}
            </div>
          ) : (
            cart.items.map((item) => (
              <div key={item.dishId} className="rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] p-2.5 text-xs">
                <div className="flex justify-between gap-2 font-bold text-[#242424]">
                  <span className="truncate">
                    {item.quantity}× {item.name}
                  </span>
                  <span>{formatInr(item.lineTotal)}</span>
                </div>
                <div className="mt-0.5 truncate text-[11px] text-[#777777]">{item.restaurantName}</div>
                {item.notes && <div className="mt-1 text-[10.5px] italic text-[#777777]">{item.notes}</div>}
              </div>
            ))
          )}
        </div>

        {cart && cart.items.length > 0 && (
          <div className="space-y-3 border-t border-[#F3E8E0] pt-3">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#777777]">{t('assistant.estimatedTotal')}</span>
              <span className="text-base font-extrabold text-[#242424]">{formatInr(cart.total)}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" size="sm" onClick={() => void handlePreviewCartFromPanel()}>
                {t('assistant.preview')}
              </Button>
              <Button variant="primary" size="sm" onClick={() => navigate('/checkout')}>
                {t('assistant.checkout')}
              </Button>
            </div>
          </div>
        )}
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
            <h4 className="mb-2 font-extrabold text-[#242424]">
              {t('assistant.currentConv', { count: messages.length })}
            </h4>
            {messages.length === 0 ? (
              <p className="rounded-xl bg-[#FFFDFC] p-3 text-[#777777]">{t('assistant.noMessages')}</p>
            ) : (
              <div className="max-h-48 space-y-1.5 overflow-y-auto rounded-xl border border-[#F0E3DA] p-2.5">
                {messages.map((m) => (
                  <div key={m.id} className="flex justify-between gap-2 border-b border-[#F5ECE4] pb-1.5 last:border-0">
                    <span className="truncate font-medium text-[#242424]">
                      <strong className="text-[#FF6B2C]">{m.role === 'user' ? t('common.you') : 'Twiggy'}:</strong>{' '}
                      {m.content}
                    </span>
                    <span className="shrink-0 text-[10px] text-[#777777]">{formatMessageTime(m.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div>
            <h4 className="mb-2 font-extrabold text-[#242424]">{t('assistant.pastOrders', { count: orders.length })}</h4>
            {orders.length === 0 ? (
              <p className="text-[#777777]">{t('assistant.noPlacedOrders')}</p>
            ) : (
              <div className="space-y-1.5">
                {orders.slice(0, 5).map((ord) => (
                  <button
                    key={ord.id}
                    type="button"
                    onClick={() => {
                      setHistoryOpen(false);
                      void sendMessage(`Track order ${ord.id}`);
                    }}
                    className="flex w-full items-center justify-between rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] px-3 py-2 text-left hover:border-[#FF6B2C]"
                  >
                    <span>
                      <strong className="font-mono text-[#242424]">{ord.id}</strong> · {ord.restaurantNames.join(', ')}
                    </span>
                    <span className="font-bold text-[#FF6B2C]">{formatInr(ord.total)}</span>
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
