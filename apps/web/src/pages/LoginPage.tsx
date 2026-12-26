import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Users,
  Wifi,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { AllergenSelector } from '../components/AllergenSelector';
import { GenieLogo } from '../components/GenieLogo';
import { Button, GenieMascot, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_LIST, translateDiet } from '../i18n';
import type { PrimaryLanguage } from '../i18n/translations';
import type { Diet } from '../types';

const DIET_VALUES: Diet[] = ['veg', 'jain', 'eggetarian', 'nonveg'];

const LIVE_DEMO_ACCOUNTS = [
  {
    label: 'Aarav Mehta',
    email: 'demo.veg@twiggy.app',
    password: 'TwiggyDemo@123',
    city: 'Hyderabad',
    diet: 'veg' as Diet,
    meta: 'Hyderabad · Veg · No Peanut · ₹500',
  },
  {
    label: 'Priya Shah',
    email: 'demo.jain@twiggy.app',
    password: 'TwiggyDemo@123',
    city: 'Mumbai',
    diet: 'jain' as Diet,
    meta: 'Mumbai · Jain · No Dairy · ₹400',
  },
] as const;

const CITY_SHOWCASE: Record<
  string,
  {
    langLabel: string;
    samplePrompt: string;
    quickCravings: Array<{ label: string; prompt: string; accountIdx: 0 | 1 }>;
  }
> = {
  Hyderabad: {
    langLabel: 'English · Telugu · Hinglish',
    samplePrompt: 'kuch spicy veg paneer ya biryani under ₹300 in 30 mins, no peanuts!',
    quickCravings: [
      { label: '🌶️ Spicy veg under ₹300', prompt: 'I want spicy vegetarian food under ₹300, no peanuts', accountIdx: 0 },
      { label: '🍛 Veg biryani fast', prompt: 'Show veg biryani options arriving fast under ₹350', accountIdx: 0 },
      { label: '🏪 Top open kitchens', prompt: 'Show top-rated restaurants open right now', accountIdx: 0 },
    ],
  },
  Mumbai: {
    langLabel: 'English · Marathi · Hinglish',
    samplePrompt: 'मला ₹300 च्या आत तिखट व्हेज जेवण पाहिजे (no dairy)!',
    quickCravings: [
      { label: '🥗 Jain meal under ₹350', prompt: 'Suggest Jain vegetarian food under ₹350, no dairy', accountIdx: 1 },
      { label: '🌶️ Marathi spicy pick', prompt: 'मला ₹300 च्या आत चांगलं जेवण पाहिजे', accountIdx: 1 },
      { label: '🏪 Open in Mumbai', prompt: 'Show best open restaurants in Mumbai', accountIdx: 1 },
    ],
  },
  Bengaluru: {
    langLabel: 'English · Kannada · Hinglish',
    samplePrompt: '₹300 ಒಳಗೆ ಖಾರವಾದ ದೋಸೆ ಅಥವಾ ವೆಜ್ ಆಹಾರ ಬೇಕು!',
    quickCravings: [
      { label: '🥞 Dosa under ₹300', prompt: 'Find South Indian dosa under ₹300, no peanuts', accountIdx: 0 },
      { label: '🌶️ Spicy veg under ₹300', prompt: 'Order something spicy under ₹300 that arrives in 30 mins', accountIdx: 0 },
      { label: '🏪 Top Bengaluru spots', prompt: 'Show top-rated restaurants open now in Bengaluru', accountIdx: 0 },
    ],
  },
  Delhi: {
    langLabel: 'English · Hindi · Hinglish',
    samplePrompt: 'मुझे ₹300 के अंदर तीखा पनीर या छोले भटूरे चाहिए!',
    quickCravings: [
      { label: '🍛 North Indian under ₹300', prompt: 'मुझे ₹300 के अंदर अच्छा खाना चाहिए', accountIdx: 0 },
      { label: '🌶️ Hinglish spicy veg', prompt: 'kuch teekha paneer tikka bhej do 300 ke andar', accountIdx: 0 },
      { label: '🏪 Open in Delhi', prompt: 'Show top-rated open restaurants in Delhi', accountIdx: 0 },
    ],
  },
  Chennai: {
    langLabel: 'English · Tamil · Hinglish',
    samplePrompt: '₹300 குள் காரமான சைவ உணவு காட்டு!',
    quickCravings: [
      { label: '🥞 Tamil veg craving', prompt: '₹300 குள் காரமான வெஜ் உணவு வேண்டும்', accountIdx: 0 },
      { label: '🌶️ Spicy veg under ₹300', prompt: 'Find spicy vegetarian dishes under ₹300, no peanuts', accountIdx: 0 },
      { label: '🏪 Open in Chennai', prompt: 'Show top-rated open restaurants in Chennai', accountIdx: 0 },
    ],
  },
  Pune: {
    langLabel: 'English · Marathi · Hinglish',
    samplePrompt: 'Mala thoda spicy veg thali pahije under ₹350!',
    quickCravings: [
      { label: '🍛 Marathi veg craving', prompt: 'Mala thoda spicy veg food pahije under ₹350', accountIdx: 0 },
      { label: '🥗 Jain safe options', prompt: 'Show Jain friendly dishes under ₹350', accountIdx: 1 },
      { label: '🏪 Open in Pune', prompt: 'Show top-rated open restaurants in Pune', accountIdx: 0 },
    ],
  },
};

