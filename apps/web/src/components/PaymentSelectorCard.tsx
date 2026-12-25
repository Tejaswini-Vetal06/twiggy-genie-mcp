import { useState } from 'react';
import { Banknote, CreditCard, ImagePlus, Smartphone, Utensils } from 'lucide-react';
import { useI18n } from '../context/ChatContext';
import type { OrderPreview, PaymentMethod } from '../types';
import { formatInr } from '../utils/format';

export function PaymentSelectorCard({
  preview,
  onConfirm,
}: {
  preview: OrderPreview;
  onConfirm: (method: PaymentMethod, proofName?: string) => void;
}) {
  const { t } = useI18n();
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [upiProofName, setUpiProofName] = useState<string>('');
  const [upiPreviewUrl, setUpiPreviewUrl] = useState<string>('');

  const methods: Array<{
    value: PaymentMethod;
    label: string;
    sub: string;
    icon: React.ReactNode;
  }> = [
    { value: 'UPI', label: 'UPI', sub: t('payment.upiSub'), icon: <Smartphone className="h-3.5 w-3.5" /> },
    { value: 'COD', label: 'COD', sub: t('payment.codSub'), icon: <Banknote className="h-3.5 w-3.5" /> },
    { value: 'CARD', label: 'Card', sub: t('payment.cardSub'), icon: <CreditCard className="h-3.5 w-3.5" /> },
    { value: 'PLUXEE', label: 'Pluxee', sub: t('payment.pluxeeSub'), icon: <Utensils className="h-3.5 w-3.5" /> },
  ];

  const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUpiProofName(file.name);
    if (upiPreviewUrl) URL.revokeObjectURL(upiPreviewUrl);
    setUpiPreviewUrl(URL.createObjectURL(file));
  };

  const canPlace = method !== null && (method !== 'UPI' || Boolean(upiProofName));

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-[#E6DDD0] bg-[#FCF9F4] p-3">
      <div className="flex items-center justify-between text-[11px]">
        <span className="font-bold text-[#1F1915]">{t('payment.chooseDemo')}</span>
        <span className="rounded bg-[#EFE8DD] px-1.5 py-0.5 font-mono text-[10px] text-[#5E5247]">
          {preview.confirmationId.slice(0, 14)}…
        </span>
      </div>

      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
        {methods.map((m) => {
          const active = method === m.value;
          return (
            <button
              key={m.value}
              type="button"
              onClick={() => setMethod(m.value)}
              className={`flex flex-col items-start gap-0.5 rounded-lg border px-2.5 py-2 text-left transition ${
                active
                  ? 'border-[#E0531F] bg-[#FFF1EA] text-[#9A3412]'
                  : 'border-[#E3D9CB] bg-white text-[#4E433A] hover:border-[#CBBCAE]'
              }`}
            >
              <div className="flex items-center gap-1 text-[11px] font-bold">
                {m.icon}
                {m.label}
              </div>
              <span className="text-[9.5px] opacity-80">{m.sub}</span>
            </button>
          );
        })}
      </div>

      {method === 'UPI' && (
        <div className="space-y-2 rounded-lg border border-amber-200 bg-amber-50/70 p-2.5 text-[11px] text-amber-900">
          <div className="flex flex-wrap items-center justify-between gap-1">
            <span>
              Demo UPI ID: <code className="rounded bg-white px-1 py-0.5 font-mono font-bold">twiggy.demo@upi</code>
            </span>
            <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[9.5px] font-bold text-amber-900">
              {t('payment.unverifiedDemo')}
            </span>
          </div>
          <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed border-amber-400 bg-white px-2.5 py-2 text-[11px] font-semibold text-[#4E433A] hover:bg-amber-50">
            <ImagePlus className="h-4 w-4 text-amber-600" />
            <span className="truncate">
              {upiProofName
                ? t('payment.screenshotAttached', { name: upiProofName })
                : t('payment.uploadScreenshot')}
            </span>
            <input type="file" accept="image/*" onChange={handleFile} className="sr-only" />
          </label>
          {upiPreviewUrl && (
            <img
              src={upiPreviewUrl}
              alt="Demo UPI screenshot preview"
              className="h-20 w-auto rounded-md border border-amber-200 object-cover"
            />
          )}
          <p className="text-[10px] font-medium text-amber-800">{t('payment.upiDisclaimer')}</p>
        </div>
      )}

      {(method === 'CARD' || method === 'PLUXEE') && (
        <div className="rounded-lg border border-[#E5DACE] bg-white px-2.5 py-2 text-[11px] text-[#5E5247]">
          <strong>{method === 'CARD' ? 'Demo Card (•••• 4242)' : 'Demo Pluxee Meal Card'}</strong> —{' '}
          {t('payment.cardSub')}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
        <span className="font-mono font-extrabold text-[#1F1915]">
          {formatInr(preview.total)} · ~{preview.estimatedEtaMinutes} {t('common.min')}
        </span>
        <button
          type="button"
          disabled={!canPlace}
          onClick={() => method && onConfirm(method, method === 'UPI' ? upiProofName : undefined)}
          className={`rounded-lg px-3.5 py-1.5 text-xs font-bold text-white transition disabled:cursor-not-allowed disabled:opacity-45 ${
            preview.requiresHighValueReconfirmation
              ? 'bg-amber-600 hover:bg-amber-700'
              : 'bg-[#E0531F] hover:bg-[#C64516]'
          }`}
        >
          {!method
            ? t('payment.selectMethodBtn')
            : preview.requiresHighValueReconfirmation
              ? t('payment.confirmHighValue', { method })
              : t('payment.placeOrderMethod', { method })}
        </button>
      </div>
    </div>
  );
}
