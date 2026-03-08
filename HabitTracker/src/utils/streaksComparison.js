function getDateString(d) { return d.toISOString().split('T')[0]; }

function getStreaksComparison(habits) {
  const today = new Date();

  // Leaderboard: sort by current streak
  const leaderboard = habits.map(h => ({
    id: h.id,
    name: h.name,
    category: h.category,
    streak: h.streak || 0,
    bestStreak: h.bestStreak || 0,
    totalCompletions: h.totalCompletions || 0,
    completedToday: h.completedToday || false,
  })).sort((a, b) => b.streak - a.streak);

  // 12-week history per habit
  const weeklyHistory = habits.map(h => {
    const weeks = [];
    for (let w = 11; w >= 0; w--) {
      let wc = 0;
      const ws = new Date(today);
      ws.setDate(ws.getDate() - w * 7 - ws.getDay());
      for (let d = 0; d < 7; d++) {
        const dd = new Date(ws); dd.setDate(dd.getDate() + d);
        if (h.completionHistory && h.completionHistory.includes(getDateString(dd))) wc++;
      }
      weeks.push({
        label: ws.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        completions: wc,
      });
    }
    return { id: h.id, name: h.name, category: h.category, weeks };
  });

  // Day-of-week performance per habit
  const dayPerformance = habits.map(h => {
    const dow = [0, 0, 0, 0, 0, 0, 0];
    const dowTotal = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 90; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      dowTotal[d.getDay()]++;
      if (h.completionHistory && h.completionHistory.includes(getDateString(d))) dow[d.getDay()]++;
    }
    return {
      id: h.id,
      name: h.name,
      days: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((label, i) => ({
        label,
        rate: dowTotal[i] > 0 ? Math.round((dow[i] / dowTotal[i]) * 100) : 0,
      })),
    };
  });

  // Streak races: habits racing to milestones
  const milestones = [7, 14, 21, 30, 50, 100];
  const races = [];
  habits.forEach(h => {
    const s = h.streak || 0;
    if (s > 0) {
      const nextMilestone = milestones.find(m => m > s);
      if (nextMilestone) {
        races.push({
          id: h.id,
          name: h.name,
          category: h.category,
          currentStreak: s,
          target: nextMilestone,
          progress: Math.round((s / nextMilestone) * 100),
          daysLeft: nextMilestone - s,
        });
      }
    }
  });
  races.sort((a, b) => b.progress - a.progress);

  // Head-to-head comparison stats
  const comparisonStats = habits.map(h => {
    const history = h.completionHistory || [];
    let last7 = 0, last30 = 0;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      if (history.includes(getDateString(d))) last7++;
    }
    for (let i = 0; i < 30; i++) {
      const d = new Date(today); d.setDate(d.getDate() - i);
      if (history.includes(getDateString(d))) last30++;
    }
    return {
      id: h.id,
      name: h.name,
      category: h.category,
      streak: h.streak || 0,
      bestStreak: h.bestStreak || 0,
      totalCompletions: h.totalCompletions || 0,
      last7Rate: Math.round((last7 / 7) * 100),
      last30Rate: Math.round((last30 / 30) * 100),
    };
  });

  return { leaderboard, weeklyHistory, dayPerformance, races, comparisonStats };
}

module.exports = { getStreaksComparison };
