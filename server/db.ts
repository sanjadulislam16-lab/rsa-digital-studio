import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync as NodeDatabaseSync } from 'node:sqlite';
import pg from 'pg';
import {
  MIGRATION_TABLE_ORDER,
  SERIAL_ID_TABLES,
  appendReturningIdIfNeeded,
  convertQuestionMarksToDollarParams,
  getSafePostgresErrorHint,
  normalizePostgresUrl,
} from './db-dialect.ts';
import {
  calculateProjectDistribution,
  getExpensesForOrder,
  getPaidIncomeForOrder,
  hasOrderFinancialBasisChanged,
} from '../src/lib/finance.ts';
import type { DistributionShare, WebsiteSettings } from '../src/types/studio.ts';

const { Pool } = pg;

type SQLInputValue = null | number | bigint | string | Uint8Array;

export interface DbExecutor {
  get<T = Record<string, any>>(sql: string, params?: unknown[]): Promise<T | undefined>;
  all<T = Record<string, any>>(sql: string, params?: unknown[]): Promise<T[]>;
  run(sql: string, params?: unknown[]): Promise<{ changes: number }>;
  insert(sql: string, params?: unknown[]): Promise<number>;
}

export interface DatabaseClient extends DbExecutor {
  transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T>;
}

const dataDir = process.env.VERCEL
  ? path.join('/tmp', 'rsa-digital-studio-data')
  : path.resolve(process.cwd(), 'data');

const sqliteDbPath = path.join(dataDir, 'rsa_studio.db');
const PG_CANDIDATE_PRIORITY = [
  'SUPABASE_DB_URL',
  'SUPABASE_POSTGRES_URL_NON_POOLING',
  'SUPABASE_POSTGRES_URL',
  'POSTGRES_URL_NON_POOLING',
  'POSTGRES_URL',
  'POSTGRES_PRISMA_URL',
  'DATABASE_URL',
  'DATABASE_URL_UNPOOLED',
  'STORAGE_POSTGRES_URL',
  'STORAGE_URL_NON_POOLING',
  'STORAGE_DATABASE_URL',
  'STORAGE_URL',
];

function resolvePgConnectionFromEnv() {
  const dynamicKeys = Object.keys(process.env).filter(
    (k) =>
      !PG_CANDIDATE_PRIORITY.includes(k) &&
      /(SUPABASE_DB_URL|POSTGRES_URL|POSTGRES_PRISMA_URL|POSTGRES_URL_NON_POOLING|DATABASE_URL)$/i.test(
        k
      )
  );
  const keys = [...PG_CANDIDATE_PRIORITY, ...dynamicKeys];
  let firstErrorResult: {
    envVarName: string;
    result: ReturnType<typeof normalizePostgresUrl>;
  } | null = null;

  for (const key of keys) {
    const val = process.env[key];
    if (!val || !val.trim()) continue;
    const normalized = normalizePostgresUrl(val);
    if (normalized.url) {
      return { envVarName: key, normalized };
    }
    if (!firstErrorResult) {
      firstErrorResult = { envVarName: key, result: normalized };
    }
  }

  if (firstErrorResult) {
    return { envVarName: firstErrorResult.envVarName, normalized: firstErrorResult.result };
  }
  return { envVarName: null as string | null, normalized: normalizePostgresUrl(undefined) };
}

const resolvedPg = resolvePgConnectionFromEnv();
const normalizedPg = resolvedPg.normalized;

let pgPool: pg.Pool | null = null;
let sqliteInstance: NodeDatabaseSync | null = null;
let lastPgConnectionError: string | null = null;

async function ensureSqliteInitialized(): Promise<NodeDatabaseSync> {
  if (!sqliteInstance) {
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    const { DatabaseSync } = await import('node:sqlite');
    sqliteInstance = new DatabaseSync(sqliteDbPath);
    sqliteInstance.exec('PRAGMA foreign_keys = ON;');
    sqliteInstance.exec('PRAGMA journal_mode = WAL;');
    sqliteInstance.exec('PRAGMA synchronous = NORMAL;');
    sqliteInstance.exec('PRAGMA busy_timeout = 5000;');
  }
  return sqliteInstance;
}

if (normalizedPg.url) {
  pgPool = new Pool({
    connectionString: normalizedPg.url,
    ssl: { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 15_000,
  });
  pgPool.on('error', (err) => {
    console.error('Unexpected Supabase PostgreSQL pool error:', err.message);
  });
}

export function isUsingSupabase(): boolean {
  return pgPool !== null;
}

export function isEphemeralVercelStorage(): boolean {
  return Boolean(process.env.VERCEL && !pgPool);
}

export function getPostgresConfigDiagnostic(): {
  reason: 'connected' | 'placeholder_password' | 'invalid_format' | 'supabase_rest_only' | 'missing_env';
  envVarName: string | null;
} {
  if (pgPool) {
    return { reason: 'connected', envVarName: resolvedPg.envVarName };
  }
  if (normalizedPg.reason === 'placeholder_password' || normalizedPg.reason === 'invalid_format') {
    return { reason: normalizedPg.reason, envVarName: resolvedPg.envVarName };
  }
  const restUrlKey =
    process.env.SUPABASE_URL
      ? 'SUPABASE_URL'
      : process.env.NEXT_PUBLIC_SUPABASE_URL
      ? 'NEXT_PUBLIC_SUPABASE_URL'
      : null;
  if (restUrlKey) {
    return { reason: 'supabase_rest_only', envVarName: restUrlKey };
  }
  return { reason: 'missing_env', envVarName: null };
}

export async function getOrCreatePersistentAuthSecret(): Promise<string> {
  const secretKey = 'auth_signing_secret';
  const existing = await db.get<{ value_json: string }>(
    'SELECT value_json FROM website_settings WHERE key = ?',
    [secretKey]
  );
  if (existing?.value_json) {
    try {
      const parsed = JSON.parse(existing.value_json) as { secret?: string };
      if (parsed?.secret && parsed.secret.length >= 32) {
        return parsed.secret;
      }
    } catch {
      // ignore malformed secret and regenerate safely
    }
  }
  const { randomBytes } = await import('node:crypto');
  const generated = randomBytes(32).toString('hex');
  await db.run(
    `INSERT INTO website_settings (key, value_json, updated_at)
     VALUES (?, ?, ?)
     ON CONFLICT(key) DO NOTHING`,
    [secretKey, JSON.stringify({ secret: generated }), new Date().toISOString()]
  );
  const stored = await db.get<{ value_json: string }>(
    'SELECT value_json FROM website_settings WHERE key = ?',
    [secretKey]
  );
  if (stored?.value_json) {
    try {
      const parsed = JSON.parse(stored.value_json) as { secret?: string };
      if (parsed?.secret && parsed.secret.length >= 32) {
        return parsed.secret;
      }
    } catch {
      // fallback to generated
    }
  }
  return generated;
}

function normalizeSqlParams(params: unknown[] = []): SQLInputValue[] {
  return params.map((p) => {
    if (p === undefined || p === null) return null;
    if (typeof p === 'boolean') return p ? 1 : 0;
    if (typeof p === 'number' || typeof p === 'string' || typeof p === 'bigint') return p;
    if (p instanceof Uint8Array) return p;
    return String(p);
  });
}

function createPgExecutor(queryable: pg.Pool | pg.PoolClient): DbExecutor {
  return {
    async get<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      const pgSql = convertQuestionMarksToDollarParams(sql);
      const result = await queryable.query(pgSql, normalizeSqlParams(params));
      return result.rows[0] as T | undefined;
    },
    async all<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
      const pgSql = convertQuestionMarksToDollarParams(sql);
      const result = await queryable.query(pgSql, normalizeSqlParams(params));
      return result.rows as T[];
    },
    async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const pgSql = convertQuestionMarksToDollarParams(sql);
      const result = await queryable.query(pgSql, normalizeSqlParams(params));
      return { changes: result.rowCount ?? 0 };
    },
    async insert(sql: string, params: unknown[] = []): Promise<number> {
      const pgSql = appendReturningIdIfNeeded(convertQuestionMarksToDollarParams(sql));
      const result = await queryable.query(pgSql, normalizeSqlParams(params));
      return Number(result.rows[0]?.id ?? 0);
    },
  };
}

