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
import { useI18n } from '../context/ChatContext';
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
  const { t } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  const [showRaw, setShowRaw] = useState(false);

  if (!traces || traces.length === 0) return null;

  const rawVisible = developerView || showRaw;
  const hasBlocked = traces.some((t) => t.status === 'blocked');
  const hasInjection = traces.some((t) => t.injectionNeutralized);

  return (
    <div
      className={`mb-2.5 w-full min-w-0 max-w-full overflow-hidden rounded-2xl border text-xs shadow-2xs ${
        hasBlocked ? 'border-[#FECACA]' : 'border-[#E6E8EC]'
      }`}
    >
      {/* Sleek Jet Charcoal Header Bar (#1A1A1A) with Mango-Gold & Fresh Lime accents */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-[#1A1A1A] px-3.5 py-2 text-white">
        <button
          type="button"
          onClick={() => setCollapsed((v) => !v)}
          className="inline-flex min-h-[28px] items-center gap-2 font-extrabold tracking-tight text-white"
        >
          <Link2 className="h-3.5 w-3.5 text-[#F7A623]" />
          <span>{t('trace.title')}</span>
          <span className="rounded-full bg-[#8CC63F]/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-[#B7E876]">
            {traces.length}
          </span>
        </button>

        <div className="flex items-center gap-1.5">
          {hasBlocked && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#DC2626] px-2 py-0.5 font-mono text-[9.5px] font-bold text-white">
              <ShieldAlert className="h-3 w-3" />
              {t('trace.guardrailBlocked')}
            </span>
          )}
          {hasInjection && (
            <span className="inline-flex items-center gap-1 rounded-full bg-[#8CC63F] px-2 py-0.5 font-mono text-[9.5px] font-extrabold text-[#161616]">
              <ShieldCheck className="h-3 w-3" />
              {t('trace.injectionStripped')}
            </span>
          )}
          <button
            type="button"
            onClick={() => setShowRaw((v) => !v)}
            className="inline-flex min-h-[28px] items-center gap-1 rounded-full border border-white/15 bg-white/10 px-2.5 py-0.5 text-[10px] font-bold text-white/90 transition hover:bg-white/20"
            title="Toggle raw JSON payload"
          >
            <Code2 className="h-3 w-3" />
            {rawVisible ? t('trace.hideJson') : t('trace.json')}
          </button>
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="rounded-md p-1 text-white/75 transition hover:bg-white/10 hover:text-white"
            aria-label={collapsed ? 'Expand tool trace' : 'Collapse tool trace'}
          >
            {collapsed ? <ChevronDown className="h-4 w-4" /> : <ChevronUp className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {!collapsed && (
        <div className="space-y-1.5 bg-[#F8F9FB] px-3.5 py-2.5 font-mono">
          {traces.map((trace) => {
            const compactArgs = formatCompactArgs(trace.args);
            const isBlocked = trace.status === 'blocked';
            const isError = trace.status === 'error';
            return (
              <div key={trace.id} className="space-y-1.5">
                <div className="flex items-start gap-2 text-[11px] leading-snug text-[#334155]">
                  <span className="mt-1 shrink-0">
                    {isBlocked ? (
                      <ShieldAlert className="h-3.5 w-3.5 text-[#DC2626]" />
                    ) : isError ? (
                      <AlertCircle className="h-3.5 w-3.5 text-[#D9820B]" />
                    ) : (
                      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#8CC63F]" />
                    )}
                  </span>
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="font-bold text-[#161616]">
                      [MCP Tool] {trace.toolName}({compactArgs})
                    </span>{' '}
                    <span className="text-[#848C94]">→</span>{' '}
                    <span
                      className={
                        isBlocked
                          ? 'font-bold text-[#DC2626]'
                          : isError
                            ? 'font-semibold text-[#925206]'
                            : 'text-[#5C636A]'
                      }
                    >
                      {trace.resultSummary}
                    </span>
                    <span className="ml-1.5 text-[10px] text-[#848C94]">({trace.durationMs}ms)</span>
                  </div>
                </div>

                {rawVisible && (
                  <div className="ml-2 grid min-w-0 grid-cols-1 gap-2 rounded-xl border border-[#E6E8EC] bg-white p-2 xl:grid-cols-2">
                    <div className="min-w-0">
                      <div className="mb-0.5 text-[9.5px] font-bold uppercase text-[#848C94]">{t('trace.inputJson')}</div>
                      <pre className="max-h-36 overflow-auto rounded-lg bg-[#1A1A1A] p-2 text-[10px] leading-snug text-white">
                        {JSON.stringify(trace.args ?? {}, null, 2)}
                      </pre>
                    </div>
                    {trace.result !== undefined && (
                      <div className="min-w-0">
                        <div className="mb-0.5 text-[9.5px] font-bold uppercase text-[#848C94]">{t('trace.outputJson')}</div>
                        <pre className="max-h-36 overflow-auto rounded-lg bg-[#1A1A1A] p-2 text-[10px] leading-snug text-[#B7E876]">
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
