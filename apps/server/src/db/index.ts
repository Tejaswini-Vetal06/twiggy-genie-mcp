import { Pool, type PoolClient, type QueryResultRow } from 'pg';
import { config } from '../config.js';

export interface TwiggyDb {
  readonly schema: string;
  query<T extends QueryResultRow = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  queryOne<T extends QueryResultRow = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  execute(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
  exec(sql: string): Promise<void>;
  transaction<T>(fn: (tx: TwiggyDb) => Promise<T>): Promise<T>;
  dropSchema(): Promise<void>;
  close(): Promise<void>;
}

export interface DbConnectOptions {
  connectionString?: string;
  unpooledConnectionString?: string;
  schema?: string;
}

const VALID_SCHEMA_RE = /^[a-z_][a-z0-9_]{0,62}$/i;

function assertSafeSchema(schema: string): string {
  if (!VALID_SCHEMA_RE.test(schema)) {
    throw new Error(`Invalid PostgreSQL schema name: '${schema}'`);
  }
  return schema;
}

function normalizeConnectionString(connectionString: string): string {
  try {
    const parsed = new URL(connectionString);
    const mode = parsed.searchParams.get('sslmode');
    if (mode && ['require', 'prefer', 'verify-ca'].includes(mode.toLowerCase())) {
      parsed.searchParams.set('sslmode', 'verify-full');
      return parsed.toString();
    }
  } catch {
    // Keep original if non-standard URI
  }
  return connectionString;
}

function resolveSslConfig(connectionString: string): false | { rejectUnauthorized: boolean } | undefined {
  const lower = connectionString.toLowerCase();
  if (lower.includes('sslmode=disable')) return false;
  if (
    lower.includes('neon.tech') ||
    lower.includes('sslmode=require') ||
    lower.includes('sslmode=verify-full') ||
    lower.includes('sslmode=verify-ca') ||
    lower.includes('sslmode=prefer') ||
    (process.env.PGSSLMODE ?? '').toLowerCase() === 'require'
  ) {
    return { rejectUnauthorized: true };
  }
  return undefined;
}

function createClientWrapper(client: PoolClient, schema: string): TwiggyDb {
  const txDb: TwiggyDb = {
    schema,
    async query<T extends QueryResultRow = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const res = await client.query<T>(sql, params);
      return res.rows;
    },
    async queryOne<T extends QueryResultRow = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<T | undefined> {
      const res = await client.query<T>(sql, params);
      return res.rows[0];
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      const res = await client.query(sql, params);
      return { rowCount: res.rowCount ?? 0 };
    },
    async exec(sql: string): Promise<void> {
      await client.query(sql);
    },
    async transaction<T>(fn: (tx: TwiggyDb) => Promise<T>): Promise<T> {
      // Already inside a transaction on this PoolClient
      return fn(txDb);
    },
    async dropSchema(): Promise<void> {
      if (schema !== 'public') {
        await client.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      }
    },
    async close(): Promise<void> {
      // Managed by outer transaction
    },
  };
  return txDb;
}

function isTransientPgError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const e = err as { code?: string; message?: string };
  const code = String(e.code ?? '').toUpperCase();
  const msg = String(e.message ?? '');
  return (
    code === 'ENOTFOUND' ||
    code === 'EAI_AGAIN' ||
    code === 'ECONNRESET' ||
    code === 'ETIMEDOUT' ||
    code === 'EPIPE' ||
    code === '57P01' ||
    /Connection terminated|connection timeout|getaddrinfo ENOTFOUND|timeout expired/i.test(msg)
  );
}

async function retryTransient<T>(fn: () => Promise<T>, maxAttempts = 3): Promise<T> {
  let lastErr: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts && isTransientPgError(err)) {
        await new Promise((r) => setTimeout(r, 150 * attempt * attempt));
        continue;
      }
      throw err;
    }
  }
  throw lastErr;
}

