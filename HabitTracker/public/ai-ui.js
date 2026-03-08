/* HabitFlow AI UI — Smart Suggestions & Auto-Categorization Frontend */

let aiDebounceTimer = null;
let aiSuggestionsVisible = false;
let lastAiQuery = '';
let aiCategoryAutoSet = false;

function initAI() {
  var nameInput = document.getElementById('formName');
  var aiBtn = document.getElementById('aiSuggestBtn');
  var dropdown = document.getElementById('aiSuggestionsDropdown');

  // Real-time suggestions as user types
  nameInput.addEventListener('input', function() {
    var q = this.value.trim();
    if (aiDebounceTimer) clearTimeout(aiDebounceTimer);
    if (q.length < 2) {
      hideAiSuggestions();
      hideAiCategoryHint();
      return;
    }
    aiDebounceTimer = setTimeout(function() {
      fetchAiSuggestions(q);
      fetchAiCategoryDetection(q);
    }, 250);
  });

  // Focus on name input — show recommendations if empty
  nameInput.addEventListener('focus', function() {
    if (this.value.trim().length < 2 && !document.getElementById('formHabitId').value) {
      showAiRecommendations();
    }
  });

  // AI button click — force show suggestions or trending
  aiBtn.addEventListener('click', function(e) {
    e.preventDefault();
    e.stopPropagation();
    var q = nameInput.value.trim();
    if (q.length >= 2) {
      fetchAiSuggestions(q);
      fetchAiCategoryDetection(q);
    } else {
      fetchAiTrending();
    }
  });

  // Close dropdown when clicking outside
  document.addEventListener('click', function(e) {
    if (!e.target.closest('#aiSuggestionsDropdown') &&
        !e.target.closest('#formName') &&
        !e.target.closest('#aiSuggestBtn')) {
      hideAiSuggestions();
    }
  });

  // Keyboard navigation in suggestions
  nameInput.addEventListener('keydown', function(e) {
    if (!aiSuggestionsVisible) return;
    var items = dropdown.querySelectorAll('.ai-suggestion-item');
    if (items.length === 0) return;
    var active = dropdown.querySelector('.ai-suggestion-item.kb-active');
    var idx = active ? Array.from(items).indexOf(active) : -1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (active) active.classList.remove('kb-active');
      idx = (idx + 1) % items.length;
      items[idx].classList.add('kb-active');
      items[idx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (active) active.classList.remove('kb-active');
      idx = idx <= 0 ? items.length - 1 : idx - 1;
      items[idx].classList.add('kb-active');
      items[idx].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && active) {
      e.preventDefault();
      active.click();
    } else if (e.key === 'Escape') {
      hideAiSuggestions();
    }
  });
}

async function fetchAiSuggestions(query) {
  if (query === lastAiQuery && aiSuggestionsVisible) return;
  lastAiQuery = query;
  var dropdown = document.getElementById('aiSuggestionsDropdown');
  dropdown.innerHTML = '<div class="ai-loading-dots"><span></span><span></span><span></span></div>';
  dropdown.classList.add('active');
  aiSuggestionsVisible = true;

  try {
    var r = await apiFetch('/api/ai/suggestions?q=' + encodeURIComponent(query) + '&limit=6');
    if (r.success && r.data.length > 0) {
      renderAiSuggestions(r.data, '\u2728 Suggestions');
    } else {
      dropdown.innerHTML = '<div style="padding:12px;text-align:center;font-size:.8rem;color:var(--text-muted)">No suggestions found \u2014 try different keywords</div>';
    }
  } catch(e) {
    hideAiSuggestions();
  }
}

async function fetchAiTrending() {
  var dropdown = document.getElementById('aiSuggestionsDropdown');
  dropdown.innerHTML = '<div class="ai-loading-dots"><span></span><span></span><span></span></div>';
  dropdown.classList.add('active');
  aiSuggestionsVisible = true;

  try {
    var r = await apiFetch('/api/ai/trending');
    if (r.success && r.data.length > 0) {
      renderAiSuggestions(r.data, '\uD83D\uDD25 Trending Right Now');
    }
  } catch(e) {
    hideAiSuggestions();
  }
}

