import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useChat } from '../../context/ChatContext';
import { LANGUAGES } from '../../i18n';
import { OrderTrackerCard } from '../OrderTrackerCard';
import { PaymentSelectorCard } from '../PaymentSelectorCard';
import { ToolTraceList } from '../ToolTrace';
import { GenieMascot } from '../ui';

export function FloatingAskTwiggy() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    messages,
    sending,
    statusLine,
    developerView,
    uiLanguage,
    pendingVoiceDraft,
    clearPendingVoiceDraft,
    t,
    heading,
    drawerOpen,
    setDrawerOpen,
    sendMessage,
    startNewChat,
    confirmPreviewInChat,
    advanceOrder,
    cancelOrder,
    voice,
  } = useChat();

  const [input, setInput] = useState('');
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const langCfg = LANGUAGES[uiLanguage];

  useEffect(() => {
    if (pendingVoiceDraft) {
      setInput(pendingVoiceDraft);
      clearPendingVoiceDraft();
    }
  }, [pendingVoiceDraft, clearPendingVoiceDraft]);

  useEffect(() => {
    if (drawerOpen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, sending, drawerOpen]);

  if (pathname === '/assistant' || pathname.startsWith('/orders/')) {
    return null;
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || sending) return;
    const text = input;
    setInput('');
    void sendMessage(text);
  };

  return (
    <>
      {/* Floating Action Button */}
      {!drawerOpen && (
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          aria-label={t('common.askTwiggyAi')}
          className="fixed bottom-[76px] right-3 z-40 flex min-h-[44px] items-center gap-2 rounded-full border-2 border-[#FED7AA] bg-[#EA580C] py-1.5 pl-1.5 pr-3.5 text-xs font-extrabold text-white shadow-[0_12px_28px_rgba(234,88,12,0.38)] transition hover:scale-[1.03] hover:bg-[#C2410C] lg:bottom-6 lg:left-[268px] lg:right-auto"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white">
            <GenieMascot size={28} animated={false} />
          </span>
          <span className="flex flex-col items-start leading-tight">
            <span className="flex items-center gap-1 text-[11.5px]">
              <Sparkles className="h-3 w-3" />
              {t('common.askTwiggy')}
            </span>
            <span className="hidden text-[9.5px] font-semibold text-[#FFF1E8] sm:inline">{t('brand.aiGenie')}</span>
          </span>
        </button>
      )}

      {/* Slide-over Interactive Chat Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#0F172A]/45 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#CBD5E1] bg-[#F8FAFC] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#111526] px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#181D33] ring-1 ring-white/10">
                  <GenieMascot size={32} animated={false} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-white">
                    <span>{t('brand.name')}</span>
                    <span className="h-2 w-2 rounded-full bg-[#16A34A]" title={t('common.online')} />
                  </div>
                  <div className="text-[11px] font-medium text-[#94A3B8]">{heading}</div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => voice.setTtsEnabled((v) => !v)}
                  title={t('settings.ttsToggleTitle')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#181D33] hover:text-[#FB923C]"
                >
                  {voice.ttsEnabled ? <Volume2 className="h-4 w-4 text-[#FB923C]" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={startNewChat}
                  title={t('assistant.newChat')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#181D33] hover:text-[#FB923C]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate('/assistant');
                  }}
                  title={t('home.openFullChat')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#181D33] hover:text-[#FB923C]"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label={t('common.close')}
                  className="flex h-9 w-9 items-center justify-center rounded-lg text-[#CBD5E1] hover:bg-[#DC2626]/20 hover:text-[#FCA5A5]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Messages Area */}
            <div ref={scrollContainerRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              {messages.length === 0 && (
                <div className="rounded-2xl border border-[#FFD2B8] bg-white p-4 text-center">
                  <div className="mx-auto mb-2 flex justify-center">
                    <GenieMascot size={64} />
                  </div>
                  <p className="text-xs font-bold text-[#242424]">{t('assistant.welcome')}</p>
                  <div className="mt-3 grid gap-1.5">
                    {langCfg.samplePrompts.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => void sendMessage(p)}
                        className="rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] px-3 py-2 text-left text-xs font-semibold text-[#242424] transition hover:border-[#FF6B2C] hover:bg-[#FFF1E8]"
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
                    <div className="max-w-[84%] rounded-2xl rounded-br-sm border border-[#FED7AA] bg-[#FFEDD5] px-3.5 py-2 text-xs font-medium text-[#0F172A]">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full max-w-[94%]">
                      {msg.toolTraces && msg.toolTraces.length > 0 && (
                        <ToolTraceList traces={msg.toolTraces} developerView={developerView} />
                      )}
                      <div className="rounded-2xl rounded-tl-sm border border-[#E2E8F0] bg-[#F1F5F9] px-3.5 py-2.5 text-xs leading-relaxed text-[#0F172A] shadow-xs">
                        {msg.content ? (
                          <>
                            <div className="whitespace-pre-wrap">{msg.content}</div>
                            {!msg.streaming && (
                              <div className="mt-2 flex justify-end">
                                <button
                                  type="button"
                                  onClick={() => voice.speakMessage(msg.id, msg.content, true)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#FFF1E8] px-2 py-0.5 text-[10px] font-bold text-[#FF6B2C]"
                                >
                                  {voice.speaking && voice.speakingMessageId === msg.id ? (
                                    <>
                                      <Square className="h-2.5 w-2.5" /> {t('voice.stopReply')}
                                    </>
                                  ) : (
                                    <>
                                      <Volume2 className="h-2.5 w-2.5" /> {t('voice.playReply')}
                                    </>
                                  )}
                                </button>
                              </div>
                            )}
                          </>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-[#777777]">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF6B2C]" />
                            {statusLine || t('assistant.findingOptions')}
                          </span>
                        )}

                        {msg.options && msg.options.length > 0 && !msg.streaming && (
                          <div className="mt-2.5 space-y-1.5">
                            {msg.options.map((opt) => (
                              <div
                                key={`${opt.index}-${opt.dishId}`}
                                className="flex items-center justify-between gap-2 rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] px-2.5 py-2"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-bold text-[#242424]">
                                    {opt.index}. {opt.dishName}
                                  </div>
                                  <div className="truncate text-[10.5px] text-[#777777]">
                                    {opt.restaurantName} · ₹{opt.price} · ~{opt.etaMinutes}m
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  disabled={sending}
                                  onClick={() => void sendMessage(String(opt.index))}
                                  className="shrink-0 rounded-lg bg-[#FF6B2C] px-2.5 py-1 text-[11px] font-extrabold text-white hover:bg-[#E85A1B]"
                                >
                                  + {t('common.add')}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        {msg.quickActions && msg.quickActions.length > 0 && !msg.streaming && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {msg.quickActions.map((act) => (
                              <button
                                key={act.value}
                                type="button"
                                disabled={sending}
                                onClick={() => void sendMessage(act.value)}
                                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                                  act.value === 'checkout'
                                    ? 'bg-[#FF6B2C] text-white'
                                    : 'border border-[#FFD2B8] bg-[#FFF1E8] text-[#FF6B2C]'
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
                            onOpenFullTracker={(id) => {
                              setDrawerOpen(false);
                              navigate(`/orders/${id}`);
                            }}
                          />
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>

            {/* Composer */}
            <div className="pb-safe border-t border-[#E2E8F0] bg-white p-3">
              {voice.error && (
                <div className="mb-2 rounded-xl bg-[#FEF3C7] px-3 py-1.5 text-[11px] font-medium text-[#B45309]">
                  {voice.error}
                </div>
              )}
              <form
                onSubmit={submit}
                className="flex items-center gap-2 rounded-2xl border border-[#CBD5E1] bg-[#F8FAFC] p-1.5 pl-3 focus-within:border-[#EA580C] focus-within:bg-white"
              >
                <button
                  type="button"
                  onClick={() => void voice.toggleListening()}
                  title={`Voice input (${voice.speechLang})`}
                  className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl transition ${
                    voice.listening || voice.speaking
                      ? 'animate-pulse bg-[#DC2626] text-white'
                      : 'text-[#475569] hover:bg-[#FFEDD5] hover:text-[#EA580C]'
                  }`}
                >
                  {voice.listening || voice.speaking ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
                </button>
                <input
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={langCfg.placeholder}
                  disabled={sending}
                  className="min-w-0 flex-1 bg-transparent text-xs text-[#0F172A] outline-none placeholder:text-[#64748B]"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#EA580C] text-white hover:bg-[#C2410C] disabled:opacity-45"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
