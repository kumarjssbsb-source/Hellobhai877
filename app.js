'use strict';

const STORAGE_KEY = 'mission2027_blueprint_v1';
const subjects = window.MISSION_SUBJECTS || [];
let state = {
  chapterId: subjects[0] ? subjects[0].id : '',
  filter: 'all',
  tab: 'notes',
  qIdx: 0,
  voiceOn: true,
  mastered: [],
  bookmarks: []
};

let speechToken = 0;
let lineTimer = null;
let proofChosen = [];
let proofShuffled = [];

const el = (id) => document.getElementById(id);

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && typeof p === 'object') {
        state.mastered = Array.isArray(p.mastered) ? p.mastered : [];
        state.bookmarks = Array.isArray(p.bookmarks) ? p.bookmarks : [];
        if (typeof p.voiceOn === 'boolean') state.voiceOn = p.voiceOn;
      }
    }
  } catch (_e) {}
}
function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ mastered: state.mastered, bookmarks: state.bookmarks, voiceOn: state.voiceOn })); } catch (_e) {}
}

function showToast(msg) {
  const t = el('toast');
  t.textContent = msg; t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2000);
}

function getChapter() {
  return subjects.find((s) => s.id === state.chapterId) || subjects[0];
}

function getFilteredQuestions() {
  const ch = getChapter();
  if (!ch) return [];
  const qStr = (el('searchInput').value || '').trim().toLowerCase();
  return ch.questions.filter((item) => {
    if (state.filter === '2' && item.marks !== 2) return false;
    if (state.filter === '5' && item.marks !== 5) return false;
    if (state.filter === 'saved' && !state.bookmarks.includes(item.id)) return false;
    if (!qStr) return true;
    return `${item.q} ${item.tag} ${item.formula || ''}`.toLowerCase().includes(qStr);
  });
}

function stopVoice() {
  speechToken++;
  if (lineTimer) { clearTimeout(lineTimer); lineTimer = null; }
  if ('speechSynthesis' in window) { try { speechSynthesis.cancel(); } catch (_e) {} }
}

function speakLines(lines, containerEl) {
  stopVoice();
  const myToken = speechToken;
  const spans = [...containerEl.querySelectorAll('.drama-line')];
  if (!spans.length) return;

  function playIdx(i) {
    if (myToken !== speechToken) return;
    spans.forEach((sp, idx) => {
      sp.classList.toggle('active', idx === i);
      sp.classList.toggle('spoken', idx < i);
    });
    if (i >= spans.length) return;

    if (!state.voiceOn || !('speechSynthesis' in window)) {
      lineTimer = setTimeout(() => playIdx(i + 1), 2200);
      return;
    }
    try {
      const u = new SpeechSynthesisUtterance(lines[i]);
      u.lang = 'hi-IN';
      u.rate = 0.96;
      u.onend = () => { if (myToken === speechToken) lineTimer = setTimeout(() => playIdx(i + 1), 200); };
      u.onerror = () => { if (myToken === speechToken) lineTimer = setTimeout(() => playIdx(i + 1), 1800); };
      speechSynthesis.speak(u);
    } catch (_e) {
      lineTimer = setTimeout(() => playIdx(i + 1), 1800);
    }
  }
  playIdx(0);
}

function renderChapterDropdown() {
  const sel = el('chapterSelect');
  sel.replaceChildren();
  subjects.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = `${s.subject} — ${s.title}`;
    sel.appendChild(opt);
  });
  sel.value = state.chapterId;
}

