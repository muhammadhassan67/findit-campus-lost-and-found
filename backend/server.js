require('dotenv').config();
const express = require('express');
const http = require('http');
const crypto = require('crypto');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { Server } = require('socket.io');
const { initDb, queryAll, queryOne, execute } = require('./db');

const PORT = process.env.PORT || 5000;
const ADMIN_PIN = process.env.ADMIN_PIN || '1234';
const CLIENT_URL = process.env.CLIENT_URL || '';
const AUTH_SECRET = process.env.AUTH_SECRET || 'findit-campus-secret-key-change-in-prod';

const app = express();
const server = http.createServer(app);

const allowedOrigins = CLIENT_URL
  ? [CLIENT_URL, 'http://localhost:5173']
  : '*';

const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
  },
});

app.use(helmet({ crossOriginResourcePolicy: false }));
app.use(cors({ origin: allowedOrigins }));
app.use(express.json({ limit: '15mb' }));

const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again shortly.' },
});

const strictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded. Please wait before submitting again.' },
});

app.use('/api', apiLimiter);

// ==================== AUTH HELPERS ====================
function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const [salt, key] = (stored || '').split(':');
  if (!salt || !key) return false;
  const hashBuffer = crypto.scryptSync(password, salt, 64);
  const keyBuffer = Buffer.from(key, 'hex');
  return hashBuffer.length === keyBuffer.length && crypto.timingSafeEqual(hashBuffer, keyBuffer);
}

function signToken(user) {
  const payload = Buffer.from(JSON.stringify({ id: user.id, roll_no: user.roll_no, name: user.name })).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyToken(token) {
  if (!token || !token.includes('.')) return null;
  const [payload, sig] = token.split('.');
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(payload).digest('base64url');
  if (sig !== expected) return null;
  try {
    return JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
  } catch {
    return null;
  }
}

async function attachUser(req, _res, next) {
  try {
    const auth = req.headers.authorization || '';
    if (auth.startsWith('Bearer ')) {
      const decoded = verifyToken(auth.slice(7).trim());
      if (decoded) {
        const dbUser = await queryOne('SELECT id, name, roll_no, contact_info, created_at FROM users WHERE id = ?', [decoded.id]);
        if (dbUser) req.user = dbUser;
      }
    }
  } catch (_) {}
  next();
}

app.use(attachUser);

// ==================== PRIVACY & MATCHING HELPERS ====================
function sanitizePublicItem(row) {
  if (!row) return null;
  const { embedding, finder_pin, contact_info, ...safe } = row;
  return { ...safe, contact_hidden: true };
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < vecA.length; i++) {
    dot += vecA[i] * vecB[i];
    normA += vecA[i] * vecA[i];
    normB += vecB[i] * vecB[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

function keywordSimilarity(itemA, itemB) {
  const textA = `${itemA.title} ${itemA.category} ${itemA.description}`.toLowerCase().split(/\W+/).filter(Boolean);
  const textB = `${itemB.title} ${itemB.category} ${itemB.description}`.toLowerCase().split(/\W+/).filter(Boolean);
  if (textA.length === 0 || textB.length === 0) return 0;
  const setB = new Set(textB);
  const common = textA.filter((w) => w.length > 2 && setB.has(w));
  const categoryBonus = itemA.category === itemB.category ? 0.25 : 0;
  return Math.min(0.85, (common.length / Math.max(textA.length, 1)) * 0.6 + categoryBonus);
}

async function findMatchesForItem(targetItem) {
  const oppositeType = targetItem.type === 'lost' ? 'found' : 'lost';
  const candidates = await queryAll(
    `SELECT * FROM items WHERE type = ? AND status NOT IN ('hidden', 'resolved', 'done')`,
    [oppositeType]
  );

  let targetVec = null;
  try {
    if (targetItem.embedding) targetVec = JSON.parse(targetItem.embedding);
  } catch (_) {}

  const scored = candidates.map((candidate) => {
    let score = 0;
    let candVec = null;
    try {
      if (candidate.embedding) candVec = JSON.parse(candidate.embedding);
    } catch (_) {}

    if (targetVec && candVec) {
      const raw = cosineSimilarity(targetVec, candVec);
      score = Math.max(0, Math.min(99, Math.round(raw * 100)));
    } else {
      score = Math.round(keywordSimilarity(targetItem, candidate) * 100);
    }

    return { ...sanitizePublicItem(candidate), similarity: score };
  });

  return scored
    .filter((m) => m.similarity >= 30)
    .sort((a, b) => b.similarity - a.similarity)
    .slice(0, 5);
}

// ==================== AUTH ROUTES ====================
app.post('/api/auth/signup', strictLimiter, async (req, res) => {
  const { name, roll_no, contact_info, password } = req.body;
  if (!name || !roll_no || !contact_info || !password || password.length < 4) {
    return res.status(400).json({ error: 'Name, Roll No, Contact, and Password (min 4 chars) are required.' });
  }

  const normalizedRoll = roll_no.trim().toUpperCase();
  const existing = await queryOne('SELECT id FROM users WHERE roll_no = ?', [normalizedRoll]);
  if (existing) {
    return res.status(409).json({ error: 'An account with this Roll Number already exists. Please log in.' });
  }

  const passwordHash = hashPassword(password);
  const userId = await execute(
    `INSERT INTO users (name, roll_no, contact_info, password_hash) VALUES (?, ?, ?, ?)`,
    [name.trim(), normalizedRoll, contact_info.trim(), passwordHash]
  );

  const user = await queryOne('SELECT id, name, roll_no, contact_info, created_at FROM users WHERE id = ?', [userId]);
  const token = signToken(user);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', strictLimiter, async (req, res) => {
  const { roll_no, password } = req.body;
  if (!roll_no || !password) {
    return res.status(400).json({ error: 'Roll Number and Password are required.' });
  }

  const normalizedRoll = roll_no.trim().toUpperCase();
  const userRow = await queryOne('SELECT * FROM users WHERE roll_no = ?', [normalizedRoll]);
  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    return res.status(401).json({ error: 'Invalid Roll Number or Password.' });
  }

  const { password_hash, ...user } = userRow;
  const token = signToken(user);
  res.json({ token, user });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ user: req.user });
});

