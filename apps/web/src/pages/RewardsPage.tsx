import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Gift,
  Link2,
  Share2,
  ShoppingCart,
  Sparkles,
  Tag,
  TicketPercent,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api';
import { GroupOrderModal } from '../components/GroupOrderModal';
import { Badge, Button, Card, Skeleton } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import type { RewardsSummaryView } from '../types';
import { formatInr } from '../utils/format';

export function RewardsPage() {
  const { user } = useAuth();
  const { refreshCart } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [rewards, setRewards] = useState<RewardsSummaryView | null>(null);
  const [loading, setLoading] = useState(true);
  const [groupModalOpen, setGroupModalOpen] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [initialGroupCode, setInitialGroupCode] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    api
      .rewards()
      .then(setRewards)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const copyText = (key: string, text: string, label: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(key);
    showToast(`${label} copied!`, 'success');
    setTimeout(() => setCopiedId((prev) => (prev === key ? null : prev)), 2000);
  };

  const referralShareUrl =
    rewards && typeof window !== 'undefined'
      ? `${window.location.origin}/signup?ref=${encodeURIComponent(rewards.referralCode)}`
      : rewards?.referralUrl ?? '';

  const whatsappReferralUrl = referralShareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Order food with Twiggy Genie AI! Sign up using my invite link and BOTH of us unlock a flat ₹100 OFF coupon (${rewards?.referralCode}): ${referralShareUrl}`,
      )}`
    : '';

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C298] bg-[#FCE7CF] px-3 py-1 text-[11px] font-extrabold text-[#9A420A]">
            <Sparkles className="h-3.5 w-3.5 text-[#D96B1B]" />
            Twiggy Genie Bonus Hub
          </span>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-[#2C1A10]">
            Group Orders, Refer &amp; Earn &amp; Exciting Offers
          </h1>
          <p className="mt-1 text-xs text-[#6F5442]">
            Order together with a live friend invite link, earn ₹100 for every friend who signs up, and unlock fresh discount coupons after every order.
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          leftIcon={<Users className="h-4 w-4" />}
          onClick={() => {
            setInitialGroupCode(null);
            setGroupModalOpen(true);
          }}
        >
          Start Group Order Link
        </Button>
      </div>

      {/* Top 2 Hero Cards: Group Orders + Refer & Earn */}
      <div className="grid gap-5 lg:grid-cols-2">
        {/* Card 1: Group Orders & Friend Invite Link */}
        <Card className="flex flex-col justify-between space-y-4 border-[#E8C298] bg-gradient-to-br from-[#FFFBF5] via-[#FFFBF5] to-[#FCE7CF]/55">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#D96B1B] text-white shadow-sm">
                  <Users className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#2C1A10]">Group Orders &amp; Invite Link</h2>
                  <p className="text-xs text-[#6F5442]">Friends add dishes live without logging in</p>
                </div>
              </div>
              <Badge tone="success">Live SSE</Badge>
            </div>

            <p className="text-xs leading-relaxed text-[#5A3F2E]">
              Start a shared feast room for your office, hostel, or family. Share the link on WhatsApp — everyone picks their own dishes, sees per-person totals live, and the host loads everything into one cart for MCP checkout.
            </p>
          </div>

          <div className="space-y-2.5 pt-1">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              leftIcon={<Link2 className="h-4 w-4" />}
              onClick={() => {
                setInitialGroupCode(null);
                setGroupModalOpen(true);
              }}
            >
              Create New Group Order &amp; Copy Invite Link
            </Button>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const code = joinCodeInput.trim().toUpperCase();
                if (!code) return;
                setInitialGroupCode(code);
                setGroupModalOpen(true);
              }}
              className="flex gap-2"
            >
              <input
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                placeholder="Have a friend's group code? (e.g. GRP9A2F1C)"
                className="h-10 flex-1 rounded-xl border border-[#DFC4A6] bg-[#FFFBF5] px-3 font-mono text-xs font-bold uppercase text-[#2C1A10] outline-none focus:border-[#D96B1B]"
              />
              <Button type="submit" variant="outline" size="sm" className="h-10 px-4">
                Join
              </Button>
            </form>
          </div>
        </Card>

        {/* Card 2: Refer & Earn ₹100 */}
        <Card className="flex flex-col justify-between space-y-4 border-[#E8C298] bg-gradient-to-br from-[#FFFBF5] via-[#FFFBF5] to-[#FEF0D6]/70">
          {loading ? (
            <Skeleton className="h-44 rounded-2xl" />
          ) : rewards ? (
            <>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#2C1A10] text-[#FCE7CF] shadow-sm">
                      <Gift className="h-5 w-5" />
                    </div>
                    <div>
                      <h2 className="text-base font-extrabold text-[#2C1A10]">
                        Refer &amp; Earn {formatInr(rewards.rewardPerReferralInr)}
                      </h2>
                      <p className="text-xs text-[#6F5442]">
                        You get ₹100 OFF &amp; your friend gets ₹100 OFF on signup!
                      </p>
                    </div>
                  </div>
                  <Badge tone="accent">
                    {rewards.totalReferrals} Invited · {formatInr(rewards.totalEarnedInr)} Earned
                  </Badge>
                </div>

                {/* Referral Code Box */}
                <div className="rounded-xl border border-[#DFC4A6] bg-[#FBF3E8] p-3">
                  <div className="mb-1 text-[10.5px] font-bold uppercase tracking-wider text-[#6F5442]">
                    Your Personal Referral Code
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-lg font-extrabold tracking-wide text-[#D96B1B]">
                      {rewards.referralCode}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => copyText('ref-code', rewards.referralCode, 'Referral code')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#DFC4A6] bg-[#FFFBF5] px-2.5 text-[11px] font-bold text-[#2C1A10] transition hover:border-[#D96B1B]"
                      >
                        {copiedId === 'ref-code' ? <Check className="h-3.5 w-3.5 text-[#1E7E4E]" /> : <Copy className="h-3.5 w-3.5" />}
                        Copy Code
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText('ref-link', referralShareUrl, 'Referral invite link')}
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg bg-[#D96B1B] px-2.5 text-[11px] font-extrabold text-white transition hover:bg-[#B85612]"
                      >
                        {copiedId === 'ref-link' ? <Check className="h-3.5 w-3.5" /> : <Link2 className="h-3.5 w-3.5" />}
                        Copy Invite Link
                      </button>
                      <a
                        href={whatsappReferralUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#B6E2CA] bg-[#E4F5EC] px-2.5 text-[11px] font-extrabold text-[#17663E] transition hover:bg-[#D2EEDF]"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {rewards.recentReferrals.length > 0 ? (
                <div className="space-y-1.5">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-[#6F5442]">
                    Friends You Invited
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {rewards.recentReferrals.map((r, i) => (
                      <span
                        key={`${r.referredName}-${i}`}
                        className="rounded-full border border-[#B6E2CA] bg-[#E4F5EC] px-2.5 py-0.5 text-[11px] font-bold text-[#17663E]"
                      >
                        {r.referredName} (+{formatInr(r.rewardAmount)})
                      </span>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-[11px] text-[#6F5442]">
                  Share your link with a friend — as soon as they create their account with <span className="font-mono font-bold text-[#2C1A10]">{rewards.referralCode}</span>, a ₹100 coupon unlocks automatically in both accounts!
                </p>
              )}
            </>
          ) : null}
        </Card>
      </div>

      {/* Section 3: Unlocked Post-Order & Referral Coupons */}
      <Card className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <TicketPercent className="h-5 w-5 text-[#D96B1B]" />
            <div>
              <h2 className="text-base font-extrabold text-[#2C1A10]">
                Your Unlocked Coupons &amp; Post-Order Exciting Offers
              </h2>
              <p className="text-xs text-[#6F5442]">
                Every order you place automatically unlocks a fresh reward coupon in PostgreSQL!
              </p>
            </div>
          </div>
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<ShoppingCart className="h-3.5 w-3.5" />}
            onClick={() => navigate('/cart')}
          >
            Apply in Cart
          </Button>
        </div>

        {loading ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
            <Skeleton className="h-32 rounded-2xl" />
          </div>
        ) : rewards && rewards.coupons.length > 0 ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {rewards.coupons.map((cpn) => {
              const disabled = cpn.isUsed || cpn.isExpired;
              return (
                <div
                  key={cpn.id}
                  className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                    disabled
                      ? 'border-[#E7D2B9] bg-[#F5E8D6]/60 opacity-65'
                      : 'border-[#E8C298] bg-[#FBF3E8] hover:border-[#D96B1B]'
                  }`}
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        tone={
                          cpn.source === 'REFERRAL_BONUS'
                            ? 'success'
                            : cpn.source === 'POST_ORDER'
                              ? 'primary'
                              : 'accent'
                        }
                      >
                        {cpn.source === 'REFERRAL_BONUS'
                          ? 'Refer & Earn'
                          : cpn.source === 'POST_ORDER'
                            ? 'Post-Order Reward'
                            : 'Welcome Offer'}
                      </Badge>
                      <span className="text-[10px] font-semibold text-[#6F5442]">
                        Min {formatInr(cpn.minOrder)}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold text-[#2C1A10]">{cpn.title}</h3>
                    <p className="text-[11px] leading-relaxed text-[#6F5442]">{cpn.description}</p>
                  </div>

                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-dashed border-[#DFC4A6] pt-2.5">
                    <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-[#D96B1B]">
                      <Tag className="h-3 w-3" />
                      {cpn.code}
                    </span>
                    <button
                      type="button"
                      disabled={disabled}
                      onClick={() => copyText(cpn.id, cpn.code, `Coupon ${cpn.code}`)}
                      className="inline-flex min-h-[30px] items-center gap-1 rounded-lg bg-[#FFFBF5] px-2.5 text-[11px] font-extrabold text-[#2C1A10] ring-1 ring-[#DFC4A6] transition hover:bg-[#D96B1B] hover:text-white disabled:cursor-not-allowed"
                    >
                      {copiedId === cpn.id ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                      {cpn.isUsed ? 'Used' : cpn.isExpired ? 'Expired' : copiedId === cpn.id ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <p className="py-6 text-center text-xs text-[#6F5442]">
            Place an order or invite a friend to unlock your first reward coupon!
          </p>
        )}
      </Card>

      {groupModalOpen && (
        <GroupOrderModal
          user={user}
          initialCode={initialGroupCode}
          onLoadedToCart={() => {
            void refreshCart();
            showToast('Group order loaded into your cart!', 'success');
            navigate('/cart');
          }}
          onClose={() => setGroupModalOpen(false)}
        />
      )}
    </div>
  );
}
