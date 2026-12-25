import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';
import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export type ToastTone = 'success' | 'error' | 'info';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  showToast: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<ToastState | null>(null);
  const timerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    if (timerRef.current) window.clearTimeout(timerRef.current);
    setToast({ id: Date.now(), message, tone });
    timerRef.current = window.setTimeout(() => setToast(null), 3600);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      {toast && (
        <div
          key={toast.id}
          role="status"
          className={`fixed bottom-20 right-4 z-[80] flex max-w-sm items-center gap-2.5 rounded-2xl border px-4 py-3 text-xs font-semibold shadow-lg md:bottom-6 ${
            toast.tone === 'error'
              ? 'border-[#F7C9CB] bg-[#FDEEEE] text-[#E5484D]'
              : toast.tone === 'info'
                ? 'border-[#FFD2B8] bg-[#FFF1E8] text-[#242424]'
                : 'border-[#C5ECD9] bg-[#EAF8F1] text-[#22A06B]'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0" />
          ) : toast.tone === 'info' ? (
            <Info className="h-4 w-4 shrink-0 text-[#FF6B2C]" />
          ) : (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          )}
          <span className="text-[#242424]">{toast.message}</span>
        </div>
      )}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used within ToastProvider');
  return ctx;
}