// ==================== ITEM ROUTES ====================
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', message: 'FindIt API is running' });
});

app.get('/api/items', async (req, res) => {
  const { type, category, search, includeHidden, mine } = req.query;
  let sql = `SELECT id, user_id, type, title, category, description, location, date_reported, image_data, contact_name, verification_question, lat, lng, status, created_at FROM items WHERE 1=1`;
  const params = [];

  if (mine === 'true') {
    if (!req.user) return res.status(401).json({ error: 'Please log in to view your posts.' });
    sql += ' AND user_id = ?';
    params.push(req.user.id);
  } else if (includeHidden !== 'true') {
    sql += " AND status != 'hidden'";
  }

  if (type && (type === 'lost' || type === 'found')) {
    sql += ' AND type = ?';
    params.push(type);
  }
  if (category && category !== 'All') {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (search) {
    sql += ' AND (title LIKE ? OR description LIKE ? OR location LIKE ?)';
    const q = `%${search}%`;
    params.push(q, q, q);
  }

  sql += ' ORDER BY id DESC';
  const items = (await queryAll(sql, params)).map((r) => ({ ...r, contact_hidden: true }));
  res.json(items);
});

app.get('/api/items/:id', async (req, res) => {
  const item = await queryOne('SELECT * FROM items WHERE id = ?', [req.params.id]);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  const finderPin = req.headers['x-finder-pin'] || '';
  const claimToken = req.headers['x-claim-token'] || req.query.claimToken || '';
  const isOwnerByAccount = Boolean(req.user && item.user_id && req.user.id === item.user_id);
  const isAuthorizedFinder = isOwnerByAccount || Boolean(finderPin && (finderPin === item.finder_pin || finderPin === ADMIN_PIN));

  const matches = await findMatchesForItem(item);
  const rawClaims = await queryAll('SELECT * FROM claims WHERE item_id = ? ORDER BY id DESC', [item.id]);

  let approvedContact = null;
  const claims = rawClaims.map((c) => {
    const isOwnByUser = Boolean(req.user && c.user_id && req.user.id === c.user_id);
    const isOwnByToken = Boolean(claimToken && c.claim_token === claimToken);
    const isOwnClaim = isOwnByUser || isOwnByToken;
    if (isOwnClaim && c.status === 'approved') {
      approvedContact = item.contact_info;
    }
    return {
      id: c.id,
      item_id: c.item_id,
      claimant_name: c.claimant_name,
      claimant_contact: isAuthorizedFinder ? c.claimant_contact : undefined,
      answer: c.answer,
      status: c.status,
      is_mine: isOwnClaim,
      created_at: c.created_at,
    };
  });

  res.json({
    item: sanitizePublicItem(item),
    matches,
    claims,
    isAuthorizedFinder,
    approvedContact,
  });
});

app.post('/api/items', strictLimiter, async (req, res) => {
  if (!req.user) {
    return res.status(401).json({ error: 'Please log in or sign up to post an item.' });
  }

  const {
    type,
    title,
    category,
    description = '',
    location,
    date_reported,
    image_data = '',
    embedding = null,
    verification_question = '',
    lat = null,
    lng = null,
  } = req.body;

  if (!type || !title || !category || !location || !date_reported) {
    return res.status(400).json({ error: 'Please fill all required fields.' });
  }

  const embeddingStr = embedding ? JSON.stringify(embedding) : '';
  const newId = await execute(
    `INSERT INTO items (user_id, type, title, category, description, location, date_reported, image_data, embedding, contact_name, contact_info, verification_question, lat, lng)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      req.user.id,
      type,
      title.trim(),
      category,
      description.trim(),
      location.trim(),
      date_reported,
      image_data,
      embeddingStr,
      `${req.user.name} (${req.user.roll_no})`,
      req.user.contact_info,
      verification_question.trim(),
      lat,
      lng,
    ]
  );

  const created = await queryOne('SELECT * FROM items WHERE id = ?', [newId]);
  const matches = await findMatchesForItem(created);
  const safeItem = sanitizePublicItem(created);

  io.emit('item:created', safeItem);
  if (matches.length > 0 && matches[0].similarity >= 65) {
    io.emit('match:found', { newItem: safeItem, topMatch: matches[0] });
  }

  res.status(201).json({ item: safeItem, matches });
});

function canManageItem(req, item) {
  const pin = req.headers['x-finder-pin'] || req.body?.finder_pin || '';
  if (req.user && item.user_id && req.user.id === item.user_id) return true;
  if (pin && (pin === item.finder_pin || pin === ADMIN_PIN)) return true;
  return false;
}

app.patch('/api/items/:id', strictLimiter, async (req, res) => {
  const item = await queryOne('SELECT * FROM items WHERE id = ?', [req.params.id]);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (!canManageItem(req, item)) {
    return res.status(401).json({ error: 'Only the post owner can edit this item.' });
  }

  const {
    title = item.title,
    category = item.category,
    location = item.location,
    description = item.description,
    verification_question = item.verification_question,
    status = item.status,
  } = req.body;

  await execute(
    `UPDATE items SET title = ?, category = ?, location = ?, description = ?, verification_question = ?, status = ? WHERE id = ?`,
    [title.trim(), category, location.trim(), description.trim(), verification_question.trim(), status, item.id]
  );

  const updated = await queryOne('SELECT * FROM items WHERE id = ?', [item.id]);
  const safeUpdated = sanitizePublicItem(updated);
  io.emit('item:updated', safeUpdated);
  res.json(safeUpdated);
});

app.patch('/api/items/:id/done', strictLimiter, async (req, res) => {
  const item = await queryOne('SELECT * FROM items WHERE id = ?', [req.params.id]);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (!canManageItem(req, item)) {
    return res.status(401).json({ error: 'Only the post owner can mark this item as Done.' });
  }

  await execute("UPDATE items SET status = 'done' WHERE id = ?", [item.id]);
  const updated = await queryOne('SELECT * FROM items WHERE id = ?', [item.id]);
  const safeUpdated = sanitizePublicItem(updated);
  io.emit('item:updated', safeUpdated);
  res.json(safeUpdated);
});

app.delete('/api/items/:id', strictLimiter, async (req, res) => {
  const item = await queryOne('SELECT * FROM items WHERE id = ?', [req.params.id]);
  if (!item) return res.status(404).json({ error: 'Item not found' });
  if (!canManageItem(req, item)) {
    return res.status(401).json({ error: 'Only the post owner can delete this item.' });
  }

  await execute('DELETE FROM claims WHERE item_id = ?', [item.id]);
  await execute('DELETE FROM items WHERE id = ?', [item.id]);
  io.emit('item:deleted', { id: item.id });
  res.json({ deleted: true });
});

// ==================== CLAIMS ROUTES ====================
app.post('/api/items/:id/claims', strictLimiter, async (req, res) => {
  const { claimant_name, claimant_contact, answer } = req.body;
  const item = await queryOne('SELECT * FROM items WHERE id = ?', [req.params.id]);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  const finalName = claimant_name || (req.user ? `${req.user.name} (${req.user.roll_no})` : '');
  const finalContact = claimant_contact || (req.user ? req.user.contact_info : '');
  if (!finalName || !finalContact || !answer) {
    return res.status(400).json({ error: 'Name, contact, and verification proof are required.' });
  }

  const claimToken = crypto.randomBytes(16).toString('hex');
  const claimId = await execute(
    `INSERT INTO claims (item_id, user_id, claimant_name, claimant_contact, answer, claim_token) VALUES (?, ?, ?, ?, ?, ?)`,
    [item.id, req.user ? req.user.id : null, finalName.trim(), finalContact.trim(), answer.trim(), claimToken]
  );

  const createdClaim = await queryOne('SELECT id, item_id, claimant_name, answer, status, created_at FROM claims WHERE id = ?', [claimId]);
  io.emit('claim:created', { itemId: item.id, claim: createdClaim });
  res.status(201).json({ ...createdClaim, claim_token: claimToken });
});

app.patch('/api/claims/:claimId', strictLimiter, async (req, res) => {
  const { status } = req.body;
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid claim status' });
  }

  const claim = await queryOne('SELECT * FROM claims WHERE id = ?', [req.params.claimId]);
  if (!claim) return res.status(404).json({ error: 'Claim not found' });

  const item = await queryOne('SELECT * FROM items WHERE id = ?', [claim.item_id]);
  if (!item) return res.status(404).json({ error: 'Item not found' });

  if (!canManageItem(req, item)) {
    return res.status(401).json({ error: 'Only the post owner or Admin can verify claims.' });
  }

  await execute('UPDATE claims SET status = ? WHERE id = ?', [status, claim.id]);
  if (status === 'approved') {
    await execute("UPDATE items SET status = 'done' WHERE id = ?", [claim.item_id]);
  }

  const updated = await queryOne('SELECT id, item_id, claimant_name, answer, status, created_at FROM claims WHERE id = ?', [claim.id]);
  io.emit('claim:updated', updated);
  res.json(updated);
});

// ==================== FEEDBACK ROUTES ====================
app.post('/api/feedback', strictLimiter, async (req, res) => {
  const { sender_name, roll_no, message } = req.body;
  if (!message || !message.trim()) {
    return res.status(400).json({ error: 'Please write your feedback message.' });
  }

  const finalName = sender_name?.trim() || (req.user ? req.user.name : 'Campus Student');
  const finalRoll = roll_no?.trim() || (req.user ? req.user.roll_no : '');

  const fbId = await execute(
    `INSERT INTO feedbacks (sender_name, roll_no, message) VALUES (?, ?, ?)`,
    [finalName, finalRoll, message.trim()]
  );

  const created = await queryOne('SELECT * FROM feedbacks WHERE id = ?', [fbId]);
  io.emit('feedback:created', created);
  res.status(201).json({ success: true, message: 'Thank you! Your feedback has been sent to the Admin.' });
});

app.patch('/api/admin/feedback/:id/read', strictLimiter, async (req, res) => {
  const pin = req.headers['x-admin-pin'];
  if (pin !== ADMIN_PIN) return res.status(401).json({ error: 'Invalid Admin PIN' });

  await execute('UPDATE feedbacks SET is_read = 1 WHERE id = ?', [req.params.id]);
  res.json({ updated: true });
});

app.delete('/api/admin/feedback/:id', strictLimiter, async (req, res) => {
  const pin = req.headers['x-admin-pin'];
  if (pin !== ADMIN_PIN) return res.status(401).json({ error: 'Invalid Admin PIN' });

  await execute('DELETE FROM feedbacks WHERE id = ?', [req.params.id]);
  res.json({ deleted: true });
});

// ==================== ADMIN ROUTES ====================
app.patch('/api/admin/items/:id', strictLimiter, async (req, res) => {
  const pin = req.headers['x-admin-pin'];
  if (pin !== ADMIN_PIN) return res.status(401).json({ error: 'Invalid Admin PIN' });

  const { status } = req.body;
  if (!['open', 'matched', 'resolved', 'done', 'hidden'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' });
  }

  await execute('UPDATE items SET status = ? WHERE id = ?', [status, req.params.id]);
  const updated = await queryOne('SELECT * FROM items WHERE id = ?', [req.params.id]);
  const safeUpdated = sanitizePublicItem(updated);
  io.emit('item:updated', safeUpdated);
  res.json(safeUpdated);
});

app.delete('/api/admin/items/:id', strictLimiter, async (req, res) => {
  const pin = req.headers['x-admin-pin'];
  if (pin !== ADMIN_PIN) return res.status(401).json({ error: 'Invalid Admin PIN' });

  await execute('DELETE FROM claims WHERE item_id = ?', [req.params.id]);
  await execute('DELETE FROM items WHERE id = ?', [req.params.id]);
  io.emit('item:deleted', { id: Number(req.params.id) });
  res.json({ deleted: true });
});

app.get('/api/admin/overview', async (req, res) => {
  const pin = req.headers['x-admin-pin'];
  if (pin !== ADMIN_PIN) return res.status(401).json({ error: 'Invalid Admin PIN' });

  const { range = '1y', from, to } = req.query;
  const allItems = await queryAll('SELECT * FROM items ORDER BY id DESC');
  const claims = await queryAll(`
    SELECT c.id, c.item_id, c.claimant_name, c.claimant_contact, c.answer, c.status, c.created_at, i.title AS item_title, i.type AS item_type
    FROM claims c
    JOIN items i ON c.item_id = i.id
    ORDER BY c.id DESC
  `);

  const todayStr = new Date().toISOString().slice(0, 10);

  let fromDate = null;
  let toDate = to || null;
  if (from) {
    fromDate = from;
  } else if (range === 'today') {
    fromDate = todayStr;
  } else if (range === '7d') {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    fromDate = d.toISOString().slice(0, 10);
  } else if (range === '30d') {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    fromDate = d.toISOString().slice(0, 10);
  } else if (range === '1y') {
    const d = new Date();
    d.setFullYear(d.getFullYear() - 1);
    fromDate = d.toISOString().slice(0, 10);
  }

  const enrichedAll = [];
  for (const item of allItems) {
    const matches = await findMatchesForItem(item);
    const topMatch = matches.length > 0 ? matches[0] : null;
    const { embedding, image_data, finder_pin, ...clean } = item;
    enrichedAll.push({
      ...clean,
      bestMatch: topMatch
        ? {
            id: topMatch.id,
            title: topMatch.title,
            type: topMatch.type,
            similarity: topMatch.similarity,
            isPerfect: topMatch.similarity >= 70,
          }
        : null,
    });
  }

  const todayItems = enrichedAll.filter((i) => i.date_reported === todayStr);
  const todayStats = {
    date: todayStr,
    lost: todayItems.filter((i) => i.type === 'lost').length,
    found: todayItems.filter((i) => i.type === 'found').length,
    perfectMatches: todayItems.filter((i) => i.bestMatch && i.bestMatch.isPerfect).length,
  };

  const filteredItems = enrichedAll.filter((i) => {
    if (fromDate && i.date_reported < fromDate) return false;
    if (toDate && i.date_reported > toDate) return false;
    return true;
  });

  const feedbacks = await queryAll('SELECT * FROM feedbacks ORDER BY id DESC');

  const stats = {
    total: filteredItems.length,
    lost: filteredItems.filter((i) => i.type === 'lost').length,
    found: filteredItems.filter((i) => i.type === 'found').length,
    resolved: filteredItems.filter((i) => i.status === 'resolved' || i.status === 'done').length,
    perfectMatches: filteredItems.filter((i) => i.bestMatch && i.bestMatch.isPerfect).length,
    pendingClaims: claims.filter((c) => c.status === 'pending').length,
    unreadFeedback: feedbacks.filter((f) => f.is_read === 0).length,
  };

  res.json({ todayStats, stats, items: filteredItems, claims, feedbacks });
});

io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);
});

if (require.main === module) {
  initDb().then(() => {
    server.listen(PORT, () => {
      console.log(`FindIt backend running on http://localhost:${PORT}`);
    });
  });
}

module.exports = { app, initDb };
