import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MIGRATION_TABLE_ORDER,
  SERIAL_ID_TABLES,
  appendReturningIdIfNeeded,
  convertQuestionMarksToDollarParams,
  getSafePostgresErrorHint,
  isValidPostgresUrl,
  normalizePostgresUrl,
} from './db-dialect';

test('convertQuestionMarksToDollarParams converts positional placeholders sequentially', () => {
  const sql = 'SELECT id, name FROM users WHERE email = ? AND is_active = ? LIMIT ?';
  assert.equal(
    convertQuestionMarksToDollarParams(sql),
    'SELECT id, name FROM users WHERE email = $1 AND is_active = $2 LIMIT $3'
  );
});

test('convertQuestionMarksToDollarParams preserves question marks inside single-quoted literals and escaped quotes', () => {
  const sql = "INSERT INTO logs (msg, code) VALUES ('Why? Can''t we?', ?) ON CONFLICT DO NOTHING";
  assert.equal(
    convertQuestionMarksToDollarParams(sql),
    "INSERT INTO logs (msg, code) VALUES ('Why? Can''t we?', $1) ON CONFLICT DO NOTHING"
  );
});

test('convertQuestionMarksToDollarParams preserves question marks inside double-quoted identifiers', () => {
  const sql = 'SELECT "what?" FROM items WHERE id = ?';
  assert.equal(convertQuestionMarksToDollarParams(sql), 'SELECT "what?" FROM items WHERE id = $1');
});

test('appendReturningIdIfNeeded appends RETURNING id once and strips trailing semicolon', () => {
  assert.equal(
    appendReturningIdIfNeeded('INSERT INTO orders (name) VALUES ($1);  '),
    'INSERT INTO orders (name) VALUES ($1) RETURNING id'
  );
  assert.equal(
    appendReturningIdIfNeeded('INSERT INTO orders (name) VALUES ($1) RETURNING id'),
    'INSERT INTO orders (name) VALUES ($1) RETURNING id'
  );
});

test('isValidPostgresUrl validates Supabase Postgres URLs safely', () => {
  assert.equal(isValidPostgresUrl(undefined), false);
  assert.equal(isValidPostgresUrl(''), false);
  assert.equal(isValidPostgresUrl('not-a-url'), false);
  assert.equal(isValidPostgresUrl('http://localhost:5432/db'), false);
  assert.equal(
    isValidPostgresUrl('postgresql://postgres.abc:secret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres'),
    true
  );
  assert.equal(isValidPostgresUrl('postgres://user:pass@db.xyz.supabase.co:5432/postgres'), true);
});

test('normalizePostgresUrl rejects placeholder passwords and encodes special characters cleanly', () => {
  const placeholder = normalizePostgresUrl(
    'postgresql://postgres:[YOUR-PASSWORD]@db.abc.supabase.co:5432/postgres'
  );
  assert.equal(placeholder.url, null);
  assert.equal(placeholder.reason, 'placeholder_password');

  const quotedWithSpecialChars = normalizePostgresUrl(
    '"postgresql://postgres.xyz:my@pass#123@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres"'
  );
  assert.equal(
    quotedWithSpecialChars.url,
    'postgresql://postgres.xyz:my%40pass%23123@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres'
  );
  assert.equal(quotedWithSpecialChars.username, 'postgres.xyz');
  assert.equal(quotedWithSpecialChars.hostname, 'aws-0-ap-southeast-1.pooler.supabase.com');

  const alreadyEncoded = normalizePostgresUrl(
    'postgresql://postgres:already%40encoded@db.xyz.supabase.co:5432/postgres'
  );
  assert.equal(
    alreadyEncoded.url,
    'postgresql://postgres:already%40encoded@db.xyz.supabase.co:5432/postgres'
  );

  const vercelPooler = normalizePostgresUrl(
    "psql 'postgres://postgres.xyz:secret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?sslmode=require&supa=base-pooler.x'"
  );
  assert.equal(
    vercelPooler.url,
    'postgres://postgres.xyz:secret@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres?supa=base-pooler.x'
  );
});

test('getSafePostgresErrorHint highlights pooler username mismatch without leaking secrets', () => {
  const hint = getSafePostgresErrorHint(
    { username: 'postgres', hostname: 'aws-0-ap-southeast-1.pooler.supabase.com' },
    'password authentication failed for user "postgres"'
  );
  assert.match(hint, /postgres\.<project-ref>/i);

  const sanitized = getSafePostgresErrorHint(
    {},
    'connect error postgresql://postgres:supersecret@db.xyz.supabase.co:5432/postgres'
  );
  assert.equal(sanitized.includes('supersecret'), false);

  const ipv6Hint = getSafePostgresErrorHint(
    { username: 'postgres', hostname: 'db.abcdef123.supabase.co' },
    'connect ENETUNREACH 2406:da18::1:5432'
  );
  assert.match(ipv6Hint, /Session Pooler/i);
});

test('MIGRATION_TABLE_ORDER places parent tables strictly before dependent foreign-key children', () => {
  const idx = (table: string) => MIGRATION_TABLE_ORDER.indexOf(table as (typeof MIGRATION_TABLE_ORDER)[number]);
  assert.equal(MIGRATION_TABLE_ORDER.length, 21);
  assert.ok(idx('team_members') < idx('users'));
  assert.ok(idx('client_inquiries') < idx('meetings'));
  assert.ok(idx('clients') < idx('orders'));
  assert.ok(idx('client_inquiries') < idx('orders'));
  assert.ok(idx('orders') < idx('tasks'));
  assert.ok(idx('orders') < idx('income_transactions'));
  assert.ok(idx('orders') < idx('expenses'));
  assert.ok(idx('orders') < idx('project_distribution_rules'));
  assert.ok(idx('orders') < idx('team_earnings'));
  assert.ok(idx('team_members') < idx('team_payouts'));
  assert.ok(idx('users') < idx('audit_logs'));
  assert.ok(idx('users') < idx('employee_visit_logs'));
  assert.ok(idx('team_members') < idx('employee_visit_logs'));
  assert.ok(idx('users') < idx('media_assets'));
  assert.equal(SERIAL_ID_TABLES.includes('website_settings' as never), false);
});
