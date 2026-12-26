import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import { z } from 'zod';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const REPO_ROOT = path.resolve(__dirname, '../../..');

dotenv.config({ path: path.join(REPO_ROOT, '.env') });

const envSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  DATABASE_URL: z.string().trim().default(''),
  DATABASE_URL_UNPOOLED: z.string().trim().default(''),
  DATABASE_SCHEMA: z
    .string()
    .trim()
    .regex(/^[a-zA-Z0-9_]+$/, 'DATABASE_SCHEMA must be alphanumeric/underscore')
    .default('public'),
  NEON_BRANCH: z.string().trim().optional(),
  DATASET_DIR: z.string().trim().default('data/raw/twiggy_genie_v1'),
  AUTH_SECRET: z.string().trim().optional(),
  PUBLIC_BASE_URL: z.string().trim().optional(),
  RENDER_EXTERNAL_URL: z.string().trim().optional(),
  RAILWAY_PUBLIC_DOMAIN: z.string().trim().optional(),
  FLY_APP_NAME: z.string().trim().optional(),
  ORDER_SIM_INTERVAL_MS: z.coerce.number().int().min(1000).max(3_600_000).default(12000),
  CONFIRMATION_TTL_MINUTES: z.coerce.number().int().min(1).max(120).default(10),
  ENABLE_LIVE_WEATHER: z.string().optional(),
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  LLM_PROVIDER: z.string().trim().default('auto'),
  GEMINI_API_KEY: z.string().trim().default(''),
  GEMINI_MODEL: z.string().trim().default('gemini-2.5-flash'),
  GROQ_API_KEY: z.string().trim().default(''),
  GROQ_MODEL: z.string().trim().default('llama-3.3-70b-versatile'),
  OPENROUTER_API_KEY: z.string().trim().default(''),
  OPENROUTER_MODEL: z.string().trim().default('google/gemini-2.5-flash'),
  OPENAI_API_KEY: z.string().trim().default(''),
  OPENAI_MODEL: z.string().trim().default('gpt-4o-mini'),
});

const parsedEnv = envSchema.safeParse(process.env);
if (!parsedEnv.success) {
  const details = parsedEnv.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`[twiggy] Invalid environment configuration: ${details}`);
}

const env = parsedEnv.data;
const generatedDevSecret = crypto.randomBytes(32).toString('hex');

const inferredPublicUrl =
  env.PUBLIC_BASE_URL ||
  env.RENDER_EXTERNAL_URL ||
  (env.RAILWAY_PUBLIC_DOMAIN ? `https://${env.RAILWAY_PUBLIC_DOMAIN}` : undefined) ||
  (env.FLY_APP_NAME ? `https://${env.FLY_APP_NAME}.fly.dev` : undefined) ||
  `http://localhost:${env.PORT}`;

if (env.NODE_ENV === 'production' && (!env.AUTH_SECRET || env.AUTH_SECRET.length < 16)) {
  console.warn(
    '[twiggy] WARNING: AUTH_SECRET is unset or shorter than 16 chars in production; bearer tokens will not survive restarts cleanly.',
  );
}

export const config = {
  port: env.PORT,
  nodeEnv: env.NODE_ENV,
  databaseUrl: env.DATABASE_URL,
  databaseUrlUnpooled: env.DATABASE_URL_UNPOOLED || env.DATABASE_URL,
  databaseSchema: env.DATABASE_SCHEMA,
  neonBranch: env.NEON_BRANCH || undefined,
  datasetDir: path.resolve(REPO_ROOT, env.DATASET_DIR),
  webDistDir: path.resolve(REPO_ROOT, 'apps/web/dist'),
  authSecret: env.AUTH_SECRET || generatedDevSecret,
  publicBaseUrl: inferredPublicUrl.replace(/\/+$/, ''),
  orderSimIntervalMs: env.ORDER_SIM_INTERVAL_MS,
  confirmationTtlMinutes: env.CONFIRMATION_TTL_MINUTES,
  enableLiveWeather: env.ENABLE_LIVE_WEATHER !== 'false',
  googleClientId: env.GOOGLE_CLIENT_ID,
  llm: {
    provider: env.LLM_PROVIDER.toLowerCase(),
    geminiApiKey: env.GEMINI_API_KEY,
    geminiModel: env.GEMINI_MODEL,
    groqApiKey: env.GROQ_API_KEY,
    groqModel: env.GROQ_MODEL,
    openrouterApiKey: env.OPENROUTER_API_KEY,
    openrouterModel: env.OPENROUTER_MODEL,
    openaiApiKey: env.OPENAI_API_KEY,
    openaiModel: env.OPENAI_MODEL,
  },
};
