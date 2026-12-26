import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Plus, Share2, ShoppingCart, Trash2, Users, X } from 'lucide-react';
import { api } from '../api';
import type { GroupOrderView, UserProfile } from '../types';

interface DishOption {
  id: string;
  label: string;
}

export function GroupOrderModal({
  user,
  initialCode,
  onLoadedToCart,
  onClose,
}: {
  user: UserProfile | null;
  initialCode?: string | null;
  onLoadedToCart?: () => void;
  onClose: () => void;
}) {
  const [group, setGroup] = useState<GroupOrderView | null>(null);
  const [mode, setMode] = useState<'create' | 'join'>(initialCode ? 'join' : 'create');
  const [title, setTitle] = useState(`${user?.name?.split(' ')[0] ?? 'Team'}'s Group Feast`);
  const [joinCode, setJoinCode] = useState(initialCode ?? '');
  const [participantName, setParticipantName] = useState(user?.name ?? '');
  const [dishId, setDishId] = useState('D0001');
  const [dishOptions, setDishOptions] = useState<DishOption[]>([]);
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Load safe dishes in the user's city so friends can pick dishes by name instead of memorizing IDs
  useEffect(() => {
    if (!user) return;
    api
      .restaurants({ city: user.city, limit: 8 })
      .then((res) => {
        const opts: DishOption[] = [];
        for (const r of res.restaurants) {
          for (const d of (r.sampleSafeDishes ?? []).slice(0, 2)) {
            opts.push({
              id: d.id,
              label: `${d.name} · ${r.name} (₹${d.price})`,
            });
          }
        }
        if (opts.length > 0) {
          setDishOptions(opts);
          setDishId(opts[0].id);
        }
      })
      .catch(() => {});
  }, [user]);

  useEffect(() => {
    if (!initialCode) return;
    api
      .getGroup(initialCode)
      .then((res) => setGroup(res.group))
      .catch((err) => setError(err instanceof Error ? err.message : 'Group not found'));
  }, [initialCode]);

  useEffect(() => {
    if (!group?.code) return;
    const es = new EventSource(`/api/group-orders/${encodeURIComponent(group.code)}/events`);
    es.onmessage = (ev) => {
      try {
        setGroup(JSON.parse(ev.data) as GroupOrderView);
      } catch {
        // Ignore malformed
      }
    };
    return () => es.close();
  }, [group?.code]);

  const shareUrl =
    group && typeof window !== 'undefined' ? `${window.location.origin}/?group=${group.code}` : '';

  const createGroup = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.createGroup(title);
      setGroup(res.group);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not create group');
    } finally {
      setBusy(false);
    }
  };

  const joinExistingGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = joinCode.trim().toUpperCase();
    if (!cleaned) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.getGroup(cleaned);
      setGroup(res.group);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Group code not found');
    } finally {
      setBusy(false);
    }
  };

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!group) return;
    setBusy(true);
    setError('');
    try {
      const res = await api.addGroupItem(group.code, participantName || 'Guest', dishId.trim().toUpperCase(), qty);
      setGroup(res.group);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to add dish');
    } finally {
      setBusy(false);
    }
  };

  const loadToCart = async () => {
    if (!group) return;
    setBusy(true);
    setError('');
    try {
      await api.loadGroupToCart(group.code);
      onLoadedToCart?.();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load cart');
    } finally {
      setBusy(false);
    }
  };

  const whatsappShareHref = shareUrl
    ? `https://wa.me/?text=${encodeURIComponent(
        `Join my Twiggy Genie Group Order "${group?.title}" and add your favourite dishes live! ${shareUrl}`,
      )}`
    : '';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#161616]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E6E8EC] bg-[#FFFFFF] shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E6E8EC] bg-[#FFF4DF] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#6FA42A]" />
            <div>
              <h2 className="text-sm font-extrabold text-[#161616]">
                {group ? `${group.title} (${group.code})` : 'Group Order & Invite Friends'}
              </h2>
              <p className="text-[11px] font-medium text-[#5C636A]">
                Real-time shared cart synced over SSE + PostgreSQL
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#5C636A] transition hover:bg-[#EFE0CB] hover:text-[#161616]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {!group ? (
            <div className="space-y-3.5">
              <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#E6E8EC] bg-[#F8F9FB] p-1">
                <button
                  type="button"
                  onClick={() => setMode('create')}
                  className={`rounded-lg py-2 text-xs font-extrabold transition ${
                    mode === 'create'
                      ? 'bg-[#6FA42A] text-white shadow-xs'
                      : 'text-[#5C636A] hover:text-[#161616]'
                  }`}
                >
                  Create New Group
                </button>
                <button
                  type="button"
                  onClick={() => setMode('join')}
                  className={`rounded-lg py-2 text-xs font-extrabold transition ${
                    mode === 'join'
                      ? 'bg-[#6FA42A] text-white shadow-xs'
                      : 'text-[#5C636A] hover:text-[#161616]'
                  }`}
                >
                  Join Friend's Code
                </button>
              </div>

              {mode === 'create' ? (
                <div className="space-y-3">
                  <p className="text-[#5C636A]">
                    Create a shareable invite link so friends can add their dishes live — every item syncs in real time and loads straight into your cart for MCP checkout.
                  </p>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Group order title (e.g. Friday Office Biryani)"
                    className="h-11 w-full rounded-xl border border-[#DDE2E8] bg-white px-3.5 text-sm font-medium text-[#161616] outline-none focus:border-[#6FA42A]"
                  />
                  <button
                    type="button"
                    onClick={createGroup}
                    disabled={busy}
                    className="min-h-[44px] w-full rounded-xl bg-[#6FA42A] py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#5A891E] disabled:opacity-50"
                  >
                    {busy ? 'Creating Group Room...' : 'Create Shareable Group Invite Link'}
                  </button>
                </div>
              ) : (
                <form onSubmit={joinExistingGroup} className="space-y-3">
                  <p className="text-[#5C636A]">
                    Enter a friend's group code (like <code className="font-mono font-bold">GRP1A2B3C</code>) to add your dishes to their shared feast.
                  </p>
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                    placeholder="Enter group code (e.g. GRP9A2F1C)"
                    required
                    className="h-11 w-full rounded-xl border border-[#DDE2E8] bg-white px-3.5 font-mono text-sm font-bold uppercase text-[#161616] outline-none focus:border-[#6FA42A]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="min-h-[44px] w-full rounded-xl bg-[#6FA42A] py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#5A891E] disabled:opacity-50"
                  >
                    {busy ? 'Joining...' : 'Join Group Order'}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <>
              {/* Shareable Invite Link Bar */}
              <div className="space-y-2 rounded-2xl border border-[#F5CD7D] bg-[#FFF4DF]/55 p-3">
                <div className="flex items-center justify-between text-[11px] font-extrabold text-[#3E6816]">
                  <span className="inline-flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5" />
                    Friend Invite Link · Code: <span className="font-mono">{group.code}</span>
                  </span>
                  <span className="rounded-full bg-[#E4F5EC] px-2 py-0.5 text-[10px] text-[#17663E]">
                    Live SSE Sync
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="min-w-0 flex-1 truncate rounded-lg border border-[#E6E8EC] bg-[#FFFFFF] px-2.5 py-1.5 font-mono text-[11px] text-[#161616]">
                    {shareUrl}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(shareUrl);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1800);
                    }}
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg bg-[#6FA42A] px-3 py-1.5 text-[11px] font-extrabold text-white transition hover:bg-[#5A891E]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? 'Copied!' : 'Copy Link'}
                  </button>
                  <a
                    href={whatsappShareHref}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[34px] shrink-0 items-center gap-1 rounded-lg border border-[#B6E2CA] bg-[#E4F5EC] px-3 py-1.5 text-[11px] font-extrabold text-[#17663E] transition hover:bg-[#D2EEDF]"
                  >
                    <Share2 className="h-3.5 w-3.5" />
                    WhatsApp
                  </a>
                </div>
              </div>

              {/* Add Dish to Group Form */}
              <form onSubmit={addItem} className="space-y-2">
                {dishOptions.length > 0 && (
                  <select
                    aria-label="Choose a dish"
                    value={dishOptions.some((o) => o.id === dishId) ? dishId : ''}
                    onChange={(e) => {
                      if (e.target.value) setDishId(e.target.value);
                    }}
                    className="h-10 w-full rounded-xl border border-[#DDE2E8] bg-white px-3 text-xs font-semibold text-[#161616] outline-none focus:border-[#6FA42A]"
                  >
                    {dishOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
                <div className="grid grid-cols-12 gap-2">
                  <input
                    value={participantName}
                    onChange={(e) => setParticipantName(e.target.value)}
                    placeholder="Friend / Your name"
                    required
                    className="col-span-5 rounded-xl border border-[#DDE2E8] bg-white px-3 py-2 text-xs font-medium text-[#161616] outline-none focus:border-[#6FA42A]"
                  />
                  <input
                    value={dishId}
                    onChange={(e) => setDishId(e.target.value)}
                    placeholder="Dish ID (D0001)"
                    required
                    className="col-span-3 rounded-xl border border-[#DDE2E8] bg-white px-2.5 py-2 font-mono text-xs font-bold text-[#161616] outline-none focus:border-[#6FA42A]"
                  />
                  <input
                    type="number"
                    min={1}
                    max={20}
                    value={qty}
                    onChange={(e) => setQty(Number(e.target.value))}
                    className="col-span-2 rounded-xl border border-[#DDE2E8] bg-white px-2 py-2 text-center text-xs font-bold text-[#161616] outline-none focus:border-[#6FA42A]"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    title="Add dish to group"
                    className="col-span-2 inline-flex items-center justify-center rounded-xl bg-[#161616] font-bold text-white transition hover:bg-[#4A3222]"
                  >
                    <Plus className="h-4 w-4" />
                  </button>
                </div>
              </form>

              {/* Participant Split Pills */}
              {Object.keys(group.participantTotals).length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {Object.entries(group.participantTotals).map(([name, amt]) => (
                    <span
                      key={name}
                      className="rounded-full border border-[#E6E8EC] bg-[#F8F9FB] px-2.5 py-1 text-[10.5px] font-bold text-[#161616]"
                    >
                      {name}: <span className="font-mono text-[#6FA42A]">₹{amt}</span>
                    </span>
                  ))}
                </div>
              )}

              {/* Live Items List */}
              <div className="max-h-48 space-y-1.5 overflow-y-auto">
                {group.items.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-[#DDE2E8] bg-[#F8F9FB]/60 py-6 text-center text-[#5C636A]">
                    No dishes added yet. Share the link above or pick a dish to kick off the feast!
                  </div>
                ) : (
                  group.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-xl border border-[#E6E8EC] bg-white px-3 py-2"
                    >
                      <div>
                        <div className="font-bold text-[#161616]">
                          {item.quantity}× {item.dishName}
                        </div>
                        <div className="text-[10.5px] text-[#5C636A]">
                          Added by <span className="font-bold text-[#6FA42A]">{item.participantName}</span> ·{' '}
                          {item.restaurantName}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-extrabold text-[#161616]">₹{item.lineTotal}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.removeGroupItem(group.code, item.id);
                            setGroup(res.group);
                          }}
                          className="text-[#848C94] hover:text-[#C0362C]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {group.items.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E8EC] pt-3">
                  <div>
                    <div className="text-[10.5px] font-semibold text-[#5C636A]">
                      Group Total (incl. delivery & GST)
                    </div>
                    <div className="font-mono text-base font-extrabold text-[#161616]">₹{group.total}</div>
                  </div>
                  {user && user.id === group.hostUserId && (
                    <button
                      type="button"
                      onClick={loadToCart}
                      disabled={busy}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#6FA42A] px-4 py-2 text-xs font-extrabold text-white shadow-sm transition hover:bg-[#5A891E]"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      Load Group Feast into My Cart
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {error && (
            <div className="rounded-xl border border-[#F5B7B1] bg-[#FDE8E6] px-3 py-2 font-semibold text-[#9C2921]">
              {error}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
