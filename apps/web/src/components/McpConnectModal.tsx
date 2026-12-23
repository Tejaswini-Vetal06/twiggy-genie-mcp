import { useCallback, useEffect, useState } from 'react';
import { Check, Copy, KeyRound, Terminal, Trash2, X } from 'lucide-react';
import { api, getStoredToken } from '../api';

interface TokenEntry {
  prefix: string;
  label: string;
  createdAt: string;
  revokedAt: string | null;
}

export function ConnectAssistantPanel({
  publicBaseUrl,
  compact = false,
}: {
  publicBaseUrl: string;
  compact?: boolean;
}) {
  const [token, setToken] = useState(getStoredToken() ?? '');
  const [label, setLabel] = useState('claude-desktop');
  const [tokens, setTokens] = useState<TokenEntry[]>([]);
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);

  const origin =
    typeof window !== 'undefined' && window.location.origin ? window.location.origin : publicBaseUrl;
  const mcpUrl = `${origin}/mcp`;

  const loadTokens = useCallback(async () => {
    try {
      const res = await api.me();
      setTokens(res.tokens ?? []);
    } catch {
      // Ignore load error
    }
  }, []);

  useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

  const claudeConfig = JSON.stringify(
    {
      mcpServers: {
        twiggy: {
          url: mcpUrl,
          headers: {
            Authorization: `Bearer ${token || '<YOUR_BEARER_TOKEN>'}`,
          },
        },
      },
    },
    null,
    2,
  );

  const inspectorCmd = `npx @modelcontextprotocol/inspector --transport http --server-url "${mcpUrl}" --header "Authorization: Bearer ${token || '<YOUR_BEARER_TOKEN>'}"`;

  const copyText = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopied(key);
    setTimeout(() => setCopied(''), 1800);
  };

  const generateNewToken = async () => {
    setBusy(true);
    try {
      const res = await api.createMcpToken(label.trim() || 'mcp-client');
      setToken(res.token);
      await loadTokens();
    } finally {
      setBusy(false);
    }
  };

  const revokeToken = async (prefix: string) => {
    setBusy(true);
    try {
      await api.revokeMcpToken(prefix);
      if (token.startsWith(prefix)) setToken('');
      await loadTokens();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={compact ? 'space-y-3 text-xs' : 'space-y-4 p-5 text-xs'}>
      <div>
        <div className="mb-1 flex items-center justify-between">
          <span className="font-bold text-[#3B312B]">Remote Streamable HTTP Endpoint</span>
          <button
            type="button"
            onClick={() => copyText('url', mcpUrl)}
            className="inline-flex items-center gap-1 font-semibold text-[#C2410C]"
          >
            {copied === 'url' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied === 'url' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <div className="rounded-lg border border-[#EAE1D5] bg-[#FAF6F0] px-3 py-2 font-mono text-[11px]">{mcpUrl}</div>
      </div>

      {/* Create + copy token */}
      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <span className="font-bold text-[#3B312B]">Create & Copy MCP Bearer Token</span>
          <button
            type="button"
            onClick={() => copyText('tok', token)}
            disabled={!token}
            className="inline-flex items-center gap-1 font-semibold text-[#C2410C] disabled:opacity-40"
          >
            {copied === 'tok' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            {copied === 'tok' ? 'Copied' : 'Copy Token'}
          </button>
        </div>
        <div className="mb-2 flex gap-2">
          <input
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="Token label (e.g. cursor)"
            className="min-w-0 flex-1 rounded-lg border border-[#DED5C8] px-2.5 py-1.5 text-xs outline-none focus:border-[#E0531F]"
          />
          <button
            type="button"
            onClick={generateNewToken}
            disabled={busy}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#E0531F] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#C64516] disabled:opacity-60"
          >
            <KeyRound className="h-3.5 w-3.5" />
            {busy ? 'Creating...' : 'Create Token'}
          </button>
        </div>
        <div className="truncate rounded-lg border border-[#EAE1D5] bg-[#FAF6F0] px-3 py-2 font-mono text-[11px]">
          {token || 'Create a new token above or paste one into your client.'}
        </div>
      </div>

      {/* Token list with Revoke */}
      <div>
        <div className="mb-1.5 font-bold text-[#3B312B]">Active & Recent Tokens ({tokens.length})</div>
        <div className="max-h-36 space-y-1.5 overflow-y-auto">
          {tokens.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[#DDD3C5] px-3 py-2.5 text-center text-[11px] text-[#8C7F73]">
              No tokens yet
            </div>
          ) : (
            tokens.map((t) => {
              const isCurrent = (getStoredToken() ?? '').startsWith(t.prefix);
              const revoked = Boolean(t.revokedAt);
              return (
                <div
                  key={`${t.prefix}-${t.createdAt}`}
                  className={`flex items-center justify-between rounded-lg border px-2.5 py-1.5 ${
                    revoked ? 'border-[#EFE7DC] bg-[#FAF7F2] opacity-60' : 'border-[#E6DDD0] bg-white'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[11px] font-bold text-[#1F1915]">{t.prefix}…</span>
                      <span className="truncate rounded bg-[#F3ECE2] px-1.5 py-0.5 text-[9.5px] font-semibold text-[#5E5247]">
                        {t.label}
                      </span>
                      {isCurrent && !revoked && (
                        <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[9.5px] font-bold text-emerald-800">
                          current
                        </span>
                      )}
                      {revoked && (
                        <span className="rounded bg-red-100 px-1.5 py-0.5 text-[9.5px] font-bold text-red-700">
                          revoked
                        </span>
                      )}
                    </div>
                  </div>
                  {!revoked && !isCurrent && (
                    <button
                      type="button"
                      onClick={() => void revokeToken(t.prefix)}
                      disabled={busy}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-red-200 px-2 py-0.5 text-[10px] font-bold text-red-600 hover:bg-red-50"
                      title="Revoke this token immediately"
                    >
                      <Trash2 className="h-3 w-3" />
                      Revoke
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {!compact && (
        <>
          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="font-bold text-[#3B312B]">Claude Desktop / Cursor Config</span>
              <button
                type="button"
                onClick={() => copyText('cfg', claudeConfig)}
                className="inline-flex items-center gap-1 font-semibold text-[#C2410C]"
              >
                {copied === 'cfg' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied === 'cfg' ? 'Copied' : 'Copy JSON'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-[#1F1915] p-3 font-mono text-[10.5px] leading-relaxed text-[#F6EFE6]">
              {claudeConfig}
            </pre>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="font-bold text-[#3B312B]">MCP Inspector</span>
              <button
                type="button"
                onClick={() => copyText('insp', inspectorCmd)}
                className="inline-flex items-center gap-1 font-semibold text-[#C2410C]"
              >
                {copied === 'insp' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                {copied === 'insp' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <pre className="overflow-x-auto rounded-lg bg-[#1F1915] p-2.5 font-mono text-[10px] text-[#F6EFE6]">
              {inspectorCmd}
            </pre>
          </div>
        </>
      )}
    </div>
  );
}

export function McpConnectModal({
  publicBaseUrl,
  onClose,
}: {
  publicBaseUrl: string;
  onClose: () => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F0E9DE] bg-[#FCF9F4] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#E0531F]" />
            <h2 className="text-sm font-extrabold text-[#1F1915]">Connect AI Assistant (MCP)</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#8C7F73] hover:bg-[#EFE8DD]">
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[80vh] overflow-y-auto">
          <ConnectAssistantPanel publicBaseUrl={publicBaseUrl} />
        </div>
      </div>
    </div>
  );
}
