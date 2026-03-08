/**
 * HabitFlow AI Engine — Smart Habit Suggestions & Auto-Categorization
 * 
 * A comprehensive local AI engine that provides:
 * - Real-time habit suggestions as users type
 * - Smart category auto-detection from habit names
 * - Personalized recommendations based on existing habits
 * - Trending habit suggestions
 * - Complementary habit analysis
 * 
 * No external APIs or dependencies needed — works 100% offline.
 */

// ═══════════════════════════════════════════════════════════
// KNOWLEDGE BASE — Comprehensive habit database with metadata
// ═══════════════════════════════════════════════════════════

const HABIT_KNOWLEDGE_BASE = [
  // ── HEALTH ──
  { name: 'Morning Exercise', category: 'health', frequency: 'daily', icon: '🏃', description: '30 minutes of physical activity to start the day', tags: ['exercise', 'morning', 'fitness', 'workout', 'run', 'gym'], difficulty: 'medium', popularity: 95, complementary: ['Drink Water', 'Healthy Breakfast', 'Stretch'] },
  { name: 'Drink 8 Glasses of Water', category: 'health', frequency: 'daily', icon: '💧', description: 'Stay hydrated throughout the day', tags: ['water', 'hydration', 'drink', 'health', 'liquid'], difficulty: 'easy', popularity: 98, complementary: ['Healthy Eating', 'Morning Exercise'] },
  { name: 'Take a Walk', category: 'health', frequency: 'daily', icon: '🚶', description: '20 minute walk outdoors for fresh air', tags: ['walk', 'outdoor', 'steps', 'nature', 'stroll'], difficulty: 'easy', popularity: 88, complementary: ['Morning Exercise', 'Meditate'] },
  { name: 'Stretch Routine', category: 'health', frequency: 'daily', icon: '🤸', description: '10 minutes of flexibility stretching', tags: ['stretch', 'flexibility', 'yoga', 'warm-up', 'body'], difficulty: 'easy', popularity: 82, complementary: ['Morning Exercise', 'Yoga'] },
  { name: 'No Junk Food', category: 'health', frequency: 'daily', icon: '🚫', description: 'Avoid processed and junk foods', tags: ['food', 'junk', 'diet', 'eat', 'healthy', 'nutrition', 'clean'], difficulty: 'hard', popularity: 76, complementary: ['Cook a Healthy Meal', 'Drink Water'] },
  { name: 'Cook a Healthy Meal', category: 'health', frequency: 'daily', icon: '🥗', description: 'Prepare a nutritious home-cooked meal', tags: ['cook', 'meal', 'food', 'healthy', 'kitchen', 'nutrition', 'recipe'], difficulty: 'medium', popularity: 80, complementary: ['No Junk Food', 'Meal Prep'] },
  { name: 'Sleep 8 Hours', category: 'health', frequency: 'daily', icon: '😴', description: 'Get a full 8 hours of quality sleep', tags: ['sleep', 'rest', 'bed', 'night', 'hours', 'early'], difficulty: 'medium', popularity: 92, complementary: ['Early to Bed', 'No Screen Before Sleep'] },
  { name: 'Early to Bed', category: 'health', frequency: 'daily', icon: '🌙', description: 'Be in bed before 11 PM', tags: ['bed', 'sleep', 'early', 'night', 'evening', 'routine'], difficulty: 'medium', popularity: 85, complementary: ['Sleep 8 Hours', 'Evening Routine'] },
  { name: 'No Screen Before Sleep', category: 'health', frequency: 'daily', icon: '📵', description: 'Avoid screens 30 min before bed', tags: ['screen', 'phone', 'sleep', 'blue light', 'night', 'digital'], difficulty: 'hard', popularity: 70, complementary: ['Early to Bed', 'Read Before Sleep'] },
  { name: 'Yoga Session', category: 'health', frequency: 'daily', icon: '🧘‍♂️', description: '20-30 minutes of yoga practice', tags: ['yoga', 'pose', 'flexibility', 'balance', 'body', 'mind'], difficulty: 'medium', popularity: 84, complementary: ['Meditate', 'Stretch Routine'] },
  { name: 'Track Calories', category: 'health', frequency: 'daily', icon: '📊', description: 'Log your daily food intake', tags: ['calories', 'track', 'food', 'diet', 'count', 'log', 'nutrition'], difficulty: 'medium', popularity: 72, complementary: ['Cook a Healthy Meal', 'No Junk Food'] },
  { name: 'Take Vitamins', category: 'health', frequency: 'daily', icon: '💊', description: 'Take daily vitamins and supplements', tags: ['vitamin', 'supplement', 'pill', 'health', 'morning'], difficulty: 'easy', popularity: 78, complementary: ['Drink Water', 'Healthy Breakfast'] },
  { name: 'Healthy Breakfast', category: 'health', frequency: 'daily', icon: '🥣', description: 'Start the day with a nutritious breakfast', tags: ['breakfast', 'morning', 'meal', 'eat', 'healthy', 'nutrition'], difficulty: 'easy', popularity: 86, complementary: ['Morning Exercise', 'Take Vitamins'] },
  { name: 'Cold Shower', category: 'health', frequency: 'daily', icon: '🚿', description: 'Take a cold shower for energy and immunity', tags: ['cold', 'shower', 'ice', 'morning', 'energy', 'wim hof'], difficulty: 'hard', popularity: 65, complementary: ['Morning Exercise', 'Meditate'] },
  { name: 'Drink Green Tea', category: 'health', frequency: 'daily', icon: '🍵', description: 'Have a cup of green tea for antioxidants', tags: ['tea', 'green', 'drink', 'antioxidant', 'healthy'], difficulty: 'easy', popularity: 74, complementary: ['Drink Water', 'No Coffee After 2PM'] },
  { name: '10,000 Steps', category: 'health', frequency: 'daily', icon: '👟', description: 'Walk at least 10,000 steps daily', tags: ['steps', 'walk', 'pedometer', 'exercise', 'move', '10000'], difficulty: 'medium', popularity: 89, complementary: ['Take a Walk', 'Morning Exercise'] },
  { name: 'Floss Teeth', category: 'health', frequency: 'daily', icon: '🦷', description: 'Floss teeth before bed', tags: ['floss', 'teeth', 'dental', 'hygiene', 'oral'], difficulty: 'easy', popularity: 68, complementary: ['Morning Routine', 'Evening Routine'] },
  { name: 'Posture Check', category: 'health', frequency: 'daily', icon: '🧍', description: 'Check and correct posture throughout the day', tags: ['posture', 'back', 'spine', 'sit', 'stand', 'ergonomic'], difficulty: 'easy', popularity: 62, complementary: ['Stretch Routine', 'Take Breaks'] },

  // ── LEARNING ──
  { name: 'Read 30 Minutes', category: 'learning', frequency: 'daily', icon: '📖', description: 'Read a book or educational material', tags: ['read', 'book', 'learn', 'study', 'page', 'chapter', 'literature'], difficulty: 'medium', popularity: 94, complementary: ['Write Journal', 'Learn New Word'] },
  { name: 'Learn a New Word', category: 'learning', frequency: 'daily', icon: '🔤', description: 'Expand your vocabulary daily', tags: ['word', 'vocabulary', 'language', 'learn', 'dictionary'], difficulty: 'easy', popularity: 70, complementary: ['Read 30 Minutes', 'Language Practice'] },
  { name: 'Practice Coding', category: 'learning', frequency: 'daily', icon: '💻', description: 'Write code or solve programming challenges', tags: ['code', 'programming', 'software', 'develop', 'tech', 'practice', 'leetcode', 'algorithm'], difficulty: 'medium', popularity: 78, complementary: ['Build a Project', 'Learn New Technology'] },
  { name: 'Learn Something New', category: 'learning', frequency: 'weekly', icon: '🧠', description: 'Take an online lesson or tutorial', tags: ['learn', 'course', 'tutorial', 'skill', 'education', 'new', 'online'], difficulty: 'medium', popularity: 82, complementary: ['Read 30 Minutes', 'Practice Coding'] },
  { name: 'Practice Instrument', category: 'learning', frequency: 'daily', icon: '🎸', description: '20 minutes of music practice', tags: ['music', 'instrument', 'guitar', 'piano', 'practice', 'play', 'song'], difficulty: 'medium', popularity: 72, complementary: ['Listen to Music', 'Creative Time'] },
  { name: 'Language Practice', category: 'learning', frequency: 'daily', icon: '🌍', description: 'Practice a foreign language for 15 minutes', tags: ['language', 'foreign', 'duolingo', 'spanish', 'french', 'practice', 'speak'], difficulty: 'medium', popularity: 80, complementary: ['Learn New Word', 'Read 30 Minutes'] },
  { name: 'Watch Educational Video', category: 'learning', frequency: 'daily', icon: '🎥', description: 'Watch a TED talk or educational content', tags: ['video', 'ted', 'educational', 'watch', 'learn', 'documentary'], difficulty: 'easy', popularity: 76, complementary: ['Learn Something New', 'Take Notes'] },
  { name: 'Take Notes', category: 'learning', frequency: 'daily', icon: '📝', description: 'Write notes about what you learned today', tags: ['notes', 'write', 'summary', 'learn', 'review', 'knowledge'], difficulty: 'easy', popularity: 68, complementary: ['Read 30 Minutes', 'Learn Something New'] },
  { name: 'Teach Someone', category: 'learning', frequency: 'weekly', icon: '👨‍🏫', description: 'Share knowledge by teaching others', tags: ['teach', 'share', 'explain', 'mentor', 'help', 'knowledge'], difficulty: 'medium', popularity: 58, complementary: ['Learn Something New', 'Read 30 Minutes'] },
  { name: 'Solve a Puzzle', category: 'learning', frequency: 'daily', icon: '🧩', description: 'Solve a puzzle or brain teaser', tags: ['puzzle', 'brain', 'teaser', 'logic', 'sudoku', 'crossword', 'chess'], difficulty: 'easy', popularity: 64, complementary: ['Read 30 Minutes', 'Practice Coding'] },
  { name: 'Listen to Podcast', category: 'learning', frequency: 'daily', icon: '🎧', description: 'Listen to an educational podcast', tags: ['podcast', 'listen', 'audio', 'learn', 'educational', 'episode'], difficulty: 'easy', popularity: 82, complementary: ['Read 30 Minutes', 'Take Notes'] },

  // ── PRODUCTIVITY ──
  { name: 'No Social Media', category: 'productivity', frequency: 'daily', icon: '📵', description: 'Limit or avoid social media scrolling', tags: ['social', 'media', 'phone', 'scroll', 'instagram', 'twitter', 'tiktok', 'distraction'], difficulty: 'hard', popularity: 85, complementary: ['Deep Work Session', 'Focus Time'] },
  { name: 'Weekly Review', category: 'productivity', frequency: 'weekly', icon: '📋', description: 'Review goals and plan the next week', tags: ['review', 'plan', 'goals', 'week', 'organize', 'reflect'], difficulty: 'medium', popularity: 78, complementary: ['Morning Planning', 'Set Daily Goals'] },
  { name: 'Digital Declutter', category: 'productivity', frequency: 'monthly', icon: '🗂️', description: 'Clean up files, emails, and apps', tags: ['digital', 'clean', 'organize', 'files', 'email', 'declutter'], difficulty: 'medium', popularity: 62, complementary: ['Deep Clean Room', 'Organize Workspace'] },
  { name: 'Budget Review', category: 'productivity', frequency: 'monthly', icon: '💰', description: 'Review and plan monthly finances', tags: ['budget', 'finance', 'money', 'review', 'spending', 'save', 'expense'], difficulty: 'medium', popularity: 72, complementary: ['Track Expenses', 'Financial Goals'] },
  { name: 'Deep Clean Room', category: 'productivity', frequency: 'weekly', icon: '🧹', description: 'Thorough cleaning and organizing', tags: ['clean', 'room', 'tidy', 'organize', 'home', 'declutter'], difficulty: 'medium', popularity: 74, complementary: ['Make Bed', 'Digital Declutter'] },
  { name: 'Make Bed', category: 'productivity', frequency: 'daily', icon: '🛏️', description: 'Make your bed first thing in the morning', tags: ['bed', 'make', 'morning', 'routine', 'tidy', 'clean'], difficulty: 'easy', popularity: 90, complementary: ['Morning Routine', 'Deep Clean Room'] },
  { name: 'Morning Planning', category: 'productivity', frequency: 'daily', icon: '📋', description: 'Plan your day every morning', tags: ['plan', 'morning', 'schedule', 'goals', 'day', 'organize', 'todo'], difficulty: 'easy', popularity: 88, complementary: ['Set Daily Goals', 'Weekly Review'] },
  { name: 'Set Daily Goals', category: 'productivity', frequency: 'daily', icon: '🎯', description: 'Write down 3 goals for today', tags: ['goals', 'daily', 'set', 'target', 'priority', 'focus', 'three'], difficulty: 'easy', popularity: 86, complementary: ['Morning Planning', 'Evening Review'] },
  { name: 'Deep Work Session', category: 'productivity', frequency: 'daily', icon: '⚡', description: '90 minutes of focused, uninterrupted work', tags: ['deep', 'work', 'focus', 'concentrate', 'pomodoro', 'session', 'productive'], difficulty: 'hard', popularity: 80, complementary: ['No Social Media', 'Focus Time'] },
  { name: 'Inbox Zero', category: 'productivity', frequency: 'daily', icon: '📧', description: 'Process all emails to zero inbox', tags: ['email', 'inbox', 'zero', 'organize', 'respond', 'mail'], difficulty: 'medium', popularity: 68, complementary: ['Morning Planning', 'Digital Declutter'] },
  { name: 'Time Block Schedule', category: 'productivity', frequency: 'daily', icon: '⏰', description: 'Block schedule your entire day', tags: ['time', 'block', 'schedule', 'calendar', 'plan', 'organize'], difficulty: 'medium', popularity: 74, complementary: ['Morning Planning', 'Set Daily Goals'] },
  { name: 'Track Expenses', category: 'productivity', frequency: 'daily', icon: '💳', description: 'Log all daily expenses', tags: ['expense', 'track', 'money', 'finance', 'log', 'spend', 'budget'], difficulty: 'easy', popularity: 66, complementary: ['Budget Review', 'Financial Goals'] },
  { name: 'Organize Workspace', category: 'productivity', frequency: 'daily', icon: '🗄️', description: 'Keep your workspace clean and organized', tags: ['workspace', 'desk', 'organize', 'clean', 'tidy', 'office'], difficulty: 'easy', popularity: 72, complementary: ['Make Bed', 'Deep Clean Room'] },
  { name: 'Limit Screen Time', category: 'productivity', frequency: 'daily', icon: '📱', description: 'Keep total screen time under 4 hours', tags: ['screen', 'time', 'phone', 'limit', 'digital', 'detox'], difficulty: 'hard', popularity: 78, complementary: ['No Social Media', 'Read 30 Minutes'] },

  // ── MINDFULNESS ──
  { name: 'Meditate', category: 'mindfulness', frequency: 'daily', icon: '🧘', description: '10-15 minutes of meditation', tags: ['meditate', 'meditation', 'mindful', 'calm', 'breath', 'zen', 'peace'], difficulty: 'medium', popularity: 93, complementary: ['Deep Breathing', 'Practice Gratitude'] },
  { name: 'Write Journal', category: 'mindfulness', frequency: 'daily', icon: '✍️', description: 'Reflect on your day in a journal', tags: ['journal', 'write', 'diary', 'reflect', 'thought', 'entry', 'writing'], difficulty: 'easy', popularity: 87, complementary: ['Practice Gratitude', 'Evening Review'] },
  { name: 'Practice Gratitude', category: 'mindfulness', frequency: 'daily', icon: '🙏', description: 'Write 3 things you are grateful for', tags: ['gratitude', 'grateful', 'thankful', 'appreciate', 'positive', 'three'], difficulty: 'easy', popularity: 91, complementary: ['Write Journal', 'Meditate'] },
  { name: 'Deep Breathing', category: 'mindfulness', frequency: 'daily', icon: '🌬️', description: '5 minutes of deep breathing exercises', tags: ['breathing', 'deep', 'breath', 'relax', 'calm', 'exercise', 'box'], difficulty: 'easy', popularity: 80, complementary: ['Meditate', 'Yoga Session'] },
  { name: 'Evening Reflection', category: 'mindfulness', frequency: 'daily', icon: '🌅', description: 'Reflect on what went well today', tags: ['evening', 'reflect', 'review', 'night', 'day', 'thought'], difficulty: 'easy', popularity: 76, complementary: ['Write Journal', 'Practice Gratitude'] },
  { name: 'Mindful Eating', category: 'mindfulness', frequency: 'daily', icon: '🍽️', description: 'Eat slowly and mindfully without distractions', tags: ['mindful', 'eat', 'food', 'slow', 'conscious', 'meal'], difficulty: 'medium', popularity: 64, complementary: ['Cook a Healthy Meal', 'Meditate'] },
  { name: 'Digital Detox Hour', category: 'mindfulness', frequency: 'daily', icon: '🔕', description: 'One hour completely device-free', tags: ['digital', 'detox', 'phone', 'unplug', 'offline', 'break'], difficulty: 'medium', popularity: 72, complementary: ['Meditate', 'Read 30 Minutes'] },
  { name: 'Positive Affirmations', category: 'mindfulness', frequency: 'daily', icon: '💫', description: 'Repeat positive affirmations each morning', tags: ['affirmation', 'positive', 'morning', 'mantra', 'self', 'belief'], difficulty: 'easy', popularity: 74, complementary: ['Practice Gratitude', 'Meditate'] },
  { name: 'Mindful Walk', category: 'mindfulness', frequency: 'daily', icon: '🌿', description: 'Walk mindfully, focusing on the present', tags: ['walk', 'mindful', 'present', 'nature', 'aware', 'slow'], difficulty: 'easy', popularity: 68, complementary: ['Take a Walk', 'Meditate'] },
  { name: 'Body Scan', category: 'mindfulness', frequency: 'daily', icon: '🧬', description: 'Do a full body scan relaxation exercise', tags: ['body', 'scan', 'relax', 'tension', 'awareness', 'progressive'], difficulty: 'easy', popularity: 60, complementary: ['Meditate', 'Deep Breathing'] },
  { name: 'No Complaints', category: 'mindfulness', frequency: 'daily', icon: '☀️', description: 'Go the entire day without complaining', tags: ['complaint', 'positive', 'mindset', 'optimist', 'grateful'], difficulty: 'hard', popularity: 58, complementary: ['Practice Gratitude', 'Positive Affirmations'] },

  // ── SOCIAL ──
  { name: 'Call a Friend', category: 'social', frequency: 'weekly', icon: '📞', description: 'Stay connected with a friend or family member', tags: ['call', 'friend', 'family', 'connect', 'phone', 'social', 'talk'], difficulty: 'easy', popularity: 82, complementary: ['Send Appreciation', 'Quality Time'] },
  { name: 'Send Appreciation', category: 'social', frequency: 'daily', icon: '💌', description: 'Send a thank-you or kind message to someone', tags: ['appreciate', 'thank', 'message', 'kind', 'text', 'note', 'gratitude'], difficulty: 'easy', popularity: 70, complementary: ['Call a Friend', 'Practice Gratitude'] },
  { name: 'Random Act of Kindness', category: 'social', frequency: 'daily', icon: '🤗', description: 'Do something kind for someone today', tags: ['kindness', 'help', 'kind', 'random', 'act', 'giving', 'generous'], difficulty: 'easy', popularity: 72, complementary: ['Send Appreciation', 'Volunteer'] },
  { name: 'Family Dinner', category: 'social', frequency: 'weekly', icon: '🍽️', description: 'Have dinner together with family', tags: ['family', 'dinner', 'together', 'meal', 'quality', 'time'], difficulty: 'easy', popularity: 78, complementary: ['Cook a Healthy Meal', 'Call a Friend'] },
  { name: 'Quality Time', category: 'social', frequency: 'daily', icon: '❤️', description: 'Spend quality time with loved ones', tags: ['quality', 'time', 'family', 'love', 'together', 'present', 'partner'], difficulty: 'easy', popularity: 80, complementary: ['Family Dinner', 'Digital Detox Hour'] },
  { name: 'Network with Someone New', category: 'social', frequency: 'weekly', icon: '🤝', description: 'Connect with someone new professionally or personally', tags: ['network', 'connect', 'new', 'people', 'professional', 'meet'], difficulty: 'medium', popularity: 60, complementary: ['Call a Friend', 'Attend Event'] },
  { name: 'Active Listening', category: 'social', frequency: 'daily', icon: '👂', description: 'Practice truly listening in conversations', tags: ['listen', 'active', 'conversation', 'attention', 'communicate'], difficulty: 'medium', popularity: 56, complementary: ['Quality Time', 'Mindful Eating'] },
  { name: 'Volunteer', category: 'social', frequency: 'monthly', icon: '🙋', description: 'Volunteer for a cause you care about', tags: ['volunteer', 'help', 'community', 'give', 'cause', 'service'], difficulty: 'medium', popularity: 62, complementary: ['Random Act of Kindness', 'Donate'] },
];

