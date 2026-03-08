const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const EMAIL_SETTINGS_FILE = path.join(DATA_DIR, 'emailSettings.json');

function loadEmailSettings() {
  try {
    if (fs.existsSync(EMAIL_SETTINGS_FILE)) return JSON.parse(fs.readFileSync(EMAIL_SETTINGS_FILE, 'utf8'));
  } catch (e) {}
  return { enabled: false, email: '', reportDay: 'monday', reportTime: '09:00', lastSent: null };
}

function saveEmailSettings(settings) {
  fs.writeFileSync(EMAIL_SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
}

function generateWeeklyReport(habits) {
  const today = new Date();
  const weekAgo = new Date(today); weekAgo.setDate(weekAgo.getDate() - 7);
  
  let weeklyCompletions = 0;
  let totalPossible = habits.length * 7;
  const habitStats = [];

  habits.forEach(h => {
    let wc = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      if (h.completionHistory && h.completionHistory.includes(ds)) wc++;
    }
    weeklyCompletions += wc;
    habitStats.push({
      name: h.name,
      category: h.category,
      completions: wc,
      streak: h.streak || 0,
      bestStreak: h.bestStreak || 0,
      rate: Math.round((wc / 7) * 100),
    });
  });

  const completionRate = totalPossible > 0 ? Math.round((weeklyCompletions / totalPossible) * 100) : 0;
  const activeStreaks = habits.filter(h => (h.streak || 0) > 0).length;
  const bestStreak = habits.reduce((m, h) => Math.max(m, h.bestStreak || 0), 0);

  // Generate previous week for comparison
  let prevWeekCompletions = 0;
  habits.forEach(h => {
    for (let i = 7; i < 14; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      const ds = d.toISOString().split('T')[0];
      if (h.completionHistory && h.completionHistory.includes(ds)) prevWeekCompletions++;
    }
  });
  const prevRate = totalPossible > 0 ? Math.round((prevWeekCompletions / totalPossible) * 100) : 0;
  const trend = completionRate - prevRate;

  const topHabits = habitStats.sort((a, b) => b.completions - a.completions).slice(0, 5);

  let motivationalMsg = '';
  if (completionRate >= 90) motivationalMsg = '🏆 Outstanding week! You\'re absolutely crushing it!';
  else if (completionRate >= 70) motivationalMsg = '💪 Great job! Keep up the fantastic momentum!';
  else if (completionRate >= 50) motivationalMsg = '👍 Solid progress! Push a bit harder next week!';
  else if (completionRate >= 30) motivationalMsg = '🌱 Room to grow! Focus on consistency this week.';
  else motivationalMsg = '🚀 Every journey begins somewhere. Let\'s make next week count!';

  // Generate HTML email report
  const html = `<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width"><style>
body{margin:0;padding:0;background:#f5f5f5;font-family:-apple-system,BlinkMacSystemFont,sans-serif;color:#333}
.container{max-width:600px;margin:0 auto;background:#fff;border-radius:12px;overflow:hidden;box-shadow:0 2px 8px rgba(0,0,0,.1)}
.header{background:linear-gradient(135deg,#FF6B6B,#FF8E53,#FFE66D);padding:32px 24px;text-align:center;color:#fff}
.header h1{margin:0 0 4px;font-size:22px;font-weight:800}
.header p{margin:0;opacity:.9;font-size:14px}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:24px;background:#fafafa}
.stat{text-align:center}
.stat-val{font-size:24px;font-weight:800;color:#FF6B6B}
.stat-lbl{font-size:11px;color:#888;margin-top:2px}
.section{padding:20px 24px}
.section h2{font-size:16px;color:#333;margin:0 0 12px;font-weight:700}
.habit-row{display:flex;align-items:center;padding:10px 12px;border-radius:8px;background:#f8f9fc;margin-bottom:8px}
.habit-name{flex:1;font-weight:600;font-size:14px}
.habit-stat{font-size:13px;color:#666;margin-left:8px}
.habit-bar{height:4px;background:#eee;border-radius:2px;margin-top:6px}
.habit-fill{height:100%;border-radius:2px;background:linear-gradient(90deg,#FF6B6B,#FFE66D)}
.trend{text-align:center;padding:16px;background:#f0fff4;border-radius:8px;margin:16px 24px;font-size:14px}
.trend.down{background:#fff5f5}
.motivational{text-align:center;padding:20px 24px;font-size:15px;font-weight:600;color:#555}
.footer{text-align:center;padding:20px;color:#aaa;font-size:12px;border-top:1px solid #eee}
</style></head><body><div class="container">
<div class="header"><h1>📊 Your Weekly HabitFlow Report</h1><p>${weekAgo.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} — ${today.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}</p></div>
<div class="stats"><div class="stat"><div class="stat-val">${weeklyCompletions}</div><div class="stat-lbl">Completions</div></div><div class="stat"><div class="stat-val">${completionRate}%</div><div class="stat-lbl">Rate</div></div><div class="stat"><div class="stat-val">${activeStreaks}</div><div class="stat-lbl">Active Streaks</div></div><div class="stat"><div class="stat-val">${bestStreak}</div><div class="stat-lbl">Best Streak</div></div></div>
<div class="trend ${trend >= 0 ? '' : 'down'}">${trend >= 0 ? '📈' : '📉'} ${Math.abs(trend)}% ${trend >= 0 ? 'improvement' : 'decrease'} from last week</div>
<div class="section"><h2>🏅 Top Habits This Week</h2>${topHabits.map(h => `<div class="habit-row"><span class="habit-name">${h.name}</span><span class="habit-stat">${h.completions}/7 · 🔥 ${h.streak}</span></div><div class="habit-bar"><div class="habit-fill" style="width:${h.rate}%"></div></div>`).join('')}</div>
<div class="motivational">${motivationalMsg}</div>
<div class="footer">HabitFlow — Build Better Habits<br>You're receiving this because you enabled weekly reports.</div>
</div></body></html>`;

  return {
    subject: `HabitFlow Weekly Report — ${completionRate}% Completion Rate`,
    html,
    summary: { weeklyCompletions, completionRate, activeStreaks, bestStreak, trend, topHabits, motivationalMsg },
  };
}

module.exports = { loadEmailSettings, saveEmailSettings, generateWeeklyReport };
