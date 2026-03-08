/**
 * Collaborative Habits Module
 * Manages groups, shared habits, activity feed, and invitations
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.join(__dirname, '..', '..', 'data');
const COLLAB_FILE = path.join(DATA_DIR, 'collaborative.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

function loadCollab() {
  try {
    if (fs.existsSync(COLLAB_FILE)) return JSON.parse(fs.readFileSync(COLLAB_FILE, 'utf8'));
  } catch (e) {}
  return { groups: [], invites: [], sharedHabits: [], activityFeed: [], nextGroupId: 1, nextSharedId: 1 };
}

function saveCollab(data) {
  fs.writeFileSync(COLLAB_FILE, JSON.stringify(data, null, 2), 'utf8');
}

// Generate a short invite code
function generateInviteCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

// ═══════════════ GROUPS ═══════════════

function createGroup(name, description, creatorName, creatorAvatar) {
  const db = loadCollab();
  const group = {
    id: db.nextGroupId++,
    name,
    description: description || '',
    inviteCode: generateInviteCode(),
    createdAt: new Date().toISOString(),
    members: [{
      name: creatorName || 'You',
      avatar: creatorAvatar || (creatorName ? creatorName.charAt(0).toUpperCase() : 'Y'),
      role: 'admin',
      joinedAt: new Date().toISOString(),
      xp: 0,
      streakDays: 0,
      completionsThisWeek: 0,
    }],
    sharedHabitIds: [],
    challenges: [],
  };
  db.groups.push(group);

  // Add activity
  db.activityFeed.unshift({
    id: Date.now(),
    type: 'group_created',
    groupId: group.id,
    groupName: group.name,
    userName: creatorName || 'You',
    userAvatar: group.members[0].avatar,
    message: `created the group "${group.name}"`,
    timestamp: new Date().toISOString(),
  });

  saveCollab(db);
  return { success: true, group };
}

function getGroups() {
  const db = loadCollab();
  return db.groups.map(g => ({
    ...g,
    memberCount: g.members.length,
    sharedHabitCount: g.sharedHabitIds.length,
  }));
}

function getGroup(groupId) {
  const db = loadCollab();
  return db.groups.find(g => g.id === groupId) || null;
}

function joinGroup(inviteCode, memberName, memberAvatar) {
  const db = loadCollab();
  const group = db.groups.find(g => g.inviteCode === inviteCode.toUpperCase());
  if (!group) return { success: false, error: 'Invalid invite code' };
  
  // Check if already a member
  if (group.members.find(m => m.name === memberName)) {
    return { success: false, error: 'Already a member of this group' };
  }

  const member = {
    name: memberName || 'Anonymous',
    avatar: memberAvatar || (memberName ? memberName.charAt(0).toUpperCase() : 'A'),
    role: 'member',
    joinedAt: new Date().toISOString(),
    xp: 0,
    streakDays: 0,
    completionsThisWeek: 0,
  };
  group.members.push(member);

  db.activityFeed.unshift({
    id: Date.now(),
    type: 'member_joined',
    groupId: group.id,
    groupName: group.name,
    userName: member.name,
    userAvatar: member.avatar,
    message: `joined "${group.name}"`,
    timestamp: new Date().toISOString(),
  });

  saveCollab(db);
  return { success: true, group };
}

function leaveGroup(groupId, memberName) {
  const db = loadCollab();
  const group = db.groups.find(g => g.id === groupId);
  if (!group) return { success: false, error: 'Group not found' };

  group.members = group.members.filter(m => m.name !== memberName);
  
  // Delete group if empty
  if (group.members.length === 0) {
    db.groups = db.groups.filter(g => g.id !== groupId);
  }

  saveCollab(db);
  return { success: true };
}

// ═══════════════ SHARED HABITS ═══════════════

function createSharedHabit(groupId, habitData) {
  const db = loadCollab();
  const group = db.groups.find(g => g.id === groupId);
  if (!group) return { success: false, error: 'Group not found' };

  const shared = {
    id: db.nextSharedId++,
    groupId,
    name: habitData.name,
    description: habitData.description || '',
    frequency: habitData.frequency || 'daily',
    category: habitData.category || 'other',
    createdAt: new Date().toISOString(),
    createdBy: habitData.createdBy || 'You',
    // Track completions per member
    memberProgress: group.members.map(m => ({
      name: m.name,
      avatar: m.avatar,
      completions: [],
      streak: 0,
      bestStreak: 0,
      totalCompletions: 0,
      completedToday: false,
    })),
    cheers: [], // Encouragement system
    milestone: habitData.milestone || 21, // Group goal
  };

  db.sharedHabits.push(shared);
  group.sharedHabitIds.push(shared.id);

  db.activityFeed.unshift({
    id: Date.now(),
    type: 'habit_shared',
    groupId,
    groupName: group.name,
    userName: habitData.createdBy || 'You',
    userAvatar: (group.members.find(m => m.name === (habitData.createdBy || 'You')) || {}).avatar || 'Y',
    habitName: shared.name,
    message: `shared "${shared.name}" with the group`,
    timestamp: new Date().toISOString(),
  });

  saveCollab(db);
  return { success: true, sharedHabit: shared };
}

function getSharedHabits(groupId) {
  const db = loadCollab();
  if (groupId) return db.sharedHabits.filter(sh => sh.groupId === groupId);
  return db.sharedHabits;
}

function toggleSharedHabit(sharedHabitId, memberName) {
  const db = loadCollab();
  const sh = db.sharedHabits.find(s => s.id === sharedHabitId);
  if (!sh) return { success: false, error: 'Shared habit not found' };

  const mp = sh.memberProgress.find(m => m.name === memberName);
  if (!mp) {
    // Auto-add member if they belong to the group
    const group = db.groups.find(g => g.id === sh.groupId);
    if (!group) return { success: false, error: 'Group not found' };
    const gm = group.members.find(m => m.name === memberName);
    if (!gm) return { success: false, error: 'Not a group member' };
    sh.memberProgress.push({
      name: memberName,
      avatar: gm.avatar,
      completions: [],
      streak: 0,
      bestStreak: 0,
      totalCompletions: 0,
      completedToday: false,
    });
    return toggleSharedHabit(sharedHabitId, memberName);
  }

  const today = new Date().toISOString().split('T')[0];
  mp.completedToday = !mp.completedToday;

  if (mp.completedToday) {
    if (!mp.completions.includes(today)) mp.completions.push(today);
    mp.streak = (mp.streak || 0) + 1;
    mp.totalCompletions = (mp.totalCompletions || 0) + 1;
    mp.bestStreak = Math.max(mp.bestStreak || 0, mp.streak);

    // Update group member stats
    const group = db.groups.find(g => g.id === sh.groupId);
    if (group) {
      const gm = group.members.find(m => m.name === memberName);
      if (gm) {
        gm.xp = (gm.xp || 0) + 25;
        gm.completionsThisWeek = (gm.completionsThisWeek || 0) + 1;
        gm.streakDays = Math.max(gm.streakDays || 0, mp.streak);
      }
    }

    // Activity feed
    db.activityFeed.unshift({
      id: Date.now(),
      type: 'habit_completed',
      groupId: sh.groupId,
      groupName: (db.groups.find(g => g.id === sh.groupId) || {}).name || '',
      userName: memberName,
      userAvatar: mp.avatar,
      habitName: sh.name,
      streak: mp.streak,
      message: `completed "${sh.name}" — ${mp.streak} day streak 🔥`,
      timestamp: new Date().toISOString(),
    });

    // Check milestone
    if (mp.streak === sh.milestone) {
      db.activityFeed.unshift({
        id: Date.now() + 1,
        type: 'milestone_reached',
        groupId: sh.groupId,
        groupName: (db.groups.find(g => g.id === sh.groupId) || {}).name || '',
        userName: memberName,
        userAvatar: mp.avatar,
        habitName: sh.name,
        message: `reached the ${sh.milestone}-day milestone for "${sh.name}" 🏆`,
        timestamp: new Date().toISOString(),
      });
    }
  } else {
    mp.completions = mp.completions.filter(d => d !== today);
    mp.streak = Math.max(0, (mp.streak || 0) - 1);
    mp.totalCompletions = Math.max(0, (mp.totalCompletions || 0) - 1);
  }

  // Keep activity feed manageable
  if (db.activityFeed.length > 200) db.activityFeed = db.activityFeed.slice(0, 200);

  saveCollab(db);
  return { success: true, sharedHabit: sh };
}

// ═══════════════ CHEERS (encouragement) ═══════════════

function addCheer(sharedHabitId, fromName, toName, emoji) {
  const db = loadCollab();
  const sh = db.sharedHabits.find(s => s.id === sharedHabitId);
  if (!sh) return { success: false, error: 'Shared habit not found' };

  const cheer = {
    id: Date.now(),
    from: fromName,
    to: toName,
    emoji: emoji || '👏',
    timestamp: new Date().toISOString(),
  };
  sh.cheers.unshift(cheer);
  if (sh.cheers.length > 50) sh.cheers = sh.cheers.slice(0, 50);

  db.activityFeed.unshift({
    id: Date.now(),
    type: 'cheer',
    groupId: sh.groupId,
    userName: fromName,
    userAvatar: fromName.charAt(0).toUpperCase(),
    message: `cheered ${toName} on "${sh.name}" ${emoji}`,
    timestamp: new Date().toISOString(),
  });

  saveCollab(db);
  return { success: true, cheer };
}

// ═══════════════ CHALLENGES ═══════════════

function createChallenge(groupId, challengeData) {
  const db = loadCollab();
  const group = db.groups.find(g => g.id === groupId);
  if (!group) return { success: false, error: 'Group not found' };

  const challenge = {
    id: Date.now(),
    name: challengeData.name || '7-Day Challenge',
    description: challengeData.description || '',
    targetDays: challengeData.targetDays || 7,
    habitName: challengeData.habitName || '',
    startDate: new Date().toISOString().split('T')[0],
    endDate: (() => { const d = new Date(); d.setDate(d.getDate() + (challengeData.targetDays || 7)); return d.toISOString().split('T')[0]; })(),
    createdBy: challengeData.createdBy || 'You',
    participants: group.members.map(m => ({
      name: m.name,
      avatar: m.avatar,
      progress: 0,
      completed: false,
    })),
    active: true,
  };
  
  if (!group.challenges) group.challenges = [];
  group.challenges.push(challenge);

  db.activityFeed.unshift({
    id: Date.now(),
    type: 'challenge_created',
    groupId,
    groupName: group.name,
    userName: challengeData.createdBy || 'You',
    userAvatar: (group.members.find(m => m.name === (challengeData.createdBy || 'You')) || {}).avatar || 'Y',
    message: `started a new challenge: "${challenge.name}" — ${challenge.targetDays} days!`,
    timestamp: new Date().toISOString(),
  });

  saveCollab(db);
  return { success: true, challenge };
}

// ═══════════════ ACTIVITY FEED ═══════════════

function getActivityFeed(groupId, limit) {
  const db = loadCollab();
  let feed = db.activityFeed;
  if (groupId) feed = feed.filter(a => a.groupId === groupId);
  return feed.slice(0, limit || 30);
}

// ═══════════════ GROUP LEADERBOARD ═══════════════

function getGroupLeaderboard(groupId) {
  const db = loadCollab();
  const group = db.groups.find(g => g.id === groupId);
  if (!group) return [];

  return group.members
    .map(m => ({
      name: m.name,
      avatar: m.avatar,
      role: m.role,
      xp: m.xp || 0,
      streakDays: m.streakDays || 0,
      completionsThisWeek: m.completionsThisWeek || 0,
    }))
    .sort((a, b) => b.xp - a.xp);
}

// ═══════════════ COLLAB OVERVIEW ═══════════════

function getCollabOverview(userName) {
  const db = loadCollab();
  // Filter to groups where user is a member
  const groups = userName ? db.groups.filter(g => g.members.some(m => m.name === userName)) : db.groups;
  const totalMembers = groups.reduce((s, g) => s + g.members.length, 0);
  const totalShared = db.sharedHabits.length;
  const activeChallenges = groups.reduce((s, g) => s + (g.challenges || []).filter(c => c.active).length, 0);
  const recentActivity = db.activityFeed.slice(0, 15);

  return {
    groups: groups.map(g => ({
      id: g.id,
      name: g.name,
      description: g.description,
      inviteCode: g.inviteCode,
      memberCount: g.members.length,
      members: g.members.map(m => ({ name: m.name, avatar: m.avatar, role: m.role, xp: m.xp || 0 })),
      sharedHabitCount: g.sharedHabitIds.length,
      activeChallenges: (g.challenges || []).filter(c => c.active).length,
      challenges: g.challenges || [],
    })),
    sharedHabits: db.sharedHabits.map(sh => ({
      ...sh,
      groupName: (groups.find(g => g.id === sh.groupId) || {}).name || 'Unknown',
      completionRate: sh.memberProgress.length > 0 
        ? Math.round((sh.memberProgress.filter(m => m.completedToday).length / sh.memberProgress.length) * 100) 
        : 0,
      topStreak: sh.memberProgress.reduce((m, p) => Math.max(m, p.streak || 0), 0),
    })),
    recentActivity,
    stats: {
      totalGroups: groups.length,
      totalMembers,
      totalShared,
      activeChallenges,
    },
  };
}

module.exports = {
  createGroup, getGroups, getGroup, joinGroup, leaveGroup,
  createSharedHabit, getSharedHabits, toggleSharedHabit,
  addCheer, createChallenge,
  getActivityFeed, getGroupLeaderboard, getCollabOverview,
  loadCollab, saveCollab,
};
