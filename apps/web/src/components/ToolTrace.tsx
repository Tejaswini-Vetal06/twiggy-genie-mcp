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
      className={`mb-2.5 overflow-hidden rounded-2xl border text-xs shadow-2xs ${
        hasBlocked ? 'border-[#FECACA]' : 'border-[#CBD5E1]'
      }`}
    >
      {/* Crisp Dark-Slate Header Bar (#1E243B) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1E243B] px-3.5 py-2 text-[#F8FAFC]">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex min-h-[28px] items-center gap-2 font-extrabold tracking-tight text-white"
        >
          <Link2 className="h-3.5 w-3.5 text-[#FB923C]" />
          <span>MCP Tool-Call Trace</span>
          <span className="rounded-full bg-white/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#F8FAFC]">
            {traces.length}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {hasBlocked && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#DC2626] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white">
              <ShieldAlert className="h-3 w-3" />
              Guardrail blocked
            </span>
          )}
          {hasInjection && (
            <span className="inline-flex items-center gap-1 rounded-md bg-[#16A34A] px-1.5 py-0.5 font-mono text-[9.5px] font-bold text-white">
              <ShieldCheck className="h-3 w-3" />
              Injection stripped
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-md border border-white/15 bg-white/10 px-2 py-0.5 text-[10px] font-bold text-[#E2E8F0] transition hover:bg-white/20 hover:text-white"
            title="Toggle raw JSON payload"
          >
            <Code2 className="h-3 w-3" />
            {rawVisible ? 'Hide JSON' : 'JSON'}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-1 text-[#CBD5E1] transition hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand tool trace' : 'Collapse tool trace'}
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Light Monospace Body */}
      {!collapsed && (
        <div className="space-y-1.5 bg-[#F8FAFC] px-3.5 py-2.5 font-mono">
          {traces.map((trace) => {
            const compactArgs = formatCompactArgs(trace.args);
            const isBlocked = trace.status === 'blocked';
            const isError = trace.status === 'error';
            return (
              <div key={trace.id} className="space-y-1.5">
                <div className="flex items-start gap-2 text-[11px] leading-snug text-[#1E293B]">
                  <span className="mt-1 shrink-0">
                    {isBlocked ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[#DC2626]" />
                    ) : isError ? (
                      <AlertCircle className="h-3.5 w-3.5 text-[#D97706]" />
                    ) : (
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#EA580C]" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 break-words">
                    <span className="font-bold text-[#0F172A]">
                      [MCP Tool] {trace.toolName}({compactArgs})
                    </span>{' '}
                    <span className="text-[#94A3B8]">→</span>{' '}
                    <span
                      className={
                        isBlocked
                          ? 'font-bold text-[#DC2626]'
                          : isError
                            ? 'font-semibold text-[#B45309]'
                            : 'text-[#334155]'
                      }
                    >
                      {trace.resultSummary}
                    </span>
                    <span className="ml-1.5 text-[10px] text-[#64748B]">({trace.durationMs}ms)</span>
                  </div>
                </div>

                {rawVisible && (
                  <div className="ml-4 grid gap-2 rounded-xl border border-[#CBD5E1] bg-white p-2 sm:grid-cols-2">
                    <div>
                      <div className="mb-0.5 text-[9.5px] font-bold uppercase text-[#64748B]">Input JSON</div>
                      <pre className="max-h-36 overflow-auto rounded-lg bg-[#111526] p-2 text-[10px] leading-snug text-[#F8FAFC]">
                        {JSON.stringify(trace.args ?? {}, null, 2)}
                      </pre>
                    </div>
                    {trace.result !== undefined && (
                      <div>
                        <div className="mb-0.5 text-[9.5px] font-bold uppercase text-[#64748B]">Output JSON</div>
                        <pre className="max-h-36 overflow-auto rounded-lg bg-[#111526] p-2 text-[10px] leading-snug text-[#BBF7D0]">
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
