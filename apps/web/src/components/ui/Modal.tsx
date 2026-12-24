import { useEffect, type ReactNode } from 'react';
import { X } from 'lucide-react';

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onClose?: () => void;
  title: string;
  subtitle?: string;
  children: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#242424]/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
    >
      <div
        className={`max-h-[90vh] w-full ${maxWidth} flex flex-col overflow-hidden rounded-3xl border border-[#F0E3DA] bg-white shadow-2xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#F3E8E0] bg-[#FFFDFC] px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-[#242424]">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-[#777777]">{subtitle}</p>}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="rounded-xl p-1.5 text-[#777777] transition hover:bg-[#FFF1E8] hover:text-[#242424]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="overflow-y-auto p-5">{children}</div>
      </div>
    </div>
  );
}
