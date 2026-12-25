import { useState } from 'react';
import { Eye, EyeOff, Globe, KeyRound, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { GenieLogo } from '../components/GenieLogo';
import { Button, GenieMascot, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/ChatContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_LIST, translateAllergen, translateDiet } from '../i18n';
import type { PrimaryLanguage } from '../i18n/translations';
import type { Diet } from '../types';

const DIET_VALUES: Diet[] = ['veg', 'jain', 'eggetarian', 'nonveg'];

const LIVE_DEMO_ACCOUNTS = [
  {
    label: 'Aarav Mehta',
    email: 'demo.veg@twiggy.app',
    password: 'TwiggyDemo@123',
    meta: 'Hyderabad · Veg · No Peanut · ₹500',
  },
  {
    label: 'Priya Shah',
    email: 'demo.jain@twiggy.app',
    password: 'TwiggyDemo@123',
    meta: 'Mumbai · Jain · No Dairy · ₹400',
  },
] as const;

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
  const [googleBoundaryOpen, setGoogleBoundaryOpen] = useState(false);

  const [demoName, setDemoName] = useState('Aarav Mehta');
  const [demoCity, setDemoCity] = useState('Bengaluru');
  const [demoDiet, setDemoDiet] = useState<Diet>('veg');
  const [demoAllergens, setDemoAllergens] = useState<string[]>(['peanut']);
  const [demoBudget, setDemoBudget] = useState(500);

  const cities = meta?.cities.map((c) => c.name) ?? ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
  const allergensList = meta?.allergens ?? ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'];

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError(t('login.errMissing'));
      return;
    }
    setBusy(true);
    try {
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

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDFC] px-4 py-8 sm:px-6">
      {/* Top Language Selector */}
      <div className="mb-4 flex w-full max-w-4xl justify-end">
        <label className="inline-flex items-center gap-1.5 rounded-xl border border-[#F0E3DA] bg-white px-3 py-1.5 text-xs font-extrabold text-[#242424] shadow-2xs">
          <Globe className="h-3.5 w-3.5 text-[#FF6B2C]" />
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

      <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#F0E3DA] bg-white shadow-[0_18px_48px_rgba(36,36,36,0.08)] md:grid-cols-12">
        {/* Brand Showcase Side */}
        <div className="flex flex-col justify-between bg-gradient-to-br from-[#FFF1E8] via-[#FFD2B8]/60 to-[#FFFDFC] p-7 md:col-span-5">
          <div>
            <div className="flex items-center gap-2.5">
              <GenieLogo size={42} className="rounded-xl shadow-sm" />
              <div>
                <div className="text-base font-extrabold text-[#242424]">{t('brand.name')}</div>
                <div className="text-xs font-bold text-[#FF6B2C]">{t('brand.tagline')}</div>
              </div>
            </div>

            <div className="my-8 flex justify-center">
              <GenieMascot size={130} mood="happy" />
            </div>

            <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">{t('login.welcomeBack')}</h1>
            <p className="mt-2 text-xs leading-relaxed text-[#777777]">{t('login.welcomeDesc')}</p>
          </div>

          <div className="mt-6 rounded-2xl border border-[#FFD2B8] bg-white/90 p-3.5 text-xs">
            <div className="flex items-center gap-1.5 font-extrabold text-[#22A06B]">
              <ShieldCheck className="h-4 w-4" />
              {t('login.hardGuardrailTitle')}
            </div>
            <p className="mt-1 text-[11px] text-[#777777]">{t('login.hardGuardrailDesc')}</p>
          </div>
        </div>

        {/* Auth Form Side */}
        <div className="p-6 sm:p-8 md:col-span-7">
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-2xl bg-[#FFF1E8] p-1 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setTab('email');
                setError('');
              }}
              className={`rounded-xl py-2 transition ${
                tab === 'email' ? 'bg-white text-[#242424] shadow-xs' : 'text-[#777777] hover:text-[#242424]'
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
              className={`inline-flex items-center justify-center gap-1.5 rounded-xl py-2 transition ${
                tab === 'instant' ? 'bg-white text-[#FF6B2C] shadow-xs' : 'text-[#777777] hover:text-[#242424]'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              {t('login.instantTab')}
            </button>
          </div>

          {tab === 'email' ? (
            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#242424]" htmlFor="login-email">
                  {t('login.emailLabel')}
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3.5 text-sm text-[#242424] outline-none transition focus:border-[#FF6B2C] focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-[#242424]" htmlFor="login-password">
                  {t('login.passwordLabel')}
                </label>
                <div className="relative">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={t('login.passwordPlaceholder')}
                    className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] pl-3.5 pr-10 text-sm text-[#242424] outline-none transition focus:border-[#FF6B2C] focus:bg-white"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777] hover:text-[#242424]"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-[#242424]">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="h-4 w-4 rounded border-[#E8D5C7] accent-[#FF6B2C]"
                  />
                  {t('login.rememberMe')}
                </label>
                <button
                  type="button"
                  onClick={() => setForgotOpen(true)}
                  className="font-bold text-[#FF6B2C] hover:underline"
                >
                  {t('login.forgotPassword')}
                </button>
              </div>

              {error && (
                <div className="rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] px-3.5 py-2.5 text-xs font-semibold text-[#E5484D]">
                  {error}
                </div>
              )}

              <Button type="submit" loading={busy} size="lg" className="w-full">
                {t('login.loginBtn')}
              </Button>

              {/* 2 Seeded Live Demo Accounts (real /api/auth/login) */}
              <div className="rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] p-3">
                <div className="mb-2 flex items-center justify-between text-[11px] font-extrabold text-[#242424]">
                  <span className="inline-flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5 text-[#FF6B2C]" />
                    Live Demo Accounts (1-Click Login)
                  </span>
                  <span className="font-mono text-[10px] font-semibold text-[#777777]">Pass: TwiggyDemo@123</span>
                </div>
                <div className="grid gap-2 sm:grid-cols-2">
                  {LIVE_DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={busy}
                      onClick={() => void handleQuickDemoAccount(acc.email, acc.password)}
                      className="rounded-xl border border-[#FFD2B8] bg-white px-3 py-2 text-left transition hover:border-[#FF6B2C] hover:bg-[#FFF1E8] disabled:opacity-60"
                    >
                      <div className="text-xs font-extrabold text-[#242424]">{acc.label}</div>
                      <div className="truncate font-mono text-[10px] text-[#FF6B2C]">{acc.email}</div>
                      <div className="mt-0.5 text-[10px] font-medium text-[#777777]">{acc.meta}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="relative py-1 text-center text-[11px] font-semibold text-[#777777]">
                <span className="bg-white px-2">{t('common.or')}</span>
                <div className="absolute left-0 right-0 top-1/2 -z-10 h-px bg-[#F0E3DA]" />
              </div>

              <Button
                type="button"
                variant="outline"
                size="md"
                className="w-full"
                onClick={() => setGoogleBoundaryOpen(true)}
              >
                <span className="mr-1 font-extrabold text-[#FF6B2C]">G</span>
                {t('login.continueGoogle')}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleDemoLogin} className="space-y-3.5">
              <div className="rounded-xl border border-[#FFD2B8] bg-[#FFF1E8] px-3 py-2 text-[11.5px] font-medium text-[#242424]">
                {t('login.instantBanner')}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#242424]">{t('login.nameLabel')}</span>
                  <input
                    value={demoName}
                    onChange={(e) => setDemoName(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#FF6B2C]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-bold text-[#242424]">{t('login.cityLabel')}</span>
                  <select
                    value={demoCity}
                    onChange={(e) => setDemoCity(e.target.value)}
                    className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-white px-3 text-sm outline-none focus:border-[#FF6B2C]"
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
                <span className="mb-1 block text-xs font-bold text-[#242424]">{t('login.dietGuardrail')}</span>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {DIET_VALUES.map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDemoDiet(d)}
                      className={`rounded-xl border px-2.5 py-2 text-xs font-bold transition ${
                        demoDiet === d
                          ? 'border-[#FF6B2C] bg-[#FFF1E8] text-[#FF6B2C]'
                          : 'border-[#F0E3DA] bg-white text-[#777777]'
                      }`}
                    >
                      {translateDiet(uiLanguage, d)}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="mb-1 block text-xs font-bold text-[#242424]">{t('login.blockAllergens')}</span>
                <div className="flex flex-wrap gap-1.5">
                  {allergensList.map((a) => {
                    const active = demoAllergens.includes(a);
                    const label = translateAllergen(uiLanguage, a);
                    return (
                      <button
                        key={a}
                        type="button"
                        onClick={() =>
                          setDemoAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]))
                        }
                        className={`rounded-full border px-2.5 py-1 text-[11px] font-bold transition ${
                          active
                            ? 'border-[#E5484D] bg-[#FDEEEE] text-[#E5484D]'
                            : 'border-[#F0E3DA] bg-[#FFFDFC] text-[#777777]'
                        }`}
                      >
                        {active ? `✕ ${label}` : label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="block">
                <span className="mb-1 block text-xs font-bold text-[#242424]">{t('login.defaultBudget')}</span>
                <input
                  type="number"
                  min={50}
                  max={50000}
                  value={demoBudget}
                  onChange={(e) => setDemoBudget(Number(e.target.value) || 500)}
                  className="h-10 w-36 rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#FF6B2C]"
                />
              </label>

              {error && (
                <div className="rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] px-3.5 py-2.5 text-xs font-semibold text-[#E5484D]">
                  {error}
                </div>
              )}

              <Button type="submit" loading={busy} size="lg" className="w-full" leftIcon={<KeyRound className="h-4 w-4" />}>
                {t('login.startInstantBtn')}
              </Button>
            </form>
          )}

          <p className="mt-6 text-center text-xs text-[#777777]">
            {t('login.newToTwiggy')}{' '}
            <Link to="/signup" className="font-extrabold text-[#FF6B2C] hover:underline">
              {t('login.createAccountLink')}
            </Link>
          </p>
        </div>
      </div>

      {/* Forgot Password Boundary Modal */}
      <Modal
        open={forgotOpen}
        onClose={() => setForgotOpen(false)}
        title={t('login.forgotTitle')}
        subtitle={t('login.forgotSub')}
      >
        <div className="space-y-4 text-xs leading-relaxed text-[#777777]">
          <p>
            No password-reset email server (<code className="font-mono">/api/auth/forgot-password</code>) is configured
            in this local build yet.
          </p>
          <input
            type="email"
            value={forgotEmail}
            onChange={(e) => setForgotEmail(e.target.value)}
            placeholder={t('login.emailLabel')}
            className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm text-[#242424] outline-none focus:border-[#FF6B2C]"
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

      {/* Google Auth Integration Boundary Modal */}
      <Modal
        open={googleBoundaryOpen}
        onClose={() => setGoogleBoundaryOpen(false)}
        title={t('login.googleTitle')}
        subtitle={t('login.googleSub')}
      >
        <div className="space-y-4 text-xs leading-relaxed text-[#777777]">
          <p>
            Google OAuth credentials are not configured on this backend (<code className="font-mono">/api/auth</code>{' '}
            supports email/password signup, login, and bearer MCP tokens).
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="primary" size="sm" onClick={() => setGoogleBoundaryOpen(false)}>
              {t('common.close')}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