// ═══════════════════════════════════════════════════════════
// CATEGORY DETECTION — Keyword-based smart categorization
// ═══════════════════════════════════════════════════════════

const CATEGORY_KEYWORDS = {
  health: {
    primary: ['exercise', 'workout', 'gym', 'run', 'jog', 'walk', 'swim', 'bike', 'cycle', 'yoga', 'stretch', 'pushup', 'push-up', 'plank', 'squat', 'lift', 'weight', 'cardio', 'hiit', 'sleep', 'bed', 'rest', 'nap', 'water', 'hydrate', 'drink', 'eat', 'food', 'diet', 'meal', 'cook', 'nutrition', 'calorie', 'vitamin', 'supplement', 'protein', 'vegetable', 'fruit', 'salad', 'breakfast', 'lunch', 'dinner', 'teeth', 'floss', 'brush', 'shower', 'cold', 'posture', 'steps', 'pedometer', 'medicine', 'doctor', 'checkup', 'health', 'healthy', 'fitness', 'body', 'sugar', 'alcohol', 'smoke', 'smoking', 'vape', 'caffeine', 'coffee', 'tea', 'junk'],
    weight: 2.0,
  },
  learning: {
    primary: ['read', 'book', 'study', 'learn', 'course', 'class', 'lesson', 'tutorial', 'practice', 'code', 'coding', 'program', 'language', 'vocabulary', 'word', 'write', 'essay', 'research', 'podcast', 'educational', 'lecture', 'quiz', 'exam', 'skill', 'music', 'instrument', 'guitar', 'piano', 'violin', 'sing', 'paint', 'draw', 'art', 'craft', 'photography', 'chess', 'puzzle', 'sudoku', 'crossword', 'math', 'science', 'history', 'duolingo', 'ted', 'documentary', 'teach', 'mentor', 'knowledge', 'education'],
    weight: 2.0,
  },
  productivity: {
    primary: ['work', 'task', 'todo', 'to-do', 'plan', 'schedule', 'organize', 'clean', 'tidy', 'declutter', 'budget', 'finance', 'money', 'expense', 'save', 'invest', 'email', 'inbox', 'focus', 'deep', 'pomodoro', 'timer', 'goal', 'target', 'priority', 'morning routine', 'evening routine', 'routine', 'habit', 'track', 'log', 'review', 'weekly', 'daily', 'monthly', 'workspace', 'desk', 'office', 'project', 'deadline', 'time', 'manage', 'productive', 'efficient', 'screen', 'social media', 'distraction', 'procrastinate', 'batch', 'laundry', 'chore', 'errand'],
    weight: 1.8,
  },
  mindfulness: {
    primary: ['meditate', 'meditation', 'mindful', 'breathe', 'breathing', 'breath', 'calm', 'relax', 'peace', 'zen', 'journal', 'diary', 'reflect', 'reflection', 'gratitude', 'grateful', 'thankful', 'affirmation', 'positive', 'mantra', 'prayer', 'pray', 'spiritual', 'soul', 'present', 'awareness', 'conscious', 'intention', 'detox', 'unplug', 'silence', 'quiet', 'serene', 'therapy', 'mental', 'emotion', 'feel', 'anxiety', 'stress', 'worry', 'self-care', 'selfcare', 'body scan', 'visualization', 'manifest'],
    weight: 2.0,
  },
  social: {
    primary: ['call', 'friend', 'family', 'social', 'connect', 'relationship', 'love', 'partner', 'spouse', 'kid', 'children', 'parent', 'sibling', 'kindness', 'kind', 'help', 'volunteer', 'community', 'donate', 'give', 'network', 'meet', 'people', 'talk', 'conversation', 'listen', 'message', 'text', 'letter', 'appreciate', 'thank', 'compliment', 'dinner together', 'quality time', 'date', 'together', 'team', 'group'],
    weight: 1.8,
  },
  other: {
    primary: [],
    weight: 1.0,
  },
};

