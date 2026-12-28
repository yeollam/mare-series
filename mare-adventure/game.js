'use strict';
/* =========================================================
   마레 어드벤처 — 1막 (근무 1~3일차)
   ========================================================= */

/* ---------- 시간 ---------- */
// 게임 시각 t = 22:00부터 흐른 분(소수). 06:00 = 480
const T = s => { const p = s.split(':').map(Number); const h = p[0], m = p[1], sec = p[2] || 0; return ((h < 12 ? h + 24 : h) - 22) * 60 + m + sec / 60; };
const pad = n => String(n).padStart(2, '0');
function hms(t, withSec = true) {
  let sec = Math.floor(t * 60 + 1e-6) + 22 * 3600;
  if (t < 0) sec = 22 * 3600 + Math.round(t * 60);
  const h = Math.floor(sec / 3600) % 24, m = Math.floor(sec / 60) % 60, s = sec % 60;
  return withSec ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(h)}:${pad(m)}`;
}
const MS_PER_GAME_MIN = 3000; // 1배속: 게임 1분 = 실제 3초 → 8시간 = 24분

/* ---------- 근무일 데이터 ---------- */
const DOW = ['일', '월', '화', '수', '목', '금', '토'];
const DAYDATE = { 1: 12, 2: 13, 3: 14, 4: 15, 5: 16, w1: 17, w2: 18, 6: 19, 7: 20, 8: 21, 9: 22 };
function dateOf(day, after) { // 근무일의 날짜 (자정 이후면 다음 날)
  return new Date(2018, 10, DAYDATE[day] + (after ? 1 : 0));
}
function ymd(d) { return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; }
function dotDate(d) { return `${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}`; }
function dateAt(day, t) { return dateOf(day, t >= 120); }

const LOGS = {
  1: [['23:58:12', 'IN', 'A-0381'], ['00:03:47', 'IN', 'A-0382'], ['00:03:49', 'IN', 'C-0383'], ['00:11:30', 'IN', 'A-0384'], ['00:26:05', 'IN', 'F-0385'], ['01:44:18', 'OUT', 'A-0381'], ['02:02:51', 'OUT', 'C-0383'], ['03:15:09', 'OUT', 'F-0385']],
  2: [['23:49:40', 'IN', 'A-0386'], ['23:49:42', 'IN', 'A-0387'], ['00:15:23', 'IN', 'C-0388'], ['00:15:26', 'IN', 'C-0389'], ['00:15:28', 'IN', 'A-0390'], ['00:52:01', 'IN', 'A-0391'], ['01:07:33', 'IN', 'S-0392'], ['01:58:47', 'OUT', 'A-0386'], ['02:40:16', 'OUT', 'C-0388'], ['02:40:19', 'OUT', 'A-0391'], ['03:33:03', 'OUT', 'S-0392']],
  3: [['23:31:55', 'IN', 'A-0393'], ['23:32:01', 'IN', 'C-0394'], ['00:20:44', 'IN', 'A-0395'], ['00:47:12', 'IN', 'A-0396'], ['00:47:15', 'IN', 'A-0397'], ['01:30:08', 'IN', 'C-0398'], ['02:11:59', 'IN', 'A-0399'], ['02:58:30', 'OUT', 'A-0393'], ['03:00:00', 'OUT', 'C-0394'], ['03:41:27', 'OUT', 'A-0396'], ['03:41:30', 'OUT', 'A-0397'], ['04:04:04', 'OUT', 'A-0399']]
};
const ANSWER = { 1: { in: 5, out: 3 }, 2: { in: 7, out: 4 }, 3: { in: 7, out: 5 } };
const LAST_DAY = 6;

/* ---------- 저장 ---------- */
const KEY = 'mare-adventure-v1';
function fresh() {
  return { v: 1, started: false, day: 1, t: -2, running: false, ended: false, speed: 2, sound: true,
    diaries: {}, notes: {}, reps: {}, evict: {}, fired: {}, msgs: [], prompt: null, unread: 0,
    ticket: false, flags: {}, memo: '', reported: {}, tasks: {}, hint: null, visited: {}, clues: [], seenLines: {} };
}
let S = fresh();
function load() { try { const j = localStorage.getItem(KEY); if (j) S = Object.assign(fresh(), JSON.parse(j)); } catch (e) { } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }
load();

/* ---------- 유틸 ---------- */
const $ = s => document.querySelector(s);
const el = (tag, attrs = {}, html = '') => { const e = document.createElement(tag); for (const k in attrs) { if (k === 'class') e.className = attrs[k]; else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]); else e.setAttribute(k, attrs[k]); } if (html) e.innerHTML = html; return e; };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- 소리 ---------- */
let AC = null;
function ac() { if (!AC) { try { AC = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { } } return AC; }
function beep(freq = 880, dur = .12, vol = .06, type = 'sine', when = 0) {
  if (!S.sound) return; const a = ac(); if (!a) return;
  const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.value = freq;
  const t0 = a.currentTime + when; g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + .01); g.gain.exponentialRampToValueAtTime(.0001, t0 + dur);
  o.connect(g).connect(a.destination); o.start(t0); o.stop(t0 + dur + .05);
}
function ding() { beep(1046, .12, .05); beep(1318, .18, .05, 'sine', .1); }
function warnSnd() { beep(330, .25, .05, 'square'); beep(262, .3, .05, 'square', .25); }
// 03:00~04:00 오르골 (마술쇼 음악)
const MELODY = [659, 784, 880, 784, 659, 523, 587, 659, 0, 659, 784, 880, 1047, 988, 880, 784, 0, 0];
let musicStep = 0, musicTimer = null;
function musicOn(on) {
  if (on && !musicTimer) {
    musicTimer = setInterval(() => { const f = MELODY[musicStep++ % MELODY.length]; if (f) { beep(f, .9, .012, 'triangle'); beep(f * 2, .5, .004, 'sine'); } }, 520);
  } else if (!on && musicTimer) { clearInterval(musicTimer); musicTimer = null; }
}

/* ---------- 토스트·모달 ---------- */
function toast(title, text, onclick) {
  const t = el('div', { class: 'toast' }, `<div class="tt">${esc(title)}</div><div class="tx">${text}</div>`);
  t.onclick = () => { if (onclick) onclick(); t.remove(); };
  const box = $('#toasts'); box.appendChild(t); while (box.children.length > (document.body.classList.contains('mob') ? 2 : 3)) box.firstChild.remove();
  setTimeout(() => t.classList.add('out'), 6500); setTimeout(() => t.remove(), 8000);
}
function modal(title, html, buttons = [{ label: '확인', primary: true }]) {
  return new Promise(res => {
    $('#mh').textContent = title; $('#mc').innerHTML = html; const f = $('#mf'); f.innerHTML = '';
    buttons.forEach((b, i) => { const x = el('button', { class: b.primary ? 'p' : '' }, esc(b.label)); x.onclick = () => { $('#modal').classList.add('hidden'); res(b.value !== undefined ? b.value : i); }; f.appendChild(x); });
    $('#modal').classList.remove('hidden');
  });
}

/* =========================================================
   창 관리
   ========================================================= */
const APPS = {
  browser: { title: '인터넷', icon: '🌐', color: '#2f6fd6' },
  portal: { title: '업무 포털', icon: '🏢', color: '#1d3150' },
  msg: { title: '사내 메신저', icon: '💬', color: '#e1c400' },
  hand: { title: '인수인계.jpg', icon: '📄', color: '#d8d2c2' },
  memo: { title: '메모장', icon: '📝', color: '#e8dc8f' }
};
const wins = {};
function openApp(id, opt) {
  if (id === 'portal') { openBrowser('portal', opt && opt.url); return; }
  if (id === 'browser') { const u = opt && opt.url; openBrowser(u && /^gw\.mare\.co\.kr/.test(norm(u)) ? 'portal' : 'web', u); return; }
  let w = wins[id];
  if (!w) {
    w = el('div', { class: 'win', id: 'w-' + id });
    const bar = el('div', { class: 'wbar' }, `<span class="wt">${APPS[id].title}</span>`);
    const mn = el('button', {}, '—'); mn.onclick = () => hideWin(id);
    const x = el('button', { class: 'x' }, '✕'); x.onclick = () => closeWin(id);
    bar.append(mn, x); w.append(bar, el('div', { class: 'wbody' }));
    w.addEventListener('mousedown', () => focusWin(id));
    $('#wins').appendChild(w); wins[id] = w;
    RENDER[id](w.querySelector('.wbody'), opt);
  } else if (opt) { RENDER[id](w.querySelector('.wbody'), opt); }
  w.classList.remove('hidden'); focusWin(id); renderTaskbar();
  if (id === 'msg') { S.unread = 0; save(); renderTaskbar(); scrollMsg(); }
}
let zTop = 200;
function focusWin(id) { if (wins[id]) wins[id].style.zIndex = ++zTop; }
function hideWin(id) { wins[id].classList.add('hidden'); renderTaskbar(); }
function closeWin(id) { wins[id].remove(); delete wins[id]; renderTaskbar(); if (id === 'browser') cctvStop(); }
function setTitle(id, t) { if (wins[id]) wins[id].querySelector('.wt').textContent = t; }

function renderIcons() {
  const box = $('#icons'); box.innerHTML = '';
  ['portal', 'browser', 'msg', 'hand', 'memo'].forEach(id => {
    const a = APPS[id];
    const b = el('button', { class: 'dicon' }, `<div class="ic" style="background:${a.color}">${a.icon}</div><div>${a.title}</div>`);
    b.onclick = () => openApp(id);
    box.appendChild(b);
  });
}
function renderTaskbar() {
  const box = $('#tapps'); box.innerHTML = '';
  ['browser', 'msg', 'hand', 'memo'].forEach(id => {
    if (!wins[id] && !(id === 'msg' && S.unread)) return;
    const a = APPS[id];
    const b = el('button', { class: 'tbtn' + (wins[id] && !wins[id].classList.contains('hidden') ? ' on' : '') + (id === 'msg' && S.unread ? ' blink' : '') }, `<span>${a.icon}</span><span class="tl">${id === 'browser' ? (curTitle || a.title) : a.title}</span>${id === 'msg' && S.unread ? `<span class="bd">${S.unread}</span>` : ''}`);
    b.onclick = () => { if (wins[id] && !wins[id].classList.contains('hidden') && +wins[id].style.zIndex === zTop) hideWin(id); else openApp(id); };
    box.appendChild(b);
  });
}

/* =========================================================
   브라우저
   ========================================================= */
let hist = [], hpos = -1, curTitle = '';
const TABS = { portal: { hist: [], hpos: -1, title: 'MARE 업무 포털' }, web: { hist: [], hpos: -1, title: 'Boda' } };
let curTab = 'web';
function openBrowser(tab, url) {
  let w = wins.browser;
  if (!w) {
    w = el('div', { class: 'win', id: 'w-browser' });
    const bar = el('div', { class: 'wbar' }, `<span class="wt">인터넷</span>`);
    const mn = el('button', {}, '—'); mn.onclick = () => hideWin('browser');
    const x = el('button', { class: 'x' }, '✕'); x.onclick = () => closeWin('browser');
    bar.append(mn, x); w.append(bar, el('div', { class: 'wbody' }));
    w.addEventListener('mousedown', () => focusWin('browser'));
    $('#wins').appendChild(w); wins.browser = w;
    RENDER.browser(w.querySelector('.wbody'));
  }
  w.classList.remove('hidden'); focusWin('browser');
  switchTab(tab, url);
  renderTaskbar();
}
function switchTab(t, url) {
  TABS[curTab].hist = hist; TABS[curTab].hpos = hpos;
  curTab = t; hist = TABS[t].hist; hpos = TABS[t].hpos;
  if (url) nav(url);
  else if (hpos < 0) nav(t === 'portal' ? 'gw.mare.co.kr' : 'www.boda.com');
  else go(hist[hpos]);
  drawTabs();
}
function drawTabs() {
  const b = $('#bTabs'); if (!b) return;
  b.innerHTML = '';
  [['portal', '🏢'], ['web', '🌐']].forEach(([k, ic]) => { const x = el('button', { class: k === curTab ? 'on' : '' }, `${ic} <span>${esc(TABS[k].title)}</span>`); x.onclick = () => { if (k !== curTab) switchTab(k); }; b.appendChild(x); });
}
const RENDER = {};
RENDER.browser = (body, opt) => {
  if (!body.querySelector('.br')) {
    body.innerHTML = `<div class="br"><div class="btabs" id="bTabs"></div><div class="nav"><button id="bBack">◀</button><button id="bFwd">▶</button><button id="bRel">↻</button><form id="addrF"><input id="addr" autocomplete="off" spellcheck="false"></form><button id="bHome">⌂</button></div><div class="page" id="page"></div></div>`;
    $('#bBack').onclick = () => { if (hpos > 0) { hpos--; go(hist[hpos], true); } };
    $('#bFwd').onclick = () => { if (hpos < hist.length - 1) { hpos++; go(hist[hpos], true); } };
    $('#bRel').onclick = () => go(hist[hpos], true);
    $('#bHome').onclick = () => nav(curTab === 'portal' ? 'gw.mare.co.kr' : 'www.boda.com');
    $('#addrF').onsubmit = e => { e.preventDefault(); nav($('#addr').value); $('#addr').blur(); };
  }
};
function norm(u) {
  u = (u || '').trim(); if (!u) return 'www.boda.com';
  u = u.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (!/[./]/.test(u) || /\s/.test(u)) return 'search.boda.com/?q=' + encodeURIComponent(u);
  const i = u.indexOf('/'); const host = (i < 0 ? u : u.slice(0, i)).toLowerCase(); return host + (i < 0 ? '' : u.slice(i));
}
function nav(u) { u = norm(u); hist = hist.slice(0, hpos + 1); hist.push(u); hpos = hist.length - 1; go(u); }
function go(u, quiet) {
  if (!wins.browser) return;
  cctvStop();
  $('#addr').value = 'http://' + u;
  $('#bBack').disabled = hpos <= 0; $('#bFwd').disabled = hpos >= hist.length - 1;
  const page = $('#page'); page.scrollTop = 0; page.innerHTML = '';
  const host = u.split('/')[0]; const path = u.slice(host.length) || '/';
  const site = SITES[host] || SITES._nohost;
  const title = site(page, path, u) || host;
  trackVisit(u);
  S.vu = S.vu || {}; if (!S.vu[u]) { S.vu[u] = 1; save(); }
  markVisited(page, u);
  curTitle = title; TABS[curTab].title = title; drawTabs(); setTitle('browser', title + ' - 인터넷'); renderTaskbar();
}

/* ---------- 사이트들 ---------- */
const SITES = {};
SITES._nohost = (p, path, u) => {
  const host = u.split('/')[0];
  p.innerHTML = `<div style="padding:48px 28px;max-width:640px;color:#333"><div style="font-size:42px;color:#9aa">⚠</div><h2 style="font-size:20px;font-weight:500;margin:14px 0">이 페이지를 표시할 수 없습니다</h2><p style="line-height:1.9;color:#555;font-size:13.5px">· 주소가 올바른지 확인하세요: <b>${esc(host)}</b><br>· 인터넷 연결을 확인하세요.</p></div>`;
  return '페이지를 표시할 수 없음';
};

/* 찾아 (검색) */
const SEARCH_DB = [
  { k: ['마레 어드벤처', '마레어드벤처', '마레 어드벤쳐', '마레어드벤쳐', '폐놀이공원', '폐 놀이공원', '바닷가 놀이공원'], url: 'bamboard.net/horror/48213', t: '마레 어드벤처 담력훈련 후기 (실화) - 밤바다 괴담 게시판', d: '어제 동기들이랑 마레 어드벤처 갔다옴. 폐장한 지 5년 된 바닷가 놀이공원 ㅇㅇ 11시 반쯤 도착했는데 정문 쪽에 불이 켜져 있어서…', dt: '2018.10.24' },
  { k: ['마레 어드벤처', '마레어드벤처', '마레 어드벤쳐', '마레어드벤쳐', '폐허', '폐허탐방', '폐놀이공원', '폐 놀이공원'], url: 'blog.paheo.kr/ruinhunter/112', t: '[폐허탐방] 바닷가 폐놀이공원 마레 어드벤처 (2018.10) : 폐허 수집가', d: '펜스 너머로 본 마레 어드벤처. 회전목마는 녹슬었고 대관람차는 멈춰 있다. 언덕 위 끝에 검게 탄 건물이…', dt: '2018.10.14' },
  { k: ['마레 어드벤처', '마레어드벤처', '마레 어드벤쳐', '침입', '공포체험', '흉가'], url: 'playon.tv/watch/x7Kq2', t: '[공포체험] 마레 어드벤처 침입 시도 (경비한테 걸림) - PlayOn', d: '흉가탐험대 고스트런 · 조회수 4.2만회 · 10/25 밤 동쪽 담 넘다가 경비원한테 걸림…', dt: '2018.10.26' },
  { k: ['담력훈련', '담력 훈련', '담력'], url: 'bamboard.net/horror/48213', t: '마레 어드벤처 담력훈련 후기 (실화) - 밤바다 괴담 게시판', d: '멤버는 나, ███, ███, ███ 이렇게 4명. 실명이라 가림. 드래그하면 보임ㅋㅋ 지인들만…', dt: '2018.10.24' },
  { k: ['마레', '주식회사 마레', '㈜마레', '마레 아쿠아리움', '마레아쿠아리움'], url: 'www.mare.co.kr', t: '㈜마레 — 바다를 닮은 휴식', d: '㈜마레는 해양 테마 레저 시설을 운영합니다. 마레 아쿠아리움 · 마레 리조트 · 인재 채용', dt: '' },
  { k: ['마레 업무 포털', '업무포털', 'gw.mare'], url: 'gw.mare.co.kr', t: 'MARE 업무 포털', d: '㈜마레 임직원 전용 업무 포털입니다.', dt: '' },
  { k: ['괴담', '괴담 게시판', '밤바다'], url: 'bamboard.net/horror', t: '밤바다 괴담 게시판', d: '실화 괴담, 체험담, 흉가·폐허 후기', dt: '' },
  { k: ['타임캡슐', 'timecapsule'], url: 'timecapsule.org', t: '타임캡슐 — 인터넷의 옛 모습을 보관합니다', d: '주소를 입력하면 저장된 옛 웹페이지를 볼 수 있습니다.', dt: '' }
];
SITES['www.boda.com'] = p => {
  p.innerHTML = `<div style="display:flex;flex-direction:column;align-items:center;padding-top:12vh;gap:22px">
  <div style="font-size:46px;font-weight:700;letter-spacing:-.01em;font-family:Georgia,serif"><span style="color:#1f6fb5">B</span><span style="color:#2a9fd6">o</span><span style="color:#16a3a0">d</span><span style="color:#1f6fb5">a</span></div>
  <form id="sf" style="display:flex;width:min(560px,90%)"><input id="sq" class="sel" style="flex:1;height:42px;border:2px solid #2f6fd6;border-right:0;padding:0 12px;font-size:15px;border-radius:3px 0 0 3px;-webkit-user-select:text;user-select:text;min-width:0" placeholder="검색어를 입력하세요"><button style="width:70px;background:#2f6fd6;color:#fff;border:0;font-size:14px;border-radius:0 3px 3px 0">검색</button></form>
  <div style="font-size:12px;color:#888">실시간 검색어 · 1 수능 D-2 · 2 첫눈 · 3 김장 · 4 블랙프라이데이</div></div>`;
  $('#sf').onsubmit = e => { e.preventDefault(); nav('search.boda.com/?q=' + encodeURIComponent($('#sq').value)); };
  return 'Boda';
};
SITES['search.boda.com'] = (p, path) => {
  const q = decodeURIComponent((path.split('q=')[1] || '').replace(/\+/g, ' ')).trim();
  const qn = q.replace(/\s+/g, ' ').toLowerCase();
  const seen = new Set(); const res = [];
  if (qn) SEARCH_DB.forEach(r => { if ((!r.from || S.day >= r.from) && r.k.some(k => qn.includes(k.toLowerCase()))) { if (!seen.has(r.url)) { seen.add(r.url); res.push(r); } } });
  p.innerHTML = `<div style="padding:16px 22px;max-width:760px"><form id="sf" style="display:flex;margin-bottom:18px"><input id="sq" value="${esc(q)}" style="flex:1;height:36px;border:2px solid #2f6fd6;border-right:0;padding:0 10px;font-size:14px;-webkit-user-select:text;user-select:text;min-width:0"><button style="width:64px;background:#2f6fd6;color:#fff;border:0">검색</button></form>
  <div style="font-size:12px;color:#888;margin-bottom:14px">웹문서 검색결과 ${res.length}건</div>
  ${res.length ? res.map(r => `<div style="margin-bottom:20px"><a href="#" data-u="${r.url}" style="color:#1a0dab;font-size:15px;text-decoration:none">${esc(r.t)}</a><div style="color:#1a7f37;font-size:12px;margin:3px 0">${r.url} ${r.dt ? '· ' + r.dt : ''}</div><div style="font-size:13px;color:#444;line-height:1.6">${esc(r.d)}</div></div>`).join('') : `<div style="font-size:14px;color:#555;line-height:2">'<b>${esc(q)}</b>'에 대한 검색결과가 없습니다.<br><span style="font-size:12.5px;color:#888">· 단어의 철자가 정확한지 확인해 보세요.<br>· 검색어의 단어 수를 줄이거나, 다른 검색어로 검색해 보세요.</span></div>`}</div>`;
  p.querySelectorAll('a[data-u]').forEach(a => a.onclick = e => { e.preventDefault(); nav(a.dataset.u); });
  $('#sf').onsubmit = e => { e.preventDefault(); nav('search.boda.com/?q=' + encodeURIComponent($('#sq').value)); };
  return (q || '검색') + ' : Boda 검색';
};

/* 밤바다 괴담 게시판 */
SITES['bamboard.net'] = (p, path) => {
  const head = `<div style="background:#0f1a2a;color:#cfd8e3;padding:12px 18px;display:flex;align-items:baseline;gap:12px"><b style="font-size:17px;color:#fff">밤바다</b><span style="font-size:12.5px;color:#8ea2ba">괴담 · 체험담 · 흉가/폐허 후기</span></div>`;
  if (path.startsWith('/horror/48213')) {
    p.innerHTML = head + `<div class="sel" style="max-width:760px;margin:0 auto;padding:18px 18px 40px;font-size:14px;line-height:1.95;color:#222">
<div style="font-size:12px;color:#6a7d93">괴담 게시판 &gt; 체험담</div>
<h2 style="font-size:19px;font-weight:500;margin:6px 0 4px">마레 어드벤처 담력훈련 후기 (실화)</h2>
<div style="font-size:12px;color:#888;border-bottom:1px solid #e3e7ec;padding-bottom:10px;margin-bottom:16px">밤산책러 · 2018.10.24 02:41 · 조회 1,284 · 추천 31</div>
<p>어제 동기들이랑 마레 어드벤처 갔다옴. 폐장한 지 5년 된 바닷가 놀이공원 ㅇㅇ</p>
<p>멤버는 나, <span class="bar">정민수</span>, <span class="bar">이하은</span>, <span class="bar">최준영</span> 이렇게 4명.<br>실명이라 가림. 드래그하면 보임ㅋㅋ 지인들만</p>
<p>11시 반쯤 도착했는데 정문 쪽에 불이 켜져 있어서 1차 놀람. 개찰구 4개 중에 하나만 빨간불이고 나머지는 초록불임. 전기 다 끊긴 줄 알았는데…</p>
<p>정문 옆 매표소 유리에 붙어 있던 스티커. 옛날 홈페이지 주소인 듯ㅋㅋ 다 바래서 잘 안 보임</p>
<img src="img/sticker.jpg" style="width:100%;max-width:560px;display:block;margin:6px 0 14px;border-radius:2px">
<p>담 넘으려는 순간 초소에서 경비원 아저씨가 손전등 들고 나옴. 명찰에 <span class="bar">김재훈</span> 이라고 써 있었음</p>
<p>근데 화를 낸 게 아니라 이상하게 조용하게 "여기 사람 들어가면 안 돼요. 빨간불 있는 데로는 절대" 이러심.<br>그래서 그냥 정문 앞에서 단체사진만 찍고 옴</p>
<img src="img/groupselfie.jpg" style="width:100%;max-width:420px;display:block;margin:8px 0 14px;border-radius:2px">
<p>근데 단톡방에 이 사진 올렸더니 <span class="bar">이하은</span>이 "우리 5명이었어?" 이럼.<br>다시 세 보니까 진짜 5명임. 맨 뒤에 한 명이 더 있음. 우리 중 아무도 모르는 애. 키 작고 머리에 귀 같은 거 달고 있었음</p>
<p>합성 아님. 진짜 우리 중에 아무도 모르는 애임. 그 시간에 애가 왜 거기 있음?</p>
<div style="border-top:1px solid #e3e7ec;margin-top:26px;padding-top:12px;font-size:13px;line-height:1.8">
<div style="font-weight:500;margin-bottom:8px">댓글 6</div>
${[['ㅇㅇ', '거기 원래 밤에 개찰구 불 켜져 있음. 나도 봄', '10.24'], ['무서운거못봄', '경비원 말 좀 소름이네 빨간불 있는 데로는 절대', '10.24'], ['서해안토박이', '거기 2013년에 불났던 데잖아. 어린이날에. 사람 죽었었음', '10.24'], ['ㅁㅁ', '사진 뒤에 애 누구예요? 개찰구 앞에', '10.25'], ['밤산책러', '그러니까 우리도 모름… 찍을 땐 진짜 없었음', '10.25'], ['ㅇㅇ', '머리에 토끼 귀 같은 거 쓰고 있네', '10.25']].map(c => `<div style="padding:7px 0;border-bottom:1px dashed #edf0f3"><b style="font-weight:500;color:#2a4a74">${c[0]}</b> <span style="color:#999;font-size:11px">${c[2]}</span><br>${c[1]}</div>`).join('')}
</div></div>`;
    S.flags.post = 1; save();
    return '마레 어드벤처 담력훈련 후기 (실화) - 밤바다';
  }
  p.innerHTML = head + `<div style="max-width:760px;margin:0 auto;padding:16px"><table style="width:100%;border-collapse:collapse;font-size:13px">${[['48213', '마레 어드벤처 담력훈련 후기 (실화)', '밤산책러', '10.24'], ['48190', '할머니 댁 다락방에서 들리던 소리', '청어', '10.23'], ['48177', '[펌] 새벽 3시에 엘리베이터 버튼 누르면 안 되는 이유', 'ㅇㅇ', '10.22'], ['48102', '군대 초소 근무 설 때 겪은 일', '예비역병장', '10.20'], ['48066', '폐교 탐방 후기 (사진 많음)', '폐허러버', '10.18']].map(r => `<tr style="border-bottom:1px solid #e6eaef"><td style="padding:9px 6px;color:#999;width:56px">${r[0]}</td><td style="padding:9px 6px"><a href="#" data-n="${r[0]}" style="color:#222;text-decoration:none">${r[1]}</a></td><td style="padding:9px 6px;color:#666;width:90px">${r[2]}</td><td style="padding:9px 6px;color:#999;width:50px">${r[3]}</td></tr>`).join('')}</table></div>`;
  p.querySelectorAll('a[data-n]').forEach(a => a.onclick = e => { e.preventDefault(); nav(a.dataset.n === '48213' ? 'bamboard.net/horror/48213' : 'bamboard.net/horror/deleted'); });
  if (path.startsWith('/horror/deleted')) p.innerHTML = head + `<div style="padding:40px;text-align:center;color:#777">삭제되었거나 존재하지 않는 게시물입니다.</div>`;
  return '밤바다 괴담 게시판';
};

/* 폐허 블로그 */
SITES['blog.paheo.kr'] = (p) => {
  p.innerHTML = `<div style="background:#f4f1ea;min-height:100%"><div style="background:#3b3a36;color:#eee;padding:14px 20px"><b style="font-size:16px">폐허 수집가</b> <span style="font-size:12px;color:#bbb">사라진 장소들을 기록합니다</span></div>
<div class="sel" style="max-width:720px;margin:0 auto;padding:20px 18px 40px;background:#fff;min-height:80vh;font-size:14px;line-height:1.95;color:#333">
<div style="font-size:12px;color:#998">폐허탐방 · 2018.10.14</div>
<h2 style="font-size:19px;font-weight:500;margin:6px 0 18px">[폐허탐방] 바닷가 폐놀이공원 마레 어드벤처 (2018.10)</h2>
<p>서해안 국도를 타고 가다 보면 언덕 위에 멈춘 대관람차가 보인다. 1995년에 개장해서 2013년 어린이날 화재 뒤로 문을 닫은 마레 어드벤처.</p>
<img src="img/ruin.jpg" style="width:100%;margin:12px 0;border-radius:2px">
<p>정문은 펜스로 막혀 있고 안으로는 못 들어간다. 펜스 너머로 녹슨 회전목마와 잡초 자란 광장이 보인다. 페인트는 다 바랬는데 정문 아치의 별 장식만 이상하게 멀쩡했다.</p>
<p>사진을 확대하면 언덕 맨 끝에 검게 탄 건물이 보인다. 화재가 난 어트랙션이라고 한다. 모자 모양 건물이었다는데 지금은 반쯤 무너져 형태만 남았다.</p>
<p>낮에 가서 그런지 무섭다기보다 쓸쓸했다. 입구 개찰구 위에 작은 불이 켜져 있던 게 조금 이상했지만, 아직 관리하는 회사가 있다고 하니 그런가 보다 했다.</p>
<p style="color:#999;font-size:12.5px">#폐허 #폐놀이공원 #마레어드벤처 #서해안</p>
<div style="border-top:1px solid #eee;margin-top:24px;padding-top:12px;font-size:13px">
<div style="font-weight:500;margin-bottom:6px">댓글 5</div>
<div style="padding:7px 0;border-bottom:1px dashed #eee"><b style="font-weight:500">night_gate</b> <span style="color:#aaa;font-size:11px">2018.10.16</span><br>밤에 가보세요 개찰구 불 켜져 있음</div>
<div style="padding:7px 0;border-bottom:1px dashed #eee"><b style="font-weight:500">폐허 수집가</b> <span style="color:#aaa;font-size:11px">2018.10.16</span><br>밤엔 무서워서 못 가요ㅋㅋ</div>
<div style="padding:7px 0"><b style="font-weight:500">night_gate</b> <span style="color:#aaa;font-size:11px">2018.10.17</span><br>하나만 빨간불이에요</div>
<div style="padding:7px 0;border-top:1px dashed #eee"><b style="font-weight:500">아카이브덕후</b> <span style="color:#aaa;font-size:11px">2018.10.20</span><br>옛날 홈페이지 타임캡슐에 남아 있는 거 아세요? 목록엔 5월 4일 거 하나뿐인데, 불난 다음 날 저장본도 있었어요. 목록에서만 지워졌고 주소에 날짜 바꿔 넣으면 아직 열려요ㅋㅋ</div>
<div style="padding:7px 0"><b style="font-weight:500">폐허 수집가</b> <span style="color:#aaa;font-size:11px">2018.10.20</span><br>오 진짜네요;; 화면엔 휴장 안내 한 줄뿐인데, 주소 앞에 view-source: 붙여서 소스 보니까 직원용 페이지 주소가 주석으로 숨어 있네요</div>
</div></div></div>`;
  return '[폐허탐방] 바닷가 폐놀이공원 마레 어드벤처 : 폐허 수집가';
};

/* 동영상 */
SITES['playon.tv'] = (p) => {
  p.innerHTML = `<div style="background:#111;min-height:100%;color:#eee"><div style="padding:10px 16px;font-weight:700;color:#ff5a3c">▶ PlayOn</div>
<div style="max-width:820px;margin:0 auto;padding:0 12px 40px">
<div id="vp" style="position:relative;aspect-ratio:16/9;background:#000;display:flex;align-items:center;justify-content:center;cursor:pointer"><div style="font-size:54px;opacity:.85">▶</div><canvas id="vc" width="160" height="90" style="position:absolute;inset:0;width:100%;height:100%;display:none;image-rendering:pixelated"></canvas><div id="vm" style="position:absolute;bottom:14px;left:0;right:0;text-align:center;font-size:13px;color:#ddd"></div></div>
<h2 style="font-size:17px;font-weight:500;margin:14px 0 6px">[공포체험] 마레 어드벤처 침입 시도 (경비한테 걸림)</h2>
<div style="font-size:12.5px;color:#aaa">흉가탐험대 고스트런 · 조회수 4.2만회 · 2018. 10. 26.</div>
<div class="sel" style="background:#1d1d1d;border-radius:6px;padding:12px;margin:12px 0;font-size:13px;line-height:1.8;color:#ccc">10/25 밤 마레 어드벤처 동쪽 담 넘다가 경비원한테 걸렸습니다ㅋㅋ<br>영상 중간에 끊긴 건 카메라 배터리 문제예요.<br>담 안쪽에서 사람 봤다는 장면은 2분 40초쯤.</div>
<div class="sel" style="font-size:13px;line-height:1.8">
<div style="font-weight:500;margin:10px 0">댓글 214개</div>
<div style="padding:8px 0;border-bottom:1px solid #2a2a2a"><span style="font-size:11px;background:#333;padding:1px 6px;border-radius:8px;color:#bbb">📌 고정됨</span><br><b style="font-weight:500">흉가탐험대 고스트런</b> <span style="color:#888;font-size:11px">2018.11.02</span><br>같이 갔던 친구 아직 연락 안 됩니다. 혹시 보신 분 연락주세요.</div>
<div style="padding:8px 0;border-bottom:1px solid #2a2a2a"><b style="font-weight:500">구독자1</b> <span style="color:#888;font-size:11px">2018.10.26</span><br>2:40 진짜 사람 있네 소름</div>
<div style="padding:8px 0;border-bottom:1px solid #2a2a2a"><b style="font-weight:500">ㄷㄷ</b> <span style="color:#888;font-size:11px">2018.10.27</span><br>영상 2:40부터 안 나오는데요?</div>
<div style="padding:8px 0;border-bottom:1px solid #2a2a2a"><b style="font-weight:500">현지인</b> <span style="color:#888;font-size:11px">2018.10.28</span><br>경비원 바뀐 것 같던데. 요즘 초소에 다른 사람 있음</div>
<div style="padding:8px 0"><b style="font-weight:500">고스트런팬</b> <span style="color:#888;font-size:11px">2018.11.03</span><br>장난이죠? 친구분 연락 됐어요?</div>
</div></div></div>`;
  let raf = null;
  $('#vp').onclick = () => {
    const c = $('#vc'), x = c.getContext('2d'); c.style.display = 'block'; $('#vm').textContent = '';
    const t0 = performance.now();
    const loop = () => {
      const im = x.createImageData(160, 90); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 90; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0);
      if (performance.now() - t0 < 2600) raf = requestAnimationFrame(loop); else { c.style.display = 'none'; $('#vm').textContent = '재생할 수 없는 구간입니다 (2:40 ~)'; }
    }; loop();
  };
  return '[공포체험] 마레 어드벤처 침입 시도 - PlayOn';
};

/* 옛 홈페이지 (현재: 연결 불가) */
SITES['www.mareadventure.co.kr'] = SITES['mareadventure.co.kr'] = (p) => {
  p.innerHTML = `<div style="padding:48px 28px;max-width:640px;color:#333"><div style="font-size:42px;color:#9aa">⚠</div><h2 style="font-size:20px;font-weight:500;margin:14px 0">이 페이지를 표시할 수 없습니다</h2><p style="line-height:1.9;color:#555;font-size:13.5px">서버 <b>www.mareadventure.co.kr</b>을(를) 찾을 수 없습니다.<br>사이트가 폐쇄되었거나 주소가 변경되었을 수 있습니다.</p><div style="margin-top:22px;padding:12px 14px;background:#f5f7fa;border:1px solid #dde3ea;border-radius:4px;font-size:13px;line-height:1.8">이 주소의 예전 모습이 <b>타임캡슐</b>에 저장되어 있을 수 있습니다.<br><a href="#" id="tcl" style="color:#1a0dab">타임캡슐에서 www.mareadventure.co.kr 찾아보기 →</a></div></div>`;
  $('#tcl').onclick = e => { e.preventDefault(); nav('timecapsule.org/web/www.mareadventure.co.kr'); };
  return '페이지를 표시할 수 없음';
};

/* 타임캡슐 (가상 웹 아카이브) */
const TC_SAVES = ['20130504'];
SITES['timecapsule.org'] = (p, path) => {
  const top = (inner) => `<div style="background:#1f2b38;color:#d5dde6;padding:10px 16px;font-size:12.5px;display:flex;gap:14px;align-items:center;flex-wrap:wrap"><b style="color:#fff;letter-spacing:.08em">⏳ 타임캡슐</b>${inner}</div>`;
  const m = path.match(/^\/web\/(\d{8})?\/?(.*)$/);
  if (!m) {
    p.innerHTML = top('') + `<div style="max-width:640px;margin:60px auto;padding:0 18px;text-align:center"><div style="font-size:15px;margin-bottom:14px;color:#333">인터넷의 옛 모습을 보관합니다</div><form id="tf" style="display:flex"><input id="tq" placeholder="주소 입력 (예: www.example.co.kr)" style="flex:1;height:40px;border:1px solid #9aa8b8;padding:0 10px;-webkit-user-select:text;user-select:text;min-width:0"><button style="width:80px;background:#1f2b38;color:#fff;border:0">찾기</button></form></div>`;
    $('#tf').onsubmit = e => { e.preventDefault(); nav('timecapsule.org/web/' + norm($('#tq').value)); };
    return '타임캡슐';
  }
  const date = m[1], target = (m[2] || '').replace(/^www\./, '');
  if (target !== 'mareadventure.co.kr' && !target.startsWith('mareadventure.co.kr/')) {
    p.innerHTML = top('') + `<div style="padding:50px 20px;text-align:center;color:#555">'<b>${esc(m[2] || '')}</b>'의 저장본이 없습니다.</div>`; return '타임캡슐';
  }
  if (!date) {
    p.innerHTML = top('') + `<div style="max-width:640px;margin:40px auto;padding:0 18px;font-size:13.5px;line-height:1.9;color:#333"><b>www.mareadventure.co.kr</b>의 저장본 <b>${TC_SAVES.length}개</b><div style="font-size:12px;color:#999;margin-top:4px">※ 일부 저장본은 사이트 운영자 요청으로 목록에서 숨김 처리되었습니다.</div><div style="margin-top:14px;border:1px solid #dde3ea;border-radius:4px">${TC_SAVES.map(d => `<a href="#" data-d="${d}" style="display:block;padding:10px 14px;color:#1a0dab;text-decoration:none">${d.slice(0, 4)}년 ${+d.slice(4, 6)}월 ${+d.slice(6)}일</a>`).join('')}</div></div>`;
    p.querySelectorAll('a[data-d]').forEach(a => a.onclick = e => { e.preventDefault(); nav(`timecapsule.org/web/${a.dataset.d}/www.mareadventure.co.kr`); });
    return '타임캡슐 — www.mareadventure.co.kr';
  }
  const bar = top(`<span>www.mareadventure.co.kr</span><span style="color:#f0c674">${date.slice(0, 4)}년 ${+date.slice(4, 6)}월 ${+date.slice(6)}일 저장본</span><a href="#" id="tcAll" style="color:#9cc4ec">저장본 목록</a>`);
  const sub = (m[2] || '').replace(/^(www\.)?mareadventure\.co\.kr/, '');
  if (date !== '20130504') {
    p.innerHTML = bar + `<div style="padding:50px 20px;text-align:center;color:#555;line-height:2">이 날짜(${date})에는 저장본이 없습니다.<br><span style="font-size:12px;color:#999">가장 가까운 저장본: 2013년 5월 4일</span></div>`;
  } else if (sub && sub !== '/' && sub !== '/index.html') {
    p.innerHTML = bar + `<div style="padding:50px 20px;text-align:center;color:#555;line-height:2">이 페이지는 저장되지 않았습니다.<br><span style="font-size:12px;color:#999">${esc(sub)}</span><div style="margin-top:30px;font-size:11px;color:#c9c9c9">레미가 기다리고 있어요</div></div>`;
  } else {
    const link = (t, u) => `<a href="#" data-s="${u}" style="color:#24406b;text-decoration:none">${t}</a>`;
    p.innerHTML = bar + `<div style="background:#eef3f8;min-height:100%;font-family:Gulim,'Noto Sans KR',sans-serif">
<div style="max-width:980px;margin:0 auto;background:#fff;box-shadow:0 0 8px rgba(0,0,0,.08)">
<div style="display:flex;align-items:center;justify-content:space-between;padding:10px 18px;border-bottom:3px solid #1d3a6e;flex-wrap:wrap;gap:8px"><img src="img/logo.png" style="height:38px"><div style="display:flex;gap:18px;font-size:13px;font-weight:700;flex-wrap:wrap">${link('공원소개', '/intro')}${link('어트랙션', '/attraction')}${link('이용안내', '/guide')}${link('이벤트', '/event')}${link('고객센터', '/cs')}</div></div>
<img src="img/banner.jpg" style="width:100%;display:block">
<div style="display:grid;grid-template-columns:2fr 1fr;gap:14px;padding:16px 18px;font-size:12.5px">
<div><div style="font-weight:700;color:#1d3a6e;border-bottom:2px solid #1d3a6e;padding-bottom:4px;margin-bottom:6px">공지사항</div>
${[['128', '[공지] 레미의 매직 하우스 정기 점검 안내 (2013.05.05)', '05.02', '/notice/128'], ['127', '[이벤트] 어린이날 어린이 무료 입장! 레미와 함께해요', '04.25', '/notice/127'], ['126', '[안내] 5월 연휴 주차장 혼잡 안내', '04.22', '/notice/126'], ['125', '[채용] 레미의 매직 하우스 안내 아르바이트 모집', '03.18', '/notice/125']].map(n => `<div style="display:flex;justify-content:space-between;padding:5px 0;border-bottom:1px dotted #ccd">${link(n[1], n[3])}<span style="color:#999">${n[2]}</span></div>`).join('')}</div>
<div><div style="background:linear-gradient(#fff7d9,#ffe9a8);border:1px solid #f0d27a;border-radius:6px;padding:12px;text-align:center">${link('<b>📷 포토 이벤트</b><br><span style="font-size:11.5px;color:#7a5b00">레미 머리띠 인증샷 올리고<br>자유이용권 받자!</span>', '/event/photo')}</div>
<div style="margin-top:10px;font-size:11.5px;color:#666;line-height:1.7">운영시간 10:00 ~ 18:00<br>매직 하우스 공연 11:00 · 14:00 · 17:00<br>고객센터 041-***-0505</div></div></div>
<div style="background:#2c3440;color:#aab;font-size:11px;padding:12px 18px;line-height:1.8">㈜마레 | 마레 어드벤처 | 고객센터 041-***-0505<br>Copyright ⓒ 1995-2013 MARE ADVENTURE. All rights reserved.</div>
</div></div>`;
    p.querySelectorAll('a[data-s]').forEach(a => a.onclick = e => { e.preventDefault(); nav(`timecapsule.org/web/${date}/www.mareadventure.co.kr${a.dataset.s}`); });
    S.flags.archive = 1; save();
  }
  const all = $('#tcAll'); if (all) all.onclick = e => { e.preventDefault(); nav('timecapsule.org/web/www.mareadventure.co.kr'); };
  return '마레 어드벤처 — 한 번 오면, 떠나고 싶지 않은 곳';
};

/* ㈜마레 회사 홈 */
SITES['www.mare.co.kr'] = SITES['mare.co.kr'] = (p) => {
  p.innerHTML = `<div style="min-height:100%;background:linear-gradient(#0f2846,#1d4a7a);color:#e6eef7;padding:60px 24px;text-align:center"><div style="font-family:Georgia,serif;letter-spacing:.5em;font-size:28px">MARE</div><div style="margin-top:10px;font-size:13px;color:#a9c0d9">바다를 닮은 휴식 — ㈜마레</div><div style="margin-top:40px;display:flex;gap:12px;justify-content:center;flex-wrap:wrap;font-size:13px">${['마레 아쿠아리움', '마레 리조트', '인재 채용', '임직원 업무 포털'].map((t, i) => `<a href="#" data-i="${i}" style="color:#fff;border:1px solid rgba(255,255,255,.35);padding:10px 16px;border-radius:3px;text-decoration:none">${t}</a>`).join('')}</div><div style="margin-top:50px;font-size:11px;color:#7f9ab8">마레 어드벤처는 2013년 운영을 종료했습니다. 부지는 연구 시설로 전환될 예정입니다.</div></div>`;
  p.querySelectorAll('a[data-i]').forEach(a => a.onclick = e => { e.preventDefault(); if (a.dataset.i === '3') nav('gw.mare.co.kr'); else toast('㈜마레', '준비 중인 페이지입니다.'); });
  return '㈜마레';
};

/* =========================================================
   업무 포털
   ========================================================= */
let ptView = 'home';
SITES['gw.mare.co.kr'] = (p, path) => {
  const v = (path.replace(/^\//, '').split('/')[0]) || 'home';
  ptView = PT_VIEWS[v] ? v : 'home';
  p.innerHTML = `<div class="pt"><div class="hd"><div class="lg">MARE<small>업무 포털</small></div><div class="rt"><span>STAFF-0241 · 야간경비</span><span class="clk" id="ptClk">--:--:--</span><button class="bell" id="bBell" title="알림">🔔<span id="bBellN"></span></button><button class="shift" id="bPause" style="background:#5b6b80">자리 비움</button><button class="shift" id="bShift"></button></div></div><div class="bd"><div class="mn" id="ptMn"></div><div class="ct" id="ptCt"></div></div></div>`;
  const mn = $('#ptMn');
  [['home', '홈'], ['gate', '게이트 로그'], ['cctv', 'CCTV'], ['diary', '경비 일지'], ['ticket', '발권 조회' + (S.ticket ? '' : ' 🔒')], ['share', '시설팀 공유 폴더 🔒'], ['faq', '자주 묻는 질문']].forEach(([k, t]) => {
    const b = el('button', { class: (k === ptView ? 'on' : '') + ((k === 'share' || (k === 'ticket' && !S.ticket)) ? ' lock' : '') }, t);
    b.onclick = () => nav('gw.mare.co.kr/' + (k === 'home' ? '' : k)); mn.appendChild(b);
  });
  $('#bShift').onclick = startShift; $('#bBell').onclick = openAlerts;
  $('#bPause').onclick = () => setPause(true, false);
  updatePortalHeader();
  PT_VIEWS[ptView]($('#ptCt'));
  return 'MARE 업무 포털';
};
function updatePortalHeader() {
  const c = $('#ptClk'); if (!c) return;
  c.textContent = `${ymd(dateAt(S.day, Math.max(0, S.t)))} ${displayTime()}`;
  const b = $('#bShift');
  if (S.ended) { b.textContent = '근무 종료'; b.disabled = true; }
  else if (S.running) { b.textContent = '근무 중'; b.disabled = true; }
  else { b.textContent = '근무 시작'; b.disabled = false; }
  const pb = $('#bPause'); if (pb) pb.style.display = S.running ? '' : 'none';
  const bn = $('#bBellN'); if (bn) { const n = alogNow().unread; bn.textContent = n ? (n > 99 ? '99+' : n) : ''; bn.style.display = n ? '' : 'none'; }
}
const PT_VIEWS = {};
PT_VIEWS.home = c => {
  c.innerHTML = `<h2>${S.day}일차 · ${dotDate(dateOf(S.day))} (${DOW[dateOf(S.day).getDay()]})</h2>
<div class="card" style="font-size:13.5px;line-height:1.9">${S.ended ? '근무가 끝났습니다. <b>경비 일지</b>를 제출하면 퇴근 처리됩니다.' : S.running ? '근무 중입니다. 게이트 로그와 CCTV를 확인하고, 퇴근 전 경비 일지를 제출하세요.' : '오른쪽 위 <b>근무 시작</b>을 누르면 근무가 기록됩니다.'}</div>
<div class="card" id="taskCard"></div>
<table class="list"><tr><th style="width:60px">번호</th><th>제목</th><th style="width:90px">작성</th><th style="width:84px">날짜</th></tr>
${S.day >= 2 ? `<tr><td>216</td><td><a href="#" id="nt0" style="color:#24406b">[자동 회신] 경비 일지 접수 — 작성 안내</a></td><td>시설관리본부</td><td>${dotDate(dateOf(S.day))}</td></tr>` : ''}
<tr><td>214</td><td><a href="#" id="nt1" style="color:#24406b">[전산팀] 정문 개찰구 G2 원격 점검 예정 안내</a></td><td>전산팀</td><td>2018.09.17</td></tr>
<tr><td>211</td><td>[인사] 마레 어드벤처 야간 경비 신규 채용 (1명)</td><td>인사팀</td><td>2018.11.05</td></tr>
<tr><td>203</td><td>[본사] 경비 일지는 매일 퇴근 전 제출해 주세요</td><td>시설관리본부</td><td>2018.08.30</td></tr>
<tr><td>198</td><td>[안내] 마레 어드벤처 부지 연구 시설 전환 일정 (예정)</td><td>시설관리본부</td><td>2018.08.02</td></tr></table>`;
  const n0 = $('#nt0'); if (n0) n0.onclick = e => { e.preventDefault(); modal('[자동 회신] 경비 일지 접수 — 작성 안내', '경비 일지가 정상 접수되었습니다.<br><br>신규 근무자는 <b>전임자 일지</b>를 참고하여 특이사항을 작성하시기 바랍니다. 특이사항은 구체적으로 기록하십시오.<br><br><span style="color:#5f6b7a;font-size:12px">시설관리본부 · 자동 발송</span>'); };
  drawTasks();
  $('#nt1').onclick = e => { e.preventDefault(); modal('[전산팀] 정문 개찰구 G2 원격 점검 예정 안내', '마레 어드벤처 정문 개찰구 2번(G2)에서 전산 오류로 출입 기록이 생성되고 있습니다.<br><br>· 원인: 개찰구 단말 오류 (원격 점검 예정)<br>· 조치: 근무자는 기록된 수를 경비 일지에 그대로 옮겨 적을 것<br>· 현장 확인 불필요<br><br><span style="color:#888;font-size:12px">2018.09.17 · 전산팀</span>'); };
};

function tk() { return S.tasks[S.day] = S.tasks[S.day] || { ch: {} }; }
function markTask(k, v = 1) { const t = tk(); if (k === 'ch') { if (t.ch[v]) return; t.ch[v] = 1; } else { if (t[k]) return; t[k] = 1; } save(); drawTasks(); checkClues(); }
function drawTasks() {
  const box = $('#taskCard'); if (!box) return;
  const t = tk(); const n = Object.keys(t.ch).length;
  const items = [];
  if (S.day === 1) items.push(['hand', '인수인계 문서 확인', !!S.flags.handOpen, () => openApp('hand')]);
  if (S.day === 2) items.push(['jh', '전임자 경비 일지 참고 (본사 지시)', !!t.jh, () => nav('gw.mare.co.kr/diary')]);
  items.push(['gate', '게이트 로그 확인', !!t.gate, () => nav('gw.mare.co.kr/gate')]);
  items.push(['cctv', `CCTV 순찰 — 4개 채널 실시간 확인 (${n}/4)`, n >= 4, () => nav('gw.mare.co.kr/cctv')]);
  items.push(['rep', '이상 발생 시 CCTV로 보고', !!t.rep, () => nav('gw.mare.co.kr/cctv'), '발생 시']);
  items.push(['diary', '06:00 전 경비 일지 제출', !!S.diaries[S.day], () => nav('gw.mare.co.kr/diary')]);
  box.innerHTML = `<div style="font-weight:500;margin-bottom:8px;color:#1d2b40">오늘의 업무 <span class="sub" style="font-weight:400">· 시설관리본부 지시</span></div>` + items.map((x, i) => `<div data-i="${i}" style="display:flex;gap:10px;align-items:center;padding:7px 4px;border-top:1px solid #eef1f4;cursor:pointer;font-size:13.5px;color:${x[2] ? '#7d8896' : '#1d2433'}"><span style="width:18px;height:18px;border:1.5px solid ${x[2] ? '#3d8b5a' : '#9fb0c3'};border-radius:3px;display:flex;align-items:center;justify-content:center;color:#3d8b5a;font-size:13px;flex:none">${x[2] ? '✓' : ''}</span><span style="${x[2] ? 'text-decoration:line-through' : ''}">${x[1]}</span>${x[4] && !x[2] ? `<span class="sub" style="margin-left:auto">${x[4]}</span>` : ''}</div>`).join('') + (S.running || S.ended ? '' : `<div class="sub" style="margin-top:6px">근무 시작 후 업무가 기록됩니다.</div>`);
  box.querySelectorAll('[data-i]').forEach(d => d.onclick = () => items[+d.dataset.i][3]());
}

/* 게이트 로그 */
let gateDay = null;
PT_VIEWS.gate = c => {
  if (gateDay === null || (typeof gateDay === 'number' && gateDay > S.day)) gateDay = S.day;
  c.innerHTML = `<h2>게이트 로그</h2><div class="tabs" id="gTabs"></div><pre class="log mono sel" id="gLog"></pre><div class="sub" style="margin-top:8px">기록은 개찰구 시스템에서 실시간으로 전송됩니다. 합계는 표시되지 않습니다.</div>`;
  gateDays().forEach(d => { const wk = String(d)[0] === 'w'; const b = el('button', { class: d === gateDay ? 'on' : '' }, wk ? `주말 ${+dotDate(dateOf(d)).slice(5, 7)}/${+dotDate(dateOf(d)).slice(8)} (근무 없음)` : `${d}일차 (${+dotDate(dateOf(d)).slice(8)}~${+dotDate(dateOf(d, 1)).slice(8)}일)`); b.onclick = () => { gateDay = d; PT_VIEWS.gate(c); }; $('#gTabs').appendChild(b); });
  renderGate(true);
  if (S.running && gateDay === S.day) markTask('gate');
};
let gateShown = -1;
function renderGate(full) {
  const box = $('#gLog'); if (!box) return;
  const d = gateDay; const cur = d === S.day; const lim = cur ? S.t : 999;
  if (cur && S.t < 0) { box.innerHTML = '근무 시작 전입니다.'; gateShown = 0; return; }
  const rows = (String(d)[0] === 'w' ? [] : [['22:00:00', 'IN', 'STAFF-0241']]).concat(LOGS[d]).filter(r => T(r[0]) <= lim + 1e-9);
  if (!full && rows.length === gateShown) return;
  const prev = gateShown; gateShown = rows.length;
  if (rows.length >= 3 && !S.flags.gateSeen) { S.flags.gateSeen = 1; save(); checkClues(); }
  if (d === 2 && rows.length >= 2 && !S.flags.gateSeen2) { S.flags.gateSeen2 = 1; save(); checkClues(); }
  const hdr = `[MARE ADVENTURE GATE SYSTEM v2.1] 정문 개찰구 일일 기록\n집계 구간: ${ymd(dateOf(d))} 22:00 ~ ${ymd(dateOf(d, 1))} 06:00\n\n시각       게이트  구분  표 번호            검증\n`;
  const lines = rows.map((r, i) => {
    const staff = r[2].startsWith('STAFF');
    const tk = staff ? r[2].padEnd(18) : ('MA-130505-' + r[2]).padEnd(18);
    const v = staff ? (r[2] === 'STAFF-0241' ? 'STF' : '—  ') : 'EXP';
    const txt = `${r[0]}   G2      ${r[1].padEnd(4)}  ${tk}${v}`;
    const cls = (r[1] === 'OUT' ? 'o' : '') + (!full && i >= prev ? ' n' : '');
    return cls.trim() ? `<span class="${cls.trim()}">${txt}</span>` : txt;
  }).join('\n');
  box.innerHTML = esc(hdr) + lines + `\n\n<span class="w">[WARN] G2 상태 이상 — 원격 점검 대기 중</span>`;
}

/* 경비 일지 */
const JH = [['2018.10.18', 4, 2, '없음'], ['2018.10.19', 5, 3, '없음'], ['2018.10.21', 6, 4, 'G2 표시등 적색. 전산팀 문의 → "원격 점검 예정"'], ['2018.10.23', 5, 3, '23:40경 대학생 4명 담력훈련차 정문 앞. 퇴거 조치. 한 명이 "커뮤에 후기 올릴 거"라고 함'], ['2018.10.25', 6, 3, '유튜버 2명 동쪽 담 넘으려 함. 퇴거. "안에서 사람 봤다"고 함'], ['2018.10.26', 7, 5, '02시경 매직 하우스 쪽에서 음악 소리. 확인 안 함'], ['2018.10.28', 5, 3, '입장 수 - 퇴장 수 = 매일 2~3. 우연인지 모르겠음'], ['2018.10.29', 6, 4, '표 번호 조회해봄. <span class="bar">전부 같은 날. 조회는 사번 대신 0505</span> (본사 지시로 조회 기능 사용 금지)'], ['2018.10.30', 5, 3, '서다인 씨가 순번은 신경 쓰지 말래. 근데 순번이 계속 이어짐'], ['2018.10.31', 6, '', '숫자 맞출 수 있을 것 같음']];
PT_VIEWS.diary = c => {
  if (S.day >= 2) markTask('jh');
  const myRows = []; for (let d = 1; d <= S.day; d++) myRows.push(d);
  c.innerHTML = `<h2>경비 일지</h2><div style="overflow-x:auto"><table class="dtable sel"><tr><th style="width:96px">일자</th><th style="width:70px">근무자</th><th>입장</th><th>퇴장</th><th>특이사항</th></tr>
${JH.map(r => `<tr><td>${r[0]}</td><td>김재훈</td><td class="c">${r[1]}</td><td class="c">${r[2]}</td><td>${r[3]}</td></tr>`).join('')}
${myRows.map(d => { const di = S.diaries[d]; const dt = dotDate(dateOf(d));
    if (di) { const mod = S.day >= 4 && d < S.day && di.out !== di.in; return `<tr><td>${dt}</td><td>(나)</td><td class="c">${di.in}</td><td class="c">${mod ? di.in + '<span class="modified">수정됨 · 본사</span>' : di.out}</td><td>${esc(di.note || '')}</td></tr>`; }
    if (d === S.day) return `<tr class="me"><td>${dt}</td><td>(나)</td><td class="c"><input class="f" id="dIn" inputmode="numeric" value="${esc((S.draft || {}).in || '')}"></td><td class="c"><input class="f" id="dOut" inputmode="numeric" value="${esc((S.draft || {}).out || '')}"></td><td><textarea class="f" id="dNote" placeholder="특이사항">${esc((S.draft || {}).note !== undefined ? S.draft.note : (S.notes[d] || []).join('\n'))}</textarea></td></tr>`;
    return '';
  }).join('')}
${[1, 2, 3, 4, 5, 6, 7, 8, 9].filter(d => d > S.day).map(d => `<tr><td>${dotDate(dateOf(d))}</td><td></td><td></td><td></td><td></td></tr>`).join('')}
</table></div>
${S.diaries[S.day] ? '' : `<div style="margin-top:12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap"><button class="btn" id="dSub">제출하고 퇴근</button><span class="sub" id="dMsg">${S.ended || S.t >= T('05:00') ? '' : '근무 종료 1시간 전(05:00)부터 제출할 수 있습니다.'}</span></div>`}`;
  const sv = () => { S.draft = { in: $('#dIn').value, out: $('#dOut').value, note: $('#dNote').value }; save(); };
  ['#dIn', '#dOut', '#dNote'].forEach(s => { const x = $(s); if (x) x.oninput = sv; });
  const sb = $('#dSub'); if (sb) sb.onclick = submitDiary;
};
function submitDiary() {
  if (!(S.ended || S.t >= T('05:00'))) { modal('경비 일지', '아직 제출할 수 없습니다.<br>근무 종료 1시간 전(05:00)부터 제출할 수 있습니다.'); return; }
  const i = parseInt($('#dIn').value, 10), o = parseInt($('#dOut').value, 10);
  if (isNaN(i) || isNaN(o)) { modal('경비 일지', '입장 수와 퇴장 수를 숫자로 입력하세요.'); return; }
  modal('경비 일지 제출', `입장 <b>${i}</b> · 퇴장 <b>${o}</b><br>제출하면 수정할 수 없습니다. 제출하고 퇴근할까요?`, [{ label: '취소', value: 0 }, { label: '제출', value: 1, primary: true }]).then(ok => {
    if (!ok) return;
    S.diaries[S.day] = { in: i, out: o, note: $('#dNote').value.trim() }; S.draft = null;
    S.running = false; S.ended = true; save();
    endDay();
  });
}

/* 발권 조회 */
PT_VIEWS.ticket = c => {
  if (!S.ticket) {
    c.innerHTML = `<h2>발권 조회</h2><div class="card" style="max-width:420px"><div style="font-size:13px;color:#4a5566;margin-bottom:12px">MA-TICKET v1.3 · 발권 이력 조회<br><span style="color:#b0473d">권한 없음 — 관리자 승인 필요</span></div><form id="tkF" style="display:flex;flex-direction:column;gap:8px"><label style="font-size:12.5px;color:#4a5566">사번</label><input class="f" id="tkId" placeholder="STAFF-____" autocomplete="off"><button class="btn">로그인</button><div id="tkMsg" style="font-size:12.5px;color:#b0473d;min-height:18px"></div></form></div>`;
    $('#tkF').onsubmit = e => {
      e.preventDefault(); const v = $('#tkId').value.trim().toUpperCase().replace(/^STAFF-?/, '').replace(/\s/g, '');
      const msg = $('#tkMsg');
      if (v === '0505') { S.ticket = true; save(); warnSnd(); toast('MA-TICKET', '관리 코드가 확인되었습니다.'); nav('gw.mare.co.kr/ticket'); return; }
      if (!S.flags.tkFail) { S.flags.tkFail = 1; save(); checkClues(); }
      if (v === '0241') msg.textContent = '권한 없음 — 관리자 승인 필요';
      else if (v === '0187') msg.textContent = '퇴사 처리된 사번입니다. (처리일 2018.11.01)';
      else if (v === '0213') msg.textContent = '권한 없음 — 관리자 승인 필요';
      else if (v === '0001') msg.textContent = '보존 기한이 지난 사번입니다.';
      else msg.textContent = '등록되지 않은 사번입니다.';
    };
    return;
  }
  c.innerHTML = `<h2>발권 조회</h2><div class="card" style="max-width:520px;font-size:13.5px;line-height:1.9">MA-TICKET v1.3 · 관리 코드로 접속됨<br><input class="f" placeholder="표 번호 (예: MA-130505-A-0381)" style="width:100%;margin:10px 0" disabled><span class="sub">조회 서버와 동기화하는 중입니다…</span></div>`;
  chapterEnd();
};
PT_VIEWS.share = c => { c.innerHTML = `<h2>시설팀 공유 폴더</h2><div class="card" style="font-size:13.5px;color:#4a5566">접근 권한이 없습니다.<br><span class="sub">시설팀 담당자가 폴더를 공유하면 열람할 수 있습니다.</span></div>`; };
PT_VIEWS.faq = c => {
  const q = [['게이트 로그는 왜 찍히나요?', '정문 개찰구 G2의 전산 오류로 확인되었습니다. 원격 점검 예정입니다.'], ['경비 일지의 입장·퇴장 수가 맞지 않습니다.', '로그에 기록된 수를 그대로 옮겨 적어 주세요. 근무자가 임의로 판단하지 않습니다.'], ['일지 일부가 가려져 있습니다.', '보안상 본사에서 일부 내용을 비공개 처리할 수 있습니다. 가려진 내용은 열람하지 마십시오.'], ['발권 조회 권한은 어떻게 받나요?', '관리자 승인 또는 관리 코드를 입력하세요. 관리 코드는 외부에 노출되지 않도록 보안에 유의해 주세요.'], ['CCTV 이상은 어떻게 보고하나요?', 'CCTV 화면의 [이상 보고]를 누른 뒤 이상 지점을 선택하고 유형을 고르세요. 허위 보고가 누적되면 근무 평가에 반영됩니다.'], ['녹화 영상은 어떻게 찾나요?', '[녹화 검색]에서 날짜를 고르고 재생 막대로 이동하세요. 정확한 시각을 알면 검색 칸에 초 단위까지 입력할 수 있습니다.'], ['매직 하우스 채널(CH-07)이 나오지 않습니다.', '해당 구역은 순찰 구역이 아닙니다. 신규 근무자는 수습 기간(3일)이 끝난 뒤 열람 권한이 부여됩니다.']];
  c.innerHTML = `<h2>자주 묻는 질문</h2>` + q.map(x => `<div class="card" style="font-size:13.5px;line-height:1.8"><b style="font-weight:500">Q. ${x[0]}</b><br><span style="color:#4a5566">A. ${x[1]}</span></div>`).join('');
};

/* =========================================================
   CCTV
   ========================================================= */
const CHS = [['CH-01', '정문 게이트 · G2'], ['CH-03', '회전목마 광장'], ['CH-05', '동쪽 담장'], ['CH-07', '매직 하우스']];
let cv = { ch: 'CH-01', mode: 'live', rep: false, cmp: false, dDay: 1, dMin: 0, hit: null };
function frameFor(day, ch, t) {
  if (ch === 'CH-03') {
    const on = (day === 1 && t >= T('23:13') && t < T('23:31')) || (day === 2 && t >= T('02:05') && t < T('02:25')) || (day === 3 && t >= T('03:00') && t < T('03:40'));
    return { img: on ? 'ch03_on' : 'ch03_off' };
  }
  if (ch === 'CH-07') return { spec: 'nosig' };
  if (ch === 'CH-01') {
    if (day === 3 && t >= T('03:00:00') && t < T('03:01:00')) return { img: 'g2bar' };
    return { img: 'ch01_red' };
  }
  if (ch === 'CH-05') {
    if (day === 2 && t >= T('00:40') && t < T('01:30') && !(S.evict[2] !== undefined && t >= S.evict[2])) return { img: 'ch05_b' };
    if (day === 3 && t >= T('00:40') && t < T('02:00')) return { img: 'ch05_c' };
    return { img: 'ch05_a' };
  }
}
const HIDDEN = { 3: { 'CH-01': { '03:00:00': 'g2bar', '03:00:01': 'g2bar', '03:00:02': 'g2bar' } } };
function hiddenMinute(day, ch, m) { const h = (HIDDEN[day] || {})[ch]; if (!h) return false; return Object.keys(h).some(k => Math.floor(T(k)) === m); }

PT_VIEWS.cctv = c => {
  if (cv.dDay > S.day) cv.dDay = S.day;
  c.innerHTML = `<h2>CCTV</h2><div class="cv">
<div class="row" id="cvCh"></div>
<div class="row"><div class="tabs" style="margin:0"><button id="mLive">실시간</button><button id="mDvr">녹화 검색</button></div><span style="flex:1"></span><button class="btn gray" id="bCmp">전일 비교</button><button class="btn" id="bRep" style="background:#a83a34">이상 보고</button></div>
<div id="cvMain"></div><div id="cvDvr"></div></div>`;
  CHS.forEach(([k, n]) => { const b = el('button', { class: 'btn ' + (cv.ch === k ? '' : 'gray') }, `${k} <span style="font-size:11px;opacity:.8">${n}</span>`); b.onclick = () => { cv.ch = k; cv.rep = false; cv.dExact = undefined; PT_VIEWS.cctv(c); }; $('#cvCh').appendChild(b); });
  $('#mLive').className = cv.mode === 'live' ? 'on' : ''; $('#mDvr').className = cv.mode === 'dvr' ? 'on' : '';
  $('#mLive').onclick = () => { cv.mode = 'live'; PT_VIEWS.cctv(c); };
  $('#mDvr').onclick = () => { cv.mode = 'dvr'; cv.rep = false; if (cv.dDay === S.day && S.t >= 0) cv.dMin = Math.max(0, Math.floor(S.t) - 1); PT_VIEWS.cctv(c); };
  $('#bCmp').textContent = cv.cmp ? '비교 끄기' : '전일 비교'; $('#bCmp').onclick = () => { cv.cmp = !cv.cmp; PT_VIEWS.cctv(c); };
  $('#bRep').onclick = () => { if (cv.mode === 'live' && !S.running) { toast('CCTV', '근무 중에만 보고할 수 있습니다.'); return; } if (cv.mode === 'dvr' && (cv.dDay !== S.day || S.t < 0 || S.diaries[S.day])) { toast('CCTV', '오늘 근무의 녹화만 보고할 수 있습니다. 지난 근무일 보고는 접수되지 않습니다.'); return; } cv.rep = !cv.rep; $('#bRep').textContent = cv.rep ? '보고 취소' : '이상 보고'; const s = $('#scrA'); if (s) s.classList.toggle('rep', cv.rep); if (cv.rep) toast('이상 보고', '화면에서 이상한 지점을 누르세요.'); };
  if (cv.mode === 'dvr') renderDvrCtl();
  if (cv.mode === 'live' && S.running) markTask('ch', cv.ch);
  drawCctv(true);
  cctvStart();
};
function scrHtml(id, cap) { return `<div><div class="scr" id="${id}"><img alt=""><canvas class="nz" width="120" height="90"></canvas><div class="sl"></div><div class="osd"></div><div class="osd r"></div></div>${cap ? `<div class="cap">${cap}</div>` : ''}</div>`; }
function viewState() { // 지금 보여줄 (day, t)
  if (cv.mode === 'live') return { day: S.day, t: S.t };
  return { day: cv.dDay, t: cv.dExact !== undefined ? cv.dExact : cv.dMin };
}
let lastKey = {};
function paintScr(id, day, t, f) {
  const s = $('#' + id); if (!s) return;
  const img = s.querySelector('img'); let sp = s.querySelector('.spec');
  const key = f.spec || f.img;
  if (lastKey[id] !== key) {
    lastKey[id] = key;
    if (sp) sp.remove();
    if (f.spec) { img.style.display = 'none'; sp = el('div', { class: 'spec ' + (f.spec === 'loss' ? 'loss' : 'nosig') }, f.spec === 'loss' ? 'VIDEO LOSS' : 'NO SIGNAL'); s.appendChild(sp); }
    else { img.style.display = ''; img.src = 'img/' + f.img + '.jpg'; }
  }
  const o = s.querySelectorAll('.osd');
  const ch = cv.ch.replace('-', '');
  o[0].textContent = `${ch} ${ymd(dateAt(day, Math.max(t, 0)))} ${t < 0 ? '--:--:--' : hms(t)}`;
  o[1].textContent = cv.mode === 'live' && id === 'scrA' ? '● REC' : '▶ PLAY';
}
function drawCctv(full) {
  const main = $('#cvMain'); if (!main) return;
  const v = viewState();
  if (full) {
    lastKey = {};
    if (cv.cmp) main.innerHTML = `<div class="duo">${scrHtml('scrA', `${v.day}일차`)}${scrHtml('scrB', v.day > 1 ? `${v.day - 1}일차 · 같은 시각` : '전일 기록 없음')}</div>`;
    else main.innerHTML = scrHtml('scrA');
    const a = $('#scrA'); a.classList.toggle('rep', cv.rep); a.onclick = onScrClick;
  }
  if (S.t < 0 && v.day === S.day) { paintScr('scrA', v.day, -1, { spec: 'nosig' }); }
  else {
    let f;
    if (cv.mode === 'dvr' && cv.dExact !== undefined) { const k = hms(cv.dExact); const h = ((HIDDEN[cv.dDay] || {})[cv.ch] || {})[k]; f = h ? { img: h } : frameFor(v.day, cv.ch, v.t); if (!h && f.live) f = { img: f.base }; }
    else if (cv.mode === 'dvr') { f = frameFor(v.day, cv.ch, v.t); if (f.live) f = { img: f.base }; }
    else f = frameFor(v.day, cv.ch, v.t);
    paintScr('scrA', v.day, v.t, f);
  }
  if (cv.cmp && $('#scrB')) { if (v.day > 1 && v.t >= 0) { let f = frameFor(v.day - 1, cv.ch, v.t); if (f.live) f = { img: f.base }; paintScr('scrB', v.day - 1, v.t, f); } else paintScr('scrB', v.day, -1, { spec: 'nosig' }); }
}
function renderDvrCtl() {
  const box = $('#cvDvr'); const maxMin = cv.dDay === S.day ? Math.max(0, Math.floor(S.t)) : 480;
  if (cv.dDay === S.day && S.t < 0) { box.innerHTML = `<div class="dvr">오늘 녹화가 아직 없습니다. 지난 근무일을 고르세요.<div class="row"><select id="dvD"></select></div></div>`; }
  else box.innerHTML = `<div class="dvr"><div class="row" style="display:flex;gap:8px;align-items:center;flex-wrap:wrap"><select id="dvD"></select><span class="mono" id="dvT"></span><span style="flex:1"></span><form id="dvF" style="display:flex;gap:6px;align-items:center">검색 <input class="t" id="dvQ" placeholder="hh:mm:ss" maxlength="8"><button>이동</button></form></div><input type="range" id="dvR" min="0" max="${maxMin}" step="1" value="${Math.min(cv.dMin, maxMin)}"><div style="display:flex;justify-content:space-between;font-size:11px;color:#8a97a8"><span>22:00</span><span>02:00</span><span>06:00</span></div></div>`;
  const sel = $('#dvD'); for (let d = 1; d <= S.day; d++) { const o = el('option', { value: d }, `${d}일차 · ${ymd(dateOf(d))}`); if (d === cv.dDay) o.selected = true; sel.appendChild(o); }
  sel.onchange = () => { cv.dDay = +sel.value; cv.dExact = undefined; cv.dMin = 0; PT_VIEWS.cctv($('#ptCt')); };
  const r = $('#dvR'); if (!r) return;
  const upd = () => { $('#dvT').textContent = (cv.dExact !== undefined ? hms(cv.dExact) : hms(cv.dMin, false) + ':00'); };
  r.oninput = () => { cv.dMin = +r.value; cv.dExact = undefined; upd(); drawCctv(false); if (hiddenMinute(cv.dDay, cv.ch, cv.dMin)) glitch(); };
  $('#dvF').onsubmit = e => {
    e.preventDefault(); const q = $('#dvQ').value.trim();
    if (!/^\d{1,2}:\d{2}(:\d{2})?$/.test(q)) { toast('DVR', '시각을 hh:mm:ss 형식으로 입력하세요.'); return; }
    const t = T(q.length <= 5 ? q + ':00' : q);
    if (t < 0 || t > 480 || (cv.dDay === S.day && t > S.t)) { toast('DVR', '해당 구간 녹화 없음'); return; }
    if (S.flags.jump && cv.dDay === 4 && Math.abs(t - S.flags.jump.t) < 3 / 60) { glitch(); noiseBurst(1, .15); }
    cv.dExact = t; cv.dMin = Math.floor(t); r.value = cv.dMin; upd(); drawCctv(false);
    const k = hms(t); if (((HIDDEN[cv.dDay] || {})[cv.ch] || {})[k]) { glitch(); S.flags['found_' + cv.dDay + k] = 1; save(); trackVisit(''); }
  };
  upd();
}
function glitch() { const s = $('#scrA'); if (!s) return; s.classList.remove('gl'); void s.offsetWidth; s.classList.add('gl'); beep(120 + Math.random() * 80, .25, .03, 'sawtooth'); }
let nzTimer = null;
function cctvStart() {
  cctvStop();
  nzTimer = setInterval(() => {
    document.querySelectorAll('.scr canvas.nz').forEach(cn => { const x = cn.getContext('2d'); const im = x.createImageData(120, 90); for (let i = 0; i < im.data.length; i += 4) { const v = Math.random() * 255; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } x.putImageData(im, 0, 0); });
  }, 90);
}
function cctvStop() { if (nzTimer) { clearInterval(nzTimer); nzTimer = null; } }

/* 이상 보고 */
const SPOTS = {
  ch01_red: [{ x: .43, y: .48, r: .07, type: '설비 이상', id: 'g2red' }],
  ch05_b: [{ x: .56, y: .30, r: .09, type: '침입자', id: 'intr2' }, { x: .72, y: .35, r: .09, type: '침입자', id: 'intr2' }],
  ch05_c: [{ x: .25, y: .41, r: .12, type: '침입자', id: 'intr3' }],
  ch03_on: [{ x: .78, y: .45, r: .22, type: '설비 이상', id: 'carousel' }]
};
function onScrClick(e) {
  if (!cv.rep) return;
  const s = $('#scrA'); const r = s.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  s.querySelectorAll('.mk').forEach(m => m.remove());
  const mk = el('div', { class: 'mk' }); mk.style.left = (x * 100) + '%'; mk.style.top = (y * 100) + '%'; s.appendChild(mk);
  const late = cv.mode === 'dvr';
  const vt = late ? viewState().t : S.t;
  const key = lastKey.scrA;
  const hit = (SPOTS[key] || []).find(p => Math.hypot(x - p.x, (y - p.y) * .75) < p.r);
  modal('이상 보고 — ' + cv.ch, `선택한 지점의 이상 유형을 고르세요.<br><span style="font-size:12.5px;color:#5f6b7a">${ymd(dateAt(S.day, vt))} ${hms(vt)}${late ? ' · 녹화 화면 (지연 보고)' : ''}</span>`, ['침입자', '설비 이상', '미아·실종', '기타', '취소'].map(l => ({ label: l, value: l, primary: false }))).then(type => {
    mk.remove();
    if (type === '취소') return;
    cv.rep = false; const br = $('#bRep'); if (br) br.textContent = '이상 보고'; s.classList.remove('rep');
    resolveReport(hit, type, late, vt);
  });
}
function addNote(txt) { (S.notes[S.day] = S.notes[S.day] || []).push(txt); if (S.draft) S.draft.note = (S.draft.note ? S.draft.note + '\n' : '') + txt; save(); }
function resolveReport(hit, type, late, vt) {
  const R = S.reps[S.day] = S.reps[S.day] || { wrong: 0 };
  const L = late ? ' (지연 보고)' : '';
  const lateMsg = late ? '지연 보고로 처리됨. 이상 발생 시 즉시 보고하십시오. ' : '';
  if (hit && hit.type === type) {
    if (hit.id === 'g2red') {
      if (S.reported.g2red) { toast('본사 전산팀', '이미 접수된 건입니다. 원격 점검 예정.'); return; }
      S.reported.g2red = S.day; markTask('rep'); addNote('G2 표시등 적색. 전산팀 문의 → "원격 점검 예정"');
      ding(); toast('본사 전산팀', lateMsg + '접수되었습니다. 원격 점검 예정.'); return;
    }
    if (hit.id === 'intr2') {
      if (S.reported.intr2) { toast('본사 시설관리본부', '이미 접수된 건입니다.'); return; }
      if (late) { S.reported.intr2 = 'late'; markTask('rep'); addNote('동쪽 담장 침입 시도 2명 확인' + L); warnSnd(); toast('본사 시설관리본부', lateMsg + '침입자 2명 확인. 현재 해당 구역 인원 없음.'); return; }
      modal('침입자 — 조치 선택', '동쪽 담장에 사람 2명. 조치를 선택하세요.', [{ label: '계속 관찰', value: 0 }, { label: '퇴거 조치', value: 1, primary: true }]).then(v => {
        if (!v) { toast('CCTV', '관찰을 계속합니다.'); return; }
        S.evict[2] = S.t; S.reported.intr2 = 1; markTask('rep'); addNote('동쪽 담장 침입 시도 2명 퇴거');
        ding(); toast('경비 일지', '퇴거 조치가 기록되었습니다. — "동쪽 담장 침입 시도 2명 퇴거"'); drawCctv(false);
      }); return;
    }
    if (hit.id === 'carousel') {
      if (S.reported['car' + S.day]) { toast('본사 시설관리본부', '이미 접수된 건입니다.'); return; }
      S.reported['car' + S.day] = 1; markTask('rep'); addNote('회전목마 조명 점등 (' + hms(vt, false) + ')' + L);
      ding(); toast('본사 시설관리본부', lateMsg + '접수되었습니다. 잔류 전원에 의한 점등으로 확인됩니다. 별도 조치 불필요.'); return;
    }
    if (hit.id === 'intr3') { S.reported.intr3 = 1; markTask('rep'); save(); warnSnd(); toast('시스템', '해당 구역 동작 감지 기록 없음'); return; }
  }
  R.wrong++; save();
  toast('CCTV', '이상 없음으로 처리됨');
  if (R.wrong === 3) { warnSnd(); setTimeout(() => toast('본사 자동 알림', '허위 보고가 누적되고 있습니다. 근무 평가에 반영될 수 있습니다.'), 1200); }
}

/* =========================================================
   인수인계 문서 · 메모장
   ========================================================= */
let handBack = false, handZoom = false;
RENDER.hand = body => {
  if (!S.flags.handOpen) { S.flags.handOpen = 1; save(); drawTasks(); }
  body.innerHTML = `<div class="iv"><div class="bar2"><span>${handBack ? '뒷면' : '앞면'} · 초소 책상 위</span><button id="hz">${handZoom ? '맞춤 보기' : '확대'}</button></div><div class="ph${handZoom ? ' zoom' : ''}"><img src="img/${handBack ? 'handover_b' : (S.day >= 8 ? 'handover_a3' : S.day >= 5 ? 'handover_a2' : 'handover_a')}.jpg"><button class="corner" id="hc" title="뒤집기"></button></div></div>`;
  $('#hc').onclick = () => { handBack = !handBack; if (handBack) { S.flags.back = 1; save(); trackVisit(''); } beep(500, .06, .03, 'triangle'); RENDER.hand(body); };
  $('#hz').onclick = () => { handZoom = !handZoom; RENDER.hand(body); };
};
/* ---------- 열람 기록 (항상 제공) ---------- */
const RECORDS = [
  { id: 'portal', t: 'MARE 업무 포털', u: 'gw.mare.co.kr', m: u => u.startsWith('gw.mare.co.kr') },
  { id: 'diary', t: '업무 포털 · 경비 일지 (전임자 기록)', u: 'gw.mare.co.kr/diary', m: u => u.startsWith('gw.mare.co.kr/diary') },
  { id: 'handback', t: '인수인계 문서 · 뒷면', doc: 'hand', m: () => !!S.flags.back },
  { id: 'post', t: '밤바다 · 마레 어드벤처 담력훈련 후기 (실화)', u: 'bamboard.net/horror/48213', m: u => u.startsWith('bamboard.net/horror/48213') },
  { id: 'blog', t: '폐허 수집가 · [폐허탐방] 마레 어드벤처', u: 'blog.paheo.kr/ruinhunter/112', m: u => u.startsWith('blog.paheo.kr') },
  { id: 'video', t: 'PlayOn · 마레 어드벤처 침입 시도', u: 'playon.tv/watch/x7Kq2', m: u => u.startsWith('playon.tv') },
  { id: 'oldsite', t: 'www.mareadventure.co.kr (옛 홈페이지)', u: 'www.mareadventure.co.kr', m: u => /^(www\.)?mareadventure\.co\.kr/.test(u) },
  { id: 'archive', t: '타임캡슐 · 마레 어드벤처 2013년 5월 4일 저장본', u: 'timecapsule.org/web/20130504/www.mareadventure.co.kr', m: u => /^timecapsule\.org\/web\/20130504\/(www\.)?mareadventure\.co\.kr\/?$/.test(u) },
  { id: 'g2rec', t: 'CCTV 녹화 · 3일차 03:00:00 CH-01', doc: 'g2', m: () => !!(S.flags.g2barLive || Object.keys(S.flags).some(k => k.startsWith('found_3'))) },
  { id: 'ticket', t: '업무 포털 · 발권 조회', u: 'gw.mare.co.kr/ticket', m: u => u.startsWith('gw.mare.co.kr/ticket') && S.ticket }
];
function trackVisit(u) {
  let ch = false;
  RECORDS.forEach(r => { if (!S.visited[r.id] && r.m(u || '')) { S.visited[r.id] = 1; ch = true; } });
  if (ch) { save(); if (wins.memo) RENDER.memo(wins.memo.querySelector('.wbody')); }
  checkClues();
}
function openRecord(r) {
  if (r.doc === 'hand') { handBack = true; openApp('hand'); if (wins.hand) RENDER.hand(wins.hand.querySelector('.wbody')); return; }
  if (r.doc === 'g2') { cv.ch = 'CH-01'; cv.mode = 'dvr'; cv.dDay = 3; cv.dExact = T('03:00:00'); cv.dMin = Math.floor(cv.dExact); openApp('portal', { url: 'gw.mare.co.kr/cctv' }); return; }
  openApp('browser', { url: r.u });
}
/* ---------- 단서 (힌트 모드) ---------- */
const CLUES = [
  { id: 'g2', c: () => S.flags.gateSeen, t: '게이트 로그는 전부 G2에서만 찍힌다. 다른 개찰구는 조용하다.' },
  { id: 'date', c: () => S.flags.gateSeen, t: '표 번호가 전부 MA-130505로 시작한다. 2013년 5월 5일에 발권된 표?' },
  { id: 'count', c: () => S.flags.gateSeen, t: '입장보다 퇴장이 늘 적다. 안 나온 표 번호가 있다.' },
  { id: 'seq', c: () => S.flags.gateSeen2, t: '표 순번이 밤을 넘겨 이어진다. 어제 마지막 번호 다음부터 오늘이 시작된다.' },
  { id: 'jhend', c: () => S.visited.diary, t: '전임자 김재훈의 일지는 10/31에서 끝난다. 그날만 퇴장 칸이 비어 있다.' },
  { id: 'jhpost', c: () => S.visited.diary, t: '10/23 일지: 대학생 한 명이 "커뮤에 후기 올릴 거"라고 했다. 검색해 볼 수 있을까?' },
  { id: 'bar', c: () => S.visited.diary, t: '10/29 특이사항 일부가 검게 가려져 있다. 본사가 가린 것 같다.' },
  { id: 'back', c: () => S.flags.back, t: '인수인계 뒷면: 전임자가 날짜별로 첫 표의 순번을 적어 두었다. 내 로그와 이어질까?' },
  { id: 'drag', c: () => S.visited.post, t: '게시글에서 가린 이름은 드래그하면 보인다. 일지의 검은 띠도 그럴까?' },
  { id: 'selfie', c: () => S.visited.post, t: '게시글 단체사진 맨 뒤, 펜스 안쪽 개찰구 앞에 토끼 귀 머리띠를 한 아이가 서 있다.' },
  { id: 'sticker', c: () => S.visited.post, t: '매표소 유리 스티커에 옛 홈페이지 주소가 있다. 글자가 군데군데 지워졌다.' },
  { id: 'tkfail', c: () => S.flags.tkFail, t: '발권 조회는 내 사번으로 열리지 않는다. 자주 묻는 질문에 "관리 코드" 얘기가 있었다.' },
  { id: 'oldsite', c: () => S.visited.oldsite, t: '옛 홈페이지는 닫혔다. 예전 모습이 어딘가에 저장돼 있을지도.' }
];
function checkClues() {
  if (S.hint !== 'on') return;
  let added = 0;
  CLUES.forEach(c => { if (!S.clues.includes(c.id) && c.c()) { S.clues.push(c.id); added++; } });
  if (added) { save(); beep(880, .08, .03, 'triangle'); toast('메모장', `단서가 ${added}개 추가되었습니다.`, () => { memoTab = 'clue'; openApp('memo'); }); if (wins.memo) RENDER.memo(wins.memo.querySelector('.wbody')); }
}
let memoTab = 'rec';
RENDER.memo = body => {
  const tabs = [['rec', '열람 기록']].concat(S.hint === 'on' ? [['clue', '단서']] : []).concat([['free', '자유 메모']]);
  if (!tabs.some(t => t[0] === memoTab)) memoTab = 'rec';
  const opened = RECORDS.filter(r => S.visited[r.id]);
  const left = RECORDS.length - opened.length;
  let inner = '';
  if (memoTab === 'rec') {
    inner = `<div style="padding:12px 14px;font-size:13px;line-height:1.7;color:#3a3420"><div style="margin-bottom:8px;color:#6b5f2a">열람 ${opened.length} / 전체 ${RECORDS.length} <span style="font-size:11.5px">· 누르면 다시 열립니다</span></div>` +
      opened.map(r => `<div data-r="${r.id}" style="padding:8px 10px;margin-bottom:5px;background:#fff8c9;border:1px solid #eadc8a;border-radius:3px;cursor:pointer">📄 ${esc(r.t)}${r.id === 'story' && storyNew() ? ' <b style="color:#c0392b;font-size:11.5px">· 새 댓글</b>' : ''}</div>`).join('') +
      Array.from({ length: left }, () => `<div style="padding:8px 10px;margin-bottom:5px;border:1px dashed #d8cc86;border-radius:3px;color:#a89a58">??? <span style="font-size:11.5px">· 아직 열지 않은 기록</span></div>`).join('') + `</div>`;
  } else if (memoTab === 'clue') {
    const cl = CLUES.filter(c => S.clues.includes(c.id));
    inner = `<div style="padding:12px 14px;font-size:13.5px;line-height:1.75;color:#3a3420">${cl.length ? cl.map(c => `<div style="padding:7px 0;border-bottom:1px dashed #e4d690">· ${esc(c.t)}</div>`).join('') : '<div style="color:#8f8450">아직 적어 둔 단서가 없습니다.<br>로그와 문서를 살펴보세요.</div>'}</div>`;
  } else inner = `<textarea id="memoT" placeholder="자유롭게 메모하세요. (자동 저장)">${esc(S.memo || '')}</textarea>`;
  body.innerHTML = `<div class="memo" style="height:100%;display:flex;flex-direction:column;background:#fffde6"><div style="display:flex;border-bottom:1px solid #e6db9a;flex:none">${tabs.map(t => `<button data-t="${t[0]}" style="flex:1;border:0;padding:9px 6px;font-size:13px;background:${memoTab === t[0] ? '#fffde6' : '#f1eab8'};color:#3a3420;font-weight:${memoTab === t[0] ? 500 : 400}">${t[1]}</button>`).join('')}</div><div style="flex:1;overflow:auto;min-height:0">${inner}</div></div>`;
  body.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { memoTab = b.dataset.t; RENDER.memo(body); });
  body.querySelectorAll('[data-r]').forEach(d => d.onclick = () => openRecord(RECORDS.find(r => r.id === d.dataset.r)));
  const ta = $('#memoT'); if (ta) ta.oninput = e => { S.memo = e.target.value; save(); };
};

/* =========================================================
   메신저 (서다인)
   ========================================================= */
RENDER.msg = body => {
  body.innerHTML = `<div class="ms"><div class="who"><img src="img/${dainImg()}.jpg" id="dImg" alt=""><div><div class="nm">서다인 (시설팀)</div><div class="st" id="dSt">마레 어드벤처 시설관리</div></div></div><div class="log" id="mLog"></div><div class="ip" id="mIp"></div></div>`;
  $('#dImg').onclick = () => modal('서다인', `<img src="img/${dainImg()}.jpg" style="width:100%;border-radius:4px">`);
  drawMsgs();
};
function drawMsgs() {
  const log = $('#mLog'); if (!log) return;
  let lastD = null; let h = '';
  S.msgs.forEach(m => {
    if (m.d !== lastD) { lastD = m.d; const dd = dateOf(m.d, m.after); h += `<div class="dt">${dd.getFullYear()}년 ${dd.getMonth() + 1}월 ${dd.getDate()}일 ${DOW[dd.getDay()]}요일 · ${m.d}일차 근무</div>`; }
    if (m.who === 'sys') h += `<div class="ln sys"><div class="bb">${esc(m.text)}</div></div>`;
    else if (m.who === 'me') h += `<div class="ln me">${m.unread ? '<span class="rd">1</span>' : ''}<span class="tm">${m.tm}</span><div class="bb">${esc(m.text)}</div></div>`;
    else h += `<div class="ln"><div class="bb">${esc(m.text)}</div><span class="tm">${m.tm}</span></div>`;
  });
  log.innerHTML = h || `<div class="dt">대화 내용이 없습니다.</div>`;
  scrollMsg(); drawPrompt();
}
function scrollMsg() { const l = $('#mLog'); if (l) l.scrollTop = l.scrollHeight; }
function drawPrompt() {
  const ip = $('#mIp'); if (!ip) return; ip.innerHTML = '';
  const P = S.prompt;
  if (P && P.kind === 'choice') {
    const box = el('div', { class: 'ch' });
    P.options.forEach((o, i) => { const b = el('button', {}, esc(o)); b.onclick = () => answerPrompt(i, o); box.appendChild(b); });
    ip.appendChild(box);
  }
  const f = el('form', {}, `<input id="mIn" placeholder="${P && P.kind === 'text' ? esc(P.ph || '메시지 입력') : '메시지 입력'}" autocomplete="off"><button>전송</button>`);
  f.onsubmit = e => { e.preventDefault(); const v = $('#mIn').value.trim(); if (!v) return; if (S.prompt && S.prompt.kind === 'text') answerPrompt(-1, v); else freeSend(v); };
  ip.appendChild(f);
}
function pushMsg(who, text, extra = {}) {
  const tm = S.t < 0 ? '21:58' : hms(S.t, false);
  S.msgs.push(Object.assign({ d: S.day, after: S.t >= 120, who, text, tm }, extra));
  if (who === 'dain') {
    if (!wins.msg || wins.msg.classList.contains('hidden')) S.unread++;
    ding(); toast('💬 서다인', esc(text), () => openApp('msg'));
  }
  save(); drawMsgs(); renderTaskbar();
}
let dainQueue = [];
function dainSay(lines, gap = 1800) { // lines: 배열, 실제 시간 간격으로 순서대로
  lines.forEach((l, i) => dainQueue.push({ text: l, delay: i === 0 ? 0 : gap }));
  pumpDain();
}
let pumping = false;
function pumpDain() {
  if (pumping || !dainQueue.length) return; pumping = true;
  const q = dainQueue.shift();
  setTimeout(() => { pushMsg('dain', q.text); pumping = false; pumpDain(); }, q.delay);
}
function answerPrompt(i, text) {
  const P = S.prompt; S.prompt = null; pushMsg('me', text); save(); drawPrompt();
  const fn = PROMPTS[P.id]; if (fn) setTimeout(() => fn(i, text), 1500 + Math.random() * 1500);
}
function freeSend(v) {
  if (S.flags.dainDead) { pushMsg('me', v, { unread: true }); if (S.day === 4 && S.flags.jump) S.flags.jumpTold = 1; return; }
  if (S.day === 4 && S.flags.jump) { S.flags.jumpTold = 1; save(); }
  pushMsg('me', v);
  if (/재훈/.test(v)) setTimeout(() => dainSay(['재훈씨요? 음… 개인 사정이요ㅎㅎ', '아 맞다 초소 난방기 왼쪽 버튼 고장이에요ㅋㅋ 오른쪽 거 누르세요']), 2500);
  else setTimeout(() => dainSay([['ㅋㅋㅋ넵넵', '앗 저 지금 잠깐 뭐 하고 있어서 이따 볼게요!', 'ㅎㅎ 네!', '오 그렇구나'][Math.floor(Math.random() * 4)]]), 2200 + Math.random() * 2000);
}
const PROMPTS = {
  d1hello: (i) => {
    if (i === 1) { S.flags.askJH = 1; dainSay(['재훈씨요? 음… 개인 사정이요ㅎㅎ', '아 맞다 초소 난방기 왼쪽 버튼 고장이에요ㅋㅋ 오른쪽 거 누르세요']); }
    else dainSay(['반가워요ㅎㅎ 밤에 혼자 계시면 심심하실 텐데 저 늦게까지 깨어 있어요']);
  },
  q312: (i, text) => {
    const n = parseInt(text.replace(/[^0-9]/g, ''), 10);
    const outNow = LOGS[S.day].filter(r => r[1] === 'OUT' && T(r[0]) <= S.t).length;
    if (/^\s*\d+\s*$/.test(text) || !isNaN(n)) {
      if (n === outNow) dainSay([dv(['아 네네ㅎㅎ 고마워요', '오 딱 맞네요ㅋㅋ 감사해요', '넵 확인했어요!', '역시 빠르시다ㅎㅎ']), dv(['이제 4시까지는 초소 안에 계세요~', '4시 전까진 초소 밖에 나가지 마시구요', '이 시간엔 초소에만 계세요 아셨죠?ㅎㅎ', '4시까지는 문 잠그고 계세요~'])]);
      else dainSay([dv(['아 그렇구나ㅎㅎ', '음 그래요?ㅎㅎ', '아하 알겠어요', '그렇군요ㅋㅋ']), dv(['이제 4시까지는 초소 안에 계세요~', '4시 전까진 초소 밖에 나가지 마시구요', '이 시간엔 초소에만 계세요 아셨죠?ㅎㅎ', '4시까지는 문 잠그고 계세요~'])]);
    } else dainSay([dv(['ㅎㅎ 네 알겠어요', '앗 넵ㅋㅋ', '그렇구나요ㅎㅎ', '네넹']), dv(['이제 4시까지는 초소 안에 계세요~', '4시 전까진 초소 밖에 나가지 마시구요', '이 시간엔 초소에만 계세요 아셨죠?ㅎㅎ', '4시까지는 문 잠그고 계세요~'])]);
  }
};

/* =========================================================
   이벤트 (게임 속 시각 기준)
   ========================================================= */
// 날마다 말투를 조금씩 바꾼다 (같은 내용, 다른 표현)
function dv(arr) { return arr[(Math.max(1, S.day) - 1) % arr.length]; }
function reaction(prevDay) {
  const di = S.diaries[prevDay]; if (!di) return null;
  const A = ANSWER[prevDay];
  const okIn = di.in >= A.in && di.in <= A.in + 2;
  const k = (prevDay - 1) % 4;
  if (di.out === di.in && di.in > 0) return [['…숫자 맞추셨어요?', '그러지 마시라니까요. 퇴장은 찍힌 만큼만요'], ['어제 퇴장 칸 입장이랑 똑같이 쓰셨던데…', '그거 고치지 마세요. 찍힌 대로요'], ['또 숫자 맞추셨네요ㅎ', '안 맞는 게 정상이에요 진짜로'], ['…', '맞추지 말라니까']][k];
  if (/MA-|\b0[34]\d\d\b|[ACFS]-0\d{3}/.test(di.note || '')) { S.flags.wroteTicket = prevDay; return [['어제 일지 봤어요ㅎㅎ 표 번호는 안 적으셔도 돼요'], ['일지에 표 번호 적으셨더라구요ㅋㅋ 그건 빼셔도 돼요'], ['표 번호는 진짜 안 적으셔도 된다니까요ㅎㅎ'], ['번호 또 적으셨네요. 굳이요?ㅋㅋ']][k]; }
  if (okIn && di.out === A.out) return [['어제 일지 봤어요! 오 꼼꼼하시네요ㅋㅋ', '재훈씨는 맨날 대충 적었는데'], ['어제 것도 정확하던데요?ㅎㅎ', '본사에서 좋아하겠어요'], ['일지 확인했어요ㅋㅋ 이제 완전 익숙해지셨네요'], ['어제도 깔끔~ 👍', '재훈씨보다 낫다ㅋㅋ']][k];
  return [['어제 일지 봤어요ㅎㅎ 로그 좀 헷갈리셨죠?', '천천히 세셔도 돼요! 줄 하나씩'], ['어제 숫자 살짝 다르던데ㅎㅎ', 'IN이랑 OUT만 따로 세 보세요. 직원 출입 줄은 빼구요'], ['일지 봤는데 좀 헷갈리셨나 봐요ㅋㅋ', '검색창에 IN 쳐보면 편해요'], ['어제 것도 좀 애매하던데요ㅎㅎ', '괜찮아요 다들 처음엔 그래요']][k];
}
function keywordHint(prevDay) {
  const n = ((S.diaries[prevDay] || {}).note || '');
  if (/검은|가려|가린|줄|띠|지워/.test(n)) return ['아 그리고 일지 검은 줄 얘기 쓰셨던데ㅋㅋ', '본사가 가끔 그렇게 가려요. 근데 진짜 지운 건 아니래요 그냥 덮어놓은 거'];
  if (/조회|비밀번호|권한|사번/.test(n)) return ['발권 조회요? 그거 저도 권한 없어요ㅠ', '재훈씨는 어떻게 들어갔는지 모르겠지만ㅋㅋ'];
  if (/음악|소리|노래/.test(n)) return ['음악 소리요? 바람 소리예요ㅎㅎ 신경 쓰지 마세요'];
  return null;
}
const EVENTS = {
  1: [
    { at: '23:02', run: () => { dainSay(['안녕하세요~ 새로 오신 경비원님 맞죠?? 저 시설팀 서다인이에요ㅋㅋ', '인수인계 문서 보셨어요? 그거 재훈씨가 대충 써놔서 이해 안 되는 거 있으면 저한테 물어보세요🙏']); setTimeout(() => { S.prompt = { id: 'd1hello', kind: 'choice', options: ['네, 잘 부탁드려요!', '재훈씨는 왜 그만두셨어요?'] }; save(); drawPrompt(); }, 4000); } },
    { at: '23:15', run: () => dainSay(['아 그리고 정문 쪽 회전목마에 불 들어와도 놀라지 마세요ㅋㅋㅋ 전기가 아직 살아 있어서 가끔 그래요', '저도 처음엔 진짜 기절할 뻔함']) },
    { at: '00:40', run: () => dainSay(['게이트 로그 찍히는 거 보셨어요?', '그거 그냥 일지에 숫자만 적으시면 돼요! 입장 몇, 퇴장 몇', '입장보다 퇴장이 적게 찍혀도 그냥 그대로 적으시면 돼요', '퇴장 칸을 입장이랑 똑같이 고쳐 쓰지 마시고요ㅎㅎ 찍힌 숫자 그대로요', '표 번호도 굳이 조회 안 하셔도 돼요', '어차피 다 옛날 거라ㅋㅋ'], 1500) },
    { at: '03:12', run: () => q312('퇴장') },
    { at: '05:40', run: () => dainSay(['첫 근무 수고하셨어요! 일지 꼭 내고 퇴근하세요🙏']) },
    { at: '01:10', run: () => dainSay(['아 그리고 일지 쓰실 때 재훈씨가 쓴 거 참고하세요!', '포털 경비 일지에 그대로 남아 있어요. 그 사람 은근 꼼꼼하게 적어놨더라고요ㅋㅋ 특이사항 같은 거']) }
  ],
  2: [
    { at: '23:02', run: () => { const r = reaction(1); if (r) dainSay(r); } },
    { at: '23:10', run: () => { const k = keywordHint(1); if (k) dainSay(k); } },
    { at: '23:40', run: () => dainSay(['오늘은 동쪽 담 쪽 한 번씩 봐주세요ㅠ', '요즘 유튜버들이 5번 카메라 쪽으로 많이 넘어와요']) },
    { at: '01:35', run: () => { if (S.reported.intr2) dainSay(['헐 퇴거하셨어요? 첫 주부터 대박ㅋㅋㅋ', '보통 말로 하면 다 나가요. 근데 안에는 절대 들어가지 마시고요']); else dainSay(['혹시 아까 5번 카메라에 누구 없었어요?', '본사에서 동쪽 담 센서 울렸다고 연락 와서요']); } },
    { at: '03:12', run: () => q312(S.flags.wroteTicket === 1 ? '번호' : '퇴장') },
    { at: '05:40', run: () => dainSay(['오늘도 수고하셨어요ㅎㅎ']) }
  ],
  3: [
    { at: '23:02', run: () => { const r = reaction(2); if (r) dainSay(r); } },
    { at: '23:10', run: () => { const k = keywordHint(2); if (k) dainSay(k); } },
    { at: '23:25', run: () => { if (!S.flags.post) dainSay(['아 그거 아세요? 재훈씨 있을 때 대학생들 왔던 거 커뮤에 후기 올라왔었대요ㅋㅋ', '재훈씨가 그거 엄청 신경 썼었는데']); else dainSay(['오늘 바람 많이 분대요. 초소 창문 잘 닫으세요~']); } },
    { at: '02:50', run: () => dainSay(['3시 다 됐네요', '초소 문 잠그셨죠?ㅎㅎ']) },
    { at: '03:12', run: () => q312(S.flags.wroteTicket === 2 ? '번호' : '퇴장') },
    { at: '04:05', run: () => dainSay(['아 오늘은 좀 늦게 나왔네요']) },
    { at: '05:40', run: () => dainSay(['벌써 3일째네요! 수습 끝나면 매직 하우스 카메라도 보실 수 있을 거예요', '…근데 굳이 안 보셔도 돼요ㅋㅋ']) }
  ]
};
function q312(kind) {
  dainSay([dv(['경비원님 혹시 아직 계세요?', '경비원님~ 깨어 계시죠?', '저 또 왔어요ㅎㅎ 안 주무시죠?', '경비원님 계세요?', '이 시간에 죄송해요ㅠ']), kind === '번호' ? dv(['오늘은 몇 번까지 찍혔어요?', '표 번호 지금 어디까지 왔어요?', '마지막으로 찍힌 번호 몇 번이에요?', '오늘은 몇 번이에요?']) : dv(['오늘 퇴장 몇 명 찍혔어요?', '지금까지 OUT 몇 개예요?', '나간 사람 몇 명이에요 오늘?', '퇴장 몇 번 찍혔는지 봐주실래요?'])]);
  setTimeout(() => { S.prompt = { id: 'q312', kind: 'text', ph: '답장 입력' }; save(); drawPrompt(); }, 3000);
}
function runEvents() {
  const evs = EVENTS[S.day] || [];
  evs.forEach((e, i) => { const id = `${S.day}:${i}`; if (!S.fired[id] && S.t >= T(e.at)) { S.fired[id] = 1; save(); e.run(); } });
  // 3일차 03:00:00 — 그 순간 CH-01을 보고 있으면
  if (S.day === 3 && S.t >= T('03:00:00') && S.t < T('03:01:00') && !S.flags.g2barLive && $('#cvMain') && ptView === 'cctv' && cv.mode === 'live' && cv.ch === 'CH-01') { S.flags.g2barLive = 1; save(); glitch(); trackVisit(''); }
}

/* =========================================================
   시계
   ========================================================= */
let freezeEnd = 0;
function displayTime() {
  if (S.t < 0) return '21:58:00';
  if (performance.now() < freezeEnd) return '03:12:00';
  return hms(Math.min(S.t, 480));
}
let lastTick = performance.now();
function tick() {
  const now = performance.now(); const dt = now - lastTick; lastTick = now;
  if (S.running && !paused && performance.now() - lastInput > IDLE_MS && $('#card').classList.contains('hidden')) setPause(true, true);
  if (S.running && !document.hidden && !paused) {
    const before = S.t;
    S.t = Math.min(480, S.t + dt / MS_PER_GAME_MIN * (S.speed || 1));
    if (before < T('03:12') && S.t >= T('03:12')) freezeEnd = now + 20000;
    runEvents();
    gateAlerts();
    if (S.t >= 480) { S.running = false; S.ended = true; save(); shiftOver(); }
    if (Math.floor(before * 6) !== Math.floor(S.t * 6)) save();
  }
  musicOn(S.running && S.t >= T('03:00') && S.t < T('04:00'));
  // UI
  const tc = $('#trayClock'); if (tc) tc.innerHTML = `${displayTime().slice(0, 5)}${document.body.classList.contains('mob') ? ' · ' : '<br>'}${ymd(dateAt(S.day, Math.max(0, S.t)))}`;
  updatePortalHeader();
  if (ptView === 'gate' && $('#gLog') && gateDay === S.day) renderGate(false);
  if (ptView === 'cctv' && $('#cvMain')) { drawCctv(false); if (cv.mode === 'dvr' && cv.dDay === S.day) { const r = $('#dvR'); if (r) r.max = Math.max(0, Math.floor(S.t)); } }
  checkRealClock();
}
setInterval(tick, 250);
function gateAlerts() {
  const rows = LOGS[S.day].filter(r => T(r[0]) <= S.t);
  const seen = S.seenLines[S.day] || 0;
  if (rows.length > seen) {
    rows.slice(seen).forEach(r => { beep(r[1] === 'IN' ? 740 : 520, .08, .035, 'square'); toast('G2 개찰구 · 새 기록', `<span class="mono">${r[0]} ${r[1]} MA-130505-${r[2]}</span>`, () => { gateDay = S.day; openApp('portal', { url: 'gw.mare.co.kr/gate' }); }); });
    S.seenLines[S.day] = rows.length; save();
  }
}
let paused = false, lastInput = performance.now();
const IDLE_MS = 120000;
['pointerdown', 'pointermove', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach(ev => window.addEventListener(ev, () => { lastInput = performance.now(); }, { capture: true, passive: true }));
function setPause(on, auto) {
  paused = on; lastTick = performance.now(); lastInput = performance.now();
  const ov = $('#pause');
  if (on) { musicOn(false); ov.innerHTML = `<div style="text-align:center;line-height:2"><div style="font-size:15px;letter-spacing:.2em;color:#e8ecf0">자리 비움</div><div style="font-size:13px;color:#9aa3b0">${auto ? '2분 동안 조작이 없어 근무를 잠시 멈췄습니다.' : '근무를 잠시 멈췄습니다.'}<br>게임 속 시각 <span class="mono" style="color:#bfe3c6">${displayTime()}</span></div><button id="bResume" style="margin-top:18px;background:#1d2a3a;border:1px solid #3a4f69;color:#eef2f6;padding:10px 28px;border-radius:5px">근무 재개</button></div>`; ov.classList.remove('hidden'); $('#bResume').onclick = () => setPause(false); ov.onclick = e => { if (e.target === ov) setPause(false); }; }
  else ov.classList.add('hidden');
}
function checkRealClock() {
  const d = new Date(); if (d.getHours() === 3 && d.getMinutes() === 12 && !S.flags.real312 && S.started) { S.flags.real312 = 1; dainSay(['…지금 깨어 계시네요']); }
}

/* =========================================================
   근무 흐름
   ========================================================= */
function startShift() {
  if (S.running || S.ended) return;
  S.running = true; S.t = 0; save(); lastTick = performance.now();
  beep(660, .1, .05); toast('MARE 업무 포털', `${S.day}일차 근무 시작이 기록되었습니다. (22:00)`);
  if (wins.browser && hist[hpos] && hist[hpos].startsWith('gw.mare.co.kr')) go(hist[hpos]);
}
function shiftOver() {
  toast('MARE 업무 포털', '06:00 근무 종료. 경비 일지를 제출하고 퇴근하세요.', () => openApp('portal', { url: 'gw.mare.co.kr/diary' }));
  warnSnd();
}
function endDay() {
  const d = S.day;
  if (d >= LAST_DAY) { chapterEnd(); return; }
  const card = $('#card'); $('#cardIn').innerHTML = `<h3>${d}일차 근무 종료</h3><div>${dotDate(dateOf(d, 1))} 06:00 퇴근</div><button id="cNext">${d + 1}일차 출근</button>`;
  card.classList.remove('hidden');
  $('#cNext').onclick = () => {
    card.classList.add('hidden');
    S.day = d + 1; S.t = -2; S.running = false; S.ended = false; S.prompt = null; save();
    setFavicon(); gateDay = S.day; cv.dDay = S.day;
    if (wins.browser) go(hist[hpos]);
    pushMsg('sys', `${S.day}일차 · ${dotDate(dateOf(S.day))}`);
    if (S.day === 2) setTimeout(() => toast('시설관리본부 · 자동 회신', '경비 일지가 접수되었습니다. 신규 근무자는 <b>전임자 일지</b>를 참고하여 특이사항을 작성하시기 바랍니다.', () => openApp('portal', { url: 'gw.mare.co.kr/diary' })), 1500);
  };
}
function chapterEnd() {
  if (S.flags.chEnd) return;
  const card = $('#card');
  const done = S.day >= LAST_DAY && S.ended;
  if (!S.ticket) {
    if (done) { $('#cardIn').innerHTML = `<h3>3일차 근무 종료</h3><div>수습 기간이 끝났습니다.<br>그런데 아직 열지 못한 것이 하나 남아 있어요.<br><span style="color:#7a8696;font-size:12.5px">발권 조회를 열어야 4일차로 넘어갈 수 있어요. 일지와 괴담 게시판을 다시 살펴보세요.</span></div><button id="cBack">돌아가기</button>`; card.classList.remove('hidden'); $('#cBack').onclick = () => card.classList.add('hidden'); }
    return;
  }
  if (!done) { if (!S.flags.earlyTk) { S.flags.earlyTk = 1; save(); toast('MA-TICKET', '조회 서버와 동기화하는 중입니다. 잠시 뒤 다시 시도하세요.'); } return; }
  S.flags.chEnd = 1; save();
  $('#cardIn').innerHTML = `<h3>1막 · 출근</h3><div>발권 조회가 열렸습니다.<br>그날의 표를 하나씩 열어볼 차례예요.</div><div style="margin-top:22px;color:#7a8696;font-size:12.5px">2막(근무 4~6일차)은 다음 업데이트에서 이어집니다.<br>진행 상황은 저장되어 있어요.</div><button id="cOk">확인</button>`;
  card.classList.remove('hidden'); $('#cOk').onclick = () => card.classList.add('hidden');
}

/* =========================================================
   공포 장치 (1막 분량)
   ========================================================= */
function setFavicon() { const st = S.day <= 3 ? 1 : S.day <= 5 ? 2 : S.day <= 7 ? 3 : 4; const f = $('#favicon'); if (f) f.href = `img/fav${st}.png`; }
let baseTitle = '마레 어드벤처';
document.addEventListener('visibilitychange', () => {
  if (!S.started) return;
  document.title = document.hidden ? '레미가 기다리고 있어요' : baseTitle;
  lastTick = performance.now();
});

/* =========================================================
   시작
   ========================================================= */
function boot() {
  $('#start').classList.add('hidden');
  const b = $('#boot'); b.classList.remove('hidden'); b.style.opacity = 1;
  ac(); beep(440, .15, .04);
  setTimeout(() => { $('#desk').classList.remove('hidden'); b.style.opacity = 0; }, 1300);
  setTimeout(() => {
    b.classList.add('hidden'); renderIcons(); renderTaskbar(); setFavicon();
    if (!S.started) { S.started = true; save(); openApp('hand'); setTimeout(() => toast('MARE 업무 포털', '업무 포털을 열고 <b>근무 시작</b>을 누르세요.', () => openApp('portal')), 900); }
    else openApp('portal');
    gateDay = S.day; cv.dDay = S.day;
  }, 2600);
}
$('#speedSel').value = String(S.speed || 2);
$('#speedSel').onchange = e => { S.speed = +e.target.value; save(); const d = $('#durTx'); if (d) d.textContent = 24 / S.speed; if (typeof drawSpd === 'function') drawSpd(); };
{ const d = $('#durTx'); if (d) d.textContent = 24 / (S.speed || 2); }
$('#bGo').textContent = S.started ? `이어하기 (${S.day}일차)` : '출근하기';
$('#bGo').onclick = () => {
  if (S.hint) { boot(); return; }
  modal('메모장 힌트 설정', `<div style="line-height:1.8">메모장에 <b>단서 노트</b>를 켤지 고르세요.<br><span style="color:#b0473d;font-size:12.5px">한 번 정하면 바꿀 수 없습니다.</span></div>
<div style="margin-top:12px;padding:10px 12px;background:#f3f7f2;border:1px solid #cfe0cc;border-radius:4px;font-size:13px;line-height:1.7"><b>켜기</b> — 게임 진행을 도와줍니다. 발견한 이상한 점이 메모장에 자동으로 정리됩니다. <span style="color:#3d8b5a">난이도가 쉬워집니다.</span></div>
<div style="margin-top:8px;padding:10px 12px;background:#f7f3f2;border:1px solid #e0d2cf;border-radius:4px;font-size:13px;line-height:1.7"><b>끄기</b> — 단서는 직접 찾아 정리해야 합니다. <span style="color:#b0473d">몰입도와 난이도가 올라갑니다.</span></div>
<div style="margin-top:10px;font-size:12px;color:#5f6b7a">열어본 페이지 목록(열람 기록)은 어느 쪽이든 메모장에서 볼 수 있습니다.</div>`, [{ label: '끄기', value: 'off' }, { label: '켜기', value: 'on', primary: true }]).then(v => { S.hint = v; save(); boot(); });
};
$('#bReset').onclick = () => modal('처음부터 다시', '저장된 진행 상황을 모두 지우고 처음부터 시작할까요?', [{ label: '취소', value: 0 }, { label: '지우기', value: 1, primary: true }]).then(v => { if (v) { const sp = S.speed; S = fresh(); S.speed = sp; save(); $('#bGo').textContent = '출근하기'; } });
$('#vol').onclick = () => { S.sound = !S.sound; $('#vol').textContent = S.sound ? '🔊' : '🔇'; save(); if (!S.sound) musicOn(false); };
$('#vol').textContent = S.sound ? '🔊' : '🔇';

/* =========================================================
   2막 — 근무 4~6일차 (2018.11.15 · 16 · 19)
   ========================================================= */
Object.assign(LOGS, {
  4: [['23:44:02', 'IN', 'A-0400'], ['23:44:05', 'IN', 'A-0401'], ['00:38:19', 'IN', 'F-0402'], ['01:12:47', 'IN', 'A-0403'], ['01:12:50', 'IN', 'C-0404'], ['02:05:33', 'IN', 'A-0405'], ['03:10:21', 'OUT', 'A-0400'], ['03:24:08', 'OUT', 'F-0402'], ['03:24:11', 'OUT', 'A-0403'], ['04:01:56', 'OUT', 'A-0405']],
  5: [['23:52:40', 'IN', 'A-0406'], ['23:52:44', 'IN', 'A-0407'], ['00:47:31', 'IN', 'C-0408'], ['00:47:33', 'IN', 'A-0409'], ['01:33:12', 'IN', 'A-0410'], ['02:21:05', 'IN', 'F-0411'], ['03:05:17', 'OUT', 'A-0406'], ['03:05:20', 'OUT', 'C-0408'], ['03:41:44', 'OUT', 'A-0409'], ['04:15:30', 'OUT', 'F-0411']],
  w1: [['00:12:31', 'IN', 'A-0412'], ['00:12:35', 'IN', 'A-0413'], ['02:44:10', 'OUT', 'A-0412'], ['03:20:02', 'OUT', 'A-0413']],
  w2: [['23:58:47', 'IN', 'C-0414'], ['01:40:16', 'IN', 'A-0415'], ['03:01:59', 'OUT', 'C-0414'], ['04:10:33', 'OUT', 'A-0415']],
  6: [['00:30:52', 'IN', 'A-0416'], ['00:30:54', 'IN', 'C-0417'], ['00:30:56', 'IN', 'A-0418'], ['01:48:10', 'IN', 'A-0419'], ['01:48:13', 'IN', 'A-0420'], ['03:12:00', 'IN', 'STAFF-0213'], ['03:30:47', 'OUT', 'A-0419'], ['03:30:50', 'OUT', 'A-0420'], ['04:02:11', 'OUT', 'A-0418']]
});
Object.assign(ANSWER, { 4: { in: 6, out: 4 }, 5: { in: 6, out: 4 }, 6: { in: 5, out: 3 } });
function gateDays() { const a = []; for (let d = 1; d <= S.day; d++) { if (d === 6) a.push('w1', 'w2'); a.push(d); } return a; }

/* ---------- CCTV 프레임 (재정의) ---------- */
function frameFor(day, ch, t) {
  const inn = (a, b) => t >= T(a) && t < T(b);
  if (ch === 'CH-03') {
    const on = (day === 1 && inn('23:13', '23:31')) || (day === 2 && inn('02:05', '02:25')) || (day === 3 && inn('03:00', '03:40')) || (day === 4 && inn('01:00', '01:15')) || (day === 5 && inn('02:30', '02:50')) || (day === 6 && inn('03:12', '03:30'));
    return { img: on ? 'ch03_on' : 'ch03_off' };
  }
  if (ch === 'CH-07') {
    if (day < 4) return { spec: 'nosig' };
    if (day === 5 && inn('23:30', '03:30')) return { img: 'ch07_child' };
    if (day === 6 && t >= T('04:00')) return { img: 'ch07_mask' };
    return { img: day >= 6 ? 'ch07_s1' : 'ch07_base' };
  }
  if (ch === 'CH-01') {
    if (day === 3 && inn('03:00:00', '03:01:00')) return { img: 'g2bar', live: true, base: 'ch01_red' };
    if (day === 6 && inn('00:30:52', '00:31:30')) return { img: 'g2bar', live: true, base: 'ch01_red' };
    if (day === 6 && inn('03:12:00', '03:13:00')) return { img: 'dain_back', live: true, base: 'ch01_red' };
    return { img: 'ch01_red' };
  }
  if (ch === 'CH-05') {
    if (day === 2 && inn('00:40', '01:30') && !(S.evict[2] !== undefined && t >= S.evict[2])) return { img: 'ch05_b' };
    if (day === 3 && inn('00:40', '02:00')) return { img: 'ch05_c' };
    return { img: 'ch05_a' };
  }
}
HIDDEN[6] = { 'CH-01': { '00:30:52': 'g2bar', '00:30:54': 'g2bar', '00:30:56': 'g2bar', '03:12:00': 'dain_back', '03:12:01': 'dain_back', '03:12:02': 'dain_back' } };
Object.assign(SPOTS, {
  ch07_child: [{ x: .447, y: .75, r: .07, type: '미아·실종', id: 'childRep' }],
  ch07_mask: [{ x: .46, y: .82, r: .09, type: '침입자', id: 'maskRep' }],
  dain_back: [{ x: .40, y: .55, r: .1, type: '침입자', id: 'dainRep' }]
});
const _resolveReport = resolveReport;
resolveReport = function (hit, type, late, vt) {
  if (hit && hit.type === type && ['childRep', 'maskRep', 'dainRep'].includes(hit.id)) {
    const key = hit.id + S.day; if (S.reported[key]) { toast('본사 시설관리본부', '이미 접수된 건입니다.'); return; }
    S.reported[key] = 1; markTask('rep');
    if (hit.id === 'childRep') { addNote('매직 하우스 앞 펜스 안에 아이 1명' + (late ? ' (지연 보고)' : '')); warnSnd(); toast('본사 시설관리본부', '접수되었습니다. 해당 구역은 출입 통제 구역으로 현장 확인이 불가합니다. 순찰하지 마십시오.'); }
    if (hit.id === 'maskRep') { addNote('매직 하우스 앞 인형탈 1명'); warnSnd(); toast('시스템', '해당 구역 동작 감지 기록 없음'); }
    if (hit.id === 'dainRep') { addNote('03:12 G2 직원 출입'); toast('본사 시설관리본부', '직원 출입으로 확인됩니다. (STAFF-0213) 별도 조치 불필요.'); }
    return;
  }
  return _resolveReport(hit, type, late, vt);
};

/* ---------- 신원 확인 ---------- */
const ID_SPOTS = {
  ch07_child: [{ x: .447, y: .75, r: .08, id: 'child' }],
  ch07_mask: [{ x: .46, y: .82, r: .09, id: 'park' }],
  dain_back: [{ x: .40, y: .55, r: .11, id: 'dain' }],
  ch05_c: [{ x: .25, y: .41, r: .08, id: 'nobody' }],
  ch05_b: [{ x: .56, y: .30, r: .09, id: 'nobody' }, { x: .72, y: .35, r: .09, id: 'nobody' }]
};
function idModal(title) {
  return new Promise(res => {
    $('#mh').textContent = title;
    $('#mc').innerHTML = `선택한 사람의 <b>표 번호</b> 또는 <b>사번</b>을 입력하세요.<input id="idIn" class="f" style="width:100%;margin-top:10px;padding:8px;border:1px solid #9fb0c3;border-radius:3px" placeholder="예: MA-130505-A-0381 / STAFF-0000" autocomplete="off">`;
    const f = $('#mf'); f.innerHTML = '';
    const cancel = el('button', {}, '취소'), ok = el('button', { class: 'p' }, '조회');
    cancel.onclick = () => { $('#modal').classList.add('hidden'); res(null); };
    ok.onclick = () => { const v = $('#idIn').value; $('#modal').classList.add('hidden'); res(v); };
    f.append(cancel, ok); $('#modal').classList.remove('hidden'); setTimeout(() => { const i = $('#idIn'); if (i) { i.focus(); i.onkeydown = e => { if (e.key === 'Enter') ok.click(); }; } }, 50);
  });
}
function idCheck(e) {
  const s = $('#scrA'); const r = s.getBoundingClientRect();
  const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  const key = lastKey.scrA;
  const hit = (ID_SPOTS[key] || []).find(p => Math.hypot(x - p.x, (y - p.y) * .75) < p.r);
  cv.idm = false; s.classList.remove('rep'); const bi = $('#bId'); if (bi) bi.textContent = '신원 확인';
  if (!hit) { toast('신원 확인', '선택한 지점에 사람이 없습니다.'); return; }
  idModal('신원 확인 — ' + cv.ch).then(v => {
    if (v === null) return;
    const n = (v || '').toUpperCase().replace(/\s/g, '');
    const num = (n.match(/(\d{4})$/) || [])[1];
    if (hit.id === 'child' && num === '0417' && !/[AFS]-0417$/.test(n)) {
      warnSnd(); S.flags.idChild = 1; save(); trackVisit('');
      modal('신원 확인 결과', `<div class="mono" style="font-size:12.5px;line-height:1.8">MA-130505-C-0417 · 어린이 입장권<br>발권 2013-05-05 11:02:37 · 카드(****-3315)<br>입장 2013-05-05 11:05:22 (G2)<br>퇴장 <b style="color:#b0473d">미처리</b><br>비고 매직 하우스 17:00 회차 — 행운의 관객</div><div style="margin-top:10px;font-size:12.5px;color:#5f6b7a">게이트 로그에는 아직 이 표의 입장 기록이 없습니다.</div>`);
      if (S.day === 5 && !S.flags.confess) { S.flags.confess = 1; save(); setTimeout(() => dainSay(['…방금 매직 하우스 카메라 보셨어요?', '저 사실 그때 여기서 알바했어요', '매직 하우스 안내요ㅋㅋ 공고 보고 들어왔어요', '행운의 관객을 무대로 데려가는 게 제 일이었어요', '아니다 주말 잘 보내세요🙏'], 2600), 6000); }
      return;
    }
    if (hit.id === 'dain' && num === '0213') { modal('신원 확인 결과', `<div class="mono" style="font-size:12.5px;line-height:1.8">STAFF-0213 · 서다인 · 시설팀(계약)<br>출입 2018-11-19 03:12:00 IN (G2)<br>퇴장 <b style="color:#b0473d">미처리</b></div>`); return; }
    if (hit.id === 'park' && num === '0001' && /STAFF|^0001$/.test(n)) { warnSnd(); S.flags.idPark = 1; save(); modal('신원 확인 결과', `<div class="mono" style="font-size:12.5px;line-height:1.8">STAFF-0001 · 박○○ · 공연팀<br>출입 2013-05-05 08:30:11 IN<br>퇴장 <b style="color:#b0473d">미처리</b><br>※ 보존 기한이 지난 기록입니다</div>`); return; }
    if (hit.id === 'nobody') { toast('신원 확인', '일치하는 기록 없음 — 표나 사번 없이 들어온 사람입니다.'); return; }
    toast('신원 확인', '일치하는 기록 없음');
  });
}
const _cctvView = PT_VIEWS.cctv;
PT_VIEWS.cctv = c => {
  _cctvView(c);
  const bc = $('#bCmp'); if (bc && !$('#bId')) { const b = el('button', { class: 'btn gray', id: 'bId' }, cv.idm ? '확인 취소' : '신원 확인'); b.onclick = () => { cv.idm = !cv.idm; cv.rep = false; b.textContent = cv.idm ? '확인 취소' : '신원 확인'; const s = $('#scrA'); if (s) s.classList.toggle('rep', cv.idm); if (cv.idm) toast('신원 확인', '화면에서 사람을 누르세요.'); }; bc.after(b); }
  const a = $('#scrA'); if (a) a.onclick = e => { if (cv.idm) idCheck(e); else onScrClick(e); };
  if (S.day === 4 && S.running && cv.mode === 'live' && !S.flags.jump && S.t >= T('03:00')) setTimeout(() => { if (ptView === 'cctv' && $('#scrA') && cv.mode === 'live' && !S.flags.jump) doJump(); }, 3500);
};

/* ---------- 점프 스케어 (4일차, 한 번만) ---------- */
let jumpWatch = 0, a2Last = performance.now();
function noiseBurst(dur = 1.6, vol = .18) {
  if (!S.sound) return; const a = ac(); if (!a) return;
  const len = Math.floor(a.sampleRate * dur), buf = a.createBuffer(1, len, a.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len * .4);
  const src = a.createBufferSource(), g = a.createGain(); src.buffer = buf; g.gain.value = vol; src.connect(g).connect(a.destination); src.start();
  beep(55, dur, .25, 'sawtooth'); beep(82, dur * .8, .12, 'square');
}
function doJump() {
  if (S.flags.jump) return; const s = $('#scrA'); if (!s) return;
  S.flags.jump = { t: S.t }; save();
  const ov = el('div'); ov.style.cssText = 'position:absolute;inset:0;z-index:5;background:#000';
  const cn = el('canvas', { width: 160, height: 120 }); cn.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated';
  const im = el('img', { src: 'img/jump.jpg' }); im.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:none;filter:contrast(1.15)';
  ov.append(cn, im); s.appendChild(ov);
  const x = cn.getContext('2d'); let on = true;
  const nz = () => { if (!on) return; const d = x.createImageData(160, 120); for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; } x.putImageData(d, 0, 0); requestAnimationFrame(nz); }; nz();
  beep(180, .3, .08, 'sawtooth');
  setTimeout(() => { im.style.display = 'block'; cn.style.opacity = .25; noiseBurst(1.6, .2); }, 300);
  setTimeout(() => { im.style.display = 'none'; cn.style.opacity = 1; }, 1800);
  setTimeout(() => { on = false; ov.remove(); S.t += 2 / 60; save(); }, 2100);
}
function act2Tick() {
  const now = performance.now(), dt = now - a2Last; a2Last = now;
  if (!S.running || paused || document.hidden) return;
  const viewing = ptView === 'cctv' && $('#cvMain') && cv.mode === 'live' && wins.browser && !wins.browser.classList.contains('hidden');
  if (S.day === 4 && !S.flags.jump && viewing && S.t >= T('02:00') && S.t < T('03:00')) { jumpWatch += dt; if (jumpWatch >= 15000) doJump(); }
  if (S.day === 6 && S.t >= T('03:12') && !S.flags.dainDead) { S.flags.dainDead = 1; save(); }
  if (S.day === 6 && S.t >= T('03:11') && !S.flags.shared) { S.flags.shared = 1; save(); }
}
setInterval(act2Tick, 250);

/* ---------- 메신저 2막 ---------- */
Object.assign(EVENTS, {
  4: [
    { at: '23:02', run: () => dainSay(['경비원님 혹시 발권 조회 들어가셨어요?ㅋㅋ', '전산팀에서 접속 기록 떴다고 연락 왔더라구요', '본사엔 제가 잘 말해두었어요 걱정 마세요', '...뭐 보셨어요?']) },
    { at: '23:10', run: () => { const r = reaction(3); if (r) dainSay(r); } },
    { at: '03:12', run: () => q312('번호') },
    { at: '05:40', run: () => dainSay(['고생 많으셨어요~ 조심히 들어가세요']) }
  ],
  5: [
    { at: '23:02', run: () => { const r = reaction(4); dainSay(['금요일이네요ㅎㅎ 주말엔 근무 없으시죠?', '주말에도 로그는 찍혀요. 월요일에 보시면 알 거예요'].concat(r ? r : [])); } },
    { at: '23:06', run: () => { if (S.flags.jumpTold) dainSay(['어제 그거요?', '안 보시는 게 나아요ㅋㅋ']); } },
    { at: '03:12', run: () => { dainSay(['경비원님 혹시 아직 계세요?', '0417 언제 올 것 같아요?']); setTimeout(() => { S.prompt = { id: 'q0417', kind: 'text', ph: '날짜 입력 (예: 11/20)' }; save(); drawPrompt(); }, 3000); } },
    { at: '05:40', run: () => { if (!S.flags.confess) dainSay(['주말 잘 보내세요🙏']); } }
  ],
  6: [
    { at: '23:02', run: () => dainSay(['경비원님 오늘 저 잠깐 들를게요', '서윤이 오는 날이라']) },
    { at: '00:31', run: () => dainSay(['왔다']) },
    { at: '02:47', run: () => { dainSay(['저 그날 서윤이 손 잡고 모자 안으로 데려다 줬어요', '레미 탈 쓴 박선배가 손 내밀면 제가 데려다 주는 거였어요', '엄마도 따라 들어갔구요', '이번엔 데리고 나올게요'], 2600); setTimeout(() => { S.prompt = { id: 'd6go', kind: 'choice', options: ['가지 마세요', '같이 갈게요', '…조심하세요'] }; save(); drawPrompt(); }, 9000); } },
    { at: '03:11', run: () => dainSay(['G2 쪽이에요 CCTV 보지 마세요', '숫자 맞춰질 거예요ㅋㅋ']) },
    { at: '04:44', run: () => { S.flags.dainDead = 1; dainSay(['경비원님 저 나왔어요ㅋㅋ', '서윤이도요', '놀라셨죠 죄송해요🙏 내일 얘기해요']); } }
  ]
});
Object.assign(PROMPTS, {
  q0417: (i, text) => {
    const t = text.replace(/\s/g, '');
    const ok = /(^|[^0-9])19(일)?$|11\/19|11월19|1119|월요일/.test(t);
    if (ok) { S.flags.predict = 1; save(); dainSay(['저도 그렇게 계산했어요', '월요일이네요']); }
    else dainSay(['음…', '재훈씨는 다르게 계산했었는데ㅋㅋ']);
  },
  d6go: (i) => {
    if (i === 1) dainSay(['아뇨 경비원님은 초소에 계세요. 인수인계 6번이요ㅋㅋ', '금방 나올게요']);
    else dainSay(['괜찮아요ㅋㅋ 금방 나올게요']);
  }
});
// 6일차 03:12 이후 보낸 메시지는 '1'이 사라지지 않는다 (사라지는 건 다음 03:12)

/* ---------- 발권 조회 (열림) ---------- */
const UNC = new Set([382, 384, 387, 389, 390, 395, 398, 401, 404, 407, 410, 416, 417, 712]);
const KNOWN_KIND = {}; Object.keys(LOGS).forEach(k => LOGS[k].forEach(r => { const m = r[2].match(/^([ACFS])-(\d{4})$/); if (m) KNOWN_KIND[+m[2]] = m[1]; }));
Object.assign(KNOWN_KIND, { 712: 'A', 1203: 'F', 1: 'F' });
const hsh = n => { let x = (n * 2654435761) >>> 0; x ^= x >>> 13; x = Math.imul(x, 1274126177) >>> 0; return (x ^ (x >>> 16)) >>> 0; };
const sec2 = s => `${pad(Math.floor(s / 3600))}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
function buySec(n) {
  const A = 9 * 3600 + 30 * 60, B = 10 * 3600 + 41 * 60 + 12, C = 11 * 3600 + 2 * 60 + 37, D = 16 * 3600 + 40 * 60;
  if (n === 381 || n === 382) return B; if (n >= 416 && n <= 418) return C;
  if (n < 381) return Math.round(A + (B - A) * (n - 1) / 380);
  if (n < 416) return Math.round(B + (C - B) * (n - 382) / 34) + (hsh(n) % 9);
  return Math.round(C + (D - C) * (n - 418) / 785) + (hsh(n) % 11);
}
function ticketRec(raw) {
  const q = (raw || '').toUpperCase().replace(/\s/g, '');
  const m = q.match(/^(?:MA-?)?(?:(\d{6})-?)?(?:([ACFS])-?)?(\d{1,4})$/);
  if (!m) return null;
  const date = m[1] || '130505', kind = m[2], n = +m[3];
  if (date === '950505') return n === 1 ? { expired: true, code: 'MA-950505-F-0001' } : null;
  if (date !== '130505' || n < 1 || n > 1203) return null;
  const k = KNOWN_KIND[n] || (n % 10 === 2 || n % 10 === 7 ? 'C' : hsh(n) % 13 === 0 ? 'F' : 'A');
  if (kind && kind !== k) return null;
  const h = hsh(n), code = `MA-130505-${k}-${pad4(n)}`;
  const buy = buySec(n);
  const ent = n === 381 ? 10 * 3600 + 44 * 60 + 5 : n === 382 ? 10 * 3600 + 44 * 60 + 7 : n >= 416 && n <= 418 ? 11 * 3600 + 5 * 60 + 20 + (n - 416) * 2 : buy + 120 + h % 70;
  const unc = UNC.has(n) || (n > 420 && n !== 712 && h % 3 === 0);
  let out;
  if (unc) out = '미처리';
  else if (n === 381) out = '2013-05-05 17:52:30 (비상문)';
  else if (n === 418) out = '2013-05-05 17:55:41 (비상문)';
  else if (h % 2) out = `2013-05-05 ${sec2(17 * 3600 + 49 * 60 + h % 840)} (비상문)`;
  else out = `2013-05-05 ${sec2(Math.min(ent + 3600 * 2 + h % 9000, 17 * 3600 + 30 * 60))} (정문)`;
  const card = n >= 416 && n <= 418 ? '3315' : pad4(1000 + h % 9000);
  const pay = (n === 381 || n === 382) ? '현금' : k === 'C' ? `${h % 3 ? '카드(****-' + card + ')' : '현금'} · 0원 (어린이날 무료 입장)` : k === 'S' ? '직원 초대권 · 0원' : (n >= 416 && n <= 418) || h % 3 ? `카드(****-${card})` : '현금';
  const kindName = { A: '대인 입장권', C: '어린이 입장권', F: '자유이용권', S: '직원 초대권' }[k];
  const win = n === 381 || n === 382 ? '정문 매표소 2번' : `정문 매표소 ${1 + h % 4}번`;
  const note = n === 382 ? '매직 하우스 11:00 회차 — 행운의 관객' : n === 712 ? '매직 하우스 14:00 회차 — 행운의 관객' : n === 417 ? '매직 하우스 17:00 회차 — 행운의 관객' : '—';
  return { code, n, k, buy: '2013-05-05 ' + sec2(buy), kindName, pay, win, ent: `2013-05-05 ${sec2(ent)} (G2)`, out, note, unc };
}
function pad4(n) { return String(n).padStart(4, '0'); }
let tkTab = 'tk';
const JH_HIST = [['2018-10-29 02:11', 'MA-130505-A-0282'], ['2018-10-29 02:13', 'MA-130505-A-0284'], ['2018-10-29 02:14', 'MA-130505-C-0285'], ['2018-10-29 02:20', 'MA-130505-A-0001'], ['2018-10-29 02:26', 'MA-130505-F-1203'], ['2018-10-29 02:40', 'MA-950505-F-0001']];
PT_VIEWS.ticket = c => {
  const pre = PT_VIEWS._ticketLocked;
  if (!S.ticket) { pre(c); return; }
  trackVisit('gw.mare.co.kr/ticket');
  c.innerHTML = `<h2>발권 조회</h2><div class="sub" style="margin-bottom:10px">【MARE ADVENTURE 발권 관리 시스템】 ※ 서비스 종료된 데이터베이스입니다 · 관리 코드로 접속됨</div>
<div class="tabs"><button data-t="tk">입장권 조회</button><button data-t="st">직원 출입 이력</button><button data-t="hi">최근 조회 이력</button></div><div id="tkBody"></div>`;
  c.querySelectorAll('[data-t]').forEach(b => { b.className = b.dataset.t === tkTab ? 'on' : ''; b.onclick = () => { tkTab = b.dataset.t; PT_VIEWS.ticket(c); }; });
  const body = $('#tkBody');
  if (tkTab === 'tk') {
    body.innerHTML = `<form id="tkQ" style="display:flex;gap:6px;max-width:560px;margin-bottom:12px"><input class="f" id="tkN" style="flex:1;min-width:0" placeholder="표 번호 (예: MA-130505-A-0381)" autocomplete="off"><button class="btn">조회</button></form><pre class="log mono sel" id="tkOut" style="min-height:160px;color:#e3e3d5;background:#141a14">표 번호를 입력하세요.</pre>`;
    $('#tkQ').onsubmit = e => {
      e.preventDefault(); const v = $('#tkN').value; const r = ticketRec(v); const out = $('#tkOut');
      S.tkHist = S.tkHist || []; S.tkHist.push([`${ymd(dateAt(S.day, Math.max(0, S.t)))} ${displayTime().slice(0, 5)}`, r ? (r.code || '') : v.toUpperCase()]); save();
      if (!r) { out.textContent = '조회 결과 없음.'; return; }
      if (r.expired) { warnSnd(); out.innerHTML = `표 번호   ${r.code}\n\n<span class="w">조회 불가 — 보존 기한 경과</span>`; S.flags.f0001 = 1; save(); checkClues(); return; }
      out.innerHTML = `표 번호   ${r.code}\n발권일시   ${r.buy}\n권종       ${r.kindName}\n결제       ${r.pay}\n판매창구   ${r.win}\n입장       ${r.ent}\n퇴장       ${r.unc ? '<span class="w">미처리</span>' : r.out}\n비고       ${r.note}`;
      if (r.note !== '—') { S.flags.tkLucky = 1; }
      if (/비상문/.test(r.out)) S.flags.tkEmerg = 1;
      if (r.n >= 416 && r.n <= 418) { S.flags.tkFam = (S.flags.tkFam || 0) | (1 << (r.n - 416)); }
      save(); checkClues();
    };
  } else if (tkTab === 'st') {
    const rows = [['STAFF-0001', '박○○  ', '공연팀    ', '2013-05-05 08:30:11', 'IN'], ['STAFF-0001', '박○○  ', '공연팀    ', '—                  ', 'OUT 미처리'], ['', '', '', '', ''], ['STAFF-0187', '김재훈 ', '경비(외주)', '2018-10-31 03:58:14', 'IN'], ['STAFF-0187', '김재훈 ', '경비(외주)', '—                  ', 'OUT 미처리']];
    if (S.day > 6 || (S.day === 6 && S.t >= T('03:12'))) rows.push(['', '', '', '', ''], ['STAFF-0213', '서다인 ', '시설팀    ', '2018-11-19 03:12:00', 'IN'], ['STAFF-0213', '서다인 ', '시설팀    ', '—                  ', 'OUT 미처리']);
    const mine = []; for (let d = 1; d <= S.day; d++) if (d < S.day || S.t >= 0) mine.push(['STAFF-0241', '(본인) ', '경비(외주)', `${ymd(dateOf(d))} 22:00:00`, 'IN']);
    if (mine.length) { rows.push(['', '', '', '', '']); rows.push(...mine); rows.push(['STAFF-0241', '(본인) ', '경비(외주)', '—                  ', 'OUT 미처리']); }
    body.innerHTML = `<pre class="log mono sel" style="color:#e3e3d5;background:#141a14">사번        이름     소속        일시                 구분\n${rows.map(r => r[0] ? `${r[0]}  ${r[1]}  ${r[2]}  ${r[3]}  ${r[4].includes('미처리') ? '<span class="w">' + r[4] + '</span>' : r[4]}` : '').join('\n')}</pre>`;
    S.flags.staffHist = 1; save(); checkClues();
  } else {
    const h = JH_HIST.map(r => `${r[0]}   0505(관리 코드)   ${r[1].padEnd(18)}${r[1].startsWith('MA-950505') ? '<span class="w">보존 기한 경과</span>' : ''}`).concat((S.tkHist || []).slice(-30).map(r => `${r[0]}   0505(관리 코드)   ${String(r[1]).slice(0, 18).padEnd(18)}`));
    body.innerHTML = `<pre class="log mono sel" style="color:#e3e3d5;background:#141a14">조회 일시          접속          조회 번호\n${h.join('\n')}</pre>`;
    S.flags.recentHist = 1; save(); checkClues();
  }
};
// 잠긴 화면은 원래 코드를 그대로 사용
PT_VIEWS._ticketLocked = c => {
  c.innerHTML = `<h2>발권 조회</h2><div class="card" style="max-width:420px"><div style="font-size:13px;color:#4a5566;margin-bottom:12px">MA-TICKET v1.3 · 발권 이력 조회<br><span style="color:#b0473d">권한 없음 — 관리자 승인 필요</span></div><form id="tkF" style="display:flex;flex-direction:column;gap:8px"><label style="font-size:12.5px;color:#4a5566">사번</label><input class="f" id="tkId" placeholder="STAFF-____" autocomplete="off"><button class="btn">로그인</button><div id="tkMsg" style="font-size:12.5px;color:#b0473d;min-height:18px"></div></form></div>`;
  $('#tkF').onsubmit = e => {
    e.preventDefault(); const v = $('#tkId').value.trim().toUpperCase().replace(/^STAFF-?/, '').replace(/\s/g, '');
    const msg = $('#tkMsg');
    if (v === '0505') { S.ticket = true; save(); warnSnd(); toast('MA-TICKET', '관리 코드가 확인되었습니다.'); nav('gw.mare.co.kr/ticket'); if (S.day === 3 && S.diaries[3]) setTimeout(() => endDay(), 1500); return; }
    if (!S.flags.tkFail) { S.flags.tkFail = 1; save(); checkClues(); }
    msg.textContent = v === '0187' ? '퇴사 처리된 사번입니다. (처리일 2018.11.01)' : v === '0001' ? '보존 기한이 지난 사번입니다.' : (v === '0241' || v === '0213') ? '권한 없음 — 관리자 승인 필요' : '등록되지 않은 사번입니다.';
  };
};

/* ---------- 시설팀 공유 폴더 ---------- */
PT_VIEWS.share = c => {
  if (!(S.flags.shared && S.day >= 7)) { c.innerHTML = `<h2>시설팀 공유 폴더</h2><div class="card" style="font-size:13.5px;color:#4a5566">접근 권한이 없습니다.<br><span class="sub">시설팀 담당자가 폴더를 공유하면 열람할 수 있습니다.</span></div>`; return; }
  trackVisit('gw.mare.co.kr/share');
  const files = [['🖼', '매직하우스_1층평면도.jpg', 'blueprint', '2018.11.19 03:11'], ['🖼', '창고_인형탈_20181102.jpg', 'burnmask', '2018.11.19 03:11'], ['📄', '경비원님께.txt', 'memo', '2018.11.19 03:11'], ['📁', 'B2 — 본사 보관', 'b2', '2013.05.04']];
  c.innerHTML = `<h2>시설팀 공유 폴더 <span class="sub">· 공유한 사람: 서다인</span></h2><table class="list">${files.map((f, i) => `<tr data-i="${i}" style="cursor:pointer"><td style="width:30px">${f[0]}</td><td>${f[1]}${f[2] === 'b2' && !S.flags.b2 ? ' 🔒' : ''}</td><td class="sub" style="width:130px">${f[3]}</td></tr>`).join('')}</table>`;
  c.querySelectorAll('[data-i]').forEach(tr => tr.onclick = () => {
    const f = files[+tr.dataset.i];
    if (f[2] === 'blueprint' || f[2] === 'burnmask') { modal(f[1], `<img src="img/${f[2]}.jpg" style="width:100%;border-radius:3px">`); S.flags['sf_' + f[2]] = 1; save(); checkClues(); }
    else if (f[2] === 'memo') { S.flags.sfMemo = 1; save(); checkClues(); modal('경비원님께.txt', '<div class="sel" style="line-height:1.9">경비원님 이거 보시면 저 안 나온 거예요ㅋㅋ<br>재훈씨도 못 나왔어요.<br>그러니까 제 계정으로 오는 말은 믿지 마세요.<br>진짜로요.</div>'); }
    else b2Open();
  });
};
function b2Open() {
  if (S.flags.b2) { nav('gw.mare.co.kr/share/b2'); return; }
  $('#mh').textContent = 'B2 — 본사 보관';
  $('#mc').innerHTML = `이 폴더는 암호로 보호되어 있습니다.<div style="margin:10px 0;padding:8px 10px;background:#f4f6f9;border-radius:3px;font-size:13px">암호 힌트: <b>그날 마지막 행운의 관객</b></div><input id="b2pw" class="f" style="width:100%;padding:8px;border:1px solid #9fb0c3;border-radius:3px" placeholder="암호 4자리" inputmode="numeric" autocomplete="off"><div id="b2m" style="color:#b0473d;font-size:12.5px;min-height:18px;margin-top:6px"></div>`;
  const f = $('#mf'); f.innerHTML = '';
  const cancel = el('button', {}, '닫기'), ok = el('button', { class: 'p' }, '열기');
  cancel.onclick = () => $('#modal').classList.add('hidden');
  ok.onclick = () => { const v = $('#b2pw').value.replace(/\D/g, ''); if (v === '0417') { $('#modal').classList.add('hidden'); S.flags.b2 = 1; save(); warnSnd(); nav('gw.mare.co.kr/share/b2'); } else $('#b2m').textContent = '암호가 올바르지 않습니다.'; };
  f.append(cancel, ok); $('#modal').classList.remove('hidden');
}
function act2End() {
  const card = $('#card'); $('#cardIn').innerHTML = `<h3>B2 — 본사 보관</h3><div>폴더가 열렸습니다.</div><div style="margin-top:22px;color:#7a8696;font-size:12.5px">[테스트 빌드] 7일차부터는 다음 업데이트에서 이어집니다.<br>진행 상황은 저장되어 있어요.</div><button id="cOk">확인</button>`;
  card.classList.remove('hidden'); $('#cOk').onclick = () => card.classList.add('hidden');
}

/* ---------- 근무 흐름 (재정의) ---------- */
function chapterEnd() { }
function nextDayCard(d, title, sub) {
  const card = $('#card'); $('#cardIn').innerHTML = `<h3>${title}</h3><div>${sub}</div><button id="cNext">${d + 1}일차 출근</button>`;
  card.classList.remove('hidden');
  $('#cNext').onclick = () => {
    card.classList.add('hidden');
    S.day = d + 1; S.t = -2; S.running = false; S.ended = false; S.prompt = null; save();
    setFavicon(); gateDay = S.day; cv.dDay = S.day; cv.dExact = undefined;
    if (wins.browser) go(hist[hpos]);
    pushMsg('sys', `${S.day}일차 · ${dotDate(dateOf(S.day))}`);
    if (S.day === 2) setTimeout(() => toast('시설관리본부 · 자동 회신', '경비 일지가 접수되었습니다. 신규 근무자는 <b>전임자 일지</b>를 참고하여 특이사항을 작성하시기 바랍니다.', () => openApp('portal', { url: 'gw.mare.co.kr/diary' })), 1500);
    if (S.day === 4) setTimeout(() => toast('시설관리본부', '수습 기간이 끝났습니다. <b>CH-07 매직 하우스</b> 채널 열람 권한이 부여되었습니다.', () => { cv.ch = 'CH-07'; openApp('portal', { url: 'gw.mare.co.kr/cctv' }); }), 1500);
    if (S.day === 7) { S.flags.shared = 1; save(); }
    if (S.day === 7) setTimeout(() => { ding(); toast('업무 포털', '<b>서다인</b> 님이 폴더를 공유했습니다. (시설팀 공유 폴더)', () => openApp('portal', { url: 'gw.mare.co.kr/share' })); }, 1500);
  };
}
function endDay() {
  const d = S.day;
  if (d === 3 && !S.ticket) {
    const card = $('#card'); $('#cardIn').innerHTML = `<h3>3일차 근무 종료</h3><div>수습 기간이 끝났습니다.<br>그런데 아직 열지 못한 것이 하나 남아 있어요.<br><span style="color:#7a8696;font-size:12.5px">발권 조회를 열어야 4일차로 넘어갈 수 있어요. 일지와 괴담 게시판을 다시 살펴보세요.</span></div><button id="cBack">돌아가기</button>`;
    card.classList.remove('hidden'); $('#cBack').onclick = () => card.classList.add('hidden'); return;
  }
  if (d === 3) { nextDayCard(d, '3일차 근무 종료', `${dotDate(dateOf(d, 1))} 06:00 퇴근<br><span style="color:#7a8696;font-size:12.5px">수습 기간이 끝났습니다.</span>`); return; }
  if (d === 5) { nextDayCard(d, '5일차 근무 종료', `${dotDate(dateOf(d, 1))} 06:00 퇴근<br><span style="color:#7a8696;font-size:12.5px">주말 이틀은 근무가 없습니다. 게이트 로그는 계속 기록됩니다.</span>`); return; }
  if (d === 6) { nextDayCard(d, '6일차 근무 종료', `${dotDate(dateOf(d, 1))} 06:00 퇴근`); return; }
  nextDayCard(d, `${d}일차 근무 종료`, `${dotDate(dateOf(d, 1))} 06:00 퇴근`);
}
const _startShift = startShift;
startShift = function () {
  if (S.ending) { modal('MARE 업무 포털', '계약이 종료된 계정입니다.'); return; }
  _startShift();
};

/* ---------- 포털 홈 공지 (2막) ---------- */
const _home = PT_VIEWS.home;
PT_VIEWS.home = c => {
  _home(c);
  const tb = c.querySelector('table.list'); if (!tb) return;
  const hdr = tb.querySelector('tr');
  const add = (n, t, w, d, fn) => { const tr = el('tr', {}, `<td>${n}</td><td><a href="#" style="color:#24406b">${t}</a></td><td>${w}</td><td>${d}</td>`); tr.querySelector('a').onclick = e => { e.preventDefault(); fn(); }; hdr.after(tr); };
  if (S.day >= 4) add(218, '[보안] 수습 기간 종료 — CH-07 열람 권한 부여', '시설관리본부', '2018.11.15', () => modal('[보안] 수습 기간 종료', 'STAFF-0241의 수습 기간이 종료되었습니다.<br>CCTV CH-07(레미의 매직 하우스) 열람 권한이 부여됩니다.<br><br>· 해당 구역은 순찰 구역이 아닙니다.<br>· 화면에 이상이 있어도 <b>현장에 가지 마십시오.</b>'));
  if (S.day >= 6) add(221, '[전산팀] 주말 게이트 로그 보관 안내', '전산팀', '2018.11.19', () => modal('[전산팀] 주말 게이트 로그 보관 안내', '근무가 없는 주말(11/17~18)에도 게이트 로그는 자동 보관됩니다.<br>게이트 로그 화면의 \'주말\' 탭에서 확인할 수 있습니다.'));
};

/* =========================================================
   2막 — 게임 밖 사이트
   ========================================================= */
SEARCH_DB.push(
  { k: ['화재', '해안일보', '어린이날 화재', '놀이공원 화재', '매직 하우스', '매직하우스'], url: 'www.haeannews.co.kr/news/20130506-1182', t: '어린이날 놀이공원 공연장 화재… 3명 사망·12명 부상 - 해안일보', d: '5일 오후 5시 40분께 ○○군 마레 어드벤처 내 실내 공연장 \'레미의 매직 하우스\'에서 불이 나…', dt: '2013.05.06' },
  { k: ['화재', '해안일보', '휴장', '마레 어드벤처 화재', '마레어드벤처 화재'], url: 'www.haeannews.co.kr/news/20130520-0457', t: '마레 어드벤처 무기한 휴장… 운영사 "재개장 계획 없어" - 해안일보', d: '어린이날 화재로 3명이 숨진 마레 어드벤처가 무기한 휴장에 들어간다…', dt: '2013.05.20' },
  { k: ['실종', '실종 신고', '해안일보', '마레 어드벤처 실종'], url: 'www.haeannews.co.kr/news/20130611-0093', t: '○○군 일대 실종 신고 잇따라… 경찰 "화재와 연관성 없어" - 해안일보', d: '지난달 초 ○○군을 방문한 뒤 연락이 끊겼다는 실종 신고가 한 달 사이 수십 건 접수됐다…', dt: '2013.06.11' },
  { k: ['jieun_seoyun', '@jieun_seoyun', '김지은', '서윤맘', '레미 머리띠', '매직 하우스'], url: 'story.haru.me/jieun_seoyun', t: '김지은 - 하루스토리', d: '어린이날 마레 어드벤처 출발~🚗 서윤이 아침부터 레미 노래 부름ㅋㅋㅋ', dt: '2013.05.05' }
);
// 화재 검색어는 '마레 어드벤처 화재'처럼 함께 쳐도 나오도록
SEARCH_DB.forEach(r => { if (r.url.includes('haeannews') && !r.k.includes('마레 어드벤처 화재')) r.k.push('마레 어드벤처 화재', '마레어드벤처 화재'); });

/* 해안일보 */
const NEWS = {
  '20130506-1182': { t: '어린이날 놀이공원 공연장 화재… 3명 사망·12명 부상', d: '2013.05.06 06:12', img: 'firenews', cap: '5일 오후 ○○군 마레 어드벤처에서 불이 나 검은 연기가 피어오르고 있다. (독자 제공)', b: `5일 오후 5시 40분께 ○○군 마레 어드벤처 내 실내 공연장 '레미의 매직 하우스'에서 불이 나 관람객 김모(34·여)씨와 딸 이모(6)양, 공연 직원 박모(27)씨 등 3명이 숨지고 12명이 연기를 마셔 병원에 옮겨졌다.\n\n불이 날 당시 공원에는 어린이날을 맞아 5천여 명이 있었으나 직원들이 비상문을 열고 대피를 안내해 추가 피해는 없었다. 불은 공연장 건물 절반을 태우고 1시간 만에 꺼졌다.\n\n운영사 측은 "해당 공연장은 정기 점검으로 하루 종일 관람객 출입을 통제하고 있었다"고 밝혔다. 그러나 숨진 김씨의 남편 이모(36)씨는 "아내와 딸이 오후 5시 공연을 보러 들어가는 걸 내 눈으로 봤다. 출입 통제라는 게 말이 되느냐"며 분통해했다.\n\n경찰과 소방 당국은 점검 중이던 무대 조명 설비의 전기 합선에 무게를 두고 정확한 화재 원인을 조사하고 있다.`, rec: 'news1' },
  '20130520-0457': { t: '마레 어드벤처 무기한 휴장… 운영사 "재개장 계획 없어"', d: '2013.05.20 14:30', b: `어린이날 화재로 3명이 숨진 마레 어드벤처가 무기한 휴장에 들어간다. 운영사인 ㈜마레는 "유가족께 깊은 사과를 드린다"며 "현재로서는 재개장 계획이 없다"고 밝혔다. 화재 원인은 전기 합선으로 결론 났다.\n\n한편 ㈜마레는 수족관 등 다른 지역의 시설 운영은 그대로 이어간다.`, rec: 'news2' },
  '20130611-0093': { t: '○○군 일대 실종 신고 잇따라… 경찰 "화재와 연관성 없어"', d: '2013.06.11 09:05', b: `지난달 초 ○○군을 방문한 뒤 연락이 끊겼다는 실종 신고가 한 달 사이 수십 건 접수됐다. 신고자 일부는 "어린이날 놀이공원에 간다고 했다"고 주장했으나, 경찰은 "해당 놀이공원 화재의 피해자는 3명으로 확인됐고 각 실종 사건과의 연관성은 확인되지 않았다"고 밝혔다.`, rec: 'news3', small: true }
};
SITES['www.haeannews.co.kr'] = SITES['haeannews.co.kr'] = (p, path) => {
  const id = (path.match(/\/news\/([\d-]+)/) || [])[1];
  const head = `<div style="border-bottom:3px solid #1b3c6b;padding:12px 20px;display:flex;align-items:baseline;gap:12px;flex-wrap:wrap"><b style="font-family:Georgia,'Noto Serif KR',serif;font-size:24px;color:#1b3c6b;letter-spacing:.05em">해안일보</b><span style="font-size:12px;color:#777">서해안 지역 소식 · 사회 · 경제 · 문화</span></div>`;
  const a = NEWS[id];
  if (!a) {
    p.innerHTML = head + `<div style="max-width:760px;margin:0 auto;padding:16px 18px">${Object.entries(NEWS).filter(([k]) => k.slice(0, 8) <= ymd(dateOf(S.day, 1)).replace(/-/g, '')).sort((x, y) => y[0].localeCompare(x[0])).map(([k, v]) => `<div style="padding:12px 0;border-bottom:1px solid #eee"><a href="#" data-k="${k}" style="color:#111;font-size:15px;text-decoration:none">${v.t}</a><div style="font-size:12px;color:#888;margin-top:4px">사회 · ${v.d}</div></div>`).join('')}</div>`;
    p.querySelectorAll('[data-k]').forEach(x => x.onclick = e => { e.preventDefault(); nav('www.haeannews.co.kr/news/' + x.dataset.k); });
    return '해안일보';
  }
  p.innerHTML = head + `<div class="sel" style="max-width:720px;margin:0 auto;padding:18px 18px 40px;color:#222"><div style="font-size:12px;color:#1b3c6b">사회${a.small ? ' · 단신' : ''}</div><h2 style="font-size:${a.small ? 18 : 22}px;font-weight:700;margin:6px 0 8px;line-height:1.4">${a.t}</h2><div style="font-size:12px;color:#888;border-bottom:1px solid #eee;padding-bottom:10px;margin-bottom:16px">입력 ${a.d} · 해안일보 사회부</div>${a.img ? `<img src="img/${a.img}.jpg" style="width:100%;display:block"><div style="font-size:12px;color:#777;margin:6px 0 16px">${a.cap}</div>` : ''}<div style="font-size:15px;line-height:1.95;white-space:pre-wrap">${a.b}</div><div style="margin-top:28px;font-size:12px;color:#999">ⓒ 해안일보 무단전재 및 재배포 금지</div></div>`;
  return a.t + ' - 해안일보';
};

/* 하루스토리 (김지은) */
function storyReveal() { return S.day > 6 || (S.day === 6 && S.t >= T('03:12')); }
function storyNew() { return storyReveal() && S.visited.story && !S.flags.sawRemy; }
SITES['story.haru.me'] = (p, path) => {
  const reveal = storyReveal(); if (reveal && /^\/jieun_seoyun/.test(path)) { S.flags.sawRemy = 1; save(); }
  const cm = [['박민지', '2013.05.05 17:02', '서윤이 머리띠 넘 귀엽다ㅠㅠ'], ['김지수', '2013.05.05 19:40', '언니 뉴스 봤어?? 거기 불났대 괜찮아?'], ['김지수', '2013.05.05 21:15', '언니 전화 좀 받아'], ['박민지', '2013.05.07 08:03', '사랑하는 서윤아.. 언니.. 보고싶어..'], ['김지수', '2014.05.05 00:00', '언니 잘지내지? 또 만나러 갈게']];
  if (reveal) cm.push(['ㄹ^4&꿻림;미', '2018.11.19 03:12', '기다리고 있어요']);
  if (!/^\/jieun_seoyun/.test(path)) { p.innerHTML = `<div style="padding:50px;text-align:center;color:#777">존재하지 않는 스토리입니다.</div>`; return '하루스토리'; }
  p.innerHTML = `<div style="background:#f3efe9;min-height:100%"><div style="background:#ffcf3f;padding:10px 16px;font-weight:700;color:#3b2f00">하루스토리</div>
<div class="sel" style="max-width:600px;margin:0 auto;padding:14px">
<div style="background:#fff;border-radius:6px;padding:16px;display:flex;gap:12px;align-items:center;margin-bottom:12px"><div style="width:56px;height:56px;border-radius:50%;background:#e5ddd0;display:flex;align-items:center;justify-content:center;font-size:26px">🐰</div><div><b>김지은</b><div style="font-size:12px;color:#888">@jieun_seoyun · 서윤맘 · 우리 딸 이서윤💕</div></div></div>
<div style="background:#fff;border-radius:6px;padding:16px;margin-bottom:12px"><div style="font-size:12px;color:#888;margin-bottom:6px">2013년 5월 5일 오후 4:48</div><div style="font-size:14.5px;line-height:1.8">서윤이가 그렇게 노래를 부르던 매직 하우스 앞에서!<br>오늘 점검이라더니 5시에 특별 공연 한다고 해서 줄 섬<br>서윤이 오늘 행운의 관객 되면 좋겠다네ㅎㅎ</div><img src="img/sns.jpg" style="width:100%;margin-top:10px;border-radius:3px">
<div style="border-top:1px solid #eee;margin-top:12px;padding-top:8px;font-size:13px">${cm.map(c => `<div style="padding:6px 0"><b style="font-weight:500;${c[0].startsWith('ㄹ') ? 'font-family:monospace;color:#7a2b2b' : ''}">${esc(c[0])}</b> <span style="color:#aaa;font-size:11px">${c[1]}</span><br>${esc(c[2])}</div>`).join('')}</div></div>
<div style="background:#fff;border-radius:6px;padding:16px;margin-bottom:12px"><div style="font-size:12px;color:#888;margin-bottom:6px">2013년 5월 5일 오전 9:12</div><div style="font-size:14.5px;line-height:1.8">어린이날 마레 어드벤처 출발~🚗<br>서윤이 아침부터 레미 노래 부름ㅋㅋㅋ 오늘 어린이 무료래요</div></div>
<div style="background:#fff;border-radius:6px;padding:16px"><div style="font-size:12px;color:#888;margin-bottom:6px">2013년 4월 20일 오후 2:31</div><div style="font-size:14.5px;line-height:1.8">레미 머리띠 득템🐰 서윤이 집에 와서도 안 벗음ㅋㅋㅋ</div><img src="img/photoevent.jpg" style="width:100%;margin-top:10px;border-radius:3px"></div>
</div></div>`;
  return '김지은 - 하루스토리';
};

/* 타임캡슐 확장: 2013.05.04 하위 페이지 + 2013.05.06 숨은 저장본 */
const _tc = SITES['timecapsule.org'];
SITES['timecapsule.org'] = (p, path) => {
  const m = path.match(/^\/web\/(\d{8})\/(?:www\.)?mareadventure\.co\.kr(\/.*)?$/);
  if (!m) return _tc(p, path);
  const date = m[1], sub = (m[2] || '').replace(/\/$/, '');
  const bar = `<div style="background:#1f2b38;color:#d5dde6;padding:10px 16px;font-size:12.5px;display:flex;gap:14px;align-items:center;flex-wrap:wrap"><b style="color:#fff;letter-spacing:.08em">⏳ 타임캡슐</b><span>www.mareadventure.co.kr${esc(sub)}</span><span style="color:#f0c674">${date.slice(0, 4)}년 ${+date.slice(4, 6)}월 ${+date.slice(6)}일 저장본</span><a href="#" id="tcAll2" style="color:#9cc4ec">저장본 목록</a></div>`;
  const wrap = inner => `${bar}<div style="background:#eef3f8;min-height:100%;font-family:Gulim,'Noto Sans KR',sans-serif"><div style="max-width:880px;margin:0 auto;background:#fff;box-shadow:0 0 8px rgba(0,0,0,.08)"><div style="display:flex;align-items:center;justify-content:space-between;padding:10px 18px;border-bottom:3px solid #1d3a6e"><a href="#" data-s="" ><img src="img/logo.png" style="height:34px"></a><span style="font-size:12px;color:#888">${date === '20130506' ? '' : '레미가 기다리고 있어요'}</span></div><div class="sel" style="padding:18px 20px 30px;font-size:13.5px;line-height:1.9;color:#222">${inner}</div><div style="background:#2c3440;color:#aab;font-size:11px;padding:12px 18px">㈜마레 | 마레 어드벤처 | Copyright ⓒ 1995-2013 MARE ADVENTURE.</div></div></div>`;
  const bind = () => { p.querySelectorAll('[data-s]').forEach(a => a.onclick = e => { e.preventDefault(); nav(`timecapsule.org/web/${date}/www.mareadventure.co.kr${a.dataset.s}`); }); const x = $('#tcAll2'); if (x) x.onclick = e => { e.preventDefault(); nav('timecapsule.org/web/www.mareadventure.co.kr'); }; };
  if (date === '20130506') {
    if (!sub) {
      p.innerHTML = wrap(`<div style="text-align:center;padding:60px 10px;font-size:15px">마레 어드벤처는 당분간 휴장합니다.<br>이용에 불편을 드려 죄송합니다.<div style="color:#fff;font-size:12px;margin-top:40px">&lt;!-- 직원용: /staff/notice_0505.html --&gt;</div></div><!-- 직원용: /staff/notice_0505.html -->`); bind();
      return '마레 어드벤처 — 휴장 안내';
    }
    if (sub === '/staff/notice_0505.html') {
      p.innerHTML = wrap(`<div style="font-size:12px;color:#b0473d">직원 전용 · 외부 유출 금지</div><h3 style="font-size:17px;margin:6px 0 14px">[직원 공지] 5/5(일) 레미의 매직 하우스 운영 안내</h3>
· 5/5 매직 하우스 <b>정상 공연</b> (11:00 / 14:00 / 17:00)<br>· 외부 공지는 '정기 점검'으로 통일. 고객 문의 시 '점검 중'으로 안내할 것<br>· 추가 회차 운영 — 본사 지시 (외부 비공개)<br>· 행운의 관객 안내: <b>서다인 외 2명</b><br>· 공연 종료 후 B2 출입 통제<br><br><span style="color:#888;font-size:12px">2013.05.04 · 운영팀</span>`); bind();
      return '[직원 공지] 5/5 매직 하우스 운영 안내';
    }
    p.innerHTML = bar + `<div style="padding:50px 20px;text-align:center;color:#555;line-height:2">이 페이지는 저장되지 않았습니다.<div style="margin-top:30px;font-size:11px;color:#c9c9c9">레미가 기다리고 있어요</div></div>`; bind(); return '타임캡슐';
  }
  if (date !== '20130504') return _tc(p, path);
  if (sub === '/attraction') {
    p.innerHTML = wrap(`<img src="img/mhouse.jpg" style="width:100%;border-radius:3px;margin-bottom:14px"><div style="white-space:pre-wrap">★ 레미의 매직 하우스 ★

마술사 토끼 레미가 여러분을 신비한 모자 속 세상으로 초대합니다!
반짝이는 별빛 무대에서 펼쳐지는 20분간의 매직쇼를 만나보세요.

▶ 공연 시간  11:00 / 14:00 / 17:00 (하루 3회)
▶ 이용 대상  모두 이용 가능 (미취학 아동은 보호자 동반)
▶ 좌석       120석

✨ 매회 행운의 관객 한 분을 토끼 모자 속으로 초대합니다! ✨
   초대받은 관객은 토끼굴 슬라이드를 타고 특별한 출구로 나갑니다.

※ 쇼 관람 후에는 무대 옆 출구를 이용해 주세요.</div><img src="img/stage.jpg" style="width:100%;border-radius:3px;margin-top:14px">`); bind();
    return '어트랙션 — 레미의 매직 하우스';
  }
  if (sub === '/notice' || sub === '/notice/list') {
    p.innerHTML = wrap(`<b>공지사항</b><table style="width:100%;border-collapse:collapse;margin-top:8px;font-size:13px">${[['128', '[공지] 레미의 매직 하우스 정기 점검 안내', '2013.05.03'], ['127', '[이벤트] 어린이날 특별 할인! 어린이 무료 입장', '2013.04.22'], ['126', '[공지] 대관람차 운행 재개 안내', '2013.04.10'], ['125', '[채용] 매직 하우스 안내 아르바이트 모집', '2013.03.18']].map(r => `<tr style="border-bottom:1px solid #eee"><td style="padding:7px;width:44px;color:#888">${r[0]}</td><td><a href="#" data-s="/notice/${r[0]}" style="color:#24406b">${r[1]}</a></td><td style="color:#888;width:84px">${r[2]}</td></tr>`).join('')}</table>`); bind();
    return '공지사항 — 마레 어드벤처';
  }
  if (sub === '/notice/128') { p.innerHTML = wrap(`<b style="font-size:15px">[공지] 레미의 매직 하우스 정기 점검 안내</b><div style="color:#888;font-size:12px;margin-bottom:12px">2013.05.03</div>안녕하세요, 마레 어드벤처입니다.<br>시설 안전 점검을 위해 아래 일자에 레미의 매직 하우스 운영을 중단합니다.<br><br>▶ 일자: 2013년 5월 5일(일) 하루<br>▶ 대상: 레미의 매직 하우스 (전 회차 공연 취소)<br><br>이용에 불편을 드려 죄송합니다.<br>레미는 더 즐거운 모습으로 여러분을 기다리고 있을게요!<div style="margin-top:16px"><a href="#" data-s="/notice" style="color:#24406b">목록</a></div>`); bind(); return '[공지] 레미의 매직 하우스 정기 점검 안내'; }
  if (sub === '/notice/127') { p.innerHTML = wrap(`<b style="font-size:15px">[이벤트] 어린이날 특별 할인! 어린이 무료 입장</b><div style="color:#888;font-size:12px;margin-bottom:12px">2013.04.22</div>5월 5일 어린이날, 어린이 입장권을 <b>무료(0원)</b>로 발권해 드립니다!<br>레미와 함께 즐거운 하루 보내세요 🐰<br><span style="color:#888;font-size:12px">※ 매표소에서 0원 발권 · 보호자 동반</span><div style="margin-top:16px"><a href="#" data-s="/notice" style="color:#24406b">목록</a></div>`); bind(); return '[이벤트] 어린이날 어린이 무료 입장'; }
  if (sub === '/event/photo' || sub === '/event/photo/31') {
    const post = sub.endsWith('/31');
    p.innerHTML = wrap(post ? `<b style="font-size:15px">레미 머리띠 득템!! 🐰</b><div style="color:#888;font-size:12px;margin-bottom:10px">서윤맘 · 2013.04.20 · <u>하루스토리 @jieun_seoyun</u></div><img src="img/photoevent.jpg" style="width:100%;max-width:520px;border-radius:3px"><p style="margin-top:10px">회전목마 앞에서 한 컷! 다음엔 어린이날에 또 올게요~<br>서윤이가 매직 하우스 <b>행운의 관객</b> 되는 게 소원이래요ㅎㅎ</p><div style="margin-top:16px"><a href="#" data-s="/event/photo" style="color:#24406b">목록</a></div>`
      : `<b>📷 포토 이벤트 — 레미 머리띠 인증샷</b><div style="font-size:12px;color:#888;margin-bottom:8px">레미 머리띠 인증샷을 올려 주신 분 중 매달 10분께 자유이용권을 드려요!</div><table style="width:100%;border-collapse:collapse;font-size:13px">${[['31', '레미 머리띠 득템!! 🐰', '서윤맘', '04.20'], ['30', '우리 쌍둥이 레미 됐어요', '하늘맘', '04.14'], ['29', '레미랑 사진 찍었어요', '준이아빠', '04.06'], ['28', '머리띠 커플템ㅋㅋ', '바다별', '03.30']].map(r => `<tr style="border-bottom:1px solid #eee"><td style="padding:7px;width:36px;color:#888">${r[0]}</td><td>${r[0] === '31' ? `<a href="#" data-s="/event/photo/31" style="color:#24406b">${r[1]}</a>` : `<span style="color:#999">${r[1]}</span>`}</td><td style="width:70px;color:#666">${r[2]}</td><td style="width:44px;color:#888">${r[3]}</td></tr>`).join('')}</table>`); bind();
    return '포토 이벤트 — 마레 어드벤처';
  }
  return _tc(p, path);
};
// view-source: 주소
const _nohost = SITES._nohost;
SITES._nohost = (p, path, u) => {
  if (/^view-source:/i.test(u)) {
    const t = u.replace(/^view-source:/i, '');
    let src;
    if (/^timecapsule\.org\/web\/20130506\/(www\.)?mareadventure\.co\.kr\/?$/.test(t)) src = `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="euc-kr">\n<title>마레 어드벤처 - 휴장 안내</title>\n</head>\n<body>\n<div class="notice">\n  마레 어드벤처는 당분간 휴장합니다.<br>\n  이용에 불편을 드려 죄송합니다.\n</div>\n<!-- 직원용: /staff/notice_0505.html -->\n<!-- 외부 공지 문구 수정 금지 (운영팀) -->\n</body>\n</html>`;
    else src = `<!DOCTYPE html>\n<html>\n<head>\n<meta charset="utf-8">\n<title>${esc(t)}</title>\n</head>\n<body>\n  ...\n</body>\n</html>`;
    p.innerHTML = `<pre class="mono sel" style="padding:14px;font-size:12.5px;line-height:1.7;white-space:pre-wrap">${esc(src)}</pre>`;
    return 'view-source:' + t;
  }
  return _nohost(p, path, u);
};
const _go = go;
go = function (u, quiet) { return _go(u, quiet); };
const _norm = norm;
norm = function (u) { u = (u || '').trim(); if (/^view-source:/i.test(u)) return 'view-source:' + _norm(u.replace(/^view-source:/i, '')).replace(/^search\.boda\.com\/\?q=/, ''); return _norm(u); };

/* ---------- 열람 기록 · 단서 (2막) ---------- */
RECORDS.push(
  { id: 'news1', t: '해안일보 · 어린이날 놀이공원 공연장 화재', u: 'www.haeannews.co.kr/news/20130506-1182', m: u => u.includes('haeannews.co.kr/news/20130506') },
  { id: 'news2', t: '해안일보 · 마레 어드벤처 무기한 휴장', u: 'www.haeannews.co.kr/news/20130520-0457', m: u => u.includes('haeannews.co.kr/news/20130520') },
  { id: 'news3', t: '해안일보 · ○○군 일대 실종 신고 잇따라', u: 'www.haeannews.co.kr/news/20130611-0093', m: u => u.includes('haeannews.co.kr/news/20130611') },
  { id: 'attraction', t: '타임캡슐 · 어트랙션 — 레미의 매직 하우스', u: 'timecapsule.org/web/20130504/www.mareadventure.co.kr/attraction', m: u => /20130504\/(www\.)?mareadventure\.co\.kr\/attraction/.test(u) },
  { id: 'notice128', t: '타임캡슐 · [공지] 매직 하우스 정기 점검 안내', u: 'timecapsule.org/web/20130504/www.mareadventure.co.kr/notice/128', m: u => /20130504\/(www\.)?mareadventure\.co\.kr\/notice\/128/.test(u) },
  { id: 'photo31', t: '타임캡슐 · 포토 이벤트 — 서윤맘', u: 'timecapsule.org/web/20130504/www.mareadventure.co.kr/event/photo/31', m: u => /mareadventure\.co\.kr\/event\/photo\/31/.test(u) },
  { id: 'story', t: '하루스토리 · 김지은', u: 'story.haru.me/jieun_seoyun', m: u => u.startsWith('story.haru.me/jieun_seoyun') },
  { id: 'arc0506', t: '타임캡슐 · 2013년 5월 6일 저장본 (휴장 안내)', u: 'timecapsule.org/web/20130506/www.mareadventure.co.kr', m: u => /^timecapsule\.org\/web\/20130506\/(www\.)?mareadventure\.co\.kr\/?$/.test(u) },
  { id: 'staffnotice', t: '타임캡슐 · [직원 공지] 5/5 매직 하우스 운영 안내', u: 'timecapsule.org/web/20130506/www.mareadventure.co.kr/staff/notice_0505.html', m: u => u.includes('/staff/notice_0505') },
  { id: 'idchild', t: 'CCTV 신원 확인 · CH-07 매직 하우스 앞 아이', doc: 'cctv7', m: () => !!S.flags.idChild },
  { id: 'dain0312', t: 'CCTV 녹화 · 6일차 03:12:00 CH-01', doc: 'g2dain', m: () => !!Object.keys(S.flags).some(k => k.startsWith('found_603:12')) },
  { id: 'share', t: '업무 포털 · 시설팀 공유 폴더', u: 'gw.mare.co.kr/share', m: u => u.startsWith('gw.mare.co.kr/share') && S.flags.shared && S.day >= 7 }
);
const _openRecord = openRecord;
openRecord = function (r) {
  if (r.doc === 'cctv7') { cv.ch = 'CH-07'; cv.mode = 'dvr'; cv.dDay = 5; cv.dExact = undefined; cv.dMin = T('01:00'); openApp('portal', { url: 'gw.mare.co.kr/cctv' }); return; }
  if (r.doc === 'g2dain') { cv.ch = 'CH-01'; cv.mode = 'dvr'; cv.dDay = 6; cv.dExact = T('03:12:00'); cv.dMin = Math.floor(cv.dExact); openApp('portal', { url: 'gw.mare.co.kr/cctv' }); return; }
  return _openRecord(r);
};
CLUES.push(
  { id: 'lucky', c: () => S.flags.tkLucky, t: '나오지 못한 표 중 일부에 "매직 하우스 ○○:00 회차 — 행운의 관객"이 적혀 있다. 나머지는 비고가 비어 있다.' },
  { id: 'emerg', c: () => S.flags.tkEmerg, t: '나온 사람들은 17:50 전후 \'비상문\'으로 퇴장했다. 그 시각에 무슨 일이?' },
  { id: 'fam', c: () => (S.flags.tkFam || 0) >= 3, t: '0416·0417·0418은 같은 카드(끝자리 3315)로 같은 시각에 발권됐다. 한 가족? 나온 사람은 0418뿐.' },
  { id: 'staffh', c: () => S.flags.staffHist, t: '직원 출입 이력: 김재훈은 10/31 03:58에 들어가서 나온 기록이 없다. 내 사번도 매일 IN만 있다.' },
  { id: 'recent', c: () => S.flags.recentHist, t: '김재훈은 10/29 새벽에 표를 조회했다. 마지막 조회는 MA-950505-F-0001 — 1995년 5월 5일, 개장일?' },
  { id: 'n128', c: () => S.visited.notice128, t: '공지: 5월 5일 매직 하우스는 "전 회차 공연 취소". 그런데 발권 기록에는 그날 공연의 행운의 관객이 있다.' },
  { id: 'attr', c: () => S.visited.attraction, t: '행운의 관객은 "토끼굴 슬라이드를 타고 특별한 출구로" 나간다고 한다.' },
  { id: 'n1', c: () => S.visited.news1, t: '공식 사망자 3명: 김모(34)씨, 딸 이모(6)양, 직원 박모(27)씨. 남편은 "5시 공연에 들어가는 걸 봤다".' },
  { id: 'n3', c: () => S.visited.news3, t: '화재 한 달 뒤 실종 신고 수십 건. 경찰은 "연관성 없음". 로그의 미확인 표는 몇 장이었지?' },
  { id: 'p31', c: () => S.visited.photo31, t: '포토 이벤트의 \'서윤맘\'. 하루스토리 아이디 @jieun_seoyun' },
  { id: 'story', c: () => S.visited.story, t: '엄마의 글: "오늘 점검이라더니 5시에 특별 공연 한다고 해서 줄 섬".' },
  { id: 'arc', c: () => S.visited.notice128 || S.visited.attraction, t: '타임캡슐 저장본은 5월 4일 하나뿐일까? 주소의 날짜를 바꿔 보면?' },
  { id: 'child', c: () => S.day >= 5 && S.tasks[5] && S.tasks[5].ch && S.tasks[5].ch['CH-07'], t: 'CH-07 매직 하우스 앞 펜스 안에 작은 아이가 서 있다. 신원 확인을 해 볼까?' },
  { id: 'predict', c: () => S.day >= 5 && S.flags.back, t: '하루 6장씩이면 0417은 언제 찍힐까? 주말에도 로그는 쌓인다.' },
  { id: 'st0213', c: () => S.day > 6 || (S.day === 6 && S.t >= T('03:13')), t: 'STAFF-0213이 03:12:00에 G2로 들어갔다. 나온 기록이 없다.' },
  { id: 'folder', c: () => S.flags.shared && S.day >= 7, t: '다인이 폴더를 공유했다. \'B2 — 본사 보관\' 암호 힌트: 그날 마지막 행운의 관객.' }
);
// 단서 확인을 주기적으로
setInterval(() => { if (S.started) checkClues(); }, 4000);

/* ---------- 퇴근 확인 (6일차부터, 게임 안 확인창) ---------- */
const _closeWin = closeWin;
closeWin = function (id) {
  if (id === 'browser' && S.running && S.day >= 6) {
    modal('MARE 업무 포털', '근무 중입니다.<br><b>퇴장 처리</b>하시겠습니까?', [{ label: '취소', value: 0 }, { label: '퇴장', value: 1, primary: true }]).then(v => {
      if (!v) return;
      warnSnd(); glitch();
      setTimeout(() => toast('G2 개찰구', '<span class="mono">STAFF-0241 OUT — 처리할 수 없습니다 (G2 상태 이상)</span>'), 600);
    });
    return;
  }
  _closeWin(id);
};

/* =========================================================
   3막 — 근무 7~9일차 (2018.11.20 · 21 · 22) · 엔딩
   ========================================================= */
function isUnc(n) { return UNC.has(n) || (n > 420 && n !== 712 && hsh(n) % 3 === 0); }
function kindOf(n) { return KNOWN_KIND[n] || (n % 10 === 2 || n % 10 === 7 ? 'C' : hsh(n) % 13 === 0 ? 'F' : 'A'); }
const tsec = s => { const p = s.split(':').map(Number); return ((p[0] < 12 ? p[0] + 24 : p[0]) - 22) * 3600 + p[1] * 60 + (p[2] || 0); };
const fmtS = x => { const a = Math.round(x) + 22 * 3600; return `${pad(Math.floor(a / 3600) % 24)}:${pad(Math.floor(a / 60) % 60)}:${pad(a % 60)}`; };
function genDay(from, to, startT, endT, fixed, outEnd) {
  const ins = [], outs = [];
  const nums = []; for (let n = from; n <= to; n++) nums.push(n);
  const free = nums.filter(n => !fixed[n]);
  const segs = []; // [n, sec]
  // 고정 시각 사이를 선형 배치
  const anchors = [[from - 1, tsec(startT)]].concat(Object.entries(fixed).map(([n, t]) => [+n, tsec(t)])).concat([[to + 1, tsec(endT)]]).sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < anchors.length - 1; i++) {
    const [n0, t0] = anchors[i], [n1, t1] = anchors[i + 1];
    for (let n = n0 + 1; n < n1; n++) segs.push([n, t0 + (t1 - t0) * (n - n0) / (n1 - n0) + (hsh(n) % 3)]);
    if (fixed[n1]) segs.push([n1, t1]);
  }
  segs.sort((a, b) => a[1] - b[1]).forEach(([n, t]) => {
    ins.push([fmtS(t), 'IN', `${kindOf(n)}-${pad4(n)}`]);
    if (!isUnc(n)) { const o = Math.min(t + 1800 + hsh(n + 7) % 7200, tsec(outEnd) - (hsh(n) % 600)); outs.push([fmtS(Math.max(o, t + 600)), 'OUT', `${kindOf(n)}-${pad4(n)}`]); }
  });
  return ins.concat(outs).sort((a, b) => tsec(a[0]) - tsec(b[0]));
}
LOGS[7] = genDay(421, 480, '23:30:00', '03:05:00', { 421: '23:30:02', 422: '23:30:04', 423: '23:30:05' }, '04:40:00');
LOGS[7] = LOGS[7].filter(r => !(r[1] === 'OUT' && r[2].endsWith('0479'))).concat([['04:44:44', 'OUT', `${kindOf(479)}-0479`]]);
LOGS[8] = genDay(481, 902, '23:20:00', '05:20:00', { 712: '03:12:00' }, '05:50:00');
LOGS[9] = genDay(903, 1203, '23:10:00', '03:11:58', { 1203: '03:11:58' }, '05:50:00').concat([['03:12:00', 'IN', 'MA-181122-A-0001'], ['03:12:00', 'IN', 'MA-181122-A-0002'], ['03:12:01', 'IN', 'MA-181122-C-0003']]).sort((a, b) => tsec(a[0]) - tsec(b[0]));
[7, 8, 9].forEach(d => { const L = LOGS[d]; ANSWER[d] = { in: L.filter(r => r[1] === 'IN' && !r[2].startsWith('STAFF')).length, out: L.filter(r => r[1] === 'OUT').length }; });
KNOWN_KIND[712] = 'A';

/* ---------- 게이트 로그 (재정의) ---------- */
function gateRows(d, lim) {
  let rows = (String(d)[0] === 'w' ? [] : [['22:00:00', 'IN', 'STAFF-0241']]).concat(LOGS[d]);
  if (d === 9 && S.flags.cardIn) rows = rows.concat([['03:12:02', 'IN', 'STAFF-0241*']]).sort((a, b) => tsec(a[0]) - tsec(b[0]));
  return rows.filter(r => T(r[0]) <= lim + 1e-9 || r[2] === 'STAFF-0241*');
}
function renderGate(full) {
  const box = $('#gLog'); if (!box) return;
  const d = gateDay; const cur = d === S.day; const lim = cur ? S.t : 999;
  if (cur && S.t < 0) { box.innerHTML = '근무 시작 전입니다.'; gateShown = 0; return; }
  let rows = gateRows(d, lim);
  if (gateFilter) { const gf = gateFilter.toUpperCase(); rows = rows.filter(r => (gf === 'IN' || gf === 'OUT') ? (r[1] === gf && !r[2].startsWith('STAFF')) : (r[2].toUpperCase().includes(gf) || r[0].startsWith(gateFilter))); }
  if (!full && rows.length === gateShown) return;
  const prev = gateShown; gateShown = rows.length;
  if (rows.length >= 3 && !S.flags.gateSeen) { S.flags.gateSeen = 1; save(); }
  if (d === 2 && rows.length >= 2 && !S.flags.gateSeen2) { S.flags.gateSeen2 = 1; save(); }
  const big = rows.length > 200 && !gateFilter;
  const show = big ? rows.slice(-200) : rows;
  const hdr = `[MARE ADVENTURE GATE SYSTEM v2.1] 정문 개찰구 일일 기록\n집계 구간: ${ymd(dateOf(d))} 22:00 ~ ${ymd(dateOf(d, 1))} 06:00\n${big ? '[WARN] 로그 표시 한도 초과 — 최근 200줄만 표시됩니다\n' : ''}${gateFilter ? `[검색] "${esc(gateFilter)}" — ${rows.length}줄${/^(IN|OUT)$/i.test(gateFilter) ? ' (직원 출입 제외)' : ''}\n` : ''}\n시각       게이트  구분  표 번호            검증\n`;
  const off = rows.length - show.length;
  const lines = show.map((r, i) => {
    const id = r[2].replace('*', ''), staff = id.startsWith('STAFF'), full2 = id.startsWith('MA-');
    const tkn = (staff || full2 ? id : 'MA-130505-' + id).padEnd(18);
    const v = staff ? (r[2] === 'STAFF-0241' ? 'STF' : '—  ') : full2 ? 'VALID' : 'EXP';
    const txt = `${r[0]}   G2      ${r[1].padEnd(4)}  ${tkn}${v}`;
    const cls = (r[1] === 'OUT' ? 'o' : '') + (full2 || r[2] === 'STAFF-0241*' ? ' w' : '') + (!full && i + off >= prev ? ' n' : '');
    return cls.trim() ? `<span class="${cls.trim()}">${txt}</span>` : txt;
  }).join('\n');
  let foot = `\n\n<span class="w">[WARN] G2 ${d >= 7 && d !== 'w1' && d !== 'w2' ? '처리량 급증' : '상태 이상 — 원격 점검 대기 중'}</span>`;
  if (d === 9 && rows.some(r => r[2].startsWith('MA-181122'))) foot = `\n\n[INFO] 2013-05-05 발권분 처리 완료\n[INFO] 금일 발권분 처리 시작` + foot;
  if (S.ending === 'B') foot = `\n\n[INFO] G2 상태 정상 — 원격 점검 종료`;
  box.innerHTML = esc(hdr) + lines + foot;
}
function gateAlerts() {
  const rows = LOGS[S.day].filter(r => T(r[0]) <= S.t);
  const seen = S.seenLines[S.day] || 0;
  if (rows.length > seen) {
    const nw = rows.slice(seen);
    if (nw.length <= 2) nw.forEach(r => { beep(r[1] === 'IN' ? 740 : 520, .08, .035, 'square'); toast('G2 개찰구 · 새 기록', `<span class="mono">${r[0]} ${r[1]} ${r[2].startsWith('STAFF') || r[2].startsWith('MA-') ? r[2] : 'MA-130505-' + r[2]}</span>`, () => { gateDay = S.day; openApp('portal', { url: 'gw.mare.co.kr/gate' }); }); });
    else { beep(740, .08, .035, 'square'); beep(740, .08, .035, 'square', .12); if (!S.flags['bulk' + S.day + Math.floor(S.t / 20)]) { S.flags['bulk' + S.day + Math.floor(S.t / 20)] = 1; toast('G2 개찰구 · 새 기록', `${nw.length}건이 새로 기록되었습니다.`, () => { gateDay = S.day; openApp('portal', { url: 'gw.mare.co.kr/gate' }); }); } }
    S.seenLines[S.day] = rows.length; save();
  }
}
// 자동 집계(β)
let gateFilter = '';
const _gateView = PT_VIEWS.gate;
PT_VIEWS.gate = c => {
  _gateView(c);
  const fl = el('form', { style: 'display:flex;gap:6px;margin-bottom:10px;max-width:420px' }, `<input class="f" id="gF" style="flex:1;min-width:0" placeholder="기록 검색 (IN · OUT · 표 번호 · 사번 · 시각)" value="${esc(gateFilter)}" autocomplete="off"><button class="btn gray">검색</button>${gateFilter ? '<button class="btn gray" type="button" id="gFx">전체</button>' : ''}`);
  fl.onsubmit = e => { e.preventDefault(); gateFilter = $('#gF').value.trim(); PT_VIEWS.gate(c); };
  $('#gLog').before(fl); const fx = $('#gFx'); if (fx) fx.onclick = () => { gateFilter = ''; PT_VIEWS.gate(c); };
  const d = gateDay;
  if (typeof d === 'number' && d >= 7 && !(d === S.day && S.t < 0)) {
    const lim = d === S.day ? S.t : 999;
    const n = LOGS[d].filter(r => r[1] === 'IN' && T(r[0]) <= lim && !r[2].startsWith('STAFF')).length;
    const box = el('div', { class: 'card' }, `<div style="display:flex;gap:10px;align-items:center;flex-wrap:wrap"><span style="background:#2a74d6;color:#fff;font-size:11px;padding:2px 7px;border-radius:9px">NEW</span><b style="font-weight:500">자동 집계(β)</b><span class="mono">IN ${n} / OUT ${n}</span><span style="color:#3d8b5a">✔ 정상</span><span style="flex:1"></span>${d === S.day && !S.diaries[d] ? '<button class="btn" id="aSum">경비 일지에 반영</button>' : ''}</div><div class="sub" style="margin-top:6px">로그가 많을 때 입장·퇴장 수를 자동으로 계산합니다.</div>`);
    $('#gLog').before(box);
    S.flags.autoSeen = 1; save();
    const b = $('#aSum'); if (b) b.onclick = () => { S.draft = Object.assign(S.draft || {}, { in: String(n), out: String(n) }); S.autoUsed = (S.autoUsed || 0) + 1; save(); ding(); toast('경비 일지', `자동 집계가 반영되었습니다. (입장 ${n} / 퇴장 ${n})`); };
  }
};

/* ---------- CCTV 3막 ---------- */
const _frame2 = frameFor;
function blinkOn() { // 1-8-1-1-2-2 깜빡임
  const seq = []; [1, 8, 1, 1, 2, 2].forEach((k, i) => { for (let j = 0; j < k; j++) { seq.push([1, 450], [0, 450]); } seq.push([0, 1500]); }); seq.push([0, 3500]);
  const total = seq.reduce((a, b) => a + b[1], 0); let x = performance.now() % total;
  for (const [on, ms] of seq) { if (x < ms) return !!on; x -= ms; }
  return false;
}
frameFor = function (day, ch, t) {
  const inn = (a, b) => t >= T(a) && t < T(b);
  if (ch === 'CH-00') return { img: t < T('03:12') ? 'booth_a' : 'booth_b' };
  if (ch === 'CH-07' && day >= 7) {
    if (day === 8 && inn('03:12:00', '03:13:00')) return { img: 'jaeeun', live: true, base: 'ch07_s3' };
    if (day === 7 && t >= T('03:12')) return { img: 'ch07_mask' };
    return { img: day === 7 ? 'ch07_s2' : 'ch07_s3' };
  }
  if (ch === 'CH-01' && S.ending === 'B') return { img: 'ch01_green' };
  if (ch === 'CH-01' && day === 9 && inn('01:00', '03:12')) return { img: blinkOn() ? 'g2on' : 'g2off', live: true, base: 'ch01_red' };
  return _frame2(day, ch, t);
};
HIDDEN[8] = { 'CH-07': { '03:12:00': 'jaeeun', '03:12:01': 'jaeeun', '03:12:02': 'jaeeun' } };
Object.assign(SPOTS, { g2on: [{ x: .43, y: .48, r: .08, type: '설비 이상', id: 'blinkRep' }], g2off: [{ x: .43, y: .48, r: .08, type: '설비 이상', id: 'blinkRep' }], jaeeun: [{ x: .45, y: .7, r: .14, type: '침입자', id: 'jaeRep' }], booth_a: [{ x: .53, y: .62, r: .14, type: '침입자', id: 'boothRep' }] });
Object.assign(ID_SPOTS, { jaeeun: [{ x: .40, y: .7, r: .1, id: 'jae' }, { x: .50, y: .7, r: .1, id: 'jh' }], booth_a: [{ x: .53, y: .62, r: .16, id: 'me' }] });
const _rr3 = resolveReport;
resolveReport = function (hit, type, late, vt) {
  if (hit && hit.type === type && ['blinkRep', 'jaeRep', 'boothRep'].includes(hit.id)) {
    const key = hit.id + S.day; if (S.reported[key]) { toast('본사 시설관리본부', '이미 접수된 건입니다.'); return; }
    S.reported[key] = 1; markTask('rep');
    if (hit.id === 'blinkRep') { addNote('G2 표시등 깜빡임 (1·8·1·1·2·2)'); toast('본사 전산팀', '접수되었습니다. 점멸 횟수 <b>1·8·1·1·2·2</b> 반복 확인.<br>발권 시스템 신호 형식(발권일 YYMMDD)과 일치합니다. 원격 점검 예정.'); }
    if (hit.id === 'jaeRep') { addNote('매직 하우스 앞 2명'); warnSnd(); toast('시스템', '해당 구역 동작 감지 기록 없음'); }
    if (hit.id === 'boothRep') { addNote('초소 안 1명'); warnSnd(); toast('본사 시설관리본부', '근무자 본인입니다. 별도 조치 불필요.'); }
    return;
  }
  return _rr3(hit, type, late, vt);
};
const _idCheck = idCheck;
idCheck = function (e) {
  const key = lastKey.scrA;
  if (key === 'jaeeun' || key === 'booth_a') {
    const s = $('#scrA'); const r = s.getBoundingClientRect(); const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    const hit = (ID_SPOTS[key] || []).find(p => Math.hypot(x - p.x, (y - p.y) * .75) < p.r);
    cv.idm = false; s.classList.remove('rep'); const bi = $('#bId'); if (bi) bi.textContent = '신원 확인';
    if (!hit) { toast('신원 확인', '선택한 지점에 사람이 없습니다.'); return; }
    idModal('신원 확인 — ' + cv.ch).then(v => {
      if (v === null) return; const num = ((v || '').toUpperCase().match(/(\d{4})$/) || [])[1];
      if (hit.id === 'jae' && num === '0712') { warnSnd(); S.flags.idJae = 1; save(); modal('신원 확인 결과', `<div class="mono" style="font-size:12.5px;line-height:1.8">MA-130505-A-0712 · 대인 입장권<br>입장 2013-05-05 13:44:52 (G2)<br>퇴장 <b style="color:#b0473d">미처리</b><br>비고 매직 하우스 14:00 회차 — 행운의 관객</div>`); return; }
      if (hit.id === 'jh' && num === '0187') { warnSnd(); S.flags.idJH = 1; save(); modal('신원 확인 결과', `<div class="mono" style="font-size:12.5px;line-height:1.8">STAFF-0187 · 김재훈 · 경비(외주)<br>출입 2018-10-31 03:58:14 IN (G2)<br>퇴장 <b style="color:#b0473d">미처리</b><br>※ 퇴사 처리된 사번입니다</div>`); return; }
      if (hit.id === 'me' && num === '0241') { warnSnd(); glitch(); modal('신원 확인 결과', `<div class="mono" style="font-size:12.5px;line-height:1.8">STAFF-0241 · (본인) · 경비(외주)<br>위치 정문 초소<br>상태 <b>근무 중</b></div>`); return; }
      toast('신원 확인', '일치하는 기록 없음');
    });
    return;
  }
  return _idCheck(e);
};
const _cctv3 = PT_VIEWS.cctv;
PT_VIEWS.cctv = c => {
  if (S.day >= 9 && !CHS.some(x => x[0] === 'CH-00')) CHS.unshift(['CH-00', '정문 초소']);
  if (S.day < 9 && CHS[0][0] === 'CH-00') CHS.shift();
  _cctv3(c);
};

/* ---------- 메신저 3막 (죽은 다인) ---------- */
function dainImg() { if (S.ending === 'B') return 'keyrings'; return (S.day > 7 || (S.day === 7 && S.t >= T('03:12'))) ? 'dain_b' : 'dain_a'; }
Object.assign(EVENTS, {
  7: [
    { at: '23:02', run: () => { dainSay(['어제 진짜 정신없었어요ㅋㅋ', '아 그리고 일지는 숫자 맞춰서 적으셔도 돼요! 본사에서 그게 편하대요', '포털 게이트 로그에 자동 집계 생겼던데 그거 누르면 알아서 맞춰줘요ㅎㅎ']); setTimeout(() => { S.prompt = { id: 'd7out', kind: 'choice', options: ['나오셨다니 다행이에요', '로그에 퇴장 기록이 없던데요'] }; save(); drawPrompt(); }, 5000); } },
    { at: '00:40', run: () => dainSay(['재훈씨도 잘 지내요']) },
    { at: '03:12', run: () => { dainSay(['오늘은 몇 번까지 찍혔어요?', '저 G2 앞에 있어요ㅎㅎ 잠깐 나와보실래요?']); setTimeout(() => { S.prompt = { id: 'd7come', kind: 'choice', options: ['나갈게요', '안 나가요'] }; save(); drawPrompt(); }, 4000); } }
  ],
  8: [
    { at: '23:02', run: () => dainSay(S.autoUsed ? ['어제 자동 집계 쓰셨더라구요ㅎㅎ 편하죠?', '오늘도 그거 누르시면 돼요'] : ['자동 집계 아직 안 써보셨어요?', '그냥 그거 누르시면 되는데…ㅎㅎ']) },
    { at: '00:40', run: () => dainSay(['서윤이가 경비원님 보고 싶대요']) },
    { at: '03:12', run: () => dainSay(['재은씨도 왔어요. 재훈씨 동생이요', '다들 기다리고 있어요ㅎㅎ']) }
  ],
  9: [
    { at: '23:02', run: () => dainSay(['오늘 마지막 근무시죠? 수고 많으셨어요🙏']) },
    { at: '02:30', run: () => dainSay(['경비원님도 그때 오셨었죠', '0386이요ㅋㅋ 저 기억나요']) },
    { at: '03:11', run: () => dainSay(['이제 그날 표는 다 들어왔어요']) },
    { at: '03:12', run: () => { dainSay(['경비원님만 오시면 숫자 맞아요']); S.prompt = null; save(); drawPrompt(); } }
  ]
});
Object.assign(PROMPTS, {
  d7out: i => { if (i === 1) dainSay(['아 그거 오류예요ㅋㅋ G2 원래 이상하잖아요', '저 진짜 나왔어요']); else dainSay(['ㅎㅎ 걱정 끼쳐서 죄송해요🙏']); },
  d7come: i => { if (i === 0) dainSay(['G2 앞이에요']); else dainSay(['ㅎㅎ 괜찮아요 기다릴게요']); }
});
// 죽은 다인: 답장 안 하고, 보낸 메시지의 '1'은 다음 03:12에 사라진다. 가끔 '입력 중…'
let typingUntil = 0, lastUnreadClear = '';
function act3Tick() {
  const img = $('#dImg'); if (img && !img.src.endsWith(dainImg() + '.jpg')) img.src = `img/${dainImg()}.jpg`;
  const st = $('#dSt');
  if (S.flags.dainDead && S.running && !paused) {
    if (performance.now() > typingUntil && Math.random() < 0.002) typingUntil = performance.now() + 120000 + Math.random() * 120000;
    const k = `${S.day}`;
    if (S.t >= T('03:12') && lastUnreadClear !== k) { lastUnreadClear = k; let ch = false; S.msgs.forEach(m => { if (m.who === 'me' && m.unread) { m.unread = false; ch = true; } }); if (ch) { save(); drawMsgs(); } }
  }
  if (st) st.textContent = performance.now() < typingUntil ? '입력 중…' : '마레 어드벤처 시설관리';
}
setInterval(act3Tick, 500);

/* ---------- 공유 폴더 B2 · 문서 ---------- */
const B2DOCS = {
  1: { t: '공연일지_20130505_스캔.jpg', puzzle: true },
  2: { t: 'MR-INT-130428-07.txt', b: `문서번호 MR-INT-130428-07   【대외비】\n제목: M-07 처분 전 특별 급식 시행 계획\n\n1. 목적: 처분(소각) 시 개체 활동 최소화를 위한 사전 포만 유도\n2. 일시: 2013.05.05(일)\n3. 방법\n   - 어린이 무료 입장 이벤트로 방문객 확보\n   - 정규 3회 외 비공개 회차 3회(12:30, 15:30, 16:30) 운영\n   - 비공개 회차는 관객 전원 '초대'\n   - 외부 공지는 '정기 점검'으로 통일\n4. 처분: 17:30 B2 소각 개시\n5. 현장 인원: 공연팀 박○○, 안내 서다인 외 2명 (처분 사실 미고지)` },
  3: { t: 'MR-INT-130506-07.txt', b: `문서번호 MR-INT-130506-07   【대외비】\n제목: M-07 처분 결과 보고\n\n17:31  B2 소각 개시\n17:38  개체 반응. 화염 지상층 확산\n17:40  개체가 슬라이드를 통해 공연장 및 인근 동선의 방문객 흡수 개시\n17:45  비상문 개방 지시\n\n결과: 처분 실패. 개체는 B2 이하로 이동, 활동 휴지 추정.\n미귀환: 412명 (정규 회차 3 / 비공개 회차 360 / 화재 중 흡수 49)\n대외 발표: 사망 3명으로 통일. 실종 신고는 개별 대응.\n향후: 시설 폐쇄. G2 전원은 개체 활동 감시용으로 유지.` },
  4: { t: 'MR-INT-181002-07.txt', b: `문서번호 MR-INT-181002-07   【대외비】\n제목: M-07 활동 재개에 따른 관찰 계획\n\n1. 현황: 2018.09부터 G2 로그 재발생. 2013.05.05 발권분의 순차 재입장 확인\n2. 판단: 개체가 미귀환자를 미끼로 재사용 중. 발권분 소진 시 외부인 유입 예상\n3. 조치\n   - 야간 관찰 요원 1명 상주 (채용 공고는 '경비'로 게시)\n   - 관찰 요원이 일지의 퇴장 수를 입장 수와 일치시키는 시점을\n     개체 안정(포만)으로 판단 → 연구소 착공\n   - 포털 자동 집계(β)는 일치 값으로 표시\n4. 비고: 관찰 요원 미귀환 시 즉시 재채용\n\n※ 관찰 요원 전용 페이지(/lab)는 검색 수집 제외 처리됨 (robots)` }
};
let pzl = null;
const _share = PT_VIEWS.share;
PT_VIEWS.share = c => {
  const u = hist[hpos] || ''; const m = u.match(/\/share\/b2(?:\/(\d))?/);
  if (!m || !S.flags.b2) { _share(c); return; }
  trackVisit(u);
  if (!m[1]) {
    c.innerHTML = `<h2>시설팀 공유 폴더 › B2 — 본사 보관</h2><table class="list">${Object.entries(B2DOCS).map(([k, d]) => `<tr data-k="${k}" style="cursor:pointer"><td style="width:30px">${d.puzzle ? '🖼' : '📄'}</td><td>${d.t}${S.flags['b2r' + k] ? '' : ' <b style="color:#c0392b;font-size:11px">N</b>'}</td></tr>`).join('')}</table><div style="margin-top:10px"><a href="#" id="b2up" style="color:#24406b;font-size:13px">← 상위 폴더</a></div>`;
    c.querySelectorAll('[data-k]').forEach(tr => tr.onclick = () => nav('gw.mare.co.kr/share/b2/' + tr.dataset.k));
    $('#b2up').onclick = e => { e.preventDefault(); nav('gw.mare.co.kr/share'); };
    return;
  }
  const k = m[1], d = B2DOCS[k]; S.flags['b2r' + k] = 1; save(); checkClues();
  if (!d.puzzle) { c.innerHTML = `<h2>${d.t}</h2><pre class="log mono sel" style="color:#e9e6d8;background:#1b1d22;white-space:pre-wrap">${esc(d.b)}</pre><a href="#" id="b2back" style="color:#24406b;font-size:13px">← B2 폴더</a>`; $('#b2back').onclick = e => { e.preventDefault(); nav('gw.mare.co.kr/share/b2'); }; return; }
  // 조각 맞추기 (2열 × 3행, 두 조각을 눌러 자리 바꾸기)
  if (!pzl) { pzl = S.pzl || [5, 2, 0, 4, 1, 3]; }
  const solved = pzl.every((v, i) => v === i);
  if (solved) { S.flags.showlog = 1; save(); checkClues(); }
  c.innerHTML = `<h2>${d.t}</h2><div class="sub" style="margin-bottom:8px">${solved ? '스캔이 복원되었습니다.' : '타고 찢어진 스캔 조각입니다. 두 조각을 차례로 눌러 자리를 바꾸세요.'}</div>
<div id="pz" style="display:grid;grid-template-columns:1fr 1fr;gap:${solved ? 0 : 4}px;max-width:520px;aspect-ratio:1055/1491">${pzl.map((p, i) => `<div data-i="${i}" style="background:url(img/showlog.jpg) ${(p % 2) * 100}% ${Math.floor(p / 2) * 50}%/200% 300%;cursor:pointer;outline:${pzSel === i ? '3px solid #d9413f' : 'none'}"></div>`).join('')}</div><div style="margin-top:10px"><a href="#" id="b2back" style="color:#24406b;font-size:13px">← B2 폴더</a></div>`;
  $('#b2back').onclick = e => { e.preventDefault(); nav('gw.mare.co.kr/share/b2'); };
  if (!solved) c.querySelectorAll('#pz [data-i]').forEach(x => x.onclick = () => { const i = +x.dataset.i; if (pzSel === null) pzSel = i; else { [pzl[pzSel], pzl[i]] = [pzl[i], pzl[pzSel]]; pzSel = null; S.pzl = pzl; save(); beep(500, .05, .03, 'triangle'); } PT_VIEWS.share(c); });
};
let pzSel = null;

/* ---------- robots.txt · /lab ---------- */
const _gw = SITES['gw.mare.co.kr'];
SITES['gw.mare.co.kr'] = (p, path, u) => {
  const v = path.replace(/^\//, '');
  if (S.flags.endShown && !v.startsWith('robots')) { p.innerHTML = `<div style="padding:60px 20px;text-align:center;color:#4a5566;line-height:2"><div style="font-family:Georgia,serif;letter-spacing:.3em;font-size:18px;color:#1d3150">MARE</div>계약이 종료된 계정입니다.<br><span style="font-size:12px;color:#8a94a2">STAFF-0241</span><div style="margin-top:18px"><button class="btn" onclick="replayEnding()" style="background:#2a4a74;color:#fff;border:0;border-radius:3px;padding:8px 16px">엔딩 다시 보기</button></div></div>`; return 'MARE 업무 포털'; }
  if (v === 'robots.txt') {
    p.innerHTML = S.day >= 7 ? `<pre class="mono sel" style="padding:14px;font-size:13px">User-agent: *\nDisallow: /lab</pre>` : `<pre class="mono" style="padding:14px;font-size:13px">User-agent: *\nDisallow:</pre>`;
    if (S.day >= 7) { S.flags.robots = 1; save(); }
    return 'robots.txt';
  }
  if (v.startsWith('lab')) return labPage(p, v);
  return _gw(p, path, u);
};
function labPage(p, v) {
  if (S.day < 7) { p.innerHTML = `<div style="padding:60px;text-align:center;color:#777">404 Not Found</div>`; return '404'; }
  const head = `<div style="background:#f4f6f8;min-height:100%"><div style="background:#fff;border-bottom:1px solid #dde3ea;padding:12px 20px;display:flex;align-items:center;gap:10px"><b style="color:#1d3150;font-size:16px">⚛ 마레 연구소</b><span style="font-size:12px;color:#8a94a2">MARE RESEARCH INSTITUTE · 내부</span></div>`;
  if (!S.flags.labIn) {
    p.innerHTML = head + `<div style="max-width:360px;margin:60px auto;background:#fff;border:1px solid #dde3ea;border-radius:6px;padding:22px"><div style="font-size:14px;margin-bottom:12px;color:#1d2433">관찰 요원 로그인</div><form id="lbF" style="display:flex;flex-direction:column;gap:8px"><input class="f" id="lbId" placeholder="관찰 요원 번호" style="padding:8px;border:1px solid #b9c5d2;border-radius:3px" autocomplete="off"><button class="btn" style="background:#1d3150;color:#fff;border:0;border-radius:3px;padding:9px">확인</button><div id="lbM" style="color:#b0473d;font-size:12.5px;min-height:18px"></div></form></div></div>`;
    $('#lbF').onsubmit = e => { e.preventDefault(); const n = $('#lbId').value.toUpperCase().replace(/\s/g, ''); if (/^(STAFF-?)?0241$/.test(n)) { S.flags.labIn = 1; save(); warnSnd(); nav('gw.mare.co.kr/lab'); } else $('#lbM').textContent = /0187/.test(n) ? '미귀환 처리된 요원입니다.' : '등록되지 않은 관찰 요원입니다.'; };
    return '마레 연구소';
  }
  const tab = v.split('/')[1] || 'recruit';
  const tabs = [['recruit', '채용 공고 원본'], ['roster', '관찰 요원 명부'], ['history', 'M-07 공급 이력']];
  const body = {
    recruit: `【내부】 M-07 야간 관찰 요원 모집   → 외부 게시명: 마레 어드벤처 야간 경비원\n\n▶ 직무: G2 출입 기록 관찰 및 일지 작성\n▶ 근무: 22:00~06:00 단독\n▶ 우대: 2013.05.05 마레 어드벤처 방문 이력이 있는 자\n▶ 비고: 관찰 목적은 고지하지 않음`,
    roster: `번호        이름        채용일       상태      비고\nSTAFF-0187  김재훈      2018.10.01   미귀환    가족: 동생 김재은(21), 2013.05.05 미귀환 (A-0712).\n                                               지원 동기 높음. 조회 기능 차단 완료.\nSTAFF-0241  (본인)      2018.11.12   관찰 중   2013.05.05 방문 이력: MA-130505-A-0386 (퇴장 처리됨)`,
    history: `M-07 공급 이력 요약\n\n1995.05.05  개장일. 첫 공급: MA-950505-F-0001 (개장 기념 첫 행운의 관객)\n1995~2013   일 평균 3명 (정규 회차 행운의 관객)\n2013.05.05  특별 급식 및 처분 시도 (MR-INT-130506-07 참조)\n\n※ 발권 DB 보존 기한 해제 코드: M07-ADMIN`
  }[tab] || '';
  p.innerHTML = head + `<div style="max-width:820px;margin:0 auto;padding:18px"><div style="display:flex;gap:6px;margin-bottom:12px;flex-wrap:wrap">${tabs.map(t => `<a href="#" data-t="${t[0]}" style="padding:7px 12px;border-radius:3px;font-size:13px;text-decoration:none;${t[0] === tab ? 'background:#1d3150;color:#fff' : 'background:#fff;color:#1d3150;border:1px solid #c9d3de'}">${t[1]}</a>`).join('')}</div><pre class="mono sel" style="background:#fff;border:1px solid #dde3ea;border-radius:4px;padding:16px;font-size:12.5px;line-height:1.8;white-space:pre-wrap;color:#1d2433">${esc(body)}</pre></div></div>`;
  p.querySelectorAll('[data-t]').forEach(a => a.onclick = e => { e.preventDefault(); nav('gw.mare.co.kr/lab/' + a.dataset.t); });
  S.flags['lab_' + tab] = 1; save(); checkClues();
  return '마레 연구소';
}

/* ---------- 발권 조회 3막: 범위 조회 · 보존 기한 해제 · 오늘 날짜 표 ---------- */
const _ticketRec = ticketRec;
ticketRec = function (raw) {
  const q = (raw || '').toUpperCase().replace(/\s/g, '');
  const m181 = q.match(/^(?:MA-?)?181122-?(?:([AC])-?)?(\d{1,4})$/);
  if (m181) {
    const n = +m181[2]; if (!(S.day > 9 || (S.day === 9 && S.t >= T('03:12'))) || n < 1 || n > 3) return null;
    const k = n === 3 ? 'C' : 'A';
    return { code: `MA-181122-${k}-${pad4(n)}`, n: 0, k, buy: `2018-11-22 03:1${n === 1 ? '1:50' : n === 2 ? '1:50' : '1:51'}`, kindName: k === 'C' ? '어린이 입장권' : '대인 입장권', pay: `카드(****-${pad4(1000 + hsh(n + 99) % 9000)})`, win: '온라인 예매', ent: `2018-11-22 03:12:0${n === 3 ? 1 : 0} (G2)`, out: '미처리', note: '—', unc: true };
  }
  if (/950505/.test(q) && /0*1$/.test(q) && S.flags.unlockF) return { code: 'MA-950505-F-0001', n: 1, k: 'F', buy: '1995-05-05 09:00:00', kindName: '자유이용권 (개장 기념 초대)', pay: '—', win: '—', ent: '1995-05-05 09:00:12 (G2)', out: '미처리', note: '개장 기념 첫 행운의 관객', unc: true };
  const r = _ticketRec(raw);
  if (r && r.n === 712) Object.assign(r, { buy: '2013-05-05 13:41:09', pay: '현금', win: '정문 매표소 1번', ent: '2013-05-05 13:44:52 (G2)' });
  return r;
};
JH_HIST.splice(0, JH_HIST.length,
  ['2018-10-12 01:05', 'MA-130505-A-0712'], ['2018-10-15 02:41', 'MA-130505-A-0712'], ['2018-10-19 03:12', 'MA-130505-A-0712'], ['2018-10-22 00:58', 'MA-130505-A-0712'], ['2018-10-26 02:13', 'MA-130505-A-0712'],
  ['2018-10-29 02:11', 'MA-130505-A-0282'], ['2018-10-29 02:13', 'MA-130505-A-0284'], ['2018-10-29 02:14', 'MA-130505-C-0285'], ['2018-10-29 02:19', 'MA-130505-A-0712'], ['2018-10-29 02:26', 'MA-130505-F-1203'], ['2018-10-29 02:40', 'MA-950505-F-0001']);
const _tkView = PT_VIEWS.ticket;
PT_VIEWS.ticket = c => {
  _tkView(c);
  if (!S.ticket || tkTab !== 'tk') return;
  const out = $('#tkOut'), form = $('#tkQ');
  // 보존 기한 해제 코드 입력
  const unlock = el('form', { style: 'display:flex;gap:6px;max-width:560px;margin:0 0 12px' }, `<input class="f" id="tkU" style="flex:1;min-width:0" placeholder="보존 기한 해제 코드 (관리자)" autocomplete="off"><button class="btn gray">해제</button>`);
  unlock.onsubmit = e => { e.preventDefault(); if ($('#tkU').value.toUpperCase().replace(/\s/g, '') === 'M07-ADMIN') { S.flags.unlockF = 1; save(); warnSnd(); toast('MA-TICKET', '보존 기한이 해제되었습니다.'); } else toast('MA-TICKET', '해제 코드가 올바르지 않습니다.'); };
  if (S.day >= 7) form.after(unlock);
  // 범위 조회
  const rng = el('form', { style: 'display:flex;gap:6px;flex-wrap:wrap;align-items:center;max-width:620px;margin:0 0 12px;font-size:12.5px;color:#4a5566' }, `범위 조회 <input class="f" id="rgA" style="width:72px" placeholder="0001" inputmode="numeric"> ~ <input class="f" id="rgB" style="width:72px" placeholder="0100" inputmode="numeric"> 발권 시각 <input class="f" id="rgT1" style="width:70px" placeholder="00:00"> ~ <input class="f" id="rgT2" style="width:70px" placeholder="23:59"><button class="btn gray">목록</button>`);
  rng.onsubmit = e => {
    e.preventDefault(); const a = +($('#rgA').value || 1), b = +($('#rgB').value || 1203);
    const t1 = ($('#rgT1').value || '00:00').padEnd(5, '0'), t2 = ($('#rgT2').value || '23:59').padEnd(5, '0');
    if (b < a || b - a > 99) { out.textContent = '범위는 100장 이하로 지정하세요.'; return; }
    const res = []; for (let n = a; n <= b; n++) { const r = ticketRec(String(n)); if (!r) continue; const bt = r.buy.slice(11, 16); if (bt >= t1 && bt <= t2) res.push(r); }
    out.innerHTML = res.length ? `표 번호            발권 시각   퇴장     비고\n` + res.map(r => `${r.code.padEnd(18)}${r.buy.slice(11)}   ${r.unc ? '<span class="w">미처리</span>' : '처리   '}   ${r.note}`).join('\n') : '조회 결과 없음.';
    if (res.some(r => r.n === 712)) { S.flags.found712 = 1; save(); checkClues(); }
  };
  if (S.day >= 7) unlock.after(rng);
};
// 0712를 단건 조회해도 기록
const _tkRecTrack = ticketRec;
ticketRec = function (raw) { const r = _tkRecTrack(raw); if (r && r.n === 712) { S.flags.found712 = 1; } if (r && r.code === 'MA-950505-F-0001' && S.flags.unlockF) { S.flags.f0001 = 2; } return r; };

/* ---------- 마지막 일지 · 엔딩 ---------- */
const _submit = submitDiary;
submitDiary = function () {
  if (S.day !== 9) { _submit(); return; }
  if (!(S.ended || S.t >= T('05:00'))) { modal('경비 일지', '아직 제출할 수 없습니다.<br>근무 종료 1시간 전(05:00)부터 제출할 수 있습니다.'); return; }
  const i = parseInt($('#dIn').value, 10), o = parseInt($('#dOut').value, 10);
  if (isNaN(i) || isNaN(o)) { modal('경비 일지', '입장 수와 퇴장 수를 숫자로 입력하세요.'); return; }
  const note = $('#dNote').value.trim();
  const fin = (ending, oo) => { S.diaries[9] = { in: i, out: oo, note }; S.draft = null; S.ending = ending; S.flags.cardPending = 1; save(); askCard(); };
  if (i !== o) modal('경비 일지', '입장 수와 퇴장 수가 다릅니다.<br><b>자동 집계로 맞추시겠습니까?</b>', [{ label: '아니오', value: 0 }, { label: '예', value: 1, primary: true }]).then(v => fin(v ? 'B' : 'A', v ? i : o));
  else fin('B', o);
};
function askCard() {
  $('#mh').textContent = '경비 일지';
  $('#mc').innerHTML = `<div style="color:#b0473d;font-size:13px;margin-bottom:8px">제출이 잠겼습니다.</div>근무자 출입카드 번호를 입력하세요.<input id="cardIn" class="f" style="width:100%;margin-top:10px;padding:8px;border:1px solid #9fb0c3;border-radius:3px" placeholder="STAFF-____" autocomplete="off"><div id="cardM" style="color:#b0473d;font-size:12.5px;min-height:18px;margin-top:6px"></div>`;
  const f = $('#mf'); f.innerHTML = ''; const ok = el('button', { class: 'p' }, '입력'); f.append(ok);
  ok.onclick = () => { const n = $('#cardIn').value.toUpperCase().replace(/\s/g, ''); if (/^(STAFF-?)?0241$/.test(n)) { $('#modal').classList.add('hidden'); cardDone(); } else $('#cardM').textContent = '등록되지 않은 번호입니다.'; };
  $('#modal').classList.remove('hidden');
}
function cardDone() {
  S.flags.cardIn = 1; S.flags.cardPending = 0; S.running = false; S.ended = true; save();
  warnSnd(); noiseBurst(.6, .08);
  toast('G2 개찰구 · 새 기록', '<span class="mono">03:12:02 IN STAFF-0241</span>');
  gateDay = 9; gateFilter = 'STAFF'; openApp('portal', { url: 'gw.mare.co.kr/gate' });
  setTimeout(() => S.ending === 'B' ? endingB() : endingA(), 4500);
}
function playRecord() { return `<div class="mono" style="margin-top:22px;font-size:12.5px;color:#9aa3b0;line-height:1.9;border-top:1px solid #2a3038;padding-top:14px">플레이 기록<br>MA-130505-A-0386 퇴장 처리됨<br><span style="color:#d6b981">STAFF-0241 퇴장 미처리</span></div>`; }
function endingCard(html) {
  S.flags.endShown = 1; save();
  const card = $('#card'); $('#cardIn').innerHTML = html + `<div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap"><button id="eStay">둘러보기</button><button id="eReset">처음부터 다시</button></div>`;
  card.classList.remove('hidden');
  $('#eStay').onclick = () => card.classList.add('hidden');
  $('#eReset').onclick = () => { const sp = S.speed; S = fresh(); S.speed = sp; save(); location.reload(); };
}
function endingA() {
  endingCard(`<h3>엔딩 A · 기록</h3><div>STAFF-0241 IN · 03:12:02<br>퇴장 기록은 없습니다.</div><div style="margin:22px auto 8px;max-width:440px;text-align:left;background:#0e1319;border:1px solid #2a3038;border-radius:6px;padding:14px 16px;font-size:13px;line-height:1.8"><div style="color:#d6b981;font-size:12px">㈜마레 인재 채용 · 새 공고</div><b style="font-weight:500;color:#e8ecf0">[채용] 마레 어드벤처 야간 경비원 모집 (2018.11.23)</b><br>근무 22:00~06:00 단독 · 즉시 근무 가능자<br><span style="color:#7a8696">첨부: 인수인계.jpg</span><img src="img/handover_c.jpg" style="width:100%;margin-top:10px;border-radius:3px"></div><div style="color:#9aa3b0;font-size:13px">연구소는 지어지지 않았습니다.<br>당신의 일지가 다음 사람에게 남았습니다.</div>${playRecord()}`);
}
function endingB() {
  ding(); toast('본사 자동 알림', 'M-07 안정화 확인. G2 원격 점검 종료. <b>연구소 착공 승인.</b>');
  setTimeout(() => { S.msgs.push({ d: 9, after: true, who: 'dain', text: '숫자 맞았네요ㅋㅋ 수고하셨어요', tm: '05:59' }); S.unread++; save(); drawMsgs(); renderTaskbar(); ding(); toast('서다인', '숫자 맞았네요ㅋㅋ 수고하셨어요', () => openApp('msg')); }, 2500);
  if (!TC_SAVES.includes('20181123')) TC_SAVES.push('20181123');
  setTimeout(() => endingCard(`<h3>엔딩 B · 안정</h3><div>G2 상태 정상.<br>모든 것이 조용해졌습니다.</div><div style="margin:22px auto 8px;max-width:520px;text-align:left;background:#0e1319;border:1px solid #2a3038;border-radius:6px;padding:12px;font-size:12.5px"><div style="color:#d6b981;margin-bottom:8px">⏳ 타임캡슐 · www.mareadventure.co.kr · 2018년 11월 23일 저장본</div><img src="img/labbanner.jpg" style="width:100%;border-radius:3px"></div><div style="color:#9aa3b0;font-size:13px">새 경비원 채용 공고는 올라오지 않았습니다.</div>${playRecord()}`), 9000);
}
// 엔딩 B 이후 타임캡슐 새 저장본
const _tc3 = SITES['timecapsule.org'];
SITES['timecapsule.org'] = (p, path) => {
  if (S.ending === 'B' && /^\/web\/20181123\/(www\.)?mareadventure\.co\.kr\/?$/.test(path)) {
    p.innerHTML = `<div style="background:#1f2b38;color:#d5dde6;padding:10px 16px;font-size:12.5px"><b style="color:#fff">⏳ 타임캡슐</b> &nbsp; www.mareadventure.co.kr &nbsp; <span style="color:#f0c674">2018년 11월 23일 저장본</span></div><img src="img/labbanner.jpg" style="width:100%;display:block">`;
    return '마레 연구소 — 한 번 오면, 떠나고 싶지 않은 곳';
  }
  if (S.ending === 'B' && !TC_SAVES.includes('20181123')) TC_SAVES.push('20181123');
  return _tc3(p, path);
};
// 다시 접속했을 때 출입카드 입력이 남아 있으면 다시 띄움
setTimeout(() => { if (S.flags && S.flags.cardPending && S.started) { const iv = setInterval(() => { if (!$('#desk').classList.contains('hidden')) { clearInterval(iv); askCard(); } }, 500); } }, 1000);

/* ---------- 근무 흐름 (7~9일차) ---------- */
const _endDay3 = endDay;
endDay = function () { _endDay3(); };
function nextDayFix() { }
const _startShift3 = startShift;
startShift = function () { if (S.ending) { modal('MARE 업무 포털', '계약이 종료된 계정입니다.'); return; } _startShift3(); };

/* ---------- 열람 기록 · 단서 (3막) ---------- */
RECORDS.push(
  { id: 'b2', t: '공유 폴더 · B2 — 본사 보관', u: 'gw.mare.co.kr/share/b2', m: u => /share\/b2$/.test(u) && S.flags.b2 },
  { id: 'showlog', t: 'B2 · 공연 일지 스캔 (복원)', u: 'gw.mare.co.kr/share/b2/1', m: () => !!S.flags.showlog },
  { id: 'doc3', t: 'B2 · MR-INT-130506-07 처분 결과 보고', u: 'gw.mare.co.kr/share/b2/3', m: u => /share\/b2\/3/.test(u) },
  { id: 'doc4', t: 'B2 · MR-INT-181002-07 관찰 재개 계획', u: 'gw.mare.co.kr/share/b2/4', m: u => /share\/b2\/4/.test(u) },
  { id: 'robots', t: 'gw.mare.co.kr/robots.txt', u: 'gw.mare.co.kr/robots.txt', m: u => u === 'gw.mare.co.kr/robots.txt' && S.day >= 7 },
  { id: 'lab', t: '마레 연구소 · 관찰 요원 명부', u: 'gw.mare.co.kr/lab/roster', m: () => !!S.flags.lab_roster },
  { id: 'f0001', t: '발권 조회 · MA-950505-F-0001', u: 'gw.mare.co.kr/ticket', m: () => S.flags.f0001 === 2 },
  { id: 'jaeeun', t: 'CCTV 녹화 · 8일차 03:12:00 CH-07', doc: 'jae', m: () => !!(S.flags.idJae || Object.keys(S.flags).some(k => k.startsWith('found_803:12'))) }
);
const _openRecord3 = openRecord;
openRecord = function (r) { if (r.doc === 'jae') { cv.ch = 'CH-07'; cv.mode = 'dvr'; cv.dDay = 8; cv.dExact = T('03:12:00'); cv.dMin = Math.floor(cv.dExact); openApp('portal', { url: 'gw.mare.co.kr/cctv' }); return; } return _openRecord3(r); };
CLUES.push(
  { id: 'auto', c: () => S.flags.autoSeen, t: '자동 집계(β)는 IN과 OUT이 항상 같다. 로그의 OUT 줄을 몇 개만 세어 봐도…' },
  { id: 'show', c: () => S.flags.showlog, t: '그날 공연은 6회였다. 비공개 회차 3번(12:30·15:30·16:30)은 관객 "전원". 14:00 행운의 관객은 A-07██.' },
  { id: 'd2', c: () => S.flags.b2r2, t: '본사 문서: 처분 전 "특별 급식". 서다인은 처분 사실을 몰랐다.' },
  { id: 'd3', c: () => S.flags.b2r3, t: '미귀환 412명 (정규 3 / 비공개 360 / 화재 중 49). 공식 발표는 3명.' },
  { id: 'd4', c: () => S.flags.b2r4, t: '숫자를 맞추면 본사는 "개체 안정"으로 보고 연구소를 짓는다. 자동 집계는 일부러 일치 값을 보여준다.' },
  { id: 'rb', c: () => S.flags.b2r4, t: '관찰 요원 전용 페이지 /lab — robots.txt에 숨겨져 있다고.' },
  { id: 'r712', c: () => S.flags.found712, t: '14:00 회차 행운의 관객은 A-0712. 김재훈은 이 번호를 몇 번이고 조회했다.' },
  { id: 'lab', c: () => S.flags.lab_roster, t: '김재훈의 동생 김재은 = A-0712. 그리고 나는 "야간 관찰 요원". 내 표는 A-0386.' },
  { id: 'adm', c: () => S.flags.lab_history, t: '발권 DB 보존 기한 해제 코드: M07-ADMIN' },
  { id: 'f1', c: () => S.flags.f0001 === 2, t: '개장 첫날 첫 손님(F-0001)부터 퇴장 미처리. 숫자가 맞은 적은 한 번도 없었다.' },
  { id: 'blink', c: () => S.day === 9 && S.tasks[9] && S.tasks[9].ch && S.tasks[9].ch['CH-01'], t: '9일차 G2 표시등이 일정한 간격으로 깜빡인다. 깜빡임 수를 세어 볼까?' }
);

/* ---------- 엔딩 마지막 CCTV (30·31) ---------- */
function endingCctv(img, osd, ms, cb) {
  const ov = el('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:8750;background:#000;display:flex;align-items:center;justify-content:center;transition:opacity 1.2s';
  ov.innerHTML = `<div class="scr" style="max-width:min(100vw,133vh);width:100%"><img src="img/${img}.jpg" style="display:block"><canvas class="nz" width="120" height="90"></canvas><div class="sl"></div><div class="osd">${osd}</div><div class="osd r">▶ PLAY</div></div>`;
  document.body.appendChild(ov); cctvStart();
  setTimeout(() => { ov.style.opacity = 0; }, ms);
  setTimeout(() => { ov.remove(); cb(); }, ms + 1300);
}
const _endingA = endingA, _endingB = endingB;
endingA = function () { endingCctv('end_b', 'CH01 2018-11-23 03:12:02', 4500, () => endingCctv('end_a', 'CH01 2018-11-23 06:00:00', 5000, _endingA)); };
endingB = function () {
  ding(); toast('본사 자동 알림', 'M-07 안정화 확인. G2 원격 점검 종료. <b>연구소 착공 승인.</b>');
  setTimeout(() => { S.msgs.push({ d: 9, after: true, who: 'dain', text: '숫자 맞았네요ㅋㅋ 수고하셨어요', tm: '05:59' }); S.unread++; save(); drawMsgs(); renderTaskbar(); ding(); toast('서다인', '숫자 맞았네요ㅋㅋ 수고하셨어요', () => openApp('msg')); }, 2500);
  if (!TC_SAVES.includes('20181123')) TC_SAVES.push('20181123');
  setTimeout(() => endingCctv('end_b', 'CH01 2018-11-23 03:12:02', 5500, () => endingCard(`<h3>엔딩 B · 안정</h3><div>G2 상태 정상.<br>모든 것이 조용해졌습니다.</div><div style="margin:22px auto 8px;max-width:520px;text-align:left;background:#0e1319;border:1px solid #2a3038;border-radius:6px;padding:12px;font-size:12.5px"><div style="color:#d6b981;margin-bottom:8px">⏳ 타임캡슐 · www.mareadventure.co.kr · 2018년 11월 23일 저장본</div><img src="img/labbanner.jpg" style="width:100%;border-radius:3px"></div><div style="color:#9aa3b0;font-size:13px">새 경비원 채용 공고는 올라오지 않았습니다.</div>${playRecord()}`)), 6500);
};

/* =========================================================
   편의 개선 — 배속, 빨간 경보, 녹화 이상 구간, 방문 표시, 검색 확장, 공원 지도
   ========================================================= */
// 게임 도중 배속 변경
function drawSpd() { const b = $('#spd'); if (b) b.textContent = (S.speed || 2) + 'x'; }
(function () { const b = $('#spd'); if (b) b.onclick = () => { const o = [1, 2, 4]; S.speed = o[(o.indexOf(S.speed || 2) + 1) % o.length]; save(); drawSpd(); toast('근무 시간 배속', `${S.speed}배속 (하루 약 ${24 / S.speed}분)`); }; drawSpd(); })();

// 빨간 경보 토스트
function redToast(title, text, onclick) {
  const t = el('div', { class: 'toast red' }, `<div class="tt">${esc(title)}</div><div class="tx">${text}</div>`);
  t.onclick = () => { if (onclick) onclick(); t.remove(); };
  const box = $('#toasts'); box.appendChild(t); while (box.children.length > (document.body.classList.contains('mob') ? 2 : 3)) box.firstChild.remove();
  setTimeout(() => t.classList.add('out'), 9000); setTimeout(() => t.remove(), 10500);
  warnSnd();
}
const ANOM = { ch05_b: 'ch05', ch05_c: 'ch05c', ch03_on: 'car', ch07_child: 'child', ch07_mask: 'mask', g2bar: 'bar', dain_back: 'dain', jaeeun: 'jae', g2on: 'blink', g2off: 'blink', ch01_green: null };
const CHNAME = { 'CH-00': '정문 초소', 'CH-01': '정문 게이트 · G2', 'CH-03': '회전목마 광장', 'CH-05': '동쪽 담장', 'CH-07': '매직 하우스' };
function anomWatch() {
  if (!S.running || paused) return;
  S.alerted = S.alerted || {};
  CHS.forEach(([ch]) => {
    const f = frameFor(S.day, ch, S.t); const k = ANOM[f.img]; if (!k) return;
    const id = `${S.day}:${ch}:${k}`; if (S.alerted[id]) return;
    S.alerted[id] = 1; save();
    redToast('[즉시 확인 필요]', `<b>${ch} ${CHNAME[ch] || ''}</b> 화면에 이상이 감지되었습니다.`, () => { cv.ch = ch; cv.mode = 'live'; cv.rep = false; openApp('portal', { url: 'gw.mare.co.kr/cctv' }); });
  });
}
setInterval(anomWatch, 500);

// 녹화 재생 막대에 이상 구간 표시 (지나간 장면도 찾아서 보고할 수 있게)
const _rdc = renderDvrCtl;
renderDvrCtl = function () {
  _rdc();
  const r = $('#dvR'); if (!r) return;
  const max = +r.max || 0; if (max <= 0) return;
  const lb = r.nextElementSibling; if (lb && lb.children.length === 3) { lb.children[0].textContent = '22:00'; lb.children[1].textContent = hms(max / 2).slice(0, 5); lb.children[2].textContent = hms(max).slice(0, 5); }
  const segs = []; let st = null;
  for (let m = 0; m <= max; m++) {
    const f = frameFor(cv.dDay, cv.ch, m);
    const on = !!ANOM[f.img] && !f.live;
    if (on && st === null) st = m; if (!on && st !== null) { segs.push([st, m]); st = null; }
  }
  if (st !== null) segs.push([st, max]);
  const bar = el('div', { style: 'position:relative;height:6px;background:#2b3542;border-radius:3px;margin-top:-2px' });
  segs.forEach(([a, b]) => { const d = el('div'); d.style.cssText = `position:absolute;top:0;bottom:0;left:calc(8px + (100% - 16px) * ${a / max});width:max(4px, calc((100% - 16px) * ${(b - a) / max}));background:#e0524a;border-radius:3px`; bar.appendChild(d); });
  r.after(bar);
  if (segs.length) (lb && lb.parentNode ? lb : bar).after(el('div', { style: 'font-size:11px;color:#f0a39c' }, `■ 이상 감지 구간 ${segs.length}곳 · 그 구간으로 옮긴 뒤 [이상 보고]를 누르면 지연 보고할 수 있습니다.`));
};

// 게이트 로그 안내 (직원 출입은 세지 않음)
const _gate4 = PT_VIEWS.gate;
PT_VIEWS.gate = c => {
  _gate4(c);
  const n = el('div', { class: 'sub', style: 'margin-top:6px;line-height:1.7' }, '※ 경비 일지에는 <b>표(검증 EXP·VALID)</b> 기준 입장·퇴장 수를 적습니다. 직원 출입(검증 STF·—, STAFF-로 시작하는 사번)은 세지 않습니다.');
  const lg = $('#gLog'); if (lg) lg.after(n);
};

// 방문한 링크 색 바꾸기
function markVisited(page, cur) {
  const vu = S.vu || {}; const V = '#7b3fa0';
  const tc = (cur.match(/^timecapsule\.org\/web\/(\d{8})\//) || [])[1];
  page.querySelectorAll('a').forEach(a => {
    let u = null; const d = a.dataset;
    if (d.u) u = d.u;
    else if (d.n) u = 'bamboard.net/horror/' + (d.n === '48213' ? '48213' : 'deleted');
    else if (d.k) u = 'www.haeannews.co.kr/news/' + d.k;
    else if (d.s !== undefined && tc) u = `timecapsule.org/web/${tc}/www.mareadventure.co.kr${d.s}`;
    else if (d.d) u = `timecapsule.org/web/${d.d}/www.mareadventure.co.kr`;
    else if (d.w) u = d.w;
    else if (d.bb !== undefined && d.bb) u = 'bamboard.net/' + d.bb;
    if (u && vu[norm(u)]) a.style.color = V;
  });
}

/* ---------- 검색 확장: 이상 없을 때 둘러볼 거리 ---------- */
SEARCH_DB.forEach(r => { if (/bamboard\.net\/horror\/48213|blog\.paheo|playon\.tv/.test(r.url) && !r.k.includes('마레')) r.k.push('마레'); });
SEARCH_DB.push(
  { k: ['마레', '마레 어드벤처', '마레어드벤처', '레미', '모두위키'], url: 'modu.wiki/w/마레_어드벤처', t: '마레 어드벤처 - 모두위키', d: '마레 어드벤처는 1995년 5월 5일 개장한 서해안의 놀이공원이다. 마스코트는 마술사 토끼 \'레미\'. 2013년 어린이날 화재 이후 폐장했다.', dt: '' },
  { k: ['마레', '마레 어드벤처', '레미', '레미 노래', '레미 동요', '노래', '가사'], url: 'qna.boda.com/q/58213', t: '마레 어드벤처 레미 노래 아시는 분 계세요? : Boda 지식Q&A', d: '어릴 때 마레 어드벤처에서 매직쇼 시작할 때 나오던 노래인데 가사가 기억이 안 나요…', dt: '2017.08.02' },
  { k: ['마레', '레미 키링', '레미 인형', '키링', '중고', '굿즈', '마레 어드벤처 굿즈'], url: 'jungo.market/item/77104', t: '마레 어드벤처 레미 키링 (단종) - 중고마켓', d: '폐장한 마레 어드벤처 레미 키링 팝니다. 직거래만…', dt: '2018.11.08' },
  { k: ['마레', '마레 어드벤처', '개장', '개장일', '1995', '추억', '옛날 놀이공원'], url: 'blog.sunny95.kr/memories/3', t: '1995년 5월 5일, 마레 어드벤처 개장 첫날 : 써니의 추억 상자', d: '어린이날 아빠 손 잡고 개장 첫날 갔던 기억. 개장 기념 이벤트로 첫 손님이…', dt: '2016.05.05' },
  { k: ['마레', '마레 어드벤처', '맘카페', '놀이공원 추천', '아이랑'], url: 'cafe.badamom.net/talk/31877', t: '마레 어드벤처 아직도 문 닫혀 있나요? - 바다맘 카페', d: '애들 어릴 때 자주 갔었는데 요즘 지나가다 보니 밤에 입구에 불이 켜져 있더라구요…', dt: '2018.10.30' },
  { k: ['마레', '연구소', '연구시설', '부지', '마레 연구소', '㈜마레', '해안일보'], url: 'www.haeannews.co.kr/news/20180820-0311', t: '㈜마레, 옛 마레 어드벤처 부지에 연구시설 건립 추진 - 해안일보', d: '2013년 화재로 문을 닫은 마레 어드벤처 부지에 ㈜마레가 해양 연구시설을 짓는다…', dt: '2018.08.20' }
);
NEWS['20180820-0311'] = { t: '㈜마레, 옛 마레 어드벤처 부지에 연구시설 건립 추진', d: '2018.08.20 10:12', b: `2013년 어린이날 화재로 문을 닫은 ○○군 마레 어드벤처 부지에 해양 연구시설이 들어선다.\n\n㈜마레는 "부지의 안전 점검이 끝나는 대로 연내 착공할 계획"이라며 "구체적인 연구 분야는 추후 공개하겠다"고 밝혔다. 다만 착공 시점은 '안정화 확인 후'로만 적혀 있어 구체적인 일정은 정해지지 않았다.\n\n주민들은 "5년 넘게 방치된 폐허가 정리되는 것은 반갑다"면서도 "밤마다 정문에 불이 들어오는 등 이상한 소문이 많다"고 말했다. 회사 측은 "보안 설비가 일부 가동 중인 것"이라고 설명했다.` };

SITES['modu.wiki'] = (p, path) => {
  p.innerHTML = `<div style="background:#f6f6f6;min-height:100%"><div style="background:#00a495;color:#fff;padding:10px 18px;font-weight:700">모두위키</div><div class="sel" style="max-width:820px;margin:0 auto;background:#fff;padding:18px 22px 40px;font-size:14px;line-height:1.9;color:#222;border:1px solid #e3e3e3;border-top:0">
<h2 style="font-size:24px;font-weight:700;margin-bottom:4px">마레 어드벤처</h2><div style="font-size:12px;color:#888;margin-bottom:14px">최근 수정: 2018-10-21 · 분류: 대한민국의 폐업한 놀이공원</div>
<div style="float:right;width:240px;margin:0 0 10px 14px;border:1px solid #ddd;font-size:12.5px"><div style="background:#00a495;color:#fff;padding:6px 8px;font-weight:700">마레 어드벤처</div><img src="img/mhouse.jpg" style="width:100%;display:block"><div style="padding:8px;line-height:1.8">개장 1995년 5월 5일<br>폐장 2013년 5월 (화재)<br>운영 ㈜마레<br>마스코트 레미<br>위치 ○○군 바닷가 언덕</div></div>
<p>마레 어드벤처는 ㈜마레가 운영하던 서해안의 놀이공원이다. 1995년 어린이날에 개장했으며, 마술사 토끼 '레미'를 마스코트로 내세웠다.</p>
<h3 style="font-size:17px;margin:18px 0 6px;border-bottom:1px solid #ddd">1. 어트랙션</h3>
<p>· 레미의 매직 하우스 — 거대한 마술사 모자 모양의 실내 공연장. 하루 세 번 매직쇼가 열렸고, 매회 '행운의 관객' 한 명이 무대 위 모자 속으로 초대되는 연출이 유명했다.<br>· 회전목마 광장, 대관람차, 바다 롤러코스터, 별빛 티컵 등</p>
<h3 style="font-size:17px;margin:18px 0 6px;border-bottom:1px solid #ddd">2. 화재와 폐장</h3>
<p>2013년 5월 5일 오후, 매직 하우스에서 불이 나 3명이 숨졌다. 운영사는 해당 공연장이 그날 정기 점검 중이었다고 밝혔다. 이후 무기한 휴장에 들어갔다.</p>
<h3 style="font-size:17px;margin:18px 0 6px;border-bottom:1px solid #ddd">3. 여담</h3>
<p>· 개장 첫날 첫 매직쇼의 행운의 관객은 '개장 기념 첫 행운의 관객'으로 소개되었다고 한다.<span style="color:#b00"> [출처 필요]</span><br>· 폐장 후에도 밤마다 정문 개찰구에 불이 켜져 있다는 목격담이 있다.<br>· 운영 기간 내내 "공연 뒤 아이가 나오지 않았다"는 미아·실종 신고가 꾸준히 있었다. (1996, 1998, 2004, 2010 등) 운영사는 매번 "공원과의 관련성은 없다"고 밝혔다.<span style="color:#b00"> [출처 필요]</span><br>· 행운의 관객이 모자 속에서 어떻게 나오는지는 끝까지 공개되지 않았다.<span style="color:#b00"> [출처 필요]</span></p>
<div style="clear:both;font-size:12px;color:#999;margin-top:24px">이 문서의 이전 판 7개 · 토론 1개</div></div></div>`;
  return '마레 어드벤처 - 모두위키';
};
SITES['qna.boda.com'] = (p) => {
  p.innerHTML = `<div style="background:#f3f6f9;min-height:100%"><div style="background:#1f6fb5;color:#fff;padding:10px 18px;font-weight:700">Boda 지식Q&A</div><div class="sel" style="max-width:720px;margin:0 auto;padding:16px">
<div style="background:#fff;border-radius:6px;padding:16px;margin-bottom:10px"><div style="color:#1f6fb5;font-weight:700;margin-bottom:6px">Q. 마레 어드벤처 레미 노래 아시는 분 계세요?</div><div style="font-size:14px;line-height:1.8">어릴 때 마레 어드벤처에서 매직쇼 시작할 때 나오던 노래인데 가사가 기억이 안 나요. 레미 레미 마술사 레미… 로 시작했던 것 같아요.</div><div style="font-size:12px;color:#999;margin-top:8px">비공개 · 2017.08.02</div></div>
<div style="background:#fff;border-radius:6px;padding:16px;margin-bottom:10px;border-left:3px solid #1f6fb5"><div style="font-size:12px;color:#1f6fb5;margin-bottom:6px">답변 1 · 놀이공원덕후</div><div style="font-size:14px;line-height:1.9">저도 기억나요ㅋㅋ 오르골 반주였죠<br>"레미 레미 마술사 레미<br>모자 속엔 무엇이 있나<br>한 명 두 명 들어가면<br>나올 때는 다 같이 나와요"<br>마지막 줄은 정확하지 않아요. 공연 끝날 때까지 노래가 계속 반복돼서 좀 무서웠던 기억이…</div></div>
<div style="background:#fff;border-radius:6px;padding:16px;border-left:3px solid #ccc"><div style="font-size:12px;color:#888;margin-bottom:6px">답변 2 · ㅇㅇ</div><div style="font-size:14px;line-height:1.9">마지막 줄 "나올 때는 다 같이 나와요" 아니고 "나오는 건 언제일까"였어요.<br>엄마가 이 노래 부르지 말라고 했던 거 기억남</div></div>
</div></div>`;
  return '마레 어드벤처 레미 노래 아시는 분 : Boda 지식Q&A';
};
SITES['jungo.market'] = (p) => {
  p.innerHTML = `<div style="background:#fff;min-height:100%"><div style="background:#ff7e36;color:#fff;padding:10px 18px;font-weight:700">중고마켓</div><div class="sel" style="max-width:640px;margin:0 auto;padding:16px">
<img src="img/keyrings.jpg" style="width:100%;max-width:420px;border-radius:6px;display:block">
<h2 style="font-size:18px;margin:12px 0 4px">마레 어드벤처 레미 키링 (단종)</h2><div style="font-size:13px;color:#888">○○군 · 2018.11.08 · 관심 12 · 채팅 3</div><div style="font-size:18px;font-weight:700;margin:8px 0">5,000원</div>
<div style="font-size:14px;line-height:1.9;border-top:1px solid #eee;padding-top:10px">폐장한 마레 어드벤처 레미 키링 두 개 같이 팝니다.<br>2013년 어린이날에 산 거예요. 하나는 좀 그을렸어요.<br>택배 안 하고 직거래만 해요. 마레 어드벤처 정문 앞에서 밤에 가능합니다.<br>3시 이후에 연락 주세요.</div>
<div style="font-size:12px;color:#c0392b;margin-top:14px">판매자의 다른 상품이 없습니다 · 판매자 정보를 불러올 수 없습니다</div></div></div>`;
  return '마레 어드벤처 레미 키링 - 중고마켓';
};
SITES['blog.sunny95.kr'] = (p) => {
  p.innerHTML = `<div style="background:#fbf7ef;min-height:100%"><div style="padding:14px 20px;font-weight:700;color:#8a6d3b">써니의 추억 상자</div><div class="sel" style="max-width:700px;margin:0 auto;background:#fff;padding:20px 22px 40px;font-size:14.5px;line-height:2;color:#333">
<div style="font-size:12px;color:#aaa">추억 · 2016.05.05</div><h2 style="font-size:19px;font-weight:500;margin:6px 0 16px">1995년 5월 5일, 마레 어드벤처 개장 첫날</h2>
<p>어린이날이라 문득 생각나서 적어 둔다. 1995년 5월 5일, 아빠 손을 잡고 마레 어드벤처 개장 첫날에 갔다. 아침 9시 문 열자마자 들어갔는데, 우리 앞에 딱 한 명이 먼저 들어가 있었다.</p>
<p>정문에서 직원들이 그 사람한테 박수를 쳐 줬다. "개장 기념 첫 행운의 관객"이라고 했다. 자유이용권을 선물로 받았다고 들었다.</p>
<p>그날 처음 열린 매직쇼에서 그 사람이 무대로 불려 나가 커다란 모자 속으로 들어갔다. 다들 박수를 쳤고, 레미가 모자를 툭툭 두드리고 인사하면서 쇼가 끝났다.</p>
<p>그때는 몰랐는데, 그 사람이 모자에서 나오는 건 못 봤다. 특별한 출구로 나간다고 했으니까 그런가 보다 했다.</p>
<p style="color:#aaa;font-size:12.5px">#마레어드벤처 #개장일 #1995 #어린이날</p>
<div style="border-top:1px solid #eee;margin-top:20px;padding-top:10px;font-size:13px"><b style="font-weight:500">댓글 1</b><div style="padding:8px 0"><b style="font-weight:500">바다새</b> <span style="color:#aaa;font-size:11px">2016.05.07</span><br>저도 그날 갔어요! 첫 손님 기억나요. 근데 그분 이후로 그 공연 다시 본 적 있으세요?</div></div></div></div>`;
  return '1995년 5월 5일, 마레 어드벤처 개장 첫날 : 써니의 추억 상자';
};
SITES['cafe.badamom.net'] = (p) => {
  p.innerHTML = `<div style="background:#eef6f6;min-height:100%"><div style="background:#2a9d8f;color:#fff;padding:10px 18px;font-weight:700">바다맘 카페 · 자유수다</div><div class="sel" style="max-width:720px;margin:0 auto;background:#fff;padding:18px 20px 36px;font-size:14px;line-height:1.95;color:#222">
<h2 style="font-size:18px;font-weight:500;margin-bottom:4px">마레 어드벤처 아직도 문 닫혀 있나요?</h2><div style="font-size:12px;color:#999;border-bottom:1px solid #eee;padding-bottom:8px;margin-bottom:12px">쌍둥이맘 · 2018.10.30 · 조회 412</div>
<p>애들 어릴 때 자주 갔었는데 요즘 지나가다 보니 밤에 입구에 불이 켜져 있더라구요.<br>다시 여는 건가요? 연구소 짓는다는 얘기도 있던데…</p>
<div style="border-top:1px solid #eee;margin-top:18px;padding-top:8px;font-size:13px">
${[['콩이맘', '거기 화재 이후로 계속 닫혀 있어요. 밤에 불 켜진 건 보안 때문이래요'], ['서해댁', '저희 애 유치원 친구네 엄마가 그날 거기 갔다가… 아니에요 그냥 거기 가지 마세요'], ['쌍둥이맘', '@서해댁 헐 무슨 일 있었어요?'], ['서해댁', '그 집 아빠만 나왔어요. 지금은 이사 갔어요'], ['레몬맘', '경비 아저씨 새로 왔더라구요. 밤에 초소 불 켜져 있어요']].map(c => `<div style="padding:7px 0;border-bottom:1px dashed #eee"><b style="font-weight:500;color:#2a7a70">${c[0]}</b><br>${c[1]}</div>`).join('')}</div></div></div>`;
  return '마레 어드벤처 아직도 문 닫혀 있나요? - 바다맘 카페';
};

/* ---------- 타임캡슐: 이용안내 (공원 지도) ---------- */
const MAP_PINS = [[1, '정문 게이트', 628, 706], [2, '바다 롤러코스터', 321, 377], [3, '회전목마 광장', 673, 438], [4, '대관람차', 1107, 417], [5, '별빛 티컵', 1108, 598], [6, '레미 기념품점', 368, 493], [7, '레미의 매직 하우스', 828, 126], [8, '별빛 다리', 843, 272], [9, '해적 보트', 182, 592]];
const _tc4 = SITES['timecapsule.org'];
SITES['timecapsule.org'] = (p, path) => {
  const m = path.match(/^\/web\/20130504\/(?:www\.)?mareadventure\.co\.kr\/(guide|map)\/?$/);
  if (!m) return _tc4(p, path);
  p.innerHTML = `<div style="background:#1f2b38;color:#d5dde6;padding:10px 16px;font-size:12.5px"><b style="color:#fff">⏳ 타임캡슐</b> &nbsp; www.mareadventure.co.kr/guide &nbsp; <span style="color:#f0c674">2013년 5월 4일 저장본</span></div>
<div style="background:#eef3f8;min-height:100%;font-family:Gulim,'Noto Sans KR',sans-serif"><div style="max-width:900px;margin:0 auto;background:#fff;padding:16px 18px 30px">
<div style="display:flex;align-items:center;justify-content:space-between;border-bottom:3px solid #1d3a6e;padding-bottom:8px;margin-bottom:12px"><a href="#" data-s="" ><img src="img/logo.png" style="height:32px"></a><b style="color:#1d3a6e">이용안내 · 공원 지도</b></div>
<div style="position:relative"><img src="img/map.jpg" style="width:100%;display:block;border-radius:3px">${MAP_PINS.map(([n, , x, y]) => `<span style="position:absolute;left:${x / 1280 * 100}%;top:${y / 853 * 100}%;transform:translate(-50%,-50%);width:clamp(18px,3vw,28px);height:clamp(18px,3vw,28px);border-radius:50%;background:${n === 7 ? '#c0392b' : '#1d3a6e'};color:#fff;font-weight:700;font-size:clamp(10px,1.6vw,14px);display:flex;align-items:center;justify-content:center;border:2px solid #fff">${n}</span>`).join('')}</div>
<div class="sel" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(180px,1fr));gap:6px 14px;margin-top:12px;font-size:13px;color:#222">${MAP_PINS.map(([n, name]) => `<div><b style="display:inline-block;width:20px;color:${n === 7 ? '#c0392b' : '#1d3a6e'}">${n}</b>${name}${n === 7 ? ' <span style="color:#c0392b;font-size:11.5px">(5/5 정기 점검)</span>' : ''}</div>`).join('')}</div>
<div style="margin-top:12px;font-size:12px;color:#777;line-height:1.8">운영시간 10:00~18:00 · 매직 하우스 공연 11:00 / 14:00 / 17:00<br>※ 7번 레미의 매직 하우스는 공원 가장 안쪽 언덕 위에 있으며, 들어가는 길은 하나뿐입니다.</div>
</div></div>`;
  p.querySelectorAll('[data-s]').forEach(a => a.onclick = e => { e.preventDefault(); nav('timecapsule.org/web/20130504/www.mareadventure.co.kr' + a.dataset.s); });
  S.flags.parkMap = 1; save(); checkClues();
  return '이용안내 · 공원 지도 — 마레 어드벤처';
};

/* ---------- 열람 기록 · 단서 추가 ---------- */
RECORDS.push(
  { id: 'map', t: '타임캡슐 · 이용안내 — 공원 지도', u: 'timecapsule.org/web/20130504/www.mareadventure.co.kr/guide', m: u => /mareadventure\.co\.kr\/(guide|map)/.test(u) },
  { id: 'wiki', t: '모두위키 · 마레 어드벤처', u: 'modu.wiki/w/마레_어드벤처', m: u => u.startsWith('modu.wiki') },
  { id: 'song', t: 'Boda 지식Q&A · 레미 노래', u: 'qna.boda.com/q/58213', m: u => u.startsWith('qna.boda.com') },
  { id: 'keyring', t: '중고마켓 · 레미 키링', u: 'jungo.market/item/77104', m: u => u.startsWith('jungo.market') },
  { id: 'sunny', t: '써니의 추억 상자 · 개장 첫날', u: 'blog.sunny95.kr/memories/3', m: u => u.startsWith('blog.sunny95.kr') },
  { id: 'cafe', t: '바다맘 카페 · 아직도 문 닫혀 있나요?', u: 'cafe.badamom.net/talk/31877', m: u => u.startsWith('cafe.badamom.net') },
  { id: 'news4', t: '해안일보 · 옛 부지에 연구시설 건립 추진', u: 'www.haeannews.co.kr/news/20180820-0311', m: u => u.includes('haeannews.co.kr/news/20180820') }
);
CLUES.push(
  { id: 'map7', c: () => S.flags.parkMap, t: '공원 지도에서 레미의 매직 하우스는 7번. 들어가는 길은 하나뿐. CCTV CH-07, 그리고…' },
  { id: 'sunny', c: () => S.visited.sunny, t: '1995년 개장 첫날, "개장 기념 첫 행운의 관객"은 모자 속으로 들어가서 나오지 않았다.' },
  { id: 'song', c: () => S.visited.song, t: '레미 노래: "한 명 두 명 들어가면 / 나오는 건 언제일까"' }
);
// 이용안내 링크가 메인에서 열리도록 (/guide)

/* =========================================================
   플레이 환경 — PC / 모바일
   ========================================================= */
const UI_KEY = 'mare-adventure-ui';
function uiPref() {
  try { const v = localStorage.getItem(UI_KEY); if (v === 'pc' || v === 'mob') return v; } catch (e) {}
  const coarse = window.matchMedia && matchMedia('(pointer:coarse)').matches;
  return coarse && Math.min(screen.width, screen.height) < 820 ? 'mob' : 'pc';
}
function applyUI(mode, store) {
  if (store) { try { localStorage.setItem(UI_KEY, mode); } catch (e) {} }
  const mob = mode === 'mob';
  document.body.classList.toggle('mob', mob);
  const tray = $('#tray'); const dest = mob ? $('#mstat') : $('#taskbar');
  if (tray && dest && tray.parentNode !== dest) dest.appendChild(tray);
  const a = $('#envPc'), b = $('#envMob'); if (a) { a.classList.toggle('on', !mob); b.classList.toggle('on', mob); }
  const sw = $('#uiSw'); if (sw) { sw.textContent = mob ? '🖥' : '📱'; sw.title = mob ? 'PC 화면으로 바꾸기' : '모바일 화면으로 바꾸기'; }
  if (typeof renderTaskbar === 'function' && $('#tapps')) renderTaskbar();
}
$('#envPc').onclick = () => applyUI('pc', true);
$('#envMob').onclick = () => applyUI('mob', true);
$('#uiSw').onclick = () => { const m = document.body.classList.contains('mob') ? 'pc' : 'mob'; applyUI(m, true); toast('화면 모드', m === 'mob' ? '모바일 화면으로 바꿨습니다.' : 'PC 화면으로 바꿨습니다.'); };
applyUI(uiPref());

// 맨 위에 보이는 앱
function topWin() {
  let best = null, z = -1;
  Object.keys(wins).forEach(id => { const w = wins[id]; if (w && !w.classList.contains('hidden') && +w.style.zIndex > z) { z = +w.style.zIndex; best = id; } });
  return best;
}
$('#nBack').onclick = () => {
  const id = topWin(); if (!id) return;
  if (id === 'browser' && hpos > 0) { const b = $('#bBack'); if (b) b.click(); return; }
  hideWin(id);
};
$('#nHome').onclick = () => { Object.keys(wins).forEach(id => wins[id] && wins[id].classList.add('hidden')); renderTaskbar(); };

// CCTV 확대 (모바일에서 이상 보고할 때 정확히 누르기)
let mobZoom = false;
const _cctvM = PT_VIEWS.cctv;
PT_VIEWS.cctv = c => {
  _cctvM(c);
  if (!document.body.classList.contains('mob')) return;
  const rep = $('#bRep'); const main = $('#cvMain'); if (!rep || !main) return;
  main.classList.toggle('zm', mobZoom);
  const z = el('button', { class: 'btn gray', id: 'bZoom' }, mobZoom ? '🔍 원래 크기' : '🔍 확대');
  z.onclick = () => { mobZoom = !mobZoom; main.classList.toggle('zm', mobZoom); z.textContent = mobZoom ? '🔍 원래 크기' : '🔍 확대'; };
  rep.before(z);
};

/* =========================================================
   알림함 — 게이트 기록·CCTV 경보를 오늘 하루 동안 다시 볼 수 있게
   ========================================================= */
function alogNow() {
  if (!S.alog || S.alog.day !== S.day) S.alog = { day: S.day, items: [], unread: 0 };
  return S.alog;
}
function logAlert(kind, text, ch) {
  const a = alogNow(); a.items.push({ t: S.t, k: kind, x: text, ch: ch || null }); a.unread++;
  if (a.items.length > 400) a.items.shift();
  save();
}
function openAlerts() {
  const a = alogNow(); a.unread = 0; save(); updatePortalHeader();
  const list = a.items.slice().reverse();
  const html = list.length ? `<div style="max-height:55vh;overflow:auto;margin:-4px -6px 0">${list.map((it, i) => `<div data-a="${i}" style="display:flex;gap:10px;align-items:flex-start;padding:8px 6px;border-bottom:1px solid #e6ebf0;cursor:pointer;${it.k === 'cctv' ? 'background:#fff3f2' : ''}"><span style="font-size:13.5px;line-height:1.5">${it.k === 'cctv' ? `<b style="color:#b3261e">[CCTV]</b> <span class="mono">${hms(it.t)}</span> ` : '<b style="color:#2a4a74">[게이트]</b> '}<span style="white-space:nowrap">${it.x}</span></span></div>`).join('')}</div><div style="font-size:12px;color:#7a8696;margin-top:8px">오늘 근무 중 알림만 보관됩니다. 다음 근무일에 초기화됩니다.</div>` : '오늘 받은 알림이 없습니다.';
  modal(`알림 · ${S.day}일차`, html, [{ label: '닫기', primary: true }]);
  setTimeout(() => document.querySelectorAll('#mc [data-a]').forEach(d => d.onclick = () => {
    const it = list[+d.dataset.a]; $('#modal').classList.add('hidden');
    if (it.k === 'cctv') { cv.ch = it.ch; cv.mode = 'dvr'; cv.dDay = S.day; cv.dExact = undefined; cv.dMin = Math.floor(it.t); openApp('portal', { url: 'gw.mare.co.kr/cctv' }); }
    else { gateDay = S.day; gateFilter = (it.x.match(/(?:MA-\S+|STAFF-\S+)/) || [''])[0].replace(/<.*$/, ''); openApp('portal', { url: 'gw.mare.co.kr/gate' }); }
  }), 50);
}
// 게이트 알림: 안 읽은 기록이 3건 이상 쌓이면 팝업은 띄우지 않고 알림함에만 넣는다
gateAlerts = function () {
  const rows = LOGS[S.day].filter(r => T(r[0]) <= S.t);
  const seen = S.seenLines[S.day] || 0;
  if (rows.length <= seen) return;
  const nw = rows.slice(seen);
  S.gateRead = S.gateRead || {};
  const label = r => `<span class="mono">${r[0]} ${r[1]} ${r[2].startsWith('STAFF') || r[2].startsWith('MA-') ? r[2] : 'MA-130505-' + r[2]}</span>`;
  nw.forEach(r => {
    logAlert('gate', label(r));
    const unread = rows.indexOf(r) + 1 - (S.gateRead[S.day] || 0);
    if (unread <= 2) { beep(r[1] === 'IN' ? 740 : 520, .08, .035, 'square'); toast('G2 개찰구 · 새 기록', label(r), () => { gateDay = S.day; openApp('portal', { url: 'gw.mare.co.kr/gate' }); }); }
  });
  S.seenLines[S.day] = rows.length; save();
};
// 게이트 로그를 열어 오늘 기록을 보면 '읽음'
const _gate5 = PT_VIEWS.gate;
PT_VIEWS.gate = c => {
  _gate5(c);
  if (gateDay === S.day) { S.gateRead = S.gateRead || {}; S.gateRead[S.day] = LOGS[S.day].filter(r => T(r[0]) <= S.t).length; save(); }
};
// 게이트 로그를 보고 있는 동안 새 기록도 읽음 처리
setInterval(() => { if (ptView === 'gate' && gateDay === S.day && wins.browser && !wins.browser.classList.contains('hidden') && $('#gLog')) { S.gateRead = S.gateRead || {}; S.gateRead[S.day] = (S.seenLines[S.day] || 0); } }, 1000);
// CCTV 빨간 경보도 알림함에
const _redToast = redToast;
redToast = function (title, text, onclick) {
  const m = text.match(/<b>(CH-\d\d)/);
  logAlert('cctv', text.replace(' 화면에 이상이 감지되었습니다.', ' 화면 이상 감지'), m ? m[1] : 'CH-01');
  _redToast(title, text, onclick);
};
// 이상 보고: 위치는 맞는데 유형이 다르면 다시 고를 수 있게
const _rrType = resolveReport;
resolveReport = function (hit, type, late, vt) {
  // 위치가 맞으면 유형은 시스템이 바로잡아 접수한다
  if (hit && hit.type && hit.type !== type) { toast('CCTV', `보고 유형을 <b>${hit.type}</b>(으)로 정정해 접수합니다.`); type = hit.type; }
  return _rrType(hit, type, late, vt);
};

/* =========================================================
   플레이 피드백 반영 (2)
   ========================================================= */
// G2 개찰구 막대가 돌아가는 장면 보고 (3일차·6일차)
SPOTS.g2bar = [{ x: .41, y: .53, r: .11, type: '설비 이상', id: 'barRep' }];
const _rrBar = resolveReport;
resolveReport = function (hit, type, late, vt) {
  if (hit && hit.id === 'barRep') {
    const key = 'bar' + S.day; if (S.reported[key]) { toast('본사 시설관리본부', '이미 접수된 건입니다.'); return; }
    S.reported[key] = 1; markTask('rep');
    const near = LOGS[S.day].filter(r => r[1] === 'IN' && Math.abs(T(r[0]) - vt) < 1.5).map(r => r[2].startsWith('MA-') || r[2].startsWith('STAFF') ? r[2] : 'MA-130505-' + r[2]);
    addNote('G2 개찰구 막대 회전, 통과자 없음 (' + hms(vt, false) + ')' + (late ? ' (지연 보고)' : ''));
    warnSnd(); glitch();
    toast('본사 전산팀', `접수되었습니다. 해당 시각 G2 통과 기록 <b>${near.length}건</b>${near.length ? ' — <span class="mono">' + near.join(', ') + '</span>' : ''}.<br>영상에서 통과자가 확인되지 않습니다. 원격 점검 예정.`);
    if (S.day === 6 && !S.flags.barDain) { S.flags.barDain = 1; save(); setTimeout(() => dainSay(['보셨어요?ㅎㅎ', '서윤이랑 서윤이 엄마 들어왔어요', '저는 좀 이따 들어갈게요']), 4000); }
    save(); return;
  }
  return _rrBar(hit, type, late, vt);
};

// 엔딩: 출입카드 입력 — 이유를 알려 주고, 창을 닫고 확인할 수 있게
askCard = function () {
  $('#mh').textContent = '경비 일지 · 근무자 확인';
  $('#mc').innerHTML = `<div style="color:#b0473d;font-size:13px;margin-bottom:8px">마지막 근무일 일지는 근무자 본인 확인 후 제출됩니다.</div>퇴근 처리를 위해 <b>근무자 출입카드 번호</b>(사번)를 입력하세요.<div style="font-size:12.5px;color:#5f6b7a;margin-top:4px">입력한 번호는 정문 개찰구(G2)에 태그한 것으로 처리됩니다.</div><input id="cardIn" class="f" style="width:100%;margin-top:10px;padding:8px;border:1px solid #9fb0c3;border-radius:3px" placeholder="STAFF-____" autocomplete="off"><div id="cardM" style="color:#b0473d;font-size:12.5px;min-height:18px;margin-top:6px"></div>`;
  const f = $('#mf'); f.innerHTML = '';
  const no = el('button', {}, '닫고 확인하기'), ok = el('button', { class: 'p' }, '입력');
  no.onclick = () => { $('#modal').classList.add('hidden'); toast('경비 일지', '사번은 업무 포털 오른쪽 위에 있습니다. 확인 후 <b>경비 일지</b>에서 다시 입력하세요.'); };
  ok.onclick = () => { const n = $('#cardIn').value.toUpperCase().replace(/\s/g, ''); if (/^(STAFF-?)?0241$/.test(n)) { $('#modal').classList.add('hidden'); cardDone(); } else $('#cardM').textContent = '등록되지 않은 번호입니다.'; };
  f.append(no, ok);
  $('#modal').classList.remove('hidden');
};
const _diaryC = PT_VIEWS.diary;
PT_VIEWS.diary = c => {
  _diaryC(c);
  if (S.flags.cardPending && !S.flags.cardIn) { const b = el('button', { class: 'btn', style: 'margin-top:12px' }, '근무자 확인 (출입카드 입력)'); b.onclick = askCard; c.appendChild(b); }
};

// 해안일보 실종 기사 댓글 → 서윤 아빠 하루스토리
const NEWS_CM = {
  '20130611-0093': [
    ['이준호', '2013.06.11 10:42', '그날 화재로 숨졌다고 보도된 김모씨와 이모양이 제 아내와 딸입니다. 그런데 저는 둘의 시신을 끝내 보지 못했습니다. 경찰은 화재 사망자로 처리됐다며 더 알려 주지 않습니다.\n아내가 마지막으로 보낸 메시지와 제가 들고 있던 표를 하루스토리에 올려 두었습니다. 같은 날 그곳에 계셨던 분은 연락 부탁드립니다.\nstory.haru.me/seoyun_appa', 'story.haru.me/seoyun_appa'],
    ['ㅇㅇ', '2013.06.11 12:10', '저희 이모도 그날 거기 간다고 하고 연락 끊겼어요… 신고했는데 똑같은 말만 들었어요'],
    ['해안주민', '2013.06.12 07:31', '불난 건물은 하나인데 실종이 수십 건이면 뭔가 이상한 거 아닌가요']
  ]
};
const _news2 = SITES['www.haeannews.co.kr'];
SITES['www.haeannews.co.kr'] = SITES['haeannews.co.kr'] = (p, path) => {
  const r = _news2(p, path);
  const id = (path.match(/\/news\/([\d-]+)/) || [])[1]; const cm = NEWS_CM[id];
  if (cm) {
    const box = el('div', { style: 'max-width:720px;margin:0 auto;padding:0 18px 40px;font-size:13.5px;color:#222' }, `<div style="border-top:2px solid #1b3c6b;padding-top:10px;font-weight:700;margin-bottom:6px">댓글 ${cm.length}</div>${cm.map(c => `<div style="padding:10px 0;border-bottom:1px solid #eee"><b style="font-weight:500">${esc(c[0])}</b> <span style="color:#aaa;font-size:11px">${c[1]}</span><div class="sel" style="white-space:pre-wrap;line-height:1.75;margin-top:4px">${esc(c[2]).replace(/story\.haru\.me\/\S+/, m => `<a href="#" data-w="${m}" style="color:#1a0dab">${m}</a>`)}</div></div>`).join('')}`);
    p.firstElementChild ? p.appendChild(box) : p.appendChild(box);
    box.querySelectorAll('[data-w]').forEach(a => a.onclick = e => { e.preventDefault(); nav(a.dataset.w); });
    markVisited(p, norm('www.haeannews.co.kr' + path));
  }
  return r;
};

// 하루스토리 — 이준호(서윤 아빠)
const _haru = SITES['story.haru.me'];
SITES['story.haru.me'] = (p, path) => {
  if (!/^\/seoyun_appa/.test(path)) return _haru(p, path);
  S.flags.appa = 1; save();
  const late = S.day > 6 || (S.day === 6 && S.t >= T('00:31'));
  const ghost = late ? `<div style="padding:6px 0"><b style="font-weight:500"><a href="#" data-w="story.haru.me/jieun_seoyun" style="color:#1a0dab;text-decoration:none">김지은</a></b> <span style="color:#aaa;font-size:11px">2018.11.20 00:30</span><br>여보 우리 들어왔어</div>` : '';
  p.innerHTML = `<div style="background:#f3efe9;min-height:100%"><div style="background:#ffcf3f;padding:10px 16px;font-weight:700;color:#3b2f00">하루스토리</div>
<div class="sel" style="max-width:600px;margin:0 auto;padding:14px">
<div style="background:#fff;border-radius:6px;padding:16px;display:flex;gap:12px;align-items:center;margin-bottom:12px"><div style="width:56px;height:56px;border-radius:50%;background:#dfe6ee;display:flex;align-items:center;justify-content:center;font-size:24px">🕯</div><div><b>이준호</b><div style="font-size:12px;color:#888">@seoyun_appa · 지은 & 서윤 기다리는 중</div></div></div>
<div style="background:#fff;border-radius:6px;padding:16px;margin-bottom:12px"><div style="font-size:12px;color:#888;margin-bottom:6px">2018년 5월 5일 오전 0:01</div><div style="font-size:14.5px;line-height:1.85">5년.<br>그날 셋이 같이 갔다. 매직 하우스 줄이 길어서 나는 밖에서 기다리기로 하고, 지은이랑 서윤이 표는 내가 받아 들고 있었다.<br>나한테 남은 건 이 표 두 장이 전부다.<br>공연 들어가기 직전 지은이가 보낸 마지막 메시지.<br><span style="display:inline-block;background:#fef6c8;padding:6px 10px;border-radius:8px;margin:6px 0">여보!! 서윤이 5시 공연 <b>행운의 관객</b> 됐어ㅋㅋㅋ 모자 속에 들어간대<br>나도 같이 들어가도 된대 끝나고 전화할게</span><br>전화는 오지 않았다. 둘은 나오지 않았고, 곧 불이 났다.</div><img src="img/tickets.jpg" style="width:100%;margin-top:10px;border-radius:3px">
<div style="border-top:1px solid #eee;margin-top:12px;padding-top:8px;font-size:13px"><div style="padding:6px 0"><b style="font-weight:500">김지수</b> <span style="color:#aaa;font-size:11px">2018.05.05 08:12</span><br>형부… 저도 오늘 언니 보러 갈게요</div><div style="padding:6px 0"><b style="font-weight:500">박민지</b> <span style="color:#aaa;font-size:11px">2018.05.05 13:40</span><br>서윤이 머리띠 아직도 생각나요ㅠㅠ</div>${ghost}</div></div>
<div style="background:#fff;border-radius:6px;padding:16px;margin-bottom:12px"><div style="font-size:12px;color:#888;margin-bottom:6px">2013년 6월 11일 오후 11:58</div><div style="font-size:14.5px;line-height:1.85">뉴스에는 지은이와 서윤이가 숨졌다고 나왔다.<br>그런데 나는 둘을 보지 못했다. 시신도, 머리띠도, 아무것도. 회사는 "수습이 끝났다"는 말만 한다.<br>장례를 치르라는데, 관 안에 무엇을 넣으라는 건지.</div></div>
<div style="background:#fff;border-radius:6px;padding:16px"><div style="font-size:12px;color:#888;margin-bottom:6px">2013년 4월 28일 오후 5:20</div><div style="font-size:14.5px;line-height:1.85">우리 셋 🌸 서윤이 다음 주 어린이날 놀이공원 간다고 벌써 신났다</div><img src="img/family.jpg" onerror="this.remove()" style="width:100%;margin-top:10px;border-radius:3px">
<div style="border-top:1px solid #eee;margin-top:12px;padding-top:8px;font-size:13px"><div style="padding:6px 0"><b style="font-weight:500"><a href="#" data-w="story.haru.me/jieun_seoyun" style="color:#1a0dab;text-decoration:none">김지은</a></b> <span style="color:#aaa;font-size:11px">2013.04.28 17:31</span><br>서윤이 눈 감았잖아ㅋㅋㅋ 다시 찍어</div></div></div>
</div></div>`;
  p.querySelectorAll('[data-w]').forEach(a => a.onclick = e => { e.preventDefault(); nav(a.dataset.w); });
  return '이준호 - 하루스토리';
};
RECORDS.push({ id: 'appa', t: '하루스토리 · 이준호 (서윤 아빠)', u: 'story.haru.me/seoyun_appa', m: u => u.startsWith('story.haru.me/seoyun_appa') });
CLUES.push({ id: 'appa', c: () => S.visited.appa, t: '서윤이(어린이 C-0417)는 2013년 5월 5일 17:00 공연의 행운의 관객. 엄마(A-0416)도 따라 들어갔다. 뉴스는 둘이 숨졌다지만 아빠는 시신을 보지 못했다.' });

/* ---------- 검색: 하루스토리 찾기 쉽게 + 이후 날짜 콘텐츠 ---------- */
SEARCH_DB.forEach(r => { if (r.url === 'story.haru.me/jieun_seoyun') r.k.push('하루스토리', '이서윤', '서윤'); });
SEARCH_DB.push(
  { k: ['하루스토리', '이준호', '이서윤', '서윤', '서윤아빠', '서윤 아빠', '실종 가족', '실종자 가족', 'seoyun_appa'], url: 'story.haru.me/seoyun_appa', t: '이준호 - 하루스토리', d: '5년. 그날 셋이 같이 갔다. 지은이랑 서윤이 표는 내가 들고 있었다…', dt: '2018.05.05' },
  { k: ['김재은', '김재훈', '동생', '실종 동생', '실종자 찾습니다', '사람을 찾습니다', '실종'], url: 'bamboard.net/free/30117', t: '[사람을 찾습니다] 김재은 (2013년 당시 16세) - 밤바다 자유게시판', d: '2013년 5월 5일 마레 어드벤처에 간 뒤 연락이 끊긴 제 동생을 찾습니다…', dt: '2013.07.02' },
  { from: 4, k: ['마레', '마레 어드벤처', '경비', '정문', '초소', '불 켜진'], url: 'bamboard.net/horror/48390', t: '마레 어드벤처 정문 초소에 진짜 사람 있음 - 밤바다 괴담 게시판', d: '어제 새벽 지나가다 봤는데 초소에 불 켜져 있고 누가 앉아 있었음. 근데 개찰구 쪽에도…', dt: '2018.11.16' },
  { from: 6, k: ['마레', '마레 어드벤처', '경비원', '해안일보', '전임 경비', '연락 두절'], url: 'www.haeannews.co.kr/news/20181119-0212', t: '폐놀이공원 야간 경비원 잇단 교체… "전임자와 연락 안 돼" - 해안일보', d: '○○군 마레 어드벤처의 야간 경비원이 최근 두 달 사이 세 차례 바뀐 것으로…', dt: '2018.11.19' },
  { from: 7, k: ['마레', '마레 어드벤처', '공포체험', '유튜버', '재도전', '2편'], url: 'playon.tv/watch/r2Lm8', t: '[2편] 마레 어드벤처 재도전 — 경비원 없음?? - PlayOn', d: '흉가탐험대 고스트런 · 11/20 새벽 촬영 · 정문 개찰구가 혼자 돌아감…', dt: '2018.11.21' },
  { from: 9, k: ['마레', '㈜마레', '채용', '경비 채용', '야간 경비', '구인', '알바'], url: 'job.boda.com/view/88412', t: '[㈜마레] 마레 어드벤처 야간 경비원 채용 (1명) - Boda 일자리', d: '근무지: ○○군 마레 어드벤처 정문 초소 · 근무 시작: 2018.11.26 · 단독 근무…', dt: '2018.11.22' }
);
NEWS['20181119-0212'] = { t: '폐놀이공원 야간 경비원 잇단 교체… "전임자와 연락 안 돼"', d: '2018.11.19 14:20', b: `○○군 마레 어드벤처의 야간 경비원이 최근 두 달 사이 세 차례 바뀐 것으로 확인됐다.\n\n전임 경비원 김모(28)씨의 가족은 "10월 말 마지막 근무 이후 연락이 닿지 않는다"며 지난주 실종 신고를 냈다. 김씨는 2013년 같은 놀이공원에서 동생을 잃은 것으로 알려졌다.\n\n운영사 ㈜마레 측은 "김씨는 개인 사정으로 퇴사했다"며 "현재 신규 경비원이 정상 근무 중"이라고 밝혔다.\n\n인근 주민들은 "밤마다 정문 개찰구에 불이 들어오고 무언가 돌아가는 소리가 난다"고 말했다.`, small: true };
SITES['bamboard.net'] = (prev => (p, path) => {
  if (path.startsWith('/free/30117')) {
    p.innerHTML = `<div style="background:#1d1f24;color:#ddd;min-height:100%"><div style="padding:12px 20px;font-weight:700;color:#fff;border-bottom:1px solid #333">밤바다 <span style="font-weight:400;font-size:12px;color:#888">자유게시판</span></div><div class="sel" style="max-width:720px;margin:0 auto;padding:18px 20px 40px;font-size:14.5px;line-height:1.95">
<h2 style="font-size:19px;color:#fff;margin-bottom:4px">[사람을 찾습니다] 김재은 (2013년 당시 16세)</h2><div style="font-size:12px;color:#888;margin-bottom:16px">재은오빠 · 2013.07.02 · 조회 2,481</div>
<p>2013년 5월 5일 어린이날, 친구들과 마레 어드벤처에 간다고 나간 뒤 연락이 끊긴 제 동생을 찾습니다.</p><p>· 김재은 / 여 / 16세 / 158cm<br>· 마지막 연락: 5월 5일 오후 1시 50분 "나 매직쇼 뽑혔어ㅋㅋ"<br>· 같이 간 친구는 먼저 나왔다고 합니다.</p><p>경찰은 화재와 관계없다고 합니다. 그날 오후 그곳에서 동생을 보신 분, 아주 작은 거라도 좋으니 연락 부탁드립니다.</p>
<div style="border-top:1px solid #333;margin-top:20px;padding-top:10px;font-size:13px">${[['ㅇㅇ', '2013.07.02', '꼭 찾으시길 바랍니다'], ['지나가던', '2013.07.03', '매직쇼 뽑혔으면 행운의 관객 말하는 건가요? 저도 그날 2시 공연 봤는데 여자애 한 명 모자 들어가는 거 봤어요'], ['재은오빠', '2013.07.03', '혹시 나오는 것도 보셨나요?']].map(c => `<div style="padding:7px 0;border-bottom:1px dashed #333"><b style="font-weight:500;color:#9ab">${c[0]}</b> <span style="color:#666;font-size:11px">${c[1]}</span><br>${c[2]}</div>`).join('')}</div></div></div>`;
    return '[사람을 찾습니다] 김재은 - 밤바다';
  }
  if (path.startsWith('/horror/48390')) {
    p.innerHTML = `<div style="background:#1d1f24;color:#ddd;min-height:100%"><div style="padding:12px 20px;font-weight:700;color:#fff;border-bottom:1px solid #333">밤바다 <span style="font-weight:400;font-size:12px;color:#888">괴담 게시판</span></div><div class="sel" style="max-width:720px;margin:0 auto;padding:18px 20px 40px;font-size:14.5px;line-height:1.95">
<h2 style="font-size:19px;color:#fff;margin-bottom:4px">마레 어드벤처 정문 초소에 진짜 사람 있음</h2><div style="font-size:12px;color:#888;margin-bottom:16px">새벽배송기사 · 2018.11.16 · 조회 512</div>
<p>배송 때문에 새벽에 그 앞 지나가는데 초소에 불 켜져 있고 누가 앉아서 모니터 보고 있었음.<br>경비 새로 뽑았나 봄.</p><p>근데 웃긴 게 개찰구 쪽에도 사람이 줄 서 있었음. 한 서너 명?<br>차 세우고 다시 보니까 아무도 없었고 개찰구만 돌아가고 있었음.</p><p>경비 아저씨는 모니터만 보고 있던데 저거 보이긴 하는 건가</p>
<div style="border-top:1px solid #333;margin-top:20px;padding-top:10px;font-size:13px">${[['ㅁㅁ', '저번 담력훈련 글 거기네'], ['폐허수집가', '거기 줄 서 있던 사람들 혹시 머리띠 하고 있었음?'], ['새벽배송기사', '@폐허수집가 애 하나가 토끼 귀 같은 거 하고 있었던 것 같기도…'], ['ㅇㅇ', '경비한테 알려줘라']].map(c => `<div style="padding:7px 0;border-bottom:1px dashed #333"><b style="font-weight:500;color:#9ab">${c[0]}</b><br>${c[1]}</div>`).join('')}</div></div></div>`;
    return '마레 어드벤처 정문 초소에 진짜 사람 있음 - 밤바다';
  }
  return prev(p, path);
})(SITES['bamboard.net']);
SITES['playon.tv'] = (prev => (p, path) => {
  if (!path.startsWith('/watch/r2Lm8')) return prev(p, path);
  p.innerHTML = `<div style="background:#0f0f0f;color:#eee;min-height:100%"><div style="padding:10px 18px;font-weight:700;color:#ff4e45">▶ PlayOn</div><div style="max-width:760px;margin:0 auto;padding:10px 16px 40px">
<div style="position:relative;background:#000;aspect-ratio:16/9;border-radius:6px;overflow:hidden"><img src="img/ch01_red.jpg" style="width:100%;height:100%;object-fit:cover;filter:grayscale(1) brightness(.6)"><div style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#ccc;font-size:14px;background:rgba(0,0,0,.35)">이 동영상은 게시자의 요청으로 비공개 처리되었습니다.</div></div>
<h2 class="sel" style="font-size:17px;margin:12px 0 4px">[2편] 마레 어드벤처 재도전 — 경비원 없음??</h2><div style="font-size:12px;color:#aaa">흉가탐험대 고스트런 · 조회수 1.8만회 · 2018.11.21</div>
<div class="sel" style="background:#222;border-radius:6px;padding:10px 12px;margin-top:10px;font-size:13px;line-height:1.8">저번에 경비원한테 걸려서 재도전 갑니다ㅋㅋ<br>이번엔 정문으로. 11/20 새벽 2시 촬영<br>※ 정문 개찰구 혼자 돌아가는 장면 3:12부터</div>
<div class="sel" style="margin-top:16px;font-size:13px;line-height:1.8">${[['ㅇㅇ', '3:12 개찰구 돌아갈 때 초록불 켜지는 거 봄?'], ['폐허수집가', '초소에 경비 있는데 왜 아무도 안 나와봄'], ['고스트런', '초소 창문 두드렸는데 경비분이 모니터만 보고 계셨어요… 저희 화면에 안 보였나 봐요'], ['ㄴㄴ', '영상 왜 비공개됨?']].map(c => `<div style="padding:7px 0;border-bottom:1px solid #222"><b style="font-weight:500">${c[0]}</b><br>${c[1]}</div>`).join('')}</div></div></div>`;
  return '[2편] 마레 어드벤처 재도전 - PlayOn';
})(SITES['playon.tv']);
SITES['job.boda.com'] = (p) => {
  p.innerHTML = `<div style="background:#f4f6f9;min-height:100%"><div style="background:#1f6fb5;color:#fff;padding:10px 18px;font-weight:700">Boda 일자리</div><div class="sel" style="max-width:700px;margin:0 auto;background:#fff;padding:20px 22px 36px;font-size:14px;line-height:1.95;color:#222">
<div style="font-size:12px;color:#888">㈜마레 · 시설관리본부 · 2018.11.22 게시</div><h2 style="font-size:19px;margin:6px 0 14px">마레 어드벤처 야간 경비원 채용 (1명)</h2>
<table style="width:100%;border-collapse:collapse;font-size:13.5px">${[['근무지', '○○군 마레 어드벤처 정문 초소'], ['근무 시간', '22:00 ~ 06:00 (단독 근무)'], ['근무 시작', '2018.11.26 (월)'], ['채용 사유', '전임자 계약 종료'], ['우대', '야간 근무 가능자, 가족·지인 연락이 적은 분'], ['비고', '수습 3일 · 업무 포털 계정 지급 (STAFF-0242)']].map(r => `<tr><th style="text-align:left;width:96px;padding:8px;background:#f2f5f8;border:1px solid #e1e6ec;font-weight:500">${r[0]}</th><td style="padding:8px;border:1px solid #e1e6ec">${r[1]}</td></tr>`).join('')}</table>
<div style="font-size:12px;color:#999;margin-top:16px">지원자 3명 · 마감 임박</div></div></div>`;
  return '마레 어드벤처 야간 경비원 채용 - Boda 일자리';
};
RECORDS.push(
  { id: 'jaeeunpost', t: '밤바다 · [사람을 찾습니다] 김재은', u: 'bamboard.net/free/30117', m: u => u.startsWith('bamboard.net/free/30117') },
  { id: 'booth', t: '밤바다 · 정문 초소에 진짜 사람 있음', u: 'bamboard.net/horror/48390', m: u => u.startsWith('bamboard.net/horror/48390') },
  { id: 'news5', t: '해안일보 · 야간 경비원 잇단 교체', u: 'www.haeannews.co.kr/news/20181119-0212', m: u => u.includes('haeannews.co.kr/news/20181119') },
  { id: 'video2', t: 'PlayOn · [2편] 마레 어드벤처 재도전', u: 'playon.tv/watch/r2Lm8', m: u => u.startsWith('playon.tv/watch/r2Lm8') },
  { id: 'job', t: 'Boda 일자리 · 야간 경비원 채용', u: 'job.boda.com/view/88412', m: u => u.startsWith('job.boda.com') }
);
CLUES.push({ id: 'jaeeun', c: () => S.visited.jaeeunpost, t: '김재훈의 동생 김재은은 2013년 5월 5일 "매직쇼 뽑혔다"는 연락 뒤 사라졌다. 2시 공연의 행운의 관객.' });

// 자주 묻는 질문: 검색에 안 잡히는 페이지 (7일차부터)
const _faq2 = PT_VIEWS.faq;
PT_VIEWS.faq = c => {
  _faq2(c);
  if (S.day >= 7) c.appendChild(el('div', { class: 'card', style: 'font-size:13.5px;line-height:1.8;margin-top:10px' }, '<b>Q. 포털 일부 페이지가 검색되지 않습니다.</b><br>보안상 일부 내부 페이지는 검색 수집에서 제외됩니다. 제외 목록은 포털 루트의 robots.txt에서 관리합니다.'));
};

/* ---------- 놓치기 쉬운 장면을 길게, 녹화에도 남게 ---------- */
// 배속에서 1분짜리 장면은 1~3초밖에 안 보여서, 이야기 장면은 20분 동안 유지하고 녹화에도 남긴다
const _frameLong = frameFor;
frameFor = function (day, ch, t) {
  const inn = (a, b) => t >= T(a) && t < T(b);
  if (ch === 'CH-01' && S.ending !== 'B') {
    if (day === 3 && inn('03:00:00', '03:06:00')) return { img: 'g2bar' };
    if (day === 6 && inn('00:30:52', '00:50:00')) return { img: 'g2bar' };
    if (day === 6 && inn('03:12:00', '03:32:00')) return { img: 'dain_back' };
  }
  if (ch === 'CH-07' && day === 8 && inn('03:12:00', '03:32:00')) return { img: 'jaeeun' };
  if (ch === 'CH-00' && day === 9 && inn('03:12:00', '03:32:00')) return { img: 'booth_b' };
  return _frameLong(day, ch, t);
};

/* ---------- 4일차 점프스케어: 빨간 경보로 알리고 알림함에 남기기 ---------- */
setInterval(() => {
  if (!S.running || paused || S.day !== 4 || S.flags.jump) return;
  S.alerted = S.alerted || {};
  if (S.t >= T('02:10') && !S.alerted['4:jump']) {
    S.alerted['4:jump'] = 1; save();
    redToast('[즉시 확인 필요]', '<b>CH-07 매직 하우스</b> 화면에 이상이 감지되었습니다.', () => {
      cv.ch = 'CH-07'; cv.mode = 'live'; cv.rep = false; openApp('portal', { url: 'gw.mare.co.kr/cctv' });
    });
  }
}, 1000);
const _doJump = doJump;
doJump = function () {
  const was = S.flags.jump; _doJump();
  if (!was && S.flags.jump) { S.flags.jump.ch = cv.ch; S.alerted = S.alerted || {}; S.alerted[`4:${cv.ch}:jump`] = 1; save(); }
  if (!was && S.flags.jump) setTimeout(() => { logAlert('cctv', `<b>${cv.ch} ${CHNAME[cv.ch] || ''}</b> 영상 신호 이상 · 녹화 확인 필요`, cv.ch); const L = alogNow().items; L[L.length - 1].t = S.flags.jump.t; save(); updatePortalHeader(); }, 2200);
};
// 점프스케어 장면은 녹화에 남는다 (그 1분, 그 채널)
ANOM.jump = 'jump';
const _frameJump = frameFor;
frameFor = function (day, ch, t) {
  const J = S.flags.jump;
  if (day === 4 && J && cv.mode === 'dvr' && (!J.ch || J.ch === ch) && t >= Math.floor(J.t) - 2 && t < Math.floor(J.t) + 2) return { img: 'jump' };
  return _frameJump(day, ch, t);
};

/* =========================================================
   플레이 피드백 반영 (3)
   ========================================================= */
// 1일차: 서다인이 '마레' 검색을 권한다
EVENTS[1].push({ at: '01:40', run: () => dainSay(['아 그리고 심심하실 때 인터넷에 "마레" 검색해서 이것저것 보시면 시간 잘 가요ㅋㅋ', '옛날 얘기 엄청 많아요. 저도 야간 땐 그러고 놀아요']) });

// '마레'로도 실종 기사가 나오게
SEARCH_DB.forEach(r => { if (r.url.includes('20130611-0093')) r.k.push('마레', '마레 어드벤처'); });

// 사내 공지: 밤바다 침입 후기
const _home3 = PT_VIEWS.home;
PT_VIEWS.home = c => {
  _home3(c);
  const tb = c.querySelector('table.list'); if (!tb) return;
  const rows = [...tb.querySelectorAll('tr')]; const after = rows.find(r => /^21[0-1]$/.test((r.cells[0] || {}).textContent || '')) || rows[rows.length - 1];
  const tr = el('tr', {}, `<td>209</td><td><a href="#" style="color:#24406b">[시설관리본부] 외부 커뮤니티 침입 후기 게시 관련 — 야간 관리 강화 요청</a></td><td>시설관리본부</td><td>2018.10.25</td>`);
  tr.querySelector('a').onclick = e => { e.preventDefault(); modal('[시설관리본부] 야간 관리 강화 요청', '온라인 커뮤니티 \'밤바다\'(괴담 게시판)에 마레 어드벤처 무단 침입 후기가 게시되었습니다. (2018.10.24)<br>게시글에 정문·매표소 사진이 포함되어 있어 추가 침입이 우려됩니다.<br><br>· 야간 근무자는 정문(CH-01)과 동쪽 담장(CH-05)을 수시로 확인할 것<br>· 침입자 발견 시 정문 밖으로 퇴거 조치 후 CCTV <b>이상 보고</b><br>· 침입자와 시설 안쪽으로 동행하지 말 것<br><br><span style="color:#7a8696;font-size:12.5px">※ 게시글은 삭제 요청 중입니다.</span>'); };
  after.after(tr);
};

// 4일차: 빨간 경보 뒤 CCTV 화면에 들어오면 1초 뒤 점프스케어
const _cctvJ = PT_VIEWS.cctv;
PT_VIEWS.cctv = c => {
  _cctvJ(c);
  if (S.day === 4 && S.running && cv.mode === 'live' && !S.flags.jump && S.alerted && S.alerted['4:jump']) setTimeout(() => { if (ptView === 'cctv' && $('#scrA') && cv.mode === 'live' && !S.flags.jump) doJump(); }, 1000);
};

/* ---------- 2013년 이전에도 이어진 실종 ---------- */
Object.assign(NEWS, {
  '19960506-0041': { t: '놀이공원 개장 1년… 어린이날 하루 3만 명 몰려', d: '1996.05.06 08:30', b: `개장 1주년을 맞은 ○○군 마레 어드벤처에 어린이날 하루 3만여 명이 몰렸다.\n\n운영사는 "매직 하우스 공연은 회차마다 '행운의 관객'을 뽑는 연출이 인기를 끌면서 하루 세 번 모두 매진됐다"고 밝혔다.\n\n한편 이날 오후 미아 신고가 7건 접수돼 6명은 부모에게 인계됐으나 1명은 저녁까지 찾지 못해 경찰이 수색 중이다.`, small: true },
  '19980817-0213': { t: '여름방학 놀이공원 간 초등생 사흘째 행방 묘연', d: '1998.08.17 10:05', b: `지난 14일 ○○군 마레 어드벤처에 친구들과 놀러 간 초등학생 최모(11)군이 사흘째 귀가하지 않아 경찰이 수색에 나섰다.\n\n함께 간 친구들은 "매직 하우스 공연에서 최군이 무대로 불려 나간 뒤 공연이 끝나고 보이지 않았다"고 진술했다. 운영사는 "공연 출연자는 전용 출구로 안내했다"고 밝혔다.\n\n경찰은 인근 해안가를 중심으로 수색을 이어가고 있다.`, small: true },
  '20040506-0077': { t: '어린이날 놀이공원서 미아 된 7세 여아 끝내 못 찾아', d: '2004.05.08 09:12', b: `어린이날인 지난 5일 ○○군 마레 어드벤처에서 엄마와 떨어진 박모(7)양을 사흘째 찾지 못하고 있다.\n\n박양의 어머니는 "아이가 레미 공연에 뽑혔다며 좋아했는데 공연이 끝나고 출구에서 아무리 기다려도 나오지 않았다"고 말했다.\n\n운영사 측은 "공원 내 CCTV를 확인했으나 박양의 모습은 찍히지 않았다"고 밝혔다.`, small: true },
  '20100723-0150': { t: '"놀이공원 다녀온 뒤 연락 끊겨" 대학생 실종 신고', d: '2010.07.23 16:40', b: `지난 18일 친구들과 ○○군 마레 어드벤처를 찾은 대학생 정모(21)씨의 가족이 실종 신고를 냈다.\n\n정씨는 마지막으로 "매직쇼 행운의 관객 됐다ㅋㅋ"는 메시지를 친구에게 보낸 것으로 확인됐다.\n\n경찰 관계자는 "개인적인 사정으로 연락을 끊었을 가능성도 있다"며 "놀이공원과의 관련성은 확인되지 않았다"고 말했다.`, small: true }
});
SEARCH_DB.push(
  { k: ['마레', '마레 어드벤처', '실종', '미아', '1996', '개장 1년', '행운의 관객'], url: 'www.haeannews.co.kr/news/19960506-0041', t: '놀이공원 개장 1년… 어린이날 하루 3만 명 몰려 - 해안일보', d: '…한편 이날 오후 미아 신고가 7건 접수돼 6명은 부모에게 인계됐으나 1명은…', dt: '1996.05.06' },
  { k: ['마레', '마레 어드벤처', '실종', '초등생', '1998', '행방', '매직 하우스'], url: 'www.haeannews.co.kr/news/19980817-0213', t: '여름방학 놀이공원 간 초등생 사흘째 행방 묘연 - 해안일보', d: '"매직 하우스 공연에서 무대로 불려 나간 뒤 보이지 않았다"…', dt: '1998.08.17' },
  { k: ['마레', '마레 어드벤처', '실종', '미아', '어린이날', '2004', '레미 공연'], url: 'www.haeannews.co.kr/news/20040506-0077', t: '어린이날 놀이공원서 미아 된 7세 여아 끝내 못 찾아 - 해안일보', d: '"레미 공연에 뽑혔다며 좋아했는데 출구에서 아무리 기다려도…"', dt: '2004.05.08' },
  { k: ['마레', '마레 어드벤처', '실종', '대학생', '2010', '행운의 관객', '연락 두절'], url: 'www.haeannews.co.kr/news/20100723-0150', t: '"놀이공원 다녀온 뒤 연락 끊겨" 대학생 실종 신고 - 해안일보', d: '마지막 메시지 "매직쇼 행운의 관객 됐다ㅋㅋ"…', dt: '2010.07.23' },
  { k: ['마레', '마레 어드벤처', '행운의 관객', '매직쇼', '매직 하우스', '레미 공연', '추억', '전학'], url: 'bamboard.net/horror/31022', t: '어릴 때 마레 어드벤처 매직쇼 행운의 관객 됐던 친구 - 밤바다 괴담 게시판', d: '초등학교 때 친구가 행운의 관객으로 뽑혔는데 그다음 주부터 학교에 안 나왔음…', dt: '2012.09.03' }
);
SITES['bamboard.net'] = (prev => (p, path) => {
  if (!path.startsWith('/horror/31022')) return prev(p, path);
  p.innerHTML = `<div style="background:#1d1f24;color:#ddd;min-height:100%"><div style="padding:12px 20px;font-weight:700;color:#fff;border-bottom:1px solid #333">밤바다 <span style="font-weight:400;font-size:12px;color:#888">괴담 게시판</span></div><div class="sel" style="max-width:720px;margin:0 auto;padding:18px 20px 40px;font-size:14.5px;line-height:1.95">
<h2 style="font-size:19px;color:#fff;margin-bottom:4px">어릴 때 마레 어드벤처 매직쇼 행운의 관객 됐던 친구</h2><div style="font-size:12px;color:#888;margin-bottom:16px">90년대생 · 2012.09.03 · 조회 3,904</div>
<p>초등학교 3학년 때(2000년쯤) 반 친구가 마레 어드벤처 매직쇼에서 행운의 관객으로 뽑혔다고 엄청 자랑했었음.<br>무대 위 큰 모자 속으로 들어가면 레미가 선물 준다고.</p><p>근데 그다음 주부터 학교에 안 나옴. 선생님은 전학 갔다고만 했고.<br>그 친구네 엄마가 한동안 학교 앞에 서 있었던 기억이 남.</p><p>나만 이런 기억 있나? 다른 학교에도 비슷한 얘기 있다던데</p>
<div style="border-top:1px solid #333;margin-top:20px;padding-top:10px;font-size:13px">${[['ㅇㅇ', '우리 학교도 있었음 걔도 전학 갔다고 함'], ['레미팬', '행운의 관객 됐던 사람 나 맞는데 멀쩡히 살아있음ㅋㅋ 모자 속에 들어가서 미끄럼틀 타고 뒷문으로 나옴'], ['ㄴㄴ', '@레미팬 미끄럼틀 같이 탄 사람은 있었음?'], ['레미팬', '…아니 나 혼자였음. 근데 미끄럼틀 밑에서 누가 이름 부르는 소리는 들었던 것 같음'], ['90년대생', '그 친구 이름 아직 기억함. 검색해도 안 나와']].map(c => `<div style="padding:7px 0;border-bottom:1px dashed #333"><b style="font-weight:500;color:#9ab">${c[0]}</b><br>${c[1]}</div>`).join('')}</div></div></div>`;
  return '어릴 때 마레 어드벤처 매직쇼 행운의 관객 됐던 친구 - 밤바다';
})(SITES['bamboard.net']);
RECORDS.push(
  { id: 'old96', t: '해안일보 · 1996 개장 1년 · 미아 신고', u: 'www.haeannews.co.kr/news/19960506-0041', m: u => u.includes('news/19960506') },
  { id: 'old98', t: '해안일보 · 1998 초등생 행방 묘연', u: 'www.haeannews.co.kr/news/19980817-0213', m: u => u.includes('news/19980817') },
  { id: 'old04', t: '해안일보 · 2004 어린이날 미아', u: 'www.haeannews.co.kr/news/20040506-0077', m: u => u.includes('news/20040506') },
  { id: 'old10', t: '해안일보 · 2010 대학생 실종', u: 'www.haeannews.co.kr/news/20100723-0150', m: u => u.includes('news/20100723') },
  { id: 'old12', t: '밤바다 · 행운의 관객 됐던 친구', u: 'bamboard.net/horror/31022', m: u => u.startsWith('bamboard.net/horror/31022') }
);
CLUES.push({ id: 'old', c: () => ['old96', 'old98', 'old04', 'old10', 'old12'].filter(k => S.visited[k]).length >= 2, t: '실종은 2013년만이 아니다. 1996·1998·2004·2010… 사라진 사람들은 하나같이 매직 하우스 공연의 "행운의 관객"이었다.' });

/* ---------- 밤바다: 게시판 글 전부 열리게 (같은 모양으로) ---------- */
const BB_POSTS = {
  '48190': { b: '괴담 게시판 > 체험담', t: '할머니 댁 다락방에서 들리던 소리', a: '청어', d: '2018.10.23 01:12', v: '842', r: '12', body: `어릴 때 방학마다 시골 할머니 댁에 갔음. 안방 천장 위에 다락방이 있었는데, 할머니가 거긴 절대 올라가지 말라고 했음.\n\n밤에 누워 있으면 천장에서 구슬 굴러가는 소리가 남. 또르르르… 멈췄다가 또 또르르.\n할머니한테 물어보면 "쥐다, 자라" 하고 끝.\n\n중학생 때 할머니 돌아가시고 집 정리하러 갔다가 처음으로 다락에 올라가 봤음.\n먼지 쌓인 바닥 한가운데 구슬 하나 없었음. 대신 바닥에 작은 손바닥 자국이 잔뜩 찍혀 있었는데, 먼지 위에 찍힌 거라 최근 거였음.\n\n그 집 지금은 비어 있음.`, c: [['ㅇㅇ', '마지막 줄 왜 무섭냐'], ['시골쥐', '쥐 맞는 듯… 이라고 하기엔 손바닥이네'], ['청어', '아빠한테 얘기했더니 아빠 어릴 때도 그 소리 들었대요'], ['밤바다지기', '체험담 탭으로 옮겼습니다']] },
  '48177': { b: '괴담 게시판 > 펌', t: '[펌] 새벽 3시에 엘리베이터 버튼 누르면 안 되는 이유', a: 'ㅇㅇ', d: '2018.10.22 03:03', v: '5,120', r: '44', body: `출처: 옛날 괴담 카페 (원작자 모름)\n\n새벽 3시쯤 혼자 엘리베이터를 탔을 때 아무도 누르지 않은 층 버튼에 불이 들어와 있으면, 그 층에서 문이 열려도 절대 내리지 말 것.\n문이 열렸는데 복도에 아무도 없으면 그냥 '닫힘'을 누르면 된다.\n\n문제는 복도에 누가 서 있을 때다.\n그 사람이 "올라가요?" 하고 물어보면 대답하지 말 것.\n대답하면, 그다음부터는 그 사람이 내 층 버튼을 누른다.\n\n※ 작성자 추가: 이거 읽고 나서 저희 아파트 엘베 11층 버튼이 자꾸 혼자 켜지는데 우리 아파트는 10층까지밖에 없음`, c: [['무서운거못봄', '마지막 추가 뭐임 장난이죠?'], ['ㅇㅇ', '@무서운거못봄 펌글이라 저도 몰라요'], ['엘베수리기사', '버튼 접점 불량이면 혼자 켜지기도 함. 근데 없는 층은 좀…'], ['새벽형인간', '3시에 읽어서 망함']] },
  '48102': { b: '괴담 게시판 > 체험담', t: '군대 초소 근무 설 때 겪은 일', a: '예비역병장', d: '2018.10.20 23:40', v: '2,310', r: '27', body: `GOP 아니고 그냥 후방 부대 탄약고 초소였음.\n새벽 2~4시 근무가 제일 싫었는데, 그 시간만 되면 무전기에서 "근무 이상 무" 소리가 한 번씩 더 들림. 우리 근무 교대 보고 시간도 아닌데.\n\n선임이 그건 대답하지 말라고 했음. 예전에 그 초소에서 근무하다 사고 난 사람이 아직도 보고하는 거라고. 대답하면 "교대하겠습니다" 하고 걸어온다고.\n\n당연히 개소리라고 생각했는데 전역 한 달 남기고 혼자 근무 서다가 무심코 "이상 무" 대답해 버림.\n그날 4시 교대 시간에 교대자가 왔는데, 걸어오는 발소리가 두 사람이었음.\n\n교대자는 혼자 왔다고 함.`, c: [['초소근무자', '저도 지금 야간 초소 근무 중인데 이거 왜 지금 읽었지'], ['예비역병장', '@초소근무자 대답만 하지 마세요ㅋㅋ'], ['ㅁㅁ', '발소리 두 사람에서 소름'], ['군필', '어느 부대인지 대충 앎… 거기 원래 말 많았음']] },
  '48066': { b: '괴담 게시판 > 흉가/폐허 후기', t: '폐교 탐방 후기 (사진 많음)', a: '폐허러버', d: '2018.10.18 19:22', v: '1,077', r: '19', body: `전라도 쪽 폐교 다녀왔음. 2002년에 폐교된 초등학교.\n사진 많은데 용량 때문에 원본은 블로그에 올림 (블로그 주소는 쪽지로)\n\n· 운동장은 잡초가 허리까지 옴. 철봉이랑 그네 틀만 남아 있음\n· 교실 칠판에 마지막 수업 날짜가 그대로 적혀 있음 "2002. 2. 19 (화)"\n· 2층 끝 교실 사물함에 이름표가 하나만 붙어 있었음. 나머진 다 떼어졌는데\n· 음악실 피아노 건반 하나 눌러 봤는데 소리 남. 18년 된 피아노가\n\n별일은 없었는데, 나와서 차 타려는데 같이 간 친구가 "아까 2층 창문에서 누가 손 흔들던데 너 봤어?" 이럼.\n못 봤음. 사진 다시 보니 2층 창문은 전부 판자로 막혀 있었음.`, c: [['폐허 수집가', '저도 비슷한 데 다녀왔는데 칠판 날짜는 진짜 소름 돋더라고요'], ['ㅇㅇ', '판자로 막힌 창문에서 손 흔듦… 이게 제일 무섭네'], ['폐허러버', '@폐허 수집가 오 블로그 잘 보고 있어요! 다음엔 바닷가 놀이공원 가신다고 하셨죠?'], ['폐허 수집가', '@폐허러버 네 마레 어드벤처요. 낮에만 가려고요ㅋㅋ']] },
  '48390': { from: 4, b: '괴담 게시판 > 체험담', t: '마레 어드벤처 정문 초소에 진짜 사람 있음', a: '새벽배송기사', d: '2018.11.16 04:51', v: '512', r: '9', body: `배송 때문에 새벽에 그 앞 지나가는데 초소에 불 켜져 있고 누가 앉아서 모니터 보고 있었음.\n경비 새로 뽑았나 봄.\n\n근데 웃긴 게 개찰구 쪽에도 사람이 줄 서 있었음. 한 서너 명?\n차 세우고 다시 보니까 아무도 없었고 개찰구만 돌아가고 있었음.\n\n경비 아저씨는 모니터만 보고 있던데 저거 보이긴 하는 건가`, c: [['ㅁㅁ', '저번 담력훈련 글 거기네'], ['폐허 수집가', '거기 줄 서 있던 사람들 혹시 머리띠 하고 있었음?'], ['새벽배송기사', '@폐허 수집가 애 하나가 토끼 귀 같은 거 하고 있었던 것 같기도…'], ['ㅇㅇ', '경비한테 알려줘라']] },
  '31022': { b: '괴담 게시판 > 체험담', t: '어릴 때 마레 어드벤처 매직쇼 행운의 관객 됐던 친구', a: '90년대생', d: '2012.09.03 22:14', v: '3,904', r: '58', body: `초등학교 3학년 때(2000년쯤) 반 친구가 마레 어드벤처 매직쇼에서 행운의 관객으로 뽑혔다고 엄청 자랑했었음.\n무대 위 큰 모자 속으로 들어가면 레미가 선물 준다고.\n\n근데 그다음 주부터 학교에 안 나옴. 선생님은 전학 갔다고만 했고.\n그 친구네 엄마가 한동안 학교 앞에 서 있었던 기억이 남.\n\n나만 이런 기억 있나? 다른 학교에도 비슷한 얘기 있다던데`, c: [['ㅇㅇ', '우리 학교도 있었음 걔도 전학 갔다고 함'], ['레미팬', '행운의 관객 됐던 사람 나 맞는데 멀쩡히 살아있음ㅋㅋ 모자 속에 들어가서 미끄럼틀 타고 뒷문으로 나옴'], ['ㄴㄴ', '@레미팬 미끄럼틀 같이 탄 사람은 있었음?'], ['레미팬', '…아니 나 혼자였음. 근데 미끄럼틀 밑에서 누가 이름 부르는 소리는 들었던 것 같음'], ['90년대생', '그 친구 이름 아직 기억함. 검색해도 안 나와']] },
  '30117': { board: 'free', b: '자유게시판 > 사람을 찾습니다', t: '[사람을 찾습니다] 김재은 (2013년 당시 16세)', a: '재은오빠', d: '2013.07.02 01:20', v: '2,481', r: '96', body: `2013년 5월 5일 어린이날, 친구들과 마레 어드벤처에 간다고 나간 뒤 연락이 끊긴 제 동생을 찾습니다.\n\n· 김재은 / 여 / 16세 / 158cm\n· 마지막 연락: 5월 5일 오후 1시 50분 "나 매직쇼 뽑혔어ㅋㅋ"\n· 같이 간 친구는 먼저 나왔다고 합니다.\n\n경찰은 화재와 관계없다고 합니다. 그날 오후 그곳에서 동생을 보신 분, 아주 작은 거라도 좋으니 연락 부탁드립니다.`, c: [['ㅇㅇ', '꼭 찾으시길 바랍니다'], ['지나가던', '매직쇼 뽑혔으면 행운의 관객 말하는 건가요? 저도 그날 2시 공연 봤는데 여자애 한 명 모자 들어가는 거 봤어요'], ['재은오빠', '혹시 나오는 것도 보셨나요?']] }
};
const _bbPrev = SITES['bamboard.net'];
SITES['bamboard.net'] = (p, path) => {
  const head = `<div style="background:#0f1a2a;color:#cfd8e3;padding:12px 18px;display:flex;align-items:baseline;gap:12px"><a href="#" data-bb="" style="font-size:17px;color:#fff;font-weight:700;text-decoration:none">밤바다</a><span style="font-size:12.5px;color:#8ea2ba">괴담 · 체험담 · 흉가/폐허 후기</span></div>`;
  const bind = () => p.querySelectorAll('[data-bb]').forEach(a => a.onclick = e => { e.preventDefault(); nav('bamboard.net' + (a.dataset.bb ? '/' + a.dataset.bb : '')); });
  const m = path.match(/^\/(horror|free)\/(\d+)/);
  if (m && m[2] !== '48213') {
    const P = BB_POSTS[m[2]];
    if (!P || (P.from && S.day < P.from)) { p.innerHTML = head + `<div style="padding:40px;text-align:center;color:#777">삭제되었거나 존재하지 않는 게시물입니다.</div>`; bind(); return '밤바다'; }
    p.innerHTML = head + `<div class="sel" style="max-width:760px;margin:0 auto;padding:18px 18px 40px;font-size:14px;line-height:1.95;color:#222">
<div style="font-size:12px;color:#6a7d93">${P.b}</div>
<h2 style="font-size:19px;font-weight:500;margin:6px 0 4px">${P.t}</h2>
<div style="font-size:12px;color:#888;border-bottom:1px solid #e3e7ec;padding-bottom:10px;margin-bottom:16px">${P.a} · ${P.d} · 조회 ${P.v} · 추천 ${P.r}</div>
<div style="white-space:pre-wrap">${P.body}</div>
<div style="border-top:1px solid #e3e7ec;margin-top:26px;padding-top:12px;font-size:13px;line-height:1.8"><div style="font-weight:500;margin-bottom:8px">댓글 ${P.c.length}</div>${P.c.map(c => `<div style="padding:7px 0;border-bottom:1px dashed #e3e7ec"><b style="font-weight:500;color:#2a4a74">${c[0]}</b><br>${c[1]}</div>`).join('')}</div>
<div style="margin-top:16px"><a href="#" data-bb="" style="color:#24406b;font-size:13px">← 목록</a></div></div>`;
    bind(); return P.t + ' - 밤바다';
  }
  if (m) return _bbPrev(p, path);
  // 목록
  const list = [['48390', '마레 어드벤처 정문 초소에 진짜 사람 있음', '새벽배송기사', '11.16', 4], ['48213', '마레 어드벤처 담력훈련 후기 (실화)', '밤산책러', '10.24'], ['48190', '할머니 댁 다락방에서 들리던 소리', '청어', '10.23'], ['48177', '[펌] 새벽 3시에 엘리베이터 버튼 누르면 안 되는 이유', 'ㅇㅇ', '10.22'], ['48102', '군대 초소 근무 설 때 겪은 일', '예비역병장', '10.20'], ['48066', '폐교 탐방 후기 (사진 많음)', '폐허러버', '10.18']].filter(r => !r[4] || S.day >= r[4]);
  p.innerHTML = head + `<div style="max-width:760px;margin:0 auto;padding:16px"><div style="font-size:13px;color:#6a7d93;margin-bottom:8px">괴담 게시판</div><table style="width:100%;border-collapse:collapse;font-size:13px">${list.map(r => `<tr style="border-bottom:1px solid #e6eaef"><td style="padding:9px 6px;color:#999;width:56px">${r[0]}</td><td style="padding:9px 6px"><a href="#" data-bb="horror/${r[0]}" style="color:#222;text-decoration:none">${r[1]}</a></td><td style="padding:9px 6px;color:#666;width:90px">${r[2]}</td><td style="padding:9px 6px;color:#999;width:50px">${r[3]}</td></tr>`).join('')}</table></div>`;
  bind(); markVisited(p, 'bamboard.net');
  return '밤바다 괴담 게시판';
};

/* ---------- 엔딩을 놓쳤을 때: 다시 보기 · 새로고침 중 끊긴 엔딩 이어 보기 ---------- */
const _endingCard2 = endingCard;
endingCard = function (html) { S.endHtml = html; save(); _endingCard2(html); };
function replayEnding() {
  if (S.endHtml) { _endingCard2(S.endHtml); return; }
  if (S.ending === 'B') endingB(); else endingA();
}
window.replayEnding = replayEnding;
// 첫 화면에 '엔딩 다시 보기'
(function () {
  if (!(S.flags && (S.flags.endShown || S.flags.cardIn))) return;
  const g = $('#bGo'); if (!g) return;
  const b = el('button', { class: 'go', id: 'bEnd', style: 'margin-top:2px' }, '엔딩 다시 보기');
  b.onclick = () => { $('#bGo').click(); const iv = setInterval(() => { if (!$('#desk').classList.contains('hidden')) { clearInterval(iv); setTimeout(replayEnding, 800); } }, 300); };
  g.after(b);
})();
// 출입카드까지 입력했는데 엔딩 전에 창이 닫혔다면, 다시 들어왔을 때 엔딩을 이어서 보여 준다
setTimeout(() => {
  if (!(S.flags && S.flags.cardIn && !S.flags.endShown && S.ending)) return;
  const iv = setInterval(() => { if (!$('#desk').classList.contains('hidden')) { clearInterval(iv); setTimeout(() => S.ending === 'B' ? endingB() : endingA(), 1500); } }, 500);
}, 1000);
