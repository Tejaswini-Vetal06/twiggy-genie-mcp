import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { GenieLogo } from '../components/GenieLogo';
import { GenieMascot } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

export function SplashPage() {
  const { user, authChecked } = useAuth();
  const { hasSeenOnboarding } = usePreferences();
  const navigate = useNavigate();
  const [progress, setProgress] = useState(18);

  useEffect(() => {
    const t1 = window.setTimeout(() => setProgress(62), 220);
    const t2 = window.setTimeout(() => setProgress(95), 550);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, []);

  useEffect(() => {
    if (!authChecked) return;
    const timer = window.setTimeout(() => {
      if (user) {
        navigate('/home', { replace: true });
      } else if (!hasSeenOnboarding) {
        navigate('/onboarding', { replace: true });
      } else {
        navigate('/login', { replace: true });
      }
    }, 850);
    return () => window.clearTimeout(timer);
  }, [authChecked, user, hasSeenOnboarding, navigate]);

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#FFFDFC] px-6 text-center">
      {/* Warm decorative background accents */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-[#FFD2B8]/35 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 left-1/4 h-72 w-72 rounded-full bg-[#FFF1E8] blur-2xl" />

      <div className="relative z-10 flex max-w-sm flex-col items-center">
        <div className="mb-4 flex items-center gap-3">
          <GenieLogo size={46} className="rounded-2xl shadow-md" />
          <div className="text-left">
            <div className="text-xl font-extrabold tracking-tight text-[#242424]">Twiggy Genie</div>
            <div className="text-xs font-bold text-[#FF6B2C]">Craving? Just Ask Twiggy!</div>
          </div>
        </div>

        <div className="my-4 rounded-full bg-[#FFF1E8] p-5 shadow-[0_14px_34px_rgba(255,107,44,0.14)]">
          <GenieMascot size={120} mood="waving" />
        </div>

        <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">Your AI Food Genie</h1>
        <p className="mt-2 text-sm text-[#777777]">
          Preparing personalized menus, allergen guardrails &amp; live MCP tools...
        </p>

        {/* Loading bar */}
        <div className="mt-7 w-64 overflow-hidden rounded-full bg-[#FFF1E8] p-1">
          <div
            className="h-2 rounded-full bg-[#FF6B2C] transition-all duration-500 ease-out"
            style={{ width: `${progress}%` }}
          />
        </div>
        <span className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[#FF6B2C]">
          Summoning kitchens...
        </span>
      </div>
    </div>
  );
}