// ═══════════════════════════════════════════════════════════
// TRENDING HABITS — Time-aware and seasonally relevant
// ═══════════════════════════════════════════════════════════

function getTrendingHabits() {
  const hour = new Date().getHours();
  const month = new Date().getMonth();
  
  // Time-of-day weighting
  const timeBoosts = {};
  if (hour >= 5 && hour <= 9) {
    // Morning — boost morning habits
    timeBoosts['Morning Exercise'] = 20;
    timeBoosts['Healthy Breakfast'] = 15;
    timeBoosts['Meditate'] = 15;
    timeBoosts['Morning Planning'] = 18;
    timeBoosts['Make Bed'] = 12;
    timeBoosts['Cold Shower'] = 10;
    timeBoosts['Positive Affirmations'] = 12;
  } else if (hour >= 10 && hour <= 16) {
    // Work hours — boost productivity & learning
    timeBoosts['Deep Work Session'] = 20;
    timeBoosts['No Social Media'] = 15;
    timeBoosts['Practice Coding'] = 12;
    timeBoosts['Read 30 Minutes'] = 10;
    timeBoosts['Time Block Schedule'] = 15;
    timeBoosts['Inbox Zero'] = 12;
  } else if (hour >= 17 && hour <= 21) {
    // Evening — boost reflection & social
    timeBoosts['Evening Reflection'] = 20;
    timeBoosts['Write Journal'] = 15;
    timeBoosts['Practice Gratitude'] = 15;
    timeBoosts['Family Dinner'] = 18;
    timeBoosts['Quality Time'] = 12;
    timeBoosts['Call a Friend'] = 10;
  } else {
    // Night — boost wind-down habits
    timeBoosts['Early to Bed'] = 20;
    timeBoosts['No Screen Before Sleep'] = 18;
    timeBoosts['Read 30 Minutes'] = 15;
    timeBoosts['Deep Breathing'] = 12;
    timeBoosts['Body Scan'] = 10;
  }

  // Season boosts
  if (month >= 0 && month <= 1) {
    // January/February — New Year resolution season
    timeBoosts['Morning Exercise'] = (timeBoosts['Morning Exercise'] || 0) + 15;
    timeBoosts['No Junk Food'] = (timeBoosts['No Junk Food'] || 0) + 12;
    timeBoosts['Read 30 Minutes'] = (timeBoosts['Read 30 Minutes'] || 0) + 10;
    timeBoosts['Budget Review'] = (timeBoosts['Budget Review'] || 0) + 10;
  }

  return HABIT_KNOWLEDGE_BASE
    .map(h => ({
      ...h,
      trendScore: (h.popularity || 50) + (timeBoosts[h.name] || 0),
    }))
    .sort((a, b) => b.trendScore - a.trendScore)
    .slice(0, 8);
}

