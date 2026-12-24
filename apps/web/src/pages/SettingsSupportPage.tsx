import { useState } from 'react';
import {
  Bell,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  Info,
  Lock,
  MessageSquare,
  RotateCcw,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Badge, Button, Card } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useChat } from '../context/ChatContext';
import { usePreferences } from '../context/PreferencesContext';
import { useToast } from '../context/ToastContext';
import { LANGUAGE_LIST, type AppLanguage } from '../i18n';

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
  const { language, setLanguage, developerView, setDeveloperView } = useChat();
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

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#242424]">Settings &amp; Support</h1>
        <p className="text-xs text-[#777777]">Manage notifications, language, privacy, FAQs, and platform details.</p>
      </div>

      {/* Account Settings */}
      <Card className="space-y-4">
        <div className="flex items-center justify-between border-b border-[#F3E8E0] pb-3">
          <div className="flex items-center gap-2">
            <UserCheck className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">Account Settings</h2>
          </div>
          <Button variant="outline" size="sm" onClick={() => navigate('/profile')}>
            Edit Profile &amp; Diet
          </Button>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-xs">
            <span className="mb-1.5 block font-bold text-[#242424]">Assistant Language (Text &amp; Voice)</span>
            <select
              value={language}
              onChange={(e) => {
                setLanguage(e.target.value as AppLanguage);
                showToast('Assistant language updated', 'success');
              }}
              className="h-10 w-full rounded-xl border border-[#E8D5C7] bg-white px-3 text-sm font-semibold outline-none focus:border-[#FF6B2C]"
            >
              {LANGUAGE_LIST.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label} ({l.cityHint})
                </option>
              ))}
            </select>
          </label>

          <div className="flex items-center justify-between rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] px-4 py-3 text-xs">
            <div>
              <div className="font-extrabold text-[#242424]">Developer View (Raw MCP JSON)</div>
              <div className="text-[11px] text-[#777777]">Show raw tool inputs &amp; outputs in chat traces</div>
            </div>
            <input
              type="checkbox"
              aria-label="Developer view"
              checked={developerView}
              onChange={(e) => setDeveloperView(e.target.checked)}
              className="h-4 w-4 accent-[#FF6B2C]"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#F0E3DA] bg-[#FFFDFC] px-4 py-3 text-xs">
          <div>
            <div className="font-extrabold text-[#242424]">Onboarding Walkthrough</div>
            <div className="text-[11px] text-[#777777]">Revisit the 3-screen Twiggy Genie intro tour</div>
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
            Replay Onboarding
          </Button>
        </div>
      </Card>

      {/* Notification Preferences */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-[#F3E8E0] pb-3">
          <Bell className="h-4 w-4 text-[#FF6B2C]" />
          <h2 className="text-base font-extrabold text-[#242424]">Notification Preferences</h2>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          {(
            [
              {
                key: 'orderUpdates',
                title: 'Live Order Status Alerts',
                desc: 'Kitchen accepted, preparing, and out-for-delivery SSE updates',
              },
              {
                key: 'aiRecommendations',
                title: 'AI Craving Recommendations',
                desc: 'Time-of-day and weather suggestions on Home',
              },
              {
                key: 'offersAndDeals',
                title: 'Offers & Discounts',
                desc: 'Highlight kitchen deals across your city',
              },
              {
                key: 'soundEffects',
                title: 'Assistant Voice & Audio Hints',
                desc: 'Remember audio preference across pages',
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
                  showToast('Notification preference saved', 'success');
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
            <h2 className="text-base font-extrabold text-[#242424]">Privacy &amp; Security</h2>
          </div>
          <p className="text-xs leading-relaxed text-[#777777]">
            Auth bearer tokens are scoped per user, hashed with HMAC-SHA256 on the server, and revocable anytime from{' '}
            <strong>Profile</strong>. All restaurant descriptions pass through prompt-injection sanitization before
            reaching the assistant or UI.
          </p>
        </Card>

        <Card className="space-y-2.5">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">Terms &amp; Conditions</h2>
          </div>
          <p className="text-xs leading-relaxed text-[#777777]">
            Twiggy Genie operates as a commerce + MCP ordering environment backed by simulated order progression and demo
            payments. Dietary and allergen guardrails execute strictly in backend code prior to cart and checkout
            confirmation.
          </p>
        </Card>
      </div>

      {/* FAQ Accordion */}
      <Card className="space-y-3">
        <div className="flex items-center gap-2 border-b border-[#F3E8E0] pb-3">
          <HelpCircle className="h-4 w-4 text-[#FF6B2C]" />
          <h2 className="text-base font-extrabold text-[#242424]">Frequently Asked Questions</h2>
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
                  {open ? <ChevronUp className="h-4 w-4 shrink-0 text-[#FF6B2C]" /> : <ChevronDown className="h-4 w-4 shrink-0 text-[#777777]" />}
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
            <h2 className="text-base font-extrabold text-[#242424]">Contact Support</h2>
          </div>
          <form onSubmit={handleSupportSubmit} className="space-y-3 text-xs">
            <input
              required
              value={supportSubject}
              onChange={(e) => setSupportSubject(e.target.value)}
              placeholder="Subject (e.g. Order issue or MCP token question)"
              className="h-10 w-full rounded-xl border border-[#E8D5C7] px-3 text-sm outline-none focus:border-[#FF6B2C]"
            />
            <textarea
              required
              rows={3}
              value={supportBody}
              onChange={(e) => setSupportBody(e.target.value)}
              placeholder="Describe how we can help..."
              className="w-full rounded-xl border border-[#E8D5C7] p-3 text-sm outline-none focus:border-[#FF6B2C]"
            />
            {supportBoundaryNote && (
              <div className="rounded-xl border border-[#FDE2AD] bg-[#FFF7E6] p-3 text-xs text-[#B45309]">
                {supportBoundaryNote}
              </div>
            )}
            <Button type="submit" variant="primary" size="sm">
              Check Support Submission
            </Button>
          </form>
        </Card>

        <Card className="space-y-3 md:col-span-5">
          <div className="flex items-center gap-2">
            <Info className="h-4 w-4 text-[#FF6B2C]" />
            <h2 className="text-base font-extrabold text-[#242424]">About Twiggy Genie</h2>
          </div>
          <div className="space-y-2 text-xs text-[#777777]">
            <p className="font-bold text-[#242424]">Twiggy Genie — &ldquo;Craving? Just Ask Twiggy!&rdquo;</p>
            <p>AI-powered food ordering platform over Streamable HTTP MCP (`/mcp`).</p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Badge tone="accent">6 Cities</Badge>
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