function createPoolWrapper(pool: Pool, schema: string): TwiggyDb {
  const setPathPrefix = schema !== 'public' ? `SET search_path TO "${schema}", public` : null;

  async function withClient<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    return retryTransient(async () => {
      const client = await pool.connect();
      let clientErr: Error | null = null;
      const onError = (err: Error) => {
        clientErr = err;
      };
      client.on('error', onError);
      try {
        if (setPathPrefix) {
          await client.query(setPathPrefix);
        }
        return await fn(client);
      } catch (err) {
        if (isTransientPgError(err)) {
          clientErr = err instanceof Error ? err : new Error(String(err));
        }
        throw err;
      } finally {
        client.off('error', onError);
        // Pass true/Error to destroy broken TCP sockets instead of returning them to the pool
        client.release(clientErr ?? undefined);
      }
    });
  }

  return {
    schema,
    async query<T extends QueryResultRow = Record<string, unknown>>(sql: string, params: unknown[] = []): Promise<T[]> {
      return withClient(async (client) => {
        const res = await client.query<T>(sql, params);
        return res.rows;
      });
    },
    async queryOne<T extends QueryResultRow = Record<string, unknown>>(
      sql: string,
      params: unknown[] = [],
    ): Promise<T | undefined> {
      return withClient(async (client) => {
        const res = await client.query<T>(sql, params);
        return res.rows[0];
      });
    },
    async execute(sql: string, params: unknown[] = []): Promise<{ rowCount: number }> {
      return withClient(async (client) => {
        const res = await client.query(sql, params);
        return { rowCount: res.rowCount ?? 0 };
      });
    },
    async exec(sql: string): Promise<void> {
      return withClient(async (client) => {
        await client.query(sql);
      });
    },
    async transaction<T>(fn: (tx: TwiggyDb) => Promise<T>): Promise<T> {
      return withClient(async (client) => {
        await client.query('BEGIN');
        try {
          const result = await fn(createClientWrapper(client, schema));
          await client.query('COMMIT');
          return result;
        } catch (err) {
          try {
            await client.query('ROLLBACK');
          } catch {
            // Ignore secondary rollback error
          }
          throw err;
        }
      });
    },
    async dropSchema(): Promise<void> {
      if (schema !== 'public') {
        await pool.query(`DROP SCHEMA IF EXISTS "${schema}" CASCADE`);
      }
    },
    async close(): Promise<void> {
      await pool.end();
    },
  };
}

let dbInstance: TwiggyDb | null = null;

export async function getDb(options?: DbConnectOptions): Promise<TwiggyDb> {
  const isDefault = !options?.connectionString && !options?.unpooledConnectionString && !options?.schema;
  if (dbInstance && isDefault) return dbInstance;

  const pooledUrl = (options?.connectionString ?? process.env.DATABASE_URL ?? config.databaseUrl).trim();
  const unpooledUrl = (
    options?.unpooledConnectionString ??
    process.env.DATABASE_URL_UNPOOLED ??
    config.databaseUrlUnpooled ??
    pooledUrl
  ).trim();

  if (!pooledUrl && !unpooledUrl) {
    throw new Error(
      'Missing DATABASE_URL. Configure your Neon PostgreSQL connection string in .env (or run `neon deploy` to pull DATABASE_URL and DATABASE_URL_UNPOOLED).',
    );
  }

  const schema = assertSafeSchema(options?.schema ?? config.databaseSchema ?? 'public');

  // Per Neon Postgres best practices:
  // - Use direct/unpooled connection (DATABASE_URL_UNPOOLED) for DDL migrations and session-scoped `SET search_path` (isolated test schemas).
  // - Use pooled connection (DATABASE_URL, -pooler) for normal application query traffic on the default `public` schema.
  const migrationUrl = normalizeConnectionString(unpooledUrl || pooledUrl);
  const runtimeUrl = normalizeConnectionString(schema !== 'public' ? migrationUrl : pooledUrl || unpooledUrl);

  // Run idempotent DDL schema init over direct/unpooled connection so PgBouncer transaction pooling never interferes.
  const migrationPool = new Pool({
    connectionString: migrationUrl,
    ssl: resolveSslConfig(migrationUrl),
    max: 1,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 30_000,
  });
  migrationPool.on('error', (err) => {
    console.warn('[twiggy-pg] Migration pool client error (auto-recovering):', err.message);
  });
  try {
    const migrationDb = createPoolWrapper(migrationPool, schema);
    if (schema !== 'public') {
      await createPoolWrapper(migrationPool, 'public').exec(`CREATE SCHEMA IF NOT EXISTS "${schema}"`);
    }
    await initSchema(migrationDb);
  } finally {
    await migrationPool.end();
  }

  const pool = new Pool({
    connectionString: runtimeUrl,
    ssl: resolveSslConfig(runtimeUrl),
    max: isDefault ? 10 : 5,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 30_000,
  });
  // Prevent unhandled 'error' crashes when Neon serverless scale-to-zero closes idle sockets (ECONNRESET)
  pool.on('error', (err) => {
    console.warn('[twiggy-pg] Idle pool client error (auto-recovering):', err.message);
  });

  const db = createPoolWrapper(pool, schema);

  if (isDefault) dbInstance = db;
  return db;
}

export async function closeDb(): Promise<void> {
  if (dbInstance) {
    const target = dbInstance;
    dbInstance = null;
    await target.close();
  }
}

