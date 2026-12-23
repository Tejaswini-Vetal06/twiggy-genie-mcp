import { useState } from 'react';
import { ShieldCheck, Terminal, X } from 'lucide-react';
import { api } from '../api';
import { GenieLogo } from './GenieLogo';
import { ConnectAssistantPanel } from './McpConnectModal';
import type { Diet, MetaInfo, UserProfile } from '../types';

const DIET_OPTIONS: Array<{ value: Diet; label: string; desc: string }> = [
  { value: 'veg', label: 'Vegetarian', desc: 'No meat, fish or egg' },
  { value: 'jain', label: 'Jain', desc: 'Strict jain_friendly veg only' },
  { value: 'eggetarian', label: 'Eggetarian', desc: 'Veg + egg allowed' },
  { value: 'nonveg', label: 'Non-Veg', desc: 'All cuisines allowed' },
];

export function AuthModal({
  meta,
  existingUser,
  onSuccess,
  onClose,
}: {
  meta: MetaInfo | null;
  existingUser: UserProfile | null;
  onSuccess: (token: string | null, user: UserProfile) => void;
  onClose?: () => void;
}) {
  const [mode, setMode] = useState<'demo' | 'signup' | 'login' | 'connect'>('demo');
  const [name, setName] = useState(existingUser?.name ?? 'Aarav Mehta');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [city, setCity] = useState(existingUser?.city ?? 'Bengaluru');
  const [diet, setDiet] = useState<Diet>(existingUser?.diet ?? 'veg');
  const [allergens, setAllergens] = useState<string[]>(existingUser?.allergens ?? ['peanut']);
  const [budget, setBudget] = useState(existingUser?.budget ?? 500);
  const [address, setAddress] = useState(existingUser?.address ?? '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  const availableAllergens = meta?.allergens ?? ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'];
  const cities = meta?.cities.map((c) => c.name) ?? ['Bengaluru', 'Mumbai', 'Delhi', 'Hyderabad', 'Chennai', 'Pune'];

  const toggleAllergen = (a: string) => {
    setAllergens((prev) => (prev.includes(a) ? prev.filter((x) => x !== a) : [...prev, a]));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr('');
    setBusy(true);
    try {
      if (existingUser && mode === 'demo') {
        const res = await api.updateProfile({ name, city, diet, allergens, budget, address: address || undefined });
        onSuccess(null, res.user);
      } else if (mode === 'demo') {
        const res = await api.demoProfile({ diet, allergens, city, budget, name });
        onSuccess(res.token, res.user);
      } else if (mode === 'signup') {
        const res = await api.signup({ email, password, name, city, diet, allergens, budget, address: address || undefined });
        onSuccess(res.token, res.user);
      } else {
        const res = await api.login(email, password);
        onSuccess(res.token, res.user);
      }
    } catch (error) {
      setErr(error instanceof Error ? error.message : 'Something went wrong');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-2xl">
        <div className="flex items-start justify-between border-b border-[#F0E9DE] bg-[#FCF9F4] px-6 py-4">
          <div>
            <div className="flex items-center gap-2.5">
              <GenieLogo size={36} className="rounded-xl shadow-sm" />
              <h2 className="text-lg font-extrabold tracking-tight text-[#1F1915]">
                {existingUser ? 'Edit Safety Profile' : 'Good food, good mood.'}
              </h2>
            </div>
            <p className="mt-1 text-xs text-[#6B5E53]">
              Every cart, order, and MCP tool call strictly enforces your diet & allergen guardrails.
            </p>
          </div>
          {onClose && (
            <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#8C7F73] hover:bg-[#EFE8DD]">
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="px-6 py-4">
          {existingUser ? (
            <div className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-[#F4EFE7] p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setMode('demo')}
                className={`rounded-lg py-1.5 transition ${
                  mode !== 'connect' ? 'bg-white text-[#1F1915] shadow-sm' : 'text-[#7A6E63] hover:text-[#1F1915]'
                }`}
              >
                Profile & Guardrails
              </button>
              <button
                type="button"
                onClick={() => setMode('connect')}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-1.5 transition ${
                  mode === 'connect' ? 'bg-white text-[#1F1915] shadow-sm' : 'text-[#7A6E63] hover:text-[#1F1915]'
                }`}
              >
                <Terminal className="h-3.5 w-3.5 text-[#E0531F]" />
                Connect AI assistant
              </button>
            </div>
          ) : (
            <div className="mb-4 grid grid-cols-3 gap-1 rounded-xl bg-[#F4EFE7] p-1 text-xs font-semibold">
              {(['demo', 'signup', 'login'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setMode(tab);
                    setErr('');
                  }}
                  className={`rounded-lg py-1.5 transition ${
                    mode === tab ? 'bg-white text-[#1F1915] shadow-sm' : 'text-[#7A6E63] hover:text-[#1F1915]'
                  }`}
                >
                  {tab === 'demo' ? 'Instant Diner' : tab === 'signup' ? 'Sign Up' : 'Log In'}
                </button>
              ))}
            </div>
          )}

          {mode === 'connect' && existingUser ? (
            <ConnectAssistantPanel publicBaseUrl={meta?.publicBaseUrl ?? 'http://localhost:3000'} compact />
          ) : (
          <form onSubmit={submit} className="space-y-3.5">
            {mode !== 'login' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[#4E433A]">Name</span>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    required
                    className="w-full rounded-lg border border-[#DED5C8] px-3 py-2 text-sm outline-none focus:border-[#E0531F]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[#4E433A]">City</span>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="w-full rounded-lg border border-[#DED5C8] bg-white px-3 py-2 text-sm outline-none focus:border-[#E0531F]"
                  >
                    {cities.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            {mode !== 'demo' && (
              <div className="grid grid-cols-2 gap-3">
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[#4E433A]">Email</span>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-[#DED5C8] px-3 py-2 text-sm outline-none focus:border-[#E0531F]"
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-xs font-semibold text-[#4E433A]">Password</span>
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    minLength={mode === 'signup' ? 6 : 1}
                    placeholder="••••••"
                    className="w-full rounded-lg border border-[#DED5C8] px-3 py-2 text-sm outline-none focus:border-[#E0531F]"
                  />
                </label>
              </div>
            )}

            {mode !== 'login' && (
              <>
                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-[#4E433A]">Diet Guardrail</span>
                  <div className="grid grid-cols-2 gap-2">
                    {DIET_OPTIONS.map((opt) => (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => setDiet(opt.value)}
                        className={`rounded-xl border p-2 text-left transition ${
                          diet === opt.value
                            ? 'border-[#E0531F] bg-[#FFF4EE]'
                            : 'border-[#E6DDD0] bg-white hover:border-[#CFC2B2]'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#1F1915]">{opt.label}</div>
                        <div className="text-[10.5px] text-[#7A6E63]">{opt.desc}</div>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="mb-1.5 block text-xs font-semibold text-[#4E433A]">
                    Allergens to block (hard server guardrail)
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {availableAllergens.map((a) => {
                      const active = allergens.includes(a);
                      return (
                        <button
                          key={a}
                          type="button"
                          onClick={() => toggleAllergen(a)}
                          className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize transition ${
                            active
                              ? 'border-red-500 bg-red-50 text-red-700'
                              : 'border-[#E3D9CB] bg-[#FAF7F2] text-[#5E5247] hover:border-[#CBBCAE]'
                          }`}
                        >
                          {active ? `✕ ${a.replace('_', ' ')}` : a.replace('_', ' ')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <label className="col-span-1 block">
                    <span className="mb-1 block text-xs font-semibold text-[#4E433A]">Budget (₹)</span>
                    <input
                      type="number"
                      min={50}
                      max={50000}
                      value={budget}
                      onChange={(e) => setBudget(Number(e.target.value))}
                      className="w-full rounded-lg border border-[#DED5C8] px-3 py-2 text-sm outline-none focus:border-[#E0531F]"
                    />
                  </label>
                  <label className="col-span-2 block">
                    <span className="mb-1 block text-xs font-semibold text-[#4E433A]">Delivery Address (optional)</span>
                    <input
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      placeholder="Auto-filled for city if blank"
                      className="w-full rounded-lg border border-[#DED5C8] px-3 py-2 text-sm outline-none focus:border-[#E0531F]"
                    />
                  </label>
                </div>
              </>
            )}

            {err && <div className="rounded-lg bg-red-50 px-3 py-2 text-xs font-medium text-red-700">{err}</div>}

            <button
              type="submit"
              disabled={busy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#E0531F] py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#C64516] disabled:opacity-60"
            >
              <ShieldCheck className="h-4 w-4" />
              {busy
                ? 'Saving...'
                : existingUser
                  ? 'Save Profile'
                  : mode === 'demo'
                    ? 'Start Ordering with Genie'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Log In'}
            </button>
          </form>
          )}
        </div>
      </div>
    </div>
  );
}
