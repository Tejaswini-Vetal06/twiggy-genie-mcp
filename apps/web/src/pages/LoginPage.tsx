import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  MapPin,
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
import { Button, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_LIST, translateDiet } from '../i18n';
import type { PrimaryLanguage } from '../i18n/translations';
import type { Diet } from '../types';

const DIET_VALUES: Diet[] = ['veg', 'jain', 'eggetarian', 'nonveg'];

const LIVE_DEMO_ACCOUNTS = [
  {
    shortLabel: 'Aarav · Veg (Hyd)',
    label: 'Aarav Mehta',
    email: 'demo.veg@twiggy.app',
    password: 'TwiggyDemo@123',
    city: 'Hyderabad',
    meta: 'Veg · No Peanut · ₹500',
    dot: '#8CC63F',
  },
  {
    shortLabel: 'Priya · Jain (Mum)',
    label: 'Priya Shah',
    email: 'demo.jain@twiggy.app',
    password: 'TwiggyDemo@123',
    city: 'Mumbai',
    meta: 'Jain · No Dairy · ₹400',
    dot: '#F7A623',
  },
] as const;

interface HealthSnapshot {
  ok: boolean;
  restaurants?: number;
  dishes?: number;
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
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');

  const [health, setHealth] = useState<HealthSnapshot | null>(null);
  const [mcpQuickOpen, setMcpQuickOpen] = useState(false);
  const [mintedToken, setMintedToken] = useState('');
  const [mintingToken, setMintingToken] = useState(false);
  const [copiedKey, setCopiedKey] = useState('');
  const [groupToggleOpen, setGroupToggleOpen] = useState(false);
  const [groupCodeInput, setGroupCodeInput] = useState('');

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

