import { useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  Globe,
  HelpCircle,
  Info,
  Lock,
  MessageSquare,
  Mic,
  RotateCcw,
  ShieldCheck,
  UserCheck,
  Volume2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_LIST, LANGUAGES, type AiResponseLanguage, type VoicePreferenceLanguage } from '../i18n';
import type { PrimaryLanguage } from '../i18n/translations';

const FAQS = [
  {
    q: 'How does Twiggy Genie protect me from allergens & dietary mistakes?',
    a: 'Every restaurant search, menu view, cart addition, and MCP tool execution validates each dish against your profile diet (Veg, Jain, Eggetarian, Non-Veg) and blocked allergens in server-side code before items can enter your cart.',
  },
  {
    q: 'Why does Twiggy ask for confirmation before placing orders?',
    a: 'Order placement always requires a short-lived server confirmation ID from preview_order, and carts exceeding ₹2,000 require an extra explicit double-confirmation.',
  },
  {
    q: 'How do I connect Claude Desktop or Cursor to Twiggy MCP?',
    a: 'Open Profile -> Connect AI Assistant (MCP), create a personal bearer token, and copy the JSON config or MCP Inspector command pointing to the /mcp Streamable HTTP endpoint.',
  },
  {
    q: 'Are UPI or Card payments real?',
    a: 'No. Payment selection in this platform is demo-only. UPI screenshot uploads are recorded as Unverified (demo) and no real card data is collected or processed.',
  },
];

