import { useState } from 'react';
import { ChevronDown, ChevronRight, ShieldAlert, ShieldCheck, Wrench, AlertCircle } from 'lucide-react';
import type { ToolTraceEvent } from '../types';

export function ToolTraceList({ traces }: { traces: ToolTraceEvent[] }) {
  if (!traces || traces.length === 0) return null;
  return (
    <div className="mb-2.5 space-y-1.5">
      {traces.map((trace) => (
        <ToolTraceItem key={trace.id} trace={trace} />
      ))}
    </div>
  );
}

function ToolTraceItem({ trace }: { trace: ToolTraceEvent }) {
  const [open, setOpen] = useState(trace.status === 'blocked' || Boolean(trace.injectionNeutralized));

  const badge =
    trace.status === 'blocked'
      ? {
          wrap: 'border-red-200 bg-red-50/80',
          chip: 'bg-red-100 text-red-700',
          icon: <ShieldAlert className="h-3.5 w-3.5 text-red-600" />,
          label: trace.guardrailCode ?? 'BLOCKED',
        }
      : trace.status === 'error'
        ? {
            wrap: 'border-amber-200 bg-amber-50/70',
            chip: 'bg-amber-100 text-amber-800',
            icon: <AlertCircle className="h-3.5 w-3.5 text-amber-600" />,
            label: 'ERROR',
          }
        : {
            wrap: 'border-[#E6DDD0] bg-[#FAF6F0]',
            chip: 'bg-emerald-50 text-emerald-700',
            icon: <Wrench className="h-3.5 w-3.5 text-[#C2410C]" />,
            label: 'MCP',
          };

  return (
    <div className={`overflow-hidden rounded-lg border text-xs ${badge.wrap}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-2 px-2.5 py-1.5 text-left transition hover:bg-black/[0.02]"
      >
        {open ? (
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-[#7A6E63]" />
        ) : (
          <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#7A6E63]" />
        )}
        {badge.icon}
        <span className="font-mono font-semibold text-[#1F1915]">{trace.toolName}</span>
        <span className={`rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold ${badge.chip}`}>
          {badge.label}
        </span>
        {trace.injectionNeutralized && (
          <span className="inline-flex items-center gap-1 rounded bg-purple-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-purple-800">
            <ShieldCheck className="h-3 w-3" />
            INJECTION SHIELDED
          </span>
        )}
        <span className="ml-auto shrink-0 font-mono text-[10px] text-[#8C7F73]">{trace.durationMs}ms</span>
      </button>

      {open && (
        <div className="space-y-2 border-t border-[#EAE1D5] bg-white/75 px-3 py-2">
          <div className="text-[11px] leading-relaxed text-[#4E433A]">{trace.resultSummary}</div>
          {Object.keys(trace.args ?? {}).length > 0 && (
            <div>
              <div className="mb-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-[#8C7F73]">
                Input Arguments
              </div>
              <pre className="overflow-x-auto rounded-md bg-[#1F1915] p-2 font-mono text-[10.5px] leading-snug text-[#F6EFE6]">
                {JSON.stringify(trace.args, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
