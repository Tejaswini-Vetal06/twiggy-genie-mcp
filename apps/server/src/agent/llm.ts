import { config } from '../config.js';
import type { McpToolDefinition } from './mcpClient.js';

export type LlmProviderName = 'gemini' | 'groq' | 'openrouter' | 'openai' | 'fallback';

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant' | 'tool';
  content: string;
  toolCallId?: string;
  toolName?: string;
  toolCalls?: Array<{ id: string; name: string; args: Record<string, unknown> }>;
}

export interface LlmStepResult {
  provider: LlmProviderName;
  model: string;
  text: string;
  toolCalls: Array<{ id: string; name: string; args: Record<string, unknown> }>;
  inputTokens: number;
  outputTokens: number;
  estimatedCostUsd: number;
}

const MODEL_PRICING_PER_M: Record<string, { in: number; out: number }> = {
  'gemini-2.5-flash': { in: 0.15, out: 0.6 },
  'gpt-4o-mini': { in: 0.15, out: 0.6 },
  'openai/gpt-oss-120b': { in: 0.15, out: 0.6 },
  'openai/gpt-oss-20b': { in: 0.075, out: 0.3 },
  'qwen/qwen3.8-27b': { in: 0.2, out: 0.6 },
  'llama-3.3-70b-versatile': { in: 0.59, out: 0.79 },
  default: { in: 0.25, out: 1.0 },
};

const GROQ_FALLBACK_MODELS = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'llama-3.3-70b-versatile'];
const rateLimitedUntil = new Map<string, number>();

function isRetryableQuotaError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /\bHTTP\s+(?:429|413|404|503|502)\b|rate_limit|model_not_found|tokens per (?:day|minute)/i.test(msg);
}

export function resolveActiveLlm(): { provider: LlmProviderName; model: string; apiKey: string; baseUrl?: string } {
  const pref = config.llm.provider;
  const candidates: Array<{ provider: LlmProviderName; model: string; apiKey: string; baseUrl?: string }> = [
    { provider: 'gemini', model: config.llm.geminiModel, apiKey: config.llm.geminiApiKey },
    {
      provider: 'groq',
      model: config.llm.groqModel,
      apiKey: config.llm.groqApiKey,
      baseUrl: 'https://api.groq.com/openai/v1',
    },
    {
      provider: 'openrouter',
      model: config.llm.openrouterModel,
      apiKey: config.llm.openrouterApiKey,
      baseUrl: 'https://openrouter.ai/api/v1',
    },
    {
      provider: 'openai',
      model: config.llm.openaiModel,
      apiKey: config.llm.openaiApiKey,
      baseUrl: 'https://api.openai.com/v1',
    },
  ];

  if (pref === 'fallback') {
    return { provider: 'fallback', model: 'twiggy-deterministic-planner-v1', apiKey: '' };
  }

  if (pref !== 'auto') {
    const match = candidates.find((c) => c.provider === pref && c.apiKey.trim().length > 0);
    if (match) return match;
  }

  const firstConfigured = candidates.find((c) => c.apiKey.trim().length > 0);
  if (firstConfigured) return firstConfigured;
  return { provider: 'fallback', model: 'twiggy-deterministic-planner-v1', apiKey: '' };
}

function estimateCost(model: string, inputTokens: number, outputTokens: number): number {
  const rate = MODEL_PRICING_PER_M[model] ?? MODEL_PRICING_PER_M.default;
  return Number(((inputTokens * rate.in + outputTokens * rate.out) / 1_000_000).toFixed(6));
}

function sanitizeJsonSchemaForToolCalling(schema: Record<string, unknown>): Record<string, unknown> {
  const copy: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(schema)) {
    if (k === '$schema' || k === 'additionalProperties' || k === 'default') continue;
    if (k === 'properties' && v && typeof v === 'object') {
      const props: Record<string, unknown> = {};
      for (const [pk, pv] of Object.entries(v as Record<string, unknown>)) {
        if (pv && typeof pv === 'object') props[pk] = sanitizeJsonSchemaForToolCalling(pv as Record<string, unknown>);
      }
      copy.properties = props;
    } else if (k === 'items' && v && typeof v === 'object') {
      copy.items = sanitizeJsonSchemaForToolCalling(v as Record<string, unknown>);
    } else {
      copy[k] = v;
    }
  }
  return copy;
}