function renderListAndStage() {
  const ch = getChapter();
  if (!ch) return;
  const list = getFilteredQuestions();
  if (state.qIdx >= list.length) state.qIdx = 0;

  const totalM = ch.questions.filter((q) => state.mastered.includes(q.id)).length;
  el('masteryPill').textContent = `${totalM} / ${ch.questions.length}`;
  el('voiceToggleBtn').classList.toggle('active', state.voiceOn);
  el('voiceToggleBtn').textContent = state.voiceOn ? '🔊' : '🔇';

  const qListEl = el('qList');
  qListEl.replaceChildren();
  list.forEach((item, idx) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `q-item${idx === state.qIdx ? ' active' : ''}`;
    btn.dataset.action = 'pick-q';
    btn.dataset.idx = String(idx);
    const doneMark = state.mastered.includes(item.id) ? '✔ ' : '';
    const saveMark = state.bookmarks.includes(item.id) ? '★' : '';
    btn.innerHTML = `<div class="q-item-top"><span>${item.marks}-Mark • ${item.tag}</span><span>${doneMark}${saveMark}</span></div><div class="q-item-title">${item.q}</div>`;
    qListEl.appendChild(btn);
  });

  const cur = list[state.qIdx];
  if (!cur) {
    el('qHeading').textContent = 'Koi sawal nahi mila.';
    el('notesBox').textContent = '';
    el('boardSheet').textContent = '';
    el('qCounter').textContent = '0 / 0';
    return;
  }

  el('qMarksBadge').textContent = `${cur.marks}-Mark`;
  el('qTag').textContent = cur.tag;
  el('qHeading').textContent = cur.q;
  el('qCounter').textContent = `${state.qIdx + 1} / ${list.length}`;
  el('bookmarkBtn').textContent = state.bookmarks.includes(cur.id) ? '★ Saved' : '☆ Save';
  el('masterBtn').textContent = state.mastered.includes(cur.id) ? '✔ Mastered' : '✔ Master';

  // Diagram
  const diag = el('diagramBox');
  if (cur.svg) {
    diag.innerHTML = cur.svg;
    diag.classList.remove('hidden');
  } else {
    diag.innerHTML = '';
    diag.classList.add('hidden');
  }

  // Smooth Notes
  const nBox = el('notesBox');
  nBox.replaceChildren();
  (cur.notes || []).forEach((line) => {
    const d = document.createElement('div');
    d.className = 'drama-line';
    d.textContent = line;
    nBox.appendChild(d);
  });

  // Board Copy View
  el('boardSheet').innerHTML = `<h4>उत्तर (Board Copy Presentation — ${cur.marks} Marks)</h4><div>${cur.copy || ''}</div>`;

  // Setup Proof Sequencer
  resetProofForQuestion(cur);

  // Switch tab visibility
  document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b.dataset.tab === state.tab));
  el('tabNotes').classList.toggle('hidden', state.tab !== 'notes');
  el('tabCopy').classList.toggle('hidden', state.tab !== 'copy');
  el('tabProof').classList.toggle('hidden', state.tab !== 'proof');
}

function resetProofForQuestion(cur) {
  proofChosen = [];
  const raw = (cur && cur.steps) ? [...cur.steps] : [];
  proofShuffled = raw.map((text, idx) => ({ text, idx })).sort(() => Math.random() - 0.5);
  el('proofStamp').classList.add('hidden');
  renderProofUI(cur);
}

function renderProofUI(cur) {
  const slots = el('proofSlots');
  const pool = el('proofPool');
  slots.replaceChildren();
  pool.replaceChildren();

  proofChosen.forEach((step, pos) => {
    const b = document.createElement('div');
    b.className = 'proof-card slot';
    b.textContent = `${pos + 1}. ${step.text}`;
    slots.appendChild(b);
  });

  proofShuffled.forEach((step) => {
    if (proofChosen.some((c) => c.idx === step.idx)) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'proof-card';
    b.dataset.action = 'pick-step';
    b.dataset.idx = String(step.idx);
    b.textContent = step.text;
    pool.appendChild(b);
  });
}

function checkProofOrder() {
  const cur = getFilteredQuestions()[state.qIdx];
  if (!cur || !cur.steps) return;
  if (proofChosen.length !== cur.steps.length) {
    showToast('Pehle saare steps select karein!');
    return;
  }
  const ok = proofChosen.every((c, i) => c.idx === i);
  const slotCards = [...el('proofSlots').children];
  slotCards.forEach((card, i) => {
    card.classList.remove('ok', 'bad');
    card.classList.add(proofChosen[i].idx === i ? 'ok' : 'bad');
  });
  if (ok) {
    el('proofStamp').classList.remove('hidden');
    if (!state.mastered.includes(cur.id)) {
      state.mastered.push(cur.id);
      saveState();
      el('masteryPill').textContent = `${getChapter().questions.filter((q) => state.mastered.includes(q.id)).length} / ${getChapter().questions.length}`;
    }
    showToast('EXCELLENT! 5/5 Order Mastered!');
  } else {
    showToast('Order galat hai — Reset karke dubara try karein!');
  }
}

