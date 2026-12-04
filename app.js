'use strict';

/* =========================================================
   SSHR Lunch — app logic (vanilla JS, no build step)
   ========================================================= */

const STORE_KEY = 'sshrlunch.v1';
const APP_VERSION = 'v1.0.0';
const SB_ROOMS = 'lunch_rooms';
const SB_RSVPS = 'lunch_rsvps';
const STATUSES = ['참석', '불참', '미응답'];

/* ---------- small helpers ---------- */
const $ = (id) => document.getElementById(id);
const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

function h(tag, attrs, ...kids) {
  const node = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'value') node.value = v;
      else if (k === 'checked') node.checked = !!v;
      else if (k === 'selected') node.selected = !!v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else if (v === true) node.setAttribute(k, '');
      else node.setAttribute(k, v);
    }
  }
  for (const kid of kids.flat(3)) {
    if (kid === undefined || kid === null || kid === false) continue;
    node.appendChild(typeof kid === 'string' || typeof kid === 'number' ? document.createTextNode(String(kid)) : kid);
  }
  return node;
}

function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

function uid(prefix) {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

function nowISO() { return new Date().toISOString(); }

function isoDate(d = new Date()) {
  const t = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
  return t.toISOString().slice(0, 10);
}

function fmtDate(iso) {
  if (!iso) return '날짜 미정';
  const parts = String(iso).split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) return iso;
  const dt = new Date(parts[0], parts[1] - 1, parts[2]);
  const wd = '일월화수목금토'[dt.getDay()];
  return `${parts[1]}월 ${parts[2]}일 (${wd})`;
}

function fmtShortDate(iso) {
  if (!iso) return '';
  const parts = String(iso).split('-').map(Number);
  if (parts.length !== 3) return iso;
  const today = isoDate();
  const yest = isoDate(new Date(Date.now() - 86400000));
  if (iso === today) return '오늘';
  if (iso === yest) return '어제';
  return `${parts[1]}.${parts[2]}`;
}

function mask(secret, keep = 4) {
  const s = String(secret || '');
  if (!s) return '';
  if (s.length <= keep) return '•'.repeat(s.length);
  return '•'.repeat(Math.min(14, Math.max(4, s.length - keep))) + s.slice(-keep);
}

function hostOf(url) {
  try { return new URL(url.includes('://') ? url : `https://${url}`).host; }
  catch { return url; }
}

const WEEKDAYS = ['일요일', '월요일', '화요일', '수요일', '목요일', '금요일', '토요일'];

function todayLineText() {
  const d = new Date();
  return `${d.getMonth() + 1}월 ${d.getDate()}일 ${WEEKDAYS[d.getDay()]} · 오늘 점심, 같이 정해요`;
}

function vibrate(ms) {
  if (navigator.vibrate) { try { navigator.vibrate(ms); } catch { /* noop */ } }
}

/* =========================================================
   Menu data
   ========================================================= */
const TAGS = ['든든한', '가볍게', '매콤한', '얼큰한', '담백한', '국물', '면', '밥', '빠른', '같이', '혼자', '건강', '해장'];
const CATEGORIES = ['한식', '중식', '일식', '양식', '분식', '가벼운 식사'];

const BASE_MENUS = [
  { n: '김치찌개', c: '한식', e: '🍲', t: ['든든한', '얼큰한', '국물', '밥'] },
  { n: '된장찌개', c: '한식', e: '🍲', t: ['담백한', '국물', '밥'] },
  { n: '순두부찌개', c: '한식', e: '🥘', t: ['얼큰한', '국물', '밥'] },
  { n: '부대찌개', c: '한식', e: '🍲', t: ['든든한', '얼큰한', '국물', '같이'] },
  { n: '청국장', c: '한식', e: '🍲', t: ['담백한', '국물', '건강'] },
  { n: '제육볶음', c: '한식', e: '🥩', t: ['매콤한', '밥', '든든한'] },
  { n: '불고기', c: '한식', e: '🥩', t: ['담백한', '밥', '같이'] },
  { n: '비빔밥', c: '한식', e: '🥗', t: ['건강', '밥', '빠른'] },
  { n: '돌솥비빔밥', c: '한식', e: '🍚', t: ['든든한', '밥'] },
  { n: '갈비탕', c: '한식', e: '🍲', t: ['든든한', '국물'] },
  { n: '설렁탕', c: '한식', e: '🍜', t: ['담백한', '국물', '해장'] },
  { n: '삼계탕', c: '한식', e: '🍗', t: ['든든한', '건강'] },
  { n: '냉면', c: '한식', e: '🍜', t: ['면', '가볍게'] },
  { n: '잔치국수', c: '한식', e: '🍜', t: ['면', '가볍게', '빠른'] },
  { n: '칼국수', c: '한식', e: '🍜', t: ['면', '국물', '든든한'] },
  { n: '수제비', c: '한식', e: '🥣', t: ['면', '국물', '담백한'] },
  { n: '한정식', c: '한식', e: '🍱', t: ['담백한', '같이', '든든한'] },
  { n: '보쌈', c: '한식', e: '🥬', t: ['든든한', '같이'] },
  { n: '족발', c: '한식', e: '🍖', t: ['든든한', '같이'] },
  { n: '감자탕', c: '한식', e: '🍲', t: ['든든한', '국물', '해장'] },
  { n: '콩나물국밥', c: '한식', e: '🍚', t: ['해장', '국물', '밥'] },
  { n: '닭볶음탕', c: '한식', e: '🍗', t: ['매콤한', '든든한', '같이'] },

  { n: '짜장면', c: '중식', e: '🍜', t: ['면', '빠른', '든든한'] },
  { n: '짬뽕', c: '중식', e: '🍜', t: ['면', '얼큰한', '국물'] },
  { n: '볶음밥', c: '중식', e: '🍚', t: ['밥', '빠른'] },
  { n: '탕수육', c: '중식', e: '🍖', t: ['같이', '든든한'] },
  { n: '마라탕', c: '중식', e: '🌶️', t: ['매콤한', '국물', '같이'] },
  { n: '마라샹궈', c: '중식', e: '🌶️', t: ['매콤한', '같이', '든든한'] },
  { n: '양꼬치', c: '중식', e: '🍢', t: ['같이', '든든한'] },
  { n: '딤섬', c: '중식', e: '🥟', t: ['가볍게', '같이'] },
  { n: '우육면', c: '중식', e: '🍜', t: ['면', '국물', '든든한'] },
  { n: '깐풍기', c: '중식', e: '🍗', t: ['매콤한', '같이'] },
  { n: '고추잡채', c: '중식', e: '🌶️', t: ['매콤한', '밥'] },
  { n: '중식 코스', c: '중식', e: '🥢', t: ['같이', '든든한'] },

  { n: '초밥', c: '일식', e: '🍣', t: ['가볍게', '같이'] },
  { n: '회전초밥', c: '일식', e: '🍣', t: ['같이', '가볍게'] },
  { n: '라멘', c: '일식', e: '🍜', t: ['면', '국물', '든든한'] },
  { n: '우동', c: '일식', e: '🍜', t: ['면', '국물', '담백한'] },
  { n: '소바', c: '일식', e: '🍜', t: ['면', '가볍게', '담백한'] },
  { n: '돈카츠', c: '일식', e: '🍱', t: ['든든한', '밥'] },
  { n: '규동', c: '일식', e: '🍚', t: ['밥', '빠른'] },
  { n: '가츠동', c: '일식', e: '🍚', t: ['밥', '든든한'] },
  { n: '텐동', c: '일식', e: '🍤', t: ['밥', '든든한'] },
  { n: '사케동', c: '일식', e: '🍣', t: ['밥', '가볍게'] },
  { n: '회', c: '일식', e: '🐟', t: ['가볍게', '같이', '건강'] },
  { n: '일본 가정식', c: '일식', e: '🍱', t: ['담백한', '같이'] },
  { n: '카레라이스', c: '일식', e: '🍛', t: ['밥', '빠른'] },

  { n: '파스타', c: '양식', e: '🍝', t: ['면', '가볍게', '같이'] },
  { n: '리조또', c: '양식', e: '🍚', t: ['담백한', '가볍게'] },
  { n: '스테이크', c: '양식', e: '🥩', t: ['든든한', '같이'] },
  { n: '함박스테이크', c: '양식', e: '🍖', t: ['든든한', '밥'] },
  { n: '피자', c: '양식', e: '🍕', t: ['같이', '든든한'] },
  { n: '버거', c: '양식', e: '🍔', t: ['빠른', '든든한'] },
  { n: '샌드위치', c: '양식', e: '🥪', t: ['빠른', '가볍게', '혼자'] },
  { n: '브런치', c: '양식', e: '🥞', t: ['가볍게', '같이'] },
  { n: '오므라이스', c: '양식', e: '🍳', t: ['밥', '가볍게'] },
  { n: '수프·샐러드', c: '양식', e: '🥗', t: ['가볍게', '건강'] },
  { n: '그라탕', c: '양식', e: '🧀', t: ['든든한', '담백한'] },

  { n: '김밥', c: '분식', e: '🍙', t: ['빠른', '가볍게', '혼자'] },
  { n: '라면', c: '분식', e: '🍜', t: ['면', '빠른', '얼큰한'] },
  { n: '떡볶이', c: '분식', e: '🌶️', t: ['매콤한', '빠른', '같이'] },
  { n: '순대', c: '분식', e: '🍢', t: ['빠른', '든든한'] },
  { n: '튀김', c: '분식', e: '🍤', t: ['빠른', '같이'] },
  { n: '라볶이', c: '분식', e: '🌶️', t: ['매콤한', '면'] },
  { n: '쫄면', c: '분식', e: '🍜', t: ['면', '매콤한', '가볍게'] },
  { n: '비빔국수', c: '분식', e: '🍜', t: ['면', '매콤한', '가볍게'] },
  { n: '분식 돈까스', c: '분식', e: '🍱', t: ['든든한', '빠른'] },

  { n: '샐러드', c: '가벼운 식사', e: '🥗', t: ['가볍게', '건강', '혼자'] },
  { n: '포케', c: '가벼운 식사', e: '🥗', t: ['가볍게', '건강', '빠른'] },
  { n: '토스트', c: '가벼운 식사', e: '🍞', t: ['빠른', '가볍게', '혼자'] },
  { n: '죽', c: '가벼운 식사', e: '🥣', t: ['담백한', '건강', '해장'] },
  { n: '쌀국수', c: '가벼운 식사', e: '🍜', t: ['면', '담백한', '가볍게'] },
  { n: '월남쌈', c: '가벼운 식사', e: '🥬', t: ['가볍게', '건강', '같이'] },
  { n: '주먹밥', c: '가벼운 식사', e: '🍙', t: ['빠른', '가볍게', '혼자'] },
  { n: '요거트볼', c: '가벼운 식사', e: '🍨', t: ['가볍게', '건강'] },
  { n: '도시락', c: '가벼운 식사', e: '🍱', t: ['빠른', '혼자', '밥'] },
];

