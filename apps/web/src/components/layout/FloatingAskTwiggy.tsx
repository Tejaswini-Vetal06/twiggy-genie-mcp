import { useEffect, useRef, useState } from 'react';
import {
  Maximize2,
  Mic,
  MicOff,
  RotateCcw,
  Send,
  Sparkles,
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

const DRAWER_PROMPTS = [
  'I want something spicy.',
  'Suggest dinner under ₹300.',
  'Find vegetarian restaurants.',
  'Order my previous meal.',
];

export function FloatingAskTwiggy() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const {
    messages,
    sending,
    statusLine,
    developerView,
    language,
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
  const langCfg = LANGUAGES[language];

  useEffect(() => {
    if (drawerOpen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight;
    }
  }, [messages, sending, drawerOpen]);

  // Hide floating widget on dedicated AI Assistant page
  if (pathname === '/assistant') {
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
          aria-label="Open Ask Twiggy AI assistant"
          className="fixed bottom-[70px] right-3 z-40 flex items-center gap-2 rounded-full border-2 border-[#FFD2B8] bg-[#FF6B2C] py-1.5 pl-1.5 pr-3.5 text-xs font-extrabold text-white shadow-[0_12px_28px_rgba(255,107,44,0.35)] transition hover:scale-[1.03] hover:bg-[#E85A1B] lg:bottom-6 lg:left-[284px] lg:right-auto"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-white">
            <GenieMascot size={28} animated={false} />
          </span>
          <span className="flex flex-col items-start leading-tight">
            <span className="flex items-center gap-1 text-[11.5px]">
              <Sparkles className="h-3 w-3" />
              Ask Twiggy
            </span>
            <span className="hidden text-[9.5px] font-semibold text-[#FFF1E8] sm:inline">AI Food Genie</span>
          </span>
        </button>
      )}

      {/* Slide-over Interactive Chat Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#242424]/35 backdrop-blur-[2px]">
          <div className="flex h-full w-full max-w-md flex-col border-l border-[#F0E3DA] bg-[#FFFDFC] shadow-2xl">
            {/* Drawer Header */}
            <div className="flex items-center justify-between border-b border-[#F0E3DA] bg-white px-4 py-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FFF1E8]">
                  <GenieMascot size={32} animated={false} />
                </div>
                <div>
                  <div className="flex items-center gap-1.5 text-sm font-extrabold text-[#242424]">
                    <span>Twiggy Genie</span>
                    <span className="h-2 w-2 rounded-full bg-[#22A06B]" title="Online" />
                  </div>
                  <div className="text-[11px] font-medium text-[#777777]">{heading}</div>
                </div>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => voice.setTtsEnabled((v) => !v)}
                  title="Toggle voice replies"
                  className="rounded-lg p-1.5 text-[#777777] hover:bg-[#FFF1E8] hover:text-[#FF6B2C]"
                >
                  {voice.ttsEnabled ? <Volume2 className="h-4 w-4 text-[#FF6B2C]" /> : <VolumeX className="h-4 w-4" />}
                </button>
                <button
                  type="button"
                  onClick={startNewChat}
                  title="New conversation"
                  className="rounded-lg p-1.5 text-[#777777] hover:bg-[#FFF1E8] hover:text-[#FF6B2C]"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDrawerOpen(false);
                    navigate('/assistant');
                  }}
                  title="Expand to full screen"
                  className="rounded-lg p-1.5 text-[#777777] hover:bg-[#FFF1E8] hover:text-[#FF6B2C]"
                >
                  <Maximize2 className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close Ask Twiggy drawer"
                  className="rounded-lg p-1.5 text-[#777777] hover:bg-[#FDEEEE] hover:text-[#E5484D]"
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
                  <p className="text-xs font-bold text-[#242424]">
                    Hi! I&apos;m Twiggy, your personal food genie. Tell me what you&apos;re craving, and I&apos;ll help
                    you find the perfect meal!
                  </p>
                  <div className="mt-3 grid gap-1.5">
                    {DRAWER_PROMPTS.map((p) => (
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
                    <div className="max-w-[84%] rounded-2xl rounded-br-sm bg-[#242424] px-3.5 py-2 text-xs font-medium text-white">
                      {msg.content}
                    </div>
                  ) : (
                    <div className="w-full max-w-[94%]">
                      {msg.toolTraces && msg.toolTraces.length > 0 && (
                        <ToolTraceList traces={msg.toolTraces} developerView={developerView} />
                      )}
                      <div className="rounded-2xl rounded-tl-sm border border-[#F0E3DA] bg-white px-3.5 py-2.5 text-xs leading-relaxed text-[#242424] shadow-xs">
                        {msg.content ? (
                          <div className="whitespace-pre-wrap">{msg.content}</div>
                        ) : (
                          <span className="inline-flex items-center gap-2 text-[#777777]">
                            <span className="h-2 w-2 animate-pulse rounded-full bg-[#FF6B2C]" />
                            {statusLine || 'Finding the best options...'}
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
                                  + Add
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
            <div className="border-t border-[#F0E3DA] bg-white p-3">
              {voice.error && (
                <div className="mb-2 rounded-xl bg-[#FFF7E6] px-3 py-1.5 text-[11px] font-medium text-[#B45309]">
                  {voice.error}
                </div>
              )}
              <form
                onSubmit={submit}
                className="flex items-center gap-2 rounded-2xl border border-[#E8D5C7] bg-[#FFFDFC] p-1.5 pl-3 focus-within:border-[#FF6B2C] focus-within:bg-white"
              >
                <button
                  type="button"
                  onClick={() => void voice.toggleListening()}
                  title={`Voice input (${langCfg.speechLang})`}
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl transition ${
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
                  placeholder="Ask Twiggy what you're craving..."
                  disabled={sending}
                  className="min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-[#9E948C]"
                />
                <button
                  type="submit"
                  disabled={sending || !input.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FF6B2C] text-white hover:bg-[#E85A1B] disabled:opacity-45"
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