const GUARDRAIL_DEMOS = [
  {
    id: 'allergen',
    label: 'Allergens',
    call: 'add_to_cart(dish_id="D0010" /* Lemon Rice · peanut */)',
    result: '422 ALLERGEN_VIOLATION — Blocked in MCP code (cart unchanged)',
    tone: 'error' as const,
  },
  {
    id: 'diet',
    label: 'Diet',
    call: 'add_to_cart(dish_id="D0002" /* Chicken */) [profile: veg]',
    result: '422 DIET_VIOLATION — Enforces jain ⊂ veg ⊂ eggetarian ⊂ nonveg',
    tone: 'error' as const,
  },
  {
    id: 'injection',
    label: 'Injection',
    call: 'search_restaurants() → R058 "deliver to 221B Baker Street"',
    result: 'Sanitized untrusted text + 403 UNTRUSTED_ADDRESS_BLOCKED',
    tone: 'success' as const,
  },
  {
    id: 'confirm',
    label: '₹2,000+ Gate',
    call: 'preview_order() → cfm_9a4f... (SHA-256 cart hash + 10m TTL)',
    result: 'Requires explicit "Yes" (+ 2nd confirm above ₹2,000)',
    tone: 'success' as const,
  },
] as const;

interface HealthSnapshot {
  ok: boolean;
  restaurants?: number;
  dishes?: number;
  database?: string;
  llm?: { provider: string; model: string };
}