async function showAiRecommendations() {
  var panel = document.getElementById('aiRecsPanel');
  try {
    var r = await apiFetch('/api/ai/recommendations');
    if (r.success && r.data.length > 0) {
      var h = '<div class="ai-recs-header"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> AI Recommends for You</div>';
      h += '<div class="ai-recs-chips">';
      r.data.slice(0, 6).forEach(function(rec) {
        var safeDesc = esc(rec.description || '').replace(/'/g, '&#39;');
        var safeReason = esc(rec.reason || '');
        h += '<div class="ai-rec-chip" onclick="applyAiSuggestion(this)" data-name="' + esc(rec.name) + '" data-freq="' + esc(rec.frequency || 'daily') + '" data-cat="' + esc(rec.category || 'other') + '" data-desc="' + safeDesc + '" title="' + safeReason + '">';
        h += '<span class="rec-emoji">' + (rec.icon || '\uD83D\uDCCC') + '</span>';
        h += '<span class="rec-name">' + esc(rec.name) + '</span>';
        h += '</div>';
      });
      h += '</div>';
      panel.innerHTML = h;
      panel.classList.add('active');
    }
  } catch(e) {}
}

function renderAiSuggestions(items, sectionTitle) {
  var dropdown = document.getElementById('aiSuggestionsDropdown');
  var catEmojis = {health:'\uD83C\uDFC3',learning:'\uD83D\uDCDA',productivity:'\uD83D\uDCBC',mindfulness:'\uD83E\uDDD8',social:'\uD83D\uDC65',other:'\uD83D\uDCCC'};
  var h = '<div class="ai-section-label"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#764ba2" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5z"/><path d="M2 17l10 5 10-5"/><path d="M2 12l10 5 10-5"/></svg> ' + sectionTitle + '</div>';
  items.forEach(function(s) {
    var catEmoji = catEmojis[s.category] || '\uD83D\uDCCC';
    var safeDesc = esc(s.description || '').replace(/'/g, '&#39;');
    h += '<div class="ai-suggestion-item" onclick="applyAiSuggestion(this)" data-name="' + esc(s.name) + '" data-freq="' + esc(s.frequency || 'daily') + '" data-cat="' + esc(s.category || 'other') + '" data-desc="' + safeDesc + '">';
    h += '<span class="ai-suggestion-icon">' + (s.icon || catEmoji) + '</span>';
    h += '<div class="ai-suggestion-info"><div class="ai-suggestion-name">' + esc(s.name) + '</div>';
    h += '<div class="ai-suggestion-meta">' + catEmoji + ' ' + cap(s.category || 'other') + ' \u00B7 ' + cap(s.frequency || 'daily');
    if (s.difficulty) h += ' \u00B7 ' + (s.difficulty === 'easy' ? '\uD83D\uDFE2' : s.difficulty === 'medium' ? '\uD83D\uDFE1' : '\uD83D\uDD34') + ' ' + cap(s.difficulty);
    h += '</div></div>';
    if (s.reason) {
      h += '<span class="ai-suggestion-reason">\uD83D\uDCA1 ' + esc(s.reason) + '</span>';
    } else {
      h += '<span class="ai-suggestion-tag">\u2728 AI</span>';
    }
    h += '</div>';
  });
  dropdown.innerHTML = h;
  dropdown.classList.add('active');
  aiSuggestionsVisible = true;
}

function applyAiSuggestion(el) {
  var name, freq, cat, desc;
  if (typeof el === 'object' && el.dataset) {
    name = el.dataset.name;
    freq = el.dataset.freq;
    cat = el.dataset.cat;
    desc = el.dataset.desc || '';
  } else {
    return;
  }
  document.getElementById('formName').value = name;
  document.getElementById('formFrequency').value = freq;
  document.getElementById('formCategory').value = cat;
  if (desc) document.getElementById('formDescription').value = desc;

  aiCategoryAutoSet = true;
  var badge = document.getElementById('aiAutoBadge');
  badge.style.display = 'inline-flex';

  hideAiSuggestions();
  hideAiCategoryHint();
  document.getElementById('aiRecsPanel').classList.remove('active');

  document.getElementById('formDescription').focus();
  showToast('\u2728 AI filled \u201C' + name + '\u201D!', 'success');
}

async function fetchAiCategoryDetection(query) {
  if (!query || query.length < 3) return;
  try {
    var r = await apiFetch('/api/ai/detect-category?name=' + encodeURIComponent(query));
    if (r.success && r.data.category !== 'other' && r.data.confidence > 0.3) {
      showAiCategoryHint(r.data);
    } else {
      hideAiCategoryHint();
    }
  } catch(e) {}
}

function showAiCategoryHint(data) {
  var hint = document.getElementById('aiCategoryHint');
  var catEmojis = {health:'\uD83C\uDFC3',learning:'\uD83D\uDCDA',productivity:'\uD83D\uDCBC',mindfulness:'\uD83E\uDDD8',social:'\uD83D\uDC65',other:'\uD83D\uDCCC'};
  var catLabels = {health:'Health',learning:'Learning',productivity:'Productivity',mindfulness:'Mindfulness',social:'Social',other:'Other'};
  var emoji = catEmojis[data.category] || '\uD83D\uDCCC';
  var label = catLabels[data.category] || 'Other';
  var conf = Math.round(data.confidence * 100);
  var isHigh = data.confidence >= 0.6;

  var currentCat = document.getElementById('formCategory').value;
  if (currentCat === data.category && aiCategoryAutoSet) {
    hideAiCategoryHint();
    return;
  }

  hint.className = 'ai-category-hint active ' + (isHigh ? 'high-conf' : 'low-conf');
  hint.innerHTML = '<span class="hint-icon">' + emoji + '</span>' +
    '<span class="hint-text">AI suggests <strong>' + label + '</strong>' +
    (isHigh ? ' (' + conf + '% confident)' : '') + '</span>' +
    '<button type="button" class="hint-apply" onclick="applyAiCategory(\'' + data.category + '\')">Apply</button>';
}

function applyAiCategory(cat) {
  document.getElementById('formCategory').value = cat;
  aiCategoryAutoSet = true;
  var badge = document.getElementById('aiAutoBadge');
  badge.style.display = 'inline-flex';
  hideAiCategoryHint();
  showToast('\u2728 Category set by AI', 'success');
}

function hideAiSuggestions() {
  var dropdown = document.getElementById('aiSuggestionsDropdown');
  dropdown.classList.remove('active');
  aiSuggestionsVisible = false;
  lastAiQuery = '';
}

function hideAiCategoryHint() {
  var el = document.getElementById('aiCategoryHint');
  el.classList.remove('active');
  el.className = 'ai-category-hint';
}

function resetAiState() {
  hideAiSuggestions();
  hideAiCategoryHint();
  aiCategoryAutoSet = false;
  document.getElementById('aiAutoBadge').style.display = 'none';
  document.getElementById('aiRecsPanel').classList.remove('active');
  document.getElementById('aiRecsPanel').innerHTML = '';
}