const QUICK_MENUS = ['김치찌개', '짜장면', '초밥', '파스타', '김밥', '샐러드', '쌀국수', '돈카츠'];

/* =========================================================
   State & storage
   ========================================================= */
function blankState() {
  return {
    version: 1,
    settings: { dataKey: '', sbUrl: '', sbKey: '', theme: 'auto' },
    customMenus: [],
    hiddenMenus: [],
    history: [],
    buddies: [],
    groups: [],
    rooms: {},
    activeRoomId: '',
    food: { sido: '', gugun: '', query: '' },
    customRestaurants: [],
  };
}

let state = blankState();
const ui = {
  tab: 'pick',
  cat: '전체',
  moods: [],
  picked: null,
  excluded: [],
  picking: false,
  mateSub: 'buddies',
  selfStatus: '참석',
  foodResults: [],
  foodSearched: false,
  sbStatus: '',
  sbOk: false,
  syncTimer: null,
};

function loadState() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const base = blankState();
    state = {
      ...base,
      ...parsed,
      settings: { ...base.settings, ...(parsed.settings || {}) },
      food: { ...base.food, ...(parsed.food || {}) },
      rooms: parsed.rooms || {},
      buddies: Array.isArray(parsed.buddies) ? parsed.buddies : [],
      groups: Array.isArray(parsed.groups) ? parsed.groups : [],
      customMenus: Array.isArray(parsed.customMenus) ? parsed.customMenus : [],
      hiddenMenus: Array.isArray(parsed.hiddenMenus) ? parsed.hiddenMenus : [],
      history: Array.isArray(parsed.history) ? parsed.history : [],
      customRestaurants: Array.isArray(parsed.customRestaurants) ? parsed.customRestaurants : [],
    };
  } catch {
    state = blankState();
  }
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    showToast('저장 공간이 부족해 저장하지 못했어요.');
  }
}

function allMenus() {
  const base = BASE_MENUS.filter((m) => !state.hiddenMenus.includes(m.n));
  return base.concat(state.customMenus.map((m) => ({ ...m, custom: true })));
}

function roomParticipants(room) {
  const map = new Map();
  (room.members || []).forEach((m) => {
    map.set(m.id, { id: m.id, name: m.name, team: m.team || '', status: '미응답', menu: '' });
  });
  Object.entries(room.rsvps || {}).forEach(([id, r]) => {
    if (!r) return;
    const cur = map.get(id) || { id, name: r.name || '이름 없음', team: '' };
    map.set(id, {
      ...cur,
      name: cur.name || r.name || '이름 없음',
      status: STATUSES.includes(r.status) ? r.status : '미응답',
      menu: r.menu || '',
    });
  });
  return Array.from(map.values());
}

function roomCounts(room) {
  const people = roomParticipants(room);
  return {
    total: people.length,
    go: people.filter((p) => p.status === '참석').length,
    no: people.filter((p) => p.status === '불참').length,
    none: people.filter((p) => p.status === '미응답').length,
  };
}

function currentRoom() {
  if (state.activeRoomId && state.rooms[state.activeRoomId]) return state.rooms[state.activeRoomId];
  const todays = Object.values(state.rooms).filter((r) => r.date === isoDate());
  todays.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return todays[0] || null;
}

/* =========================================================
   Toast & sheet
   ========================================================= */
let toastTimer = null;
function showToast(message) {
  const el = $('toast');
  el.textContent = message;
  el.hidden = false;
  requestAnimationFrame(() => el.classList.add('show'));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    el.classList.remove('show');
    setTimeout(() => { el.hidden = true; }, 220);
  }, 2600);
}

let sheetOnClose = null;

function openSheet(title, build) {
  $('sheetTitle').textContent = title;
  const body = $('sheetBody');
  clear(body);
  build(body);
  const wrap = $('sheet');
  wrap.hidden = false;
  requestAnimationFrame(() => wrap.classList.add('open'));
  document.body.style.overflow = 'hidden';
}

function closeSheet() {
  const wrap = $('sheet');
  if (wrap.hidden) return;
  wrap.classList.remove('open');
  document.body.style.overflow = '';
  const cb = sheetOnClose;
  sheetOnClose = null;
  setTimeout(() => {
    wrap.hidden = true;
    clear($('sheetBody'));
    if (cb) cb();
  }, 220);
}

function confirmSheet({ title, message, confirmText = '확인', danger = false }) {
  return new Promise((resolve) => {
    let answer = false;
    sheetOnClose = () => resolve(answer);
    openSheet(title, (body) => {
      body.appendChild(h('p', { class: 'sheet-note', text: message }));
      const actions = h('div', { class: 'sheet-actions' });
      actions.appendChild(h('button', {
        class: 'btn', type: 'button', text: '취소',
        onclick: () => closeSheet(),
      }));
      actions.appendChild(h('button', {
        class: `btn ${danger ? 'danger' : 'primary'}`, type: 'button', text: confirmText,
        onclick: () => { answer = true; closeSheet(); },
      }));
      body.appendChild(actions);
    });
  });
}

function fieldWrap(labelText, input) {
  return h('label', { class: 'field' }, h('span', { text: labelText }), input);
}

/* =========================================================
   Theme & navigation
   ========================================================= */
function applyTheme() {
  const theme = state.settings.theme || 'auto';
  document.documentElement.setAttribute('data-theme', theme);
  $$('#themeSeg button').forEach((b) => b.classList.toggle('on', b.dataset.theme === theme));
}