// ═══════════════════════════════════════════════════════════
// CORE AI FUNCTIONS
// ═══════════════════════════════════════════════════════════

/**
 * Compute Levenshtein distance between two strings
 */
function levenshtein(a, b) {
  const m = a.length, n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const dp = Array.from({ length: m + 1 }, (_, i) => {
    const row = new Array(n + 1);
    row[0] = i;
    return row;
  });
  for (let j = 1; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

/**
 * Compute similarity score between two strings (0-1)
 */
const STOP_WORDS = new Set(['a', 'an', 'the', 'to', 'for', 'in', 'on', 'at', 'of', 'my', 'your', 'and', 'or', 'no', 'not', 'is', 'be', 'do', 'go', 'i', 'me', 'up', 'it', 'so', 'if']);

function similarity(a, b) {
  if (!a || !b) return 0;
  const al = a.toLowerCase().trim();
  const bl = b.toLowerCase().trim();
  if (al === bl) return 1;
  
  // Exact substring match (only meaningful if the shorter string is substantial)
  const shorter = al.length < bl.length ? al : bl;
  const longer = al.length < bl.length ? bl : al;
  if (shorter.length >= 4 && longer.includes(shorter)) return 0.85;
  
  // Word overlap scoring — filter out stop words for meaningful comparison
  const aWords = al.split(/\s+/).filter(w => w.length > 2 && !STOP_WORDS.has(w));
  const bWords = bl.split(/\s+/).filter(w => w.length > 2 && !STOP_WORDS.has(w));
  
  if (aWords.length === 0 || bWords.length === 0) {
    // Fallback to Levenshtein
    const maxLen = Math.max(al.length, bl.length);
    return maxLen > 0 ? 1 - levenshtein(al, bl) / maxLen : 0;
  }
  
  let wordMatch = 0;
  aWords.forEach(aw => {
    bWords.forEach(bw => {
      if (aw === bw) wordMatch += 1;
      else if (aw.length >= 3 && bw.length >= 3 && (aw.startsWith(bw) || bw.startsWith(aw))) wordMatch += 0.7;
      else if (aw.length >= 4 && bw.length >= 4 && (aw.includes(bw) || bw.includes(aw))) wordMatch += 0.5;
      else if (aw.length > 3 && bw.length > 3 && levenshtein(aw, bw) <= 1) wordMatch += 0.4;
    });
  });
  const overlap = wordMatch / Math.max(aWords.length, bWords.length);
  
  // Levenshtein normalized
  const maxLen = Math.max(al.length, bl.length);
  const levSim = maxLen > 0 ? 1 - levenshtein(al, bl) / maxLen : 0;
  
  return Math.max(overlap, levSim);
}

/**
 * Auto-detect the best category for a habit name
 */
function detectCategory(habitName) {
  if (!habitName || habitName.trim().length === 0) {
    return { category: 'other', confidence: 0, scores: {} };
  }

  const input = habitName.toLowerCase().trim();
  const inputWords = input.split(/\s+/).filter(w => w.length > 1);

  // First check knowledge base for exact/close match
  let bestMatch = null;
  let bestMatchScore = 0;
  HABIT_KNOWLEDGE_BASE.forEach(h => {
    const sim = similarity(input, h.name);
    if (sim > bestMatchScore) {
      bestMatch = h;
      bestMatchScore = sim;
    }
  });

  // If strong match found in knowledge base, use that category directly
  if (bestMatch && bestMatchScore >= 0.7) {
    return {
      category: bestMatch.category,
      confidence: Math.min(0.99, bestMatchScore),
      scores: { [bestMatch.category]: bestMatchScore * 10 },
      matchedHabit: bestMatch.name,
    };
  }

  // Keyword-based scoring (primary method)
  const scores = {};
  Object.keys(CATEGORY_KEYWORDS).forEach(cat => {
    scores[cat] = 0;
    const keywords = CATEGORY_KEYWORDS[cat].primary;
    const weight = CATEGORY_KEYWORDS[cat].weight;

    inputWords.forEach(word => {
      keywords.forEach(kw => {
        if (word === kw) {
          scores[cat] += 5 * weight;
        } else if (word.length >= 3 && kw.length >= 3) {
          if (word.startsWith(kw) || kw.startsWith(word)) {
            scores[cat] += 3.5 * weight;
          } else if (word.includes(kw) || kw.includes(word)) {
            if (Math.abs(word.length - kw.length) <= 3) {
              scores[cat] += 2.5 * weight;
            }
          } else if (word.length > 3 && levenshtein(word, kw) <= 1) {
            scores[cat] += 2 * weight;
          }
        }
      });
    });

    // Multi-word phrase matching
    keywords.forEach(kw => {
      if (kw.includes(' ') && input.includes(kw)) {
        scores[cat] += 6 * weight;
      }
    });
  });

  // Knowledge base tag scoring (secondary — top 3 matches only)
  const kbMatches = HABIT_KNOWLEDGE_BASE
    .map(h => ({ habit: h, sim: similarity(input, h.name) }))
    .filter(m => m.sim > 0.25)
    .sort((a, b) => b.sim - a.sim)
    .slice(0, 3);

  kbMatches.forEach(m => {
    scores[m.habit.category] = (scores[m.habit.category] || 0) + m.sim * 8;
  });

  // Find best category
  let bestCat = 'other';
  let bestScore = 0;
  Object.keys(scores).forEach(cat => {
    if (cat !== 'other' && scores[cat] > bestScore) {
      bestScore = scores[cat];
      bestCat = cat;
    }
  });

  // Compute confidence (0-1)
  const totalScore = Object.values(scores).reduce((s, v) => s + v, 0);
  const confidence = totalScore > 0 ? Math.min(0.99, bestScore / totalScore) : 0;

  return {
    category: bestScore > 0 ? bestCat : 'other',
    confidence: bestScore > 0 ? confidence : 0,
    scores,
    matchedHabit: bestMatch ? bestMatch.name : null,
  };
}

/**
 * Get AI suggestions based on partial user input
 */
function getSuggestions(query, existingHabits = [], limit = 6) {
  if (!query || query.trim().length === 0) {
    return getTrendingHabits().slice(0, limit);
  }

  const input = query.toLowerCase().trim();
  const inputWords = input.split(/\s+/);
  const existingNames = existingHabits.map(h => h.name.toLowerCase());

  // Score each habit in the knowledge base
  const scored = HABIT_KNOWLEDGE_BASE.map(habit => {
    let score = 0;
    const hName = habit.name.toLowerCase();

    // 1. Name similarity
    const nameSim = similarity(input, hName);
    score += nameSim * 50;

    // 2. Name starts with input
    if (hName.startsWith(input)) score += 30;

    // 3. Tag matching
    habit.tags.forEach(tag => {
      inputWords.forEach(word => {
        if (tag === word) score += 15;
        else if (tag.startsWith(word) || word.startsWith(tag)) score += 10;
        else if (tag.includes(word) || word.includes(tag)) score += 7;
        else if (word.length > 2 && levenshtein(word, tag) <= 2) score += 5;
      });
    });

    // 4. Description matching
    const descWords = (habit.description || '').toLowerCase().split(/\s+/);
    inputWords.forEach(word => {
      if (word.length > 2 && descWords.includes(word)) score += 4;
    });

    // 5. Popularity boost
    score += (habit.popularity || 50) * 0.08;

    // 6. Penalty if user already has this habit
    if (existingNames.some(en => similarity(en, hName) > 0.75)) {
      score *= 0.15; // Heavy penalty but don't eliminate completely
    }

    return { ...habit, score };
  });

  return scored
    .filter(h => h.score > 3)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Get personalized recommendations based on user's existing habits
 */
function getRecommendations(existingHabits = [], limit = 6) {
  if (existingHabits.length === 0) {
    // For new users, return popular starter habits
    return HABIT_KNOWLEDGE_BASE
      .filter(h => h.popularity >= 85)
      .sort((a, b) => b.popularity - a.popularity)
      .slice(0, limit)
      .map(h => ({ ...h, reason: 'Popular starter habit' }));
  }

  const existingNames = existingHabits.map(h => h.name.toLowerCase());
  const existingCategories = {};
  existingHabits.forEach(h => {
    existingCategories[h.category] = (existingCategories[h.category] || 0) + 1;
  });

  // Find underrepresented categories
  const allCategories = ['health', 'learning', 'productivity', 'mindfulness', 'social'];
  const missingCategories = allCategories.filter(c => !existingCategories[c]);
  const weakCategories = allCategories.filter(c => existingCategories[c] === 1);

  // Find complementary habits
  const complementaryNames = new Set();
  existingHabits.forEach(eh => {
    const match = HABIT_KNOWLEDGE_BASE.find(kb => similarity(eh.name, kb.name) > 0.6);
    if (match && match.complementary) {
      match.complementary.forEach(c => complementaryNames.add(c.toLowerCase()));
    }
  });

  // Score recommendations
  const scored = HABIT_KNOWLEDGE_BASE
    .filter(h => !existingNames.some(en => similarity(en, h.name) > 0.6))
    .map(habit => {
      let score = 0;
      let reason = '';

      // Complementary habit boost
      if (complementaryNames.has(habit.name.toLowerCase())) {
        score += 40;
        const pairedWith = existingHabits.find(eh => {
          const match = HABIT_KNOWLEDGE_BASE.find(kb => similarity(eh.name, kb.name) > 0.6);
          return match && match.complementary && match.complementary.some(c => c.toLowerCase() === habit.name.toLowerCase());
        });
        reason = pairedWith ? `Great pair with "${pairedWith.name}"` : 'Complements your existing habits';
      }

      // Missing category boost
      if (missingCategories.includes(habit.category)) {
        score += 25;
        if (!reason) reason = `Add balance — you have no ${habit.category} habits yet`;
      }

      // Weak category boost
      if (weakCategories.includes(habit.category)) {
        score += 15;
        if (!reason) reason = `Strengthen your ${habit.category} routine`;
      }

      // Popularity
      score += (habit.popularity || 50) * 0.15;

      // Easy difficulty boost for new users
      if (existingHabits.length < 5 && habit.difficulty === 'easy') {
        score += 10;
        if (!reason) reason = 'Easy to start — build momentum!';
      }

      if (!reason) reason = 'Recommended for you';

      return { ...habit, score, reason };
    });

  return scored
    .filter(h => h.score > 5)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

/**
 * Full AI analysis for a habit name — combines category detection + suggestions
 */
function analyzeHabitInput(query, existingHabits = []) {
  return {
    detectedCategory: detectCategory(query),
    suggestions: getSuggestions(query, existingHabits, 6),
    recommendations: getRecommendations(existingHabits, 4),
    trending: getTrendingHabits().slice(0, 4),
  };
}

module.exports = {
  getSuggestions,
  getRecommendations,
  detectCategory,
  analyzeHabitInput,
  getTrendingHabits,
  HABIT_KNOWLEDGE_BASE,
};