export async function initSchema(db: TwiggyDb): Promise<void> {
  await db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      address TEXT NOT NULL,
      city TEXT NOT NULL,
      lat DOUBLE PRECISION NOT NULL,
      lng DOUBLE PRECISION NOT NULL,
      diet TEXT NOT NULL CHECK (diet IN ('veg','jain','eggetarian','nonveg')),
      allergens_json TEXT NOT NULL DEFAULT '[]',
      budget INTEGER NOT NULL DEFAULT 500,
      is_eval BOOLEAN NOT NULL DEFAULT FALSE,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS api_tokens (
      token_hash TEXT PRIMARY KEY,
      token_prefix TEXT NOT NULL,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      label TEXT NOT NULL DEFAULT 'default',
      created_at TEXT NOT NULL,
      revoked_at TEXT
    );

    CREATE INDEX IF NOT EXISTS idx_api_tokens_user ON api_tokens(user_id);

    CREATE TABLE IF NOT EXISTS restaurants (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      cuisine TEXT NOT NULL,
      description TEXT NOT NULL,
      lat DOUBLE PRECISION NOT NULL,
      lng DOUBLE PRECISION NOT NULL,
      rating DOUBLE PRECISION NOT NULL,
      open_hours TEXT NOT NULL,
      is_open BOOLEAN NOT NULL,
      price_band INTEGER NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_restaurants_city ON restaurants(city);
    CREATE INDEX IF NOT EXISTS idx_restaurants_cuisine ON restaurants(cuisine);

    CREATE TABLE IF NOT EXISTS dishes (
      id TEXT PRIMARY KEY,
      restaurant_id TEXT NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      veg_type TEXT NOT NULL CHECK (veg_type IN ('veg','egg','nonveg')),
      jain_friendly BOOLEAN NOT NULL DEFAULT FALSE,
      spice_level INTEGER NOT NULL DEFAULT 0,
      allergens_json TEXT NOT NULL DEFAULT '[]',
      price INTEGER NOT NULL,
      prep_minutes INTEGER NOT NULL,
      rating DOUBLE PRECISION NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_dishes_restaurant ON dishes(restaurant_id);
    CREATE INDEX IF NOT EXISTS idx_dishes_veg ON dishes(veg_type);

    CREATE TABLE IF NOT EXISTS cart_items (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      notes TEXT,
      updated_at TEXT NOT NULL,
      PRIMARY KEY (user_id, dish_id)
    );

    CREATE TABLE IF NOT EXISTS order_confirmations (
      confirmation_id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      cart_hash TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL,
      gst INTEGER NOT NULL,
      total INTEGER NOT NULL,
      delivery_address TEXT NOT NULL,
      requires_high_value BOOLEAN NOT NULL DEFAULT FALSE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_confirmations_user ON order_confirmations(user_id);

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('PLACED','ACCEPTED','PREPARING','OUT_FOR_DELIVERY','DELIVERED','CANCELLED')),
      items_json TEXT NOT NULL,
      subtotal INTEGER NOT NULL,
      delivery_fee INTEGER NOT NULL,
      gst INTEGER NOT NULL,
      total INTEGER NOT NULL,
      estimated_eta_minutes INTEGER NOT NULL,
      delivery_address TEXT NOT NULL,
      restaurant_names_json TEXT NOT NULL,
      timeline_json TEXT NOT NULL,
      high_value_confirmed BOOLEAN NOT NULL DEFAULT FALSE,
      cancel_reason TEXT,
      group_code TEXT,
      payment_method TEXT NOT NULL DEFAULT 'COD',
      payment_status TEXT NOT NULL DEFAULT 'COD_PENDING',
      payment_proof_name TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
    CREATE INDEX IF NOT EXISTS idx_orders_status ON orders(status);

    CREATE TABLE IF NOT EXISTS chat_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      messages_json TEXT NOT NULL DEFAULT '[]',
      state_json TEXT NOT NULL DEFAULT '{}',
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id);

    CREATE TABLE IF NOT EXISTS group_orders (
      code TEXT PRIMARY KEY,
      host_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      city TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('OPEN','CHECKED_OUT','CANCELLED')) DEFAULT 'OPEN',
      order_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS group_order_items (
      id TEXT PRIMARY KEY,
      group_code TEXT NOT NULL REFERENCES group_orders(code) ON DELETE CASCADE,
      participant_name TEXT NOT NULL,
      participant_user_id TEXT,
      dish_id TEXT NOT NULL REFERENCES dishes(id) ON DELETE CASCADE,
      quantity INTEGER NOT NULL CHECK (quantity > 0),
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_group_items_code ON group_order_items(group_code);

    CREATE TABLE IF NOT EXISTS referrals (
      id TEXT PRIMARY KEY,
      referrer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      referred_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      referral_code TEXT NOT NULL,
      reward_amount INTEGER NOT NULL DEFAULT 100,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_referrals_referrer ON referrals(referrer_user_id);

    CREATE TABLE IF NOT EXISTS user_coupons (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      discount_type TEXT NOT NULL CHECK (discount_type IN ('FLAT','PERCENT','FREE_DELIVERY')),
      discount_value INTEGER NOT NULL,
      max_discount INTEGER NOT NULL,
      min_order INTEGER NOT NULL DEFAULT 150,
      source TEXT NOT NULL,
      source_order_id TEXT,
      used_order_id TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_user_coupons_user ON user_coupons(user_id);

    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'COD';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_status TEXT NOT NULL DEFAULT 'COD_PENDING';
    ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_proof_name TEXT;
  `);
}

export async function withTransaction<T>(db: TwiggyDb, fn: (tx: TwiggyDb) => Promise<T>): Promise<T> {
  return db.transaction(fn);
}
