import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { SUPPORTED_CITIES } from '@twiggy/shared';
import { resolveActiveLlm } from './agent/llm.js';
import { config } from './config.js';
import { getDb, type TwiggyDb } from './db/index.js';
import { seedDatabase } from './db/seed.js';
import { registerMcpEndpoint } from './mcp/server.js';
import { createAuthRouter } from './routes/auth.js';
import { createChatRouter } from './routes/chat.js';
import { createCommerceRouter } from './routes/commerce.js';
import { createEvalRouter } from './routes/eval.js';
import { createGroupOrdersRouter } from './routes/groupOrders.js';
import { createRewardsRouter } from './routes/rewards.js';
import { createSuggestionsRouter } from './routes/suggestions.js';
import { startOrderSimulator } from './services/commerce.js';

export interface AppInstance {
  app: express.Express;
  server: http.Server;
  db: TwiggyDb;
  stop: () => Promise<void>;
  getBaseUrl: () => string;
}

export async function createTwiggyApp(options?: {
  connectionString?: string;
  schema?: string;
  simIntervalMs?: number;
}): Promise<{ app: express.Express; db: TwiggyDb; startSimulator: () => () => void; setLocalPort: (port: number) => void }> {
  const db = await getDb({
    connectionString: options?.connectionString,
    schema: options?.schema,
  });
  const seedInfo = await seedDatabase(db, false);
  if (!seedInfo.skipped) {
    console.log(`[twiggy] Seeded PostgreSQL (schema=${db.schema}): ${seedInfo.restaurants} restaurants & ${seedInfo.dishes} dishes.`);
  }

  let actualPort = config.port;
  const app = express();

  app.use(cors({ origin: true, credentials: true }));
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', async (_req, res) => {
    try {
      const llm = resolveActiveLlm();
      const restaurantsRow = await db.queryOne<{ c: number }>(`SELECT COUNT(*)::int AS c FROM restaurants`);
      const dishesRow = await db.queryOne<{ c: number }>(`SELECT COUNT(*)::int AS c FROM dishes`);
      res.json({
        ok: true,
        service: 'twiggy-genie-mcp',
        database: 'postgresql',
        neonBranch: config.neonBranch ?? null,
        schema: db.schema,
        restaurants: Number(restaurantsRow?.c ?? 0),
        dishes: Number(dishesRow?.c ?? 0),
        cities: Object.values(SUPPORTED_CITIES).map((c) => c.name),
        mcpEndpoint: '/mcp',
        llm: { provider: llm.provider, model: llm.model },
        time: new Date().toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        database: 'postgresql',
        error: err instanceof Error ? err.message : 'Database health check failed',
      });
    }
  });

  // Public metadata for UI city/filter selectors
  app.get('/api/meta', async (_req, res) => {
    try {
      const cuisines = (await db.query<{ cuisine: string }>(`SELECT DISTINCT cuisine FROM restaurants ORDER BY cuisine`)).map(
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
    } catch (err) {
      res.status(500).json({ error: 'META_ERROR', message: err instanceof Error ? err.message : 'Failed' });
    }
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/eval', createEvalRouter(db));
  app.use('/api', createCommerceRouter(db));
  app.use('/api/group-orders', createGroupOrdersRouter(db));
  app.use('/api/rewards', createRewardsRouter(db));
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
          '/assistant',
          '/restaurants',
          '/dishes',
          '/cart',
          '/checkout',
          '/orders',
          '/favourites',
          '/rewards',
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
  const { app, db, startSimulator, setLocalPort } = await createTwiggyApp();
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
      await db.close();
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
      console.log(`   • Database     : PostgreSQL (Neon-ready, schema=${inst.db.schema})`);
      console.log(`   • MCP endpoint : ${inst.getBaseUrl()}/mcp (Streamable HTTP, Bearer auth)`);
      console.log(`   • Eval token   : POST ${inst.getBaseUrl()}/api/eval/token`);
      console.log(`   • LLM mode     : ${llm.provider} (${llm.model})`);
    })
    .catch((err) => {
      console.error('Failed to start Twiggy Genie:', err);
      process.exit(1);
    });
}
