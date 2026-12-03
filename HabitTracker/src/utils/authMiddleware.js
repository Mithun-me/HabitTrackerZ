const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const USERS_FILE = path.join(DATA_DIR, 'users.json');
// The token signing secret comes from the environment. Without one (local development), a random secret is
// made for this run, so tokens stop working after a restart; set JWT_SECRET to keep sessions across restarts.
const SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');
if (!process.env.JWT_SECRET) {
  console.warn('JWT_SECRET is not set: using a random secret for this run (sessions end when the server restarts).');
}

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadUsers() {
  try {
    if (fs.existsSync(USERS_FILE)) return JSON.parse(fs.readFileSync(USERS_FILE, 'utf8'));
  } catch (e) {}
  return { users: [], nextId: 1 };
}

function saveUsers(data) {
  fs.writeFileSync(USERS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function hashPassword(password, salt) {
  if (!salt) salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return { hash, salt };
}

function verifyPassword(password, hash, salt) {
  const result = crypto.pbkdf2Sync(password, salt, 10000, 64, 'sha512').toString('hex');
  return result === hash;
}

function createToken(payload) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(JSON.stringify({ ...payload, iat: Date.now(), exp: Date.now() + 7 * 24 * 60 * 60 * 1000 })).toString('base64url');
  const signature = crypto.createHmac('sha256', SECRET).update(header + '.' + body).digest('base64url');
  return header + '.' + body + '.' + signature;
}

function verifyToken(token) {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const sig = crypto.createHmac('sha256', SECRET).update(parts[0] + '.' + parts[1]).digest('base64url');
    if (sig !== parts[2]) return null;
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    if (payload.exp < Date.now()) return null;
    return payload;
  } catch (e) { return null; }
}

function register(name, email, password) {
  const db = loadUsers();
  if (db.users.find(u => u.email === email.toLowerCase())) {
    return { success: false, error: 'Email already registered' };
  }
  const { hash, salt } = hashPassword(password);
  const user = {
    id: db.nextId++,
    name,
    email: email.toLowerCase(),
    passwordHash: hash,
    passwordSalt: salt,
    createdAt: new Date().toISOString(),
    avatar: name.charAt(0).toUpperCase(),
  };
  db.users.push(user);
  saveUsers(db);
  const token = createToken({ userId: user.id, email: user.email });
  return { success: true, token, user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar } };
}

function login(email, password) {
  const db = loadUsers();
  const user = db.users.find(u => u.email === email.toLowerCase());
  if (!user) return { success: false, error: 'Invalid email or password' };
  if (!verifyPassword(password, user.passwordHash, user.passwordSalt)) {
    return { success: false, error: 'Invalid email or password' };
  }
  const token = createToken({ userId: user.id, email: user.email });
  return { success: true, token, user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar } };
}

function getUser(token) {
  const payload = verifyToken(token);
  if (!payload) return null;
  const db = loadUsers();
  const user = db.users.find(u => u.id === payload.userId);
  if (!user) return null;
  return { id: user.id, name: user.name, email: user.email, avatar: user.avatar, createdAt: user.createdAt };
}

function updateProfile(userId, updates) {
  const db = loadUsers();
  const user = db.users.find(u => u.id === userId);
  if (!user) return { success: false, error: 'User not found' };
  if (updates.name) { user.name = updates.name; user.avatar = updates.name.charAt(0).toUpperCase(); }
  if (updates.email) {
    if (db.users.find(u => u.email === updates.email.toLowerCase() && u.id !== userId)) {
      return { success: false, error: 'Email already in use' };
    }
    user.email = updates.email.toLowerCase();
  }
  saveUsers(db);
  return { success: true, user: { id: user.id, name: user.name, email: user.email, avatar: user.avatar } };
}

// Middleware: extracts user from Authorization header, but makes auth OPTIONAL
function authMiddleware(req) {
  const authHeader = req.headers.authorization || req.headers.Authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7);
    const user = getUser(token);
    return user;
  }
  return null;
}

module.exports = { register, login, getUser, updateProfile, authMiddleware, verifyToken, createToken };
