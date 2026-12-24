import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import type { DatabaseSync } from 'node:sqlite';
import { SUPPORTED_CITIES } from '@twiggy/shared';
import { resolveActiveLlm } from './agent/llm.js';
import { config } from './config.js';
import { getDb } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { registerMcpEndpoint } from './mcp/server.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatRouter } from './routes/chat.js';
import { createCommerceRouter } from './routes/commerce.js';
import { createEvalRouter } from './routes/eval.js';
import { createGroupOrdersRouter } from './routes/groupOrders.js';
import { createSuggestionsRouter } from './routes/suggestions.js';
import { startOrderSimulator } from './services/commerce.js';

export interface AppInstance {
  app: express.Express;
  server: http.Server;
  db: DatabaseSync;
  stop: () => Promise<void>;
  getBaseUrl: () => string;
}

export function createTwiggyApp(options?: {
  dbPath?: string;
  simIntervalMs?: number;
}): { app: express.Express; db: DatabaseSync; startSimulator: () => () => void; setLocalPort: (port: number) => void } {
  const db = getDb(options?.dbPath);
  const seedInfo = seedDatabase(db, false);
  if (!seedInfo.skipped) {
    console.log(`[twiggy] Seeded ${seedInfo.restaurants} restaurants & ${seedInfo.dishes} dishes.`);
  }

  let actualPort = config.port;
  const app = express();

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    const llm = resolveActiveLlm();
    const restaurantsCount = (db.prepare(`SELECT COUNT(*) AS c FROM restaurants`).get() as { c: number }).c;
    const dishesCount = (db.prepare(`SELECT COUNT(*) AS c FROM dishes`).get() as { c: number }).c;
    res.json({
      ok: true,
      service: 'twiggy-genie-mcp',
      restaurants: restaurantsCount,
      dishes: dishesCount,
      cities: Object.values(SUPPORTED_CITIES).map((c) => c.name),
      mcpEndpoint: '/mcp',
      llm: { provider: llm.provider, model: llm.model },
      time: new Date().toISOString(),
    });
  });

  // Public metadata for UI city/filter selectors
  app.get('/api/meta', (_req, res) => {
    const cuisines = (db.prepare(`SELECT DISTINCT cuisine FROM restaurants ORDER BY cuisine`).all() as Array<{ cuisine: string }>).map(
      (r) => r.cuisine,
    );
    const llm = resolveActiveLlm();
    res.json({
      cities: Object.values(SUPPORTED_CITIES),
      cuisines,
      allergens: ['peanut', 'tree_nut', 'dairy', 'gluten', 'soy', 'egg', 'shellfish'],
      diets: ['veg', 'jain', 'eggetarian', 'nonveg'],
      llm: { provider: llm.provider, model: llm.model },
      publicBaseUrl: config.publicBaseUrl,
    });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/eval', createEvalRouter(db));
  app.use('/api', createCommerceRouter(db));
  app.use('/api/group-orders', createGroupOrdersRouter(db));
  app.use('/api/suggestions', createSuggestionsRouter(db));
  app.use('/api/chat', createChatRouter(db, () => `http://127.0.0.1:${actualPort}/mcp`));

  // Official Streamable HTTP MCP server at /mcp
  registerMcpEndpoint(app, db);

  // Serve built React/Vite Genie Web App when present
  if (fs.existsSync(config.webDistDir)) {
    app.use(express.static(config.webDistDir));
    app.get('/', (_req, res) => {
      res.sendFile(path.join(config.webDistDir, 'index.html'));
    });
    app.use((req, res, next) => {
      if (req.method === 'GET' && !req.path.startsWith('/api') && !req.path.startsWith('/mcp')) {
        const spaPrefixes = [
          '/splash',
          '/onboarding',
          '/login',
          '/signup',
          '/home',
          '/assistant',
          '/restaurants',
          '/dishes',
          '/cart',
          '/checkout',
          '/orders',
          '/favourites',
          '/profile',
          '/settings',
        ];
        if (spaPrefixes.some((p) => req.path === p || req.path.startsWith(`${p}/`))) {
          res.sendFile(path.join(config.webDistDir, 'index.html'));
          return;
        }
        const qs = req.url.includes('?') ? req.url.slice(req.url.indexOf('?')) : '';
        res.redirect(302, `/${qs}`);
        return;
      }
      next();
    });
  } else {
    app.get('/', (_req, res) => {
      res.json({
        name: 'Twiggy Genie API & MCP Server',
        mcp: '/mcp',
        evalToken: 'POST /api/eval/token',
        health: '/api/health',
        note: 'Run `npm run build` to serve the Genie web app from this server.',
      });
    });
  }

  return {
    app,
    db,
    startSimulator: () => startOrderSimulator(db, options?.simIntervalMs ?? config.orderSimIntervalMs),
    setLocalPort: (port: number) => {
      actualPort = port;
    },
  };
}

export async function startServer(port = config.port): Promise<AppInstance> {
  const { app, db, startSimulator, setLocalPort } = createTwiggyApp();
  const stopSim = startSimulator();

  const server = http.createServer(app);
  await new Promise<void>((resolve) => {
    server.listen(port, () => resolve());
  });
  const addr = server.address();
  const boundPort = typeof addr === 'object' && addr ? addr.port : port;
  setLocalPort(boundPort);

  return {
    app,
    server,
    db,
    getBaseUrl: () => `http://127.0.0.1:${boundPort}`,
    stop: async () => {
      stopSim();
      await new Promise<void>((resolve) => server.close(() => resolve()));
    },
  };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('src', 'index.ts'));
const isBuiltMain = process.argv[1] && path.resolve(process.argv[1]).endsWith(path.join('dist', 'index.js'));

if (isMain || isBuiltMain) {
  startServer(config.port)
    .then((inst) => {
      const llm = resolveActiveLlm();
      console.log(`\n🍛 Twiggy Genie server listening at ${inst.getBaseUrl()}`);
      console.log(`   • MCP endpoint : ${inst.getBaseUrl()}/mcp (Streamable HTTP, Bearer auth)`);
      console.log(`   • Eval token   : POST ${inst.getBaseUrl()}/api/eval/token`);
      console.log(`   • LLM mode     : ${llm.provider} (${llm.model})`);
    })
    .catch((err) => {
      console.error('Failed to start Twiggy Genie:', err);
      process.exit(1);
    });
}
