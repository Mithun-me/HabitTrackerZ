const { getBody } = require('../utils/helpers');
const { loadData, saveData, getDateString, ensureUserSeeded, addNotification } = require('../utils/db');
const { getGamificationData } = require('../utils/gamification');
const auth = require('../utils/authMiddleware');

function getUserId(req) {
  const u = auth.authMiddleware(req);
  return u ? String(u.id) : 'guest';
}

function getHabitsForUser(userId) {
  const db = loadData();
  return db.habits.filter(h => (h.userId || 'guest') === userId);
}

function persist(db) { saveData(db); }

async function habitRoutes(req, res) {
  const { method, url } = req;
  const userId = getUserId(req);

  ensureUserSeeded(userId);

  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization');
  if (method === 'OPTIONS') { res.writeHead(204); return res.end(); }

  // GET /api/habits
  if (method === 'GET' && url === '/api/habits') {
    res.writeHead(200);
    return res.end(JSON.stringify({ success: true, data: getHabitsForUser(userId) }));
  }

  // GET /api/habits/templates
  if (method === 'GET' && url === '/api/habits/templates') {
    const templates = [
      { name: 'Morning Exercise', frequency: 'daily', category: 'health', icon: '🏃', description: '30 minutes of physical activity' },
      { name: 'Drink 8 Glasses of Water', frequency: 'daily', category: 'health', icon: '💧', description: 'Stay hydrated' },
      { name: 'Read 30 Minutes', frequency: 'daily', category: 'learning', icon: '📖', description: 'Read a book or educational content' },
      { name: 'Meditate', frequency: 'daily', category: 'mindfulness', icon: '🧘', description: '10-15 minutes of meditation' },
      { name: 'Write Journal', frequency: 'daily', category: 'mindfulness', icon: '✍️', description: 'Reflect on your day' },
      { name: 'Learn a New Word', frequency: 'daily', category: 'learning', icon: '🔤', description: 'Expand vocabulary daily' },
      { name: 'No Social Media', frequency: 'daily', category: 'productivity', icon: '📵', description: 'Avoid doom-scrolling' },
      { name: 'Practice Gratitude', frequency: 'daily', category: 'mindfulness', icon: '🙏', description: '3 things you are grateful for' },
      { name: 'Take a Walk', frequency: 'daily', category: 'health', icon: '🚶', description: '20 minute walk outdoors' },
      { name: 'Cook a Healthy Meal', frequency: 'daily', category: 'health', icon: '🥗', description: 'Home-cooked nutritious meal' },
      { name: 'Weekly Review', frequency: 'weekly', category: 'productivity', icon: '📋', description: 'Review goals and plan next week' },
      { name: 'Call a Friend', frequency: 'weekly', category: 'social', icon: '📞', description: 'Stay connected' },
      { name: 'Deep Clean Room', frequency: 'weekly', category: 'productivity', icon: '🧹', description: 'Thorough cleaning' },
      { name: 'Learn Something New', frequency: 'weekly', category: 'learning', icon: '🧠', description: 'Online lesson or tutorial' },
      { name: 'Digital Declutter', frequency: 'monthly', category: 'productivity', icon: '🗂️', description: 'Clean up files and emails' },
      { name: 'Budget Review', frequency: 'monthly', category: 'productivity', icon: '💰', description: 'Review monthly finances' },
      { name: 'Stretch Routine', frequency: 'daily', category: 'health', icon: '🤸', description: '10 min stretching' },
      { name: 'No Junk Food', frequency: 'daily', category: 'health', icon: '🚫', description: 'Avoid processed foods' },
      { name: 'Practice Instrument', frequency: 'daily', category: 'learning', icon: '🎸', description: '20 min music practice' },
      { name: 'Early to Bed', frequency: 'daily', category: 'health', icon: '😴', description: 'Bed before 11 PM' },
    ];
    res.writeHead(200);
    return res.end(JSON.stringify({ success: true, data: templates }));
  }

  // GET /api/habits/export
  if (method === 'GET' && url === '/api/habits/export') {
    const habits = getHabitsForUser(userId);
    const exportData = { version: '1.0', exportedAt: new Date().toISOString(), habits: habits.map(h => ({ name: h.name, frequency: h.frequency, category: h.category, streak: h.streak, bestStreak: h.bestStreak, totalCompletions: h.totalCompletions, completedToday: h.completedToday, createdAt: h.createdAt, completionHistory: h.completionHistory || [], reminder: h.reminder || null, notes: h.notes || [], description: h.description || '' })) };
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Disposition': 'attachment; filename="habitflow-export.json"' });
    return res.end(JSON.stringify(exportData, null, 2));
  }

  // POST /api/habits/import
  if (method === 'POST' && url === '/api/habits/import') {
    try {
      const body = await getBody(req);
      const importData = JSON.parse(body);
      if (!importData.habits || !Array.isArray(importData.habits)) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Invalid import format' })); }
      const db = loadData();
      let imported = 0;
      importData.habits.forEach(h => {
        if (!h.name) return;
        db.habits.push({ id: db.nextId++, name: h.name, frequency: h.frequency || 'daily', category: h.category || 'other', completedToday: false, streak: h.streak || 0, bestStreak: h.bestStreak || 0, totalCompletions: h.totalCompletions || 0, createdAt: h.createdAt || new Date().toISOString(), completionHistory: h.completionHistory || [], reminder: h.reminder || null, notes: h.notes || [], description: h.description || '', userId: userId });
        imported++;
      });
      persist(db);
      res.writeHead(200);
      return res.end(JSON.stringify({ success: true, imported, total: getHabitsForUser(userId).length }));
    } catch (error) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Invalid JSON: ' + error.message })); }
  }

  // POST /api/habits/reorder
  if (method === 'POST' && url === '/api/habits/reorder') {
    try {
      const body = await getBody(req);
      const { orderedIds } = JSON.parse(body);
      if (!Array.isArray(orderedIds)) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Expected orderedIds array' })); }
      const db = loadData();
      const userH = db.habits.filter(h => (h.userId || 'guest') === userId);
      const otherH = db.habits.filter(h => (h.userId || 'guest') !== userId);
      const reordered = [];
      orderedIds.forEach(id => { const habit = userH.find(h => h.id === id); if (habit) reordered.push(habit); });
      userH.forEach(h => { if (!orderedIds.includes(h.id)) reordered.push(h); });
      db.habits = [...reordered, ...otherH];
      persist(db);
      res.writeHead(200);
      return res.end(JSON.stringify({ success: true, data: reordered }));
    } catch (error) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' })); }
  }

  // GET /api/habits/gamification
  if (method === 'GET' && url === '/api/habits/gamification') {
    const data = getGamificationData(getHabitsForUser(userId));
    res.writeHead(200);
    return res.end(JSON.stringify({ success: true, data }));
  }

  // GET /api/habits/analytics
  if (method === 'GET' && url === '/api/habits/analytics') {
    const habits = getHabitsForUser(userId);
    const today = new Date();
    const heatmap = []; for (let i = 48; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); const ds = getDateString(d); let c = 0; habits.forEach(h => { if (h.completionHistory && h.completionHistory.includes(ds)) c++; }); heatmap.push({ date: ds, day: d.toLocaleDateString('en-US', { weekday: 'short' }), count: c, total: habits.length }); }
    const dailyRates = []; for (let i = 29; i >= 0; i--) { const d = new Date(today); d.setDate(d.getDate() - i); const ds = getDateString(d); let c = 0; habits.forEach(h => { if (h.completionHistory && h.completionHistory.includes(ds)) c++; }); dailyRates.push({ date: ds, label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), completed: c, total: habits.length, rate: habits.length > 0 ? Math.round((c / habits.length) * 100) : 0 }); }
    const categoryStats = {}; habits.forEach(h => { if (!categoryStats[h.category]) categoryStats[h.category] = { total: 0, completed: 0, totalCompletions: 0 }; categoryStats[h.category].total++; if (h.completedToday) categoryStats[h.category].completed++; categoryStats[h.category].totalCompletions += h.totalCompletions || 0; });
    const streakRanges = { '0': 0, '1-3': 0, '4-7': 0, '8-14': 0, '15-30': 0, '30+': 0 }; habits.forEach(h => { const s = h.streak || 0; if (s === 0) streakRanges['0']++; else if (s <= 3) streakRanges['1-3']++; else if (s <= 7) streakRanges['4-7']++; else if (s <= 14) streakRanges['8-14']++; else if (s <= 30) streakRanges['15-30']++; else streakRanges['30+']++; });
    const weeklySummary = []; for (let w = 3; w >= 0; w--) { let wc = 0, wt = 0; for (let d = 6; d >= 0; d--) { const dt = new Date(today); dt.setDate(dt.getDate() - (w * 7 + d)); const ds = getDateString(dt); habits.forEach(h => { wt++; if (h.completionHistory && h.completionHistory.includes(ds)) wc++; }); } weeklySummary.push({ label: 'Week ' + (4 - w), completed: wc, total: wt, rate: wt > 0 ? Math.round((wc / wt) * 100) : 0 }); }
    const totalCompletions = habits.reduce((s, h) => s + (h.totalCompletions || 0), 0);
    const avgStreak = habits.length > 0 ? Math.round(habits.reduce((s, h) => s + (h.streak || 0), 0) / habits.length * 10) / 10 : 0;
    res.writeHead(200);
    return res.end(JSON.stringify({ success: true, data: { heatmap, dailyRates, categoryStats, streakRanges, weeklySummary, overview: { totalHabits: habits.length, completedToday: habits.filter(h => h.completedToday).length, totalCompletions, avgStreak, bestOverallStreak: habits.reduce((m, h) => Math.max(m, h.bestStreak || 0), 0), longestActiveStreak: habits.reduce((m, h) => Math.max(m, h.streak || 0), 0) } } }));
  }

  // GET /api/habits/:id
  if (method === 'GET' && url.match(/^\/api\/habits\/\d+$/)) {
    const id = parseInt(url.split('/').pop());
    const db = loadData();
    const habit = db.habits.find(h => h.id === id && (h.userId || 'guest') === userId);
    if (!habit) { res.writeHead(404); return res.end(JSON.stringify({ success: false, error: 'Habit not found' })); }
    const history = habit.completionHistory || []; const today = new Date(); const todayStr = getDateString(today);
    let last30 = 0; for (let i = 0; i < 30; i++) { const d = new Date(today); d.setDate(d.getDate() - i); if (history.includes(getDateString(d))) last30++; }
    let last7 = 0; for (let i = 0; i < 7; i++) { const d = new Date(today); d.setDate(d.getDate() - i); if (history.includes(getDateString(d))) last7++; }
    const calendarData = {}; for (let m = -1; m <= 0; m++) { const md = new Date(today.getFullYear(), today.getMonth() + m, 1); const yr = md.getFullYear(); const mo = md.getMonth(); const dim = new Date(yr, mo + 1, 0).getDate(); const fdow = md.getDay(); const key = yr + '-' + String(mo + 1).padStart(2, '0'); const days = []; for (let d = 1; d <= dim; d++) { const ds = yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(d).padStart(2, '0'); const dobj = new Date(yr, mo, d); days.push({ day: d, date: ds, completed: history.includes(ds), isToday: ds === todayStr, isFuture: dobj > today, dayOfWeek: dobj.getDay() }); } calendarData[key] = { label: md.toLocaleDateString('en-US', { month: 'long', year: 'numeric' }), firstDayOfWeek: fdow, days }; }
    const weeklyStreaks = []; for (let w = 11; w >= 0; w--) { let wc = 0; const ws = new Date(today); ws.setDate(ws.getDate() - w * 7 - ws.getDay()); for (let d = 0; d < 7; d++) { const dd = new Date(ws); dd.setDate(dd.getDate() + d); if (history.includes(getDateString(dd))) wc++; } weeklyStreaks.push({ label: ws.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }), completions: wc, total: 7 }); }
    const dowS = [0,0,0,0,0,0,0], dowT = [0,0,0,0,0,0,0]; for (let i = 0; i < 90; i++) { const d = new Date(today); d.setDate(d.getDate() - i); dowT[d.getDay()]++; if (history.includes(getDateString(d))) dowS[d.getDay()]++; }
    const dayOfWeekPerformance = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].map((l, i) => ({ label: l, completed: dowS[i], total: dowT[i], rate: dowT[i] > 0 ? Math.round((dowS[i] / dowT[i]) * 100) : 0 }));
    const mls = [{ count: 7, label: '1 Week', icon: '🌱' },{ count: 14, label: '2 Weeks', icon: '🌿' },{ count: 21, label: '3 Weeks', icon: '🌳' },{ count: 30, label: '1 Month', icon: '⭐' },{ count: 50, label: '50 Days', icon: '🔥' },{ count: 100, label: '100 Days', icon: '💎' },{ count: 200, label: '200 Days', icon: '🏆' },{ count: 365, label: '1 Year', icon: '👑' }];
    const milestones = mls.map(m => ({ ...m, achieved: (habit.totalCompletions || 0) >= m.count, progress: Math.min(100, Math.round(((habit.totalCompletions || 0) / m.count) * 100)) }));
    const daysActive = Math.max(1, Math.floor((today - new Date(habit.createdAt)) / 86400000));
    res.writeHead(200);
    return res.end(JSON.stringify({ success: true, data: { ...habit, stats: { last7Completions: last7, last7Rate: Math.round((last7/7)*100), last30Completions: last30, last30Rate: Math.round((last30/30)*100), daysActive, overallRate: Math.min(100, Math.round(((habit.totalCompletions||0)/daysActive)*100)) }, calendarData, weeklyStreaks, dayOfWeekPerformance, milestones } }));
  }

  // POST /api/habits/:id/notes
  if (method === 'POST' && url.match(/^\/api\/habits\/\d+\/notes$/)) {
    const id = parseInt(url.split('/')[3]); const db = loadData();
    const habit = db.habits.find(h => h.id === id && (h.userId || 'guest') === userId);
    if (!habit) { res.writeHead(404); return res.end(JSON.stringify({ success: false, error: 'Habit not found' })); }
    try { const body = await getBody(req); const { text } = JSON.parse(body); if (!text || !text.trim()) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Note text required' })); } if (!habit.notes) habit.notes = []; const note = { id: Date.now(), text: text.trim(), createdAt: new Date().toISOString() }; habit.notes.unshift(note); if (habit.notes.length > 50) habit.notes = habit.notes.slice(0, 50); persist(db); res.writeHead(201); return res.end(JSON.stringify({ success: true, data: note })); } catch (e) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Invalid JSON' })); }
  }

  // DELETE /api/habits/:id/notes/:noteId
  if (method === 'DELETE' && url.match(/^\/api\/habits\/\d+\/notes\/\d+$/)) {
    const ps = url.split('/'); const id = parseInt(ps[3]); const nid = parseInt(ps[5]); const db = loadData();
    const habit = db.habits.find(h => h.id === id && (h.userId || 'guest') === userId);
    if (!habit) { res.writeHead(404); return res.end(JSON.stringify({ success: false, error: 'Habit not found' })); }
    if (!habit.notes) habit.notes = []; habit.notes = habit.notes.filter(n => n.id !== nid); persist(db);
    res.writeHead(200); return res.end(JSON.stringify({ success: true }));
  }

  // POST /api/habits
  if (method === 'POST' && url === '/api/habits') {
    try {
      const body = await getBody(req); const { name, frequency, category, reminder, description } = JSON.parse(body);
      if (!name || !frequency) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Name and frequency required' })); }
      const db = loadData();
      const newHabit = { id: db.nextId++, name, frequency, category: category || 'other', completedToday: false, streak: 0, bestStreak: 0, totalCompletions: 0, createdAt: new Date().toISOString(), completionHistory: [], reminder: reminder || null, notes: [], description: description || '', userId };
      db.habits.push(newHabit); persist(db);
      const cnt = db.habits.filter(h => (h.userId || 'guest') === userId).length;
      if (cnt === 1) addNotification(userId, { type: 'achievement', title: '🎉 First Step!', message: 'You created your first habit!', icon: '👣' });
      else if (cnt === 5) addNotification(userId, { type: 'achievement', title: '🚀 Getting Started!', message: '5 habits! Keep building!', icon: '🚀' });
      res.writeHead(201); return res.end(JSON.stringify({ success: true, data: newHabit }));
    } catch (e) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Invalid JSON' })); }
  }

  // PATCH /api/habits/:id/toggle
  if (method === 'PATCH' && url.match(/^\/api\/habits\/\d+\/toggle$/)) {
    const id = parseInt(url.split('/')[3]); const db = loadData();
    const habit = db.habits.find(h => h.id === id && (h.userId || 'guest') === userId);
    if (!habit) { res.writeHead(404); return res.end(JSON.stringify({ success: false, error: 'Habit not found' })); }
    const todayStr = getDateString(new Date());
    habit.completedToday = !habit.completedToday;
    if (!habit.completionHistory) habit.completionHistory = [];
    if (habit.completedToday) {
      habit.streak = (habit.streak || 0) + 1; habit.totalCompletions = (habit.totalCompletions || 0) + 1;
      habit.bestStreak = Math.max(habit.bestStreak || 0, habit.streak);
      if (!habit.completionHistory.includes(todayStr)) habit.completionHistory.push(todayStr);
      if (habit.streak === 7) addNotification(userId, { type: 'streak', title: '🔥 7-Day Streak!', message: '"' + habit.name + '" — one full week!', icon: '🔥' });
      else if (habit.streak === 14) addNotification(userId, { type: 'streak', title: '🛡️ 14-Day Streak!', message: '"' + habit.name + '" — two weeks strong!', icon: '🛡️' });
      else if (habit.streak === 30) addNotification(userId, { type: 'streak', title: '🏅 30-Day Streak!', message: '"' + habit.name + '" — a full month!', icon: '🏅' });
      else if (habit.streak === 100) addNotification(userId, { type: 'streak', title: '💯 100-Day Streak!', message: '"' + habit.name + '" — LEGENDARY!', icon: '💯' });
      const uH = db.habits.filter(h => (h.userId || 'guest') === userId);
      if (uH.length > 1 && uH.every(h => h.completedToday)) addNotification(userId, { type: 'achievement', title: '🎉 Perfect Day!', message: 'All ' + uH.length + ' habits completed! +100 XP!', icon: '🌈' });
    } else {
      habit.streak = Math.max(0, (habit.streak || 0) - 1); habit.totalCompletions = Math.max(0, (habit.totalCompletions || 0) - 1);
      habit.completionHistory = habit.completionHistory.filter(d => d !== todayStr);
    }
    persist(db); res.writeHead(200); return res.end(JSON.stringify({ success: true, data: habit }));
  }

  // PUT /api/habits/:id
  if (method === 'PUT' && url.match(/^\/api\/habits\/\d+$/)) {
    const id = parseInt(url.split('/').pop()); const db = loadData();
    const habit = db.habits.find(h => h.id === id && (h.userId || 'guest') === userId);
    if (!habit) { res.writeHead(404); return res.end(JSON.stringify({ success: false, error: 'Habit not found' })); }
    try { const body = await getBody(req); const { name, frequency, category, reminder, description } = JSON.parse(body); if (name) habit.name = name; if (frequency) habit.frequency = frequency; if (category) habit.category = category; if (reminder !== undefined) habit.reminder = reminder; if (description !== undefined) habit.description = description; persist(db); res.writeHead(200); return res.end(JSON.stringify({ success: true, data: habit })); } catch (e) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: 'Invalid JSON' })); }
  }

  // DELETE /api/habits/:id
  if (method === 'DELETE' && url.match(/^\/api\/habits\/\d+$/)) {
    const id = parseInt(url.split('/').pop()); const db = loadData();
    const idx = db.habits.findIndex(h => h.id === id && (h.userId || 'guest') === userId);
    if (idx === -1) { res.writeHead(404); return res.end(JSON.stringify({ success: false, error: 'Habit not found' })); }
    const deleted = db.habits.splice(idx, 1); persist(db);
    res.writeHead(200); return res.end(JSON.stringify({ success: true, data: deleted[0] }));
  }

  res.writeHead(404); res.end(JSON.stringify({ success: false, error: 'Route not found' }));
}

module.exports = habitRoutes;
