export const MIGRATION_TABLE_ORDER = [
  'team_members',
  'users',
  'services',
  'portfolio_projects',
  'testimonials',
  'clients',
  'client_inquiries',
  'meetings',
  'orders',
  'tasks',
  'income_transactions',
  'expenses',
  'default_distribution_rules',
  'project_distribution_rules',
  'team_earnings',
  'team_payouts',
  'website_settings',
  'audit_logs',
  'visitor_logs',
  'employee_visit_logs',
  'media_assets',
] as const;

export const SERIAL_ID_TABLES = [
  'team_members',
  'users',
  'services',
  'portfolio_projects',
  'testimonials',
  'clients',
  'client_inquiries',
  'meetings',
  'orders',
  'tasks',
  'income_transactions',
  'expenses',
  'default_distribution_rules',
  'project_distribution_rules',
  'team_earnings',
  'team_payouts',
  'audit_logs',
  'visitor_logs',
  'employee_visit_logs',
  'media_assets',
] as const;

export interface NormalizedPostgresUrlResult {
  url: string | null;
  reason?: 'empty' | 'invalid_format' | 'placeholder_password';
  username?: string;
  hostname?: string;
  port?: string;
}

const PLACEHOLDER_PASSWORDS = new Set([
  '[your-password]',
  '[password]',
  'your-password',
  'your_password',
  '<password>',
  '<your-password>',
  'my_password',
  'change_me',
]);

export function normalizePostgresUrl(rawUrl?: string | null): NormalizedPostgresUrlResult {
  if (!rawUrl) return { url: null, reason: 'empty' };

  let trimmed = rawUrl.trim();
  if (/^psql\s+/i.test(trimmed)) {
    trimmed = trimmed.replace(/^psql\s+/i, '').trim();
  }
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    trimmed = trimmed.slice(1, -1).trim();
  }

  if (!trimmed) return { url: null, reason: 'empty' };

  const schemeMatch = trimmed.match(/^(postgres(?:ql)?:\/\/)/i);
  if (!schemeMatch) return { url: null, reason: 'invalid_format' };

  const scheme = schemeMatch[1].toLowerCase();
  const rest = trimmed.slice(schemeMatch[1].length);
  const atIdx = rest.lastIndexOf('@');

  if (atIdx !== -1) {
    const userInfo = rest.slice(0, atIdx);
    const hostAndPath = rest.slice(atIdx + 1);
    const colonIdx = userInfo.indexOf(':');
    if (colonIdx !== -1) {
      const username = userInfo.slice(0, colonIdx);
      const rawPassword = userInfo.slice(colonIdx + 1);

      let decodedPass = rawPassword;
      try {
        decodedPass = decodeURIComponent(rawPassword);
      } catch {
        decodedPass = rawPassword;
      }

      if (PLACEHOLDER_PASSWORDS.has(decodedPass.trim().toLowerCase())) {
        try {
          const hostUrl = new URL(`${scheme}user:pass@${hostAndPath}`);
          return {
            url: null,
            reason: 'placeholder_password',
            username,
            hostname: hostUrl.hostname,
            port: hostUrl.port || undefined,
          };
        } catch {
          return { url: null, reason: 'placeholder_password', username };
        }
      }

      // Encode unescaped special characters inside the password segment (e.g. @, #, ?, /, :, space)
      const safePassword = /[@#?/: ]/.test(rawPassword)
        ? encodeURIComponent(decodedPass)
        : rawPassword;
      trimmed = `${scheme}${username}:${safePassword}@${hostAndPath}`;
    }
  }

  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname) return { url: null, reason: 'invalid_format' };
    // Strip sslmode/uselibpqcompat so pg Pool's `ssl: { rejectUnauthorized: false }` is not overridden
    // into strict CA verification by pg-connection-string on Supabase/Vercel Pooler URLs.
    parsed.searchParams.delete('sslmode');
    parsed.searchParams.delete('uselibpqcompat');
    return {
      url: parsed.toString(),
      username: parsed.username || undefined,
      hostname: parsed.hostname,
      port: parsed.port || undefined,
    };
  } catch {
    return { url: null, reason: 'invalid_format' };
  }
}

export function isValidPostgresUrl(url?: string | null): boolean {
  return normalizePostgresUrl(url).url !== null;
}

export function getSafePostgresErrorHint(
  meta: { username?: string; hostname?: string },
  errorMessage: string
): string {
  const user = meta.username || 'postgres';
  const host = meta.hostname || '';
  const isPooler = Boolean(host.includes('pooler.supabase.com'));
  const isDirectSupabase = /^db\.[a-z0-9]+\.supabase\.co$/i.test(host);

  if (/ENETUNREACH|EHOSTUNREACH|ETIMEDOUT|EAI_AGAIN|ECONNREFUSED/i.test(errorMessage)) {
    if (isDirectSupabase) {
      return `Cannot reach ${host} from Vercel (Direct URI uses IPv6). In Supabase -> Connect -> Session Pooler, copy the aws-0-...pooler.supabase.com URI into SUPABASE_DB_URL and redeploy.`;
    }
    return `Cannot connect to PostgreSQL host (${host || 'database'}): network timeout or unreachable. Verify SUPABASE_DB_URL uses Supabase Session/Transaction Pooler.`;
  }

  if (/password authentication failed/i.test(errorMessage)) {
    if (isPooler && user === 'postgres') {
      return "password authentication failed for user 'postgres' — Supabase Pooler requires username 'postgres.<project-ref>' (not plain 'postgres'), and verify your database password in Supabase Project Settings -> Database";
    }
    return `password authentication failed for user '${user}' — check your database password in SUPABASE_DB_URL (Supabase Project Settings -> Database)`;
  }

  if (/tenant or user not found/i.test(errorMessage)) {
    return "Supabase Pooler tenant or user not found — verify the 'postgres.<project-ref>' username and pooler host region";
  }

  return errorMessage.replace(/postgres(?:ql)?:\/\/[^@\s]+@/gi, 'postgresql://***@');
}

/**
 * Converts SQLite-style positional `?` placeholders to PostgreSQL `$1, $2, ...`
 * while preserving `?` characters inside single-quoted string literals and
 * double-quoted identifiers.
 */
export function convertQuestionMarksToDollarParams(sql: string): string {
  let out = '';
  let paramIndex = 1;
  let inSingleQuote = false;
  let inDoubleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];

    if (inSingleQuote) {
      out += ch;
      if (ch === "'") {
        // Escaped '' inside single-quoted SQL string
        if (sql[i + 1] === "'") {
          out += "'";
          i += 1;
        } else {
          inSingleQuote = false;
        }
      }
      continue;
    }

    if (inDoubleQuote) {
      out += ch;
      if (ch === '"') {
        if (sql[i + 1] === '"') {
          out += '"';
          i += 1;
        } else {
          inDoubleQuote = false;
        }
      }
      continue;
    }

    if (ch === "'") {
      inSingleQuote = true;
      out += ch;
      continue;
    }

    if (ch === '"') {
      inDoubleQuote = true;
      out += ch;
      continue;
    }

    if (ch === '?') {
      out += `$${paramIndex}`;
      paramIndex += 1;
      continue;
    }

    out += ch;
  }

  return out;
}

export function appendReturningIdIfNeeded(sql: string): string {
  const trimmed = sql.trim().replace(/;+\s*$/, '');
  if (/\bRETURNING\b/i.test(trimmed)) {
    return trimmed;
  }
  return `${trimmed} RETURNING id`;
}
