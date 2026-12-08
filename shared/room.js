// The party kit. A game supplies its rules and two views (big screen, phone); this file does the rest:
// landing page, lobby, QR join, realtime, private views, timers, pause, saves, host takeover and rejoin.
// See docs/game-kit.md for the contract a game module follows.
import { connect, mode, dbOn, saveRoom, loadRoom, roomExists } from './net.js';
import { newKeys, sharedKey, seal, unseal, sameKey } from './seal.js';
import { morph } from './dom.js';
import { esc, rid, COLORS, newCode, cleanCode, plural } from './util.js';
import qrcode from '../vendor/qrcode.mjs';

const q = new URLSearchParams(location.search);
const HEART = 2500;      // host re-sends state at least this often
const ONLINE = 12000;    // a phone that hasn't said hi for this long shows as away
const GONE = 12000;      // a phone that hasn't heard the host for this long shows "Waiting for the big screen"
const LISTEN = 3000;     // a new host screen listens this long for another screen already running the game
const BRIEF = 30000;     // host back within this: carry straight on. Longer: come back paused.
const $ = id => document.getElementById(id);
const local = () => mode() === 'local' && q.has('local');

export function toast(t) { const box = $('toasts'); if (!box) return; const el = document.createElement('div'); el.textContent = t; box.prepend(el); while (box.children.length > 3) box.lastChild.remove(); setTimeout(() => el.remove(), 4200) }
function go(params) { const u = new URL(location.href); u.search = ''; u.hash = ''; for (const k in params) u.searchParams.set(k, params[k]); if (local()) u.searchParams.set('local', ''); location.href = u.toString().replace(/=(&|$)/g, '$1') }
function pageURL(params) { const u = new URL(location.href); u.search = ''; u.hash = ''; for (const k in params) u.searchParams.set(k, params[k]); if (local()) u.searchParams.set('local', ''); return u.toString().replace(/=(&|$)/g, '$1') }
function myId() { if (q.get('pid')) return q.get('pid'); let id = localStorage.getItem('nh-pid'); if (!id) { id = 'p' + rid(); localStorage.setItem('nh-pid', id) } return id }
const myName = () => q.get('name') || localStorage.getItem('nh-name') || '';
const localNote = () => mode() === 'local' ? `<div class="kbanner">Local test mode: only tabs in this browser can join.</div>` : '';
// Keeps full speed in a hidden tab (browsers slow page timers there, not worker timers).
function beat(ms, fn) {
  try { const w = new Worker(URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${ms})`], { type: 'text/javascript' }))); w.onmessage = fn; return () => w.terminate() }
  catch (e) { const t = setInterval(fn, ms); return () => clearInterval(t) }
}
function applyTheme(game) {
  const t = game.theme || {}, r = document.documentElement.style;
  for (const [k, v] of Object.entries({ bg: t.bg, ink: t.ink, mut: t.mut, pan: t.pan, line: t.line, acc: t.acc, 'acc-ink': t.accInk, 'acc2': t.acc2, display: t.font })) if (v) r.setProperty('--' + k, v);
  if (game.css) { const s = document.createElement('style'); s.textContent = game.css; document.head.appendChild(s) }
  document.title = game.name + ' · Team Games';
}
const rulesHTML = game => game.rules && game.rules.length ? `<ol class="krules">${game.rules.map(r => `<li>${r}</li>`).join('')}</ol>` : '';
const left = t => !t ? null : Math.max(0, Math.ceil((t.paused ? t.left : t.end - Date.now()) / 1000));
const clock = s => s == null ? '' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function runRoom(game) {
  applyTheme(game);
  const app = $('app');
  if (q.get('host')) runHost(game, app, cleanCode(q.get('host')));
  else if (q.get('play')) runPhone(game, app, cleanCode(q.get('play')));
  else landing(game, app);
}

// ---------------------------------------------------------------- landing page
function savedHost(game) { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (!k.startsWith('tg-host-')) continue; try { const s = JSON.parse(localStorage.getItem(k)); if (!s || Date.now() - s.at > 48 * 3600e3) { localStorage.removeItem(k); i--; continue } if (s.R && s.R.game === game.id && Date.now() - s.at < 6 * 3600e3) out.push(s) } catch (e) { } } return out.sort((a, b) => b.at - a.at) }
function landing(game, app) {
  const code = cleanCode(q.get('join'));
  const resumes = savedHost(game);
  app.innerHTML = `${localNote()}<header class="khero"><a class="kback" href="../../${local() ? '?local' : ''}">← All games</a><h1>${esc(game.name)}</h1><p>${esc(game.tagline || '')}</p><p class="mut">${esc(game.players || `${game.min} to ${game.max} players`)}${game.time ? ' · ' + esc(game.time) : ''}</p></header>
  <main class="kland">
    <form class="kpanel" id="joinForm"><h2>Join a game</h2><p class="mut">Use the 4 letter code on the big screen.</p>
      <label class="kfield">Game code<input class="kcode" id="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(code)}" required></label>
      <label class="kfield">Your name<input id="name" maxlength="16" autocomplete="nickname" value="${esc(myName())}" required></label>
      <button class="go big wide">Join</button></form>
    ${code ? '' : `<section class="kpanel"><h2>Host on the big screen</h2><p class="mut">Open this on the laptop everyone can see (or share this window in Zoom). Players join on their phones.</p>
      <button class="go big wide" id="hostBtn" type="button">Host a new game</button>
      ${resumes.map(s => `<button class="wide" data-resume="${esc(s.R.code)}" type="button" style="margin-top:8px">Resume game ${esc(s.R.code)}</button>`).join('')}
      ${dbOn() ? `<details class="mut" style="margin-top:12px"><summary>Move a game here from another computer</summary><form id="moveForm"><p>Enter the game code and its host PIN. The PIN is in the Host menu on the screen running it.</p><div class="krow"><label class="kfield">Game code<input class="kcode" id="mvcode" maxlength="4" autocomplete="off" required></label><label class="kfield">Host PIN<input class="kcode" id="mvpin" maxlength="4" inputmode="numeric" autocomplete="off" required></label></div><button class="go wide">Move it here</button></form></details>` : ''}
      ${game.demo !== false ? `<p style="margin-top:14px"><a href="demo.html">Try the solo practice demo</a></p>` : ''}</section>`}
    <section class="kpanel krulesbox"><h2>How to play</h2>${rulesHTML(game)}</section>
  </main>`;
  $(code ? 'name' : 'code').focus();
  $('joinForm').addEventListener('submit', e => { e.preventDefault(); const c = cleanCode($('code').value), n = $('name').value.trim(); if (c.length !== 4 || !n) return; localStorage.setItem('nh-name', n); go({ play: c }) });
  const hb = $('hostBtn'); if (hb) hb.addEventListener('click', async () => { hb.disabled = true; let c = newCode(); for (let i = 0; i < 5 && dbOn(); i++) { if (!await roomExists(c, 2500).catch(() => false)) break; c = newCode() } go({ host: c }) });
  app.querySelectorAll('[data-resume]').forEach(b => b.addEventListener('click', () => go({ host: b.dataset.resume })));
  const mf = $('moveForm'); if (mf) mf.addEventListener('submit', e => { e.preventDefault(); const c = cleanCode($('mvcode').value), pn = $('mvpin').value.trim(); if (c.length !== 4 || !pn) return; sessionStorage.setItem('tg-pin-' + c, pn); go({ host: c }) });
}

// ---------------------------------------------------------------- big screen (host)
async function runHost(game, app, code) {
  const hid = rid(), saveKey = 'tg-host-' + code;
  document.body.classList.add('khost');
  let R = null, lease = 0, seenLease = 0, active = false, net = null, status = 'connecting', other = null;
  let dirty = true, lastSent = 0, sending = false, lastSaved = -1, lastSaveAt = 0, dbSeq = -1, dbAt = 0, dbBusy = false, stopClock = () => { };
  let menu = false, flushWait = null, endSure = false;
  const keys = {};          // pid -> AES key (derived lazily)
  const bump = () => { R.seq++; dirty = true };

  // ---- pick the game back up
  let saved = null;
  try { const s = JSON.parse(localStorage.getItem(saveKey) || 'null'); if (s && s.R && s.R.game === game.id) saved = s } catch (e) { }
  app.innerHTML = `${localNote()}<div class="kwait"><p class="mut">Starting game ${esc(code)}…</p></div>`;
  net = await connect('tg-' + code, onMsg, s => { status = s; paint() }, { worker: true });
  // Ask, then listen, for another screen already running this game before taking charge.
  net.send({ t: 'who' }); setTimeout(() => net.send({ t: 'who' }), 1200);
  await new Promise(r => setTimeout(r, LISTEN));
  if (other) { overlay('busy'); return }
  const pin = sessionStorage.getItem('tg-pin-' + code);
  if (!saved && pin && dbOn()) { const r = await loadRoom(code, pin, 5000).catch(() => null); if (r && r.state && r.state.game === game.id) saved = { R: r.state, lease: +r.lease || 0, at: Date.now() - (+r.age_ms || 0) }; else { toast('Could not find that game with that PIN.') } }
  if (saved) { R = saved.R; seenLease = Math.max(seenLease, saved.lease || 0); restoreClock(Date.now() - saved.at > BRIEF, saved.at) }
  else R = await newRoom();
  start();

  async function newRoom() {
    return { v: 1, code, game: game.id, pin: String(Math.floor(1000 + Math.random() * 9000)), hk: await newKeys(), phase: 'lobby', players: [], opts: Object.fromEntries((game.options || []).map(o => [o.key, o.def ?? o.choices[0][0]])), S: null, t: null, paused: false, seq: 1, n: {} };
  }
  function restoreClock(pause, at) {
    R.players.forEach(p => p.seen = Date.now());
    if (R.t && !R.t.paused) { if (pause) { R.t = { paused: true, left: Math.max(0, R.t.end - at), total: R.t.total } } }
    if (pause && R.phase === 'play' && !R.paused) { R.paused = true; if (R.t && !R.t.paused) R.t = { paused: true, left: Math.max(0, R.t.end - Date.now()), total: R.t.total } }
  }
  function start() {
    if (active) return;
    lease = Math.max(Date.now(), seenLease + 1); active = true; other = null; R.code = code;
    sessionStorage.removeItem('tg-pin-' + code);
    buildShell(); bump(); paint();
    stopClock = beat(250, loop);
  }
  function standDown() { if (!active) return; active = false; stopClock(); overlay('moved') }

  // ---- the rules engine, called with a context object
  function ctx() {
    const now = Date.now(), players = R.players.filter(p => p.in).map(p => ({ id: p.id, name: p.name, color: p.color }));
    return {
      now, rand: Math.random, players, byId: Object.fromEntries(players.map(p => [p.id, p])), opts: R.opts,
      timer(sec) { R.t = R.paused ? { paused: true, left: sec * 1000, total: sec * 1000 } : { end: now + sec * 1000, total: sec * 1000 } },
      stopTimer() { R.t = null },
      left() { return left(R.t) },
    };
  }
  function safe(fn) { try { return fn() } catch (e) { console.error(e); toast('Something went wrong with that move. The game carries on.') } }
  function loop() {
    if (!active) return;
    const now = Date.now();
    if (R.phase === 'play' && R.S && !R.paused) {
      if (R.t && !R.t.paused && now >= R.t.end) { R.t = null; safe(() => game.timeout && game.timeout(R.S, ctx())); bump() }
      if (game.tick && safe(() => game.tick(R.S, ctx()))) bump();
    }
    // Who's online changes the lobby and the player strip.
    const on = R.players.map(p => now - (p.seen || 0) < ONLINE ? 1 : 0).join('');
    if (on !== loop.on) { loop.on = on; dirty = true }
    paint(); send(); save();
  }

  // ---- network
  function pubView(now) {
    const c = R.S ? ctx() : null;
    return {
      phase: R.phase, paused: R.paused, opts: R.opts,
      players: R.players.map(p => ({ id: p.id, name: p.name, color: p.color, on: now - (p.seen || 0) < ONLINE, in: !!p.in })),
      t: R.t ? { left: R.t.paused ? R.t.left : Math.max(0, R.t.end - now), total: R.t.total } : null,
      view: R.phase === 'play' && R.S ? safe(() => game.view(R.S, c)) : null,
    };
  }
  async function keyFor(p) { if (!p.pk) return null; if (!keys[p.id] || keys[p.id].x !== p.pk.x) keys[p.id] = { x: p.pk.x, k: await sharedKey(R.hk.priv, p.pk) }; return keys[p.id].k }
  async function send() {
    if (!net || !active || sending) return;
    const now = Date.now();
    if (!dirty && now - lastSent < HEART) return;
    sending = true; dirty = false; lastSent = now;
    try {
      const pub = pubView(now), box = {};
      if (R.phase === 'play' && R.S && game.mine) {
        const c = ctx();
        for (const p of R.players) if (p.in) { const m = safe(() => game.mine(R.S, p.id, c)); if (m !== undefined) { const k = await keyFor(p).catch(() => null); if (k) box[p.id] = await seal(k, m) } }
      }
      net.send({ t: 's', g: game.id, code, hid, lease, seq: R.seq, pub, hk: R.hk.pub, box });
    } catch (e) { console.error(e) } finally { sending = false }
  }
  function save(force) {
    if (!active || !R) return;
    const now = Date.now();
    if (force || R.seq !== lastSaved || now - lastSaveAt > 5000) { lastSaved = R.seq; lastSaveAt = now; try { localStorage.setItem(saveKey, JSON.stringify({ at: now, lease, R })) } catch (e) { } }
    if (dbOn() && (force || (!dbBusy && R.seq !== dbSeq && now - dbAt > 3000))) return saveDb();
  }
  function saveDb(keepalive) {
    dbBusy = true; dbAt = Date.now(); const s = R.seq;
    return saveRoom(code, R.pin, R, lease, keepalive).then(r => { if (r === 'ok') dbSeq = s; else if (r === 'stale') standDown() }).catch(() => { }).finally(() => { dbBusy = false });
  }
  addEventListener('pagehide', () => { if (!active) return; try { localStorage.setItem(saveKey, JSON.stringify({ at: Date.now(), lease, R })) } catch (e) { } if (dbOn() && R.seq !== dbSeq) saveRoom(code, R.pin, R, lease, true).catch(() => { }) });

  async function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 's' && m.code === code && m.hid !== hid) {
      seenLease = Math.max(seenLease, m.lease || 0);
      // Only a screen running this same room (same host key, so it came in with the PIN or this browser's save) can take over.
      if (active) { if ((m.lease || 0) > lease && m.hk && m.hk.x === R.hk.pub.x) standDown() } else if (!other) other = m.hid;
      return;
    }
    if (m.t === 'flush') { if (!active) return; const ok = String(m.pin) === String(R.pin); if (ok) { save(true); if (dbOn()) await saveDb(); } net.send({ t: 'flushed', to: m.hid, ok, lease }); return }
    if (m.t === 'flushed' && m.to === hid) { if (flushWait) flushWait(m); return }
    if (!active || !R) return;
    if (m.t === 'who') { dirty = true; return }
    if (m.t === 'hi' && m.pid && m.pk) return onHi(m);
    if (m.t === 'a' && m.pid && m.box) {
      const p = R.players.find(x => x.id === m.pid); if (!p) { net.send({ t: 'no', to: m.pid, why: 'gone' }); return }
      let msg; try { msg = await unseal(await keyFor(p), m.box) } catch (e) { return }
      if (!msg || !(msg.n > (R.n[p.id] || 0))) return;
      R.n[p.id] = msg.n; p.seen = Date.now();
      handle(p, msg.a || {});
    }
  }
  function onHi(m) {
    const now = Date.now();
    let p = R.players.find(x => x.id === m.pid);
    const name = String(m.name || '').trim().slice(0, 16) || 'Player';
    if (p) {
      if (!sameKey(p.pk, m.pk)) { net.send({ t: 'no', to: m.pid, why: 'seat' }); return }
      const back = now - (p.seen || 0) >= ONLINE; p.seen = now;
      if (name !== p.name && R.phase === 'lobby') { p.name = name; bump() } else if (back) dirty = true;
      return;
    }
    if (R.phase === 'lobby' && R.players.length >= (game.max || 12)) { net.send({ t: 'no', to: m.pid, why: 'full' }); return }
    if (R.players.length >= 24) { net.send({ t: 'no', to: m.pid, why: 'full' }); return }
    const used = new Set(R.players.map(x => x.color));
    p = { id: m.pid, name, color: COLORS.find(c => !used.has(c)) || COLORS[R.players.length % COLORS.length], pk: m.pk, seen: now, in: false };
    R.players.push(p); bump();
    if (R.phase === 'play' && R.S && game.join && game.lateJoin) { const ok = safe(() => game.join(R.S, { id: p.id, name: p.name, color: p.color }, ctx())); if (ok !== false) p.in = true }
    toast(`${p.name} joined`);
  }
  function handle(p, a) {
    if (a.type === '_name') { const n = String(a.name || '').trim().slice(0, 16); if (n && R.phase === 'lobby') { p.name = n; bump() } return }
    if (R.phase !== 'play' || !R.S || R.paused || !p.in) return;
    safe(() => game.act(R.S, p.id, a, ctx())); bump();
  }
  // ---- host's own controls
  function hostDo(a) {
    const now = Date.now();
    if (a === 'start' || a === 'again') {
      const on = R.players.filter(p => now - (p.seen || 0) < ONLINE);
      if (on.length < (game.min || 1)) { toast(`You need at least ${plural(game.min, 'player')} on their phones.`); return }
      R.players.forEach(p => p.in = on.includes(p));
      R.t = null; R.paused = false;
      R.S = safe(() => game.setup(on.map(p => ({ id: p.id, name: p.name, color: p.color })), R.opts, ctx()));
      if (!R.S) { R.phase = 'lobby'; return }
      R.phase = 'play'; menu = false; bump(); return;
    }
    if (a === 'lobby') { R.phase = 'lobby'; R.S = null; R.t = null; R.paused = false; R.players.forEach(p => p.in = false); menu = false; bump(); return }
    if (a === 'pause' && R.phase === 'play') { R.paused = true; if (R.t && !R.t.paused) R.t = { paused: true, left: Math.max(0, R.t.end - now), total: R.t.total }; bump(); return }
    if (a === 'resume') { R.paused = false; if (R.t && R.t.paused) R.t = { end: now + R.t.left, total: R.t.total }; bump(); return }
    if (a === 'add' && R.t) { if (R.t.paused) R.t.left += 30000; else R.t.end += 30000; R.t.total += 30000; bump(); return }
    if (a === 'skip' && R.phase === 'play') { menu = false; if (R.t) { R.t = null; safe(() => game.timeout && game.timeout(R.S, ctx())) } else safe(() => game.skip && game.skip(R.S, ctx())); bump(); return }
    if (a === 'menu') { menu = !menu; paint(); return }
    if (a === 'end') { if (!confirmEnd()) return; active = false; stopClock(); localStorage.removeItem(saveKey); location.href = pageURL({}); return }
  }
  function confirmEnd() { if (endSure) return true; endSure = true; setTimeout(() => { endSure = false; paint() }, 4000); return false }
  function kick(pid) {
    const p = R.players.find(x => x.id === pid); if (!p) return;
    R.players = R.players.filter(x => x !== p); delete keys[pid];
    if (p.in && R.S && game.leave) safe(() => game.leave(R.S, pid, ctx()));
    net.send({ t: 'no', to: pid, why: 'kicked' }); bump(); toast(`${p.name} removed`);
  }

  // ---- screen
  function buildShell() {
    app.innerHTML = `${localNote()}<header class="kbar"><div class="kname">${esc(game.name)}</div><div class="kjoin" id="kjoin"></div><div class="kclock" id="kclock"></div><div class="kbtns" id="kbtns"></div></header>
      <main class="kstage" id="kstage"></main><div class="kmenu" id="kmenu" hidden></div><div class="kover" id="kover" hidden></div>`;
    app.addEventListener('click', e => {
      if (e.target.id === 'kmenu') { menu = false; paint(); return }
      const h = e.target.closest('[data-h]'); if (h) { if (h.dataset.h === 'kick') kick(h.dataset.pid); else hostDo(h.dataset.h); paint(); return }
      const b = e.target.closest('[data-hact]'); if (b && !b.disabled && R.phase === 'play' && R.S && !R.paused) { const a = { ...b.dataset, type: b.dataset.hact }; delete a.hact; safe(() => game.act(R.S, '@host', a, ctx())); bump(); paint() }
    });
    app.addEventListener('change', e => { const s = e.target.closest('[data-opt]'); if (!s) return; const o = (game.options || []).find(x => x.key === s.dataset.opt); if (o) { R.opts[o.key] = o.choices[+s.value][0]; bump(); paint() } });
    addEventListener('keydown', e => { if (e.target.closest('input,textarea,select') || e.metaKey || e.ctrlKey) return; if ((e.key === 'p' || e.key === 'P') && R.phase === 'play') { hostDo(R.paused ? 'resume' : 'pause'); paint() } if (e.key === 'Escape' && menu) { menu = false; paint() } });
  }
  function joinURL() { return pageURL({ join: code }) }
  function qr() { if (!qr.svg) { const g = qrcode(0, 'M'); g.addData(joinURL()); g.make(); qr.svg = g.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) } return qr.svg }
  function paint() {
    if (!active || !R || !$('kstage')) return;
    const now = Date.now(), c = R.S ? ctx() : null, pub = pubView(now);
    const sec = left(R.t), shortURL = joinURL().replace(/^https?:\/\//, '').replace(/\?.*$/, '');
    morph($('kjoin'), R.phase === 'lobby' ? '' : `<span class="mut">Join</span> <b class="kcodechip">${esc(code)}</b>`);
    morph($('kclock'), `${R.paused ? '<span class="kpaused">⏸ Paused</span>' : ''}${sec != null ? `<span class="ktimer ${sec <= 10 && !R.paused ? 'low' : ''}">${clock(sec)}</span>` : ''}${status !== 'live' ? '<span class="kwarn">Reconnecting…</span>' : ''}`);
    const over = pub.view && pub.view.over;
    morph($('kbtns'), R.phase === 'play' ? `${over ? `<button class="go" data-h="again">Play again</button><button data-h="lobby">Lobby</button>` : ''}${R.t ? `<button data-h="add" title="Add 30 seconds">+30s</button>` : ''}<button data-h="${R.paused ? 'resume' : 'pause'}">${R.paused ? '▶ Resume' : '⏸ Pause'}</button><button data-h="menu">Host menu</button>` : `<button data-h="menu">Host menu</button>`);
    document.body.classList.toggle('kpausedbody', R.paused);
    if (R.phase === 'lobby') morph($('kstage'), lobbyHTML(now, shortURL));
    else morph($('kstage'), safe(() => game.host(pub.view || {}, { ...hostCtx(pub), left: sec, paused: R.paused })) || '');
    const mn = $('kmenu'); mn.hidden = !menu; if (menu) morph(mn, menuHTML(now));
  }
  function hostCtx(pub) { const players = pub.players.filter(p => p.in); return { players, all: pub.players, byId: Object.fromEntries(pub.players.map(p => [p.id, p])), esc, opts: R.opts } }
  function lobbyHTML(now, shortURL) {
    const on = R.players.filter(p => now - (p.seen || 0) < ONLINE), need = Math.max(0, (game.min || 1) - on.length);
    return `<div class="klobby"><section class="kjoinbox"><p class="mut">Join on your phone</p><div class="kbigcode">${esc(code)}</div><div class="kqr">${qr()}</div><p class="kurl">${esc(shortURL)}</p><p class="mut">Scan the code, or open the site and type <b>${esc(code)}</b>.</p></section>
      <section class="kpanel"><h2>${esc(game.name)}</h2><p class="mut">${esc(game.tagline || '')}</p>
        <h3>${plural(R.players.length, 'player')} in</h3><div class="kplayers">${R.players.map(p => `<span class="kp ${now - (p.seen || 0) < ONLINE ? '' : 'off'}" style="--pc:${p.color}">${esc(p.name)}<button class="kx" data-h="kick" data-pid="${esc(p.id)}" title="Remove ${esc(p.name)}" aria-label="Remove ${esc(p.name)}">×</button></span>`).join('') || '<span class="mut">Waiting for players…</span>'}</div>
        ${(game.options || []).length ? `<div class="kopts">${game.options.map(o => `<label class="kfield">${esc(o.label)}<select data-opt="${esc(o.key)}">${o.choices.map((ch, i) => `<option value="${i}" ${R.opts[o.key] === ch[0] ? 'selected' : ''}>${esc(ch[1])}</option>`).join('')}</select></label>`).join('')}</div>` : ''}
        <button class="go big wide" data-h="start" ${need ? 'disabled' : ''}>${need ? `Need ${plural(need, 'more player')}` : 'Start the game'}</button>
        <p class="mut">${esc(game.players || `${game.min} to ${game.max} players`)}${game.time ? ' · ' + esc(game.time) : ''}</p>
        <details class="kdetails"><summary>How to play</summary>${rulesHTML(game)}</details></section></div>`;
  }
  function menuHTML(now) {
    return `<div class="kpanel kmenupanel"><div class="krow" style="justify-content:space-between"><h2>Host menu</h2><button data-h="menu">Close</button></div>
      <p class="mut">Players join at <b>${esc(joinURL().replace(/^https?:\/\//, '').replace(/\?.*$/, ''))}</b> with code <b>${esc(code)}</b>.</p>
      ${R.phase === 'play' ? `<div class="kbtnrow"><button data-h="${R.paused ? 'resume' : 'pause'}">${R.paused ? '▶ Resume' : '⏸ Pause (P)'}</button>${R.t ? '<button data-h="add">+30 seconds</button>' : ''}${R.t || game.skip ? `<button data-h="skip">${R.t ? 'End this timer now' : 'Skip ahead'}</button>` : ''}<button data-h="again">Restart with everyone online</button><button data-h="lobby">Back to the lobby</button></div>` : ''}
      <h3>Players</h3><div class="kplayers">${R.players.map(p => `<span class="kp ${now - (p.seen || 0) < ONLINE ? '' : 'off'}" style="--pc:${p.color}">${esc(p.name)}${p.in || R.phase === 'lobby' ? '' : ' (next game)'}<button class="kx" data-h="kick" data-pid="${esc(p.id)}" aria-label="Remove ${esc(p.name)}">×</button></span>`).join('') || '<span class="mut">Nobody yet.</span>'}</div>
      <p class="mut">Remove a player whose phone died; they can join again with the code. Greyed names are away.</p>
      <div class="kqr small">${qr()}</div>
      ${dbOn() ? `<p class="mut">Host PIN <b>${esc(R.pin)}</b>. Use it to move this game to another computer. Don't show it on the shared screen.</p>` : ''}
      <button class="danger" id="kend" data-h="end">${endSure ? 'Tap again to end the game' : 'End game and leave'}</button></div>`;
  }
  function overlay(kind) {
    const el = $('kover') || (() => { app.insertAdjacentHTML('beforeend', '<div class="kover" id="kover"></div>'); return $('kover') })();
    el.hidden = false;
    const mine = saved && saved.R && saved.R.pin;
    el.innerHTML = kind === 'moved'
      ? `<div class="kpanel"><h2>This game moved to another screen</h2><p class="mut">Another screen took over game ${esc(code)}. This one stopped so the two don't clash.</p><button class="go big" onclick="location.reload()">Take it back</button></div>`
      : `<div class="kpanel"><h2>Game ${esc(code)} is running on another screen</h2><p class="mut">Moving it here stops the other screen. Players stay in the game.</p>${mine ? '' : '<label class="kfield">Host PIN<input class="kcode" id="toPin" maxlength="4" inputmode="numeric" autocomplete="off"></label>'}<div class="kbtnrow"><button class="go big" id="take">Move it here</button><button id="leave">Leave it there</button></div></div>`;
    if (kind === 'busy') { $('take').onclick = () => takeOver(mine || ($('toPin') && $('toPin').value.trim())); $('leave').onclick = () => { location.href = pageURL({}) } }
  }
  async function takeOver(p) {
    if (!p) { toast('Enter the host PIN first.'); return }
    const m = await new Promise(r => { flushWait = r; net.send({ t: 'flush', hid, pin: String(p) }); setTimeout(() => r(null), 5000) }); flushWait = null;
    if (m && m.ok === false) { toast('That PIN is not right for this game.'); return }
    if (m && m.lease) seenLease = Math.max(seenLease, m.lease);
    let s = null;
    if (dbOn()) { const r = await loadRoom(code, p, 5000).catch(() => null); if (r && r.state) { s = r.state; seenLease = Math.max(seenLease, +r.lease || 0) } }
    if (!s) { try { const l = JSON.parse(localStorage.getItem(saveKey) || 'null'); if (l && l.R && l.R.pin === String(p)) { s = l.R; seenLease = Math.max(seenLease, l.lease || 0) } } catch (e) { } }
    if (!s) { toast('Could not load the game. Check the PIN.'); return }
    R = s; R.players.forEach(x => x.seen = Date.now());
    if (R.t && !R.t.paused && R.t.end < Date.now()) R.t.end = Date.now() + 5000;
    $('kover').hidden = true; start();
  }
}

// ---------------------------------------------------------------- phone
async function runPhone(game, app, code) {
  const pid = myId();
  let name = myName();
  if (!name) { go({ join: code }); return }
  let P = null, hk = null, hkX = '', aes = null, me = undefined, lastHost = 0, curHid = '', curLease = 0, curSeq = -1, rejected = '', n = 0, net = null, status = 'connecting', got = 0, tAt = 0;
  const ui = {};
  // One key pair per device, kept so a reloaded phone gets its seat back.
  let mk = null; try { mk = JSON.parse(localStorage.getItem('tg-keys') || 'null') } catch (e) { }
  if (!mk || !mk.pub || !mk.priv) { mk = await newKeys(); localStorage.setItem('tg-keys', JSON.stringify(mk)) }
  app.innerHTML = `${localNote()}<header class="kbar phone"><div class="kname">${esc(game.name)} <span class="mut">${esc(code)}</span></div><div class="kclock" id="kclock"></div><div class="kme" id="kme"></div></header><main class="kstage phone" id="kstage"><div class="kwait"><p class="mut" id="kwaitmsg">Looking for game ${esc(code)}…</p></div></main>`;
  setTimeout(() => { if (!P && !rejected && $('kwaitmsg')) $('kwaitmsg').innerHTML = `Still looking for game ${esc(code)}. Check the code on the big screen.<br><br><a href="${esc(pageURL({}))}">Enter a different code</a>` }, 9000);
  net = await connect('tg-' + code, onMsg, s => { status = s; paint() });
  function hi() { if (net) net.send({ t: 'hi', pid, name, pk: mk.pub }) }
  setInterval(() => { if (hk && !rejected) hi() }, 4000);
  setInterval(paint, 500);

  async function onMsg(m) {
    if (!m || typeof m !== 'object') return;
    if (m.t === 'no' && m.to === pid) { rejected = m.why || 'no'; paint(); return }
    if (m.t !== 's' || m.code !== code || m.g !== game.id) return;
    // Stick with our room: ignore a different room on the same code while ours is alive.
    if (hk && m.hk && m.hk.x !== hkX && Date.now() - lastHost < GONE) return;
    if ((m.lease || 0) < curLease && !(hk && m.hk && m.hk.x !== hkX)) return;
    if (m.hid === curHid && m.seq < curSeq) return;
    if (hk && m.hk && m.hk.x !== hkX) { me = undefined; curSeq = -1 }
    curLease = m.lease || 0; curHid = m.hid; curSeq = m.seq; lastHost = Date.now();
    if (!hk || m.hk.x !== hkX) { hk = m.hk; hkX = hk.x; aes = await sharedKey(mk.priv, hk); if (!rejected) hi() }
    P = m.pub; tAt = Date.now();
    const meP = P.players.find(p => p.id === pid);
    if (!meP && !rejected && Date.now() - got > 3000) { got = Date.now(); hi() }
    if (m.box && m.box[pid] && aes) { try { me = await unseal(aes, m.box[pid]) } catch (e) { } } else if (!game.mine || P.phase !== 'play') me = null;
    paint();
  }
  async function send(a) {
    if (!aes || !P) { toast('Still connecting. Try again in a second.'); return }
    if (Date.now() - lastHost > GONE) { toast('Waiting for the big screen. Try again in a moment.'); return }
    n = Math.max(Date.now(), n + 1);
    net.send({ t: 'a', pid, box: await seal(aes, { n, a }) });
  }
  function paint() {
    if (rejected) {
      const msg = { full: 'This game is full.', seat: 'Someone else is already playing as you in this game. Use a different browser, or ask the host to remove your old seat.', kicked: 'The host removed you from the game.', gone: 'The host removed you from the game.' }[rejected] || 'You could not join this game.';
      morph($('kstage'), `<div class="kwait"><p class="kbig">Hmm</p><p>${esc(msg)}</p><div class="kbtnrow" style="justify-content:center"><button class="go" id="kretry">Join again</button><a class="kbtnlink" href="${esc(pageURL({}))}">Different code</a></div></div>`);
      const r = $('kretry'); if (r) r.onclick = () => { rejected = ''; hi(); paint() };
      return;
    }
    if (!P) return;
    const meP = P.players.find(p => p.id === pid), gone = Date.now() - lastHost > GONE;
    const t = P.t ? { left: P.t.left - (P.paused ? 0 : Date.now() - tAt) } : null, sec = t ? Math.max(0, Math.ceil(t.left / 1000)) : null;
    morph($('kclock'), `${P.paused ? '<span class="kpaused">⏸ Paused</span>' : ''}${sec != null ? `<span class="ktimer ${sec <= 10 && !P.paused ? 'low' : ''}">${clock(sec)}</span>` : ''}${status !== 'live' ? '<span class="kwarn">Reconnecting…</span>' : ''}`);
    morph($('kme'), meP ? `<span class="kp" style="--pc:${meP.color}">${esc(meP.name)}</span>` : '');
    document.body.classList.toggle('khostgone', gone);
    document.body.classList.toggle('kpausedbody', !!P.paused);
    let html;
    if (!meP) html = `<div class="kwait"><p class="mut">Joining…</p></div>`;
    else if (P.phase === 'lobby') html = `<div class="kwait"><p class="mut">You're in!</p><p class="kbig" style="color:${meP.color}">${esc(meP.name)}</p><p>Watch the big screen. The game starts when the host is ready.</p></div>
      <p class="mut" style="font-weight:600">${plural(P.players.length, 'player')} in: ${P.players.map(p => esc(p.name)).join(', ')}</p>
      <form class="krow" id="kname"><input name="name" maxlength="16" value="" placeholder="Change your name" aria-label="Change your name"><button>Save</button></form>
      <details class="kdetails" open><summary>How to play</summary>${rulesHTML(game)}</details>`;
    else if (!meP.in) html = `<div class="kwait"><p class="kbig">Game in progress</p><p>You'll be in the next one. Watch the big screen for now.</p></div>`;
    else if (game.mine && me === undefined) html = `<div class="kwait"><p class="mut">Getting your cards…</p></div>`;
    else {
      const players = P.players.filter(p => p.in);
      html = (() => { try { return game.phone(P.view || {}, me || {}, { pid, players, all: P.players, byId: Object.fromEntries(P.players.map(p => [p.id, p])), ui, left: sec, paused: P.paused, esc, opts: P.opts }) } catch (e) { console.error(e); return '<p>Something went wrong drawing this screen.</p>' } })();
    }
    morph($('kstage'), (gone ? '<div class="kgone"><b>Waiting for the big screen…</b><span>Your game is safe. It carries on when the host is back.</span></div>' : '') + (P.paused ? '<div class="kgone"><b>Paused</b><span>The host paused the game.</span></div>' : '') + html);
    if (game.bindPhone) try { game.bindPhone($('kstage'), { pid, ui, send, repaint: paint }) } catch (e) { console.error(e) }
  }
  // Phone inputs: data-act buttons and forms send an action; data-ui buttons change local screen state.
  app.addEventListener('click', e => {
    const el = e.target.closest('[data-act],[data-ui]'); if (!el || el.disabled || el.tagName === 'FORM') return;
    if (el.dataset.ui) { const k = el.dataset.ui; ui[k] = 'v' in el.dataset ? el.dataset.v : !ui[k] }
    if (el.dataset.act && P && !P.paused) { const a = { ...el.dataset, type: el.dataset.act }; delete a.act; delete a.ui; delete a.v; send(a) }
    paint();
  });
  app.addEventListener('submit', e => {
    const f = e.target; e.preventDefault();
    if (f.id === 'kname') { const v = f.elements.name.value.trim().slice(0, 16); if (v) { name = v; localStorage.setItem('nh-name', v); send({ type: '_name', name: v }); hi() } f.reset(); return }
    if (!f.dataset.act || (P && P.paused)) return;
    const a = { type: f.dataset.act, ...Object.fromEntries(new FormData(f).entries()) };
    for (const k in f.dataset) if (k !== 'act' && !(k in a)) a[k] = f.dataset[k];
    send(a); if (!('keep' in f.dataset)) f.reset(); paint();
  });
  let liveT = 0;
  app.addEventListener('input', e => { const el = e.target.closest('[data-live]'); if (!el || (P && P.paused)) return; const now = Date.now(); clearTimeout(liveT); const go = () => { send({ type: el.dataset.live, value: el.value }); paint.lastLive = Date.now() }; if (now - (paint.lastLive || 0) > 150) go(); else liveT = setTimeout(go, 160) });
}
