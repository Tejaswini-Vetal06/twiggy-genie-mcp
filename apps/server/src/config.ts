import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(REPO_ROOT, '.env') });

const generatedDevSecret = crypto.randomBytes(32).toString('hex');

export const config = {
  port: Number(process.env.PORT ?? 3000),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  databasePath: path.resolve(
    REPO_ROOT,
    process.env.DATABASE_PATH ?? 'data/twiggy.db',
  ),
  datasetDir: path.resolve(
    REPO_ROOT,
    process.env.DATASET_DIR ?? 'data/raw/twiggy_genie_v1',
  ),
  webDistDir: path.resolve(REPO_ROOT, 'apps/web/dist'),
  authSecret: process.env.AUTH_SECRET || generatedDevSecret,
  publicBaseUrl: (process.env.PUBLIC_BASE_URL ?? `http://localhost:${process.env.PORT ?? 3000}`).replace(/\/+$/, ''),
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
