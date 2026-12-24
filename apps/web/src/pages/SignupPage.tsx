import { useState } from 'react';
import { Eye, EyeOff, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
import { GenieLogo } from '../components/GenieLogo';
import { Button, Modal } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import type { Diet } from '../types';

const DIET_CHOICES: Array<{ value: Diet; label: string; desc: string }> = [
  { value: 'veg', label: 'Vegetarian', desc: 'Pure veg only' },
  { value: 'jain', label: 'Jain', desc: 'Strict Jain-friendly' },
  { value: 'eggetarian', label: 'Eggetarian', desc: 'Veg + egg' },
  { value: 'nonveg', label: 'Non-Veg', desc: 'All dishes' },
];

export function SignupPage() {
  const { meta, signup } = useAuth();
  const { setPhone } = usePreferences();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [city, setCity] = useState('Bengaluru');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [diet, setDiet] = useState<Diet>('veg');
  const [allergens, setAllergens] = useState<string[]>([]);
  const [budget, setBudget] = useState(500);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [termsOpen, setTermsOpen] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const cities = meta?.cities.map((c) => c.name) ?? ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];
  const availableAllergens = meta?.allergens ?? ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password and Confirm Password do not match.');
      return;
    }
    if (!acceptedTerms) {
      setError('Please accept the Terms and Conditions to create your account.');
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
      });
      if (mobile.trim()) {
        setPhone(mobile.trim());
      }
      showToast(`Account created for ${created.name}!`, 'success');
      navigate('/home', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Signup failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FFFDFC] px-4 py-8 sm:px-6">
      <div className="w-full max-w-2xl rounded-3xl border border-[#F0E3DA] bg-white p-6 shadow-[0_18px_48px_rgba(36,36,36,0.08)] sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#F3E8E0] pb-5">
          <div className="flex items-center gap-3">
            <GenieLogo size={42} className="rounded-xl shadow-xs" />
            <div>
              <h1 className="text-xl font-extrabold text-[#242424]">Create your Twiggy Genie account</h1>
              <p className="text-xs text-[#777777]">Craving? Just Ask Twiggy! — Safe AI ordering tailored to you.</p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#EAF8F1] px-3 py-1 text-xs font-bold text-[#22A06B]">
            <ShieldCheck className="h-3.5 w-3.5" /> Diet &amp; Allergen Guardrails
          </span>
        </div>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-[#242424]">Full Name</span>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Priya Sharma"
                className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3.5 text-sm outline-none focus:border-[#FF6B2C] focus:bg-white"
              />
            </label>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-[#242424]">Email Address</span>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="priya@example.com"
                className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3.5 text-sm outline-none focus:border-[#FF6B2C] focus:bg-white"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block sm:col-span-1">
              <span className="mb-1.5 block text-xs font-bold text-[#242424]">Mobile Number</span>
              <input
                type="tel"
                value={mobile}
                onChange={(e) => setMobile(e.target.value)}
                placeholder="+91 98765 43210"
                className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3.5 text-sm outline-none focus:border-[#FF6B2C] focus:bg-white"
              />
            </label>
            <label className="block sm:col-span-1">
              <span className="mb-1.5 block text-xs font-bold text-[#242424]">City</span>
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3 text-sm outline-none focus:border-[#FF6B2C]"
              >
                {cities.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>
            <label className="block sm:col-span-1">
              <span className="mb-1.5 block text-xs font-bold text-[#242424]">Default Budget (₹)</span>
              <input
                type="number"
                min={50}
                max={50000}
                value={budget}
                onChange={(e) => setBudget(Number(e.target.value) || 500)}
                className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3.5 text-sm outline-none focus:border-[#FF6B2C]"
              />
            </label>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[#242424]" htmlFor="signup-password">
                Password
              </label>
              <div className="relative">
                <input
                  id="signup-password"
                  type={showPwd ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] pl-3.5 pr-10 text-sm outline-none focus:border-[#FF6B2C] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setShowPwd((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#777777]"
                >
                  {showPwd ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-[#242424]">Confirm Password</span>
              <input
                type={showPwd ? 'text' : 'password'}
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter password"
                className="h-11 w-full rounded-xl border border-[#E8D5C7] bg-[#FFFDFC] px-3.5 text-sm outline-none focus:border-[#FF6B2C] focus:bg-white"
              />
            </label>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-[#242424]">Diet Preference</span>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {DIET_CHOICES.map((d) => (
                <button
                  key={d.value}
                  type="button"
                  onClick={() => setDiet(d.value)}
                  className={`rounded-xl border p-2.5 text-left transition ${
                    diet === d.value
                      ? 'border-[#FF6B2C] bg-[#FFF1E8]'
                      : 'border-[#F0E3DA] bg-white hover:border-[#FFD2B8]'
                  }`}
                >
                  <div className="text-xs font-extrabold text-[#242424]">{d.label}</div>
                  <div className="text-[10.5px] text-[#777777]">{d.desc}</div>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="mb-1.5 block text-xs font-bold text-[#242424]">Allergens to Block (Optional)</span>
            <div className="flex flex-wrap gap-1.5">
              {availableAllergens.map((a) => {
                const active = allergens.includes(a);
                return (
                  <button
                    key={a}
                    type="button"
                    onClick={() =>
                      setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]))
                    }
                    className={`rounded-full border px-3 py-1 text-xs font-bold capitalize transition ${
                      active
                        ? 'border-[#E5484D] bg-[#FDEEEE] text-[#E5484D]'
                        : 'border-[#F0E3DA] bg-[#FFFDFC] text-[#777777]'
                    }`}
                  >
                    {active ? `✕ ${a.replace('_', ' ')}` : a.replace('_', ' ')}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-xs text-[#242424]">
            <input
              type="checkbox"
              checked={acceptedTerms}
              onChange={(e) => setAcceptedTerms(e.target.checked)}
              className="h-4 w-4 rounded border-[#E8D5C7] accent-[#FF6B2C]"
            />
            <span>
              I accept the{' '}
              <button
                type="button"
                onClick={() => setTermsOpen(true)}
                className="font-bold text-[#FF6B2C] hover:underline"
              >
                Terms &amp; Conditions
              </button>{' '}
              and food-safety guardrail policies.
            </span>
          </label>

          {error && (
            <div className="rounded-xl border border-[#F7C9CB] bg-[#FDEEEE] px-3.5 py-2.5 text-xs font-semibold text-[#E5484D]">
              {error}
            </div>
          )}

          <Button type="submit" loading={busy} size="lg" className="w-full">
            Create Account
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-[#777777]">
          Already have an account?{' '}
          <Link to="/login" className="font-extrabold text-[#FF6B2C] hover:underline">
            Log in here
          </Link>
        </p>
      </div>

      <Modal open={termsOpen} onClose={() => setTermsOpen(false)} title="Twiggy Genie Terms & Conditions">
        <div className="space-y-3 text-xs leading-relaxed text-[#777777]">
          <p>
            Twiggy Genie is an AI-assisted food ordering platform operating with server-enforced dietary and allergen
            guardrails and a simulated order-delivery lifecycle.
          </p>
          <p>
            Orders placed in demo mode use demo payment selections (UPI screenshot upload marked Unverified demo, COD,
            Card, Pluxee) and never charge real payment instruments.
          </p>
          <div className="flex justify-end">
            <Button
              variant="primary"
              size="sm"
              onClick={() => {
                setAcceptedTerms(true);
                setTermsOpen(false);
              }}
            >
              Accept &amp; Continue
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
