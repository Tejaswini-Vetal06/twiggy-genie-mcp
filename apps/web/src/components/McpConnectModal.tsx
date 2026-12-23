import { useState } from 'react';
import { Check, Copy, KeyRound, Terminal, X } from 'lucide-react';
import { api, getStoredToken } from '../api';

export function McpConnectModal({
  publicBaseUrl,
  onClose,
}: {
  publicBaseUrl: string;
  onClose: () => void;
}) {
  const [token, setToken] = useState(getStoredToken() ?? '');
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);

  const origin =
    typeof window !== 'undefined' && window.location.origin ? window.location.origin : publicBaseUrl;
  const mcpUrl = `${origin}/mcp`;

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
      const res = await api.createMcpToken('external-mcp-client');
      setToken(res.token);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#1F1915]/55 p-4 backdrop-blur-sm">
      <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-[#E6DDD0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#F0E9DE] bg-[#FCF9F4] px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[#E0531F]" />
            <h2 className="text-sm font-extrabold text-[#1F1915]">Connect Any AI Assistant over MCP</h2>
          </div>
          <button type="button" onClick={onClose} className="rounded-lg p-1 text-[#8C7F73] hover:bg-[#EFE8DD]">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs">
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
            <div className="rounded-lg border border-[#EAE1D5] bg-[#FAF6F0] px-3 py-2 font-mono text-[11px]">
              {mcpUrl}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <span className="font-bold text-[#3B312B]">Your Bearer Token (per-user isolated)</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={generateNewToken}
                  disabled={busy}
                  className="inline-flex items-center gap-1 rounded-md border border-[#DED5C8] px-2 py-0.5 text-[10.5px] font-semibold hover:bg-[#FAF6F0]"
                >
                  <KeyRound className="h-3 w-3" />
                  {busy ? 'Minting...' : 'Mint New Token'}
                </button>
                <button
                  type="button"
                  onClick={() => copyText('tok', token)}
                  className="inline-flex items-center gap-1 font-semibold text-[#C2410C]"
                >
                  {copied === 'tok' ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
                  {copied === 'tok' ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <div className="truncate rounded-lg border border-[#EAE1D5] bg-[#FAF6F0] px-3 py-2 font-mono text-[11px]">
              {token || 'No active token'}
            </div>
          </div>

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
              <span className="font-bold text-[#3B312B]">MCP Inspector (Quick Verify)</span>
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
        </div>
      </div>
    </div>
  );
}
