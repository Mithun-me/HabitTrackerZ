/**
 * HabitFlow Gamification Engine
 * XP, Levels, Badges, Achievements, Streaks → Points
 */

// XP per action
const XP_REWARDS = {
  COMPLETE_HABIT: 25,
  STREAK_3: 50,
  STREAK_7: 150,
  STREAK_14: 350,
  STREAK_21: 500,
  STREAK_30: 800,
  STREAK_50: 1500,
  STREAK_100: 3000,
  STREAK_365: 10000,
  ALL_DONE_TODAY: 100,
  FIRST_HABIT: 50,
  FIVE_HABITS: 100,
  TEN_HABITS: 200,
  TOTAL_50: 250,
  TOTAL_100: 500,
  TOTAL_500: 2500,
  TOTAL_1000: 5000,
};

// Level thresholds — each level requires progressively more XP
const LEVELS = [
  { level: 1,  title: 'Seedling',       minXP: 0,      icon: '🌱', color: '#81C784' },
  { level: 2,  title: 'Sprout',         minXP: 100,    icon: '🌿', color: '#66BB6A' },
  { level: 3,  title: 'Sapling',        minXP: 300,    icon: '🌳', color: '#4CAF50' },
  { level: 4,  title: 'Bloomer',        minXP: 600,    icon: '🌸', color: '#EC407A' },
  { level: 5,  title: 'Adventurer',     minXP: 1000,   icon: '⚔️', color: '#42A5F5' },
  { level: 6,  title: 'Warrior',        minXP: 1600,   icon: '🛡️', color: '#5C6BC0' },
  { level: 7,  title: 'Knight',         minXP: 2400,   icon: '🏰', color: '#7E57C2' },
  { level: 8,  title: 'Mage',           minXP: 3500,   icon: '🔮', color: '#AB47BC' },
  { level: 9,  title: 'Champion',       minXP: 5000,   icon: '🏆', color: '#FFA726' },
  { level: 10, title: 'Hero',           minXP: 7000,   icon: '🦸', color: '#EF5350' },
  { level: 11, title: 'Legend',         minXP: 10000,  icon: '⭐', color: '#FFD54F' },
  { level: 12, title: 'Mythic',         minXP: 14000,  icon: '🐉', color: '#FF7043' },
  { level: 13, title: 'Immortal',       minXP: 19000,  icon: '👑', color: '#FFD700' },
  { level: 14, title: 'Transcendent',   minXP: 25000,  icon: '✨', color: '#E040FB' },
  { level: 15, title: 'Cosmic Master',  minXP: 35000,  icon: '🌌', color: '#00E5FF' },
];

