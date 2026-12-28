const initSqlJs = require('sql.js');
const fs = require('fs');
const path = require('path');

const DB_PATH = path.join(__dirname, 'findit.db');

let db = null;

/**
 * Initialize SQLite database via sql.js and persist to findit.db on disk.
 */
async function initDb() {
  if (db) return db;
  const SQL = await initSqlJs();

  if (fs.existsSync(DB_PATH)) {
    const fileBuffer = fs.readFileSync(DB_PATH);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      roll_no TEXT NOT NULL UNIQUE,
      contact_info TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  db.run(`
    CREATE TABLE IF NOT EXISTS items (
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
    );
  `);

  // Safe migration for existing databases
  try { db.run('ALTER TABLE items ADD COLUMN user_id INTEGER DEFAULT NULL;'); } catch (_) {}
  try { db.run('ALTER TABLE items ADD COLUMN lat REAL DEFAULT NULL;'); } catch (_) {}
  try { db.run('ALTER TABLE items ADD COLUMN lng REAL DEFAULT NULL;'); } catch (_) {}
  try { db.run("ALTER TABLE items ADD COLUMN finder_pin TEXT DEFAULT '0000';"); } catch (_) {}

  db.run(`
    CREATE TABLE IF NOT EXISTS claims (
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
    );
  `);

  try { db.run('ALTER TABLE claims ADD COLUMN user_id INTEGER DEFAULT NULL;'); } catch (_) {}
  try { db.run("ALTER TABLE claims ADD COLUMN claim_token TEXT DEFAULT '';"); } catch (_) {}

  db.run(`
    CREATE TABLE IF NOT EXISTS feedbacks (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sender_name TEXT DEFAULT 'Campus Student',
      roll_no TEXT DEFAULT '',
      message TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
  `);

  saveDb();
  return db;
}

/**
 * Persist in-memory SQLite state to disk.
 */
function saveDb() {
  if (!db) return;
  const data = db.export();
  fs.writeFileSync(DB_PATH, Buffer.from(data));
}

/**
 * Run a SELECT query and return an array of row objects.
 */
function queryAll(sql, params = []) {
  const stmt = db.prepare(sql);
  stmt.bind(params);
  const rows = [];
  while (stmt.step()) {
    rows.push(stmt.getAsObject());
  }
  stmt.free();
  return rows;
}

/**
 * Run a SELECT query and return the first row object or null.
 */
function queryOne(sql, params = []) {
  const rows = queryAll(sql, params);
  return rows.length > 0 ? rows[0] : null;
}

/**
 * Run an INSERT/UPDATE/DELETE statement, persist DB, and return lastInsertRowId.
 */
function execute(sql, params = []) {
  db.run(sql, params);
  const res = queryOne('SELECT last_insert_rowid() AS id');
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