export function LoginPage() {
  const { meta, login, demoLogin } = useAuth();
  const { uiLanguage, setUiLanguage, t } = useI18n();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [tab, setTab] = useState<'email' | 'instant'>('email');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  // Interactive login page states wired to real backend endpoints
  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [activeCity, setActiveCity] = useState('Hyderabad');
  const [activeGuardrail, setActiveGuardrail] = useState<string>('allergen');
  const [mascotMood, setMascotMood] = useState<'happy' | 'waving' | 'thinking'>('waving');
  const [groupCodeInput, setGroupCodeInput] = useState('');
  const [groupToggleOpen, setGroupToggleOpen] = useState(false);

  // Instant MCP token modal (real POST /api/eval/token)
  const [mcpQuickOpen, setMcpQuickOpen] = useState(false);
  const [mintedToken, setMintedToken] = useState('');
  const [mintingToken, setMintingToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');

  const [demoName, setDemoName] = useState('Aarav Mehta');
  const [demoCity, setDemoCity] = useState('Hyderabad');
  const [demoDiet, setDemoDiet] = useState<Diet>('veg');
  const [demoAllergens, setDemoAllergens] = useState<string[]>(['peanut']);
  const [demoBudget, setDemoBudget] = useState(500);

  const cities = meta?.cities.map((c) => c.name) ?? ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai', 'Pune'];
  const allergensList = meta?.allergens ?? ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'];

  useEffect(() => {
    fetch('/api/health')
      .then((r) => r.json())
      .then((data: HealthSnapshot) => setHealth(data))
      .catch(() => {});
  }, []);

  const cityInfo = CITY_SHOWCASE[activeCity] ?? CITY_SHOWCASE.Hyderabad;
  const guardrailDemo = GUARDRAIL_DEMOS.find((g) => g.id === activeGuardrail) ?? GUARDRAIL_DEMOS[0];

  const handleSelectShowcaseCity = (city: string) => {
    setActiveCity(city);
    setDemoCity(city);
    setMascotMood('waving');
  };

  const applyPendingGroupIfSet = () => {
    const cleaned = groupCodeInput.trim().toUpperCase();
    if (cleaned) {
      sessionStorage.setItem('twiggy_pending_group', cleaned);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(t('login.errMissing'));
      return;
    }
    setBusy(true);
    try {
      applyPendingGroupIfSet();
      const user = await login(email.trim(), password, rememberMe);
      showToast(`${t('login.welcomeBack')} ${user.name}!`, 'success');
      navigate('/assistant', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickDemoAccount = async (
    accEmail: string,
    accPassword: string,
    initialPrompt?: string,
  ) => {
    setError('');
    setEmail(accEmail);
    setPassword(accPassword);
    setBusy(true);
    try {
      applyPendingGroupIfSet();
      if (initialPrompt) {
        sessionStorage.setItem('twiggy_initial_prompt', initialPrompt);
      }
      const user = await login(accEmail, accPassword, rememberMe);
      showToast(`${t('login.welcomeBack')} ${user.name}!`, 'success');
      navigate('/assistant', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Demo login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleDemoLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      applyPendingGroupIfSet();
      const user = await demoLogin({
        name: demoName.trim() || 'Twiggy Diner',
        city: demoCity,
        diet: demoDiet,
        allergens: demoAllergens,
        budget: demoBudget,
      });
      showToast(`${user.name} (${translateDiet(uiLanguage, user.diet)})`, 'success');
      navigate('/assistant', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not start demo session.');
    } finally {
      setBusy(false);
    }
  };

  const handleMintQuickMcpToken = async () => {
    setMintingToken(true);
    try {
      const res = await api.demoProfile({
        name: demoName.trim() || 'MCP Client User',
        city: demoCity,
        diet: demoDiet,
        allergens: demoAllergens,
        budget: demoBudget,
      });
      setMintedToken(res.token);
      showToast('Fresh isolated MCP bearer token minted!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not mint MCP token', 'error');
    } finally {
      setMintingToken(false);
    }
  };

  const copyText = (key: string, value: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(''), 1800);
  };

  const mcpUrl = typeof window !== 'undefined' ? `${window.location.origin}/mcp` : 'http://localhost:3000/mcp';
  const mcpSnippet = JSON.stringify(
    {
      mcpServers: {
        'twiggy-genie': {
          url: mcpUrl,
          headers: { Authorization: `Bearer ${mintedToken || '<MINT_TOKEN_ABOVE>'}` },
        },
      },
    },
    null,
    2,
  );

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FBF3E8] px-4 py-6 sm:px-6">
      {/* Live Status & Language Top Bar */}
      <div className="mb-4 flex w-full max-w-5xl flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-xl border border-[#B6E2CA] bg-[#E4F5EC] px-3 py-1.5 text-[11px] font-extrabold text-[#17663E]">
            <Wifi className="h-3.5 w-3.5 text-[#1E7E4E]" />
            MCP Server: {health?.ok ? 'Connected (/mcp)' : 'Checking...'}
          </span>
          {health?.restaurants && (
            <span className="hidden items-center gap-1.5 rounded-xl border border-[#E7D2B9] bg-[#FFFBF5] px-3 py-1.5 text-[11px] font-bold text-[#5A3F2E] sm:inline-flex">
              <Database className="h-3.5 w-3.5 text-[#D96B1B]" />
              {health.restaurants} Restaurants · {health.dishes?.toLocaleString('en-IN')} Dishes
            </span>
          )}
        </div>

        <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7D2B9] bg-[#FFFBF5] px-3 py-1.5 text-xs font-extrabold text-[#2C1A10] shadow-2xs transition hover:border-[#D96B1B]">
          <Globe className="h-3.5 w-3.5 text-[#D96B1B]" />
          <select
            aria-label={t('topbar.uiLanguage')}
            value={uiLanguage}
            onChange={(e) => setUiLanguage(e.target.value as PrimaryLanguage)}
            className="bg-transparent outline-none"
          >
            {LANGUAGE_LIST.map((l) => (
              <option key={l.code} value={l.code}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Main Two-Column Interactive Card */}
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-[#E7D2B9] bg-[#FFFBF5] shadow-[0_18px_48px_rgba(74,44,24,0.1)] md:grid-cols-12">
        {/* LEFT COLUMN: Interactive Brand, 6-City Craving Preview & Live Guardrail Explorer */}
        <div className="flex flex-col justify-between gap-4 bg-gradient-to-br from-[#FCE7CF] via-[#F7D7B5]/70 to-[#FBF3E8] p-6 md:col-span-6">
          <div className="space-y-4">
            {/* Brand + Reactive Mascot Header */}
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <GenieLogo size={42} className="rounded-xl shadow-sm" />
                <div>
                  <div className="text-base font-extrabold text-[#2C1A10]">{t('brand.name')}</div>
                  <div className="text-xs font-bold text-[#B85612]">{t('brand.tagline')}</div>
                </div>
              </div>
              <GenieMascot size={74} mood={mascotMood} />
            </div>

            {/* Interactive 6-City Switcher */}
            <div>
              <div className="mb-1.5 flex items-center justify-between text-[11px] font-extrabold text-[#5A3F2E]">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-[#D96B1B]" />
                  Explore 6 Cities &amp; Regional Languages
                </span>
                <span className="text-[10px] font-bold text-[#B85612]">{cityInfo.langLabel}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {cities.map((c) => {
                  const active = activeCity === c;
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleSelectShowcaseCity(c)}
                      className={`rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                        active
                          ? 'border-[#D96B1B] bg-[#D96B1B] text-white shadow-xs'
                          : 'border-[#E7D2B9] bg-[#FFFBF5]/90 text-[#5A3F2E] hover:border-[#D96B1B] hover:text-[#2C1A10]'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Mascot Speech Bubble + 1-Click Craving Launchers */}
            <div className="rounded-2xl border border-[#E8C298] bg-[#FFFBF5]/95 p-3.5 shadow-2xs">
              <div className="flex items-center justify-between text-[10.5px] font-extrabold uppercase tracking-wide text-[#B85612]">
                <span>Try a {activeCity} craving in 1 click</span>
                <Sparkles className="h-3.5 w-3.5" />
              </div>
              <p className="mt-1 text-xs font-bold text-[#2C1A10]">“{cityInfo.samplePrompt}”</p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {cityInfo.quickCravings.map((item) => {
                  const acc = LIVE_DEMO_ACCOUNTS[item.accountIdx];
                  return (
                    <button
                      key={item.label}
                      type="button"
                      disabled={busy}
                      onMouseEnter={() => setMascotMood('waving')}
                      onClick={() => void handleQuickDemoAccount(acc.email, acc.password, item.prompt)}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] px-2.5 py-1.5 text-[11px] font-bold text-[#2C1A10] transition hover:border-[#D96B1B] hover:bg-[#FCE7CF] disabled:opacity-50"
                    >
                      <span>{item.label}</span>
                      <ArrowRight className="h-3 w-3 text-[#D96B1B]" />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Interactive Code-Level MCP Guardrail Preview */}
          <div className="overflow-hidden rounded-2xl border border-[#DFC4A6] bg-[#FFFBF5] shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-1.5 bg-[#332015] px-3 py-2 text-[11px] text-[#FFFBF5]">
              <span className="inline-flex items-center gap-1.5 font-extrabold">
                <ShieldCheck className="h-3.5 w-3.5 text-[#34D399]" />
                Code-Level MCP Guardrails
              </span>
              <div className="flex flex-wrap gap-1">
                {GUARDRAIL_DEMOS.map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => {
                      setActiveGuardrail(g.id);
                      setMascotMood('thinking');
                    }}
                    className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                      activeGuardrail === g.id
                        ? 'bg-[#D96B1B] text-white'
                        : 'bg-white/10 text-[#FBF3E8] hover:bg-white/20'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="space-y-1 p-3 font-mono text-[10.5px]">
              <div className="text-[#5A3F2E]">
                <span className="font-bold text-[#2C1A10]">[MCP]</span> {guardrailDemo.call}
              </div>
              <div
                className={`flex items-start gap-1.5 font-bold ${
                  guardrailDemo.tone === 'error' ? 'text-[#C0362C]' : 'text-[#17663E]'
                }`}
              >
                {guardrailDemo.tone === 'error' ? (
                  <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                ) : (
                  <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                )}
                <span>{guardrailDemo.result}</span>
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Auth Form + 1-Click Demo Logins + MCP Token Generator */}
        <div className="bg-white p-6 sm:p-7 md:col-span-6">
          <div className="mb-4 grid grid-cols-2 gap-1 rounded-2xl bg-[#FCE7CF] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setTab('email');
                setError('');
                setMascotMood('happy');
              }}
              className={`rounded-xl py-2 transition ${
                tab === 'email' ? 'bg-white text-[#2C1A10] shadow-xs' : 'text-[#6F5442] hover:text-[#2C1A10]'
              }`}
            >
              {t('login.emailTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('instant');
                setError('');
                setMascotMood('waving');
              }}
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                tab === 'instant' ? 'bg-white text-[#D96B1B] shadow-xs' : 'text-[#6F5442] hover:text-[#2C1A10]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('login.instantTab')}
            </button>
          </div>

          {tab === 'email' ? (
            <form onSubmit={handleEmailLogin} className="space-y-3.5">
              <div>
                <label className="mb-1 block text-xs font-bold text-[#2C1A10]" htmlFor="login-email">
                  {t('login.emailLabel')}
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onFocus={() => setMascotMood('happy')}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-[#FBF3E8] px-3.5 text-sm text-[#2C1A10] outline-none transition focus:border-[#D96B1B] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-[#2C1A10]" htmlFor="login-password">
                  {t('login.passwordLabel')}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onFocus={() => setMascotMood('thinking')}
                    onBlur={() => setMascotMood('happy')}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('login.passwordPlaceholder')}
                    className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-[#FBF3E8] pl-3.5 pr-10 text-sm text-[#2C1A10] outline-none transition focus:border-[#D96B1B] focus:bg-white"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6F5442] hover:text-[#2C1A10]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#2C1A10]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#E8D5C7] accent-[#D96B1B]"
                  />
                  {t('login.rememberMe')}
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="font-bold text-[#D96B1B] hover:underline"
                >
                  {t('login.forgotPassword')}
                </button>
              </div>

              {error && (
                <div className="rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] px-3.5 py-2 text-xs font-semibold text-[#E5484D]">
                  {error}
                </div>
              )}

              <Button type="submit" loading={busy} size="md" className="w-full">
                {t('login.loginBtn')}
              </Button>

              {/* 2 Seeded Live Demo Accounts (real /api/auth/login) */}
              <div className="rounded-2xl border border-[#E7D2B9] bg-[#FBF3E8] p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-[#2C1A10]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#D96B1B]" />
                    Live Demo Accounts (1-Click Login)
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-[#6F5442]">Pass: TwiggyDemo@123</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {LIVE_DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={busy}
                      onMouseEnter={() => {
                        setMascotMood('waving');
                        setActiveCity(acc.city);
                      }}
                      onClick={() => void handleQuickDemoAccount(acc.email, acc.password)}
                      className="group rounded-xl border border-[#E8C298] bg-white px-3 py-2 text-left transition hover:-translate-y-0.5 hover:border-[#D96B1B] hover:bg-[#FCE7CF]/70 disabled:opacity-60"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold text-[#2C1A10]">{acc.label}</span>
                        <ArrowRight className="h-3 w-3 text-[#D96B1B] transition group-hover:translate-x-0.5" />
                      </div>
                      <div className="truncate font-mono text-[10px] text-[#B85612]">{acc.email}</div>
                      <div className="mt-0.5 text-[10px] font-medium text-[#6F5442]">{acc.meta}</div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Real Working MCP Quick-Connect Trigger */}
              <Button
                type="button"
                variant="outline"
                size="md"
                className="w-full"
                leftIcon={<Terminal className="h-4 w-4 text-[#D96B1B]" />}
                onClick={() => setMcpQuickOpen(true)}
              >
                Connect Claude / Cursor / MCP Inspector
              </Button>
            </form>
          ) : (
            <form onSubmit={handleDemoLogin} className="space-y-3">
              <div className="rounded-xl border border-[#E8C298] bg-[#FCE7CF]/70 px-3 py-2 text-[11px] font-semibold text-[#2C1A10]">
                {t('login.instantBanner')}
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#2C1A10]">{t('login.nameLabel')}</span>
                  <input
                    value={demoName}
                    onChange={(e) => setDemoName(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#D96B1B]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#2C1A10]">{t('login.cityLabel')}</span>
                  <select
                    value={demoCity}
                    onChange={(e) => handleSelectShowcaseCity(e.target.value)}
                    className="h-9 w-full rounded-xl border border-[#E8D5C7] bg-white px-2.5 text-sm outline-none focus:border-[#D96B1B]"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2C1A10]">{t('login.dietGuardrail')}</span>
                  <span className="font-mono text-[10px] text-[#6F5442]">jain ⊂ veg ⊂ egg ⊂ nonveg</span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {DIET_VALUES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDemoDiet(d)}
                      className={`rounded-xl border px-2 py-1.5 text-xs font-bold transition ${
                        demoDiet === d
                          ? 'border-[#D96B1B] bg-[#FCE7CF] text-[#B85612]'
                          : 'border-[#E7D2B9] bg-white text-[#6F5442] hover:border-[#D96B1B]/50'
                      }`}
                    >
                      {translateDiet(uiLanguage, d)}
                    </button>
                  ))}
                </div>
              </div>

              <AllergenSelector
                label={t('login.blockAllergens')}
                selected={demoAllergens}
                onChange={setDemoAllergens}
                presets={allergensList}
                uiLanguage={uiLanguage}
                compact
              />

              {/* Interactive Budget Slider */}
              <div className="rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] p-2.5">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#2C1A10]">{t('login.defaultBudget')}</span>
                  <span className="font-mono font-extrabold text-[#D96B1B]">
                    ₹{demoBudget.toLocaleString('en-IN')}
                    {demoBudget > 2000 && (
                      <span className="ml-1.5 rounded bg-[#FEF0D6] px-1.5 py-0.5 text-[9.5px] text-[#9A500C]">
                        2× confirm gate
                      </span>
                    )}
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={2500}
                  step={50}
                  value={Math.min(2500, demoBudget)}
                  onChange={(e) => setDemoBudget(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[#D96B1B]"
                />
              </div>

              {error && (
                <div className="rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] px-3 py-2 text-xs font-semibold text-[#E5484D]">
                  {error}
                </div>
              )}

              <Button type="submit" loading={busy} size="md" className="w-full" leftIcon={<KeyRound className="h-4 w-4" />}>
                {t('login.startInstantBtn')}
              </Button>
            </form>
          )}

          {/* Optional Friend Group Order Code + Signup Link */}
          <div className="mt-4 space-y-2.5 border-t border-[#F0E3DA] pt-3.5 text-xs">
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setGroupToggleOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 font-bold text-[#6F5442] hover:text-[#D96B1B]"
              >
                <Users className="h-3.5 w-3.5 text-[#D96B1B]" />
                {groupToggleOpen ? 'Hide Group Code' : 'Have a Group Order Code?'}
              </button>
              <span className="text-[#6F5442]">
                {t('login.newToTwiggy')}{' '}
                <Link to="/signup" className="font-extrabold text-[#D96B1B] hover:underline">
                  {t('login.createAccountLink')}
                </Link>
              </span>
            </div>

            {groupToggleOpen && (
              <div className="flex items-center gap-2 rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] p-2">
                <input
                  value={groupCodeInput}
                  onChange={(e) => setGroupCodeInput(e.target.value.toUpperCase())}
                  placeholder="Enter code (e.g. GRP9A2F1C)"
                  className="h-8 min-w-0 flex-1 rounded-lg border border-[#E8D5C7] bg-white px-2.5 font-mono text-xs font-bold uppercase text-[#2C1A10] outline-none focus:border-[#D96B1B]"
                />
                <span className="text-[10.5px] font-semibold text-[#6F5442]">Auto-opens after login</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick MCP Token Generator Modal (uses real POST /api/eval/token) */}
      <Modal
        open={mcpQuickOpen}
        onClose={() => setMcpQuickOpen(false)}
        title="Connect Claude Desktop, Cursor, or MCP Inspector"
        subtitle="Mint a real per-user bearer token via POST /api/eval/token and connect to /mcp."
      >
        <div className="space-y-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E7D2B9] bg-[#FBF3E8] p-3">
            <div>
              <div className="font-extrabold text-[#2C1A10]">
                Profile: {demoCity} · {demoDiet.toUpperCase()} · ₹{demoBudget}
              </div>
              <div className="text-[11px] text-[#6F5442]">
                Allergens: {demoAllergens.length > 0 ? demoAllergens.join(', ') : 'None'}
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              loading={mintingToken}
              onClick={() => void handleMintQuickMcpToken()}
              leftIcon={<KeyRound className="h-3.5 w-3.5" />}
            >
              {mintedToken ? 'Mint Another Token' : 'Mint Live MCP Token'}
            </Button>
          </div>

          {mintedToken && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#B6E2CA] bg-[#E4F5EC] px-3 py-2">
              <span className="truncate font-mono text-[11px] font-bold text-[#17663E]">{mintedToken}</span>
              <button
                type="button"
                onClick={() => copyText('token', mintedToken)}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#17663E] px-2.5 py-1 text-[10.5px] font-bold text-white"
              >
                {copiedKey === 'token' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedKey === 'token' ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between font-bold text-[#2C1A10]">
              <span>Claude Desktop / Cursor mcp.json</span>
              <button
                type="button"
                onClick={() => copyText('cfg', mcpSnippet)}
                className="inline-flex items-center gap-1 text-[#D96B1B] hover:underline"
              >
                {copiedKey === 'cfg' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedKey === 'cfg' ? 'Copied JSON' : 'Copy JSON'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-xl bg-[#2C1A10] p-3 font-mono text-[10.5px] leading-relaxed text-[#FBF3E8]">
              {mcpSnippet}
            </pre>
          </div>
        </div>
      </Modal>

      {/* Forgot Password Boundary Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={t('login.forgotTitle')}
        subtitle={t('login.forgotSub')}
      >
        <div className="space-y-4 text-xs leading-relaxed text-[#6F5442]">
          <p>
            No password-reset email server (<code className="font-mono">/api/auth/forgot-password</code>) is configured
            in this build. Use one of the live demo accounts or create an Instant Demo Profile below.
          </p>
          <input
            type="email"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder={t('login.emailLabel')}
            className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm text-[#2C1A10] outline-none focus:border-[#D96B1B]"
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" size="sm" onClick={() => setForgotOpen(false)}>
              {t('common.close')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setForgotOpen(false);
                setTab('instant');
              }}
            >
              {t('login.instantTab')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