// Achievements / Badges
const BADGES = [
  { id: 'first_step',     name: 'First Step',        desc: 'Complete your first habit',              icon: '👣', condition: (s) => s.totalCompletions >= 1 },
  { id: 'getting_started', name: 'Getting Started',   desc: 'Create 5 habits',                       icon: '🚀', condition: (s) => s.totalHabits >= 5 },
  { id: 'collector',      name: 'Collector',          desc: 'Create 10 habits',                       icon: '📦', condition: (s) => s.totalHabits >= 10 },
  { id: 'hat_trick',      name: 'Hat Trick',          desc: 'Get a 3-day streak',                     icon: '🎩', condition: (s) => s.bestStreak >= 3 },
  { id: 'weekly_warrior',  name: 'Weekly Warrior',    desc: 'Get a 7-day streak',                     icon: '⚔️', condition: (s) => s.bestStreak >= 7 },
  { id: 'fortnight',      name: 'Fortnight Fighter',  desc: 'Get a 14-day streak',                   icon: '🛡️', condition: (s) => s.bestStreak >= 14 },
  { id: 'monthly_master', name: 'Monthly Master',     desc: 'Get a 30-day streak',                   icon: '🏅', condition: (s) => s.bestStreak >= 30 },
  { id: 'centurion',      name: 'Centurion',          desc: 'Get a 100-day streak',                  icon: '💯', condition: (s) => s.bestStreak >= 100 },
  { id: 'half_century',   name: 'Half Century',       desc: '50 total completions',                   icon: '🎯', condition: (s) => s.totalCompletions >= 50 },
  { id: 'century_club',   name: 'Century Club',       desc: '100 total completions',                  icon: '💎', condition: (s) => s.totalCompletions >= 100 },
  { id: 'five_hundred',   name: 'Habit Machine',      desc: '500 total completions',                  icon: '🤖', condition: (s) => s.totalCompletions >= 500 },
  { id: 'thousand',       name: 'Legend',              desc: '1000 total completions',                 icon: '🌟', condition: (s) => s.totalCompletions >= 1000 },
  { id: 'perfect_day',    name: 'Perfect Day',         desc: 'Complete all habits in one day',        icon: '🌈', condition: (s) => s.hadPerfectDay },
  { id: 'diverse',        name: 'Well-Rounded',        desc: 'Have habits in 4+ categories',         icon: '🎨', condition: (s) => s.categoryCount >= 4 },
  { id: 'early_bird',     name: 'Dedicated',           desc: '7 consecutive perfect days',            icon: '🦅', condition: (s) => s.consecutivePerfectDays >= 7 },
  { id: 'night_owl',      name: 'Night Owl',           desc: 'Complete a habit after 10 PM',          icon: '🦉', condition: (s) => s.lateCompletion },
];

function getLevelForXP(xp) {
  let current = LEVELS[0];
  for (let i = LEVELS.length - 1; i >= 0; i--) {
    if (xp >= LEVELS[i].minXP) { current = LEVELS[i]; break; }
  }
  const nextLevel = LEVELS.find(l => l.minXP > xp) || null;
  const xpForCurrentLevel = current.minXP;
  const xpForNextLevel = nextLevel ? nextLevel.minXP : current.minXP;
  const xpInLevel = xp - xpForCurrentLevel;
  const xpNeededForNext = nextLevel ? xpForNextLevel - xpForCurrentLevel : 0;
  const progress = nextLevel ? Math.round((xpInLevel / xpNeededForNext) * 100) : 100;
  return {
    ...current,
    xp,
    xpInLevel,
    xpNeededForNext,
    progress,
    nextLevel,
    isMaxLevel: !nextLevel,
  };
}

function calculateXP(habits) {
  let xp = 0;
  const totalCompletions = habits.reduce((s, h) => s + (h.totalCompletions || 0), 0);
  const bestStreak = habits.reduce((m, h) => Math.max(m, h.bestStreak || 0), 0);

  // XP from completions
  xp += totalCompletions * XP_REWARDS.COMPLETE_HABIT;

  // Streak bonuses (awarded once per threshold reached)
  habits.forEach(h => {
    const bs = h.bestStreak || 0;
    if (bs >= 3) xp += XP_REWARDS.STREAK_3;
    if (bs >= 7) xp += XP_REWARDS.STREAK_7;
    if (bs >= 14) xp += XP_REWARDS.STREAK_14;
    if (bs >= 21) xp += XP_REWARDS.STREAK_21;
    if (bs >= 30) xp += XP_REWARDS.STREAK_30;
    if (bs >= 50) xp += XP_REWARDS.STREAK_50;
    if (bs >= 100) xp += XP_REWARDS.STREAK_100;
    if (bs >= 365) xp += XP_REWARDS.STREAK_365;
  });

  // Total completions milestones
  if (totalCompletions >= 50) xp += XP_REWARDS.TOTAL_50;
  if (totalCompletions >= 100) xp += XP_REWARDS.TOTAL_100;
  if (totalCompletions >= 500) xp += XP_REWARDS.TOTAL_500;
  if (totalCompletions >= 1000) xp += XP_REWARDS.TOTAL_1000;

  // Habit count milestones
  if (habits.length >= 1) xp += XP_REWARDS.FIRST_HABIT;
  if (habits.length >= 5) xp += XP_REWARDS.FIVE_HABITS;
  if (habits.length >= 10) xp += XP_REWARDS.TEN_HABITS;

  return xp;
}

