import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Code2,
  Eye,
  ReceiptText,
  Search,
  ShieldAlert,
  ShieldCheck,
  ShoppingCart,
  Truck,
  UtensilsCrossed,
  XCircle,
} from 'lucide-react';
import type { ToolTraceEvent } from '../types';

const TOOL_LABELS: Record<string, { label: string; icon: React.ReactNode }> = {
  search_restaurants: { label: 'Searched restaurants', icon: <Search className="h-3.5 w-3.5 text-[#C2410C]" /> },
  get_menu: { label: 'Checked menu', icon: <UtensilsCrossed className="h-3.5 w-3.5 text-[#C2410C]" /> },
  add_to_cart: { label: 'Updated cart', icon: <ShoppingCart className="h-3.5 w-3.5 text-[#C2410C]" /> },
  view_cart: { label: 'Viewed cart', icon: <ShoppingCart className="h-3.5 w-3.5 text-[#C2410C]" /> },
  preview_order: { label: 'Prepared order preview', icon: <ReceiptText className="h-3.5 w-3.5 text-[#C2410C]" /> },
  place_order: { label: 'Placed order', icon: <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> },
  track_order: { label: 'Tracked order', icon: <Truck className="h-3.5 w-3.5 text-[#C2410C]" /> },
  cancel_order: { label: 'Cancelled order', icon: <XCircle className="h-3.5 w-3.5 text-red-600" /> },
};

export function ToolTraceList({ traces, developerView = false }: { traces: ToolTraceEvent[]; developerView?: boolean }) {
  if (!traces || traces.length === 0) return null;
  return (
    <div className="mb-2.5 space-y-1.5">
      {traces.map((trace) => (
        <ToolTraceItem key={trace.id} trace={trace} developerView={developerView} />
      ))}
    </div>
  );
}

function ToolTraceItem({ trace, developerView }: { trace: ToolTraceEvent; developerView: boolean }) {
  const [showRaw, setShowRaw] = useState(false);
  const rawVisible = developerView || showRaw;
  const meta = TOOL_LABELS[trace.toolName] ?? {
    label: trace.toolName.replace(/_/g, ' '),
    icon: <Eye className="h-3.5 w-3.5 text-[#C2410C]" />,
  };

  const style =
    trace.status === 'blocked'
      ? {
          wrap: 'border-red-200 bg-red-50/80',
          chip: 'bg-red-100 text-red-700',
          icon: <ShieldAlert className="h-3.5 w-3.5 text-red-600" />,
          badgeLabel: (trace.guardrailCode ?? 'BLOCKED').replace(/_/g, ' '),
        }
      : trace.status === 'error'
        ? {
            wrap: 'border-amber-200 bg-amber-50/75',
            chip: 'bg-amber-100 text-amber-800',
            icon: <AlertCircle className="h-3.5 w-3.5 text-amber-600" />,
            badgeLabel: 'ERROR',
          }
        : {
            wrap: 'border-[#E6DDD0] bg-[#FAF6F0]',
            chip: 'bg-emerald-50 text-emerald-700',
            icon: meta.icon,
            badgeLabel: 'OK',
          };

  return (
    <div className={`overflow-hidden rounded-xl border text-xs ${style.wrap}`}>
      <div className="flex flex-wrap items-center gap-2 px-3 py-1.5">
        {style.icon}
        <span className="font-semibold text-[#1F1915]">
          {developerView ? <span className="font-mono">{trace.toolName}</span> : meta.label}
        </span>
        {trace.status !== 'ok' && (
          <span className={`rounded px-1.5 py-0.5 font-mono text-[9.5px] font-bold ${style.chip}`}>
            {style.badgeLabel}
          </span>
        )}
        {trace.injectionNeutralized && (
          <span className="inline-flex items-center gap-1 rounded bg-purple-100 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-purple-800">
            <ShieldCheck className="h-3 w-3" />
            Injection blocked
          </span>
        )}
        <div className="ml-auto flex items-center gap-2">
          <span className="font-mono text-[10px] text-[#8C7F73]">{trace.durationMs}ms</span>
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E2D8CB] bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold text-[#5E5247] transition hover:bg-white hover:text-[#1F1915]"
            title="Toggle raw JSON payload"
          >
            <Code2 className="h-3 w-3" />
            {rawVisible ? 'Hide JSON' : 'Developer view'}
            {rawVisible ? <ChevronDown className="h-3 w-3" /> : <ChevronRight className="h-3 w-3" />}
          </button>
        </div>
      </div>

      {/* Readable summary always visible */}
      <div className="border-t border-[#EAE1D5]/70 bg-white/60 px-3 py-1.5 text-[11px] leading-snug text-[#4E433A]">
        {trace.resultSummary}
      </div>

      {/* Raw JSON only in Developer view */}
      {rawVisible && (
        <div className="space-y-2 border-t border-[#EAE1D5] bg-white px-3 py-2.5">
          <div>
            <div className="mb-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wide text-[#8C7F73]">
              Tool: {trace.toolName} · Input JSON
            </div>
            <pre className="max-h-40 overflow-auto rounded-lg bg-[#1F1915] p-2.5 font-mono text-[10.5px] leading-snug text-[#F6EFE6]">
              {JSON.stringify(trace.args ?? {}, null, 2)}
            </pre>
          </div>
          {trace.result !== undefined && (
            <div>
              <div className="mb-0.5 font-mono text-[9.5px] font-bold uppercase tracking-wide text-[#8C7F73]">
                Output JSON
              </div>
              <pre className="max-h-48 overflow-auto rounded-lg bg-[#1F1915] p-2.5 font-mono text-[10.5px] leading-snug text-[#DCEFE3]">
                {JSON.stringify(trace.result, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