export async function callLlmStep(
  messages: LlmMessage[],
  tools: McpToolDefinition[],
): Promise<LlmStepResult> {
  const active = resolveActiveLlm();
  if (active.provider === 'fallback') {
    throw new Error('NO_LLM_API_KEY');
  }

  // Build ordered candidate list: primary model -> Groq backup models (independent TPD/TPM quotas) -> other configured providers
  const attempts: Array<{ provider: LlmProviderName; model: string; apiKey: string; baseUrl?: string }> = [active];
  if (active.provider === 'groq') {
    for (const altModel of GROQ_FALLBACK_MODELS) {
      if (altModel !== active.model) {
        attempts.push({
          provider: 'groq',
          model: altModel,
          apiKey: active.apiKey,
          baseUrl: active.baseUrl,
        });
      }
    }
  }
  if (config.llm.provider === 'auto') {
    const extras: Array<{ provider: LlmProviderName; model: string; apiKey: string; baseUrl?: string }> = [
      { provider: 'gemini', model: config.llm.geminiModel, apiKey: config.llm.geminiApiKey },
      { provider: 'groq', model: config.llm.groqModel, apiKey: config.llm.groqApiKey, baseUrl: 'https://api.groq.com/openai/v1' },
      { provider: 'openrouter', model: config.llm.openrouterModel, apiKey: config.llm.openrouterApiKey, baseUrl: 'https://openrouter.ai/api/v1' },
      { provider: 'openai', model: config.llm.openaiModel, apiKey: config.llm.openaiApiKey, baseUrl: 'https://api.openai.com/v1' },
    ];
    for (const ex of extras) {
      if (ex.apiKey.trim() && !attempts.some((a) => a.provider === ex.provider && a.model === ex.model)) {
        attempts.push(ex);
      }
    }
  }

  const now = Date.now();
  const ordered = [
    ...attempts.filter((a) => (rateLimitedUntil.get(`${a.provider}:${a.model}`) ?? 0) <= now),
    ...attempts.filter((a) => (rateLimitedUntil.get(`${a.provider}:${a.model}`) ?? 0) > now),
  ];

  let lastErr: unknown;
  for (const cand of ordered) {
    try {
      if (cand.provider === 'gemini') {
        return await callGemini(cand.apiKey, cand.model, messages, tools);
      }
      return await callOpenAiCompatible(cand.provider, cand.baseUrl!, cand.apiKey, cand.model, messages, tools);
    } catch (err) {
      lastErr = err;
      if (isRetryableQuotaError(err)) {
        rateLimitedUntil.set(`${cand.provider}:${cand.model}`, Date.now() + 60_000);
        continue;
      }
      throw err;
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error('All configured LLM providers failed');
}

async function callGemini(
  apiKey: string,
  model: string,
  messages: LlmMessage[],
  tools: McpToolDefinition[],
): Promise<LlmStepResult> {
  const systemMsg = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = [];

  for (const m of messages) {
    if (m.role === 'system') continue;
    if (m.role === 'user') {
      contents.push({ role: 'user', parts: [{ text: m.content }] });
    } else if (m.role === 'assistant') {
      const parts: Array<Record<string, unknown>> = [];
      if (m.content) parts.push({ text: m.content });
      for (const tc of m.toolCalls ?? []) {
        parts.push({ functionCall: { name: tc.name, args: tc.args } });
      }
      if (parts.length > 0) contents.push({ role: 'model', parts });
    } else if (m.role === 'tool') {
      let respObj: Record<string, unknown> = { result: m.content };
      try {
        const parsed = JSON.parse(m.content) as unknown;
        respObj = typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : { result: parsed };
      } catch {
        // Keep string wrapper
      }
      contents.push({
        role: 'user',
        parts: [{ functionResponse: { name: m.toolName ?? 'tool', response: respObj } }],
      });
    }
  }

  const body: Record<string, unknown> = {
    contents,
    generationConfig: { temperature: 0.2, maxOutputTokens: 1024 },
  };
  if (systemMsg) body.systemInstruction = { parts: [{ text: systemMsg }] };
  if (tools.length > 0) {
    body.tools = [
      {
        functionDeclarations: tools.map((t) => ({
          name: t.name,
          description: t.description,
          parameters: sanitizeJsonSchemaForToolCalling(t.inputSchema),
        })),
      },
    ];
  }

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    candidates?: Array<{
      content?: {
        parts?: Array<{ text?: string; functionCall?: { name: string; args?: Record<string, unknown> } }>;
      };
    }>;
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number };
  };

  const parts = json.candidates?.[0]?.content?.parts ?? [];
  const text = parts
    .filter((p) => typeof p.text === 'string')
    .map((p) => p.text!)
    .join('\n')
    .trim();
  const toolCalls = parts
    .filter((p) => p.functionCall)
    .map((p, idx) => ({
      id: `call_${Date.now()}_${idx}`,
      name: p.functionCall!.name,
      args: (p.functionCall!.args ?? {}) as Record<string, unknown>,
    }));

  const inputTokens = json.usageMetadata?.promptTokenCount ?? 0;
  const outputTokens = json.usageMetadata?.candidatesTokenCount ?? 0;
  return {
    provider: 'gemini',
    model,
    text,
    toolCalls,
    inputTokens,
    outputTokens,
    estimatedCostUsd: estimateCost(model, inputTokens, outputTokens),
  };
}

