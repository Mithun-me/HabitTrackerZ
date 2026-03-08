/* HabitFlow — Main App JS — Auth + Streaks + Email + Collab + Profile */
const API = '/api/habits';
let habits = [], analyticsData = null, templates = [], gamiData = null, streaksData = null, collabData = null;
let currentView = 'dashboard', currentFilter = 'all', currentLayout = 'list';
let currentCategory = null, searchQuery = '', deferredInstallPrompt = null, reminderTimers = {};
let previousView = 'dashboard', lastLevel = 0, viewingGroupId = null;
let currentUser = null, authToken = localStorage.getItem('habitflow-token');
let notificationsData = [], unreadCount = 0, notifPollTimer = null;const CATEGORIES = {
  health:{label:'Health',emoji:'🏃',color:'#4ECDC4'},
  learning:{label:'Learning',emoji:'📚',color:'#45B7D1'},
  productivity:{label:'Productivity',emoji:'💼',color:'#96CEB4'},
  mindfulness:{label:'Mindfulness',emoji:'🧘',color:'#FFEAA7'},
  social:{label:'Social',emoji:'👥',color:'#DDA0DD'},
  other:{label:'Other',emoji:'📌',color:'#B0BEC5'},
};

document.addEventListener('DOMContentLoaded', function(){
  initTheme(); initPWA(); setPageDate(); setupEventListeners(); initAI(); checkAuth();
});

// ===================== AUTH =====================
function checkAuth(){
  if(authToken){
    fetch('/api/auth/me',{headers:{Authorization:'Bearer '+authToken}})
      .then(r=>r.json()).then(r=>{
        if(r.success){currentUser=r.user;showApp();}
        else{authToken=null;localStorage.removeItem('habitflow-token');showAuthScreen();}
      }).catch(()=>{showApp();});
  } else {showAuthScreen();}
}
function showAuthScreen(){
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('appLayout').classList.add('hidden');
  document.getElementById('bottomNav').classList.add('hidden');
}
function showApp(){
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('appLayout').classList.remove('hidden');
  document.getElementById('bottomNav').classList.remove('hidden');
  updateUserUI(); loadHabits(); initPullToRefresh(); loadNotifications(); startNotifPolling();
}
function showAuthCard(w){
  document.getElementById('loginCard').classList.toggle('hidden',w!=='login');
  document.getElementById('registerCard').classList.toggle('hidden',w!=='register');
}
function skipAuth(){
  currentUser={name:'Guest',email:'guest@habitflow',avatar:'G'};
  authToken=null; showApp();
}
function logout(){
  authToken=null;currentUser=null;localStorage.removeItem('habitflow-token');
  if(notifPollTimer)clearInterval(notifPollTimer);notifPollTimer=null;
  habits=[];notificationsData=[];unreadCount=0;
  showAuthScreen();showToast('Logged out','info');closeDropdown();
}
function updateUserUI(){
  var u=currentUser||{name:'Guest',email:'guest@habitflow',avatar:'G'};
  document.getElementById('sidebarAvatar').textContent=u.avatar||u.name.charAt(0).toUpperCase();
  document.getElementById('sidebarUserName').textContent=u.name;
  document.getElementById('sidebarUserEmail').textContent=u.email;
}

// ===================== PWA =====================
function initPWA(){
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(function(){});
  window.addEventListener('beforeinstallprompt',function(e){e.preventDefault();deferredInstallPrompt=e;setTimeout(function(){if(!window.matchMedia('(display-mode: standalone)').matches)document.getElementById('pwaInstallBanner').classList.add('active');},3000);});
  document.getElementById('pwaInstall').addEventListener('click',function(){if(deferredInstallPrompt){deferredInstallPrompt.prompt();deferredInstallPrompt.userChoice.then(function(){deferredInstallPrompt=null;document.getElementById('pwaInstallBanner').classList.remove('active');});}});
  document.getElementById('pwaDismiss').addEventListener('click',function(){document.getElementById('pwaInstallBanner').classList.remove('active');});
}
function initPullToRefresh(){
  var startY=0,pulling=false,main=document.getElementById('mainContent');
  main.addEventListener('touchstart',function(e){if(main.scrollTop===0){startY=e.touches[0].clientY;pulling=true;}},{passive:true});
  main.addEventListener('touchmove',function(e){if(!pulling)return;if(e.touches[0].clientY-startY>80){pulling=false;showToast('Refreshing...','info');loadHabits();}},{passive:true});
  main.addEventListener('touchend',function(){pulling=false;},{passive:true});
}

