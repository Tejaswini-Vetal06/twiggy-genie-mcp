import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Eye,
  EyeOff,
  Globe,
  KeyRound,
  MapPin,
  Mic,
  ShieldCheck,
  Sparkles,
  Terminal,
  UserPlus,
  Users,
  Wifi,
} from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api';
import { AllergenSelector } from '../components/AllergenSelector';
import { GenieLogo } from '../components/GenieLogo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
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
    meta: 'Hyderabad · Veg · No Peanut · ₹500',
    dot: '#8CC63F',
  },
  {
    shortLabel: 'Priya · Jain (Mum)',
    label: 'Priya Shah',
    email: 'demo.jain@twiggy.app',
    password: 'TwiggyDemo@123',
    meta: 'Mumbai · Jain · No Dairy · ₹400',
    dot: '#F7A623',
  },
] as const;

const BEST_DISHES_SHOWCASE = [
  {
    name: 'Kadai Paneer',
    subtitle: 'Rich spiced gravy · Veg',
    price: '₹260',
    rating: '4.8',
    tag: 'Bestseller',
    image: '/images/dishes/kadai-paneer.jpg',
    veg: true,
    prompt: 'Find me Kadai Paneer under ₹300, no peanuts',
  },
  {
    name: 'Crispy Masala Dosa',
    subtitle: 'South Indian · ~22 min',
    price: '₹180',
    rating: '4.7',
    tag: 'Fast',
    image: '/images/dishes/masala-dosa.jpg',
    veg: true,
    prompt: 'Find me Masala Dosa under ₹250 arriving fast',
  },
  {
    name: 'Chilli Paneer',
    subtitle: 'Wok tossed · Spicy Veg',
    price: '₹240',
    rating: '4.8',
    tag: 'Spicy',
    image: '/images/dishes/chilli-paneer.jpg',
    veg: true,
    prompt: 'I want spicy Chilli Paneer under ₹300, no peanuts',
  },
  {
    name: 'Dal Makhani',
    subtitle: 'Slow-cooked · North Indian',
    price: '₹250',
    rating: '4.8',
    tag: 'Top Rated',
    image: '/images/dishes/dal-makhani.jpg',
    veg: true,
    prompt: 'Show me Dal Makhani under ₹300',
  },
  {
    name: 'Chole Bhature',
    subtitle: 'Punjabi classic · Veg',
    price: '₹190',
    rating: '4.7',
    tag: 'Popular',
    image: '/images/dishes/chole-bhature.jpg',
    veg: true,
    prompt: 'Find me Chole Bhature under ₹250',
  },
  {
    name: 'Warm Gulab Jamun',
    subtitle: 'Sweet dessert · Veg',
    price: '₹120',
    rating: '4.9',
    tag: 'Dessert',
    image: '/images/dishes/gulab-jamun.jpg',
    veg: true,
    prompt: 'Show me Gulab Jamun or sweet desserts under ₹200',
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

  const handleQuickDemoAccount = async (accEmail: string, accPassword: string, initialPrompt?: string) => {
    setError('');
    setEmail(accEmail);
    setPassword(accPassword);
    setBusy(true);
    try {
      applyPendingGroup();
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
      {/* Sweeping Bold Mango-Gold Curved Wave + Playful Zigzags */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path
          d="M0,0 L1440,0 L1440,86 C1130,96 760,210 475,415 C280,555 155,720 0,760 Z"
          fill="#F7A623"
        />
        <g stroke="#E38B10" strokeWidth="2.5" fill="none" opacity="0.55">
          <path d="M25,250 C70,210 130,220 155,275 C110,295 60,295 25,250 Z" />
          <path d="M405,360 C465,300 545,315 570,385 C500,415 440,425 405,360 Z" />
          <path d="M430,455 C495,430 565,455 595,525 C515,615 450,695 405,765" />
          <path d="M18,680 C75,620 155,640 190,715" />
        </g>
        <path d="M58,52 L98,42 L84,60 L122,52" stroke="#161616" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M925,28 L948,58 L930,62 L955,95" stroke="#161616" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M726,282 L750,248 L754,268 L774,238" stroke="#161616" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M768,832 L808,822 L795,840 L835,832" stroke="#161616" strokeWidth="3.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M1330,478 L1356,450 L1358,470 L1382,442" stroke="#F7A623" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      {/* LEFT INTERACTIVE BEST DISHES SHOWCASE ON SWEEPING MANGO-GOLD & WHITE CANVAS */}
      <aside className="relative z-10 hidden w-[46%] max-w-[600px] shrink-0 flex-col justify-between p-7 lg:flex xl:p-10">
        {/* Top Brand + Live MCP Status */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 rounded-2xl bg-white/95 px-3.5 py-2 shadow-sm ring-1 ring-black/5 backdrop-blur-xs">
            <GenieLogo size={38} className="rounded-xl shadow-xs" />
            <div>
              <div className="text-sm font-black tracking-tight text-[#161616]">TWIGGY GENIE</div>
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#5F9920]">
                Food Ordering · MCP
              </div>
            </div>
          </div>

          <div className="inline-flex items-center gap-1.5 rounded-full bg-white/95 px-3 py-1.5 text-[11px] font-extrabold text-[#3E6816] shadow-sm ring-1 ring-[#C6E49A]">
            <Wifi className="h-3.5 w-3.5 text-[#76AD2E]" />
            <span>
              MCP Live · {health?.restaurants ?? 120} Kitchens · {(health?.dishes ?? 3000).toLocaleString('en-IN')} Dishes
            </span>
          </div>
        </div>

        {/* Center: Today's Best Dishes Grid (1-Click Order with Twiggy Genie) */}
        <div className="my-auto py-5">
          <div className="mb-3.5 flex items-end justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1 rounded-full bg-[#161616] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#F7A623]">
                <Sparkles className="h-3 w-3" /> Today&apos;s Best Dishes
              </span>
              <h2 className="mt-1.5 text-2xl font-black tracking-tight text-[#161616]">
                Craving? Tap any dish to ask Twiggy!
              </h2>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {BEST_DISHES_SHOWCASE.map((dish) => (
              <button
                key={dish.name}
                type="button"
                disabled={busy}
                onClick={() =>
                  void handleQuickDemoAccount(
                    LIVE_DEMO_ACCOUNTS[0].email,
                    LIVE_DEMO_ACCOUNTS[0].password,
                    dish.prompt,
                  )
                }
                className="group flex items-center gap-3 rounded-2xl border border-white/80 bg-white/95 p-2.5 text-left shadow-[0_10px_26px_rgba(22,22,22,0.09)] backdrop-blur-xs transition duration-200 hover:-translate-y-0.5 hover:border-[#8CC63F] hover:shadow-[0_14px_30px_rgba(140,198,63,0.22)] disabled:opacity-60"
              >
                <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-[#FFF4DF] shadow-xs">
                  <img
                    src={dish.image}
                    alt={dish.name}
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-110"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="inline-flex items-center gap-1 rounded-full bg-[#F1F9E4] px-1.5 py-0.5 text-[9.5px] font-extrabold text-[#3E6816]">
                      <span className="h-1.5 w-1.5 rounded-full bg-[#5F9920]" />
                      {dish.tag}
                    </span>
                    <span className="text-[10.5px] font-extrabold text-[#D9820B]">★ {dish.rating}</span>
                  </div>
                  <div className="mt-1 truncate text-xs font-black text-[#161616] group-hover:text-[#5F9920]">
                    {dish.name}
                  </div>
                  <div className="truncate text-[10px] font-medium text-[#5C636A]">{dish.subtitle}</div>
                  <div className="mt-1 flex items-center justify-between">
                    <span className="font-mono text-xs font-extrabold text-[#161616]">{dish.price}</span>
                    <span className="rounded-full bg-[#8CC63F] px-2 py-0.5 text-[9.5px] font-black text-[#161616] transition group-hover:bg-[#76AD2E] group-hover:text-white">
                      Ask AI →
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Bottom Competition Proof Strip */}
        <div className="grid grid-cols-2 gap-2.5 text-xs font-extrabold">
          <div className="flex items-center gap-2 rounded-2xl border border-[#C6E49A] bg-white/95 px-3.5 py-2.5 text-[#161616] shadow-xs">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#5F9920]" />
            <div>
              <div className="text-[11px] font-black">0-Violation Guardrails</div>
              <div className="text-[10px] font-semibold text-[#5C636A]">Allergens · Diet · Prompt-Injection</div>
            </div>
          </div>
          <div className="flex items-center gap-2 rounded-2xl border border-[#F5CD7D] bg-white/95 px-3.5 py-2.5 text-[#161616] shadow-xs">
            <Mic className="h-4 w-4 shrink-0 text-[#F7A623]" />
            <div>
              <div className="text-[11px] font-black">99+ Voice Languages</div>
              <div className="text-[10px] font-semibold text-[#5C636A]">Hands-free Talk to Genie</div>
            </div>
          </div>
        </div>
      </aside>

      {/* RIGHT BOLD CLEAN WHITE LOGIN CANVAS */}
      <main className="relative z-10 flex flex-1 flex-col justify-between px-5 py-6 sm:px-10 lg:px-14">
        {/* Top Row: Mobile Brand + Quick Actions */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 lg:hidden">
            <GenieLogo size={36} className="rounded-xl shadow-xs" />
            <div>
              <div className="text-sm font-black text-[#161616]">TWIGGY GENIE</div>
              <div className="text-[10px] font-bold text-[#161616]/75">Food Ordering over MCP</div>
            </div>
          </div>

          <div className="ml-auto flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMcpQuickOpen(true)}
              className="hidden items-center gap-1.5 rounded-full border border-[#161616]/15 bg-white/95 px-3.5 py-1.5 text-[11px] font-extrabold text-[#161616] shadow-2xs transition hover:border-[#8CC63F] sm:inline-flex"
            >
              <Terminal className="h-3.5 w-3.5 text-[#5F9920]" />
              <span>Connect Claude / Cursor</span>
            </button>
            <label className="inline-flex items-center gap-1.5 rounded-full border border-[#161616]/15 bg-white/95 px-3 py-1.5 text-xs font-extrabold text-[#161616] shadow-2xs transition hover:border-[#F7A623]">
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

        {/* Centered Bold Login Section */}
        <div className="mx-auto my-auto w-full max-w-[410px] py-6">
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF4DF] px-3 py-1 text-[10.5px] font-extrabold uppercase tracking-wider text-[#925206] ring-1 ring-[#F5CD7D]">
              <Sparkles className="h-3 w-3 text-[#F7A623]" />
              AI Food Ordering over MCP
            </span>
            <h1 className="mt-3 text-3xl font-black uppercase tracking-tight text-[#161616] sm:text-[34px]">
              {tab === 'email' ? t('login.welcomeBack') : 'INSTANT PROFILE'}
            </h1>
            <p className="mt-1 text-xs font-semibold text-[#5C636A]">
              Order by chat or voice in any language with strict allergen &amp; diet safety.
            </p>
          </div>

          {/* Clean Pill Tab Switch */}
          <div className="mx-auto mt-5 grid max-w-[290px] grid-cols-2 rounded-full bg-[#ECEEF0] p-1 text-xs font-extrabold">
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
              Instant Demo
            </button>
          </div>

          {tab === 'email' ? (
            <form onSubmit={handleEmailLogin} className="mt-5 space-y-3.5">
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="E-mail"
                className="h-12 w-full rounded-full bg-[#ECEEF0] px-5 text-sm font-semibold text-[#161616] outline-none transition placeholder:text-[#7A828A] focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
              />

              <div className="relative">
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('login.passwordLabel')}
                  className="h-12 w-full rounded-full bg-[#ECEEF0] pl-5 pr-12 text-sm font-semibold text-[#161616] outline-none transition placeholder:text-[#7A828A] focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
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

              <div className="flex items-center justify-between px-2 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-semibold text-[#5C636A]">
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
                  className="font-extrabold text-[#5F9920] hover:underline"
                >
                  {t('login.forgotPassword')}
                </button>
              </div>

              {error && (
                <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-center text-xs font-bold text-[#991B1B]">
                  {error}
                </div>
              )}

              {/* Signature Bold Fresh Lime Login CTA */}
              <div className="flex justify-center pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[46px] min-w-[172px] rounded-xl bg-[#8CC63F] px-9 py-2.5 text-sm font-black uppercase tracking-wide text-[#161616] shadow-[0_10px_24px_rgba(140,198,63,0.4)] transition hover:bg-[#76AD2E] hover:text-white active:scale-[0.98] disabled:opacity-55"
                >
                  {busy ? 'Signing in...' : t('login.loginBtn')}
                </button>
              </div>

              {/* Fresh Lime "or" Divider */}
              <div className="relative flex items-center justify-center py-1.5">
                <div className="h-px flex-1 bg-[#D8EBB9]" />
                <span className="px-3 text-xs font-extrabold text-[#5F9920]">{t('common.or')}</span>
                <div className="h-px flex-1 bg-[#D8EBB9]" />
              </div>

              {/* Reference-Style 2 Rounded-Pill Action Row: Google Login + Create New Account */}
              <div className="grid grid-cols-2 gap-2.5">
                <GoogleSignInButton
                  label="Google"
                  profileDefaults={{ city: demoCity, diet: demoDiet, allergens: demoAllergens, budget: demoBudget }}
                  onSuccess={(isNew, name) => {
                    applyPendingGroup();
                    showToast(isNew ? `Welcome ${name}! Account created with Google.` : `Welcome back, ${name}!`, 'success');
                    navigate('/assistant', { replace: true });
                  }}
                  onError={(msg) => setError(msg)}
                  onFallbackAction={() => navigate('/signup')}
                />
                <Link
                  to="/signup"
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-full border border-[#DDE2E8] bg-white px-4 py-2 text-xs font-extrabold text-[#161616] shadow-2xs transition hover:border-[#F7A623] hover:bg-[#FFF4DF]"
                >
                  <UserPlus className="h-4 w-4 text-[#F7A623]" />
                  <span>Create Account</span>
                </Link>
              </div>

              {/* 1-Click Live Demo Accounts Strip */}
              <div className="rounded-2xl border border-[#E6E8EC] bg-[#F8F9FB] p-2.5">
                <div className="mb-1.5 flex items-center justify-between px-1 text-[10.5px] font-extrabold text-[#5C636A]">
                  <span>1-Click Live Demo Accounts</span>
                  <span className="font-mono text-[10px]">Pass: TwiggyDemo@123</span>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {LIVE_DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleQuickDemoAccount(acc.email, acc.password)}
                      title={acc.meta}
                      className="flex items-center justify-center gap-1.5 rounded-full border border-[#E2E5EA] bg-white px-3 py-1.5 text-[11px] font-extrabold text-[#161616] transition hover:border-[#8CC63F] hover:bg-[#F1F9E4] disabled:opacity-55"
                    >
                      <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: acc.dot }} />
                      <span className="truncate">{acc.shortLabel}</span>
                    </button>
                  ))}
                </div>
              </div>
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
          <div className="mt-5 space-y-2 text-center text-xs">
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
                <Terminal className="h-3.5 w-3.5 text-[#5F9920]" />
                Mint MCP Token (/mcp)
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
          Twiggy Genie · India AI Open Round 2 · Streamable HTTP MCP · Neon PostgreSQL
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
            Use Google Sign-In, create a new account, or use one of the 1-click live demo profiles to start ordering immediately.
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
                navigate('/signup');
              }}
            >
              Create New Account
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