function setTab(name) {
  ui.tab = name;
  $$('#main .panel').forEach((p) => { p.hidden = p.dataset.panel !== name; });
  if (name === 'room') {
    const active = state.rooms[state.activeRoomId];
    showRoomDetail(!!active);
    if (active) {
      renderRoomDetail();
      startSync(active);
    }
  }
  $$('#tabbar .tab-btn').forEach((b) => {
    const on = b.dataset.tab === name;
    b.classList.toggle('on', on);
    b.setAttribute('aria-selected', on ? 'true' : 'false');
  });
  if (name === 'room') renderRooms();
  if (name === 'mates') renderBuddies();
  if (name === 'food') renderFood();
  if (name === 'settings') renderSettings();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function bindNavigation() {
  $('tabbar').addEventListener('click', (e) => {
    const btn = e.target.closest('.tab-btn');
    if (!btn) return;
    setTab(btn.dataset.tab);
  });
  $('btnQuickPick').addEventListener('click', () => {
    setTab('pick');
    drawPick();
  });
}

/* =========================================================
   Pick tab
   ========================================================= */
function renderFilters() {
  const cats = ['전체', ...CATEGORIES];
  const catWrap = $('catChips');
  clear(catWrap);
  cats.forEach((c) => {
    catWrap.appendChild(h('button', {
      class: `chip soft${ui.cat === c ? ' on' : ''}`,
      type: 'button',
      'aria-pressed': ui.cat === c ? 'true' : 'false',
      text: c,
      onclick: () => {
        ui.cat = c;
        renderFilters();
        updatePickHint();
      },
    }));
  });
  const moodWrap = $('moodChips');
  clear(moodWrap);
  TAGS.forEach((t) => {
    const on = ui.moods.includes(t);
    moodWrap.appendChild(h('button', {
      class: `chip${on ? ' on' : ''}`,
      type: 'button',
      'aria-pressed': on ? 'true' : 'false',
      text: `#${t}`,
      onclick: () => {
        ui.moods = on ? ui.moods.filter((x) => x !== t) : ui.moods.concat(t);
        renderFilters();
        updatePickHint();
      },
    }));
  });
}

function poolMenus(extraExclude = []) {
  let list = allMenus();
  if (ui.cat !== '전체') list = list.filter((m) => m.c === ui.cat);
  if (ui.moods.length) {
    const strict = list.filter((m) => ui.moods.every((t) => m.t.includes(t)));
    list = strict.length ? strict : list.filter((m) => ui.moods.some((t) => m.t.includes(t)));
  }
  const recent = state.history.slice(0, 3).map((x) => x.name);
  const exclude = new Set([...recent, ...ui.excluded, ...extraExclude, ui.picked ? ui.picked.n : '']);
  let pool = list.filter((m) => !exclude.has(m.n));
  if (!pool.length) pool = list.filter((m) => !extraExclude.includes(m.n));
  if (!pool.length) pool = list;
  return pool;
}

function updatePickHint() {
  if (ui.picked) return;
  const pool = poolMenus();
  $('pickMeta').textContent = pool.length
    ? `후보 ${pool.length}개 · 분류와 기분을 골라 보세요.`
    : '조건에 맞는 메뉴가 없어요. 필터를 풀어 주세요.';
}

function renderPick(menu, animate) {
  const emojiEl = $('pickEmoji');
  const nameEl = $('pickName');
  const metaEl = $('pickMeta');
  const tagsEl = $('pickTags');
  if (!menu) {
    emojiEl.textContent = '🍱';
    nameEl.textContent = '점심 뽑기';
    metaEl.textContent = '분류와 기분을 고르고 아래 버튼을 눌러 주세요.';
    clear(tagsEl);
    return;
  }
  emojiEl.textContent = menu.e || '🍽️';
  nameEl.textContent = menu.n;
  const cond = [menu.c, ui.moods.length ? `#${ui.moods.join(' #')}` : ''].filter(Boolean).join(' · ');
  metaEl.textContent = cond;
  clear(tagsEl);
  (menu.t || []).slice(0, 4).forEach((t) => tagsEl.appendChild(h('span', { class: 'tag', text: `#${t}` })));
  if (animate) {
    nameEl.classList.remove('pop');
    void nameEl.offsetWidth;
    nameEl.classList.add('pop');
  }
}

function drawPick() {
  if (ui.picking) return;
  const pool = poolMenus();
  if (!pool.length) {
    showToast('조건에 맞는 메뉴가 없어요. 필터를 풀어 주세요.');
    return;
  }
  ui.picking = true;
  const nameEl = $('pickName');
  const emojiEl = $('pickEmoji');
  const final = pool[Math.floor(Math.random() * pool.length)];
  let ticks = 0;
  const total = 16;
  const timer = setInterval(() => {
    const r = pool[Math.floor(Math.random() * pool.length)];
    nameEl.textContent = r.n;
    emojiEl.textContent = r.e;
    ticks += 1;
    if (ticks >= total) {
      clearInterval(timer);
      ui.picked = final;
      ui.picking = false;
      renderPick(final, true);
      vibrate(24);
    }
  }, 58);
}

function excludeAndPick() {
  if (!ui.picked) {
    showToast('먼저 메뉴를 뽑아 주세요.');
    return;
  }
  ui.excluded.push(ui.picked.n);
  ui.picked = null;
  drawPick();
}

function logEatToday() {
  if (!ui.picked) {
    showToast('먼저 메뉴를 뽑아 주세요.');
    return;
  }
  const m = ui.picked;
  state.history.unshift({
    id: uid('h'),
    date: isoDate(),
    at: nowISO(),
    name: m.n,
    cat: m.c,
    emoji: m.e || '🍽️',
  });
  state.history = state.history.slice(0, 40);
  save();
  renderRecent();
  showToast(`${m.n} — 오늘 점심으로 기록했어요.`);
  vibrate(18);
}

function hidePickedMenu() {
  if (!ui.picked) {
    showToast('먼저 메뉴를 뽑아 주세요.');
    return;
  }
  const m = ui.picked;
  if (m.custom) {
    state.customMenus = state.customMenus.filter((x) => x.id !== m.id);
  } else if (!state.hiddenMenus.includes(m.n)) {
    state.hiddenMenus.push(m.n);
  }
  ui.picked = null;
  save();
  renderPick(null);
  renderMenuManage();
  updatePickHint();
  showToast(`${m.n}을(를) 목록에서 빼 두었어요. ‘메뉴 관리’에서 되돌릴 수 있어요.`);
}

function renderRecent() {
  const list = $('recentList');
  clear(list);
  const items = state.history.slice(0, 8);
  $('recentEmpty').hidden = items.length > 0;
  $('recentCount').textContent = state.history.length ? `최근 ${state.history.length}개` : '';
  items.forEach((item) => {
    const li = h('li', {},
      h('span', { class: 'avatar alt', text: item.emoji || '🍽️' }),
      h('div', { class: 'grow' },
        h('div', { class: 'name', text: item.name }),
        h('div', { class: 'desc', text: `${fmtShortDate(item.date)} · ${item.cat || '점심'}` }),
      ),
      h('button', {
        class: 'icon-mini plain', type: 'button', 'aria-label': `${item.name} 기록 지우기`, text: '✕',
        onclick: () => {
          state.history = state.history.filter((x) => x.id !== item.id);
          save();
          renderRecent();
        },
      }),
    );
    list.appendChild(li);
  });
}

function renderMenuManage() {
  const my = $('myMenuList');
  clear(my);
  $('myMenuEmpty').hidden = state.customMenus.length > 0;
  state.customMenus.forEach((m) => {
    my.appendChild(h('li', {},
      h('span', { class: 'avatar', text: m.e || '🍽️' }),
      h('div', { class: 'grow' },
        h('div', { class: 'name', text: m.n }),
        h('div', { class: 'desc', text: m.c }),
      ),
      h('button', {
        class: 'icon-mini plain', type: 'button', 'aria-label': `${m.n} 삭제`, text: '✕',
        onclick: () => {
          state.customMenus = state.customMenus.filter((x) => x.id !== m.id);
          if (ui.picked && ui.picked.id === m.id) { ui.picked = null; renderPick(null); }
          save();
          renderMenuManage();
          updatePickHint();
          showToast('메뉴를 삭제했어요.');
        },
      }),
    ));
  });

  const hidden = $('hiddenMenuList');
  clear(hidden);
  $('hiddenMenuEmpty').hidden = state.hiddenMenus.length > 0;
  state.hiddenMenus.forEach((name) => {
    hidden.appendChild(h('li', {},
      h('div', { class: 'grow' }, h('div', { class: 'name', text: name })),
      h('button', {
        class: 'btn small', type: 'button', text: '되돌리기',
        onclick: () => {
          state.hiddenMenus = state.hiddenMenus.filter((x) => x !== name);
          save();
          renderMenuManage();
          updatePickHint();
          showToast(`${name}을(를) 다시 넣었어요.`);
        },
      }),
    ));
  });
}

function menuSheet() {
  openSheet('메뉴 추가', (body) => {
    const nameInput = h('input', { type: 'text', maxlength: '24', placeholder: '예: 순대국밥', autocomplete: 'off' });
    const catSelect = h('select', {});
    CATEGORIES.forEach((c) => catSelect.appendChild(h('option', { value: c, text: c, selected: c === '한식' })));
    const emojiInput = h('input', { type: 'text', maxlength: '4', placeholder: '🍚', value: '🍚' });
    body.appendChild(fieldWrap('메뉴 이름', nameInput));
    body.appendChild(fieldWrap('분류', catSelect));
    body.appendChild(fieldWrap('이모지 (선택)', emojiInput));
    const actions = h('div', { class: 'sheet-actions' });
    actions.appendChild(h('button', { class: 'btn', type: 'button', text: '취소', onclick: closeSheet }));
    actions.appendChild(h('button', {
      class: 'btn primary', type: 'button', text: '추가',
      onclick: () => {
        const name = nameInput.value.trim();
        if (!name) { showToast('메뉴 이름을 넣어 주세요.'); nameInput.focus(); return; }
        if (allMenus().some((m) => m.n === name)) { showToast('이미 있는 메뉴예요.'); return; }
        state.customMenus.push({ id: uid('menu'), n: name, c: catSelect.value, e: emojiInput.value.trim() || '🍽️', t: [] });
        save();
        closeSheet();
        renderMenuManage();
        updatePickHint();
        showToast(`${name}을(를) 추가했어요.`);
      },
    }));
    body.appendChild(actions);
    setTimeout(() => nameInput.focus(), 260);
  });
}

/* =========================================================
   Supabase (optional shared DB)
   ========================================================= */
const sb = {
  ready() {
    return !!(state.settings.sbUrl && state.settings.sbKey);
  },
  base() {
    return String(state.settings.sbUrl || '').trim().replace(/\/+$/, '');
  },
  headers(extra) {
    const key = String(state.settings.sbKey || '').trim();
    return Object.assign({
      apikey: key,
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/json',
    }, extra || {});
  },
  async request(method, path, body, prefer) {
    if (!this.ready()) throw new Error('공용 DB가 설정되지 않았어요.');
    const headers = this.headers(prefer ? { Prefer: prefer } : {});
    let res;
    try {
      res = await fetch(`${this.base()}/rest/v1/${path}`, {
        method,
        headers,
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch {
      throw new Error('공용 DB에 연결하지 못했어요. 주소와 네트워크를 확인해 주세요.');
    }
    const text = await res.text();
    if (!res.ok) {
      let msg = text;
      try { const j = JSON.parse(text); msg = j.message || j.hint || j.error || text; } catch { /* keep text */ }
      if (res.status === 404) msg = '테이블을 찾지 못했어요. 설정의 SQL을 Supabase에서 실행해 주세요.';
      if (res.status === 401 || res.status === 403) msg = 'anon key 또는 RLS 정책을 확인해 주세요.';
      const err = new Error(msg || `요청 실패 (${res.status})`);
      err.status = res.status;
      throw err;
    }
    if (!text) return null;
    try { return JSON.parse(text); } catch { return null; }
  },
  async saveRoom(room) {
    const data = { ...room };
    delete data.rsvps;
    await this.request('POST', `${SB_ROOMS}?on_conflict=id`, [{
      id: room.id,
      title: room.title,
      data,
      updated_at: nowISO(),
    }], 'resolution=merge-duplicates,return=minimal');
  },
  async fetchRoom(id) {
    const rows = await this.request('GET', `${SB_ROOMS}?id=eq.${encodeURIComponent(id)}&select=*`);
    if (!Array.isArray(rows) || !rows.length) return null;
    const row = rows[0];
    const room = row.data && typeof row.data === 'object' ? row.data : {};
    return { ...room, id: row.id, title: row.title || room.title || '점심 모임' };
  },
  async fetchRsvps(roomId) {
    const rows = await this.request('GET', `${SB_RSVPS}?room_id=eq.${encodeURIComponent(roomId)}&select=*`);
    return Array.isArray(rows) ? rows : [];
  },
  async pushRsvp(roomId, memberId, rsvp) {
    await this.request('POST', `${SB_RSVPS}?on_conflict=room_id,member_id`, [{
      room_id: roomId,
      member_id: memberId,
      member: rsvp.name,
      status: rsvp.status,
      menu: rsvp.menu || '',
      updated_at: rsvp.updatedAt || nowISO(),
    }], 'resolution=merge-duplicates,return=minimal');
  },
  async test() {
    const rows = await this.request('GET', `${SB_ROOMS}?select=id&limit=1`);
    return Array.isArray(rows);
  },
};

const SQL_SCHEMA = `create table if not exists public.lunch_rooms (
  id text primary key,
  title text not null,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.lunch_rsvps (
  room_id text not null,
  member_id text not null,
  member text not null,
  status text not null default '미응답',
  menu text default '',
  updated_at timestamptz not null default now(),
  primary key (room_id, member_id)
);

alter table public.lunch_rooms enable row level security;
alter table public.lunch_rsvps enable row level security;

drop policy if exists lunch_rooms_all on public.lunch_rooms;
drop policy if exists lunch_rsvps_all on public.lunch_rsvps;

create policy lunch_rooms_all on public.lunch_rooms
  for all using (true) with check (true);

create policy lunch_rsvps_all on public.lunch_rsvps
  for all using (true) with check (true);`;

async function pushRoom(room, quiet) {
  if (!sb.ready()) return;
  try {
    await sb.saveRoom(room);
    if (!quiet) setSyncLine('공용 DB에 저장했어요.', 'ok');
  } catch (err) {
    setSyncLine(`공용 DB 저장 실패 · ${err.message}`, 'err');
  }
}

function setSyncLine(text, kind) {
  const el = $('syncState');
  if (!el) return;
  el.textContent = text;
  el.className = `sync-line${kind ? ` ${kind}` : ''}`;
}

function syncStatusText(room) {
  if (sb.ready()) {
    return ui.syncOk === false ? '공용 DB 동기화에 문제가 있어요.' : '공용 DB 연결됨 · 10초마다 자동으로 맞춰요.';
  }
  return room.syncedOnce
    ? '공용 DB 설정이 없어 이 기기에만 저장돼요.'
    : '공용 DB 설정이 없어 이 기기에만 저장돼요. 설정에서 Supabase를 연결하면 함께 볼 수 있어요.';
}

async function syncRoomNow(room, manual) {
  if (!sb.ready()) {
    if (manual) showToast('설정에서 Supabase를 먼저 연결해 주세요.');
    setSyncLine(syncStatusText(room), sb.ready() ? 'ok' : '');
    return;
  }
  try {
    const rows = await sb.fetchRsvps(room.id);
    let changed = false;
    rows.forEach((row) => {
      const local = room.rsvps[row.member_id];
      const remoteAt = Date.parse(row.updated_at || '') || 0;
      const localAt = Date.parse(local && local.updatedAt || '') || 0;
      if (!local || remoteAt > localAt) {
        room.rsvps[row.member_id] = {
          name: row.member || (local && local.name) || '이름 없음',
          status: STATUSES.includes(row.status) ? row.status : '미응답',
          menu: row.menu || '',
          updatedAt: row.updated_at || nowISO(),
        };
        changed = true;
      }
    });
    if (changed) {
      save();
      renderRoomDetail();
    }
    ui.syncOk = true;
    setSyncLine(`동기화됨 · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`, 'ok');
    if (manual) showToast('최신 응답을 불러왔어요.');
  } catch (err) {
    ui.syncOk = false;
    setSyncLine(`동기화 실패 · ${err.message}`, 'err');
    if (manual) showToast(err.message);
  }
}

function startSync(room) {
  stopSync();
  if (!room || !sb.ready()) return;
  syncRoomNow(room, false);
  ui.syncTimer = setInterval(() => {
    if (document.hidden) return;
    const r = state.rooms[room.id];
    if (r) syncRoomNow(r, false);
  }, 10000);
}

function stopSync() {
  if (ui.syncTimer) { clearInterval(ui.syncTimer); ui.syncTimer = null; }
}

/* =========================================================
   Rooms
   ========================================================= */
function showRoomDetail(show) {
  $('roomListWrap').hidden = show;
  $('roomDetail').hidden = !show;
  $('btnBackRooms').hidden = !show;
}

function renderRooms() {
  const list = $('roomList');
  clear(list);
  const rooms = Object.values(state.rooms).sort((a, b) => {
    const ka = `${a.date || ''}${a.time || ''}`;
    const kb = `${b.date || ''}${b.time || ''}`;
    return kb.localeCompare(ka) || (b.createdAt || '').localeCompare(a.createdAt || '');
  });
  $('roomEmpty').hidden = rooms.length > 0;
  rooms.forEach((room) => {
    const c = roomCounts(room);
    const item = h('button', {
      class: 'room-item', type: 'button',
      onclick: () => openRoom(room.id, true),
    },
      h('div', { class: 'rt' },
        h('h3', { text: room.title }),
        h('span', { class: `badge${sb.ready() ? ' live' : ''}`, text: sb.ready() ? '공용 DB' : '이 기기' }),
      ),
      h('p', { class: 'rsub', text: `${fmtDate(room.date)} ${room.time || ''} · ${room.region || '지역 미정'} ${room.restaurant ? `· ${room.restaurant}` : ''}` }),
      h('div', { class: 'rfoot' },
        h('span', { class: 'pill go', text: `참석 ${c.go}` }),
        h('span', { class: 'pill', text: `미응답 ${c.none}` }),
        h('span', { class: 'pill no', text: `불참 ${c.no}` }),
      ),
    );
    list.appendChild(item);
  });
}

function openRoom(id, pushView) {
  const room = state.rooms[id];
  if (!room) return;
  state.activeRoomId = id;
  save();
  if (pushView) setTab('room');
  showRoomDetail(true);
  renderRoomDetail();
  startSync(room);
}

function renderRoomDetail() {
  const room = state.rooms[state.activeRoomId];
  if (!room) { showRoomDetail(false); renderRooms(); return; }
  $('roomTitle').textContent = room.title;
  $('roomWhen').textContent = `🗓 ${fmtDate(room.date)} ${room.time || ''}`;
  const where = [room.region, room.restaurant].filter(Boolean).join(' · ');
  $('roomWhere').textContent = `📍 ${where || '장소는 함께 정해요'}`;

  const counts = roomCounts(room);
  const stats = $('roomStats');
  clear(stats);
  stats.appendChild(h('div', { class: 'stat go' }, h('b', { text: counts.go }), h('span', { text: '참석' })));
  stats.appendChild(h('div', { class: 'stat' }, h('b', { text: counts.none }), h('span', { text: '미응답' })));
  stats.appendChild(h('div', { class: 'stat no' }, h('b', { text: counts.no }), h('span', { text: '불참' })));
  stats.appendChild(h('div', { class: 'stat' }, h('b', { text: counts.total }), h('span', { text: '전체' })));

  setSyncLine(syncStatusText(room), sb.ready() ? '' : '');
  renderStatusBoard();
  const ae = document.activeElement;
  const selfFocused = !!ae && ['selfName', 'selfNameInput', 'selfMenu'].includes(ae.id);
  if (!selfFocused) renderSelfCard();
  if (!$('inviteCard').hidden) fillInvite();
}

function renderStatusBoard() {
  const room = state.rooms[state.activeRoomId];
  const board = $('statusBoard');
  clear(board);
  if (!room) return;
  const people = roomParticipants(room);
  if (!people.length) {
    board.appendChild(h('p', { class: 'empty', text: '아직 멤버가 없어요. 모임을 수정해 초대할 사람을 넣어 주세요.' }));
    return;
  }
  STATUSES.forEach((st) => {
    const rows = people.filter((p) => p.status === st);
    const group = h('div', { class: 'sb-group' },
      h('h4', {},
        h('span', { text: st }),
        h('span', { class: 'count', text: String(rows.length) }),
      ),
    );
    if (!rows.length) {
      group.appendChild(h('p', { class: 'empty small', text: st === '미응답' ? '모두 응답했어요 🎉' : '없음' }));
    }
    rows.forEach((p) => {
      const pillClass = p.status === '참석' ? 'pill go' : p.status === '불참' ? 'pill no' : 'pill';
      group.appendChild(h('div', { class: 'rsvp-row' },
        h('span', { class: 'avatar', text: (p.name || '?').slice(0, 1) }),
        h('div', { class: 'who' },
          h('div', { class: 'n', text: p.name + (p.team ? ` · ${p.team}` : '') }),
          h('div', { class: 'm', text: p.menu || '메뉴 미정' }),
        ),
        h('button', {
          class: pillClass, type: 'button', 'aria-label': `${p.name} 상태 바꾸기`,
          text: p.status,
          onclick: () => cycleStatus(p.id),
        }),
        h('button', {
          class: 'icon-mini plain', type: 'button', 'aria-label': `${p.name} 메뉴 정하기`, text: '✎',
          onclick: () => editRsvpSheet(p.id),
        }),
      ));
    });
    board.appendChild(group);
  });
}

function ensureMember(room, id, name, team) {
  const found = (room.members || []).find((m) => m.id === id);
  if (found) return found;
  const m = { id, name: name || '이름 없음', team: team || '' };
  room.members = room.members || [];
  room.members.push(m);
  return m;
}

function writeRsvp(room, memberId, patch) {
  room.rsvps = room.rsvps || {};
  const prev = room.rsvps[memberId] || {};
  const rec = {
    name: patch.name || prev.name || '이름 없음',
    status: patch.status || prev.status || '미응답',
    menu: patch.menu !== undefined ? patch.menu : (prev.menu || ''),
    updatedAt: nowISO(),
  };
  room.rsvps[memberId] = rec;
  room.updatedAt = nowISO();
  save();
  if (sb.ready()) {
    sb.saveRoom(room).catch(() => {});
    sb.pushRsvp(room.id, memberId, rec).then(() => {
      setSyncLine(`저장됨 · ${new Date().toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' })}`, 'ok');
    }).catch((err) => {
      setSyncLine(`공용 DB 저장 실패 · ${err.message}`, 'err');
    });
  }
  return rec;
}

function cycleStatus(memberId) {
  const room = state.rooms[state.activeRoomId];
  if (!room) return;
  const person = roomParticipants(room).find((p) => p.id === memberId);
  const cur = person ? person.status : '미응답';
  const next = STATUSES[(STATUSES.indexOf(cur) + 1) % STATUSES.length];
  ensureMember(room, memberId, person ? person.name : '이름 없음', person ? person.team : '');
  writeRsvp(room, memberId, { status: next, name: person ? person.name : '이름 없음' });
  renderRoomDetail();
  vibrate(10);
}

function editRsvpSheet(memberId) {
  const room = state.rooms[state.activeRoomId];
  if (!room) return;
  const person = roomParticipants(room).find((p) => p.id === memberId);
  if (!person) return;
  openSheet(`${person.name} 응답 정하기`, (body) => {
    const menuSelect = h('select', {});
    menuSelect.appendChild(h('option', { value: '', text: '메뉴 미정' }));
    menuOptions(room).forEach((n) => menuSelect.appendChild(h('option', { value: n, text: n, selected: n === person.menu })));
    body.appendChild(fieldWrap('메뉴', menuSelect));
    const seg = h('div', { class: 'seg' });
    let status = person.status;
    STATUSES.forEach((st) => {
      const b = h('button', { type: 'button', text: st, class: st === status ? 'on' : '' });
      b.addEventListener('click', () => {
        status = st;
        $$('button', seg).forEach((x) => x.classList.toggle('on', x.textContent === st));
      });
      seg.appendChild(b);
    });
    body.appendChild(fieldWrap('참석 여부', seg));
    const actions = h('div', { class: 'sheet-actions' });
    actions.appendChild(h('button', { class: 'btn', type: 'button', text: '취소', onclick: closeSheet }));
    actions.appendChild(h('button', {
      class: 'btn primary', type: 'button', text: '저장',
      onclick: () => {
        ensureMember(room, memberId, person.name, person.team);
        writeRsvp(room, memberId, { status, menu: menuSelect.value, name: person.name });
        closeSheet();
        renderRoomDetail();
        showToast('응답을 저장했어요.');
      },
    }));
    body.appendChild(actions);
  });
}

function menuOptions(room) {
  const list = (room.menus || []).slice();
  if (!list.length) {
    return allMenus().slice(0, 14).map((m) => m.n);
  }
  return list;
}

function renderSelfCard() {
  const room = state.rooms[state.activeRoomId];
  if (!room) return;
  const select = $('selfName');
  clear(select);
  (room.members || []).forEach((m) => {
    select.appendChild(h('option', { value: m.id, text: m.team ? `${m.name} (${m.team})` : m.name }));
  });
  select.appendChild(h('option', { value: '__custom', text: '직접 입력…' }));
  $('selfNameInputWrap').hidden = true;
  $('selfNameInput').value = '';

  const menuSelect = $('selfMenu');
  clear(menuSelect);
  menuSelect.appendChild(h('option', { value: '', text: '메뉴 미정' }));
  menuOptions(room).forEach((n) => menuSelect.appendChild(h('option', { value: n, text: n })));

  ui.selfStatus = '참석';
  $$('#selfStatus button').forEach((b) => b.classList.toggle('on', b.dataset.status === '참석'));
  if (select.value && select.value !== '__custom') loadSelfFromMember(select.value);
}

function loadSelfFromMember(memberId) {
  const room = state.rooms[state.activeRoomId];
  if (!room) return;
  const r = room.rsvps[memberId];
  if (!r) return;
  ui.selfStatus = STATUSES.includes(r.status) ? r.status : '참석';
  $$('#selfStatus button').forEach((b) => b.classList.toggle('on', b.dataset.status === ui.selfStatus));
  $('selfMenu').value = r.menu || '';
}

function submitRsvp() {
  const room = state.rooms[state.activeRoomId];
  if (!room) return;
  let memberId = $('selfName').value;
  let name = '';
  if (memberId === '__custom') {
    name = $('selfNameInput').value.trim();
    if (!name) { showToast('이름을 입력해 주세요.'); $('selfNameInput').focus(); return; }
    const exist = (room.members || []).find((m) => m.name === name);
    memberId = exist ? exist.id : uid('m');
  } else {
    const m = (room.members || []).find((x) => x.id === memberId);
    name = m ? m.name : '';
    if (!name) { showToast('이름을 골라 주세요.'); return; }
  }
  ensureMember(room, memberId, name, '');
  writeRsvp(room, memberId, { name, status: ui.selfStatus, menu: $('selfMenu').value });
  renderRoomDetail();
  showToast(`${name} · ${ui.selfStatus}로 저장했어요.`);
  vibrate(18);
}

function fillInvite() {
  const room = state.rooms[state.activeRoomId];
  if (!room) return;
  const base = location.protocol.startsWith('http') ? location.href.split('#')[0].split('?')[0] : '';
  const link = base ? `${base}?room=${encodeURIComponent(room.id)}` : '(배포 후 링크가 만들어져요)';
  const menus = (room.menus || []).length ? room.menus.join(', ') : '함께 정해요';
  const where = [room.region, room.restaurant].filter(Boolean).join(' ') || '장소는 함께 정해요';
  $('inviteText').value = [
    '[SSHR Lunch] 점심 모임에 초대합니다 🍚',
    '',
    `📌 ${room.title}`,
    `🗓 ${fmtDate(room.date)} ${room.time || ''}`.trim(),
    `📍 ${where}`,
    `🍽 메뉴 후보: ${menus}`,
    '',
    '아래 링크를 열고 이름을 골라 참석 여부와 메뉴를 남겨 주세요.',
    link,
    '',
    '※ 링크를 연 뒤 [내 응답 제출]에서 이름을 선택하면 됩니다.',
  ].join('\n');
}

async function copyText(text) {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* fall through */ }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

async function copyInvite() {
  const text = $('inviteText').value;
  if (!text) return;
  const ok = await copyText(text);
  showToast(ok ? '초대 문구를 복사했어요. 카톡에 붙여 넣으세요.' : '복사하지 못했어요. 길게 눌러 직접 복사해 주세요.');
}

async function shareInvite() {
  const room = state.rooms[state.activeRoomId];
  const text = $('inviteText').value;
  if (!text) return;
  if (navigator.share && room) {
    try {
      await navigator.share({ title: room.title, text });
      return;
    } catch { /* cancelled */ }
  } else {
    copyInvite();
  }
}

function deleteRoom() {
  const room = state.rooms[state.activeRoomId];
  if (!room) return;
  confirmSheet({
    title: '모임 삭제',
    message: `‘${room.title}’ 모임과 응답을 이 기기에서 지울까요? 공용 DB에 저장된 응답은 남아 있어요.`,
    confirmText: '삭제',
    danger: true,
  }).then((ok) => {
    if (!ok) return;
    delete state.rooms[room.id];
    if (state.activeRoomId === room.id) state.activeRoomId = '';
    save();
    stopSync();
    showRoomDetail(false);
    renderRooms();
    showToast('모임을 삭제했어요.');
  });
}

/* ---------- room create / edit sheet ---------- */
function roomSheet(existing) {
  const isEdit = !!existing;
  const draft = existing ? JSON.parse(JSON.stringify(existing)) : {
    id: uid('room'),
    title: `${fmtDate(isoDate())} 점심`,
    date: isoDate(),
    time: '12:00',
    region: '',
    restaurant: '',
    menus: [],
    members: [],
    rsvps: {},
    createdAt: nowISO(),
  };

  openSheet(isEdit ? '모임 수정' : '새 모임', (body) => {
    const titleInput = h('input', { type: 'text', maxlength: '40', value: draft.title, placeholder: '예: 총무팀 점심' });
    const dateInput = h('input', { type: 'date', value: draft.date });
    const timeInput = h('input', { type: 'time', value: draft.time });
    const regionInput = h('input', { type: 'text', maxlength: '40', value: draft.region, placeholder: '예: 경기 수원시' });
    const restoInput = h('input', { type: 'text', maxlength: '60', value: draft.restaurant, placeholder: '예: 시청 앞 칼국수' });
    const menuInput = h('input', { type: 'text', maxlength: '200', value: (draft.menus || []).join(', '), placeholder: '김치찌개, 짜장면' });

    body.appendChild(fieldWrap('모임 이름', titleInput));
    body.appendChild(h('div', { class: 'grid2' },
      fieldWrap('날짜', dateInput),
      fieldWrap('시간', timeInput),
    ));
    body.appendChild(h('div', { class: 'grid2' },
      fieldWrap('지역', regionInput),
      fieldWrap('식당', restoInput),
    ));
    body.appendChild(fieldWrap('메뉴 후보 (쉼표로 구분)', menuInput));
    const quick = h('div', { class: 'pick-list' });
    QUICK_MENUS.forEach((n) => {
      quick.appendChild(h('button', {
        class: 'chip soft', type: 'button', text: n,
        onclick: () => {
          const parts = menuInput.value.split(',').map((x) => x.trim()).filter(Boolean);
          if (!parts.includes(n)) parts.push(n);
          else parts.splice(parts.indexOf(n), 1);
          menuInput.value = parts.join(', ');
        },
      }));
    });
    body.appendChild(quick);

    const members = (draft.members || []).slice();
    const memberWrap = h('div', { class: 'pick-list' });
    body.appendChild(h('h4', { class: 'sub', text: '초대할 멤버' }));
    body.appendChild(memberWrap);
    const freeInput = h('input', { type: 'text', maxlength: '20', placeholder: '이름 직접 추가' });
    const freeAdd = h('button', {
      class: 'btn small', type: 'button', text: '추가',
      onclick: () => {
        const name = freeInput.value.trim();
        if (!name) return;
        if (!members.some((m) => m.name === name)) members.push({ id: uid('m'), name, team: '' });
        freeInput.value = '';
        renderMembers();
      },
    });
    body.appendChild(h('div', { class: 'row', style: '' }, freeInput, freeAdd));

    function renderMembers() {
      clear(memberWrap);
      if (!state.buddies.length) {
        memberWrap.appendChild(h('span', { class: 'hint', text: '저장된 멤버가 없어요. 이름을 직접 추가해 보세요.' }));
      }
      state.buddies.forEach((b) => {
        const on = members.some((m) => m.id === b.id);
        memberWrap.appendChild(h('button', {
          class: `chip${on ? ' on' : ''}`, type: 'button', text: `★ ${b.name}`.replace('★ ', b.fav ? '★ ' : ''),
          onclick: () => {
            const idx = members.findIndex((m) => m.id === b.id);
            if (idx >= 0) members.splice(idx, 1);
            else members.push({ id: b.id, name: b.name, team: b.team || '' });
            renderMembers();
          },
        }));
      });
      members.filter((m) => !state.buddies.some((b) => b.id === m.id)).forEach((m) => {
        memberWrap.appendChild(h('button', {
          class: 'chip on', type: 'button', text: `${m.name} ✕`,
          onclick: () => {
            const idx = members.findIndex((x) => x.id === m.id);
            if (idx >= 0) members.splice(idx, 1);
            renderMembers();
          },
        }));
      });
    }
    renderMembers();

    const actions = h('div', { class: 'sheet-actions' });
    actions.appendChild(h('button', { class: 'btn', type: 'button', text: '취소', onclick: closeSheet }));
    actions.appendChild(h('button', {
      class: 'btn primary', type: 'button', text: isEdit ? '저장' : '모임 만들기',
      onclick: () => {
        const title = titleInput.value.trim();
        if (!title) { showToast('모임 이름을 넣어 주세요.'); titleInput.focus(); return; }
        if (!dateInput.value) { showToast('날짜를 골라 주세요.'); return; }
        draft.title = title;
        draft.date = dateInput.value;
        draft.time = timeInput.value || '12:00';
        draft.region = regionInput.value.trim();
        draft.restaurant = restoInput.value.trim();
        draft.menus = menuInput.value.split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12);
        draft.members = members;
        draft.rsvps = draft.rsvps || {};
        draft.updatedAt = nowISO();
        if (!draft.createdAt) draft.createdAt = nowISO();
        state.rooms[draft.id] = draft;
        state.activeRoomId = draft.id;
        save();
        closeSheet();
        setTab('room');
        openRoom(draft.id, false);
        pushRoom(draft, true);
        showToast(isEdit ? '모임을 수정했어요.' : '모임을 만들었어요. 초대 문구를 복사해 보세요.');
      },
    }));
    body.appendChild(actions);
    setTimeout(() => { if (!isEdit) titleInput.select(); }, 260);
  });
}

/* =========================================================
   Mates (buddies & groups)
   ========================================================= */
function renderBuddies() {
  const query = $('mateSearch').value.trim();
  const list = $('buddyList');
  clear(list);
  const buddies = state.buddies.slice().sort((a, b) => {
    if (!!b.fav !== !!a.fav) return b.fav ? 1 : -1;
    return a.name.localeCompare(b.name, 'ko');
  }).filter((b) => !query || b.name.includes(query) || (b.team || '').includes(query));

  $('buddyEmpty').hidden = buddies.length > 0;
  $('buddyEmpty').textContent = state.buddies.length
    ? '조건에 맞는 멤버가 없어요.'
    : '아직 멤버가 없어요. 자주 먹는 동료를 추가해 보세요.';

  buddies.forEach((b) => {
    list.appendChild(h('li', {},
      h('span', { class: 'avatar', text: (b.name || '?').slice(0, 1) }),
      h('div', { class: 'grow' },
        h('div', { class: 'name', text: b.name }),
        h('div', { class: 'desc', text: b.team || '소속 없음' }),
      ),
      h('button', {
        class: `icon-mini plain${b.fav ? ' on' : ''}`, type: 'button',
        'aria-label': b.fav ? '즐겨찾기 해제' : '즐겨찾기',
        text: b.fav ? '★' : '☆',
        onclick: () => {
          b.fav = !b.fav;
          save();
          renderBuddies();
        },
      }),
      h('button', {
        class: 'icon-mini', type: 'button', 'aria-label': `${b.name} 오늘 모임에 추가`, text: '＋',
        onclick: () => addBuddyToRoom(b),
      }),
      h('button', {
        class: 'icon-mini plain', type: 'button', 'aria-label': `${b.name} 수정`, text: '✎',
        onclick: () => buddySheet(b),
      }),
    ));
  });

  const favs = state.buddies.filter((b) => b.fav);
  $('favWrap').hidden = favs.length === 0;
  const favRow = $('favRow');
  clear(favRow);
  favs.forEach((b) => {
    favRow.appendChild(h('button', {
      class: 'chip', type: 'button', text: `★ ${b.name}`,
      onclick: () => addBuddyToRoom(b),
    }));
  });
}

function renderGroups() {
  const list = $('groupList');
  clear(list);
  const groups = state.groups.slice().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko'));
  $('groupEmpty').hidden = groups.length > 0;
  groups.forEach((g) => {
    const members = g.memberIds.map((id) => state.buddies.find((b) => b.id === id)).filter(Boolean);
    const item = h('li', { class: 'group-item' },
      h('div', { class: 'grow' },
        h('div', { class: 'name', text: g.name }),
        h('div', { class: 'desc', text: members.length ? members.map((m) => m.name).join(', ') : '멤버 없음' }),
      ),
      h('button', {
        class: 'btn small', type: 'button', text: '모임에 추가',
        onclick: () => addGroupToRoom(g),
      }),
      h('button', {
        class: 'icon-mini plain', type: 'button', 'aria-label': `${g.name} 수정`, text: '✎',
        onclick: () => groupSheet(g),
      }),
    );
    list.appendChild(item);
  });
}

function buddySheet(existing) {
  const isNew = !existing;
  const b = existing ? { ...existing } : { id: uid('b'), name: '', team: '', fav: false };
  openSheet(isNew ? '멤버 추가' : '멤버 수정', (body) => {
    const nameInput = h('input', { type: 'text', maxlength: '20', value: b.name, placeholder: '예: 홍길동' });
    const teamInput = h('input', { type: 'text', maxlength: '30', value: b.team, placeholder: '예: 총무팀' });
    const favWrap = h('label', { class: 'row', style: 'margin-top:14px;gap:8px' },
      h('input', { type: 'checkbox', checked: b.fav, style: 'width:20px;height:20px;flex:0 0 auto' }),
      h('span', { text: '★ 즐겨찾기에 고정' }),
    );
    body.appendChild(fieldWrap('이름', nameInput));
    body.appendChild(fieldWrap('팀·메모', teamInput));
    body.appendChild(favWrap);
    const actions = h('div', { class: 'sheet-actions' });
    if (!isNew) {
      actions.appendChild(h('button', {
        class: 'btn danger', type: 'button', text: '삭제',
        onclick: () => {
          state.buddies = state.buddies.filter((x) => x.id !== b.id);
          state.groups.forEach((g) => { g.memberIds = g.memberIds.filter((id) => id !== b.id); });
          save();
          closeSheet();
          renderBuddies();
          showToast('멤버를 삭제했어요.');
        },
      }));
    }
    actions.appendChild(h('button', { class: 'btn', type: 'button', text: '취소', onclick: closeSheet }));
    actions.appendChild(h('button', {
      class: 'btn primary', type: 'button', text: '저장',
      onclick: () => {
        const name = nameInput.value.trim();
        if (!name) { showToast('이름을 넣어 주세요.'); nameInput.focus(); return; }
        b.name = name;
        b.team = teamInput.value.trim();
        b.fav = favWrap.querySelector('input').checked;
        if (isNew) state.buddies.push(b);
        save();
        closeSheet();
        renderBuddies();
        renderGroups();
        showToast(isNew ? '멤버를 추가했어요.' : '멤버를 수정했어요.');
      },
    }));
    body.appendChild(actions);
    setTimeout(() => nameInput.focus(), 260);
  });
}

function groupSheet(existing) {
  const isNew = !existing;
  const g = existing ? { ...existing, memberIds: existing.memberIds.slice() } : { id: uid('g'), name: '', memberIds: [] };
  openSheet(isNew ? '그룹 만들기' : '그룹 수정', (body) => {
    const nameInput = h('input', { type: 'text', maxlength: '20', value: g.name, placeholder: '예: 총무팀' });
    body.appendChild(fieldWrap('그룹 이름', nameInput));
    body.appendChild(h('h4', { class: 'sub', text: '그룹 멤버' }));
    if (!state.buddies.length) {
      body.appendChild(h('p', { class: 'hint', text: '먼저 멤버를 추가해 주세요.' }));
    }
    const wrap = h('div', { class: 'pick-list' });
    state.buddies.forEach((b) => {
      const on = g.memberIds.includes(b.id);
      wrap.appendChild(h('button', {
        class: `chip${on ? ' on' : ''}`, type: 'button', text: b.name,
        onclick: () => {
          const idx = g.memberIds.indexOf(b.id);
          if (idx >= 0) g.memberIds.splice(idx, 1);
          else g.memberIds.push(b.id);
          renderPickList();
        },
      }));
    });
    function renderPickList() {
      clear(wrap);
      state.buddies.forEach((b) => {
        const on = g.memberIds.includes(b.id);
        wrap.appendChild(h('button', {
          class: `chip${on ? ' on' : ''}`, type: 'button', text: b.name,
          onclick: () => {
            const idx = g.memberIds.indexOf(b.id);
            if (idx >= 0) g.memberIds.splice(idx, 1);
            else g.memberIds.push(b.id);
            renderPickList();
          },
        }));
      });
    }
    body.appendChild(wrap);
    const actions = h('div', { class: 'sheet-actions' });
    if (!isNew) {
      actions.appendChild(h('button', {
        class: 'btn danger', type: 'button', text: '삭제',
        onclick: () => {
          state.groups = state.groups.filter((x) => x.id !== g.id);
          save();
          closeSheet();
          renderGroups();
          showToast('그룹을 삭제했어요.');
        },
      }));
    }
    actions.appendChild(h('button', { class: 'btn', type: 'button', text: '취소', onclick: closeSheet }));
    actions.appendChild(h('button', {
      class: 'btn primary', type: 'button', text: '저장',
      onclick: () => {
        const name = nameInput.value.trim();
        if (!name) { showToast('그룹 이름을 넣어 주세요.'); nameInput.focus(); return; }
        g.name = name;
        if (isNew) state.groups.push(g);
        save();
        closeSheet();
        renderGroups();
        showToast(isNew ? '그룹을 만들었어요.' : '그룹을 수정했어요.');
      },
    }));
    body.appendChild(actions);
    setTimeout(() => nameInput.focus(), 260);
  });
}

function addBuddyToRoom(buddy) {
  const room = currentRoom();
  if (!room) {
    confirmSheet({
      title: '모임방이 없어요',
      message: '아직 오늘 모임이 없어요. ‘오늘 점심’ 모임을 만들고 이 멤버를 넣을까요?',
      confirmText: '만들기',
    }).then((ok) => {
      if (!ok) return;
      const r = {
        id: uid('room'),
        title: `${fmtDate(isoDate())} 점심`,
        date: isoDate(),
        time: '12:00',
        region: '',
        restaurant: '',
        menus: [],
        members: [],
        rsvps: {},
        createdAt: nowISO(),
        updatedAt: nowISO(),
      };
      state.rooms[r.id] = r;
      state.activeRoomId = r.id;
      save();
      addBuddyToRoom(buddy);
      pushRoom(r, true);
    });
    return;
  }
  if ((room.members || []).some((m) => m.id === buddy.id)) {
    showToast(`${buddy.name}님은 이미 오늘 모임에 있어요.`);
    return;
  }
  room.members = room.members || [];
  room.members.push({ id: buddy.id, name: buddy.name, team: buddy.team || '' });
  save();
  pushRoom(room, true);
  showToast(`${buddy.name}님을 ‘${room.title}’에 넣었어요.`);
  if (!$('roomDetail').hidden) renderRoomDetail();
}

function addGroupToRoom(group) {
  const members = group.memberIds.map((id) => state.buddies.find((b) => b.id === id)).filter(Boolean);
  if (!members.length) { showToast('그룹에 멤버가 없어요.'); return; }
  const room = currentRoom();
  if (!room) {
    confirmSheet({
      title: '모임방이 없어요',
      message: `‘${group.name}’ 멤버 ${members.length}명을 넣을 ‘오늘 점심’ 모임을 만들까요?`,
      confirmText: '만들기',
    }).then((ok) => {
      if (!ok) return;
      const r = {
        id: uid('room'), title: `${fmtDate(isoDate())} 점심`, date: isoDate(), time: '12:00',
        region: '', restaurant: '', menus: [], members: [], rsvps: {},
        createdAt: nowISO(), updatedAt: nowISO(),
      };
      state.rooms[r.id] = r;
      state.activeRoomId = r.id;
      save();
      addGroupToRoom(group);
      pushRoom(r, true);
    });
    return;
  }
  let added = 0;
  room.members = room.members || [];
  members.forEach((b) => {
    if (!room.members.some((m) => m.id === b.id)) {
      room.members.push({ id: b.id, name: b.name, team: b.team || '' });
      added += 1;
    }
  });
  save();
  pushRoom(room, true);
  showToast(added ? `${group.name} ${added}명을 ‘${room.title}’에 넣었어요.` : '이미 모두 오늘 모임에 있어요.');
  if (!$('roomDetail').hidden) renderRoomDetail();
}

/* =========================================================
   Food & regions
   ========================================================= */
const SIDO = ['서울', '부산', '대구', '인천', '광주', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주'];
const AREA_CODE = {
  서울: 1, 인천: 2, 대전: 3, 대구: 4, 광주: 5, 부산: 6, 울산: 7, 세종: 8,
  경기: 31, 강원: 32, 충북: 33, 충남: 34, 경북: 35, 경남: 36, 전북: 37, 전남: 38, 제주: 39,
};

const SAMPLE_RESTAURANTS = [
  { id: 'sample1', name: '시청 앞 손칼국수', addr: '서울 중구 세종대로', tel: '02-000-0001', menu: '칼국수·수제비', region: '서울 중구', sample: true },
  { id: 'sample2', name: '을지로 백반집', addr: '서울 중구 을지로', tel: '02-000-0002', menu: '한정식·제육', region: '서울 중구', sample: true },
  { id: 'sample3', name: '수원 갈비탕', addr: '경기 수원시 팔달구', tel: '031-000-0003', menu: '갈비탕·냉면', region: '경기 수원시', sample: true },
  { id: 'sample4', name: '인재원 앞 김치찌개', addr: '경기 용인시 기흥구', tel: '031-000-0004', menu: '김치찌개·제육', region: '경기 용인시', sample: true },
  { id: 'sample5', name: '판교 파스타하우스', addr: '경기 성남시 분당구', tel: '031-000-0005', menu: '파스타·리조또', region: '경기 성남시', sample: true },
  { id: 'sample6', name: '해운대 초밥', addr: '부산 해운대구 해운대해변로', tel: '051-000-0006', menu: '초밥·사시미', region: '부산 해운대구', sample: true },
];

function renderRegionSelect() {
  const sel = $('regionSido');
  clear(sel);
  sel.appendChild(h('option', { value: '', text: '전체' }));
  SIDO.forEach((s) => sel.appendChild(h('option', { value: s, text: s, selected: state.food.sido === s })));
  $('regionGugun').value = state.food.gugun || '';
  $('foodQuery').value = state.food.query || '';
}

function regionText() {
  return [state.food.sido, state.food.gugun].filter(Boolean).join(' ');
}

function normalizeServiceKey(raw) {
  const key = String(raw || '').trim();
  if (!key) return '';
  return key.includes('%') ? key : encodeURIComponent(key);
}

async function callTourismApi(base, keyword) {
  const key = normalizeServiceKey(state.settings.dataKey);
  const params = [
    `serviceKey=${key}`,
    'MobileOS=ETC',
    'MobileApp=SSHRLunch',
    '_type=json',
    'numOfRows=24',
    'pageNo=1',
    'contentTypeId=39',
    `keyword=${encodeURIComponent(keyword)}`,
  ];
  if (AREA_CODE[state.food.sido]) params.push(`areaCode=${AREA_CODE[state.food.sido]}`);
  const res = await fetch(`${base}?${params.join('&')}`);
  const text = await res.text();
  let data;
  try { data = JSON.parse(text); } catch { throw new Error('인증키를 확인해 주세요. (응답을 읽지 못했어요)'); }
  const head = data && data.response && data.response.header;
  if (head && head.resultCode && head.resultCode !== '0000') {
    throw new Error(head.resultMsg || '공공데이터 요청이 거절됐어요.');
  }
  const body = data && data.response && data.response.body;
  let items = body && body.items && body.items.item;
  if (!items) return [];
  if (!Array.isArray(items)) items = [items];
  return items.map((it) => ({
    id: `api_${it.contentid || uid('r')}`,
    name: it.title || '이름 없음',
    addr: [it.addr1, it.addr2].filter(Boolean).join(' '),
    tel: it.tel || '',
    menu: it.cat2 || it.cat3 || '음식점',
    lat: it.mapy || '',
    lng: it.mapx || '',
    region: regionText(),
    source: 'data',
  }));
}

async function searchFood() {
  state.food.query = $('foodQuery').value.trim();
  state.food.sido = $('regionSido').value;
  state.food.gugun = $('regionGugun').value.trim();
  save();
  const region = regionText();
  const keyword = [region, state.food.query].filter(Boolean).join(' ') || '점심 맛집';

  const myOwn = state.customRestaurants || [];
  const sampleMatch = SAMPLE_RESTAURANTS.filter((r) => matchFood(r, region, state.food.query));
  const customMatch = myOwn.filter((r) => matchFood(r, region, state.food.query));

  if (!state.settings.dataKey) {
    ui.foodResults = customMatch.concat(sampleMatch);
    ui.foodSearched = true;
    renderFood();
    return;
  }

  const btn = $('btnSearchFood');
  btn.disabled = true;
  btn.textContent = '찾는 중…';
  try {
    let items = [];
    let lastErr = null;
    for (const base of ['https://apis.data.go.kr/B551011/KorService1/searchKeyword1', 'https://apis.data.go.kr/B551011/KorService2/searchKeyword1']) {
      try {
        items = await callTourismApi(base, keyword);
        lastErr = null;
        break;
      } catch (err) {
        lastErr = err;
      }
    }
    if (lastErr) throw lastErr;
    ui.foodResults = customMatch.concat(items);
    ui.foodSearched = true;
    renderFood();
    showToast(items.length ? `${items.length}곳을 찾았어요.` : '검색 결과가 없어요. 다른 검색어로 해 보세요.');
  } catch (err) {
    ui.foodResults = customMatch.concat(sampleMatch);
    ui.foodSearched = true;
    renderFood();
    showToast(`공공데이터 조회 실패 · ${err.message}`);
  } finally {
    btn.disabled = false;
    btn.textContent = '🔍 식당 찾기';
  }
}

function matchFood(r, region, query) {
  const hay = `${r.name} ${r.addr || ''} ${r.region || ''} ${r.menu || ''}`;
  if (region && !hay.includes(region.split(' ')[0])) return false;
  if (query && !hay.includes(query)) return false;
  return true;
}

function renderFood() {
  const list = $('foodList');
  clear(list);
  let rows = ui.foodResults;
  if (!ui.foodSearched) {
    rows = (state.customRestaurants || []).concat(SAMPLE_RESTAURANTS);
  }
  $('foodEmpty').hidden = rows.length > 0;
  $('foodCount').textContent = rows.length ? `${rows.length}곳` : '';
  const key = state.settings.dataKey;
  $('foodKeyState').textContent = key
    ? `공공데이터 인증키 사용 중 (${mask(key)}) · 결과가 없으면 검색어를 바꿔 보세요.`
    : '인증키가 없어 예시 식당과 직접 추가한 식당을 보여 줘요. 설정에서 data.go.kr 키를 넣으면 실제 음식점을 불러와요.';

  rows.forEach((r) => {
    const tagText = r.source === 'data' ? '공공데이터' : r.sample ? '예시' : '직접 추가';
    const actions = h('div', { class: 'food-actions' },
      h('button', { class: 'btn tiny', type: 'button', text: '네이버 지도', onclick: () => openMap('naver', r) }),
      h('button', { class: 'btn tiny', type: 'button', text: '카카오맵', onclick: () => openMap('kakao', r) }),
      h('button', { class: 'btn tiny soft', type: 'button', text: '🍽 모임 식당', onclick: () => setRoomRestaurant(r) }),
    );
    if (!r.sample && r.source !== 'data') {
      actions.appendChild(h('button', {
        class: 'btn tiny danger', type: 'button', text: '삭제',
        onclick: () => {
          state.customRestaurants = (state.customRestaurants || []).filter((x) => x.id !== r.id);
          save();
          ui.foodResults = ui.foodResults.filter((x) => x.id !== r.id);
          renderFood();
          showToast('식당을 삭제했어요.');
        },
      }));
    }
    const row = h('li', { class: 'food-row' },
      h('div', { class: 'food-main' },
        h('div', { class: 'food-title' },
          h('span', { class: 'name', text: r.name }),
          h('span', { class: 'badge', text: tagText }),
        ),
        h('div', { class: 'food-addr', text: [r.addr, r.tel].filter(Boolean).join(' · ') || '주소 정보 없음' }),
        h('div', { class: 'food-meta' },
          r.menu ? h('span', { class: 'tag', text: r.menu }) : null,
        ),
      ),
      actions,
    );
    list.appendChild(row);
  });
  renderMapLinks();
}

function openMap(kind, r) {
  const q = encodeURIComponent([r.name, r.addr].filter(Boolean).join(' '));
  const url = kind === 'naver'
    ? `https://map.naver.com/p/search/${q}`
    : `https://map.kakao.com/link/search/${q}`;
  window.open(url, '_blank', 'noopener');
}

function renderMapLinks() {
  const wrap = $('mapLinks');
  clear(wrap);
  const q = [regionText(), state.food.query || '점심 맛집'].filter(Boolean).join(' ');
  $('mapHint').textContent = `‘${q}’로 지도 앱에서 바로 찾아볼 수 있어요.`;
  const links = [
    ['네이버 지도', `https://map.naver.com/p/search/${encodeURIComponent(q)}`],
    ['카카오맵', `https://map.kakao.com/link/search/${encodeURIComponent(q)}`],
    ['구글 지도', `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`],
  ];
  links.forEach(([label, url]) => {
    wrap.appendChild(h('a', { class: 'btn small', href: url, target: '_blank', rel: 'noopener noreferrer', text: label }));
  });
}

function setRoomRestaurant(r) {
  const room = currentRoom();
  if (!room) {
    showToast('먼저 모임방을 만들어 주세요.');
    return;
  }
  room.restaurant = [r.name, r.addr].filter(Boolean).join(' · ');
  if (!room.region && r.region) room.region = r.region;
  save();
  pushRoom(room, true);
  showToast(`‘${room.title}’ 식당을 ${r.name}(으)로 정했어요.`);
  if (!$('roomDetail').hidden) renderRoomDetail();
}

function restaurantSheet() {
  openSheet('식당 직접 추가', (body) => {
    const nameInput = h('input', { type: 'text', maxlength: '40', placeholder: '예: 시청 앞 칼국수' });
    const regionInput = h('input', { type: 'text', maxlength: '40', value: regionText(), placeholder: '예: 서울 중구' });
    const addrInput = h('input', { type: 'text', maxlength: '80', placeholder: '주소 (선택)' });
    const menuInput = h('input', { type: 'text', maxlength: '40', placeholder: '대표 메뉴 (선택)' });
    body.appendChild(fieldWrap('식당 이름', nameInput));
    body.appendChild(fieldWrap('지역', regionInput));
    body.appendChild(fieldWrap('주소', addrInput));
    body.appendChild(fieldWrap('대표 메뉴', menuInput));
    const actions = h('div', { class: 'sheet-actions' });
    actions.appendChild(h('button', { class: 'btn', type: 'button', text: '취소', onclick: closeSheet }));
    actions.appendChild(h('button', {
      class: 'btn primary', type: 'button', text: '추가',
      onclick: () => {
        const name = nameInput.value.trim();
        if (!name) { showToast('식당 이름을 넣어 주세요.'); nameInput.focus(); return; }
        const r = {
          id: uid('resto'),
          name,
          region: regionInput.value.trim(),
          addr: addrInput.value.trim(),
          menu: menuInput.value.trim(),
          tel: '',
          source: 'custom',
        };
        state.customRestaurants = (state.customRestaurants || []).concat(r);
        save();
        if (ui.foodSearched) ui.foodResults = [r].concat(ui.foodResults);
        closeSheet();
        renderFood();
        showToast(`${name}을(를) 추가했어요.`);
      },
    }));
    body.appendChild(actions);
    setTimeout(() => nameInput.focus(), 260);
  });
}

/* =========================================================
   Settings
   ========================================================= */
function renderSettings() {
  const s = state.settings;
  $('dataKeyInput').value = '';
  $('dataKeyInput').placeholder = s.dataKey ? `저장됨 · ${mask(s.dataKey)}` : '인증키 붙여넣기';
  $('dataKeyState').textContent = s.dataKey
    ? `저장된 키 ${mask(s.dataKey)} — 화면에는 가려서 표시돼요.`
    : '아직 인증키가 없어요. 없어도 예시·직접 추가 식당으로 쓸 수 있어요.';

  $('sbUrlInput').value = s.sbUrl || '';
  $('sbKeyInput').value = '';
  $('sbKeyInput').placeholder = s.sbKey ? `저장됨 · ${mask(s.sbKey)}` : 'eyJhbGci… anon key';
  $('sbState').textContent = s.sbUrl
    ? `연결 대상 ${hostOf(s.sbUrl)} · ${ui.sbStatus || '연결 테스트를 눌러 확인해 보세요.'}`
    : '아직 공용 DB가 연결되지 않았어요. 이 기기에만 저장돼요.';

  $('sqlText').textContent = SQL_SCHEMA;
  $('appVersion').textContent = APP_VERSION;

  const used = (() => {
    try { return new Blob([JSON.stringify(state)]).size; } catch { return 0; }
  })();
  $('storageState').textContent = `저장된 데이터 ${(used / 1024).toFixed(1)}KB · 모임 ${Object.keys(state.rooms).length}개 · 멤버 ${state.buddies.length}명 · 기록 ${state.history.length}개`;
  applyTheme();
}

function saveDataKey() {
  const val = $('dataKeyInput').value.trim();
  if (!val) { showToast('인증키를 입력해 주세요.'); $('dataKeyInput').focus(); return; }
  state.settings.dataKey = val;
  save();
  ui.foodSearched = false;
  renderSettings();
  showToast(`인증키를 저장했어요 (${mask(val)}).`);
}

function clearDataKey() {
  state.settings.dataKey = '';
  save();
  renderSettings();
  showToast('인증키를 지웠어요.');
}

function saveSb() {
  const url = $('sbUrlInput').value.trim();
  const key = $('sbKeyInput').value.trim() || state.settings.sbKey;
  if (!url) { showToast('프로젝트 URL을 넣어 주세요.'); $('sbUrlInput').focus(); return; }
  if (!/^https:\/\/.+/.test(url)) { showToast('https://로 시작하는 URL을 넣어 주세요.'); return; }
  if (!key) { showToast('anon key를 넣어 주세요.'); $('sbKeyInput').focus(); return; }
  state.settings.sbUrl = url.replace(/\/+$/, '');
  state.settings.sbKey = key;
  save();
  ui.sbStatus = '';
  renderSettings();
  showToast('공용 DB 설정을 저장했어요. 연결 테스트를 눌러 확인해 보세요.');
  const room = currentRoom();
  if (room) startSync(room);
}

async function testSb() {
  const url = $('sbUrlInput').value.trim();
  const key = $('sbKeyInput').value.trim() || state.settings.sbKey;
  if (!url || !key) { showToast('URL과 anon key를 먼저 넣어 주세요.'); return; }
  const btn = $('btnTestSb');
  btn.disabled = true;
  btn.textContent = '확인 중…';
  const prev = { url: state.settings.sbUrl, key: state.settings.sbKey };
  state.settings.sbUrl = url.replace(/\/+$/, '');
  state.settings.sbKey = key;
  try {
    await sb.test();
    ui.sbStatus = '연결 성공 · 테이블이 준비됐어요.';
    ui.sbOk = true;
    save();
    showToast('연결 성공! 응답이 자동으로 동기화돼요.');
  } catch (err) {
    ui.sbOk = false;
    state.settings.sbUrl = prev.url;
    state.settings.sbKey = prev.key;
    ui.sbStatus = `연결 실패 · ${err.message}`;
    showToast(err.message);
  } finally {
    btn.disabled = false;
    btn.textContent = '연결 테스트';
    renderSettings();
  }
}

function clearSb() {
  confirmSheet({
    title: '공용 DB 연결 해제',
    message: 'Supabase 설정을 지울까요? 이 기기의 모임과 응답은 그대로 남아요.',
    confirmText: '해제',
    danger: true,
  }).then((ok) => {
    if (!ok) return;
    state.settings.sbUrl = '';
    state.settings.sbKey = '';
    ui.sbStatus = '';
    save();
    stopSync();
    renderSettings();
    showToast('공용 DB 연결을 해제했어요.');
  });
}

function exportData() {
  const payload = JSON.stringify(state, null, 2);
  const blob = new Blob([payload], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `sshr-lunch-backup-${isoDate()}.json`;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  showToast('백업 파일을 내려받았어요.');
}

function importData() {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'application/json,.json';
  input.addEventListener('change', () => {
    const file = input.files && input.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result));
        if (!parsed || typeof parsed !== 'object' || !parsed.settings) throw new Error('형식이 달라요');
        confirmSheet({
          title: '데이터 가져오기',
          message: '지금 이 기기의 데이터를 백업 파일 내용으로 바꿀까요?',
          confirmText: '가져오기',
        }).then((ok) => {
          if (!ok) return;
          const base = blankState();
          state = { ...base, ...parsed, settings: { ...base.settings, ...(parsed.settings || {}) } };
          save();
          renderAll();
          showToast('백업을 가져왔어요.');
        });
      } catch {
        showToast('백업 파일을 읽지 못했어요.');
      }
    };
    reader.readAsText(file);
  });
  input.click();
}

function resetAll() {
  confirmSheet({
    title: '전체 초기화',
    message: '이 기기에 저장된 메뉴 기록·멤버·모임·설정을 모두 지워요. 공용 DB의 응답은 남아 있어요.',
    confirmText: '모두 지우기',
    danger: true,
  }).then((ok) => {
    if (!ok) return;
    stopSync();
    try { localStorage.removeItem(STORE_KEY); } catch { /* noop */ }
    state = blankState();
    ui.picked = null;
    ui.excluded = [];
    save();
    renderAll();
    setTab('pick');
    showToast('모두 초기화했어요.');
  });
}

/* =========================================================
   Deep link & init
   ========================================================= */
async function handleDeepLink() {
  const params = new URLSearchParams(location.search);
  const id = (params.get('room') || '').trim();
  if (!id) return;
  let room = state.rooms[id];
  if (!room && sb.ready()) {
    try {
      const remote = await sb.fetchRoom(id);
      if (remote) {
        room = {
          ...remote,
          members: remote.members || [],
          rsvps: remote.rsvps || {},
          menus: remote.menus || [],
          date: remote.date || isoDate(),
          time: remote.time || '12:00',
        };
        state.rooms[id] = room;
        save();
      }
    } catch (err) {
      console.warn('room fetch failed', err);
    }
  }
  if (!room) {
    room = {
      id,
      title: '초대받은 점심 모임',
      date: isoDate(),
      time: '12:00',
      region: '',
      restaurant: '',
      menus: [],
      members: [],
      rsvps: {},
      createdAt: nowISO(),
      updatedAt: nowISO(),
    };
    state.rooms[id] = room;
    save();
  }
  state.activeRoomId = id;
  setTab('room');
  openRoom(id, false);
  if (!(room.members || []).length && !Object.keys(room.rsvps || {}).length) {
    showToast('초대 링크로 들어왔어요. 아래에서 이름을 입력해 응답해 주세요.');
  }
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;
  if (!location.protocol.startsWith('http')) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => { /* offline cache is optional */ });
  });
}