// ===================== THEME =====================
function initTheme(){
  var s=localStorage.getItem('habitflow-theme');
  if(s==='dark')document.documentElement.setAttribute('data-theme','dark');
  else if(!s&&window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.setAttribute('data-theme','dark');
}
function toggleTheme(){
  var isDark=document.documentElement.getAttribute('data-theme')==='dark';
  if(isDark){document.documentElement.removeAttribute('data-theme');localStorage.setItem('habitflow-theme','light');}
  else{document.documentElement.setAttribute('data-theme','dark');localStorage.setItem('habitflow-theme','dark');}
  if(currentView==='analytics'&&analyticsData)renderAnalyticsCharts(analyticsData);
}

// ===================== API =====================
async function apiFetch(url,method,body){
  var opts={method:method||'GET',headers:{'Content-Type':'application/json'}};
  if(authToken)opts.headers.Authorization='Bearer '+authToken;
  if(body)opts.body=JSON.stringify(body);
  return(await fetch(url,opts)).json();
}

// ===================== DATA LOADING =====================
async function loadHabits(){try{var r=await apiFetch(API);if(r.success){habits=r.data;renderAll();scheduleReminders();loadGamification();}}catch(e){showToast('Failed to load','error');}}
async function loadAnalytics(){try{var r=await apiFetch(API+'/analytics');if(r.success){analyticsData=r.data;renderAnalytics(r.data);}}catch(e){}}
async function loadTemplates(){if(templates.length>0)return;try{var r=await apiFetch(API+'/templates');if(r.success)templates=r.data;}catch(e){}}
async function loadGamification(){
  try{var r=await apiFetch(API+'/gamification');if(r.success){var prev=gamiData?gamiData.level.level:0;gamiData=r.data;updateXPDisplays();if(prev>0&&gamiData.level.level>prev)showLevelUp(gamiData.level);if(currentView==='gamification')renderGamificationPage();}}catch(e){}
}
async function loadStreaks(){try{var r=await apiFetch('/api/streaks/comparison');if(r.success){streaksData=r.data;renderStreaksPage(r.data);}}catch(e){}}
async function loadCollabData(){try{var r=await apiFetch('/api/collab/overview');if(r.success){collabData=r.data;renderCollabPage(r.data);}}catch(e){showToast('Failed to load groups','error');}}

// ===================== RENDER ALL =====================
function renderAll(){updateStats();updateSidebar();renderDashboard();renderHabitsView();renderTodayView();if(currentCategory)renderCategoryView(currentCategory);if(currentView==='analytics')loadAnalytics();if(currentView==='streaks')loadStreaks();if(currentView==='collab')loadCollabData();}
function setPageDate(){document.getElementById('pageDate').textContent=new Date().toLocaleDateString('en-US',{weekday:'long',month:'long',day:'numeric',year:'numeric'});}

// ===================== EVENTS =====================
function setupEventListeners(){
  // Auth
  document.getElementById('loginForm').addEventListener('submit',async function(e){
    e.preventDefault();var email=document.getElementById('loginEmail').value,pw=document.getElementById('loginPassword').value;
    try{var r=await apiFetch('/api/auth/login','POST',{email,password:pw});if(r.success){authToken=r.token;currentUser=r.user;localStorage.setItem('habitflow-token',r.token);showApp();showToast('Welcome back, '+r.user.name+'!','success');}else showToast(r.error||'Login failed','error');}catch(e){showToast('Connection error','error');}
  });
  document.getElementById('registerForm').addEventListener('submit',async function(e){
    e.preventDefault();var name=document.getElementById('regName').value,email=document.getElementById('regEmail').value,pw=document.getElementById('regPassword').value,confirm=document.getElementById('regConfirm').value;
    if(pw!==confirm){showToast("Passwords don't match",'error');return;}
    try{var r=await apiFetch('/api/auth/register','POST',{name,email,password:pw});if(r.success){authToken=r.token;currentUser=r.user;localStorage.setItem('habitflow-token',r.token);showApp();showToast('Welcome to HabitFlow, '+r.user.name+'! 🎉','success');setTimeout(loadNotifications,1000);}else showToast(r.error||'Registration failed','error');}catch(e){showToast('Connection error','error');}
  });
  document.getElementById('regPassword').addEventListener('input',function(){
    var pw=this.value,bar=document.getElementById('strengthBar'),s=0;
    if(pw.length>=6)s++;if(pw.length>=10)s++;if(/[A-Z]/.test(pw))s++;if(/[0-9]/.test(pw))s++;if(/[^A-Za-z0-9]/.test(pw))s++;
    var p=Math.min(100,(s/5)*100);bar.style.width=p+'%';bar.style.background=p<40?'#E74C3C':p<70?'#F39C12':'#2ECC71';
  });
  // Nav
  document.querySelectorAll('.nav-item[data-view]').forEach(function(b){b.addEventListener('click',function(){currentCategory=null;viewingGroupId=null;switchView(b.dataset.view);setActiveNav(b);closeMobileSidebar();});});
  document.querySelectorAll('.nav-category').forEach(function(b){b.addEventListener('click',function(){currentCategory=b.dataset.category;switchView('category');setActiveNav(b);renderCategoryView(currentCategory);closeMobileSidebar();});});
  document.querySelectorAll('.bottom-nav-item[data-view]').forEach(function(b){
    b.addEventListener('click',function(){
      currentCategory=null;viewingGroupId=null;switchView(b.dataset.view);
      document.querySelectorAll('.bottom-nav-item').forEach(function(x){x.classList.remove('active');});b.classList.add('active');
      var sb=document.querySelector('.sidebar .nav-item[data-view="'+b.dataset.view+'"]');if(sb)setActiveNav(sb);
    });
  });
  // Buttons
  document.getElementById('fabAddBtn').addEventListener('click',openAddModal);
  document.getElementById('addHabitBtn').addEventListener('click',openAddModal);
  document.getElementById('themeToggle').addEventListener('click',toggleTheme);
  document.getElementById('mobileThemeToggle').addEventListener('click',toggleTheme);
  // Habit form
  document.getElementById('habitForm').addEventListener('submit',handleFormSubmit);
  document.getElementById('modalClose').addEventListener('click',closeHabitModal);
  document.getElementById('modalCancel').addEventListener('click',closeHabitModal);
  document.getElementById('habitModal').addEventListener('click',function(e){if(e.target===this)closeHabitModal();});
  // Delete
  document.getElementById('deleteModalClose').addEventListener('click',closeDeleteModal);
  document.getElementById('deleteCancelBtn').addEventListener('click',closeDeleteModal);
  document.getElementById('deleteModal').addEventListener('click',function(e){if(e.target===this)closeDeleteModal();});
  // Templates
  document.getElementById('navTemplates').addEventListener('click',function(){openTemplatesModal();closeMobileSidebar();});
  document.getElementById('templatesModalClose').addEventListener('click',closeTemplatesModal);
  document.getElementById('templatesModal').addEventListener('click',function(e){if(e.target===this)closeTemplatesModal();});
  // Share
  document.getElementById('shareModalClose').addEventListener('click',function(){document.getElementById('shareModal').classList.remove('active');});
  document.getElementById('shareModal').addEventListener('click',function(e){if(e.target===this)this.classList.remove('active');});
  // Level up
  document.getElementById('levelUpModal').addEventListener('click',function(e){if(e.target===this)this.classList.remove('active');});
  // Filters
  document.querySelectorAll('.pill[data-filter]').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.pill[data-filter]').forEach(function(x){x.classList.remove('active');});b.classList.add('active');currentFilter=b.dataset.filter;renderHabitsView();});});
  // Layout
  document.querySelectorAll('.toggle-btn[data-layout]').forEach(function(b){b.addEventListener('click',function(){document.querySelectorAll('.toggle-btn').forEach(function(x){x.classList.remove('active');});b.classList.add('active');currentLayout=b.dataset.layout;renderHabitsView();});});
  // Search
  document.getElementById('searchInput').addEventListener('input',function(e){searchQuery=e.target.value.toLowerCase();renderHabitsView();renderTodayView();});
  document.getElementById('mobileSearchInput').addEventListener('input',function(e){searchQuery=e.target.value.toLowerCase();renderHabitsView();renderTodayView();});
  // Sidebar
  document.getElementById('menuToggle').addEventListener('click',function(){document.getElementById('sidebar').classList.toggle('open');document.getElementById('sidebarOverlay').classList.toggle('active');});
  document.getElementById('sidebarCloseBtn').addEventListener('click',closeMobileSidebar);
  document.getElementById('sidebarOverlay').addEventListener('click',closeMobileSidebar);
  // Export/Import
  document.getElementById('navExport').addEventListener('click',function(){exportData();closeMobileSidebar();});
  document.getElementById('navImport').addEventListener('click',function(){document.getElementById('importFileInput').click();closeMobileSidebar();});
  document.getElementById('importFileInput').addEventListener('change',handleImport);
  // XP
  document.getElementById('sidebarXPCard').addEventListener('click',function(){switchView('gamification');closeMobileSidebar();});
  document.getElementById('xpDashboardBanner').addEventListener('click',function(){switchView('gamification');});
  // User dropdown
  document.getElementById('userDropdownBtn').addEventListener('click',function(e){e.stopPropagation();document.getElementById('userDropdownMenu').classList.toggle('hidden');});
  document.addEventListener('click',closeDropdown);
  // Collab forms
  document.getElementById('createGroupForm').addEventListener('submit',handleCreateGroup);
  document.getElementById('joinGroupForm').addEventListener('submit',handleJoinGroup);
  document.getElementById('addSharedHabitForm').addEventListener('submit',handleAddSharedHabit);
  document.getElementById('createChallengeForm').addEventListener('submit',handleCreateChallenge);
  // Close all modals on overlay click
  ['createGroupModal','joinGroupModal','addSharedHabitModal','createChallengeModal'].forEach(function(id){
    document.getElementById(id).addEventListener('click',function(e){if(e.target===this)closeModal(id);});
  });
  // Keyboard
  document.addEventListener('keydown',function(e){if(e.key==='Escape'){closeHabitModal();closeDeleteModal();closeTemplatesModal();closeNotifPanel();['shareModal','levelUpModal','createGroupModal','joinGroupModal','addSharedHabitModal','createChallengeModal'].forEach(function(id){closeModal(id);});}});
  // Setup mobile swipe-to-dismiss on modals
  setupModalSwipeDismiss();
  window.addEventListener('resize',debounce(function(){if(currentView==='habits')renderHabitsView();},200));
}
function closeDropdown(){document.getElementById('userDropdownMenu').classList.add('hidden');}
function closeModal(id){document.getElementById(id).classList.remove('active');}
function openModal(id){document.getElementById(id).classList.add('active');}

// ===================== VIEW SWITCHING =====================
function switchView(view){
  if(currentView!==view)previousView=currentView;
  currentView=view;
  document.querySelectorAll('.view').forEach(function(v){v.classList.remove('active');});
  var el=document.getElementById('view-'+view);if(el)el.classList.add('active');
  var titles={dashboard:'Dashboard',habits:'All Habits',today:"Today's Focus",streaks:'🔥 Streaks',collab:'Collaborative',analytics:'Analytics',gamification:'XP & Levels',category:CATEGORIES[currentCategory]?CATEGORIES[currentCategory].label:'Category',detail:'Habit Detail',profile:'Profile',emailSettings:'Email Reports'};
  var t=titles[view]||'Dashboard';
  document.getElementById('pageTitle').textContent=t;
  document.getElementById('mobileTitle').textContent=t;
  document.getElementById('listHeader').style.display=(view==='habits'&&currentLayout==='list'&&window.innerWidth>1024)?'grid':'none';
  if(view==='analytics')loadAnalytics();
  if(view==='gamification'){loadGamification();renderGamificationPage();}
  if(view==='streaks')loadStreaks();
  if(view==='collab')loadCollabData();
  if(view==='profile')renderProfilePage();
  if(view==='emailSettings')renderEmailSettingsPage();
  document.getElementById('mainContent').scrollTo(0,0);
  var navBtn=document.querySelector('.sidebar .nav-item[data-view="'+view+'"]');if(navBtn)setActiveNav(navBtn);
  // Update bottom nav
  document.querySelectorAll('.bottom-nav-item').forEach(function(b){b.classList.toggle('active',b.dataset.view===view);});
}
function setActiveNav(b){document.querySelectorAll('.sidebar .nav-item').forEach(function(n){n.classList.remove('active');});b.classList.add('active');}
function closeMobileSidebar(){document.getElementById('sidebar').classList.remove('open');document.getElementById('sidebarOverlay').classList.remove('active');}

// ===================== XP DISPLAYS =====================
function updateXPDisplays(){
  if(!gamiData)return;var lv=gamiData.level;
  document.getElementById('sidebarLevelIcon').textContent=lv.icon;
  document.getElementById('sidebarLevelTitle').textContent='Level '+lv.level+' — '+lv.title;
  document.getElementById('sidebarXPText').textContent=gamiData.xp.toLocaleString()+' XP';
  document.getElementById('sidebarXPFill').style.width=lv.progress+'%';
  document.getElementById('mobileXPIcon').textContent=lv.icon;
  document.getElementById('mobileXPVal').textContent='Lv.'+lv.level;
  document.getElementById('xpBannerIcon').textContent=lv.icon;
  document.getElementById('xpBannerLevel').textContent='Level '+lv.level+' — '+lv.title;
  document.getElementById('xpBannerFill').style.width=lv.progress+'%';
  document.getElementById('xpBannerTotal').textContent=gamiData.xp.toLocaleString();
  document.getElementById('xpBannerSub').textContent=lv.nextLevel?lv.xpInLevel+' / '+lv.xpNeededForNext+' XP to next level':'Max level reached! 🌌';
}
function showXPPopup(a){var el=document.getElementById('xpPopup');el.textContent='+'+a+' XP';el.className='xp-popup show';setTimeout(function(){el.className='xp-popup hide';},1200);setTimeout(function(){el.className='xp-popup';},1600);}
function showLevelUp(lv){triggerConfetti();document.getElementById('levelUpContent').innerHTML='<div class="level-up-icon">'+lv.icon+'</div><div class="level-up-title">LEVEL UP!</div><div class="level-up-subtitle">You reached Level '+lv.level+' — '+lv.title+'</div><button class="level-up-close-btn" onclick="document.getElementById(\'levelUpModal\').classList.remove(\'active\')">Awesome! 🎉</button>';document.getElementById('levelUpModal').classList.add('active');}

// ===================== STATS =====================
function updateStats(){
  var total=habits.length,done=habits.filter(h=>h.completedToday).length;
  var best=habits.reduce((m,h)=>Math.max(m,h.bestStreak||0),0);
  var rate=total>0?Math.round((done/total)*100):0;
  document.getElementById('statTotal').textContent=total;document.getElementById('statDone').textContent=done;
  document.getElementById('statStreak').textContent=best;document.getElementById('statRate').textContent=rate+'%';
}
function updateSidebar(){
  var total=habits.length,done=habits.filter(h=>h.completedToday).length,rate=total>0?Math.round((done/total)*100):0;
  document.getElementById('navHabitCount').textContent=total;
  Object.keys(CATEGORIES).forEach(c=>{var el=document.querySelector('.cat-count[data-cat="'+c+'"]');if(el)el.textContent=habits.filter(h=>h.category===c).length;});
  var circ=2*Math.PI*20;
  document.getElementById('sidebarRing').style.strokeDashoffset=circ-(rate/100)*circ;
  document.getElementById('sidebarRingText').textContent=rate+'%';
  document.getElementById('sidebarProgressDetail').textContent=done+' of '+total+' done';
}

// ===================== DASHBOARD =====================
function renderDashboard(){
  var total=habits.length,done=habits.filter(h=>h.completedToday).length,rate=total>0?Math.round((done/total)*100):0;
  var circ=2*Math.PI*52;
  document.getElementById('bigRingFill').style.strokeDashoffset=circ-(rate/100)*circ;
  document.getElementById('bigProgressPct').textContent=rate+'%';
  document.getElementById('bigProgressSub').textContent=done+'/'+total+' habits';
  var catHtml='';
  Object.keys(CATEGORIES).forEach(k=>{var c=CATEGORIES[k],ch=habits.filter(h=>h.category===k),cd=ch.filter(h=>h.completedToday).length;if(ch.length===0)return;var p=Math.round((cd/ch.length)*100);catHtml+='<div class="cat-bar-row"><div class="cat-bar-label"><span class="cat-bar-name">'+c.emoji+' '+c.label+'</span><span class="cat-bar-value">'+cd+'/'+ch.length+'</span></div><div class="cat-bar-track"><div class="cat-bar-fill" style="width:'+p+'%;background:'+c.color+'"></div></div></div>';});
  document.getElementById('categoryBars').innerHTML=catHtml||'<p style="color:var(--text-muted);font-size:.85rem">Add habits to see categories</p>';
  var sorted=habits.slice().sort((a,b)=>(b.streak||0)-(a.streak||0)).slice(0,5);
  var sHtml=sorted.length===0?'<p style="color:var(--text-muted);font-size:.85rem">No streaks yet</p>':'';
  sorted.forEach((h,i)=>{sHtml+='<div class="streak-item"><span class="streak-rank '+(i===0?'gold':i===1?'silver':i===2?'bronze':'')+'">'+(i+1)+'</span><span class="streak-name">'+esc(h.name)+'</span><span class="streak-value">🔥 '+(h.streak||0)+'</span></div>';});
  document.getElementById('streakList').innerHTML=sHtml;
  var inc=habits.filter(h=>!h.completedToday);
  document.getElementById('incompleteCount').textContent=inc.length+' remaining';
  if(inc.length===0){document.getElementById('quickHabits').innerHTML='<div class="empty-state"><div class="empty-state-icon">🎉</div><div class="empty-state-title">All done!</div><div class="empty-state-text">You completed all habits today!</div></div>';return;}
  document.getElementById('quickHabits').innerHTML=inc.map(h=>{var c=CATEGORIES[h.category]||CATEGORIES.other;return'<div class="quick-habit" onclick="openDetailPage('+h.id+')"><div class="quick-check" onclick="event.stopPropagation();toggleHabit('+h.id+')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div><div class="quick-habit-info"><div class="quick-habit-name">'+esc(h.name)+'</div><div class="quick-habit-meta">'+c.emoji+' '+c.label+' · '+cap(h.frequency)+'</div></div><span class="quick-habit-streak">🔥 '+(h.streak||0)+'</span></div>';}).join('');
}

// ===================== HABITS VIEW =====================
function renderHabitsView(){
  var container=document.getElementById('habitsContainer'),lh=document.getElementById('listHeader');
  var filtered=filterHabits(habits);if(searchQuery)filtered=filtered.filter(h=>h.name.toLowerCase().indexOf(searchQuery)!==-1);
  var isMobile=window.innerWidth<=768,layout=isMobile?'grid':currentLayout;
  container.classList.toggle('layout-grid',layout==='grid');
  lh.style.display=(currentView==='habits'&&layout==='list'&&window.innerWidth>1024)?'grid':'none';
  if(filtered.length===0){container.innerHTML='<div class="empty-state"><div class="empty-state-icon">📋</div><div class="empty-state-title">'+(habits.length===0?'No habits yet':'No matching habits')+'</div><div class="empty-state-text">'+(habits.length===0?'Tap + to get started!':'Try changing filters.')+'</div></div>';return;}
  container.innerHTML=filtered.map(h=>layout==='list'?renderHabitRow(h):renderHabitGridCard(h)).join('');
  setupDragAndDrop(container,layout);
}
function renderHabitRow(h){var c=CATEGORIES[h.category]||CATEGORIES.other,ck=h.completedToday?'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':'';return'<div class="habit-row '+(h.completedToday?'completed':'')+'" data-id="'+h.id+'" draggable="true" onclick="openDetailPage('+h.id+')"><div class="row-checkbox" onclick="event.stopPropagation();toggleHabit('+h.id+')">'+ck+'</div><span class="habit-row-name">'+esc(h.name)+'</span><span class="habit-row-category"><span class="row-cat-dot" style="background:'+c.color+'"></span>'+c.label+'</span><span class="habit-row-frequency">'+cap(h.frequency)+'</span><span class="habit-row-streak">🔥 '+(h.streak||0)+'</span><div class="row-actions"><button class="row-action-btn" onclick="event.stopPropagation();openEditModal('+h.id+')" title="Edit"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="row-action-btn delete" onclick="event.stopPropagation();openDeleteModal('+h.id+')" title="Delete"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></button></div></div>';}
function renderHabitGridCard(h){var c=CATEGORIES[h.category]||CATEGORIES.other,ck=h.completedToday?'<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':'';return'<div class="habit-grid-card '+(h.completedToday?'completed':'')+'" data-id="'+h.id+'" draggable="true" onclick="openDetailPage('+h.id+')"><div class="grid-card-top"><div class="grid-card-check" onclick="event.stopPropagation();toggleHabit('+h.id+')">'+ck+'</div><div class="grid-card-actions"><button class="row-action-btn" onclick="event.stopPropagation();openEditModal('+h.id+')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg></button><button class="row-action-btn delete" onclick="event.stopPropagation();openDeleteModal('+h.id+')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg></button></div></div><div class="grid-card-name">'+esc(h.name)+'</div><div class="grid-card-meta"><span class="grid-card-cat"><span class="row-cat-dot" style="background:'+c.color+'"></span>'+c.label+'</span><span>'+cap(h.frequency)+'</span></div><div class="grid-card-bottom"><span class="grid-card-streak">🔥 '+(h.streak||0)+'</span><span class="grid-card-streak-label">day streak</span></div></div>';}
function setupDragAndDrop(c,l){var items=c.querySelectorAll(l==='list'?'.habit-row':'.habit-grid-card'),src=null;items.forEach(item=>{item.addEventListener('dragstart',function(e){src=this;this.classList.add('dragging');e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',this.dataset.id);});item.addEventListener('dragend',function(){this.classList.remove('dragging');items.forEach(i=>i.classList.remove('drag-over'));});item.addEventListener('dragover',function(e){e.preventDefault();this.classList.add('drag-over');});item.addEventListener('dragleave',function(){this.classList.remove('drag-over');});item.addEventListener('drop',function(e){e.preventDefault();this.classList.remove('drag-over');if(src===this)return;if(Array.from(c.children).indexOf(src)<Array.from(c.children).indexOf(this))c.insertBefore(src,this.nextSibling);else c.insertBefore(src,this);saveReorder(Array.from(c.querySelectorAll('[data-id]')).map(el=>parseInt(el.dataset.id)));});});}
async function saveReorder(ids){try{var r=await apiFetch(API+'/reorder','POST',{orderedIds:ids});if(r.success){habits=r.data;showToast('Order saved!','success');}}catch(e){}}

// ===================== TODAY VIEW =====================
function renderTodayView(){
  var f=searchQuery?habits.filter(h=>h.name.toLowerCase().indexOf(searchQuery)!==-1):habits;
  var pending=f.filter(h=>!h.completedToday),completed=f.filter(h=>h.completedToday);
  var rate=f.length>0?Math.round((completed.length/f.length)*100):0;
  var hr=new Date().getHours();
  document.getElementById('todayGreeting').textContent=hr<12?'Good Morning! ☀️':hr<17?'Good Afternoon! 🌤️':'Good Evening! 🌙';
  document.getElementById('todayRemaining').textContent=pending.length;
  document.getElementById('todayProgressFill').style.width=rate+'%';
  document.getElementById('todayProgressText').textContent=rate+'% complete';
  document.getElementById('pendingCount').textContent=pending.length;
  document.getElementById('doneCount').textContent=completed.length;
  function ti(h,d){var c=CATEGORIES[h.category]||CATEGORIES.other,ck=d?'<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':'';return'<div class="today-item '+(d?'completed':'')+'" onclick="openDetailPage('+h.id+')"><div class="today-check" onclick="event.stopPropagation();toggleHabit('+h.id+')">'+ck+'</div><div class="today-item-info"><div class="today-item-name">'+esc(h.name)+'</div><div class="today-item-cat">'+c.emoji+' '+c.label+'</div></div><span class="today-item-streak">🔥 '+(h.streak||0)+'</span></div>';}
  document.getElementById('todayPending').innerHTML=pending.length>0?pending.map(h=>ti(h,false)).join(''):'<div class="empty-state"><div class="empty-state-icon">🎉</div><div class="empty-state-text">All habits completed!</div></div>';
  document.getElementById('todayCompleted').innerHTML=completed.length>0?completed.map(h=>ti(h,true)).join(''):'<div class="empty-state"><div class="empty-state-text">Complete habits to see them here</div></div>';
}

// ===================== STREAKS =====================
function renderStreaksPage(data){
  var h='<div class="streaks-leaderboard"><div class="streaks-section-title">🏆 Streak Leaderboard</div>';
  var mx=data.leaderboard.length>0?data.leaderboard[0].streak:1;
  data.leaderboard.forEach((item,i)=>{var rc=i===0?'r1':i===1?'r2':i===2?'r3':'r0';var c=CATEGORIES[item.category]||CATEGORIES.other;var bw=mx>0?Math.max(4,(item.streak/mx)*100):4;var fire=item.streak>=30?'🔥🔥🔥🔥':item.streak>=14?'🔥🔥🔥':item.streak>=7?'🔥🔥':item.streak>=3?'🔥':'';h+='<div class="streak-leader-item" onclick="openDetailPage('+item.id+')" style="cursor:pointer"><div class="streak-leader-rank '+rc+'">'+(i+1)+'</div><div class="streak-leader-info"><div class="streak-leader-name">'+esc(item.name)+'</div><div class="streak-leader-meta">'+c.emoji+' '+c.label+' · Best: '+item.bestStreak+'</div></div><div class="streak-leader-bar-wrapper"><div class="streak-leader-bar"><div class="streak-leader-bar-fill" style="width:'+bw+'%;background:'+c.color+'"></div></div></div><div class="streak-leader-val">'+fire+' '+item.streak+'</div></div>';});
  h+='</div>';
  if(data.comparisonStats.length>0){h+='<div class="streaks-section-title">📊 Head-to-Head</div><div class="streaks-compare-grid">';data.comparisonStats.forEach(s=>{h+='<div class="compare-stat-card" onclick="openDetailPage('+s.id+')" style="cursor:pointer"><div class="stat-name">'+esc(s.name)+'</div><div class="stat-streak">🔥 '+s.streak+'</div><div class="stat-best">Best: '+s.bestStreak+' · 7d: '+s.last7Rate+'% · 30d: '+s.last30Rate+'%</div></div>';});h+='</div>';}
  if(data.races.length>0){h+='<div class="streaks-section-title">🏁 Streak Races</div>';data.races.slice(0,6).forEach(r=>{h+='<div class="race-item"><div class="race-item-info"><div class="race-item-name">'+esc(r.name)+'</div><div class="race-item-target">🎯 Racing to '+r.target+'-day streak ('+r.daysLeft+' days left)</div><div class="race-bar"><div class="race-bar-fill" style="width:'+r.progress+'%"></div></div></div><div class="race-item-val">'+r.currentStreak+'/'+r.target+'</div></div>';});}
  document.getElementById('streaksPage').innerHTML=h;
}

// ===================== COLLABORATIVE HABITS =====================
function renderCollabPage(data){
  if(!data){document.getElementById('collabPage').innerHTML='<div class="empty-state"><div class="empty-state-icon">👥</div><div class="empty-state-text">Loading...</div></div>';return;}
  var h='';
  // Hero
  h+='<div class="collab-hero"><div class="collab-hero-info"><h2>👥 Collaborative Habits</h2><p>Build habits together with friends, family, or teammates</p></div><div class="collab-hero-actions"><button class="btn btn-sm" onclick="openModal(\'createGroupModal\')">✨ Create Group</button><button class="btn btn-sm" onclick="openModal(\'joinGroupModal\')">🔗 Join Group</button></div></div>';
  // Stats
  h+='<div class="collab-stats-row"><div class="collab-stat"><div class="collab-stat-val">'+data.stats.totalGroups+'</div><div class="collab-stat-lbl">Groups</div></div><div class="collab-stat"><div class="collab-stat-val">'+data.stats.totalMembers+'</div><div class="collab-stat-lbl">Members</div></div><div class="collab-stat"><div class="collab-stat-val">'+data.stats.totalShared+'</div><div class="collab-stat-lbl">Shared Habits</div></div><div class="collab-stat"><div class="collab-stat-val">'+data.stats.activeChallenges+'</div><div class="collab-stat-lbl">Challenges</div></div></div>';
  // Groups
  if(data.groups.length>0){
    h+='<div class="collab-section-title">🏠 Your Groups</div><div class="groups-grid">';
    data.groups.forEach(g=>{
      h+='<div class="group-card" onclick="openGroupDetail('+g.id+')"><div class="group-card-header"><div class="group-card-name">'+esc(g.name)+'</div><div class="group-card-code">'+g.inviteCode+'</div></div>';
      if(g.description)h+='<div class="group-card-desc">'+esc(g.description)+'</div>';
      h+='<div class="group-card-members"><div class="group-member-avatars">';
      g.members.slice(0,5).forEach(m=>{h+='<div class="group-member-avatar">'+m.avatar+'</div>';});
      h+='</div><span class="group-member-count">'+g.memberCount+' member'+(g.memberCount!==1?'s':'')+'</span></div>';
      h+='<div class="group-card-stats"><div class="group-card-stat">🤝 <span>'+g.sharedHabitCount+'</span> habits</div><div class="group-card-stat">🏆 <span>'+g.activeChallenges+'</span> challenges</div></div></div>';
    });
    h+='</div>';
  } else {
    h+='<div class="empty-state" style="margin:40px 0"><div class="empty-state-icon">👥</div><div class="empty-state-title">No groups yet</div><div class="empty-state-text">Create a group or join one with an invite code!</div></div>';
  }
  // Shared habits
  if(data.sharedHabits.length>0){
    h+='<div class="collab-section-title">🤝 Shared Habits</div><div class="shared-habits-list">';
    data.sharedHabits.forEach(sh=>{
      var c=CATEGORIES[sh.category]||CATEGORIES.other;
      h+='<div class="shared-habit-card"><div class="shared-habit-header"><div class="shared-habit-name">'+c.emoji+' '+esc(sh.name)+'</div><div class="shared-habit-group">'+esc(sh.groupName)+'</div></div>';
      h+='<div class="shared-habit-progress" style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><div style="flex:1;height:6px;background:var(--border-light);border-radius:3px;overflow:hidden"><div style="height:100%;width:'+sh.completionRate+'%;background:var(--gradient-warm);border-radius:3px"></div></div><span style="font-size:.78rem;font-weight:700;color:var(--primary)">'+sh.completionRate+'%</span></div>';
      h+='<div class="shared-habit-members">';
      sh.memberProgress.forEach(m=>{
        var userName=(currentUser?currentUser.name:'You');
        var isMe=m.name===userName;
        h+='<div class="shared-member-row"><div class="shared-member-avatar">'+m.avatar+'</div><span class="shared-member-name">'+esc(m.name)+(isMe?' (you)':'')+'</span><span class="shared-member-streak">🔥 '+m.streak+'</span>';
        if(isMe){h+='<div class="shared-member-check '+(m.completedToday?'done':'')+'" onclick="toggleSharedHabit('+sh.id+')">'+(m.completedToday?'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':'')+'</div>';}
        else{h+='<div class="shared-member-check '+(m.completedToday?'done':'')+'" style="cursor:default">'+(m.completedToday?'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':'')+'</div>';}
        h+='</div>';
      });
      h+='</div></div>';
    });
    h+='</div>';
  }
  // Activity feed
  if(data.recentActivity.length>0){
    h+='<div class="collab-section-title">📡 Activity Feed</div><div class="collab-activity-feed">';
    data.recentActivity.forEach(a=>{
      var ago=timeAgo(a.timestamp);
      h+='<div class="activity-item"><div class="activity-avatar">'+(a.userAvatar||'?')+'</div><div class="activity-content"><div class="activity-text"><strong>'+esc(a.userName)+'</strong> '+esc(a.message)+'</div><div class="activity-time">'+ago+'</div></div></div>';
    });
    h+='</div>';
  }
  document.getElementById('collabPage').innerHTML=h;
}

async function openGroupDetail(groupId){
  viewingGroupId=groupId;
  document.getElementById('collabPage').innerHTML='<div style="text-align:center;padding:40px;color:var(--text-muted)">Loading group...</div>';
  try{
    var r=await apiFetch('/api/collab/groups/'+groupId);
    if(r.success)renderGroupDetail(r.data);
    else showToast('Group not found','error');
  }catch(e){showToast('Failed to load group','error');}
}

function renderGroupDetail(data){
  var g=data.group,h='';
  h+='<button class="group-detail-back" onclick="viewingGroupId=null;loadCollabData()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg> Back to Groups</button>';
  h+='<div class="group-detail-hero"><h2>'+esc(g.name)+'</h2>'+(g.description?'<p>'+esc(g.description)+'</p>':'');
  h+='<div class="group-invite-row"><span style="font-size:.78rem;opacity:.8">Invite code:</span><span class="group-invite-code">'+g.inviteCode+'</span><button class="group-invite-copy" onclick="navigator.clipboard.writeText(\''+g.inviteCode+'\');showToast(\'Copied!\',\'success\')">Copy</button></div></div>';
  // Actions
  h+='<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:20px"><button class="btn btn-primary btn-sm" onclick="document.getElementById(\'sharedHabitGroupId\').value='+g.id+';openModal(\'addSharedHabitModal\')">🤝 Share Habit</button><button class="btn btn-outline-primary btn-sm" onclick="document.getElementById(\'challengeGroupId\').value='+g.id+';openModal(\'createChallengeModal\')">🏆 New Challenge</button></div>';
  // Leaderboard
  if(data.leaderboard.length>0){
    h+='<div class="collab-section-title">🏆 Leaderboard</div><div class="group-leaderboard">';
    data.leaderboard.forEach((m,i)=>{var rc=i===0?'r1':i===1?'r2':i===2?'r3':'r0';h+='<div class="group-leader-row"><div class="group-leader-rank '+rc+'">'+(i+1)+'</div><div class="group-leader-avatar">'+m.avatar+'</div><span class="group-leader-name">'+esc(m.name)+'</span><span class="group-leader-xp">'+(m.xp||0)+' XP</span></div>';});
    h+='</div>';
  }
  // Shared habits
  if(data.sharedHabits.length>0){
    h+='<div class="collab-section-title">🤝 Shared Habits</div><div class="shared-habits-list">';
    data.sharedHabits.forEach(sh=>{
      var c=CATEGORIES[sh.category]||CATEGORIES.other;
      var compRate=sh.memberProgress.length>0?Math.round((sh.memberProgress.filter(m=>m.completedToday).length/sh.memberProgress.length)*100):0;
      h+='<div class="shared-habit-card"><div class="shared-habit-header"><div class="shared-habit-name">'+c.emoji+' '+esc(sh.name)+'</div><span style="font-size:.75rem;color:var(--text-muted)">Goal: '+sh.milestone+' days</span></div>';
      h+='<div class="shared-habit-progress" style="display:flex;align-items:center;gap:8px;margin-bottom:8px"><div style="flex:1;height:6px;background:var(--border-light);border-radius:3px;overflow:hidden"><div style="height:100%;width:'+compRate+'%;background:var(--gradient-warm);border-radius:3px"></div></div><span style="font-size:.78rem;font-weight:700;color:var(--primary)">'+compRate+'%</span></div>';
      h+='<div class="shared-habit-members">';
      sh.memberProgress.forEach(m=>{
        var isMe=m.name===(currentUser?currentUser.name:'You');
        h+='<div class="shared-member-row"><div class="shared-member-avatar">'+m.avatar+'</div><span class="shared-member-name">'+esc(m.name)+(isMe?' (you)':'')+'</span><span class="shared-member-streak">🔥 '+m.streak+'</span>';
        if(isMe)h+='<div class="shared-member-check '+(m.completedToday?'done':'')+'" onclick="toggleSharedHabit('+sh.id+')">'+(m.completedToday?'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':'')+'</div>';
        else h+='<div class="shared-member-check '+(m.completedToday?'done':'')+'" style="cursor:default">'+(m.completedToday?'<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg>':'')+'</div>';
        h+='</div>';
      });
      h+='</div></div>';
    });
    h+='</div>';
  }
  // Challenges
  if(g.challenges&&g.challenges.length>0){
    h+='<div class="collab-section-title">🏆 Challenges</div>';
    g.challenges.forEach(ch=>{
      h+='<div class="challenge-card"><div class="challenge-card-header"><div class="challenge-card-name">'+esc(ch.name)+'</div><span class="challenge-card-status active">Active</span></div><div class="challenge-card-dates">'+ch.startDate+' → '+ch.endDate+' · '+ch.targetDays+' days</div><div class="challenge-participants">';
      ch.participants.forEach(p=>{var prog=Math.min(100,Math.round((p.progress/ch.targetDays)*100));h+='<div class="challenge-participant"><div class="challenge-participant-avatar">'+p.avatar+'</div><span class="challenge-participant-name">'+esc(p.name)+'</span><div class="challenge-participant-bar"><div class="challenge-participant-fill" style="width:'+prog+'%"></div></div><span class="challenge-participant-val">'+p.progress+'/'+ch.targetDays+'</span></div>';});
      h+='</div></div>';
    });
  }
  // Activity
  if(data.activity.length>0){
    h+='<div class="collab-section-title">📡 Activity</div><div class="collab-activity-feed">';
    data.activity.forEach(a=>{h+='<div class="activity-item"><div class="activity-avatar">'+(a.userAvatar||'?')+'</div><div class="activity-content"><div class="activity-text"><strong>'+esc(a.userName)+'</strong> '+esc(a.message)+'</div><div class="activity-time">'+timeAgo(a.timestamp)+'</div></div></div>';});
    h+='</div>';
  }
  document.getElementById('collabPage').innerHTML=h;
}

// Collab handlers
async function handleCreateGroup(e){
  e.preventDefault();var name=document.getElementById('groupNameInput').value.trim(),desc=document.getElementById('groupDescInput').value.trim();
  if(!name){showToast('Group name required','error');return;}
  try{var r=await apiFetch('/api/collab/groups','POST',{name,description:desc});if(r.success){showToast('Group "'+name+'" created! 🎉','success');closeModal('createGroupModal');document.getElementById('createGroupForm').reset();loadCollabData();}else showToast(r.error,'error');}catch(e){showToast('Error','error');}
}
async function handleJoinGroup(e){
  e.preventDefault();var code=document.getElementById('inviteCodeInput').value.trim().toUpperCase();
  if(!code){showToast('Enter invite code','error');return;}
  try{var r=await apiFetch('/api/collab/groups/join','POST',{inviteCode:code});if(r.success){showToast('Joined "'+r.group.name+'"! 🎉','success');closeModal('joinGroupModal');document.getElementById('joinGroupForm').reset();loadCollabData();}else showToast(r.error,'error');}catch(e){showToast('Error','error');}
}
async function handleAddSharedHabit(e){
  e.preventDefault();var gid=parseInt(document.getElementById('sharedHabitGroupId').value);
  var data={name:document.getElementById('sharedHabitName').value.trim(),description:document.getElementById('sharedHabitDesc').value.trim(),frequency:document.getElementById('sharedHabitFreq').value,category:document.getElementById('sharedHabitCat').value,milestone:parseInt(document.getElementById('sharedHabitMilestone').value)||21};
  if(!data.name){showToast('Habit name required','error');return;}
  try{var r=await apiFetch('/api/collab/groups/'+gid+'/habits','POST',data);if(r.success){showToast('Shared "'+data.name+'" with the group! 🤝','success');closeModal('addSharedHabitModal');document.getElementById('addSharedHabitForm').reset();if(viewingGroupId)openGroupDetail(viewingGroupId);else loadCollabData();}else showToast(r.error,'error');}catch(e){showToast('Error','error');}
}
async function handleCreateChallenge(e){
  e.preventDefault();var gid=parseInt(document.getElementById('challengeGroupId').value);
  var data={name:document.getElementById('challengeName').value.trim(),description:document.getElementById('challengeDesc').value.trim(),targetDays:parseInt(document.getElementById('challengeDays').value)||7};
  if(!data.name){showToast('Challenge name required','error');return;}
  try{var r=await apiFetch('/api/collab/groups/'+gid+'/challenges','POST',data);if(r.success){showToast('Challenge started! 🏆','success');closeModal('createChallengeModal');document.getElementById('createChallengeForm').reset();if(viewingGroupId)openGroupDetail(viewingGroupId);else loadCollabData();}else showToast(r.error,'error');}catch(e){showToast('Error','error');}
}
async function toggleSharedHabit(sharedId){
  var userName=currentUser?currentUser.name:'You';
  try{var r=await apiFetch('/api/collab/shared/'+sharedId+'/toggle','PATCH',{memberName:userName});if(r.success){showToast('✅ Shared habit updated!','success');showXPPopup(25);if(viewingGroupId)openGroupDetail(viewingGroupId);else loadCollabData();}else showToast(r.error,'error');}catch(e){showToast('Error','error');}
}

// ~~~ MODAL SWIPE-TO-DISMISS (Mobile) ~~~
function setupModalSwipeDismiss(){var allOverlays=document.querySelectorAll('.modal-overlay');allOverlays.forEach(function(overlay){var modal=overlay.querySelector('.modal');if(!modal)return;var startY=0,currentY=0,isDragging=false;var handle=modal.querySelector('.modal-drag-handle');var dragTarget=handle||modal;dragTarget.addEventListener('touchstart',function(e){if(window.innerWidth>768)return;startY=e.touches[0].clientY;currentY=startY;isDragging=true;modal.style.transition='none';},{passive:true});dragTarget.addEventListener('touchmove',function(e){if(!isDragging||window.innerWidth>768)return;currentY=e.touches[0].clientY;var diff=currentY-startY;if(diff>0){modal.style.transform='translateY('+diff+'px)';overlay.style.background='rgba(0,0,0,'+Math.max(0,.45-diff/800)+')';}},{passive:true});dragTarget.addEventListener('touchend',function(){if(!isDragging||window.innerWidth>768)return;isDragging=false;var diff=currentY-startY;modal.style.transition='';modal.style.transform='';overlay.style.background='';if(diff>100){overlay.classList.remove('active');}},{passive:true});});}

// ~~~ PROFILE — GORGEOUS ~~~
function renderProfilePage(){
  var u=currentUser||{name:'Guest',email:'guest@habitflow',avatar:'G'};
  var totalCompletions=habits.reduce((s,h)=>s+(h.totalCompletions||0),0);
  var bestStreak=habits.reduce((m,h)=>Math.max(m,h.bestStreak||0),0);
  var activeStreaks=habits.filter(h=>(h.streak||0)>0).length;
  var doneToday=habits.filter(h=>h.completedToday).length;
  var todayRate=habits.length>0?Math.round((doneToday/habits.length)*100):0;
  var daysActive=habits.length>0?Math.max(1,Math.floor((Date.now()-new Date(habits.reduce((m,h)=>h.createdAt<m?h.createdAt:m,habits[0]?habits[0].createdAt:new Date().toISOString())).getTime())/86400000)):0;
  var xpStr=gamiData?(gamiData.xp||0).toLocaleString()+' XP':'0 XP';
  var levelStr=gamiData?'Lv.'+gamiData.level.level+' '+gamiData.level.title:'Lv.1 Seedling';
  var h='';
  h+='<div class="profile-hero"><div class="profile-hero-avatar">'+(u.avatar||u.name.charAt(0).toUpperCase())+'</div>';
  h+='<div class="profile-hero-name">'+esc(u.name)+'</div>';
  h+='<div class="profile-hero-email">'+esc(u.email)+'</div>';
  h+='<div class="profile-hero-joined">'+(u.createdAt?'🗓️ Member since '+new Date(u.createdAt).toLocaleDateString('en-US',{month:'long',year:'numeric'}):'🌟 '+levelStr+' · '+xpStr)+'</div>';
  h+='</div>';
  h+='<div class="profile-summary-bar">';
  h+='<div class="profile-summary-item">📅 <strong>'+daysActive+'</strong> days active</div>';
  h+='<div class="profile-summary-item">✅ <strong>'+todayRate+'%</strong> done today</div>';
  h+='<div class="profile-summary-item">⚡ <strong>'+xpStr+'</strong></div>';
  h+='</div>';
  h+='<div class="profile-stats-row">';
  h+='<div class="profile-stat-box"><div class="profile-stat-icon">📋</div><div class="profile-stat-val">'+habits.length+'</div><div class="profile-stat-lbl">Habits</div></div>';
  h+='<div class="profile-stat-box"><div class="profile-stat-icon">✅</div><div class="profile-stat-val">'+totalCompletions+'</div><div class="profile-stat-lbl">Completions</div></div>';
  h+='<div class="profile-stat-box"><div class="profile-stat-icon">⭐</div><div class="profile-stat-val">'+bestStreak+'</div><div class="profile-stat-lbl">Best Streak</div></div>';
  h+='<div class="profile-stat-box"><div class="profile-stat-icon">🔥</div><div class="profile-stat-val">'+activeStreaks+'</div><div class="profile-stat-lbl">Active Streaks</div></div>';
  h+='</div>';
  if(gamiData&&gamiData.badges){var earned=gamiData.badges.filter(b=>b.earned);if(earned.length>0){h+='<div class="profile-section"><div class="profile-section-title">🏅 Badges Earned <span style="font-size:.82rem;font-weight:500;color:var(--text-muted);margin-left:4px">'+earned.length+' / '+gamiData.totalBadges+'</span></div><div class="profile-badges-mini">';earned.forEach(b=>{h+='<div class="profile-badge-mini">'+b.icon+' '+b.name+'</div>';});h+='</div></div>';}}
  var topH=habits.slice().sort((a,b)=>(b.streak||0)-(a.streak||0)).slice(0,3);
  if(topH.length>0){h+='<div class="profile-section"><div class="profile-section-title">🏆 Top Habits</div>';topH.forEach(function(th,idx){var c=CATEGORIES[th.category]||CATEGORIES.other;h+='<div style="display:flex;align-items:center;gap:12px;padding:12px 0;'+(idx<topH.length-1?'border-bottom:1px solid var(--border-light)':'')+'">';h+='<span style="font-size:1.2rem">'+c.emoji+'</span>';h+='<span style="flex:1;font-weight:600;font-size:.9rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(th.name)+'</span>';h+='<span style="font-weight:700;color:var(--primary);font-size:.9rem">🔥 '+(th.streak||0)+'</span></div>';});h+='</div>';}
  h+='<div class="profile-section"><div class="profile-section-title">✏️ Edit Profile</div><div class="profile-form"><div class="form-group"><label>Name</label><input type="text" id="profileName" value="'+esc(u.name)+'"/></div><div class="form-group"><label>Email</label><input type="email" id="profileEmail" value="'+esc(u.email)+'"/></div><div class="profile-actions"><button class="btn btn-primary" onclick="saveProfile()">Save Changes</button>';
  if(authToken)h+='<button class="btn btn-ghost" onclick="logout()">🚪 Logout</button>';
  h+='</div></div></div>';
  h+='<div class="profile-section"><div class="profile-section-title">⚡ Quick Navigation</div><div class="profile-quick-links">';
  h+='<div class="profile-link" onclick="switchView(\'emailSettings\')"><span class="profile-link-icon">📧</span>Email Reports</div>';
  h+='<div class="profile-link" onclick="switchView(\'gamification\')"><span class="profile-link-icon">⭐</span>XP & Levels</div>';
  h+='<div class="profile-link" onclick="switchView(\'analytics\')"><span class="profile-link-icon">📊</span>Analytics</div>';
  h+='<div class="profile-link" onclick="switchView(\'collab\')"><span class="profile-link-icon">👥</span>Groups</div>';
  h+='</div></div>';
  if(!authToken){h+='<div class="profile-cta-card"><h3>🔐 Create an Account</h3><p>Sign up to sync your habits across devices and unlock all features.</p><button class="btn btn-primary" onclick="showAuthScreen();showAuthCard(\'register\')">Create Free Account</button></div>';}
  document.getElementById('profilePage').innerHTML=h;
}

// ===================== EMAIL SETTINGS =====================
async function renderEmailSettingsPage(){
  document.getElementById('emailSettingsPage').innerHTML='<div style="text-align:center;padding:40px;color:var(--text-muted)">Loading settings...</div>';
  try{var r=await apiFetch('/api/email/settings');var s=r.success?r.data:{enabled:false,email:'',reportDay:'monday',reportTime:'09:00'};
  var h='<div class="email-setting-card"><h3>📧 Weekly Report Settings</h3><div class="email-toggle-row"><span style="font-weight:600">Enable Weekly Reports</span><label class="toggle-switch"><input type="checkbox" id="emailEnabled" '+(s.enabled?'checked':'')+' onchange="toggleEmailReports()"/><div class="toggle-track"></div><div class="toggle-thumb"></div></label></div><div class="email-form"><div class="form-group"><label>Email Address</label><input type="email" id="emailAddress" value="'+esc(s.email||(currentUser?currentUser.email:''))+'" placeholder="you@example.com"/></div><div class="form-group"><label>Report Day</label><select id="emailDay">';
  ['monday','tuesday','wednesday','thursday','friday','saturday','sunday'].forEach(d=>{h+='<option value="'+d+'"'+(s.reportDay===d?' selected':'')+'>'+cap(d)+'</option>';});
  h+='</select></div><div class="form-group"><label>Report Time</label><input type="time" id="emailTime" value="'+(s.reportTime||'09:00')+'"/></div><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="btn btn-primary" onclick="saveEmailSettings()">Save Settings</button><button class="btn btn-ghost" onclick="sendTestReport()">📨 Send Test Report</button></div></div></div>';
  h+='<div class="email-setting-card"><h3>👁️ Report Preview</h3><iframe id="emailPreviewFrame" class="email-preview-frame" src="/api/email/preview"></iframe></div>';
  document.getElementById('emailSettingsPage').innerHTML=h;}catch(e){document.getElementById('emailSettingsPage').innerHTML='<div class="empty-state"><div class="empty-state-icon">⚠️</div><div class="empty-state-text">Failed to load settings</div></div>';}
}
async function toggleEmailReports(){var en=document.getElementById('emailEnabled').checked;try{await apiFetch('/api/email/settings','PUT',{enabled:en});showToast(en?'Reports enabled!':'Reports disabled','success');}catch(e){}}
async function saveEmailSettings(){var email=document.getElementById('emailAddress').value,day=document.getElementById('emailDay').value,time=document.getElementById('emailTime').value,en=document.getElementById('emailEnabled').checked;try{var r=await apiFetch('/api/email/settings','PUT',{enabled:en,email,reportDay:day,reportTime:time});if(r.success)showToast('Settings saved!','success');}catch(e){showToast('Failed','error');}}
async function sendTestReport(){try{var r=await apiFetch('/api/email/test','POST');if(r.success)showToast('Test report generated! Rate: '+r.summary.completionRate+'%','success');}catch(e){showToast('Failed','error');}}

// ===================== CATEGORY VIEW =====================
function renderCategoryView(cat){var cc=CATEGORIES[cat]||CATEGORIES.other,ch=habits.filter(h=>h.category===cat);document.getElementById('categoryViewHeader').innerHTML='<span class="cat-view-dot" style="background:'+cc.color+'"></span><span class="cat-view-title">'+cc.emoji+' '+cc.label+'</span><span class="cat-view-count">'+ch.length+' habit'+(ch.length!==1?'s':'')+'</span>';document.getElementById('categoryHabits').innerHTML=ch.length===0?'<div class="empty-state"><div class="empty-state-icon">'+cc.emoji+'</div><div class="empty-state-title">No '+cc.label+' habits</div></div>':ch.map(h=>renderHabitGridCard(h)).join('');}

// ===================== GAMIFICATION =====================
function renderGamificationPage(){
  if(!gamiData){document.getElementById('gamiPage').innerHTML='<div style="text-align:center;padding:60px;color:var(--text-muted)">Loading...</div>';return;}
  var lv=gamiData.level,h='';
  h+='<div class="gami-hero"><div class="gami-hero-icon">'+lv.icon+'</div><div class="gami-hero-info"><div class="gami-hero-title">Level '+lv.level+' — '+lv.title+'</div><div class="gami-hero-subtitle">'+(lv.nextLevel?lv.progress+'% to Level '+lv.nextLevel.level:'Max level! 🌌')+'</div><div class="gami-hero-bar"><div class="gami-hero-bar-fill" style="width:'+lv.progress+'%"></div></div><div class="gami-hero-xp-text">'+(lv.nextLevel?lv.xpInLevel+' / '+lv.xpNeededForNext+' XP':'Max level!')+'</div></div><div class="gami-hero-total"><span class="gami-hero-total-val">'+gamiData.xp.toLocaleString()+'</span><span class="gami-hero-total-label">Total XP</span></div></div>';
  h+='<div class="card" style="margin-bottom:24px"><div class="card-header"><h3>⚡ XP Earned (Last 7 Days)</h3></div><div class="card-body"><div class="xp-activity-chart">';
  var mxXP=Math.max.apply(null,gamiData.recentXP.map(x=>x.xp))||1;
  gamiData.recentXP.forEach(d=>{var ht=Math.max(4,(d.xp/mxXP)*100);h+='<div class="xp-act-col"><div class="xp-act-value">'+d.xp+'</div><div class="xp-act-bar" style="height:'+ht+'px;background:'+(d.xp>0?'var(--gradient-warm)':'var(--border)')+'"></div><div class="xp-act-label">'+d.label+'</div></div>';});
  h+='</div></div></div>';
  h+='<div class="gami-section-title">🏅 Badges <span class="badge-count">'+gamiData.earnedCount+' / '+gamiData.totalBadges+'</span></div><div class="badges-grid">';
  gamiData.badges.forEach(b=>{h+='<div class="badge-item '+(b.earned?'earned':'locked')+'">';if(b.earned)h+='<div class="badge-earned-tag"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>';h+='<div class="badge-icon">'+b.icon+'</div><div class="badge-name">'+b.name+'</div><div class="badge-desc">'+b.desc+'</div></div>';});
  h+='</div><div class="gami-section-title">🗺️ Level Roadmap</div><div class="levels-roadmap">';
  gamiData.allLevels.forEach(l=>{var cls=l.level===lv.level?'current':gamiData.xp>=l.minXP?'achieved':'locked';h+='<div class="level-card '+cls+'"><div class="level-card-icon">'+l.icon+'</div><div class="level-card-num">Level '+l.level+'</div><div class="level-card-title">'+l.title+'</div><div class="level-card-xp">'+l.minXP.toLocaleString()+' XP</div></div>';});
  h+='</div>';
  if(gamiData.habitRankings.length>0){h+='<div class="card"><div class="card-header"><h3>🏆 Habit XP Leaderboard</h3></div><div class="card-body"><div class="xp-leaderboard">';gamiData.habitRankings.slice(0,8).forEach((r,i)=>{var rc=i===0?'r1':i===1?'r2':i===2?'r3':'r0';h+='<div class="xp-leader-row"><div class="xp-leader-rank '+rc+'">'+(i+1)+'</div><span class="xp-leader-name">'+esc(r.name)+'</span><span class="xp-leader-xp">'+r.xp.toLocaleString()+' XP</span></div>';});h+='</div></div></div>';}
  document.getElementById('gamiPage').innerHTML=h;
}

// ===================== DETAIL PAGE =====================
async function openDetailPage(id){previousView=currentView;switchView('detail');document.getElementById('detailPage').innerHTML='<div style="text-align:center;padding:60px;color:var(--text-muted)"><div style="font-size:2rem;margin-bottom:8px">⏳</div>Loading...</div>';try{var r=await apiFetch(API+'/'+id);if(r.success)renderDetailPage(r.data);else showToast('Not found','error');}catch(e){showToast('Failed','error');}}
function renderDetailPage(d){
  var c=CATEGORIES[d.category]||CATEGORIES.other,h='';
  h+='<button class="detail-back-btn" onclick="goBackFromDetail()"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><polyline points="15 18 9 12 15 6"/></svg> Back</button>';
  h+='<div class="detail-hero"><div class="detail-hero-top"><div><div class="detail-hero-title">'+esc(d.name)+'</div>'+(d.description?'<div class="detail-hero-desc">'+esc(d.description)+'</div>':'')+'</div><div class="detail-hero-actions"><button class="btn btn-sm" onclick="openEditModal('+d.id+')">✏️ Edit</button><button class="btn btn-sm" onclick="openShareModal('+d.id+')">📤 Share</button></div></div><div class="detail-hero-stats"><div class="detail-hero-stat"><span class="detail-hero-stat-value">🔥 '+(d.streak||0)+'</span><span class="detail-hero-stat-label">Current</span></div><div class="detail-hero-stat"><span class="detail-hero-stat-value">⭐ '+(d.bestStreak||0)+'</span><span class="detail-hero-stat-label">Best</span></div><div class="detail-hero-stat"><span class="detail-hero-stat-value">✅ '+(d.totalCompletions||0)+'</span><span class="detail-hero-stat-label">Total</span></div><div class="detail-hero-stat"><span class="detail-hero-stat-value">'+c.emoji+'</span><span class="detail-hero-stat-label">'+c.label+'</span></div></div></div>';
  h+='<button class="detail-toggle-btn '+(d.completedToday?'done':'pending')+'" onclick="toggleHabitFromDetail('+d.id+')">'+(d.completedToday?'↩️ Mark Incomplete':'✅ Complete Today')+'</button>';
  h+='<div class="detail-stat-grid"><div class="detail-stat"><div class="detail-stat-value">'+d.stats.last7Rate+'%</div><div class="detail-stat-label">Last 7 Days</div></div><div class="detail-stat"><div class="detail-stat-value">'+d.stats.last30Rate+'%</div><div class="detail-stat-label">Last 30 Days</div></div><div class="detail-stat"><div class="detail-stat-value">'+d.stats.overallRate+'%</div><div class="detail-stat-label">Overall</div></div></div>';
  h+='<div class="detail-grid"><div class="card"><div class="card-header"><h3>📅 Calendar</h3></div><div class="card-body">';
  Object.keys(d.calendarData).sort().forEach(key=>{var m=d.calendarData[key];h+='<div class="detail-calendar"><div class="cal-month-title">'+m.label+'</div><div class="cal-header"><div class="cal-header-day">S</div><div class="cal-header-day">M</div><div class="cal-header-day">T</div><div class="cal-header-day">W</div><div class="cal-header-day">T</div><div class="cal-header-day">F</div><div class="cal-header-day">S</div></div><div class="cal-grid">';for(var i=0;i<m.firstDayOfWeek;i++)h+='<div class="cal-day empty"></div>';m.days.forEach(day=>{var cls='cal-day';if(day.completed)cls+=' completed';if(day.isToday)cls+=' today';if(day.isFuture)cls+=' future';h+='<div class="'+cls+'">'+day.day+'</div>';});h+='</div></div>';});
  h+='</div></div><div class="card"><div class="card-header"><h3>📊 Best Days</h3></div><div class="card-body"><div class="dow-chart">';
  var maxDow=Math.max.apply(null,d.dayOfWeekPerformance.map(x=>x.rate))||1;
  d.dayOfWeekPerformance.forEach(day=>{var ht=Math.max(4,(day.rate/maxDow)*90);var color=day.rate>=70?'var(--teal)':day.rate>=40?'var(--primary)':'var(--border)';h+='<div class="dow-bar-col"><div class="dow-bar-value">'+day.rate+'%</div><div class="dow-bar" style="height:'+ht+'px;background:'+color+'"></div><div class="dow-bar-label">'+day.label+'</div></div>';});
  h+='</div></div></div></div>';
  h+='<div class="card" style="margin-bottom:24px"><div class="card-header"><h3>📈 12-Week History</h3></div><div class="card-body"><div class="detail-weekly-bars">';
  var maxW=Math.max.apply(null,d.weeklyStreaks.map(x=>x.completions))||1;
  d.weeklyStreaks.forEach(w=>{var ht=Math.max(4,(w.completions/maxW)*80);h+='<div class="detail-weekly-col"><div class="detail-weekly-bar" style="height:'+ht+'px;opacity:'+(w.completions>0?1:.3)+'"></div><div class="detail-weekly-label">'+w.label+'</div></div>';});
  h+='</div></div></div>';
  h+='<div class="card" style="margin-bottom:24px"><div class="card-header"><h3>🏆 Milestones</h3></div><div class="card-body"><div class="milestones-grid">';
  d.milestones.forEach(m=>{h+='<div class="milestone-item '+(m.achieved?'achieved':'')+'">'; if(m.achieved)h+='<div class="milestone-check"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"/></svg></div>';h+='<div class="milestone-icon">'+m.icon+'</div><div class="milestone-label">'+m.label+'</div><div class="milestone-count">'+m.count+' days</div>';if(!m.achieved)h+='<div class="milestone-progress"><div class="milestone-progress-fill" style="width:'+m.progress+'%"></div></div>';h+='</div>';});
  h+='</div></div></div>';
  h+='<div class="card notes-section"><div class="card-header"><h3>📝 Notes</h3></div><div class="card-body"><div class="notes-input-row"><textarea class="notes-input" id="noteInput" placeholder="Write a note..." rows="2"></textarea><button class="btn btn-primary" onclick="addNote('+d.id+')">Add</button></div><div class="notes-list" id="notesList">';
  if(d.notes&&d.notes.length>0)d.notes.forEach(n=>{var date=new Date(n.createdAt).toLocaleDateString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});h+='<div class="note-item"><div class="note-text">'+esc(n.text)+'</div><span class="note-date">'+date+'</span><button class="note-delete" onclick="deleteNote('+d.id+','+n.id+')"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button></div>';});
  else h+='<div style="text-align:center;padding:20px;color:var(--text-muted);font-size:.85rem">No notes yet</div>';
  h+='</div></div></div>';
  document.getElementById('detailPage').innerHTML=h;
}
function goBackFromDetail(){switchView(previousView==='detail'?'dashboard':previousView);}
async function toggleHabitFromDetail(id){await toggleHabit(id);openDetailPage(id);}
async function addNote(hid){var input=document.getElementById('noteInput'),text=input.value.trim();if(!text)return;try{var r=await apiFetch(API+'/'+hid+'/notes','POST',{text});if(r.success){input.value='';showToast('Note added!','success');openDetailPage(hid);}}catch(e){showToast('Failed','error');}}
async function deleteNote(hid,nid){try{var r=await apiFetch(API+'/'+hid+'/notes/'+nid,'DELETE');if(r.success){showToast('Deleted','success');openDetailPage(hid);}}catch(e){}}

// ===================== SHARE =====================
function openShareModal(id){var h=habits.find(x=>x.id===id);if(!h)return;var t='🔥 I\'m on a '+(h.streak||0)+'-day streak for "'+h.name+'" on HabitFlow!\n💪 '+(h.totalCompletions||0)+' total completions\n#HabitFlow #Streaks';var html='<div class="share-card-preview"><div class="share-card-name">'+esc(h.name)+'</div><div class="share-card-streak">🔥 '+(h.streak||0)+' day streak</div><div class="share-card-label">'+(h.totalCompletions||0)+' total completions</div><div class="share-card-brand">HabitFlow</div></div><div class="share-buttons">';if(navigator.share)html+='<button class="share-btn" onclick="nativeShare(`'+t.replace(/`/g,"'")+'`)"><span class="share-btn-icon">📤</span> Share via...</button>';html+='<button class="share-btn" onclick="copyShare(`'+t.replace(/`/g,"'")+'`)"><span class="share-btn-icon">📋</span> Copy to Clipboard</button>';html+='<button class="share-btn" onclick="shareTwitter(`'+encodeURIComponent(t)+'`)"><span class="share-btn-icon">🐦</span> Share on X</button>';html+='<button class="share-btn" onclick="shareWhatsApp(`'+encodeURIComponent(t)+'`)"><span class="share-btn-icon">💬</span> WhatsApp</button>';html+='</div>';document.getElementById('shareContent').innerHTML=html;document.getElementById('shareModal').classList.add('active');}
function nativeShare(t){navigator.share({title:'HabitFlow',text:t}).catch(()=>{});document.getElementById('shareModal').classList.remove('active');}
function copyShare(t){navigator.clipboard.writeText(t).then(()=>showToast('Copied!','success'));document.getElementById('shareModal').classList.remove('active');}
function shareTwitter(t){window.open('https://twitter.com/intent/tweet?text='+t,'_blank');document.getElementById('shareModal').classList.remove('active');}
function shareWhatsApp(t){window.open('https://wa.me/?text='+t,'_blank');document.getElementById('shareModal').classList.remove('active');}

// ===================== TEMPLATES =====================
async function openTemplatesModal(){await loadTemplates();renderTemplates('all');document.getElementById('templatesModal').classList.add('active');document.querySelectorAll('[data-tfilter]').forEach(b=>{b.onclick=function(){document.querySelectorAll('[data-tfilter]').forEach(x=>x.classList.remove('active'));b.classList.add('active');renderTemplates(b.dataset.tfilter);};});}
function closeTemplatesModal(){document.getElementById('templatesModal').classList.remove('active');}
function renderTemplates(f){var filtered=f==='all'?templates:templates.filter(t=>t.category===f);document.getElementById('templatesGrid').innerHTML=filtered.map(t=>'<div class="template-card" onclick="addFromTemplate(\''+esc(t.name.replace(/'/g,"\\'"))+'\',\''+t.frequency+'\',\''+t.category+'\',\''+esc((t.description||'').replace(/'/g,"\\'"))+'\')"><div class="template-icon">'+t.icon+'</div><div class="template-info"><div class="template-name">'+esc(t.name)+'</div><div class="template-desc">'+esc(t.description||'')+'</div><div class="template-meta"><span class="template-tag">'+cap(t.frequency)+'</span><span class="template-tag">'+cap(t.category)+'</span></div></div></div>').join('');}
async function addFromTemplate(name,freq,cat,desc){try{var r=await apiFetch(API,'POST',{name,frequency:freq,category:cat,description:desc});if(r.success){habits.push(r.data);renderAll();loadGamification();showToast('✅ "'+name+'" added!','success');closeTemplatesModal();}}catch(e){}}

// ===================== ANALYTICS =====================
function renderAnalytics(d){renderAnalyticsOverview(d.overview);renderAnalyticsCharts(d);}
function renderAnalyticsOverview(o){document.getElementById('analyticsOverview').innerHTML='<div class="analytics-stat"><div class="analytics-stat-label">Total Completions</div><div class="analytics-stat-value">'+o.totalCompletions+'</div><div class="analytics-stat-sub">All time</div></div><div class="analytics-stat"><div class="analytics-stat-label">Average Streak</div><div class="analytics-stat-value">'+o.avgStreak+'</div><div class="analytics-stat-sub">days per habit</div></div><div class="analytics-stat"><div class="analytics-stat-label">Best Streak</div><div class="analytics-stat-value">'+o.bestOverallStreak+'</div><div class="analytics-stat-sub">days ever</div></div><div class="analytics-stat"><div class="analytics-stat-label">Active Streak</div><div class="analytics-stat-value">'+o.longestActiveStreak+'</div><div class="analytics-stat-sub">longest current</div></div>';}
function renderAnalyticsCharts(d){renderCompletionChart(d.dailyRates);renderHeatmap(d.heatmap);renderWeeklyChart(d.weeklySummary);renderStreakDistChart(d.streakRanges);renderCategoryDonut(d.categoryStats);}
function renderCompletionChart(dr){var h='<div class="bar-chart">';dr.forEach((d,i)=>{var ht=Math.max(2,(d.rate/100)*160);h+='<div class="bar-col"><div class="bar-fill" style="height:'+ht+'px;background:var(--gradient-warm);opacity:'+(d.rate>0?1:.3)+'"></div>'+((i%5===0||i===dr.length-1)?'<span class="bar-label">'+d.label+'</span>':'')+'</div>';});h+='</div>';document.getElementById('completionChart').innerHTML=h;}
function renderHeatmap(hm){var mx=Math.max(1,hm.reduce((m,d)=>Math.max(m,d.count),0));var days=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];var h='<div class="heatmap-day-labels">';days.forEach((d,i)=>{h+='<div class="heatmap-day-label">'+(i%2===0?d:'')+'</div>';});h+='</div><div style="overflow-x:auto"><div class="heatmap-grid">';hm.forEach(d=>{var l=0;if(d.count>0){var r=d.count/mx;l=r<=.25?1:r<=.5?2:r<=.75?3:4;}h+='<div class="heatmap-cell heatmap-level-'+l+'"></div>';});h+='</div></div><div style="width:100%"><div class="heatmap-legend">Less ';for(var i=0;i<=4;i++)h+='<div class="heatmap-legend-cell heatmap-level-'+i+'"></div>';h+=' More</div></div>';document.getElementById('heatmapChart').innerHTML=h;}
function renderWeeklyChart(ws){var colors=['#FF8E53','#FF7B7B','#FFD93D','#4ECDC4'];var h='<div class="weekly-bars">';ws.forEach((w,i)=>{h+='<div class="weekly-bar-col"><div class="weekly-bar-value">'+w.rate+'%</div><div class="weekly-bar" style="height:'+Math.max(8,(w.rate/100)*150)+'px;background:'+colors[i]+'"></div><div class="weekly-bar-label">'+w.label+'</div></div>';});h+='</div>';document.getElementById('weeklyChart').innerHTML=h;}
function renderStreakDistChart(sr){var mx=Math.max(1,Math.max.apply(null,Object.values(sr)));var colors={'0':'#E74C3C','1-3':'#FF8E53','4-7':'#FFE66D','8-14':'#4ECDC4','15-30':'#45B7D1','30+':'#FF6B6B'};var h='<div class="streak-dist">';Object.keys(sr).forEach(k=>{var v=sr[k],p=Math.max(0,(v/mx)*100);h+='<div class="streak-dist-row"><span class="streak-dist-label">'+k+'</span><div class="streak-dist-bar-track"><div class="streak-dist-bar-fill" style="width:'+p+'%;background:'+(colors[k]||'#FF6B6B')+'"><span>'+v+'</span></div></div></div>';});h+='</div>';document.getElementById('streakChart').innerHTML=h;}
function renderCategoryDonut(cs){var e=Object.entries(cs);if(!e.length){document.getElementById('categoryChart').innerHTML='<div class="empty-state"><div class="empty-state-text">No data</div></div>';return;}var t=e.reduce((s,x)=>s+x[1].total,0);var r=50,ci=2*Math.PI*r,o=0,paths='',leg='';e.forEach(x=>{var c=CATEGORIES[x[0]]||CATEGORIES.other,p=t>0?x[1].total/t:0,d=p*ci;paths+='<circle cx="65" cy="65" r="'+r+'" fill="none" stroke="'+c.color+'" stroke-width="20" stroke-dasharray="'+d+' '+(ci-d)+'" stroke-dashoffset="'+(-o)+'" transform="rotate(-90 65 65)"/>';o+=d;leg+='<div class="donut-legend-item"><span class="donut-legend-dot" style="background:'+c.color+'"></span><span>'+c.label+'</span><span class="donut-legend-value">'+x[1].total+'</span></div>';});document.getElementById('categoryChart').innerHTML='<div class="category-donut-chart"><svg class="donut-svg" viewBox="0 0 130 130">'+paths+'<text x="65" y="62" text-anchor="middle" fill="var(--text-primary)" font-size="18" font-weight="800">'+t+'</text><text x="65" y="78" text-anchor="middle" fill="var(--text-muted)" font-size="9">habits</text></svg><div class="donut-legend">'+leg+'</div></div>';}

// ===================== TOGGLE HABIT =====================
async function toggleHabit(id){
  try{var r=await apiFetch(API+'/'+id+'/toggle','PATCH');if(r.success){var i=habits.findIndex(h=>h.id===id);if(i!==-1)habits[i]=r.data;renderAll();if(r.data.completedToday){showToast('✅ +25 XP!','success');showXPPopup(25);if(habits.every(h=>h.completedToday)&&habits.length>0){triggerConfetti();showToast('🎉 All done! +100 XP bonus!','success');}if(navigator.vibrate)navigator.vibrate(30);}else showToast('Habit unchecked','warning');loadGamification();loadNotifications();}}catch(e){showToast('Failed','error');}
}
function triggerConfetti(){var colors=['#FF6B6B','#FFE66D','#4ECDC4','#45B7D1','#DDA0DD','#96CEB4'];for(var i=0;i<40;i++){var c=document.createElement('div');c.className='confetti';c.style.left=Math.random()*100+'vw';c.style.background=colors[Math.floor(Math.random()*colors.length)];c.style.width=(Math.random()*8+5)+'px';c.style.height=(Math.random()*8+5)+'px';c.style.animationDelay=Math.random()+'s';c.style.animationDuration=(Math.random()*1.5+2)+'s';document.body.appendChild(c);setTimeout(()=>c.remove(),4000);}}

// ===================== MODALS =====================
function openAddModal(){document.getElementById('modalTitle').textContent='New Habit';document.getElementById('modalSubmit').textContent='Create Habit';document.getElementById('formHabitId').value='';document.getElementById('habitForm').reset();resetAiState();document.getElementById('habitModal').classList.add('active');setTimeout(()=>{document.getElementById('formName').focus();showAiRecommendations();},150);}
function openEditModal(id){var h=habits.find(x=>x.id===id);if(!h)return;document.getElementById('modalTitle').textContent='Edit Habit';document.getElementById('modalSubmit').textContent='Save';document.getElementById('formHabitId').value=h.id;document.getElementById('formName').value=h.name;document.getElementById('formDescription').value=h.description||'';document.getElementById('formFrequency').value=h.frequency;document.getElementById('formCategory').value=h.category||'other';document.getElementById('formReminder').value=h.reminder||'';resetAiState();document.getElementById('habitModal').classList.add('active');}
function closeHabitModal(){document.getElementById('habitModal').classList.remove('active');resetAiState();}
async function handleFormSubmit(e){
  e.preventDefault();var id=document.getElementById('formHabitId').value,name=document.getElementById('formName').value.trim(),freq=document.getElementById('formFrequency').value,cat=document.getElementById('formCategory').value,rem=document.getElementById('formReminder').value||null,desc=document.getElementById('formDescription').value.trim();
  if(!name)return;
  try{var r;if(id){r=await apiFetch(API+'/'+id,'PUT',{name,frequency:freq,category:cat,reminder:rem,description:desc});if(r.success){var idx=habits.findIndex(h=>h.id===parseInt(id));if(idx!==-1)habits[idx]=r.data;showToast('Updated!','success');}}else{r=await apiFetch(API,'POST',{name,frequency:freq,category:cat,reminder:rem,description:desc});if(r.success){habits.push(r.data);showToast('Created!','success');}}closeHabitModal();renderAll();loadGamification();if(currentView==='detail'&&id)openDetailPage(parseInt(id));}catch(e){showToast('Error','error');}
}
var deleteTargetId=null;
function openDeleteModal(id){deleteTargetId=id;var h=habits.find(x=>x.id===id);document.getElementById('deleteHabitName').textContent=h?h.name:'this habit';document.getElementById('deleteModal').classList.add('active');document.getElementById('deleteConfirmBtn').onclick=async function(){try{var r=await apiFetch(API+'/'+deleteTargetId,'DELETE');if(r.success){habits=habits.filter(h=>h.id!==deleteTargetId);renderAll();loadGamification();showToast('Deleted','success');if(currentView==='detail')goBackFromDetail();}}catch(e){}closeDeleteModal();};}
function closeDeleteModal(){document.getElementById('deleteModal').classList.remove('active');deleteTargetId=null;}

// ===================== EXPORT / IMPORT =====================
async function exportData(){try{var res=await fetch(API+'/export');var data=await res.json();var blob=new Blob([JSON.stringify(data,null,2)],{type:'application/json'});var url=URL.createObjectURL(blob);var a=document.createElement('a');a.href=url;a.download='habitflow-export-'+new Date().toISOString().split('T')[0]+'.json';document.body.appendChild(a);a.click();document.body.removeChild(a);URL.revokeObjectURL(url);showToast('Exported!','success');}catch(e){showToast('Export failed','error');}}
async function handleImport(e){var file=e.target.files[0];if(!file)return;try{var text=await file.text();var data=JSON.parse(text);var r=await apiFetch(API+'/import','POST',data);if(r.success){showToast(r.imported+' habits imported!','success');await loadHabits();}else showToast('Failed: '+r.error,'error');}catch(e){showToast('Invalid file','error');}e.target.value='';}

// ===================== REMINDERS =====================
function scheduleReminders(){Object.values(reminderTimers).forEach(clearTimeout);reminderTimers={};habits.forEach(h=>{if(h.reminder&&!h.completedToday)scheduleHabitReminder(h);});}
function scheduleHabitReminder(h){if(!h.reminder)return;var p=h.reminder.split(':'),now=new Date(),t=new Date();t.setHours(parseInt(p[0]),parseInt(p[1]),0,0);var ms=t-now;if(ms<0)return;reminderTimers[h.id]=setTimeout(()=>{if(Notification.permission==='granted')new Notification('HabitFlow Reminder',{body:'Time to complete: '+h.name+' 🎯',vibrate:[200,100,200],tag:'habit-'+h.id});},ms);}

// ===================== UTILS =====================
function filterHabits(list){switch(currentFilter){case'active':return list.filter(h=>!h.completedToday);case'completed':return list.filter(h=>h.completedToday);case'daily':return list.filter(h=>h.frequency==='daily');case'weekly':return list.filter(h=>h.frequency==='weekly');case'monthly':return list.filter(h=>h.frequency==='monthly');default:return list;}}
function showToast(msg,type){var c=document.getElementById('toastContainer'),t=document.createElement('div');t.className='toast-item '+(type||'');t.textContent=msg;c.appendChild(t);setTimeout(()=>{t.classList.add('removing');setTimeout(()=>t.remove(),300);},2500);}
function esc(s){var d=document.createElement('div');d.textContent=s;return d.innerHTML;}
function cap(s){return s.charAt(0).toUpperCase()+s.slice(1);}
function debounce(fn,d){var t;return function(){clearTimeout(t);t=setTimeout(fn,d);};}
function timeAgo(ts){var now=Date.now(),diff=now-new Date(ts).getTime();if(diff<60000)return'just now';if(diff<3600000)return Math.floor(diff/60000)+'m ago';if(diff<86400000)return Math.floor(diff/3600000)+'h ago';return Math.floor(diff/86400000)+'d ago';}

// ===================== NOTIFICATIONS =====================
async function loadNotifications(){
  try{
    var r=await apiFetch('/api/notifications');
    if(r.success){
      notificationsData=r.data.notifications;
      unreadCount=r.data.unreadCount;
      updateNotifBadges();
    }
  }catch(e){}
}
function startNotifPolling(){
  if(notifPollTimer)clearInterval(notifPollTimer);
  notifPollTimer=setInterval(async function(){
    try{
      var r=await apiFetch('/api/notifications/unread-count');
      if(r.success&&r.data.unreadCount!==unreadCount){
        unreadCount=r.data.unreadCount;
        updateNotifBadges();
        if(unreadCount>0)loadNotifications();
      }
    }catch(e){}
  },15000);
}
function updateNotifBadges(){
  var mBadge=document.getElementById('mobileNotifBadge');
  var dBadge=document.getElementById('desktopNotifBadge');
  if(mBadge){mBadge.textContent=unreadCount;mBadge.style.display=unreadCount>0?'flex':'none';}
  if(dBadge){dBadge.textContent=unreadCount;dBadge.style.display=unreadCount>0?'flex':'none';}
}
function toggleNotifPanel(){
  var panel=document.getElementById('notifPanel');
  var overlay=document.getElementById('notifPanelOverlay');
  var isOpen=panel.classList.contains('active');
  if(isOpen){closeNotifPanel();}
  else{panel.classList.add('active');overlay.classList.add('active');renderNotifPanel();loadNotifications();}
}
function closeNotifPanel(){
  document.getElementById('notifPanel').classList.remove('active');
  document.getElementById('notifPanelOverlay').classList.remove('active');
}
function renderNotifPanel(){
  var body=document.getElementById('notifPanelBody');
  if(!notificationsData||notificationsData.length===0){
    body.innerHTML='<div class="notif-empty"><div class="notif-empty-icon">🔔</div><div class="notif-empty-text">No notifications yet</div><div class="notif-empty-sub">Complete habits to earn achievements!</div></div>';
    return;
  }
  var today=new Date().toISOString().split('T')[0];
  var todayItems=[],earlierItems=[];
  notificationsData.forEach(function(n){
    if(n.createdAt&&n.createdAt.startsWith(today))todayItems.push(n);
    else earlierItems.push(n);
  });
  var h='';
  if(todayItems.length>0){
    h+='<div class="notif-section-label">Today</div>';
    todayItems.forEach(function(n){h+=renderNotifItem(n);});
  }
  if(earlierItems.length>0){
    h+='<div class="notif-section-label">Earlier</div>';
    earlierItems.forEach(function(n){h+=renderNotifItem(n);});
  }
  body.innerHTML=h;
}
function renderNotifItem(n){
  var iconClass=n.type||'info';
  return '<div class="notif-item '+(n.read?'':'unread')+'" onclick="markNotifRead('+n.id+')">'+
    '<div class="notif-item-icon '+iconClass+'">'+esc(n.icon||'🔔')+'</div>'+
    '<div class="notif-item-content">'+
      '<div class="notif-item-title">'+esc(n.title)+'</div>'+
      '<div class="notif-item-message">'+esc(n.message)+'</div>'+
      '<div class="notif-item-time">'+timeAgo(n.createdAt)+'</div>'+
    '</div></div>';
}
async function markNotifRead(id){
  try{
    await apiFetch('/api/notifications/'+id+'/read','PATCH');
    var n=notificationsData.find(function(x){return x.id===id;});
    if(n&&!n.read){n.read=true;unreadCount=Math.max(0,unreadCount-1);updateNotifBadges();}
    renderNotifPanel();
  }catch(e){}
}
async function markAllRead(){
  try{
    await apiFetch('/api/notifications/mark-all-read','POST');
    notificationsData.forEach(function(n){n.read=true;});
    unreadCount=0;updateNotifBadges();renderNotifPanel();
    showToast('All notifications marked as read','success');
  }catch(e){}
}

// ===================== SAVE PROFILE =====================
async function saveProfile(){
  var name=document.getElementById('profileName').value.trim();
  var email=document.getElementById('profileEmail').value.trim();
  if(!name){showToast('Name is required','error');return;}
  if(!email){showToast('Email is required','error');return;}
  if(!authToken){showToast('Login to save profile','error');return;}
  try{
    var r=await apiFetch('/api/auth/profile','PUT',{name:name,email:email});
    if(r.success){
      currentUser=r.user;
      updateUserUI();
      renderProfilePage();
      showToast('Profile updated!','success');
    }else{
      showToast(r.error||'Failed to update','error');
    }
  }catch(e){showToast('Connection error','error');}
}
