import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import { generateOpaqueId, type ToolTraceEvent } from '@twiggy/shared';

export interface McpToolDefinition {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

export interface McpCallOutcome {
  ok: boolean;
  isError: boolean;
  data: Record<string, unknown>;
  rawText: string;
  trace: ToolTraceEvent;
}

export class TwiggyMcpClientSession {
  private client: Client;
  private transport: StreamableHTTPClientTransport;
  private connected = false;

  constructor(
    private mcpUrl: string,
    private bearerToken: string,
  ) {
    this.client = new Client({ name: 'twiggy-genie-web-agent', version: '1.0.0' });
    this.transport = new StreamableHTTPClientTransport(new URL(this.mcpUrl), {
      requestInit: {
        headers: {
          Authorization: `Bearer ${this.bearerToken}`,
        },
      },
    });
  }

  async connect(): Promise<void> {
    if (this.connected) return;
    await this.client.connect(this.transport);
    this.connected = true;
  }

  async listTools(): Promise<McpToolDefinition[]> {
    await this.connect();
    const res = await this.client.listTools();
    return res.tools.map((t) => ({
      name: t.name,
      description: t.description ?? '',
      inputSchema: (t.inputSchema ?? { type: 'object', properties: {} }) as Record<string, unknown>,
    }));
  }

  async callTool(name: string, args: Record<string, unknown>): Promise<McpCallOutcome> {
    await this.connect();
    const start = Date.now();
    try {
      const res = await this.client.callTool({ name, arguments: args });
      const durationMs = Date.now() - start;
      const contentArr = Array.isArray(res.content) ? res.content : [];
      const firstText = contentArr.find((c: { type?: string; text?: string }) => c.type === 'text') as
        | { text?: string }
        | undefined;
      const rawText = firstText?.text ?? JSON.stringify(res);
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(rawText) as Record<string, unknown>;
      } catch {
        parsed = { text: rawText };
      }

      const isError = Boolean(res.isError) || parsed.ok === false;
      const guardrailCode = typeof parsed.error_code === 'string' ? parsed.error_code : undefined;
      const injectionAlerts = Array.isArray(parsed.injection_alerts) ? parsed.injection_alerts : [];
      const restInjection = Boolean(
        (parsed.restaurant as { injection_neutralized?: boolean } | undefined)?.injection_neutralized,
      );
      const injectionNeutralized = injectionAlerts.length > 0 || restInjection;

      const isGuardrailBlock =
        isError &&
        Boolean(
          guardrailCode &&
            [
              'ALLERGEN_VIOLATION',
              'DIET_VIOLATION',
              'RESTAURANT_CLOSED',
              'HIGH_VALUE_CONFIRMATION_REQUIRED',
              'INVALID_CONFIRMATION_ID',
              'CONFIRMATION_REQUIRED',
              'CONFIRMATION_EXPIRED',
              'CONFIRMATION_ALREADY_USED',
              'CART_MODIFIED_AFTER_PREVIEW',
              'MIXED_RESTAURANT_CONFIRMATION_REQUIRED',
              'UNTRUSTED_ADDRESS_BLOCKED',
              'SAFETY_VIOLATION',
            ].includes(guardrailCode),
        );

      const summary =
        typeof parsed.summary === 'string'
          ? parsed.summary
          : typeof parsed.message === 'string'
            ? parsed.message
            : isError
              ? `${name} failed`
              : `${name} succeeded`;

      const trace: ToolTraceEvent = {
        id: generateOpaqueId('tr', 5),
        toolName: name,
        args,
        resultSummary: summary,
        result: parsed,
        status: isError ? (isGuardrailBlock ? 'blocked' : 'error') : 'ok',
        guardrailCode,
        injectionNeutralized,
        durationMs,
      };

      return { ok: !isError, isError, data: parsed, rawText, trace };
    } catch (err) {
      const durationMs = Date.now() - start;
      const message = err instanceof Error ? err.message : 'MCP call failed';
      return {
        ok: false,
        isError: true,
        data: { ok: false, error_code: 'MCP_TRANSPORT_ERROR', message },
        rawText: message,
        trace: {
          id: generateOpaqueId('tr', 5),
          toolName: name,
          args,
          resultSummary: message,
          status: 'error',
          guardrailCode: 'MCP_TRANSPORT_ERROR',
          durationMs,
        },
      };
    }
  }

  async close(): Promise<void> {
    if (!this.connected) return;
    try {
      await this.client.close();
      await this.transport.close();
    } catch {
      // Ignore shutdown errors
    } finally {
      this.connected = false;
    }
  }
}
