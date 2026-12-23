import { AlertTriangle, Clock, Minus, Plus, ShieldCheck, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartSummary } from '../types';

export function CartPanel({
  cart,
  onUpdateQty,
  onRemove,
  onClear,
  onPreview,
}: {
  cart: CartSummary | null;
  onUpdateQty: (dishId: string, qty: number) => void;
  onRemove: (dishId: string) => void;
  onClear: () => void;
  onPreview: () => void;
}) {
  if (!cart || cart.items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#F4EFE7] text-[#B5A89A]">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h3 className="text-sm font-bold text-[#3B312B]">Your cart is empty</h3>
        <p className="mt-1 text-xs leading-relaxed text-[#7A6E63]">
          Ask Genie for a craving or tap <span className="font-semibold text-[#C2410C]">+ Add</span> in Explore Menu.
        </p>
      </div>
    );
  }

  const budgetPct = Math.min(100, Math.round((cart.total / Math.max(1, cart.userBudget)) * 100));

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 space-y-2.5 overflow-y-auto p-3.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#5E5247]">
            {cart.itemCount} item{cart.itemCount > 1 ? 's' : ''}
          </span>
          <button
            type="button"
            onClick={onClear}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#8C7F73] hover:text-red-600"
          >
            <Trash2 className="h-3 w-3" />
            Clear
          </button>
        </div>

        {cart.items.map((item) => (
          <div key={item.dishId} className="rounded-xl border border-[#EAE1D5] bg-white p-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      item.vegType === 'veg'
                        ? 'bg-emerald-600'
                        : item.vegType === 'egg'
                          ? 'bg-amber-500'
                          : 'bg-red-600'
                    }`}
                  />
                  <span className="truncate text-xs font-bold text-[#1F1915]">{item.name}</span>
                </div>
                <div className="mt-0.5 truncate text-[10.5px] text-[#7A6E63]">
                  {item.restaurantName} · ~{item.etaMinutes} min
                </div>
                {item.notes && <div className="mt-1 text-[10px] italic text-[#8C7F73]">"{item.notes}"</div>}
              </div>
              <button
                type="button"
                onClick={() => onRemove(item.dishId)}
                className="rounded p-1 text-[#A79B8F] hover:bg-red-50 hover:text-red-600"
                title="Remove item"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="mt-2.5 flex items-center justify-between">
              <div className="inline-flex items-center gap-1 rounded-lg border border-[#E5DACE] bg-[#FAF6F0] p-0.5">
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.dishId, item.quantity - 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#4E433A] hover:bg-white"
                >
                  <Minus className="h-3 w-3" />
                </button>
                <span className="w-6 text-center font-mono text-xs font-bold">{item.quantity}</span>
                <button
                  type="button"
                  onClick={() => onUpdateQty(item.dishId, item.quantity + 1)}
                  className="flex h-6 w-6 items-center justify-center rounded-md text-[#4E433A] hover:bg-white"
                >
                  <Plus className="h-3 w-3" />
                </button>
              </div>
              <span className="font-mono text-xs font-bold text-[#1F1915]">₹{item.lineTotal}</span>
            </div>
          </div>
        ))}

        {/* Budget Meter */}
        <div className="rounded-xl border border-[#EAE1D5] bg-[#FCF9F4] p-3">
          <div className="mb-1.5 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[#5E5247]">Budget used</span>
            <span className={`font-mono font-bold ${cart.exceedsUserBudget ? 'text-amber-700' : 'text-emerald-700'}`}>
              ₹{cart.total} / ₹{cart.userBudget}
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-[#E8DFD3]">
            <div
              className={`h-full rounded-full transition-all ${
                cart.requiresHighValueReconfirmation
                  ? 'bg-red-500'
                  : cart.exceedsUserBudget
                    ? 'bg-amber-500'
                    : 'bg-emerald-600'
              }`}
              style={{ width: `${budgetPct}%` }}
            />
          </div>
        </div>

        {cart.requiresHighValueReconfirmation && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-900">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" />
            <span>
              Total exceeds <strong>₹{cart.highValueThreshold.toLocaleString('en-IN')}</strong>. Genie requires an
              explicit second confirmation before placing this order.
            </span>
          </div>
        )}
      </div>

      <div className="space-y-2.5 border-t border-[#EAE1D5] bg-white p-3.5">
        <div className="space-y-1 text-xs">
          <div className="flex justify-between text-[#6B5E53]">
            <span>Subtotal</span>
            <span className="font-mono">₹{cart.subtotal}</span>
          </div>
          <div className="flex justify-between text-[#6B5E53]">
            <span>Delivery ({cart.maxDistanceKm.toFixed(1)} km)</span>
            <span className="font-mono">₹{cart.deliveryFee}</span>
          </div>
          <div className="flex justify-between text-[#6B5E53]">
            <span>GST (5%)</span>
            <span className="font-mono">₹{cart.gst}</span>
          </div>
          <div className="flex justify-between border-t border-[#F0E9DE] pt-1.5 text-sm font-extrabold text-[#1F1915]">
            <span>Total</span>
            <span className="font-mono">₹{cart.total}</span>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#6B5E53]">
          <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
            <ShieldCheck className="h-3.5 w-3.5" />
            Diet & allergens verified
          </span>
          <span className="inline-flex items-center gap-1 font-medium">
            <Clock className="h-3.5 w-3.5 text-[#E0531F]" />~{cart.estimatedEtaMinutes} min
          </span>
        </div>

        <button
          type="button"
          onClick={onPreview}
          className="w-full rounded-xl bg-[#E0531F] py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#C64516]"
        >
          Preview Order (Get Confirmation ID)
        </button>
      </div>
    </div>
  );
}