export function SettingsSupportPage() {
  const { user, meta } = useAuth();
  const {
    uiLanguage,
    setUiLanguage,
    aiLanguage,
    setAiLanguage,
    voiceLanguage,
    setVoiceLanguage,
    effectiveVoiceLang,
    t,
    developerView,
    setDeveloperView,
    voice,
  } = useChat();
  const { notifications, updateNotifications, resetOnboarding } = usePreferences();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [supportSubject, setSupportSubject] = useState('');
  const [supportBody, setSupportBody] = useState('');
  const [supportBoundaryNote, setSupportBoundaryNote] = useState('');

  const handleSupportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSupportBoundaryNote(
      'No remote helpdesk/ticketing API endpoint is configured on this backend. Copy your message or inspect local MCP / server logs for troubleshooting.',
    );
  };

  const activeVoiceCfg = LANGUAGES[effectiveVoiceLang];

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">{t('settings.title')}</h1>
        <p className="text-xs text-[#777777]">{t('settings.subtitle')}</p>
      </div>

      {/* Dedicated 3-Part Independent Language & Voice Settings */}
      <Card className="space-y-5 border-[#FFD2B8]">
        <div className="border-b border-[#F3E8E0] pb-3">
          <div className="flex items-center gap-2">
            <Globe className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">{t('settings.langSectionTitle')}</h2>
          </div>
          <p className="mt-1 text-xs text-[#777777]">{t('settings.langSectionSub')}</p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {/* 1. UI Language */}
          <label className="block rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3.5 text-xs">
            <span className="mb-1 block font-extrabold text-[#242424]">{t('settings.uiLanguageLabel')}</span>
            <span className="mb-2.5 block text-[11px] text-[#777777]">{t('settings.uiLanguageHint')}</span>
            <select
              aria-label={t('settings.uiLanguageLabel')}
              value={uiLanguage}
              onChange={(e) => {
                const next = e.target.value as PrimaryLanguage;
                setUiLanguage(next);
                showToast(`${LANGUAGES[next].label}`, 'success');
              }}
              className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-white px-3 text-xs font-extrabold text-[#242424] outline-none focus:border-[#FF6B2C]"
            >
              {LANGUAGE_LIST.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} — {l.englishName}
                </option>
              ))}
            </select>
          </label>

          {/* 2. AI Conversation Response Language */}
          <label className="block rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3.5 text-xs">
            <span className="mb-1 block font-extrabold text-[#242424]">{t('settings.aiLanguageLabel')}</span>
            <span className="mb-2.5 block text-[11px] text-[#777777]">{t('settings.aiLanguageHint')}</span>
            <select
              aria-label={t('settings.aiLanguageLabel')}
              value={aiLanguage}
              onChange={(e) => {
                const next = e.target.value as AiResponseLanguage;
                setAiLanguage(next);
                showToast(
                  next === 'auto' ? t('assistant.aiAuto') : `${LANGUAGES[next].label}`,
                  'success',
                );
              }}
              className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-white px-3 text-xs font-extrabold text-[#242424] outline-none focus:border-[#FF6B2C]"
            >
              <option value="auto">{t('settings.aiAutoOption')}</option>
              {LANGUAGE_LIST.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} — {l.englishName}
                </option>
              ))}
            </select>
          </label>

          {/* 3. Voice Input/Output Language */}
          <label className="block rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3.5 text-xs">
            <span className="mb-1 block font-extrabold text-[#242424]">{t('settings.voiceLanguageLabel')}</span>
            <span className="mb-2.5 block text-[11px] text-[#777777]">{t('settings.voiceLanguageHint')}</span>
            <select
              aria-label={t('settings.voiceLanguageLabel')}
              value={voiceLanguage}
              onChange={(e) => {
                const next = e.target.value as VoicePreferenceLanguage;
                setVoiceLanguage(next);
                showToast('Voice preference saved', 'success');
              }}
              className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-white px-3 text-xs font-extrabold text-[#242424] outline-none focus:border-[#FF6B2C]"
            >
              <option value="auto">{t('settings.voiceFollowAi')}</option>
              {LANGUAGE_LIST.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.speechLang})
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Voice Controls & Verified Provider Status */}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Volume2 className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B2C]" />
              <div>
                <div className="font-extrabold text-[#242424]">{t('settings.ttsToggleTitle')}</div>
                <div className="mt-0.5 text-[11px] text-[#777777]">{t('settings.ttsToggleDesc')}</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={voice.ttsEnabled}
              onChange={(e) => voice.setTtsEnabled(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#FF6B2C]"
            />
          </label>

          <label className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3.5 text-xs">
            <div className="flex items-start gap-2.5">
              <Mic className="mt-0.5 h-4 w-4 shrink-0 text-[#FF6B2C]" />
              <div>
                <div className="font-extrabold text-[#242424]">{t('settings.editSpeechTitle')}</div>
                <div className="mt-0.5 text-[11px] text-[#777777]">{t('settings.editSpeechDesc')}</div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={voice.editBeforeSend}
              onChange={(e) => voice.setEditBeforeSend(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#FF6B2C]"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#F0E3DA] bg-white px-3.5 py-2.5 text-[11px] text-[#777777]">
          <span>
            Active STT/TTS Locale: <strong className="font-mono text-[#242424]">{activeVoiceCfg.speechLang}</strong> ·{' '}
            {voice.voiceCapability.hasExactTtsVoice
              ? t('voice.ttsNativeReady', { voice: voice.voiceCapability.matchedVoiceName ?? activeVoiceCfg.speechLang })
              : t('voice.ttsFallbackNotice', { lang: activeVoiceCfg.speechLang })}
          </span>
          <Badge tone={voice.voiceCapability.sttSupported ? 'success' : 'warning'}>
            {voice.voiceCapability.sttSupported ? 'Web Speech STT Ready' : 'Chrome/Edge Recommended'}
          </Badge>
        </div>
      </Card>

      {/* Account Settings */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#F3E8E0] pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">{t('settings.accountSettings')}</h2>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/profile')}>
            {t('settings.editProfileDiet')}
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="flex items-center justify-between rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] px-4 py-3 text-xs">
            <div>
              <div className="font-extrabold text-[#242424]">{t('settings.devViewTitle')}</div>
              <div className="text-[11px] text-[#777777]">{t('settings.devViewDesc')}</div>
            </div>
            <input
              type="checkbox"
              aria-label="Developer view"
              checked={developerView}
              onChange={(e) => setDeveloperView(e.target.checked)}
              className="h-4 w-4 accent-[#FF6B2C]"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] px-4 py-3 text-xs">
            <div>
              <div className="font-extrabold text-[#242424]">{t('settings.onboardingTitle')}</div>
              <div className="text-[11px] text-[#777777]">{t('settings.onboardingDesc')}</div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={() => {
                resetOnboarding();
                navigate('/onboarding');
              }}
            >
              {t('settings.replayOnboarding')}
            </Button>
          </div>
        </div>
      </Card>

      {/* Notification Preferences */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-[#F3E8E0] pb-3">
          <Bell className="h-4 w-4 text-[#FF6B2C]" />
          <h2 className="text-base font-extrabold text-[#242424]">{t('settings.notifTitle')}</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              {
                key: 'orderUpdates',
                title: t('settings.notifOrders'),
                desc: t('settings.notifOrdersDesc'),
              },
              {
                key: 'aiRecommendations',
                title: t('settings.notifAi'),
                desc: t('settings.notifAiDesc'),
              },
              {
                key: 'offersAndDeals',
                title: t('settings.notifOffers'),
                desc: t('settings.notifOffersDesc'),
              },
              {
                key: 'soundEffects',
                title: t('settings.notifSound'),
                desc: t('settings.notifSoundDesc'),
              },
            ] as const
          ).map((pref) => (
            <label
              key={pref.key}
              className="flex cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3.5 text-xs"
            >
              <div>
                <div className="font-extrabold text-[#242424]">{pref.title}</div>
                <div className="mt-0.5 text-[11px] text-[#777777]">{pref.desc}</div>
              </div>
              <input
                type="checkbox"
                checked={notifications[pref.key]}
                onChange={(e) => {
                  updateNotifications({ [pref.key]: e.target.checked });
                  showToast(t('common.save'), 'success');
                }}
                className="h-4 w-4 shrink-0 accent-[#FF6B2C]"
              />
            </label>
          ))}
        </div>
      </Card>

      {/* Privacy & Terms */}
      <div className="grid gap-6 md:grid-cols-2">
        <Card className="space-y-2.5">
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-[#22A06B]" />
            <h2 className="text-base font-extrabold text-[#242424]">{t('settings.privacyTitle')}</h2>
          </div>
          <p className="text-xs leading-relaxed text-[#777777]">{t('settings.privacyDesc')}</p>
        </Card>

        <Card className="space-y-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">{t('settings.termsTitle')}</h2>
          </div>
          <p className="text-xs leading-relaxed text-[#777777]">{t('settings.termsDesc')}</p>
        </Card>
      </div>

      {/* FAQ Accordion */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-[#F3E8E0] pb-3">
          <HelpCircle className="h-4 w-4 text-[#FF6B2C]" />
          <h2 className="text-base font-extrabold text-[#242424]">{t('settings.faqTitle')}</h2>
        </div>

        <div className="space-y-2">
          {FAQS.map((item, idx) => {
            const open = openFaqIdx === idx;
            return (
              <div key={item.q} className="overflow-hidden rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC]">
                <button
                  type="button"
                  onClick={() => setOpenFaqIdx(open ? null : idx)}
                  className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-extrabold text-[#242424]"
                >
                  <span>{item.q}</span>
                  {open ? (
                    <ChevronUp className="h-4 w-4 shrink-0 text-[#FF6B2C]" />
                  ) : (
                    <ChevronDown className="h-4 w-4 shrink-0 text-[#777777]" />
                  )}
                </button>
                {open && (
                  <div className="border-t border-[#F3E8E0] bg-white px-4 py-3 text-xs leading-relaxed text-[#777777]">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </Card>

      {/* Contact Support + About */}
      <div id="support" className="grid gap-6 md:grid-cols-12">
        <Card className="space-y-3 md:col-span-7">
          <div className="flex items-center gap-2">
            <MessageSquare className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">{t('settings.contactSupport')}</h2>
          </div>
          <form onSubmit={handleSupportSubmit} className="space-y-3 text-xs">
            <input
              required
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              placeholder={t('settings.subjectPlaceholder')}
              className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#FF6B2C]"
            />
            <textarea
              required
              rows={3}
              value={supportBody}
              onChange={(e) => setSupportBody(e.target.value)}
              placeholder={t('settings.bodyPlaceholder')}
              className="w-full rounded-xl border border-[#E8D5C7] p-3 text-sm outline-none focus:border-[#FF6B2C]"
            />
            {supportBoundaryNote && (
              <div className="rounded-xl border border-[#FDE2AD] bg-[#FFF7E6] p-3 text-xs text-[#B45309]">
                {supportBoundaryNote}
              </div>
            )}
            <Button type="submit" variant="primary" size="sm">
              {t('settings.submitSupport')}
            </Button>
          </form>
        </Card>

        <Card className="space-y-3 md:col-span-5">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">{t('settings.aboutTitle')}</h2>
          </div>
          <div className="space-y-2 text-xs text-[#777777]">
            <p className="font-bold text-[#242424]">
              {t('brand.name')} — &ldquo;{t('brand.tagline')}&rdquo;
            </p>
            <p>{t('brand.safeMcpFooter')}</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Badge tone="accent">7 Languages</Badge>
              <Badge tone="success">120 Kitchens · 3,000 Dishes</Badge>
              <Badge tone="neutral">{meta?.llm.provider ?? 'MCP Planner'}</Badge>
            </div>
            <div className="rounded-xl border border-[#F0E3DA] bg-[#FFFDFC] p-3 font-mono text-[11px]">
              User: {user?.id}
              <br />
              City: {user?.city}
            </div>
          </div>
        </Card>
      </div>
    </div>
  );
}