function createSqliteExecutor(sqlite: NodeDatabaseSync): DbExecutor {
  return {
    async get<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
      return sqlite.prepare(sql).get(...normalizeSqlParams(params)) as T | undefined;
    },
    async all<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
      return sqlite.prepare(sql).all(...normalizeSqlParams(params)) as T[];
    },
    async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
      const res = sqlite.prepare(sql).run(...normalizeSqlParams(params));
      return { changes: Number(res.changes ?? 0) };
    },
    async insert(sql: string, params: unknown[] = []): Promise<number> {
      const res = sqlite.prepare(sql).run(...normalizeSqlParams(params));
      return Number(res.lastInsertRowid ?? 0);
    },
  };
}

// Serialize SQLite transactions across async await boundaries
let sqliteTxChain: Promise<unknown> = Promise.resolve();

export const db: DatabaseClient = {
  async get<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T | undefined> {
    if (pgPool) return createPgExecutor(pgPool).get<T>(sql, params);
    const sqlite = await ensureSqliteInitialized();
    return createSqliteExecutor(sqlite).get<T>(sql, params);
  },
  async all<T = Record<string, any>>(sql: string, params: unknown[] = []): Promise<T[]> {
    if (pgPool) return createPgExecutor(pgPool).all<T>(sql, params);
    const sqlite = await ensureSqliteInitialized();
    return createSqliteExecutor(sqlite).all<T>(sql, params);
  },
  async run(sql: string, params: unknown[] = []): Promise<{ changes: number }> {
    if (pgPool) return createPgExecutor(pgPool).run(sql, params);
    const sqlite = await ensureSqliteInitialized();
    return createSqliteExecutor(sqlite).run(sql, params);
  },
  async insert(sql: string, params: unknown[] = []): Promise<number> {
    if (pgPool) return createPgExecutor(pgPool).insert(sql, params);
    const sqlite = await ensureSqliteInitialized();
    return createSqliteExecutor(sqlite).insert(sql, params);
  },
  async transaction<T>(fn: (tx: DbExecutor) => Promise<T>): Promise<T> {
    if (pgPool) {
      const client = await pgPool.connect();
      const txExecutor = createPgExecutor(client);
      try {
        await client.query('BEGIN');
        const res = await fn(txExecutor);
        await client.query('COMMIT');
        return res;
      } catch (err) {
        try {
          await client.query('ROLLBACK');
        } catch {
          // Ignore rollback failure on dropped connection
        }
        throw err;
      } finally {
        client.release();
      }
    }

    const runInSqliteTx = async (): Promise<T> => {
      const sqlite = await ensureSqliteInitialized();
      const txExecutor = createSqliteExecutor(sqlite);
      sqlite.exec('BEGIN');
      try {
        const res = await fn(txExecutor);
        sqlite.exec('COMMIT');
        return res;
      } catch (err) {
        try {
          sqlite.exec('ROLLBACK');
        } catch {
          // Ignore rollback failure
        }
        throw err;
      }
    };

    const next = sqliteTxChain.then(runInSqliteTx, runInSqliteTx);
    sqliteTxChain = next.catch(() => undefined);
    return next;
  },
};

