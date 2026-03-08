/**
 * JSON File-Based Persistence Layer — Per-User Data
 * Each habit now has a userId field.  Guest habits use userId='guest'.
 * On registration / login the frontend sends the auth token so the
 * backend filters habits per user.
 */

const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'habits.json');
const NOTIF_FILE = path.join(DATA_DIR, 'notifications.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function getDateString(date) {
  return date.toISOString().split('T')[0];
}

/* ── default data (only for the shared demo / guest) ── */
function getDefaultData() {
  return {
    habits: [],        // start empty — users create their own
    nextId: 1,
    lastResetDate: getDateString(new Date()),
  };
}

function generateSampleHabitsForUser(userId, nextId) {
  const habits = [
    { name: 'Morning Exercise', frequency: 'daily', category: 'health', streak: 0, bestStreak: 0, totalCompletions: 0, description: 'Get moving first thing' },
    { name: 'Read 30 minutes', frequency: 'daily', category: 'learning', streak: 0, bestStreak: 0, totalCompletions: 0, description: 'Feed your mind daily' },
    { name: 'Meditate', frequency: 'daily', category: 'mindfulness', streak: 0, bestStreak: 0, totalCompletions: 0, description: 'Find inner peace' },
  ];
  return habits.map((h, i) => ({
    id: nextId + i,
    ...h,
    userId,
    completedToday: false,
    createdAt: new Date().toISOString(),
    completionHistory: [],
    notes: [],
    reminder: null,
  }));
}

/* ── load / save ── */
function loadData() {
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const data = JSON.parse(raw);
      const today = getDateString(new Date());
      if (data.lastResetDate !== today) {
        data.habits.forEach(h => { h.completedToday = false; });
        data.lastResetDate = today;
        saveData(data);
      }
      return data;
    }
  } catch (e) {
    console.error('Error loading data, using defaults:', e.message);
  }
  const defaultData = getDefaultData();
  saveData(defaultData);
  return defaultData;
}

function saveData(data) {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf8');
  } catch (e) {
    console.error('Error saving data:', e.message);
  }
}

/* ── per-user helpers ── */
function getUserHabits(userId) {
  const db = loadData();
  const uid = userId || 'guest';
  return db.habits.filter(h => (h.userId || 'guest') === uid);
}

function ensureUserSeeded(userId) {
  // When a new user signs up / first login, seed 3 starter habits
  const db = loadData();
  const uid = userId || 'guest';
  const userHabits = db.habits.filter(h => (h.userId || 'guest') === uid);
  if (userHabits.length === 0 && uid !== 'guest') {
    const starters = generateSampleHabitsForUser(uid, db.nextId);
    db.nextId += starters.length;
    db.habits.push(...starters);
    saveData(db);
  }
}

/* ── notifications ── */
function loadNotifications() {
  try {
    if (fs.existsSync(NOTIF_FILE)) return JSON.parse(fs.readFileSync(NOTIF_FILE, 'utf8'));
  } catch (e) {}
  return { notifications: [], nextId: 1 };
}

function saveNotifications(data) {
  fs.writeFileSync(NOTIF_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function addNotification(userId, notification) {
  const db = loadNotifications();
  const notif = {
    id: db.nextId++,
    userId: userId || 'guest',
    type: notification.type || 'info',
    title: notification.title,
    message: notification.message,
    icon: notification.icon || '🔔',
    read: false,
    actionUrl: notification.actionUrl || null,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notif);
  // Keep max 100 per user
  const userNotifs = db.notifications.filter(n => n.userId === (userId || 'guest'));
  if (userNotifs.length > 100) {
    const toRemove = userNotifs.slice(100).map(n => n.id);
    db.notifications = db.notifications.filter(n => !toRemove.includes(n.id));
  }
  saveNotifications(db);
  return notif;
}

function getUserNotifications(userId, limit) {
  const db = loadNotifications();
  const uid = userId || 'guest';
  return db.notifications
    .filter(n => n.userId === uid)
    .slice(0, limit || 50);
}

function markNotificationRead(notifId) {
  const db = loadNotifications();
  const n = db.notifications.find(x => x.id === notifId);
  if (n) { n.read = true; saveNotifications(db); }
  return n;
}

function markAllNotificationsRead(userId) {
  const db = loadNotifications();
  const uid = userId || 'guest';
  db.notifications.forEach(n => { if (n.userId === uid) n.read = true; });
  saveNotifications(db);
}

function getUnreadCount(userId) {
  const db = loadNotifications();
  const uid = userId || 'guest';
  return db.notifications.filter(n => n.userId === uid && !n.read).length;
}

module.exports = {
  loadData, saveData, getDateString,
  getUserHabits, ensureUserSeeded,
  loadNotifications, saveNotifications,
  addNotification, getUserNotifications,
  markNotificationRead, markAllNotificationsRead, getUnreadCount,
};
