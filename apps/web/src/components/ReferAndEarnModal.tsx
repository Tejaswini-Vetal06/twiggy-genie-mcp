import { useEffect, useState } from 'react';
import { Check, Copy, Gift, Share2, Sparkles, Tag, Users } from 'lucide-react';
import { api } from '../api';
import { useToast } from '../context/ToastContext';
import type { RewardsSummaryView } from '../types';
import { formatInr } from '../utils/format';
import { Badge, Button, Modal, Skeleton } from './ui';

export function ReferAndEarnModal({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const { showToast } = useToast();
  const [summary, setSummary] = useState<RewardsSummaryView | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .rewards()
      .then((data) => {
        if (active) setSummary(data);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Could not load referral details');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const inviteUrl =
    summary && typeof window !== 'undefined'
      ? `${window.location.origin}/signup?ref=${encodeURIComponent(summary.referralCode)}`
      : summary?.referralUrl ?? '';

  const copyValue = (key: string, value: string, message: string) => {
    void navigator.clipboard.writeText(value);
    setCopiedKey(key);
    showToast(message, 'success');
    setTimeout(() => setCopiedKey(null), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Refer & Earn"
      subtitle="Invite friends to Twiggy Genie — both of you unlock ₹100 OFF coupons automatically!"
    >
      {loading && !summary ? (
        <div className="space-y-3">
          <Skeleton className="h-24 w-full rounded-2xl" />
          <Skeleton className="h-20 w-full rounded-2xl" />
        </div>
      ) : error ? (
        <div className="rounded-2xl border border-[#FECACA] bg-[#FEF2F2] p-4 text-xs font-semibold text-[#991B1B]">
          {error}
        </div>
      ) : summary ? (
        <div className="space-y-4 text-xs">
          {/* Hero Mango-Gold & Lime Banner */}
          <div className="rounded-2xl border border-[#F5CD7D] bg-gradient-to-br from-[#FFF4DF] via-white to-[#F1F9E4] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#161616] px-2.5 py-1 text-[10.5px] font-extrabold text-white">
                <Gift className="h-3.5 w-3.5 text-[#F7A623]" />
                Give {formatInr(summary.rewardPerReferralInr)} · Get {formatInr(summary.rewardPerReferralInr)}
              </span>
              <span className="text-[11px] font-bold text-[#3E6816]">
                Auto-applied on signup
              </span>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-[#E6E8EC] bg-white px-2 py-2.5">
                <div className="text-[10px] font-bold uppercase text-[#848C94]">Per Referral</div>
                <div className="mt-0.5 text-sm font-black text-[#161616]">
                  {formatInr(summary.rewardPerReferralInr)}
                </div>
              </div>
              <div className="rounded-xl border border-[#E6E8EC] bg-white px-2 py-2.5">
                <div className="text-[10px] font-bold uppercase text-[#848C94]">Friends Joined</div>
                <div className="mt-0.5 text-sm font-black text-[#5F9920]">{summary.totalReferrals}</div>
              </div>
              <div className="rounded-xl border border-[#E6E8EC] bg-white px-2 py-2.5">
                <div className="text-[10px] font-bold uppercase text-[#848C94]">Total Earned</div>
                <div className="mt-0.5 text-sm font-black text-[#D9820B]">
                  {formatInr(summary.totalEarnedInr)}
                </div>
              </div>
            </div>
          </div>

          {/* Personal Referral Code + Share Actions */}
          <div className="space-y-2 rounded-2xl border border-[#E6E8EC] bg-[#F8F9FB] p-3.5">
            <div className="text-[10.5px] font-extrabold uppercase tracking-wide text-[#5C636A]">
              Your Referral Code &amp; Invite Link
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-[#F7A623] bg-white px-3 py-2">
              <span className="font-mono text-sm font-black tracking-wider text-[#161616]">
                {summary.referralCode}
              </span>
              <button
                type="button"
                onClick={() =>
                  copyValue('code', summary.referralCode, `Referral code ${summary.referralCode} copied!`)
                }
                className="inline-flex min-h-[32px] items-center gap-1 rounded-lg bg-[#FFF4DF] px-2.5 text-[11px] font-extrabold text-[#925206] transition hover:bg-[#FDE1A9]"
              >
                {copiedKey === 'code' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedKey === 'code' ? 'Copied' : 'Copy Code'}
              </button>
            </div>

            <div className="truncate rounded-xl border border-[#E6E8EC] bg-white px-3 py-2 font-mono text-[11px] text-[#5C636A]">
              {inviteUrl}
            </div>

            <div className="flex flex-wrap gap-2 pt-0.5">
              <Button
                variant="primary"
                size="sm"
                className="flex-1"
                leftIcon={copiedKey === 'link' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                onClick={() => copyValue('link', inviteUrl, 'Referral invite link copied!')}
              >
                {copiedKey === 'link' ? 'Invite Link Copied!' : 'Copy Invite Link'}
              </Button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(
                  `Order food with AI on Twiggy Genie! Sign up with my referral code ${summary.referralCode} so we BOTH get ₹${summary.rewardPerReferralInr} OFF: ${inviteUrl}`,
                )}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-full border border-[#C6E49A] bg-[#F1F9E4] px-4 text-xs font-extrabold text-[#3E6816] transition hover:bg-[#E1F3C6]"
              >
                <Share2 className="h-3.5 w-3.5" />
                WhatsApp
              </a>
            </div>
          </div>

          {/* Unlocked Coupons */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <h4 className="inline-flex items-center gap-1.5 font-extrabold text-[#161616]">
                <Sparkles className="h-3.5 w-3.5 text-[#F7A623]" />
                Your Rewards &amp; Coupons ({summary.coupons.length})
              </h4>
            </div>

            {summary.coupons.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#DDE2E8] bg-[#F8F9FB] px-3 py-4 text-center text-[11.5px] text-[#5C636A]">
                Place an order or invite a friend to unlock flat ₹100 OFF &amp; free-delivery coupons!
              </div>
            ) : (
              <div className="max-h-48 space-y-2 overflow-y-auto pr-1">
                {summary.coupons.map((c) => {
                  const inactive = c.isUsed || c.isExpired;
                  return (
                    <div
                      key={c.id}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2.5 ${
                        inactive
                          ? 'border-[#E6E8EC] bg-[#F8F9FB] opacity-65'
                          : 'border-[#C6E49A] bg-[#F1F9E4]/55'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 font-mono text-xs font-extrabold text-[#161616]">
                            <Tag className="h-3 w-3 text-[#5F9920]" />
                            {c.code}
                          </span>
                          <Badge tone={c.isUsed ? 'neutral' : c.isExpired ? 'error' : 'success'}>
                            {c.isUsed ? 'Used' : c.isExpired ? 'Expired' : 'Active'}
                          </Badge>
                        </div>
                        <div className="mt-0.5 font-bold text-[#161616]">{c.title}</div>
                        <div className="text-[10.5px] text-[#5C636A]">{c.description}</div>
                      </div>
                      {!inactive && (
                        <button
                          type="button"
                          onClick={() => copyValue(c.id, c.code, `Coupon ${c.code} copied!`)}
                          className="shrink-0 rounded-lg border border-[#C6E49A] bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-[#3E6816] transition hover:bg-[#8CC63F] hover:text-[#161616]"
                        >
                          {copiedKey === c.id ? 'Copied!' : 'Copy'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Recent Referrals */}
          {summary.recentReferrals.length > 0 && (
            <div className="space-y-1.5 border-t border-[#E6E8EC] pt-3">
              <div className="inline-flex items-center gap-1.5 font-extrabold text-[#161616]">
                <Users className="h-3.5 w-3.5 text-[#5F9920]" />
                Recent Referrals
              </div>
              <div className="space-y-1">
                {summary.recentReferrals.map((r, i) => (
                  <div
                    key={`${r.referredName}-${i}`}
                    className="flex items-center justify-between rounded-lg bg-[#F8F9FB] px-2.5 py-1.5 text-[11px]"
                  >
                    <span className="font-bold text-[#161616]">{r.referredName}</span>
                    <span className="font-mono font-extrabold text-[#5F9920]">
                      +{formatInr(r.rewardAmount)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : null}
    </Modal>
  );
}
