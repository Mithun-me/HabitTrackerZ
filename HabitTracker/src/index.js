const http = require("http");
const fs = require("fs");
const path = require("path");
const habitRoutes = require("./routes/habitRoutes");
const auth = require("./utils/authMiddleware");
const emailService = require("./utils/emailService");
const { getStreaksComparison } = require("./utils/streaksComparison");
const collab = require("./utils/collaborative");
const { loadData, getUserHabits, getUserNotifications, markNotificationRead, markAllNotificationsRead, getUnreadCount, addNotification } = require("./utils/db");
const { getBody } = require("./utils/helpers");
const ai = require("./utils/aiEngine");

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, "..", "public");

const MIME_TYPES = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "application/javascript",
  ".json": "application/json",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".webmanifest": "application/manifest+json",
};

function serveStaticFile(res, filePath) {
  const ext = path.extname(filePath);
  const contentType = MIME_TYPES[ext] || "application/octet-stream";
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); return res.end("File not found"); }
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

function setCors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type,Authorization");
}

const server = http.createServer(async (req, res) => {
  setCors(res);
  if (req.method === "OPTIONS") { res.writeHead(204); return res.end(); }

  // Auth API routes
  if (req.url.startsWith("/api/auth")) {
    res.setHeader("Content-Type", "application/json");
    try {
      if (req.method === "POST" && req.url === "/api/auth/register") {
        const body = JSON.parse(await getBody(req));
        const { name, email, password } = body;
        if (!name || !email || !password) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: "Name, email and password required" })); }
        if (password.length < 6) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: "Password must be at least 6 characters" })); }
        const result = auth.register(name, email, password);
        if (result.success) {
          addNotification(String(result.user.id), { type: 'achievement', title: '🎉 Welcome to HabitFlow!', message: 'Your account is ready. Start by creating habits — we added 3 starters for you!', icon: '🚀' });
        }
        res.writeHead(result.success ? 201 : 400);
        return res.end(JSON.stringify(result));
      }
      if (req.method === "POST" && req.url === "/api/auth/login") {
        const body = JSON.parse(await getBody(req));
        const { email, password } = body;
        if (!email || !password) { res.writeHead(400); return res.end(JSON.stringify({ success: false, error: "Email and password required" })); }
        const result = auth.login(email, password);
        res.writeHead(result.success ? 200 : 401);
        return res.end(JSON.stringify(result));
      }
      if (req.method === "GET" && req.url === "/api/auth/me") {
        const user = auth.authMiddleware(req);
        if (!user) { res.writeHead(401); return res.end(JSON.stringify({ success: false, error: "Not authenticated" })); }
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, user }));
      }
      if (req.method === "PUT" && req.url === "/api/auth/profile") {
        const user = auth.authMiddleware(req);
        if (!user) { res.writeHead(401); return res.end(JSON.stringify({ success: false, error: "Not authenticated" })); }
        const body = JSON.parse(await getBody(req));
        const result = auth.updateProfile(user.id, body);
        res.writeHead(result.success ? 200 : 400);
        return res.end(JSON.stringify(result));
      }
      res.writeHead(404);
      return res.end(JSON.stringify({ success: false, error: "Auth route not found" }));
    } catch (e) { res.writeHead(500); return res.end(JSON.stringify({ success: false, error: e.message })); }
  }

  // Email API routes
  if (req.url.startsWith("/api/email")) {
    res.setHeader("Content-Type", "application/json");
    try {
      if (req.method === "GET" && req.url === "/api/email/settings") {
        const settings = emailService.loadEmailSettings();
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: settings }));
      }
      if (req.method === "PUT" && req.url === "/api/email/settings") {
        const body = JSON.parse(await getBody(req));
        const settings = emailService.loadEmailSettings();
        if (body.enabled !== undefined) settings.enabled = body.enabled;
        if (body.email) settings.email = body.email;
        if (body.reportDay) settings.reportDay = body.reportDay;
        if (body.reportTime) settings.reportTime = body.reportTime;
        emailService.saveEmailSettings(settings);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: settings }));
      }
      if (req.method === "GET" && req.url === "/api/email/preview") {
        const eUser = auth.authMiddleware(req);
        const eUserId = eUser ? String(eUser.id) : 'guest';
        const eHabits = getUserHabits(eUserId);
        const report = emailService.generateWeeklyReport(eHabits);
        res.setHeader("Content-Type", "text/html");
        res.writeHead(200);
        return res.end(report.html);
      }
      if (req.method === "POST" && req.url === "/api/email/test") {
        const eUser = auth.authMiddleware(req);
        const eUserId = eUser ? String(eUser.id) : 'guest';
        const eHabits = getUserHabits(eUserId);
        const report = emailService.generateWeeklyReport(eHabits);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, message: "Test report generated!", summary: report.summary }));
      }
      res.writeHead(404);
      return res.end(JSON.stringify({ success: false, error: "Email route not found" }));
    } catch (e) { res.writeHead(500); return res.end(JSON.stringify({ success: false, error: e.message })); }
  }

  // Streaks comparison API — user's habits only
  if (req.url === "/api/streaks/comparison" && req.method === "GET") {
    res.setHeader("Content-Type", "application/json");
    const user = auth.authMiddleware(req);
    const userId = user ? String(user.id) : 'guest';
    const habits = getUserHabits(userId);
    const data = getStreaksComparison(habits);
    res.writeHead(200);
    return res.end(JSON.stringify({ success: true, data }));
  }

  // ═══════════════ NOTIFICATIONS API ═══════════════
  if (req.url.startsWith("/api/notifications")) {
    res.setHeader("Content-Type", "application/json");
    const user = auth.authMiddleware(req);
    const userId = user ? String(user.id) : 'guest';
    try {
      // GET /api/notifications
      if (req.method === "GET" && req.url === "/api/notifications") {
        const notifs = getUserNotifications(userId, 50);
        const unread = getUnreadCount(userId);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: { notifications: notifs, unreadCount: unread } }));
      }
      // GET /api/notifications/unread-count
      if (req.method === "GET" && req.url === "/api/notifications/unread-count") {
        const count = getUnreadCount(userId);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: { unreadCount: count } }));
      }
      // PATCH /api/notifications/:id/read
      if (req.method === "PATCH" && req.url.match(/^\/api\/notifications\/\d+\/read$/)) {
        const notifId = parseInt(req.url.split('/')[3]);
        markNotificationRead(notifId);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true }));
      }
      // POST /api/notifications/mark-all-read
      if (req.method === "POST" && req.url === "/api/notifications/mark-all-read") {
        markAllNotificationsRead(userId);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true }));
      }
      res.writeHead(404);
      return res.end(JSON.stringify({ success: false, error: "Notification route not found" }));
    } catch (e) { res.writeHead(500); return res.end(JSON.stringify({ success: false, error: e.message })); }
  }

  // ═══════════════ COLLABORATIVE API ROUTES ═══════════════
  if (req.url.startsWith("/api/collab")) {
    res.setHeader("Content-Type", "application/json");
    try {
      // Overview — filtered by user
      if (req.method === "GET" && req.url === "/api/collab/overview") {
        const cUser = auth.authMiddleware(req);
        const cUserName = cUser ? cUser.name : 'Guest';
        const data = collab.getCollabOverview(cUserName);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data }));
      }

      // Activity feed
      if (req.method === "GET" && req.url.startsWith("/api/collab/activity")) {
        const urlObj = new URL(req.url, `http://${req.headers.host}`);
        const groupId = urlObj.searchParams.get('groupId');
        const feed = collab.getActivityFeed(groupId ? parseInt(groupId) : null, 30);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: feed }));
      }

      // Create group
      if (req.method === "POST" && req.url === "/api/collab/groups") {
        const body = JSON.parse(await getBody(req));
        const user = auth.authMiddleware(req);
        const userName = user ? user.name : (body.creatorName || 'You');
        const userAvatar = user ? user.avatar : (body.creatorAvatar || 'Y');
        const result = collab.createGroup(body.name, body.description, userName, userAvatar);
        res.writeHead(result.success ? 201 : 400);
        return res.end(JSON.stringify(result));
      }

      // Join group
      if (req.method === "POST" && req.url === "/api/collab/groups/join") {
        const body = JSON.parse(await getBody(req));
        const user = auth.authMiddleware(req);
        const memberName = user ? user.name : (body.memberName || 'Anonymous');
        const memberAvatar = user ? user.avatar : (body.memberAvatar || 'A');
        const result = collab.joinGroup(body.inviteCode, memberName, memberAvatar);
        res.writeHead(result.success ? 200 : 400);
        return res.end(JSON.stringify(result));
      }

      // Leave group
      if (req.method === "POST" && req.url.match(/^\/api\/collab\/groups\/\d+\/leave$/)) {
        const groupId = parseInt(req.url.split('/')[4]);
        const body = JSON.parse(await getBody(req));
        const user = auth.authMiddleware(req);
        const memberName = user ? user.name : (body.memberName || 'You');
        const result = collab.leaveGroup(groupId, memberName);
        res.writeHead(result.success ? 200 : 400);
        return res.end(JSON.stringify(result));
      }

      // Get group detail
      if (req.method === "GET" && req.url.match(/^\/api\/collab\/groups\/\d+$/)) {
        const groupId = parseInt(req.url.split('/')[4]);
        const group = collab.getGroup(groupId);
        if (!group) { res.writeHead(404); return res.end(JSON.stringify({ success: false, error: 'Group not found' })); }
        const habits = collab.getSharedHabits(groupId);
        const leaderboard = collab.getGroupLeaderboard(groupId);
        const activity = collab.getActivityFeed(groupId, 20);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: { group, sharedHabits: habits, leaderboard, activity } }));
      }

      // Get group leaderboard
      if (req.method === "GET" && req.url.match(/^\/api\/collab\/groups\/\d+\/leaderboard$/)) {
        const groupId = parseInt(req.url.split('/')[4]);
        const leaderboard = collab.getGroupLeaderboard(groupId);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: leaderboard }));
      }

      // Create shared habit
      if (req.method === "POST" && req.url.match(/^\/api\/collab\/groups\/\d+\/habits$/)) {
        const groupId = parseInt(req.url.split('/')[4]);
        const body = JSON.parse(await getBody(req));
        const user = auth.authMiddleware(req);
        body.createdBy = user ? user.name : (body.createdBy || 'You');
        const result = collab.createSharedHabit(groupId, body);
        res.writeHead(result.success ? 201 : 400);
        return res.end(JSON.stringify(result));
      }

      // Toggle shared habit
      if (req.method === "PATCH" && req.url.match(/^\/api\/collab\/shared\/\d+\/toggle$/)) {
        const sharedId = parseInt(req.url.split('/')[4]);
        const body = JSON.parse(await getBody(req));
        const user = auth.authMiddleware(req);
        const memberName = user ? user.name : (body.memberName || 'You');
        const result = collab.toggleSharedHabit(sharedId, memberName);
        res.writeHead(result.success ? 200 : 400);
        return res.end(JSON.stringify(result));
      }

      // Add cheer
      if (req.method === "POST" && req.url.match(/^\/api\/collab\/shared\/\d+\/cheer$/)) {
        const sharedId = parseInt(req.url.split('/')[4]);
        const body = JSON.parse(await getBody(req));
        const user = auth.authMiddleware(req);
        const fromName = user ? user.name : (body.fromName || 'You');
        const result = collab.addCheer(sharedId, fromName, body.toName, body.emoji);
        res.writeHead(result.success ? 201 : 400);
        return res.end(JSON.stringify(result));
      }

      // Create challenge
      if (req.method === "POST" && req.url.match(/^\/api\/collab\/groups\/\d+\/challenges$/)) {
        const groupId = parseInt(req.url.split('/')[4]);
        const body = JSON.parse(await getBody(req));
        const user = auth.authMiddleware(req);
        body.createdBy = user ? user.name : (body.createdBy || 'You');
        const result = collab.createChallenge(groupId, body);
        res.writeHead(result.success ? 201 : 400);
        return res.end(JSON.stringify(result));
      }

      res.writeHead(404);
      return res.end(JSON.stringify({ success: false, error: "Collab route not found" }));
    } catch (e) { res.writeHead(500); return res.end(JSON.stringify({ success: false, error: e.message })); }
  }

  // ═══════════════ AI API ROUTES ═══════════════
  if (req.url.startsWith("/api/ai")) {
    res.setHeader("Content-Type", "application/json");
    const aiUser = auth.authMiddleware(req);
    const aiUserId = aiUser ? String(aiUser.id) : 'guest';
    const userHabits = getUserHabits(aiUserId);

    try {
      // GET /api/ai/suggestions?q=xxx — Real-time suggestions as user types
      if (req.method === "GET" && req.url.startsWith("/api/ai/suggestions")) {
        const urlObj = new URL(req.url, `http://${req.headers.host}`);
        const query = urlObj.searchParams.get('q') || '';
        const limit = parseInt(urlObj.searchParams.get('limit')) || 6;
        const suggestions = ai.getSuggestions(query, userHabits, limit);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: suggestions }));
      }

      // GET /api/ai/detect-category?name=xxx — Auto-detect category
      if (req.method === "GET" && req.url.startsWith("/api/ai/detect-category")) {
        const urlObj = new URL(req.url, `http://${req.headers.host}`);
        const name = urlObj.searchParams.get('name') || '';
        const result = ai.detectCategory(name);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: result }));
      }

      // GET /api/ai/recommendations — Personalized recommendations
      if (req.method === "GET" && req.url === "/api/ai/recommendations") {
        const recs = ai.getRecommendations(userHabits, 8);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: recs }));
      }

      // GET /api/ai/trending — Trending habits (time-aware)
      if (req.method === "GET" && req.url === "/api/ai/trending") {
        const trending = ai.getTrendingHabits();
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: trending }));
      }

      // POST /api/ai/analyze — Full analysis for habit input
      if (req.method === "POST" && req.url === "/api/ai/analyze") {
        const body = JSON.parse(await getBody(req));
        const result = ai.analyzeHabitInput(body.query || '', userHabits);
        res.writeHead(200);
        return res.end(JSON.stringify({ success: true, data: result }));
      }

      res.writeHead(404);
      return res.end(JSON.stringify({ success: false, error: "AI route not found" }));
    } catch (e) {
      res.writeHead(500);
      return res.end(JSON.stringify({ success: false, error: e.message }));
    }
  }

  // Habit API Routes
  if (req.url.startsWith("/api/habits")) {
    res.setHeader("Content-Type", "application/json");
    return habitRoutes(req, res);
  }

  // Static file serving
  let filePath = path.join(PUBLIC_DIR, req.url === "/" ? "index.html" : req.url);
  if (!filePath.startsWith(PUBLIC_DIR)) { res.writeHead(403, { "Content-Type": "text/plain" }); return res.end("Forbidden"); }
  serveStaticFile(res, filePath);
});

server.listen(PORT, () => {
  console.log(`🚀 HabitFlow running at http://localhost:${PORT}`);
  console.log(`📋 API: http://localhost:${PORT}/api/habits`);
  console.log(`🔐 Auth: http://localhost:${PORT}/api/auth`);
  console.log(`📧 Email: http://localhost:${PORT}/api/email`);
  console.log(`🔥 Streaks: http://localhost:${PORT}/api/streaks/comparison`);
  console.log(`👥 Collab: http://localhost:${PORT}/api/collab`);
  console.log(`🔔 Notifications: http://localhost:${PORT}/api/notifications`);
  console.log(`🤖 AI Engine: http://localhost:${PORT}/api/ai`);
});