const POSTGRES_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS team_members (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    designation TEXT NOT NULL,
    bio TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    whatsapp TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL DEFAULT '',
    joining_date TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    profile_image TEXT NOT NULL DEFAULT '',
    skills_json TEXT NOT NULL DEFAULT '[]',
    social_links_json TEXT NOT NULL DEFAULT '{}',
    display_order INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    team_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS services (
    id SERIAL PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    features_json TEXT NOT NULL DEFAULT '[]',
    accent_color TEXT NOT NULL DEFAULT '#386BFF',
    image_url TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS portfolio_projects (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    thumbnail TEXT NOT NULL DEFAULT '',
    media_json TEXT NOT NULL DEFAULT '[]',
    video_url TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    completion_date TEXT NOT NULL DEFAULT '',
    tools_json TEXT NOT NULL DEFAULT '[]',
    live_url TEXT NOT NULL DEFAULT '',
    is_published INTEGER NOT NULL DEFAULT 1,
    is_featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS testimonials (
    id SERIAL PRIMARY KEY,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL DEFAULT '',
    client_phone TEXT NOT NULL DEFAULT '',
    company TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT '',
    feedback TEXT NOT NULL,
    project_category TEXT NOT NULL DEFAULT '',
    profile_image TEXT NOT NULL DEFAULT '',
    is_approved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS clients (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    whatsapp TEXT NOT NULL DEFAULT '',
    company_name TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS client_inquiries (
    id SERIAL PRIMARY KEY,
    inquiry_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    company_name TEXT NOT NULL DEFAULT '',
    required_service TEXT NOT NULL,
    project_description TEXT NOT NULL,
    preferred_date TEXT NOT NULL DEFAULT '',
    preferred_time TEXT NOT NULL DEFAULT '',
    contact_method TEXT NOT NULL,
    additional_notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'New',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS meetings (
    id SERIAL PRIMARY KEY,
    inquiry_id INTEGER REFERENCES client_inquiries(id) ON DELETE SET NULL,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    requested_date TEXT NOT NULL DEFAULT '',
    requested_time TEXT NOT NULL DEFAULT '',
    confirmed_date TEXT NOT NULL DEFAULT '',
    confirmed_time TEXT NOT NULL DEFAULT '',
    suggested_date TEXT NOT NULL DEFAULT '',
    suggested_time TEXT NOT NULL DEFAULT '',
    meet_link TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Requested',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id SERIAL PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    inquiry_id INTEGER REFERENCES client_inquiries(id) ON DELETE SET NULL,
    service_category TEXT NOT NULL,
    project_name TEXT NOT NULL,
    project_description TEXT NOT NULL DEFAULT '',
    order_date TEXT NOT NULL,
    delivery_date TEXT NOT NULL DEFAULT '',
    agreed_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    assigned_members_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'New',
    internal_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    assigned_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
    deadline TEXT NOT NULL DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'Medium',
    status TEXT NOT NULL DEFAULT 'To Do',
    internal_notes TEXT NOT NULL DEFAULT '',
    attachments_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS income_transactions (
    id SERIAL PRIMARY KEY,
    transaction_code TEXT NOT NULL UNIQUE,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    amount DOUBLE PRECISION NOT NULL,
    payment_method TEXT NOT NULL,
    transaction_date TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'Paid',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    expense_code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    amount DOUBLE PRECISION NOT NULL,
    expense_date TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    description TEXT NOT NULL DEFAULT '',
    receipt_name TEXT NOT NULL DEFAULT '',
    receipt_data_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS default_distribution_rules (
    id SERIAL PRIMARY KEY,
    member_id INTEGER NOT NULL UNIQUE REFERENCES team_members(id) ON DELETE CASCADE,
    percentage DOUBLE PRECISION NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS project_distribution_rules (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    mode TEXT NOT NULL DEFAULT 'default',
    shares_json TEXT NOT NULL DEFAULT '[]',
    needs_review INTEGER NOT NULL DEFAULT 0,
    finalized_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS team_earnings (
    id SERIAL PRIMARY KEY,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
    percentage DOUBLE PRECISION NOT NULL,
    earned_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    net_profit_basis DOUBLE PRECISION NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Provisional',
    calculated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
    UNIQUE(order_id, member_id)
  );

  CREATE TABLE IF NOT EXISTS team_payouts (
    id SERIAL PRIMARY KEY,
    payout_code TEXT NOT NULL UNIQUE,
    member_id INTEGER NOT NULL REFERENCES team_members(id) ON DELETE RESTRICT,
    order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    amount DOUBLE PRECISION NOT NULL,
    payment_method TEXT NOT NULL,
    payout_date TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS website_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_email TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS visitor_logs (
    id SERIAL PRIMARY KEY,
    session_key TEXT NOT NULL DEFAULT '',
    full_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    company_name TEXT NOT NULL DEFAULT '',
    visitor_type TEXT NOT NULL DEFAULT 'Website Visitor',
    source_page TEXT NOT NULL DEFAULT '/',
    referrer TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    device_type TEXT NOT NULL DEFAULT '',
    browser_info TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    visit_count INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT '',
    first_visited_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
    last_visited_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS employee_visit_logs (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    team_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
    employee_name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT '',
    visit_source TEXT NOT NULL DEFAULT 'Admin Portal',
    visited_section TEXT NOT NULL DEFAULT 'overview',
    ip_address TEXT NOT NULL DEFAULT '',
    device_info TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    visited_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE TABLE IF NOT EXISTS media_assets (
    id SERIAL PRIMARY KEY,
    file_name TEXT NOT NULL UNIQUE,
    original_name TEXT NOT NULL DEFAULT '',
    media_kind TEXT NOT NULL DEFAULT 'image',
    mime_type TEXT NOT NULL DEFAULT '',
    file_size INTEGER NOT NULL DEFAULT 0,
    url TEXT NOT NULL,
    uploaded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    uploaded_by_email TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (to_char(NOW() AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
  );

  CREATE INDEX IF NOT EXISTS idx_users_team_member_id ON users(team_member_id);
  CREATE INDEX IF NOT EXISTS idx_meetings_inquiry_id ON meetings(inquiry_id);
  CREATE INDEX IF NOT EXISTS idx_orders_client_id ON orders(client_id);
  CREATE INDEX IF NOT EXISTS idx_orders_inquiry_id ON orders(inquiry_id);
  CREATE INDEX IF NOT EXISTS idx_tasks_order_id ON tasks(order_id);
  CREATE INDEX IF NOT EXISTS idx_tasks_assigned_member_id ON tasks(assigned_member_id);
  CREATE INDEX IF NOT EXISTS idx_income_transactions_order_id ON income_transactions(order_id);
  CREATE INDEX IF NOT EXISTS idx_income_transactions_client_id ON income_transactions(client_id);
  CREATE INDEX IF NOT EXISTS idx_expenses_order_id ON expenses(order_id);
  CREATE INDEX IF NOT EXISTS idx_team_earnings_order_id ON team_earnings(order_id);
  CREATE INDEX IF NOT EXISTS idx_team_earnings_member_id ON team_earnings(member_id);
  CREATE INDEX IF NOT EXISTS idx_team_payouts_member_id ON team_payouts(member_id);
  CREATE INDEX IF NOT EXISTS idx_team_payouts_order_id ON team_payouts(order_id);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
  CREATE INDEX IF NOT EXISTS idx_visitor_logs_email ON visitor_logs(email);
  CREATE INDEX IF NOT EXISTS idx_visitor_logs_last_visited ON visitor_logs(last_visited_at);
  CREATE INDEX IF NOT EXISTS idx_employee_visit_logs_email ON employee_visit_logs(email);
  CREATE INDEX IF NOT EXISTS idx_employee_visit_logs_member_id ON employee_visit_logs(team_member_id);
  CREATE INDEX IF NOT EXISTS idx_employee_visit_logs_visited_at ON employee_visit_logs(visited_at);
  CREATE INDEX IF NOT EXISTS idx_media_assets_created_at ON media_assets(created_at);
`;

const SQLITE_SCHEMA_SQL = `
  CREATE TABLE IF NOT EXISTS team_members (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    designation TEXT NOT NULL,
    bio TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    whatsapp TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL DEFAULT '',
    joining_date TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    profile_image TEXT NOT NULL DEFAULT '',
    skills_json TEXT NOT NULL DEFAULT '[]',
    social_links_json TEXT NOT NULL DEFAULT '{}',
    display_order INTEGER NOT NULL DEFAULT 1,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    phone TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL,
    team_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS services (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    slug TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    tagline TEXT NOT NULL,
    description TEXT NOT NULL,
    features_json TEXT NOT NULL DEFAULT '[]',
    accent_color TEXT NOT NULL DEFAULT '#386BFF',
    image_url TEXT NOT NULL DEFAULT '',
    display_order INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS portfolio_projects (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    thumbnail TEXT NOT NULL DEFAULT '',
    media_json TEXT NOT NULL DEFAULT '[]',
    video_url TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL,
    completion_date TEXT NOT NULL DEFAULT '',
    tools_json TEXT NOT NULL DEFAULT '[]',
    live_url TEXT NOT NULL DEFAULT '',
    is_published INTEGER NOT NULL DEFAULT 1,
    is_featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS testimonials (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL DEFAULT '',
    client_phone TEXT NOT NULL DEFAULT '',
    company TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT '',
    feedback TEXT NOT NULL,
    project_category TEXT NOT NULL DEFAULT '',
    profile_image TEXT NOT NULL DEFAULT '',
    is_approved INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    whatsapp TEXT NOT NULL DEFAULT '',
    company_name TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS client_inquiries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inquiry_code TEXT NOT NULL UNIQUE,
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    whatsapp TEXT NOT NULL,
    company_name TEXT NOT NULL DEFAULT '',
    required_service TEXT NOT NULL,
    project_description TEXT NOT NULL,
    preferred_date TEXT NOT NULL DEFAULT '',
    preferred_time TEXT NOT NULL DEFAULT '',
    contact_method TEXT NOT NULL,
    additional_notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'New',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS meetings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    inquiry_id INTEGER REFERENCES client_inquiries(id) ON DELETE SET NULL,
    client_name TEXT NOT NULL,
    client_email TEXT NOT NULL,
    requested_date TEXT NOT NULL DEFAULT '',
    requested_time TEXT NOT NULL DEFAULT '',
    confirmed_date TEXT NOT NULL DEFAULT '',
    confirmed_time TEXT NOT NULL DEFAULT '',
    suggested_date TEXT NOT NULL DEFAULT '',
    suggested_time TEXT NOT NULL DEFAULT '',
    meet_link TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'Requested',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_number TEXT NOT NULL UNIQUE,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    inquiry_id INTEGER REFERENCES client_inquiries(id) ON DELETE SET NULL,
    service_category TEXT NOT NULL,
    project_name TEXT NOT NULL,
    project_description TEXT NOT NULL DEFAULT '',
    order_date TEXT NOT NULL,
    delivery_date TEXT NOT NULL DEFAULT '',
    agreed_amount REAL NOT NULL DEFAULT 0,
    assigned_members_json TEXT NOT NULL DEFAULT '[]',
    status TEXT NOT NULL DEFAULT 'New',
    internal_notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS tasks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    assigned_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
    deadline TEXT NOT NULL DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'Medium',
    status TEXT NOT NULL DEFAULT 'To Do',
    internal_notes TEXT NOT NULL DEFAULT '',
    attachments_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS income_transactions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    transaction_code TEXT NOT NULL UNIQUE,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    client_id INTEGER NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    amount REAL NOT NULL,
    payment_method TEXT NOT NULL,
    transaction_date TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'Paid',
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS expenses (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    expense_code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    amount REAL NOT NULL,
    expense_date TEXT NOT NULL,
    payment_method TEXT NOT NULL,
    order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    description TEXT NOT NULL DEFAULT '',
    receipt_name TEXT NOT NULL DEFAULT '',
    receipt_data_url TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS default_distribution_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    member_id INTEGER NOT NULL UNIQUE REFERENCES team_members(id) ON DELETE CASCADE,
    percentage REAL NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS project_distribution_rules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL UNIQUE REFERENCES orders(id) ON DELETE CASCADE,
    mode TEXT NOT NULL DEFAULT 'default',
    shares_json TEXT NOT NULL DEFAULT '[]',
    needs_review INTEGER NOT NULL DEFAULT 0,
    finalized_at TEXT,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS team_earnings (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    member_id INTEGER NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
    percentage REAL NOT NULL,
    earned_amount REAL NOT NULL DEFAULT 0,
    net_profit_basis DOUBLE PRECISION NOT NULL DEFAULT 0,
    status TEXT NOT NULL DEFAULT 'Provisional',
    calculated_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(order_id, member_id)
  );

  CREATE TABLE IF NOT EXISTS team_payouts (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    payout_code TEXT NOT NULL UNIQUE,
    member_id INTEGER NOT NULL REFERENCES team_members(id) ON DELETE RESTRICT,
    order_id INTEGER REFERENCES orders(id) ON DELETE SET NULL,
    amount REAL NOT NULL,
    payment_method TEXT NOT NULL,
    payout_date TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS website_settings (
    key TEXT PRIMARY KEY,
    value_json TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS audit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    actor_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    actor_email TEXT NOT NULL,
    actor_role TEXT NOT NULL,
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL,
    details_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS visitor_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    session_key TEXT NOT NULL DEFAULT '',
    full_name TEXT NOT NULL DEFAULT '',
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    company_name TEXT NOT NULL DEFAULT '',
    visitor_type TEXT NOT NULL DEFAULT 'Website Visitor',
    source_page TEXT NOT NULL DEFAULT '/',
    referrer TEXT NOT NULL DEFAULT '',
    ip_address TEXT NOT NULL DEFAULT '',
    device_type TEXT NOT NULL DEFAULT '',
    browser_info TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    visit_count INTEGER NOT NULL DEFAULT 1,
    notes TEXT NOT NULL DEFAULT '',
    first_visited_at TEXT NOT NULL DEFAULT (datetime('now')),
    last_visited_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS employee_visit_logs (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    team_member_id INTEGER REFERENCES team_members(id) ON DELETE SET NULL,
    employee_name TEXT NOT NULL,
    email TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT '',
    visit_source TEXT NOT NULL DEFAULT 'Admin Portal',
    visited_section TEXT NOT NULL DEFAULT 'overview',
    ip_address TEXT NOT NULL DEFAULT '',
    device_info TEXT NOT NULL DEFAULT '',
    notes TEXT NOT NULL DEFAULT '',
    visited_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE TABLE IF NOT EXISTS media_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    file_name TEXT NOT NULL UNIQUE,
    original_name TEXT NOT NULL DEFAULT '',
    media_kind TEXT NOT NULL DEFAULT 'image',
    mime_type TEXT NOT NULL DEFAULT '',
    file_size INTEGER NOT NULL DEFAULT 0,
    url TEXT NOT NULL,
    uploaded_by_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
    uploaded_by_email TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
  );

  CREATE INDEX IF NOT EXISTS idx_users_team_member_id ON users(team_member_id);
  CREATE INDEX IF NOT EXISTS idx_meetings_inquiry_id ON meetings(inquiry_id);
  CREATE INDEX IF NOT EXISTS idx_orders_client_id ON orders(client_id);
  CREATE INDEX IF NOT EXISTS idx_orders_inquiry_id ON orders(inquiry_id);
  CREATE INDEX IF NOT EXISTS idx_tasks_order_id ON tasks(order_id);
  CREATE INDEX IF NOT EXISTS idx_tasks_assigned_member_id ON tasks(assigned_member_id);
  CREATE INDEX IF NOT EXISTS idx_income_transactions_order_id ON income_transactions(order_id);
  CREATE INDEX IF NOT EXISTS idx_income_transactions_client_id ON income_transactions(client_id);
  CREATE INDEX IF NOT EXISTS idx_expenses_order_id ON expenses(order_id);
  CREATE INDEX IF NOT EXISTS idx_team_earnings_order_id ON team_earnings(order_id);
  CREATE INDEX IF NOT EXISTS idx_team_earnings_member_id ON team_earnings(member_id);
  CREATE INDEX IF NOT EXISTS idx_team_payouts_member_id ON team_payouts(member_id);
  CREATE INDEX IF NOT EXISTS idx_team_payouts_order_id ON team_payouts(order_id);
  CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at);
  CREATE INDEX IF NOT EXISTS idx_visitor_logs_email ON visitor_logs(email);
  CREATE INDEX IF NOT EXISTS idx_visitor_logs_last_visited ON visitor_logs(last_visited_at);
  CREATE INDEX IF NOT EXISTS idx_employee_visit_logs_email ON employee_visit_logs(email);
  CREATE INDEX IF NOT EXISTS idx_employee_visit_logs_member_id ON employee_visit_logs(team_member_id);
  CREATE INDEX IF NOT EXISTS idx_employee_visit_logs_visited_at ON employee_visit_logs(visited_at);
  CREATE INDEX IF NOT EXISTS idx_media_assets_created_at ON media_assets(created_at);
`;

const ADDITIVE_COLUMN_MIGRATIONS: Array<{
  table: string;
  column: string;
  definition: string;
}> = [
  { table: 'team_members', column: 'email', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'team_members', column: 'phone', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'team_members', column: 'whatsapp', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'team_members', column: 'department', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'team_members', column: 'joining_date', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'team_members', column: 'notes', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'users', column: 'phone', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'testimonials', column: 'client_email', definition: "TEXT NOT NULL DEFAULT ''" },
  { table: 'testimonials', column: 'client_phone', definition: "TEXT NOT NULL DEFAULT ''" },
];

async function ensureColumnMigrations(): Promise<void> {
  if (pgPool) {
    const client = await pgPool.connect();
    try {
      for (const m of ADDITIVE_COLUMN_MIGRATIONS) {
        await client.query(
          `ALTER TABLE ${m.table} ADD COLUMN IF NOT EXISTS ${m.column} ${m.definition}`
        );
      }
    } finally {
      client.release();
    }
    return;
  }

  const sqlite = await ensureSqliteInitialized();
  const tableColumnsCache = new Map<string, Set<string>>();
  for (const m of ADDITIVE_COLUMN_MIGRATIONS) {
    let cols = tableColumnsCache.get(m.table);
    if (!cols) {
      const infoRows = sqlite.prepare(`PRAGMA table_info(${m.table})`).all() as Array<{
        name: string;
      }>;
      cols = new Set(infoRows.map((r) => r.name));
      tableColumnsCache.set(m.table, cols);
    }
    if (!cols.has(m.column)) {
      sqlite.exec(`ALTER TABLE ${m.table} ADD COLUMN ${m.column} ${m.definition}`);
      cols.add(m.column);
    }
  }
}

export function getFullPostgresSchemaSql(): string {
  const rlsStatements = MIGRATION_TABLE_ORDER.map(
    (table) => `ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY;`
  ).join('\n');
  const alterStatements = ADDITIVE_COLUMN_MIGRATIONS.map(
    (m) => `ALTER TABLE ${m.table} ADD COLUMN IF NOT EXISTS ${m.column} ${m.definition};`
  ).join('\n');
  return `${POSTGRES_SCHEMA_SQL.trim()}\n\n${alterStatements}\n\n${rlsStatements}\n`;
}

export async function ensureAllTablesExist(): Promise<{
  engine: 'supabase' | 'sqlite';
  tablesCreatedOrVerified: number;
}> {
  if (pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query(POSTGRES_SCHEMA_SQL);
    } finally {
      client.release();
    }
    await ensureColumnMigrations();
    await seedInitialData();
    return { engine: 'supabase', tablesCreatedOrVerified: MIGRATION_TABLE_ORDER.length };
  }

  const sqlite = await ensureSqliteInitialized();
  sqlite.exec(SQLITE_SCHEMA_SQL);
  await ensureColumnMigrations();
  await seedInitialData();
  return { engine: 'sqlite', tablesCreatedOrVerified: MIGRATION_TABLE_ORDER.length };
}

export async function getDatabaseStatusSummary(): Promise<{
  engine: 'supabase' | 'sqlite';
  connectionNote: string;
  postgresSchemaSql: string;
  tables: Array<{ name: string; exists: boolean; rowCount: number }>;
}> {
  const engine: 'supabase' | 'sqlite' = pgPool ? 'supabase' : 'sqlite';

  let existingSet = new Set<string>();
  if (pgPool) {
    const rows = await db.all<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public'"
    );
    existingSet = new Set(rows.map((r) => r.tablename));
  } else {
    const rows = await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
    );
    existingSet = new Set(rows.map((r) => r.name));
  }

  const tables: Array<{ name: string; exists: boolean; rowCount: number }> = [];
  for (const table of MIGRATION_TABLE_ORDER) {
    const exists = existingSet.has(table);
    let rowCount = 0;
    if (exists) {
      const countRow = await db.get<{ cnt: number | string }>(
        `SELECT COUNT(*) as cnt FROM ${table}`
      );
      rowCount = Number(countRow?.cnt ?? 0);
    }
    tables.push({ name: table, exists, rowCount });
  }

  const diag = getPostgresConfigDiagnostic();
  let connectionNote =
    engine === 'supabase'
      ? `Connected to Supabase PostgreSQL (${normalizedPg.hostname || 'postgres'} via ${resolvedPg.envVarName || 'env'}).`
      : process.env.VERCEL
      ? diag.reason === 'supabase_rest_only'
        ? `Only ${diag.envVarName} is set on Vercel. Add SUPABASE_DB_URL (PostgreSQL connection string) in Vercel Environment Variables and redeploy for permanent storage.`
        : 'Running on Vercel temporary /tmp storage without a PostgreSQL connection string. Add SUPABASE_DB_URL (or connect Supabase integration) in Vercel Environment Variables and redeploy.'
      : 'Running on local persistent SQLite (data/rsa_studio.db). Configure SUPABASE_DB_URL for cloud PostgreSQL.';

  if (engine === 'sqlite') {
    if (lastPgConnectionError) {
      connectionNote = `Supabase connection fallback: ${lastPgConnectionError}`;
    } else if (normalizedPg.reason === 'placeholder_password') {
      connectionNote = `${resolvedPg.envVarName || 'SUPABASE_DB_URL'} still contains a placeholder password ([YOUR-PASSWORD]). Replace it with your real Supabase database password.`;
    } else if (normalizedPg.reason === 'invalid_format') {
      connectionNote = `${resolvedPg.envVarName || 'SUPABASE_DB_URL'} format is invalid (must start with postgresql:// or postgres://).`;
    }
  }

  return {
    engine,
    connectionNote,
    postgresSchemaSql: getFullPostgresSchemaSql(),
    tables,
  };
}

export async function initializeDatabase(): Promise<void> {
  if (pgPool) {
    let lastErr: any = null;
    let connected = false;
    for (let attempt = 1; attempt <= 3; attempt++) {
      try {
        const client = await pgPool.connect();
        try {
          await client.query(POSTGRES_SCHEMA_SQL);
        } finally {
          client.release();
        }
        connected = true;
        break;
      } catch (err: any) {
        lastErr = err;
        if (attempt < 3) {
          await new Promise((resolve) => setTimeout(resolve, 400 * attempt));
        }
      }
    }

    if (connected) {
      lastPgConnectionError = null;
      await migrateSqliteToSupabaseIfNeeded();
      console.log('Database initialized (Supabase PostgreSQL).');
    } else {
      const msg = String(lastErr?.message || lastErr || 'Unknown connection error');
      const hint = getSafePostgresErrorHint(
        { username: normalizedPg.username, hostname: normalizedPg.hostname },
        msg
      );
      lastPgConnectionError = hint;
      if (process.env.VERCEL) {
        // Never silently swap to an empty ephemeral /tmp SQLite database on Vercel when Supabase is configured,
        // as doing so causes existing accounts and saved records to appear wiped across requests.
        throw new Error(`Supabase PostgreSQL connection failed (${hint}).`);
      }
      console.error(
        `Supabase PostgreSQL connection failed (${hint}). Falling back to local SQLite so the server stays operational.`
      );
      try {
        await pgPool.end();
      } catch {
        // Ignore pool close errors
      }
      pgPool = null;
      const sqlite = await ensureSqliteInitialized();
      sqlite.exec(SQLITE_SCHEMA_SQL);
    }
  } else {
    const sqlite = await ensureSqliteInitialized();
    sqlite.exec(SQLITE_SCHEMA_SQL);
    if (normalizedPg.reason === 'placeholder_password') {
      console.warn(
        'SUPABASE_DB_URL contains a placeholder password (such as [YOUR-PASSWORD]). Using local SQLite fallback until updated.'
      );
    } else if (normalizedPg.reason === 'invalid_format') {
      console.warn(
        'SUPABASE_DB_URL is not a valid PostgreSQL connection string. Using local SQLite fallback.'
      );
    } else {
      console.log(
        'Database initialized (local SQLite fallback; configure SUPABASE_DB_URL to connect Supabase).'
      );
    }
  }

  await ensureColumnMigrations();
  await seedInitialData();
  await migrateExistingToEnglishTheme();
  await migrateDigitalServiceVisualsV2();
  await migrateContactLinksV1();
}

async function migrateSqliteToSupabaseIfNeeded(): Promise<void> {
  if (!pgPool) return;

  const migrationKey = 'migration_from_sqlite_v1';
  const alreadyMigrated = await db.get<{ key: string }>(
    'SELECT key FROM website_settings WHERE key = ?',
    [migrationKey]
  );
  if (alreadyMigrated) return;

  if (!fs.existsSync(sqliteDbPath)) {
    return;
  }

  let localSqlite: NodeDatabaseSync | null = null;
  try {
    const { DatabaseSync } = await import('node:sqlite');
    localSqlite = new DatabaseSync(sqliteDbPath, { readOnly: true });
    const existingTables = new Set(
      (
        localSqlite
          .prepare("SELECT name FROM sqlite_master WHERE type='table'")
          .all() as Array<{ name: string }>
      ).map((r) => r.name)
    );

    if (!existingTables.has('services') && !existingTables.has('team_members')) {
      return;
    }

    await db.transaction(async (tx) => {
      let migratedRows = 0;

      for (const table of MIGRATION_TABLE_ORDER) {
        if (!existingTables.has(table)) continue;
        const rows = localSqlite!.prepare(`SELECT * FROM ${table}`).all() as Array<Record<string, unknown>>;
        if (rows.length === 0) continue;

        const columns = Object.keys(rows[0]);
        const colList = columns.join(', ');
        const placeholders = columns.map(() => '?').join(', ');
        const insertSql = `INSERT INTO ${table} (${colList}) VALUES (${placeholders}) ON CONFLICT DO NOTHING`;

        for (const row of rows) {
          const values = columns.map((col) => row[col]);
          await tx.run(insertSql, values);
          migratedRows += 1;
        }
      }

      for (const table of SERIAL_ID_TABLES) {
        await tx.get(
          `SELECT setval(
            pg_get_serial_sequence('${table}', 'id'),
            COALESCE((SELECT MAX(id) FROM ${table}), 1),
            (SELECT COUNT(*) > 0 FROM ${table})
          )`
        );
      }

      await tx.run(
        `INSERT INTO website_settings (key, value_json, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO NOTHING`,
        [
          migrationKey,
          JSON.stringify({ migratedAt: new Date().toISOString(), migratedRows }),
          new Date().toISOString(),
        ]
      );

      if (migratedRows > 0) {
        console.log(`Migrated ${migratedRows} existing rows from local SQLite into Supabase PostgreSQL.`);
      }
    });
  } catch (err) {
    console.error('SQLite-to-Supabase auto-migration skipped or failed:', err);
  } finally {
    localSqlite?.close();
  }
}

export const DEFAULT_WEBSITE_SETTINGS: WebsiteSettings = {
  brandName: 'RSA Digital Studio',
  tagline: 'Ideas. Digital Solutions. Real Impact.',
  logoText: 'RSA Digital Studio',
  logoImageUrl: '',
  heroHeadline: 'Ideas into Impact.',
  heroDescription:
    'We build memorable brands, high-retention videos, and scalable digital products that move your business forward.',
  heroImageUrl: '',
  aboutIntro:
    'RSA Digital Studio is a multidisciplinary creative and software engineering agency. We partner with ambitious founders, growing brands, and enterprises to craft distinctive brand identities, modern motion content, and scalable web applications.',
  aboutMission:
    'To combine brand storytelling, performance marketing, and full-stack software engineering to deliver measurable digital growth for every partner.',
  aboutVision:
    'To become a trusted creative technology studio where refined design and durable business success meet.',
  aboutValues: [
    'Crafted Visual Clarity',
    'Transparent Financial Planning',
    'Data-Backed Execution',
    'Long-Term Growth Support',
  ],
  aboutPhilosophy:
    'Every pixel, frame, and line of code serves a clear business objective. We pair creative direction with disciplined engineering so your brand moves forward with confidence.',
  aboutImageUrl: '/src/assets/images/about_digital_team_1796813525884.jpg',
  contactEmail: 'rsa.digitalstudio@gmail.com',
  whatsappNumber: '01608474429',
  messengerUrl: 'https://www.facebook.com/share/1KzJom6dDr/?mibextid=wwXIfr',
  locationText: 'Dhaka · Serving Clients Worldwide',
  socialLinks: {
    facebook: 'https://www.facebook.com/share/1KzJom6dDr/?mibextid=wwXIfr',
    instagram: '',
    linkedin: '',
    youtube: '',
    behance: '',
  },
  footerDescription:
    'A modern creative and full-stack engineering studio dedicated to brand authority, high-converting digital campaigns, and custom web software.',
  copyrightText: '© 2026 RSA Digital Studio. All rights reserved.',
  currencySymbol: '৳',
};


const SEEDED_SERVICES_ENGLISH = [
  {
    slug: 'digital-marketing',
    title: 'Digital Marketing',
    tagline: 'Performance Campaigns & Conversion Funnels',
    description:
      'Data-driven acquisition funnels, social channel growth, and targeted paid media that convert audience attention into measurable revenue.',
    features: [
      'Meta & Google Ads Management',
      'Audience & Funnel Architecture',
      'Social Content Calendar & Reporting',
      'Campaign Strategy & Optimization',
      'Brand Promotion & Analytics',
    ],
    accentColor: '#E84388',
    imageUrl: '/src/assets/images/service_dark_digital_marketing_1797784966815.jpg',
    displayOrder: 1,
  },
  {
    slug: 'graphics-design',
    title: 'Graphics Design',
    tagline: 'Brand Identity, UI Visuals & Print Craft',
    description:
      'Cohesive visual systems, modern typography, UI/UX concepts, and promotional creatives across digital and print channels that build instant recognition.',
    features: [
      'Logo & Complete Brand Guidelines',
      'UI/UX Interface & Design Systems',
      'Social Media & Ad Creatives',
      'Packaging & Print Layouts',
      'Production Vector Source Files',
    ],
    accentColor: '#F16A4C',
    imageUrl: '/src/assets/images/service_dark_graphics_design_1797784971169.jpg',
    displayOrder: 2,
  },
  {
    slug: 'video-editing-motion',
    title: 'Video Editing',
    tagline: 'Commercial Reels, Motion Graphics & Sound',
    description:
      'Crisp commercial video edits, high-retention social reels, and custom 2D motion graphics that bring product launches and brand stories to life.',
    features: [
      'High-Retention Reels & Shorts',
      '2D Motion Graphics & Logo Reveals',
      'Color Grading & Sound Design',
      'Commercial & Brand Ad Edits',
      'Multi-Platform Master Exports',
    ],
    accentColor: '#F5A623',
    imageUrl: '/src/assets/images/service_dark_video_editing_1797784971131.jpg',
    displayOrder: 3,
  },
  {
    slug: 'full-stack-web-development',
    title: 'Full Stack Development',
    tagline: 'React, Node.js, APIs & Custom Admin Portals',
    description:
      'End-to-end engineering for business websites, e-commerce platforms, custom admin dashboards, and secure REST APIs built for speed and scale.',
    features: [
      'Custom Web Apps & Landing Pages',
      'Admin Dashboards & Database Sync',
      'Secure Authentication & REST APIs',
      'Frontend & Backend Architecture',
      'Speed, SEO & Cloud Deployment',
    ],
    accentColor: '#E84388',
    imageUrl: '/src/assets/images/service_dark_fullstack_dev_1797784968883.jpg',
    displayOrder: 4,
  },
];

async function seedInitialData(): Promise<void> {
  const existingSiteRow = await db.get<{ key: string }>(
    "SELECT key FROM website_settings WHERE key = 'site'"
  );

  if (!existingSiteRow) {
    const now = new Date().toISOString();
    await db.run(
      'INSERT INTO website_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING',
      ['site', JSON.stringify(DEFAULT_WEBSITE_SETTINGS), now]
    );
    await db.run(
      'INSERT INTO website_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING',
      ['migration_en_dark_light_v1', JSON.stringify({ seededAt: now }), now]
    );
    await db.run(
      'INSERT INTO website_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING',
      ['migration_digital_service_visuals_v2', JSON.stringify({ seededAt: now }), now]
    );
  }

  const servicesCountRow = await db.get<{ cnt: number | string }>(
    'SELECT COUNT(*) as cnt FROM services'
  );
  const servicesCount = Number(servicesCountRow?.cnt ?? 0);

  if (servicesCount === 0) {
    for (const s of SEEDED_SERVICES_ENGLISH) {
      await db.insert(
        `INSERT INTO services (slug, title, tagline, description, features_json, accent_color, image_url, display_order)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          s.slug,
          s.title,
          s.tagline,
          s.description,
          JSON.stringify(s.features),
          s.accentColor,
          s.imageUrl,
          s.displayOrder,
        ]
      );
    }
  }
}

export async function resetAllStudioData(options?: {
  resetWebsiteSettings?: boolean;
}): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.run('UPDATE users SET team_member_id = NULL');
    await tx.run('DELETE FROM employee_visit_logs');
    await tx.run('DELETE FROM visitor_logs');
    await tx.run('DELETE FROM media_assets');
    await tx.run('DELETE FROM audit_logs');
    await tx.run('DELETE FROM team_payouts');
    await tx.run('DELETE FROM team_earnings');
    await tx.run('DELETE FROM project_distribution_rules');
    await tx.run('DELETE FROM default_distribution_rules');
    await tx.run('DELETE FROM tasks');
    await tx.run('DELETE FROM income_transactions');
    await tx.run('DELETE FROM expenses');
    await tx.run('DELETE FROM orders');
    await tx.run('DELETE FROM meetings');
    await tx.run('DELETE FROM client_inquiries');
    await tx.run('DELETE FROM clients');
    await tx.run('DELETE FROM portfolio_projects');
    await tx.run('DELETE FROM testimonials');
    await tx.run('DELETE FROM team_members');

    if (options?.resetWebsiteSettings) {
      await tx.run(
        `INSERT INTO website_settings (key, value_json, updated_at)
         VALUES ('site', ?, ?)
         ON CONFLICT(key) DO UPDATE SET value_json = excluded.value_json, updated_at = excluded.updated_at`,
        [JSON.stringify(DEFAULT_WEBSITE_SETTINGS), new Date().toISOString()]
      );
    }
  });
}

async function migrateExistingToEnglishTheme(): Promise<void> {
  const migrationKey = 'migration_en_dark_light_v1';
  const alreadyMigrated = await db.get<{ value_json: string }>(
    'SELECT value_json FROM website_settings WHERE key = ?',
    [migrationKey]
  );

  if (alreadyMigrated) return;

  const hasBengali = (v: unknown) => typeof v === 'string' && /[\u0980-\u09FF]/.test(v);

  try {
    await db.transaction(async (tx) => {
      const now = new Date().toISOString();
      const existingSite = await tx.get<{ value_json: string }>(
        "SELECT value_json FROM website_settings WHERE key = 'site'"
      );

      if (existingSite) {
        let current: Partial<WebsiteSettings> = {};
        try {
          current = JSON.parse(existingSite.value_json);
        } catch {
          current = {};
        }
        const nextSite: WebsiteSettings = {
          ...DEFAULT_WEBSITE_SETTINGS,
          ...current,
          tagline: hasBengali(current.tagline) ? DEFAULT_WEBSITE_SETTINGS.tagline : current.tagline || DEFAULT_WEBSITE_SETTINGS.tagline,
          heroHeadline: hasBengali(current.heroHeadline) ? DEFAULT_WEBSITE_SETTINGS.heroHeadline : current.heroHeadline || DEFAULT_WEBSITE_SETTINGS.heroHeadline,
          heroDescription: hasBengali(current.heroDescription) ? DEFAULT_WEBSITE_SETTINGS.heroDescription : current.heroDescription || DEFAULT_WEBSITE_SETTINGS.heroDescription,
          aboutIntro: hasBengali(current.aboutIntro) ? DEFAULT_WEBSITE_SETTINGS.aboutIntro : current.aboutIntro || DEFAULT_WEBSITE_SETTINGS.aboutIntro,
          aboutMission: hasBengali(current.aboutMission) ? DEFAULT_WEBSITE_SETTINGS.aboutMission : current.aboutMission || DEFAULT_WEBSITE_SETTINGS.aboutMission,
          aboutVision: hasBengali(current.aboutVision) ? DEFAULT_WEBSITE_SETTINGS.aboutVision : current.aboutVision || DEFAULT_WEBSITE_SETTINGS.aboutVision,
          aboutValues:
            Array.isArray(current.aboutValues) &&
            current.aboutValues.length > 0 &&
            !current.aboutValues.some((v) => hasBengali(v))
              ? current.aboutValues
              : DEFAULT_WEBSITE_SETTINGS.aboutValues,
          aboutPhilosophy: hasBengali(current.aboutPhilosophy) ? DEFAULT_WEBSITE_SETTINGS.aboutPhilosophy : current.aboutPhilosophy || DEFAULT_WEBSITE_SETTINGS.aboutPhilosophy,
          locationText: hasBengali(current.locationText) ? DEFAULT_WEBSITE_SETTINGS.locationText : current.locationText || DEFAULT_WEBSITE_SETTINGS.locationText,
          footerDescription: hasBengali(current.footerDescription) ? DEFAULT_WEBSITE_SETTINGS.footerDescription : current.footerDescription || DEFAULT_WEBSITE_SETTINGS.footerDescription,
          copyrightText: hasBengali(current.copyrightText) ? DEFAULT_WEBSITE_SETTINGS.copyrightText : current.copyrightText || DEFAULT_WEBSITE_SETTINGS.copyrightText,
          heroImageUrl:
            !current.heroImageUrl || current.heroImageUrl.includes('hero_digital_services_1796813524383')
              ? ''
              : current.heroImageUrl,
        };
        await tx.run(
          "UPDATE website_settings SET value_json = ?, updated_at = ? WHERE key = 'site'",
          [JSON.stringify(nextSite), now]
        );
      } else {
        await tx.run('INSERT INTO website_settings (key, value_json, updated_at) VALUES (?, ?, ?)', [
          'site',
          JSON.stringify(DEFAULT_WEBSITE_SETTINGS),
          now,
        ]);
      }

      for (const s of SEEDED_SERVICES_ENGLISH) {
        const currentService = await tx.get<{ title: string }>(
          'SELECT title FROM services WHERE slug = ?',
          [s.slug]
        );
        if (currentService && hasBengali(currentService.title)) {
          await tx.run(
            `UPDATE services
             SET title = ?, tagline = ?, description = ?, features_json = ?, accent_color = ?, image_url = ?
             WHERE slug = ?`,
            [
              s.title,
              s.tagline,
              s.description,
              JSON.stringify(s.features),
              s.accentColor,
              s.imageUrl,
              s.slug,
            ]
          );
        }
      }

      await tx.run(
        'INSERT INTO website_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING',
        [migrationKey, JSON.stringify({ migratedAt: now }), now]
      );
    });
  } catch (err) {
    console.error('Migration to English theme failed:', err);
  }
}

async function migrateDigitalServiceVisualsV2(): Promise<void> {
  const migrationKey = 'migration_digital_service_visuals_v2';
  const alreadyMigrated = await db.get<{ key: string }>(
    'SELECT key FROM website_settings WHERE key = ?',
    [migrationKey]
  );
  if (alreadyMigrated) return;

  try {
    await db.transaction(async (tx) => {
      const now = new Date().toISOString();
      const existingSite = await tx.get<{ value_json: string }>(
        "SELECT value_json FROM website_settings WHERE key = 'site'"
      );

      if (existingSite) {
        let current: Partial<WebsiteSettings> = {};
        try {
          current = JSON.parse(existingSite.value_json);
        } catch {
          current = {};
        }
        const nextSite: WebsiteSettings = {
          ...DEFAULT_WEBSITE_SETTINGS,
          ...current,
          heroImageUrl:
            !current.heroImageUrl || current.heroImageUrl.includes('hero_agency_showcase_1796799')
              ? DEFAULT_WEBSITE_SETTINGS.heroImageUrl
              : current.heroImageUrl,
          aboutImageUrl:
            !current.aboutImageUrl || current.aboutImageUrl.includes('about_studio_workspace_1796799')
              ? DEFAULT_WEBSITE_SETTINGS.aboutImageUrl
              : current.aboutImageUrl,
        };
        await tx.run(
          "UPDATE website_settings SET value_json = ?, updated_at = ? WHERE key = 'site'",
          [JSON.stringify(nextSite), now]
        );
      }

      for (const s of SEEDED_SERVICES_ENGLISH) {
        await tx.run('UPDATE services SET image_url = ? WHERE slug = ?', [s.imageUrl, s.slug]);
      }

      await tx.run('INSERT INTO website_settings (key, value_json, updated_at) VALUES (?, ?, ?)', [
        migrationKey,
        JSON.stringify({ migratedAt: now }),
        now,
      ]);
    });
  } catch (err) {
    console.error('Migration of digital service visuals failed:', err);
  }
}

async function migrateContactLinksV1(): Promise<void> {
  const migrationKey = 'migration_contact_links_v1';
  const alreadyMigrated = await db.get<{ key: string }>(
    'SELECT key FROM website_settings WHERE key = ?',
    [migrationKey]
  );
  if (alreadyMigrated) return;

  try {
    await db.transaction(async (tx) => {
      const now = new Date().toISOString();
      const existingSite = await tx.get<{ value_json: string }>(
        "SELECT value_json FROM website_settings WHERE key = 'site'"
      );

      if (existingSite) {
        let current: Partial<WebsiteSettings> = {};
        try {
          current = JSON.parse(existingSite.value_json);
        } catch {
          current = {};
        }

        const isPlaceholderEmail =
          !current.contactEmail || current.contactEmail === 'hello@rsadigitalstudio.com';
        const isPlaceholderPhone =
          !current.whatsappNumber || current.whatsappNumber === '+8801700000000';
        const isPlaceholderFb =
          !current.socialLinks?.facebook ||
          current.socialLinks.facebook === 'https://facebook.com/rsadigitalstudio';

        const nextSite: WebsiteSettings = {
          ...DEFAULT_WEBSITE_SETTINGS,
          ...current,
          contactEmail: isPlaceholderEmail
            ? DEFAULT_WEBSITE_SETTINGS.contactEmail
            : current.contactEmail!,
          whatsappNumber: isPlaceholderPhone
            ? DEFAULT_WEBSITE_SETTINGS.whatsappNumber
            : current.whatsappNumber!,
          messengerUrl:
            !current.messengerUrl || current.messengerUrl === 'https://m.me/rsadigitalstudio'
              ? DEFAULT_WEBSITE_SETTINGS.messengerUrl
              : current.messengerUrl,
          socialLinks: {
            ...(current.socialLinks || {}),
            facebook: isPlaceholderFb
              ? DEFAULT_WEBSITE_SETTINGS.socialLinks.facebook
              : current.socialLinks?.facebook,
          },
        };

        await tx.run(
          "UPDATE website_settings SET value_json = ?, updated_at = ? WHERE key = 'site'",
          [JSON.stringify(nextSite), now]
        );
      }

      await tx.run(
        'INSERT INTO website_settings (key, value_json, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING',
        [migrationKey, JSON.stringify({ migratedAt: now }), now]
      );
    });
  } catch (err) {
    console.error('Migration of contact links failed:', err);
  }
}

export async function getDefaultDistributionShares(
  executor: DbExecutor = db
): Promise<DistributionShare[]> {
  const rows = await executor.all<{
    memberId: number;
    memberName: string;
    percentage: number;
  }>(`
    SELECT r.member_id as "memberId", m.name as "memberName", r.percentage as percentage
    FROM default_distribution_rules r
    JOIN team_members m ON m.id = r.member_id
    ORDER BY m.display_order ASC
  `);
  return rows.map((r) => ({
    memberId: Number(r.memberId),
    memberName: r.memberName,
    percentage: Number(r.percentage),
  }));
}

/**
 * Recomputes team_earnings for a specific order using actual Paid income minus linked expenses.
 * Respects historical immutability: if an order's financial numbers changed on an already-calculated
 * distribution, it flags needs_review = 1 until explicitly recalculated/approved.
 */
export async function recalculateOrderDistribution(
  orderId: number,
  flagReviewIfBasisChanged = true,
  executor: DbExecutor = db
): Promise<void> {
  const order = await executor.get<{ id: number; agreed_amount: number }>(
    'SELECT id, agreed_amount FROM orders WHERE id = ?',
    [orderId]
  );
  if (!order) return;

  const incomeRows = await executor.all<{
    orderId: number;
    amount: number;
    paymentStatus: 'Paid' | 'Pending' | 'Failed' | 'Refunded';
  }>(
    'SELECT order_id as "orderId", amount, payment_status as "paymentStatus" FROM income_transactions WHERE order_id = ?',
    [orderId]
  );

  const expenseRows = await executor.all<{ orderId: number | null; amount: number }>(
    'SELECT order_id as "orderId", amount FROM expenses WHERE order_id = ?',
    [orderId]
  );

  const receivedRevenue = getPaidIncomeForOrder(
    orderId,
    incomeRows.map((r) => ({
      orderId: Number(r.orderId),
      amount: Number(r.amount),
      paymentStatus: r.paymentStatus,
    }))
  );
  const applicableExpenses = getExpensesForOrder(
    orderId,
    expenseRows.map((r) => ({
      orderId: r.orderId === null ? null : Number(r.orderId),
      amount: Number(r.amount),
    }))
  );

  const ruleRow = await executor.get<{
    id: number;
    mode: string;
    shares_json: string;
    needs_review: number;
  }>(
    'SELECT id, mode, shares_json, needs_review FROM project_distribution_rules WHERE order_id = ?',
    [orderId]
  );

  let shares: DistributionShare[];
  if (!ruleRow) {
    shares = await getDefaultDistributionShares(executor);
    await executor.run(
      `INSERT INTO project_distribution_rules (order_id, mode, shares_json, needs_review)
       VALUES (?, 'default', ?, 0)`,
      [orderId, JSON.stringify(shares.map((s) => ({ memberId: s.memberId, percentage: s.percentage })))]
    );
  } else {
    shares = JSON.parse(ruleRow.shares_json || '[]') as DistributionShare[];
    if (shares.length === 0) {
      shares = await getDefaultDistributionShares(executor);
    }
  }

  if (shares.length === 0) {
    await executor.run('DELETE FROM team_earnings WHERE order_id = ?', [orderId]);
    return;
  }

  const existingEarnings = await executor.get<{ net_profit_basis: number }>(
    'SELECT net_profit_basis FROM team_earnings WHERE order_id = ? LIMIT 1',
    [orderId]
  );

  const calc = calculateProjectDistribution({
    orderId,
    agreedAmount: Number(order.agreed_amount || 0),
    receivedRevenue,
    applicableExpenses,
    shares,
  });

  const basisChanged =
    flagReviewIfBasisChanged &&
    existingEarnings !== undefined &&
    hasOrderFinancialBasisChanged(Number(existingEarnings.net_profit_basis), calc.netProfit);

  const now = new Date().toISOString();

  if (basisChanged) {
    await executor.run(
      'UPDATE project_distribution_rules SET needs_review = 1, updated_at = ? WHERE order_id = ?',
      [now, orderId]
    );
  }

  const upsertSql = `
    INSERT INTO team_earnings (order_id, member_id, percentage, earned_amount, net_profit_basis, status, calculated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(order_id, member_id) DO UPDATE SET
      percentage = excluded.percentage,
      earned_amount = excluded.earned_amount,
      net_profit_basis = excluded.net_profit_basis,
      status = excluded.status,
      calculated_at = excluded.calculated_at
  `;

  for (const alloc of calc.memberAllocations) {
    await executor.run(upsertSql, [
      orderId,
      alloc.memberId,
      alloc.percentage,
      alloc.earnedAmount,
      calc.netProfit,
      calc.status,
      now,
    ]);
  }
}

export async function writeAuditLog(
  params: {
    actorUserId: number | null;
    actorEmail: string;
    actorRole: string;
    action: string;
    entityType: string;
    entityId: string | number;
    details?: Record<string, unknown>;
  },
  executor: DbExecutor = db
): Promise<void> {
  await executor.run(
    `INSERT INTO audit_logs (actor_user_id, actor_email, actor_role, action, entity_type, entity_id, details_json)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      params.actorUserId,
      params.actorEmail,
      params.actorRole,
      params.action,
      params.entityType,
      String(params.entityId),
      JSON.stringify(params.details ?? {}),
    ]
  );
}
