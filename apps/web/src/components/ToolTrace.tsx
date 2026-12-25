import { useState } from 'react';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Code2,
  Link2,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import type { ToolTraceEvent } from '../types';

function formatCompactArgs(args?: Record<string, unknown>): string {
  if (!args || Object.keys(args).length === 0) return '';
  return Object.entries(args)
    .filter(([, v]) => v !== undefined && v !== null && v !== '')
    .slice(0, 5)
    .map(([k, v]) => `${k}=${typeof v === 'string' ? `"${v}"` : JSON.stringify(v)}`)
    .join(', ');
}

export function ToolTraceList({
  traces,
  developerView = false,
}: {
  traces: ToolTraceEvent[];
  developerView?: boolean;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  if (!traces || traces.length === 0) return null;

  const rawVisible = developerView || showRaw;
  const hasBlocked = traces.some((t) => t.status === 'blocked');
  const hasInjection = traces.some((t) => t.injectionNeutralized);

  return (
    <div
      className={`mb-2.5 overflow-hidden rounded-2xl border text-xs ${
        hasBlocked
          ? 'border-[#F7C9CB] bg-[#FFF5F5]'
          : 'border-[#EAE2DA] bg-[#F8F6F3]'
      }`}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex items-center gap-1.5 font-extrabold text-[#242424]"
        >
          <Link2 className="h-3.5 w-3.5 text-[#777777]" />
          <span>MCP Tool-Call Trace</span>
          <span className="rounded-full bg-white px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#777777]">
            {traces.length}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {hasInjection && (
            <span className="inline-flex items-center gap-1 rounded-md bg-purple-100 px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-purple-800">
              <ShieldCheck className="h-3 w-3" />
              Injection blocked
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="inline-flex items-center gap-1 rounded-md border border-[#E2D8CB] bg-white px-1.5 py-0.5 text-[10px] font-bold text-[#5E5247] transition hover:border-[#FF6B2C] hover:text-[#242424]"
            title="Toggle raw JSON payload"
          >
            <Code2 className="h-3 w-3" />
            {rawVisible ? 'Hide JSON' : 'JSON'}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-0.5 text-[#777777] hover:bg-white hover:text-[#242424]"
            aria-label={collapsed ? 'Expand tool trace' : 'Collapse tool trace'}
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Clean Bullet Trace Lines (matching reference screenshot) */}
      {!collapsed && (
        <div className="space-y-1.5 border-t border-[#EDE6DF] bg-white/75 px-3.5 py-2.5">
          {traces.map((trace) => {
            const compactArgs = formatCompactArgs(trace.args);
            const isBlocked = trace.status === 'blocked';
            const isError = trace.status === 'error';
            return (
              <div key={trace.id} className="space-y-1">
                <div className="flex items-start gap-2 text-[11.5px] leading-snug text-[#3D352E]">
                  <span className="mt-0.5 shrink-0">
                    {isBlocked ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[#E5484D]" />
                    ) : isError ? (
                      <AlertCircle className="h-3.5 w-3.5 text-amber-600" />
                    ) : (
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#FF6B2C]" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 break-words">
                    <span className="font-mono text-[11px] font-bold text-[#242424]">
                      [MCP Tool] {trace.toolName}({compactArgs})
                    </span>{' '}
                    <span className="text-[#9E948C]">→</span>{' '}
                    <span
                      className={
                        isBlocked
                          ? 'font-bold text-[#E5484D]'
                          : isError
                            ? 'font-semibold text-amber-700'
                            : 'text-[#4E433A]'
                      }
                    >
                      {trace.resultSummary}
                    </span>
                    <span className="ml-1.5 font-mono text-[10px] text-[#9E948C]">({trace.durationMs}ms)</span>
                  </div>
                </div>

                {rawVisible && (
                  <div className="ml-4 grid gap-2 rounded-xl border border-[#EAE1D5] bg-[#FAF6F0] p-2 sm:grid-cols-2">
                    <div>
                      <div className="mb-0.5 font-mono text-[9.5px] font-bold uppercase text-[#8C7F73]">
                        Input JSON
                      </div>
                      <pre className="max-h-36 overflow-auto rounded-lg bg-[#1F1915] p-2 font-mono text-[10px] leading-snug text-[#F6EFE6]">
                        {JSON.stringify(trace.args ?? {}, null, 2)}
                      </pre>
                    </div>
                    {trace.result !== undefined && (
                      <div>
                        <div className="mb-0.5 font-mono text-[9.5px] font-bold uppercase text-[#8C7F73]">
                          Output JSON
                        </div>
                        <pre className="max-h-36 overflow-auto rounded-lg bg-[#1F1915] p-2 font-mono text-[10px] leading-snug text-[#DCEFE3]">
                          {JSON.stringify(trace.result, null, 2)}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