function openFormulas() {
  const ch = getChapter();
  el('formulaModalTitle').textContent = `${ch.title} — Formulas`;
  const box = el('formulaList');
  box.replaceChildren();
  (ch.formulas || []).forEach((f) => {
    const c = document.createElement('div');
    c.className = 'formula-card';
    c.innerHTML = `<div class="f-name">${f.name}</div><div class="f-eq">${f.eq}</div><div class="f-meta">${f.meta}</div>`;
    box.appendChild(c);
  });
  el('formulaOverlay').classList.remove('hidden');
}

function toggleFullscreen() {
  try {
    const elem = el('appShell');
    if (!document.fullscreenElement && !document.webkitFullscreenElement) {
      const req = elem.requestFullscreen || elem.webkitRequestFullscreen;
      if (req) Promise.resolve(req.call(elem)).then(() => {
        if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {});
      }).catch(() => {});
    } else {
      const ex = document.exitFullscreen || document.webkitExitFullscreen;
      if (ex) Promise.resolve(ex.call(document)).catch(() => {});
    }
  } catch (_e) {}
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const a = btn.dataset.action;

  if (a === 'fullscreen') toggleFullscreen();
  else if (a === 'toggle-voice') { state.voiceOn = !state.voiceOn; if (!state.voiceOn) stopVoice(); saveState(); renderListAndStage(); }
  else if (a === 'stop-voice') stopVoice();
  else if (a === 'set-filter') {
    stopVoice(); state.filter = btn.dataset.filter; state.qIdx = 0;
    document.querySelectorAll('.filter-row .chip').forEach((c) => c.classList.toggle('selected', c.dataset.filter === state.filter));
    renderListAndStage();
  }
  else if (a === 'pick-q') { stopVoice(); state.qIdx = Number(btn.dataset.idx); renderListAndStage(); }
  else if (a === 'prev-q') { stopVoice(); const l = getFilteredQuestions(); if (l.length) { state.qIdx = (state.qIdx - 1 + l.length) % l.length; renderListAndStage(); } }
  else if (a === 'next-q') { stopVoice(); const l = getFilteredQuestions(); if (l.length) { state.qIdx = (state.qIdx + 1) % l.length; renderListAndStage(); } }
  else if (a === 'set-tab') { stopVoice(); state.tab = btn.dataset.tab; renderListAndStage(); }
  else if (a === 'speak-current') {
    const cur = getFilteredQuestions()[state.qIdx];
    if (cur && cur.notes) speakLines(cur.notes, el('notesBox'));
  }
  else if (a === 'toggle-bookmark') {
    const cur = getFilteredQuestions()[state.qIdx]; if (!cur) return;
    state.bookmarks = state.bookmarks.includes(cur.id) ? state.bookmarks.filter((x) => x !== cur.id) : [...state.bookmarks, cur.id];
    saveState(); renderListAndStage();
  }
  else if (a === 'toggle-master') {
    const cur = getFilteredQuestions()[state.qIdx]; if (!cur) return;
    state.mastered = state.mastered.includes(cur.id) ? state.mastered.filter((x) => x !== cur.id) : [...state.mastered, cur.id];
    saveState(); renderListAndStage();
  }
  else if (a === 'pick-step') {
    const idx = Number(btn.dataset.idx);
    const step = proofShuffled.find((s) => s.idx === idx);
    if (step) { proofChosen.push(step); renderProofUI(getFilteredQuestions()[state.qIdx]); }
  }
  else if (a === 'reset-proof') resetProofForQuestion(getFilteredQuestions()[state.qIdx]);
  else if (a === 'check-proof') checkProofOrder();
  else if (a === 'open-formulas') openFormulas();
  else if (a === 'close-formulas') el('formulaOverlay').classList.add('hidden');
});

el('chapterSelect').addEventListener('change', (e) => { stopVoice(); state.chapterId = e.target.value; state.qIdx = 0; renderListAndStage(); });
el('searchInput').addEventListener('input', () => { state.qIdx = 0; renderListAndStage(); });

loadState();
renderChapterDropdown();
renderListAndStage();