function renderAll() {
  renderFilters();
  renderRecent();
  renderMenuManage();
  renderRooms();
  renderBuddies();
  renderGroups();
  renderRegionSelect();
  renderFood();
  renderSettings();
  updatePickHint();
}

function bindEvents() {
  $('btnPick').addEventListener('click', drawPick);
  $('btnPickAgain').addEventListener('click', drawPick);
  $('btnPickExclude').addEventListener('click', excludeAndPick);
  $('btnEatToday').addEventListener('click', logEatToday);
  $('btnHideMenu').addEventListener('click', hidePickedMenu);
  $('btnAddMenu').addEventListener('click', menuSheet);

  $('btnNewRoom').addEventListener('click', () => roomSheet(null));
  $('btnBackRooms').addEventListener('click', () => {
    showRoomDetail(false);
    renderRooms();
  });
  $('btnInvite').addEventListener('click', () => {
    const card = $('inviteCard');
    card.hidden = !card.hidden;
    if (!card.hidden) {
      fillInvite();
      card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });
  $('btnRoomEdit').addEventListener('click', () => {
    const room = state.rooms[state.activeRoomId];
    if (room) roomSheet(room);
  });
  $('btnRoomDelete').addEventListener('click', deleteRoom);
  $('btnRefresh').addEventListener('click', () => {
    const room = state.rooms[state.activeRoomId];
    if (room) syncRoomNow(room, true);
  });
  $('btnCopyInvite').addEventListener('click', copyInvite);
  $('btnShareInvite').addEventListener('click', shareInvite);

  $('selfName').addEventListener('change', () => {
    const v = $('selfName').value;
    $('selfNameInputWrap').hidden = v !== '__custom';
    if (v !== '__custom') loadSelfFromMember(v);
  });
  $('selfStatus').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-status]');
    if (!btn) return;
    ui.selfStatus = btn.dataset.status;
    $$('#selfStatus button').forEach((b) => b.classList.toggle('on', b === btn));
  });
  $('btnSubmitRsvp').addEventListener('click', submitRsvp);

  $('mateSubTabs').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-sub]');
    if (!btn) return;
    ui.mateSub = btn.dataset.sub;
    $$('#mateSubTabs button').forEach((b) => b.classList.toggle('on', b === btn));
    $('subBuddies').hidden = ui.mateSub !== 'buddies';
    $('subGroups').hidden = ui.mateSub !== 'groups';
  });
  $('btnAddBuddy').addEventListener('click', () => buddySheet(null));
  $('btnAddGroup').addEventListener('click', () => groupSheet(null));
  $('mateSearch').addEventListener('input', renderBuddies);

  $('btnSearchFood').addEventListener('click', searchFood);
  $('btnAddRestaurant').addEventListener('click', restaurantSheet);
  $('foodQuery').addEventListener('keydown', (e) => { if (e.key === 'Enter') searchFood(); });

  $('btnSaveDataKey').addEventListener('click', saveDataKey);
  $('btnClearDataKey').addEventListener('click', clearDataKey);
  $('btnSaveSb').addEventListener('click', saveSb);
  $('btnTestSb').addEventListener('click', testSb);
  $('btnClearSb').addEventListener('click', clearSb);
  $('btnCopySql').addEventListener('click', async () => {
    const ok = await copyText(SQL_SCHEMA);
    showToast(ok ? 'SQL을 복사했어요.' : '복사하지 못했어요.');
  });
  $('themeSeg').addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-theme]');
    if (!btn) return;
    state.settings.theme = btn.dataset.theme;
    save();
    applyTheme();
    showToast('테마를 바꿨어요.');
  });
  $('btnExport').addEventListener('click', exportData);
  $('btnImport').addEventListener('click', importData);
  $('btnReset').addEventListener('click', resetAll);

  $('sheetClose').addEventListener('click', closeSheet);
  $('sheetBackdrop').addEventListener('click', closeSheet);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !$('sheet').hidden) closeSheet();
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      const room = state.rooms[state.activeRoomId];
      if (room && sb.ready()) syncRoomNow(room, false);
    }
  });
}

function init() {
  loadState();
  $('todayLine').textContent = todayLineText();
  applyTheme();
  bindNavigation();
  bindEvents();
  renderAll();
  setTab('pick');
  if (state.settings.sbUrl && state.settings.sbKey) {
    sb.test().then(() => { ui.sbStatus = '연결됨'; ui.sbOk = true; })
      .catch((err) => { ui.sbStatus = `연결 실패 · ${err.message}`; ui.sbOk = false; })
      .finally(() => { if (ui.tab === 'settings') renderSettings(); });
  }
  registerServiceWorker();
  handleDeepLink();
}

document.addEventListener('DOMContentLoaded', init);