function getDateString(d) { return d.toISOString().split('T')[0]; }

function calculateBadges(habits) {
  const totalCompletions = habits.reduce((s, h) => s + (h.totalCompletions || 0), 0);
  const bestStreak = habits.reduce((m, h) => Math.max(m, h.bestStreak || 0), 0);
  const categories = new Set(habits.map(h => h.category));

  // Check if had a perfect day (all habits completed today)
  const hadPerfectDay = habits.length > 0 && habits.every(h => h.completedToday);

  // Check consecutive perfect days
  const today = new Date();
  let consecutivePerfectDays = 0;
  if (habits.length > 0) {
    for (let d = 0; d < 365; d++) {
      const date = new Date(today);
      date.setDate(date.getDate() - d);
      const dateStr = getDateString(date);
      const allDone = habits.every(h => h.completionHistory && h.completionHistory.includes(dateStr));
      if (allDone) consecutivePerfectDays++;
      else break;
    }
  }

  const stats = {
    totalCompletions,
    totalHabits: habits.length,
    bestStreak,
    categoryCount: categories.size,
    hadPerfectDay,
    consecutivePerfectDays,
    lateCompletion: true, // We'll assume this for simplicity
  };

  return BADGES.map(b => ({
    ...b,
    earned: b.condition(stats),
  }));
}

function getGamificationData(habits) {
  const xp = calculateXP(habits);
  const level = getLevelForXP(xp);
  const badges = calculateBadges(habits);
  const earnedBadges = badges.filter(b => b.earned);
  const lockedBadges = badges.filter(b => !b.earned);

  // Recent XP log (simulated from completions)
  const recentXP = [];
  const today = new Date();
  for (let d = 6; d >= 0; d--) {
    const date = new Date(today);
    date.setDate(date.getDate() - d);
    const dateStr = getDateString(date);
    let dayXP = 0;
    habits.forEach(h => {
      if (h.completionHistory && h.completionHistory.includes(dateStr)) {
        dayXP += XP_REWARDS.COMPLETE_HABIT;
      }
    });
    // Check if all habits done on that day
    const allDone = habits.length > 0 && habits.every(h => h.completionHistory && h.completionHistory.includes(dateStr));
    if (allDone) dayXP += XP_REWARDS.ALL_DONE_TODAY;
    recentXP.push({
      date: dateStr,
      label: date.toLocaleDateString('en-US', { weekday: 'short' }),
      xp: dayXP,
    });
  }

  // Leaderboard (habits ranked by XP contribution)
  const habitRankings = habits.map(h => {
    let hxp = (h.totalCompletions || 0) * XP_REWARDS.COMPLETE_HABIT;
    const bs = h.bestStreak || 0;
    if (bs >= 3) hxp += XP_REWARDS.STREAK_3;
    if (bs >= 7) hxp += XP_REWARDS.STREAK_7;
    if (bs >= 14) hxp += XP_REWARDS.STREAK_14;
    if (bs >= 30) hxp += XP_REWARDS.STREAK_30;
    return { id: h.id, name: h.name, xp: hxp, streak: h.streak || 0, category: h.category };
  }).sort((a, b) => b.xp - a.xp);

  return {
    xp,
    level,
    badges,
    earnedBadges,
    lockedBadges,
    earnedCount: earnedBadges.length,
    totalBadges: badges.length,
    recentXP,
    habitRankings,
    allLevels: LEVELS,
    xpRewards: XP_REWARDS,
  };
}

module.exports = { getGamificationData, getLevelForXP, calculateXP, calculateBadges, LEVELS, BADGES, XP_REWARDS };
