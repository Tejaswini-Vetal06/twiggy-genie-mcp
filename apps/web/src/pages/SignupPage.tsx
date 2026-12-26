import { useState } from 'react';
import { Eye, EyeOff, Globe, ShieldCheck, Sparkles } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { AllergenSelector } from '../components/AllergenSelector';
import { GenieLogo } from '../components/GenieLogo';
import { GoogleSignInButton } from '../components/GoogleSignInButton';
import { Button, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useI18n } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_LIST, translateDiet, translateDietDesc } from '../i18n';
import type { PrimaryLanguage } from '../i18n/translations';
import type { Diet } from '../types';

const DIET_VALUES: Diet[] = ['veg', 'jain', 'eggetarian', 'nonveg'];

export function SignupPage() {
  const { meta, signup } = useAuth();
  const { uiLanguage, setUiLanguage, t } = useI18n();
  const { setPhone } = usePreferences();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [diet, setDiet] = useState<Diet>('veg');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(500);
  const [referralCode, setReferralCode] = useState(() => {
    if (typeof window === 'undefined') return '';
    return (new URLSearchParams(window.location.search).get('ref') ?? '').trim().toUpperCase();
  });
  const [acceptedTerms, setAcceptedTerms] = useState(true);
  const [termsOpen, setTermsOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const cities = meta?.cities.map((c) => c.name) ?? ['Hyderabad', 'Mumbai', 'Bengaluru', 'Delhi', 'Chennai', 'Pune'];
  const availableAllergens = meta?.allergens ?? ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError(t('signup.errShortPwd'));
      return;
    }
    if (password !== confirmPassword) {
      setError(t('signup.errMismatch'));
      return;
    }
    if (!acceptedTerms) {
      setError(t('signup.errTerms'));
      return;
    }

    setBusy(true);
    try {
      if (mobile.trim()) {
        sessionStorage.setItem('twiggy_pending_phone', mobile.trim());
      }
      const created = await signup({
        name: name.trim(),
        email: email.trim(),
        password,
        city,
        diet,
        allergens,
        budget,
        ...(referralCode.trim() ? { referralCode: referralCode.trim().toUpperCase() } : {}),
      });
      if (mobile.trim()) {
        setPhone(mobile.trim());
      }
      showToast(`Welcome ${created.name}! Your MCP food profile is active.`, 'success');
      navigate('/assistant', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-white px-4 py-8 sm:px-6">
      {/* Matching Sweeping Mango-Gold Top Wave */}
      <svg
        aria-hidden="true"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 h-full w-full"
      >
        <path d="M0,0 L1440,0 L1440,145 C1060,185 680,105 320,245 C160,305 60,355 0,390 Z" fill="#F7A623" />
        <path d="M90,48 L128,38 L114,56 L152,48" stroke="#161616" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M1280,72 L1305,102 L1288,106 L1312,135" stroke="#161616" strokeWidth="3.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>

      <div className="relative z-10 mb-4 flex w-full max-w-2xl items-center justify-between">
        <Link to="/login" className="inline-flex items-center gap-2 rounded-full bg-[#161616] px-3.5 py-1.5 text-xs font-extrabold text-white shadow-sm">
          <GenieLogo size={24} className="rounded-lg" />
          <span>TWIGGY GENIE</span>
        </Link>
        <label className="inline-flex items-center gap-1.5 rounded-full border border-[#161616]/15 bg-white px-3 py-1.5 text-xs font-extrabold text-[#161616] shadow-2xs">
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

      <div className="relative z-10 w-full max-w-2xl rounded-3xl border border-[#E6E8EC] bg-white p-6 shadow-[0_20px_54px_rgba(22,22,22,0.1)] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6E8EC] pb-5">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF4DF] px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-[#925206]">
              <Sparkles className="h-3 w-3 text-[#F7A623]" /> New Isolated MCP Profile
            </span>
            <h1 className="mt-1.5 text-2xl font-black uppercase tracking-tight text-[#161616]">
              {t('signup.title')}
            </h1>
            <p className="text-xs font-medium text-[#5C636A]">{t('signup.subtitle')}</p>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full border border-[#C6E49A] bg-[#F1F9E4] px-3 py-1 text-xs font-extrabold text-[#3E6816]">
            <ShieldCheck className="h-3.5 w-3.5 text-[#5F9920]" /> {t('signup.guardrailBadge')}
          </span>
        </div>

        {/* Fast Google Sign-Up Option */}
        <div className="mt-5">
          <GoogleSignInButton
            label="Sign up with Google"
            profileDefaults={{ city, diet, allergens, budget }}
            onSuccess={(_isNew, createdName) => {
              showToast(`Welcome ${createdName}! Signed in with Google.`, 'success');
              navigate('/assistant', { replace: true });
            }}
            onError={(msg) => setError(msg)}
          />
          <div className="relative my-4 flex items-center justify-center">
            <div className="h-px flex-1 bg-[#D8EBB9]" />
            <span className="px-3 text-xs font-extrabold text-[#5F9920]">or create with email</span>
            <div className="h-px flex-1 bg-[#D8EBB9]" />
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-3.5 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#161616]">{t('signup.fullName')}</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Sharma"
                className="h-11 w-full rounded-full bg-[#ECEEF0] px-4 text-sm font-semibold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#161616]">{t('login.emailLabel')}</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
                className="h-11 w-full rounded-full bg-[#ECEEF0] px-4 text-sm font-semibold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
              />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-3">
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#161616]">{t('signup.mobile')}</span>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 98765 43210"
                className="h-11 w-full rounded-full bg-[#ECEEF0] px-4 text-sm font-semibold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#161616]">{t('login.cityLabel')}</span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 w-full rounded-full bg-[#ECEEF0] px-4 text-sm font-bold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#161616]">{t('login.defaultBudget')}</span>
              <input
                type="number"
                min={50}
                max={50000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value) || 500)}
                className="h-11 w-full rounded-full bg-[#ECEEF0] px-4 font-mono text-sm font-bold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
              />
            </label>
          </div>

          <div className="grid gap-3.5 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-bold text-[#161616]" htmlFor="signup-password">
                {t('login.passwordLabel')}
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t('signup.minChars')}
                  className="h-11 w-full rounded-full bg-[#ECEEF0] pl-4 pr-11 text-sm font-semibold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#5C636A]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <label className="block">
              <span className="mb-1 block text-xs font-bold text-[#161616]">{t('signup.confirmPassword')}</span>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder={t('signup.reenterPassword')}
                className="h-11 w-full rounded-full bg-[#ECEEF0] px-4 text-sm font-semibold text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
              />
            </label>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-[#161616]">{t('signup.dietPreference')}</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DIET_VALUES.map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => setDiet(d)}
                  className={`rounded-2xl border p-2.5 text-left transition ${
                    diet === d
                      ? 'border-[#8CC63F] bg-[#F1F9E4]'
                      : 'border-[#E6E8EC] bg-white hover:border-[#F7A623]'
                  }`}
                >
                  <div className="text-xs font-extrabold text-[#161616]">{translateDiet(uiLanguage, d)}</div>
                  <div className="text-[10.5px] text-[#5C636A]">{translateDietDesc(uiLanguage, d)}</div>
                </button>
              ))}
            </div>
          </div>

          <AllergenSelector
            label={t('signup.allergensOptional')}
            selected={allergens}
            onChange={setAllergens}
            presets={availableAllergens}
            uiLanguage={uiLanguage}
          />

          <label className="block">
            <span className="mb-1 block text-xs font-bold text-[#161616]">
              Referral Code <span className="font-semibold text-[#5F9920]">(Optional)</span>
            </span>
            <input
              value={referralCode}
              onChange={(e) => setReferralCode(e.target.value.toUpperCase())}
              placeholder="e.g. TWG-AARA1234"
              className="h-10 w-full rounded-full bg-[#ECEEF0] px-4 font-mono text-xs font-bold uppercase text-[#161616] outline-none focus:bg-white focus:ring-2 focus:ring-[#8CC63F]"
            />
          </label>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#161616]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="h-4 w-4 rounded accent-[#8CC63F]"
            />
            <span>
              {t('signup.acceptTermsPrefix')}{' '}
              <button
                type="button"
                onClick={() => setTermsOpen(true)}
                className="font-extrabold text-[#5F9920] hover:underline"
              >
                {t('signup.termsLink')}
              </button>{' '}
              {t('signup.acceptTermsSuffix')}
            </span>
          </label>

          {error && (
            <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] px-4 py-2.5 text-xs font-bold text-[#991B1B]">
              {error}
            </div>
          )}

          <Button type="submit" loading={busy} size="lg" className="w-full uppercase tracking-wide">
            {t('signup.createBtn')}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs font-medium text-[#5C636A]">
          {t('signup.alreadyHaveAccount')}{' '}
          <Link to="/login" className="font-extrabold text-[#5F9920] hover:underline">
            {t('signup.loginHere')}
          </Link>
        </p>
      </div>

      <Modal open={termsOpen} onClose={() => setTermsOpen(false)} title={t('signup.termsTitle')}>
        <div className="space-y-2.5 text-xs leading-relaxed text-[#5C636A]">
          <p>
            Twiggy Genie enforces your dietary restrictions, custom allergens, budget limits, and explicit confirmation
            rules deterministically in backend MCP code.
          </p>
          <p>All payments are Cash on Delivery or clearly labelled demo payments — no real money is ever charged.</p>
          <div className="flex justify-end pt-2">
            <Button size="sm" onClick={() => setTermsOpen(false)}>
              Got it
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