async function callOpenAiCompatible(
  provider: LlmProviderName,
  baseUrl: string,
  apiKey: string,
  model: string,
  messages: LlmMessage[],
  tools: McpToolDefinition[],
): Promise<LlmStepResult> {
  const apiMessages = messages.map((m) => {
    if (m.role === 'tool') {
      return { role: 'tool', tool_call_id: m.toolCallId ?? 'call_0', content: m.content };
    }
    if (m.role === 'assistant' && m.toolCalls && m.toolCalls.length > 0) {
      return {
        role: 'assistant',
        content: m.content || null,
        tool_calls: m.toolCalls.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: tc.name, arguments: JSON.stringify(tc.args) },
        })),
      };
    }
    return { role: m.role, content: m.content };
  });

  const body: Record<string, unknown> = {
    model,
    messages: apiMessages,
    temperature: 0.2,
    max_tokens: 2048,
  };
  if (tools.length > 0) {
    body.tools = tools.map((t) => ({
      type: 'function',
      function: {
        name: t.name,
        description: t.description,
        parameters: sanitizeJsonSchemaForToolCalling(t.inputSchema),
      },
    }));
    body.tool_choice = 'auto';
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`${provider} HTTP ${res.status}: ${errText.slice(0, 300)}`);
  }

  const json = (await res.json()) as {
    choices?: Array<{
      message?: {
        content?: string | null;
        tool_calls?: Array<{ id: string; function: { name: string; arguments: string } }>;
      };
    }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  const msg = json.choices?.[0]?.message;
  const toolCalls = (msg?.tool_calls ?? []).map((tc) => {
    let args: Record<string, unknown> = {};
    try {
      args = JSON.parse(tc.function.arguments || '{}') as Record<string, unknown>;
    } catch {
      args = {};
    }
    return { id: tc.id, name: tc.function.name, args };
  });

  const inputTokens = json.usage?.prompt_tokens ?? 0;
  const outputTokens = json.usage?.completion_tokens ?? 0;
  return {
    provider,
    model,
    text: (msg?.content ?? '').trim(),
    toolCalls,
    inputTokens,
    outputTokens,
    estimatedCostUsd: estimateCost(model, inputTokens, outputTokens),
  };
}
