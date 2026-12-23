import { useEffect, useState } from 'react';
import { Check, Copy, Link2, Plus, ShoppingCart, Trash2, Users, X } from 'lucide-react';
import { api } from '../api';
import type { GroupOrderView, UserProfile } from '../types';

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
  const [title, setTitle] = useState(`${user?.name ?? 'Team'}'s Group Lunch`);
  const [participantName, setParticipantName] = useState(user?.name ?? '');
  const [dishId, setDishId] = useState('D0001');
  const [qty, setQty] = useState(1);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F0E9DE] bg-[#FCF9F4] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-[#E0531F]" />
            <h2 className="text-sm font-extrabold text-[#1F1915]">
              {group ? group.title : 'Start a Group Order'}
            </h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#8C7F73] hover:bg-[#EFE8DD]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
          {!group ? (
            <div className="space-y-3">
              <p className="text-[#6B5E53]">
                Create a shareable link where friends add dishes live—updates sync straight into your Twiggy cart.
              </p>
              <input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Group order title"
                className="w-full rounded-lg border border-[#DED5C8] px-3 py-2 text-sm outline-none focus:border-[#E0531F]"
              />
              <button
                type="button"
                onClick={createGroup}
                disabled={busy}
                className="w-full rounded-xl bg-[#E0531F] py-2.5 text-xs font-bold text-white hover:bg-[#C64516]"
              >
                {busy ? 'Creating...' : 'Create Shared Group Link'}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-[#E5DACE] bg-[#FAF6F0] p-2.5">
                <Link2 className="h-4 w-4 shrink-0 text-[#E0531F]" />
                <span className="min-w-0 flex-1 truncate font-mono text-[11px]">{shareUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(shareUrl);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-[#C2410C] shadow-sm"
                >
                  {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied ? 'Copied' : 'Copy Link'}
                </button>
              </div>

              <form onSubmit={addItem} className="grid grid-cols-12 gap-2">
                <input
                  value={participantName}
                  onChange={(e) => setParticipantName(e.target.value)}
                  placeholder="Your name"
                  required
                  className="col-span-5 rounded-lg border border-[#DED5C8] px-2.5 py-2 text-xs outline-none focus:border-[#E0531F]"
                />
                <input
                  value={dishId}
                  onChange={(e) => setDishId(e.target.value)}
                  placeholder="Dish ID (D0001)"
                  required
                  className="col-span-3 rounded-lg border border-[#DED5C8] px-2.5 py-2 font-mono text-xs outline-none focus:border-[#E0531F]"
                />
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={qty}
                  onChange={(e) => setQty(Number(e.target.value))}
                  className="col-span-2 rounded-lg border border-[#DED5C8] px-2 py-2 text-center text-xs outline-none focus:border-[#E0531F]"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="col-span-2 inline-flex items-center justify-center rounded-lg bg-[#1F1915] font-bold text-white hover:bg-[#3A302A]"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </form>

              <div className="max-h-52 space-y-1.5 overflow-y-auto">
                {group.items.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-[#DDD3C5] py-6 text-center text-[#8C7F73]">
                    No items yet. Share the link or add a dish ID like <code className="font-mono">D0001</code>.
                  </div>
                ) : (
                  group.items.map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between rounded-lg border border-[#EAE1D5] bg-white px-3 py-2"
                    >
                      <div>
                        <div className="font-bold text-[#1F1915]">
                          {item.quantity}× {item.dishName}
                        </div>
                        <div className="text-[10.5px] text-[#7A6E63]">
                          Added by <span className="font-semibold text-[#C2410C]">{item.participantName}</span> ·{' '}
                          {item.restaurantName}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold">₹{item.lineTotal}</span>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await api.removeGroupItem(group.code, item.id);
                            setGroup(res.group);
                          }}
                          className="text-[#A79B8F] hover:text-red-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {group.items.length > 0 && (
                <div className="flex items-center justify-between border-t border-[#F0E9DE] pt-3">
                  <div>
                    <div className="text-[10.5px] text-[#7A6E63]">Group Total (incl. delivery & GST)</div>
                    <div className="font-mono text-base font-extrabold text-[#1F1915]">₹{group.total}</div>
                  </div>
                  {user && user.id === group.hostUserId && (
                    <button
                      type="button"
                      onClick={loadToCart}
                      disabled={busy}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#E0531F] px-4 py-2 text-xs font-bold text-white hover:bg-[#C64516]"
                    >
                      <ShoppingCart className="h-3.5 w-3.5" />
                      Load into My Cart
                    </button>
                  )}
                </div>
              )}
            </>
          )}
          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{error}</div>}
        </div>
      </div>
    </div>
  );
}
