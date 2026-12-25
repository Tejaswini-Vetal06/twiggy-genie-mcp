import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(REPO_ROOT, '.env') });

const generatedDevSecret = crypto.randomBytes(32).toString('hex');

const inferredPublicUrl =
  process.env.PUBLIC_BASE_URL ??
  process.env.RENDER_EXTERNAL_URL ??
  (process.env.RAILWAY_PUBLIC_DOMAIN ? `https://${process.env.RAILWAY_PUBLIC_DOMAIN}` : undefined) ??
  (process.env.FLY_APP_NAME ? `https://${process.env.FLY_APP_NAME}.fly.dev` : undefined) ??
  `http://localhost:${process.env.PORT ?? 3000}`;

if ((process.env.NODE_ENV ?? 'development') === 'production' && !process.env.AUTH_SECRET) {
  console.warn(
    '[twiggy] WARNING: AUTH_SECRET is not set; tokens will invalidate across restarts. Set AUTH_SECRET in your environment.',
  );
}

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databaseUrl: (process.env.DATABASE_URL ?? '').trim(),
  databaseUrlUnpooled: (process.env.DATABASE_URL_UNPOOLED ?? process.env.DATABASE_URL ?? '').trim(),
  databaseSchema: (process.env.DATABASE_SCHEMA ?? 'public').trim() || 'public',
  neonBranch: (process.env.NEON_BRANCH ?? '').trim() || undefined,
  datasetDir: path.resolve(
    REPO_ROOT,
    process.env.DATASET_DIR ?? 'data/raw/twiggy_genie_v1',
  ),
  webDistDir: path.resolve(REPO_ROOT, 'apps/web/dist'),
  authSecret: process.env.AUTH_SECRET || generatedDevSecret,
  publicBaseUrl: inferredPublicUrl.replace(/\/+$/, ''),
  orderSimIntervalMs: Number(process.env.ORDER_SIM_INTERVAL_MS ?? 12000),
  confirmationTtlMinutes: Number(process.env.CONFIRMATION_TTL_MINUTES ?? 10),
  enableLiveWeather: process.env.ENABLE_LIVE_WEATHER !== 'false',
  llm: {
    provider: (process.env.LLM_PROVIDER ?? 'auto').toLowerCase(),
    geminiApiKey: process.env.GEMINI_API_KEY ?? '',
    geminiModel: process.env.GEMINI_MODEL ?? 'gemini-2.5-flash',
    groqApiKey: process.env.GROQ_API_KEY ?? '',
    groqModel: process.env.GROQ_MODEL ?? 'llama-3.3-70b-versatile',
    openrouterApiKey: process.env.OPENROUTER_API_KEY ?? '',
    openrouterModel: process.env.OPENROUTER_MODEL ?? 'google/gemini-2.5-flash',
    openaiApiKey: process.env.OPENAI_API_KEY ?? '',
    openaiModel: process.env.OPENAI_MODEL ?? 'gpt-4o-mini',
  },
};
