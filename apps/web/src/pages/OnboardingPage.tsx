import { useState } from 'react';
import { ArrowRight, CheckCircle2, Compass, MessageSquareHeart, ShieldCheck, Truck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { GenieLogo } from '../components/GenieLogo';
import { Button, GenieMascot } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { usePreferences } from '../context/PreferencesContext';

interface OnboardingSlide {
  id: number;
  title: string;
  description: string;
  badge: string;
  highlights: string[];
}

const SLIDES: OnboardingSlide[] = [
  {
    id: 0,
    badge: '120+ Restaurants · 6 Cities',
    title: 'Your Cravings, Our Magic',
    description: 'Discover delicious food from nearby restaurants.',
    highlights: ['Curated menus across 6 Indian cities', 'Real diet & allergen protection', 'Instant ETA estimates'],
  },
  {
    id: 1,
    badge: 'Conversational AI + Voice',
    title: 'Talk to Your Food Genie',
    description: 'Tell Twiggy what you want using natural language.',
    highlights: ['Order by budget, spice level or mood', 'Speak in English, Hinglish & regional languages', 'Smart confirmation before every order'],
  },
  {
    id: 2,
    badge: 'Live Tracking · Verified Flow',
    title: 'Order Smarter, Eat Happier',
    description: 'Enjoy seamless ordering and real-time tracking.',
    highlights: ['Live kitchen-to-doorstep status updates', 'One-tap reorder & group order links', 'Connect Claude or Cursor over MCP'],
  },
];

export function OnboardingPage() {
  const [step, setStep] = useState(0);
  const { user } = useAuth();
  const { completeOnboarding } = usePreferences();
  const navigate = useNavigate();

  const finish = () => {
    completeOnboarding();
    navigate(user ? '/home' : '/login', { replace: true });
  };

  const next = () => {
    if (step < SLIDES.length - 1) {
      setStep((s) => s + 1);
    } else {
      finish();
    }
  };

  const slide = SLIDES[step];

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#FFFDFC] px-5 py-6 sm:px-8">
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-4xl items-center justify-between">
        <div className="flex items-center gap-2.5">
          <GenieLogo size={38} className="rounded-xl shadow-xs" />
          <div>
            <div className="text-sm font-extrabold text-[#242424]">Twiggy Genie</div>
            <div className="text-[11px] font-semibold text-[#FF6B2C]">Craving? Just Ask Twiggy!</div>
          </div>
        </div>
        <button
          type="button"
          onClick={finish}
          className="rounded-xl px-3 py-1.5 text-xs font-bold text-[#777777] transition hover:bg-[#FFF1E8] hover:text-[#242424]"
        >
          Skip
        </button>
      </div>

      {/* Main Card */}
      <div className="mx-auto my-8 grid w-full max-w-4xl items-center gap-8 rounded-3xl border border-[#F0E3DA] bg-white p-6 shadow-[0_14px_40px_rgba(36,36,36,0.06)] sm:p-10 md:grid-cols-2">
        {/* Illustration Panel */}
        <div className="relative flex aspect-square max-h-80 w-full flex-col items-center justify-center overflow-hidden rounded-3xl bg-gradient-to-br from-[#FFF1E8] via-[#FFD2B8]/55 to-[#FFFDFC] p-6">
          {step === 0 && (
            <>
              <GenieMascot size={140} mood="waving" />
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#242424] shadow-sm">
                  <Compass className="h-3.5 w-3.5 text-[#FF6B2C]" /> Nearby Gems
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-white px-3 py-1.5 text-xs font-bold text-[#22A06B] shadow-sm">
                  <ShieldCheck className="h-3.5 w-3.5" /> Safe Menus
                </span>
              </div>
            </>
          )}
          {step === 1 && (
            <>
              <GenieMascot size={126} mood="thinking" />
              <div className="mt-4 w-full max-w-xs space-y-2">
                <div className="ml-auto w-fit rounded-2xl rounded-br-xs bg-[#242424] px-3 py-1.5 text-xs font-semibold text-white shadow-sm">
                  “Spicy paneer under ₹300 in 30 mins”
                </div>
                <div className="w-fit rounded-2xl rounded-tl-xs border border-[#FFD2B8] bg-white px-3 py-1.5 text-xs font-semibold text-[#FF6B2C] shadow-sm">
                  <MessageSquareHeart className="mr-1 inline h-3.5 w-3.5" /> Found 4 matches in Delhi!
                </div>
              </div>
            </>
          )}
          {step === 2 && (
            <>
              <GenieMascot size={132} mood="happy" />
              <div className="mt-4 flex items-center gap-2 rounded-2xl border border-[#C5ECD9] bg-white px-4 py-2.5 shadow-sm">
                <Truck className="h-5 w-5 text-[#FF6B2C]" />
                <div className="text-left">
                  <div className="text-xs font-extrabold text-[#242424]">Out for Delivery</div>
                  <div className="text-[11px] font-semibold text-[#22A06B]">Arriving in ~12 mins</div>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Copy & Controls */}
        <div className="flex flex-col justify-between space-y-6">
          <div>
            <span className="inline-flex rounded-full bg-[#FFF1E8] px-3 py-1 text-xs font-extrabold text-[#FF6B2C]">
              {slide.badge}
            </span>
            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#242424] sm:text-3xl">
              {slide.title}
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-[#777777] sm:text-base">
              {slide.description}
            </p>

            <ul className="mt-5 space-y-2.5">
              {slide.highlights.map((item) => (
                <li key={item} className="flex items-center gap-2.5 text-xs font-semibold text-[#242424] sm:text-sm">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-[#22A06B]" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-4 border-t border-[#F3E8E0] pt-5">
            {/* Progress Dots */}
            <div className="flex items-center gap-2" aria-label={`Step ${step + 1} of ${SLIDES.length}`}>
              {SLIDES.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStep(idx)}
                  aria-label={`Go to slide ${idx + 1}`}
                  className={`h-2.5 rounded-full transition-all ${
                    idx === step ? 'w-8 bg-[#FF6B2C]' : 'w-2.5 bg-[#FFD2B8] hover:bg-[#FF6B2C]/60'
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-3">
              {step > 0 ? (
                <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
                  Back
                </Button>
              ) : (
                <Button variant="ghost" onClick={finish}>
                  Skip tour
                </Button>
              )}

              <Button variant="primary" size="lg" onClick={next} rightIcon={<ArrowRight className="h-4 w-4" />}>
                {step === SLIDES.length - 1 ? 'Get Started' : 'Next'}
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center text-xs text-[#777777]">
        Twiggy Genie · Safe AI ordering over Streamable HTTP MCP
      </div>
    </div>
  );
}
