const initSqlJs = require('sql.js');
const { createClient } = require('@libsql/client');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'findit.db');
const USE_TURSO = Boolean(process.env.TURSO_DATABASE_URL);

let sqlDb = null;
let tursoClient = null;
let initialized = false;

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    roll_no TEXT NOT NULL UNIQUE,
    contact_info TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER DEFAULT NULL,
    type TEXT NOT NULL CHECK(type IN ('lost', 'found')),
    title TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT DEFAULT '',
    location TEXT NOT NULL,
    date_reported TEXT NOT NULL,
    image_data TEXT DEFAULT '',
    embedding TEXT DEFAULT '',
    contact_name TEXT NOT NULL,
    contact_info TEXT NOT NULL,
    verification_question TEXT DEFAULT '',
    finder_pin TEXT DEFAULT '0000',
    lat REAL DEFAULT NULL,
    lng REAL DEFAULT NULL,
    status TEXT DEFAULT 'open',
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS claims (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    item_id INTEGER NOT NULL,
    user_id INTEGER DEFAULT NULL,
    claimant_name TEXT NOT NULL,
    claimant_contact TEXT NOT NULL,
    answer TEXT NOT NULL,
    claim_token TEXT DEFAULT '',
    status TEXT DEFAULT 'pending' CHECK(status IN ('pending', 'approved', 'rejected')),
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (item_id) REFERENCES items(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS feedbacks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    sender_name TEXT DEFAULT 'Campus Student',
    roll_no TEXT DEFAULT '',
    message TEXT NOT NULL,
    is_read INTEGER DEFAULT 0,
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
  )`,
];

/**
 * Initialize SQLite (Turso cloud SQLite on Vercel, or local sql.js findit.db).
 */
async function initDb() {
  if (initialized) return;

  if (USE_TURSO) {
    tursoClient = createClient({
      url: process.env.TURSO_DATABASE_URL,
      authToken: process.env.TURSO_AUTH_TOKEN,
    });
    for (const stmt of SCHEMA_STATEMENTS) {
      await tursoClient.execute(stmt);
    }
    initialized = true;
    return;
  }

  const SQL = await initSqlJs();
  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    sqlDb = new SQL.Database(fileBuffer);
  } else {
    sqlDb = new SQL.Database();
  }

  for (const stmt of SCHEMA_STATEMENTS) {
    sqlDb.run(stmt);
  }

  // Safe local migrations
  try { sqlDb.run('ALTER TABLE items ADD COLUMN user_id INTEGER DEFAULT NULL;'); } catch (_) {}
  try { sqlDb.run('ALTER TABLE items ADD COLUMN lat REAL DEFAULT NULL;'); } catch (_) {}
  try { sqlDb.run('ALTER TABLE items ADD COLUMN lng REAL DEFAULT NULL;'); } catch (_) {}
  try { sqlDb.run("ALTER TABLE items ADD COLUMN finder_pin TEXT DEFAULT '0000';"); } catch (_) {}
  try { sqlDb.run('ALTER TABLE claims ADD COLUMN user_id INTEGER DEFAULT NULL;'); } catch (_) {}
  try { sqlDb.run("ALTER TABLE claims ADD COLUMN claim_token TEXT DEFAULT '';"); } catch (_) {}

  saveDb();
  initialized = true;
}

function saveDb() {
  if (!sqlDb) return;
  const data = sqlDb.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

async function queryAll(sql, params = []) {
  await initDb();
  if (USE_TURSO) {
    const res = await tursoClient.execute({ sql, args: params });
    return res.rows.map((r) => ({ ...r }));
  }
  const stmt = sqlDb.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

async function queryOne(sql, params = []) {
  const rows = await queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

async function execute(sql, params = []) {
  await initDb();
  if (USE_TURSO) {
    const res = await tursoClient.execute({ sql, args: params });
    return res.lastInsertRowid ? Number(res.lastInsertRowid) : null;
  }
  sqlDb.run(sql, params);
  const res = await queryOne('SELECT last_insert_rowid() AS id');
  saveDb();
  return res ? res.id : null;
}

module.exports = {
  initDb,
  queryAll,
  queryOne,
  execute,
  saveDb,
};