  const applyPendingGroup = () => {
    const code = groupCodeInput.trim().toUpperCase();
    if (code) sessionStorage.setItem('twiggy_pending_group', code);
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
      applyPendingGroup();
      const user = await login(email.trim(), password, rememberMe);
      showToast(`${t('login.welcomeBack')} ${user.name}!`, 'success');
      navigate('/assistant', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickDemoAccount = async (accEmail: string, accPassword: string) => {
    setError('');
    setEmail(accEmail);
    setPassword(accPassword);
    setBusy(true);
    try {
      applyPendingGroup();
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
      applyPendingGroup();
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
    <div className="relative flex min-h-screen w-full overflow-hidden bg-white text-[#161616]">
      {/* Sweeping Mango-Gold Curved Top-Left Wave (Reference Design) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        {/* Top sweeping Mango-Gold wave */}
        <path
          d="M0,0 L1440,0 L1440,86 C1130,96 760,210 475,415 C280,555 155,720 0,760 Z"
          fill="#F7A623"
        />
        {/* Decorative hand-drawn orange bowl & leaf line-art strokes */}
        <g stroke="#E38B10" strokeWidth="2.5" fill="none" opacity="0.55">
          <path d="M25,250 C70,210 130,220 155,275 C110,295 60,295 25,250 Z" />
          <path d="M405,360 C465,300 545,315 570,385 C500,415 440,425 405,360 Z" />
          <path d="M430,455 C495,430 565,455 595,525 C515,615 450,695 405,765" />
          <path d="M18,680 C75,620 155,640 190,715" />
          <path d="M12,775 C85,785 135,825 170,865" />
        </g>
        {/* Crisp Playful Geometric Zigzag Accents */}
        <path d="M58,52 L98,42 L84,60 L122,52" stroke="#161616" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M925,28 L948,58 L930,62 L955,95" stroke="#161616" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M726,282 L750,248 L754,268 L774,238" stroke="#161616" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M768,832 L808,822 L795,840 L835,832" stroke="#161616" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M1330,478 L1356,450 L1358,470 L1382,442" stroke="#F7A623" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* Subtle Soft Botanical Watermark on Right Edge */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -right-12 top-6 hidden h-48 w-48 rounded-full bg-gradient-to-br from-[#F1F9E4] to-transparent opacity-70 blur-xl lg:block"
      />

      {/* LEFT EDITORIAL DARK VERTICAL PHOTO STRIP WITH OVERLAPPING OVERHEAD FOOD BOWLS */}
      <aside className="relative z-10 hidden w-[36%] max-w-[460px] shrink-0 lg:flex lg:flex-col lg:items-center lg:justify-between">
        {/* Dark Charcoal Vertical Strip */}
        <div className="relative ml-16 flex h-full w-[250px] flex-col items-center justify-between bg-[#1B1A19] py-6 shadow-2xl xl:ml-24 xl:w-[270px]">
          {/* Twiggy Genie Brand Crest on Dark Strip */}
          <div className="flex items-center gap-2.5 px-4">
            <GenieLogo size={38} className="rounded-xl shadow-md" />
            <div>
              <div className="text-sm font-extrabold tracking-tight text-white">Twiggy Genie</div>
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#F7A623]">
                Food Ordering · MCP
              </div>
            </div>
          </div>

          {/* Overlapping Overhead Round Food Bowls */}
          <div className="relative my-auto flex w-full flex-col items-center justify-center py-6">
            {/* Large Primary Overhead Bowl */}
            <div className="relative z-20 -ml-14 h-56 w-56 overflow-hidden rounded-full border-[10px] border-[#1B1A19] bg-[#222] shadow-[0_24px_45px_rgba(0,0,0,0.45)] transition duration-300 hover:scale-[1.03] xl:h-64 xl:w-64">
              <img
                src="/images/dishes/kadai-paneer.jpg"
                alt="Fresh Indian Paneer Bowl"
                className="h-full w-full object-cover"
              />
            </div>

            {/* Secondary Overlapping Overhead Dish (Right) */}
            <div className="relative z-10 -mt-12 ml-20 h-36 w-36 overflow-hidden rounded-full border-[7px] border-[#1B1A19] bg-[#222] shadow-[0_18px_36px_rgba(0,0,0,0.4)] transition duration-300 hover:scale-[1.04]">
              <img
                src="/images/dishes/masala-dosa.jpg"
                alt="Crispy Masala Dosa"
                className="h-full w-full object-cover"
              />
            </div>

            {/* Crisp White Accent Side Plate (Bottom Left) */}
            <div className="relative z-30 -mt-16 -ml-24 h-28 w-28 overflow-hidden rounded-full border-[8px] border-white bg-white shadow-[0_14px_28px_rgba(0,0,0,0.28)] transition duration-300 hover:scale-[1.05]">
              <img
                src="/images/dishes/chilli-paneer.jpg"
                alt="Spicy Chilli Paneer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          {/* Live MCP Server & Catalog Pill inside Dark Strip */}
          <div className="w-full space-y-2 px-4">
            <div className="flex items-center justify-center gap-1.5 rounded-full border border-[#8CC63F]/40 bg-[#8CC63F]/15 px-3 py-1.5 text-[10.5px] font-extrabold text-[#B7E876]">
              <Wifi className="h-3 w-3 text-[#8CC63F]" />
              <span>MCP Live · {health?.restaurants ?? 120} Kitchens</span>
            </div>
            <div className="flex items-center justify-center gap-1 text-[10px] font-semibold text-white/65">
              <ShieldCheck className="h-3 w-3 text-[#F7A623]" />
              <span>Allergens · Diet · 99+ Voice Languages</span>
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT CLEAN WHITE LOGIN CANVAS */}
      <main className="relative z-10 flex flex-1 flex-col justify-between px-5 py-6 sm:px-10 lg:px-14">
        {/* Top Row: Mobile Brand + Live MCP Status + Language Switcher */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 lg:hidden">
            <GenieLogo size={36} className="rounded-xl shadow-xs" />
            <div>
              <div className="text-sm font-extrabold text-[#161616]">Twiggy Genie</div>
              <div className="text-[10px] font-bold text-[#161616]/75">Craving? Just Ask Twiggy!</div>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMcpQuickOpen(true)}
              className="hidden items-center gap-1.5 rounded-full border border-[#E6E8EC] bg-white/95 px-3 py-1.5 text-[11px] font-extrabold text-[#161616] shadow-2xs transition hover:border-[#8CC63F] sm:inline-flex"
            >
              <Terminal className="h-3.5 w-3.5 text-[#76AD2E]" />
              <span>Connect MCP</span>
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-full border border-[#E6E8EC] bg-white/95 px-3 py-1.5 text-xs font-extrabold text-[#161616] shadow-2xs transition hover:border-[#F7A623]">
              <Globe className="h-3.5 w-3.5 text-[#F7A623]" />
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
        </div>

        {/* Centered Reference-Style Form Area */}
        <div className="mx-auto my-auto w-full max-w-[390px] py-8">
          <div className="text-center">
            <h1 className="text-2xl font-black uppercase tracking-tight text-[#161616] sm:text-[28px]">
              {tab === 'email' ? t('login.welcomeBack') : 'CREATE INSTANT PROFILE'}
            </h1>
            <p className="mt-1 text-xs font-semibold text-[#5C636A]">
              Twiggy Genie · Order food from any AI assistant over MCP
            </p>
          </div>

          {/* Clean Pill Tab Switch */}
          <div className="mx-auto mt-5 grid max-w-[280px] grid-cols-2 rounded-full bg-[#ECEEF0] p-1 text-xs font-extrabold">
            <button
              type="button"
              onClick={() => {
                setTab('email');
                setError('');
              }}
              className={`rounded-full py-1.5 transition ${
                tab === 'email' ? 'bg-white text-[#161616] shadow-xs' : 'text-[#5C636A] hover:text-[#161616]'
              }`}
            >
              {t('login.emailTab')}
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('instant');
                setError('');
              }}
              className={`inline-flex items-center justify-center gap-1 rounded-full py-1.5 transition ${
                tab === 'instant' ? 'bg-white text-[#5F9920] shadow-xs' : 'text-[#5C636A] hover:text-[#161616]'
              }`}
            >
              <Sparkles className="h-3 w-3 text-[#F7A623]" />
              Instant
            </button>
          </div>

          {tab === 'email' ? (
            <form onSubmit={handleEmailLogin} className="mt-6 space-y-3.5">
              {/* Cool-Grey Pill Email Input (Reference Style) */}
              <div>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="E-mail"
                  className="h-12 w-full rounded-full bg-[#ECEEF0] px-5 text-sm font-medium text-[#161616] outline-none transition placeholder:text-[#7A828A] focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
                />
              </div>

              {/* Cool-Grey Pill Password Input */}
              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('login.passwordLabel')}
                  className="h-12 w-full rounded-full bg-[#ECEEF0] pl-5 pr-12 text-sm font-medium text-[#161616] outline-none transition placeholder:text-[#7A828A] focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-4 top-1/2 -translate-y-1/2 text-[#7A828A] hover:text-[#161616]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {/* Remember me + Lime Forgot Password Link */}
              <div className="flex items-center justify-between px-2 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#5C636A]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-3.5 w-3.5 rounded accent-[#8CC63F]"
                  />
                  {t('login.rememberMe')}
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="font-bold text-[#6FA42A] hover:underline"
                >
                  {t('login.forgotPassword')}
                </button>
              </div>

              {error && (
                <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-center text-xs font-semibold text-[#991B1B]">
                  {error}
                </div>
              )}

              {/* Signature Centered Fresh Lime-Green Login CTA (Reference Style) */}
              <div className="flex justify-center pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[44px] min-w-[148px] rounded-xl bg-[#8CC63F] px-8 py-2.5 text-sm font-extrabold text-[#161616] shadow-[0_8px_20px_rgba(140,198,63,0.35)] transition hover:bg-[#76AD2E] hover:text-white active:scale-[0.98] disabled:opacity-55"
                >
                  {busy ? 'Signing in...' : t('login.loginBtn')}
                </button>
              </div>

              {/* Fresh Lime "or" Divider */}
              <div className="relative flex items-center justify-center py-2">
                <div className="h-px flex-1 bg-[#D8EBB9]" />
                <span className="px-3 text-xs font-bold text-[#76AD2E]">{t('common.or')}</span>
                <div className="h-px flex-1 bg-[#D8EBB9]" />
              </div>

              {/* 2 Crisp White Rounded-Pill Demo Login Buttons (Matching Reference's 2 Pill Buttons) */}
              <div className="grid grid-cols-2 gap-2.5">
                {LIVE_DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={busy}
                    onClick={() => void handleQuickDemoAccount(acc.email, acc.password)}
                    title={`${acc.label} (${acc.meta}) — 1-click demo login`}
                    className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DDE2E8] bg-white px-3 py-2 text-xs font-extrabold text-[#161616] shadow-2xs transition hover:border-[#8CC63F] hover:bg-[#F1F9E4] disabled:opacity-55"
                  >
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: acc.dot }}
                    />
                    <span className="truncate">{acc.shortLabel}</span>
                  </button>
                ))}
              </div>
              <p className="text-center font-mono text-[10px] text-[#848C94]">
                1-Click Demo Logins · Pass: TwiggyDemo@123
              </p>
            </form>
          ) : (
            <form onSubmit={handleDemoLogin} className="mt-5 space-y-3">
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  value={demoName}
                  onChange={(e) => setDemoName(e.target.value)}
                  placeholder="Your Name"
                  className="h-10 w-full rounded-full bg-[#ECEEF0] px-4 text-xs font-semibold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
                />
                <div className="flex h-10 items-center gap-1.5 rounded-full bg-[#ECEEF0] px-3">
                  <MapPin className="h-3.5 w-3.5 shrink-0 text-[#F7A623]" />
                  <select
                    value={demoCity}
                    onChange={(e) => setDemoCity(e.target.value)}
                    className="w-full bg-transparent text-xs font-bold text-[#161616] outline-none"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-[11px] font-bold text-[#5C636A]">
                  <span>{t('login.dietGuardrail')}</span>
                  <span className="font-mono text-[10px]">jain ⊂ veg ⊂ egg ⊂ nonveg</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {DIET_VALUES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDemoDiet(d)}
                      className={`rounded-full border px-2 py-1.5 text-[11px] font-extrabold transition ${
                        demoDiet === d
                          ? 'border-[#8CC63F] bg-[#F1F9E4] text-[#3E6816]'
                          : 'border-[#E6E8EC] bg-white text-[#5C636A] hover:border-[#F7A623]'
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

              <div className="rounded-2xl bg-[#F8F9FB] px-3.5 py-2.5 ring-1 ring-[#E6E8EC]">
                <div className="mb-1 flex items-center justify-between text-xs">
                  <span className="font-bold text-[#161616]">{t('login.defaultBudget')}</span>
                  <span className="font-mono font-extrabold text-[#5F9920]">
                    ₹{demoBudget.toLocaleString('en-IN')}
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={2500}
                  step={50}
                  value={Math.min(2500, demoBudget)}
                  onChange={(e) => setDemoBudget(Number(e.target.value))}
                  className="h-1.5 w-full cursor-pointer accent-[#8CC63F]"
                />
              </div>

              {error && (
                <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-3 py-2 text-xs font-semibold text-[#991B1B]">
                  {error}
                </div>
              )}

              <Button type="submit" loading={busy} size="md" className="w-full" leftIcon={<KeyRound className="h-4 w-4" />}>
                {t('login.startInstantBtn')}
              </Button>
            </form>
          )}

          {/* Footer Links */}
          <div className="mt-6 space-y-2.5 text-center text-xs">
            <p className="font-medium text-[#5C636A]">
              {t('login.newToTwiggy')}{' '}
              <Link to="/signup" className="font-extrabold text-[#6FA42A] hover:underline">
                {t('login.createAccountLink')}
              </Link>
            </p>

            <div className="flex items-center justify-center gap-4 text-[11px] font-bold text-[#5C636A]">
              <button
                type="button"
                onClick={() => setGroupToggleOpen((v) => !v)}
                className="inline-flex items-center gap-1 hover:text-[#161616]"
              >
                <Users className="h-3.5 w-3.5 text-[#F7A623]" />
                {groupToggleOpen ? 'Hide Group Code' : 'Join Group Code'}
              </button>
              <button
                type="button"
                onClick={() => setMcpQuickOpen(true)}
                className="inline-flex items-center gap-1 hover:text-[#161616]"
              >
                <Terminal className="h-3.5 w-3.5 text-[#76AD2E]" />
                MCP Token (/mcp)
              </button>
            </div>

            {groupToggleOpen && (
              <div className="mx-auto flex max-w-xs items-center gap-2 rounded-full border border-[#E6E8EC] bg-[#F8F9FB] px-3 py-1.5">
                <input
                  value={groupCodeInput}
                  onChange={(e) => setGroupCodeInput(e.target.value.toUpperCase())}
                  placeholder="Group code (e.g. GRP9A2F1C)"
                  className="min-w-0 flex-1 bg-transparent font-mono text-xs font-bold uppercase text-[#161616] outline-none"
                />
                <span className="text-[10px] font-semibold text-[#5F9920]">Ready</span>
              </div>
            )}
          </div>
        </div>

        <div className="text-center text-[10.5px] font-semibold text-[#848C94]">
          Twiggy Genie · 6 Indian Cities · Streamable HTTP MCP · Neon PostgreSQL
        </div>
      </main>

      {/* Quick MCP Token Generator Modal */}
      <Modal
        open={mcpQuickOpen}
        onClose={() => setMcpQuickOpen(false)}
        title="Connect Claude Desktop, Cursor, or MCP Inspector"
        subtitle="Mint a real per-user bearer token via POST /api/eval/token and connect directly to /mcp."
      >
        <div className="space-y-3.5 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E6E8EC] bg-[#F8F9FB] p-3">
            <div>
              <div className="font-extrabold text-[#161616]">
                {demoCity} · {demoDiet.toUpperCase()} · ₹{demoBudget}
              </div>
              <div className="text-[11px] text-[#5C636A]">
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
              {mintedToken ? 'Mint Another' : 'Mint Live MCP Token'}
            </Button>
          </div>

          {mintedToken && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C6E49A] bg-[#F1F9E4] px-3 py-2">
              <span className="truncate font-mono text-[11px] font-bold text-[#3E6816]">{mintedToken}</span>
              <button
                type="button"
                onClick={() => copyText('token', mintedToken)}
                className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#8CC63F] px-2.5 py-1 text-[10.5px] font-extrabold text-[#161616]"
              >
                {copiedKey === 'token' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedKey === 'token' ? 'Copied' : 'Copy'}
              </button>
            </div>
          )}

          <div>
            <div className="mb-1 flex items-center justify-between font-bold text-[#161616]">
              <span>Claude Desktop / Cursor mcp.json</span>
              <button
                type="button"
                onClick={() => copyText('cfg', mcpSnippet)}
                className="inline-flex items-center gap-1 text-[#5F9920] hover:underline"
              >
                {copiedKey === 'cfg' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copiedKey === 'cfg' ? 'Copied JSON' : 'Copy JSON'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-2xl bg-[#1A1A1A] p-3 font-mono text-[10.5px] leading-relaxed text-[#F1F9E4]">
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
        <div className="space-y-4 text-xs leading-relaxed text-[#5C636A]">
          <p>
            Use one of the 1-click live demo accounts or create an Instant Profile to start ordering right away.
          </p>
          <input
            type="email"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder={t('login.emailLabel')}
            className="h-10 w-full rounded-full bg-[#ECEEF0] px-4 text-sm text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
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
              Instant Profile
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
