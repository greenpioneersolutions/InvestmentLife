// Defuse the Deploy: one Defuser holds the release console on their phone. Everyone else holds the runbook.
// Rules run on the big screen (host). The console only ever goes to the Defuser's phone (mine), never to the view.
import { esc, shuffle, pick, plural } from '../../shared/util.js';

const MAX_STRIKES = 3;
const HOLD_MS = 450;   // a press longer than this is a hold
const TYPES = ['wires', 'flags', 'version', 'button', 'merge', 'pager', 'codename'];
const TITLE = { wires: 'Wires', flags: 'Feature flags', version: 'Version pin', button: 'The button', merge: 'Merge queue', pager: 'Pager alert', codename: 'Release codename' };
const WIRE = { red: '#e03131', blue: '#1c7ed6', yellow: '#fcc419', white: '#f1f3f5', black: '#111' };
const FLAGS = ['DARK_LAUNCH', 'CANARY', 'KILL_SWITCH', 'CACHE_V2'];
const LAMP = { green: '#35e07a', amber: '#ffa94d', purple: '#b197fc', blue: '#4dabf7', white: '#f1f3f5' };
const LAMP_TABLE = { green: [1, 1, 0, 0], amber: [0, 1, 1, 0], purple: [1, 0, 0, 1], blue: [0, 0, 1, 1], white: [1, 0, 1, 0] };
const BTN = { red: '#e03131', blue: '#1c7ed6', yellow: '#fcc419', white: '#f1f3f5' };
const STRIP = { blue: '4', white: '1', yellow: '5' };
const STRIPC = { blue: '#1c7ed6', white: '#f1f3f5', yellow: '#fcc419' };
// Release trains: any two share at most two branches, so four branches from one train fit no other train.
const TRAINS = [
  ['Monday', ['hotfix', 'auth', 'billing', 'search', 'cache', 'docs', 'i18n']],
  ['Tuesday', ['perf', 'webhooks', 'auth', 'mobile', 'sso', 'queue', 'cdn']],
  ['Wednesday', ['metrics', 'legacy', 'billing', 'onboard', 'perf', 'deps', 'audit']],
  ['Thursday', ['cdn', 'i18n', 'payments', 'metrics', 'dark-mode', 'sso', 'export']],
  ['Friday', ['queue', 'deps', 'ui-kit', 'hotfix', 'export', 'api-v2', 'search']],
];
const CODENAMES = ['BISON', 'CEDAR', 'COMET', 'DELTA', 'EMBER', 'FJORD', 'HERON', 'IVORY', 'KOALA', 'LOTUS', 'LUNAR', 'MANGO', 'MAPLE', 'NOBLE', 'ORBIT', 'OTTER', 'PIXEL', 'PRISM', 'QUILT', 'RAVEN', 'TULIP', 'VIPER', 'WALTZ', 'ZEBRA'];
const SERVICES = ['payments', 'search', 'auth', 'checkout', 'email'];
const METRICS = ['LATENCY', 'ERRORS', 'CPU', 'DISK'];
const SEV = { red: '#ff3b30', amber: '#ffa94d', blue: '#4dabf7' };
const PAGER_ACTS = [['restart', 'Restart'], ['scale', 'Scale up'], ['rollback', 'Roll back'], ['escalate', 'Escalate']];

export const fmt = s => Math.floor(Math.max(0, s) / 60) + ':' + String(Math.max(0, s) % 60).padStart(2, '0');
const ri = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const lastDigit = con => +con.serial.at(-1);
const odd = con => lastDigit(con) % 2 === 1;
const vowel = con => /[AEIOU]/.test(con.serial.slice(4));

// ---- the runbook, as code (the host checks every move with these)
export function wiresAns(con, m) { const w = m.colors; if (!odd(con) && w.includes('black')) return w.indexOf('black'); const reds = w.filter(x => x === 'red').length; if (!reds) return w.length - 1; return reds - 1 }
export function flagsAns(con, m) { const t = [...LAMP_TABLE[m.lamp]]; if (vowel(con)) t[3] ^= 1; return t.join('') }
export function versionAns(con, m) { let a = m.ch === 'RC' ? m.min * m.pat : m.ch === 'STABLE' ? m.maj + m.min + m.pat : m.maj * 10 + m.pat; if (odd(con)) a += 10; return a }
export function buttonHold(m) { if (m.label === 'DEPLOY' && m.color === 'red') return false; if (m.label === 'HOLD') return true; if (m.color === 'blue') return true; return false }
export function mergeAns(m) { const t = TRAINS.find(([, b]) => m.names.every(n => b.includes(n)))[1]; return m.names.map((n, i) => [t.indexOf(n), i]).sort((a, b) => a[0] - b[0]).map(x => x[1]) }
export function pagerAns(con, m) {
  if (m.sev === 'red' && vowel(con)) return 'rollback';
  if ((m.metric === 'CPU' || m.metric === 'LATENCY') && m.service === 'search') return 'scale';
  if (m.metric === 'ERRORS') return 'restart';
  if (m.metric === 'DISK' && !odd(con)) return 'escalate';
  if (m.sev === 'blue') return 'scale';
  return 'rollback';
}
const fits = cols => CODENAMES.filter(w => [...w].every((ch, i) => cols[i].includes(ch)));
export function codenameAns(m) { return fits(m.cols)[0] }
// What a perfect Defuser sends for module i (button holds also need the right moment; see sim.mjs).
export function solve(con, i) {
  const m = con.mods[i], module = String(i);
  switch (m.type) {
    case 'wires': return [{ type: 'cut', module, wire: String(wiresAns(con, m)) }];
    case 'flags': return [{ type: 'apply', module, bits: flagsAns(con, m) }];
    case 'version': return [{ type: 'pin', module, value: String(versionAns(con, m)) }];
    case 'button': return buttonHold(m) ? [{ type: 'press', module }, { type: 'release', module }] : [{ type: 'tap', module }];
    case 'merge': return mergeAns(m).map(k => ({ type: 'merge', module, i: String(k) }));
    case 'pager': return [{ type: 'pager', module, choice: pagerAns(con, m) }];
    case 'codename': return [{ type: 'codename', module, word: codenameAns(m) }];
  }
}

// ---- making a fresh console
function makeModule(type, r, serial) {
  const con = { serial };
  if (type === 'wires') return { type, colors: Array.from({ length: ri(r, 3, 6) }, () => pick(Object.keys(WIRE), r)), cut: [] };
  if (type === 'flags') {
    const m = { type, lamp: pick(Object.keys(LAMP), r), start: FLAGS.map(() => r() < 0.5 ? 1 : 0) };
    if (m.start.join('') === flagsAns(con, m)) m.start[ri(r, 0, 3)] ^= 1;
    return m;
  }
  if (type === 'version') return { type, maj: ri(r, 1, 5), min: ri(r, 1, 9), pat: ri(r, 1, 9), ch: pick(['RC', 'STABLE', 'BETA'], r) };
  if (type === 'button') return { type, label: pick(['DEPLOY', 'ROLLBACK', 'HOLD', 'ABORT'], r), color: pick(Object.keys(BTN), r), strip: null };
  if (type === 'merge') {
    const [, t] = pick(TRAINS, r);
    const names = shuffle(t, r).slice(0, 4);
    const m = { type, names, merged: [] };
    if (mergeAns(m).join() === '0,1,2,3') m.names = [names[3], names[0], names[1], names[2]];
    return m;
  }
  if (type === 'pager') {
    const metric = pick(METRICS, r);
    const reading = { LATENCY: `p99 ${ri(r, 4, 24) * 100} ms`, ERRORS: `${(1 + r() * 9).toFixed(1)}% 5xx`, CPU: `${ri(r, 85, 99)}% busy`, DISK: `${ri(r, 88, 99)}% full` }[metric];
    return { type, service: pick(SERVICES, r), metric, reading, sev: pick(Object.keys(SEV), r) };
  }
  if (type === 'codename') {
    const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
    for (let tries = 0; tries < 500; tries++) {
      const word = pick(CODENAMES, r);
      const cols = [...word].map((ch, i) => {
        const set = new Set([ch]);
        for (const w of shuffle(CODENAMES, r)) { if (set.size >= 3) break; set.add(w[i]) }
        while (set.size < 5) set.add(A[Math.floor(r() * 26)]);
        return shuffle([...set], r);
      });
      if (fits(cols).length !== 1) continue;
      const start = cols.map(() => ri(r, 0, 4));
      if (start.every((s, i) => cols[i][s] === word[i])) start[0] = (start[0] + 1) % 5;
      return { type, cols, start };
    }
    throw new Error('could not build a codename module');
  }
}
export function makeConsole(n, r, cid = Math.floor(r() * 1e9).toString(36)) {
  const L = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const serial = 'RLS-' + pick([...L], r) + ri(r, 1, 9) + pick([...L], r) + pick([...L], r) + ri(r, 0, 9);
  const types = shuffle(TYPES, r).slice(0, Math.max(1, Math.min(TYPES.length, n)));
  return { cid, serial, mods: types.map(t => ({ ...makeModule(t, r, serial), done: false })) };
}

// ---- round flow
const experts = S => S.order.filter(id => id !== S.defuser);
function assignPages(S) {
  const ex = experts(S), types = S.con.mods.map(m => m.type);
  S.pages = {};
  if (!ex.length) return;
  if (!S.split || ex.length === 1) { for (const id of ex) S.pages[id] = [...types]; return }
  // Split: every page goes to at least one Expert, and every Expert holds at least one page.
  const off = S.round % ex.length;
  for (let j = 0; j < Math.max(types.length, ex.length); j++) {
    const id = ex[(j + off) % ex.length], t = types[j % types.length];
    (S.pages[id] = S.pages[id] || []); if (!S.pages[id].includes(t)) S.pages[id].push(t);
  }
  for (const id of ex) S.pages[id].sort((a, b) => types.indexOf(a) - types.indexOf(b));
}
function newRound(S, r) {
  S.defuser = S.order[S.turn % S.order.length];
  S.con = makeConsole(S.mods, r);
  S.strikes = 0; S.lastStrike = null; S.phase = 'brief';
  assignPages(S);
}
function fresh(order, opts, r) {
  const ramp = opts.mods === 'ramp', mods = ramp ? 3 : (+opts.mods || 4);
  const S = {
    order: [...order], turn: 0, round: 1, limit: opts.rounds === 'each' ? order.length : (+opts.rounds || 0),
    time: +opts.time || 300, split: opts.pages !== 'full', ramp, mods, nextMods: mods,
    history: [], phase: 'brief', strikes: 0, lastStrike: null, defuser: null, con: null, pages: {},
  };
  newRound(S, r);
  return S;
}
function end(S, win, why, ctx) {
  const left = win ? (ctx.left() ?? 0) : why === 'time' ? 0 : (ctx.left() ?? 0);
  ctx.stopTimer();
  const n = S.con.mods.length, solved = S.con.mods.filter(m => m.done).length;
  const points = win ? Math.max(0, n * 100 + left - S.strikes * 20) : solved * 25;
  S.history.push({ round: S.round, pid: S.defuser, name: (ctx.byId[S.defuser] || {}).name || 'Defuser', win, why, left, strikes: S.strikes, solved, n, points });
  S.phase = 'result';
  S.nextMods = S.ramp ? Math.min(6, S.mods + 1) : S.mods;
}
function strike(S, why, ctx) {
  S.strikes++; S.lastStrike = { n: S.strikes, why };
  if (S.strikes >= MAX_STRIKES) end(S, false, 'strikes', ctx);
}
function done(S, m, ctx) {
  m.done = true; S.lastStrike = S.lastStrike && { ...S.lastStrike, old: true };
  if (S.con.mods.every(x => x.done)) end(S, true, 'defused', ctx);
}
function nextRound(S, ctx) {
  if (S.limit && S.round >= S.limit) { S.phase = 'final'; return }
  S.round++; S.turn++; S.mods = S.nextMods;
  newRound(S, ctx.rand);
}

export default {
  id: 'defuse-the-deploy',
  name: 'Defuse the Deploy',
  tagline: 'One person sees the release console. Everyone else has the runbook. Talk fast.',
  players: '2 to 8 players', time: '5 min a round',
  min: 2, max: 8,
  theme: { acc: '#ff6a13', accInk: '#111', acc2: '#ff3b30', font: '"Chakra Petch", Inter, sans-serif' },
  rules: [
    'Each round one player is the <b>Defuser</b>. Only their phone shows the release console. Keep it to yourself.',
    'Everyone else is an <b>Expert</b> with the runbook on their phone. Experts never see the console, so ask the Defuser to describe it.',
    'Start with the build serial. The Defuser describes each module, the Experts look it up and say what to do.',
    'Solve every module before the clock runs out. A wrong move is a strike. Three strikes and production goes down.',
    'The Defuser changes every round. Ship fast for more points: 100 a module plus a point for every second left.',
  ],
  options: [
    { key: 'mods', label: 'Modules per console', choices: [[4, '4 modules'], [3, '3 modules (gentle)'], [5, '5 modules'], [6, '6 modules (hard)'], ['ramp', 'Start at 3, one more each round']], def: 4 },
    { key: 'time', label: 'Clock', choices: [[300, '5:00 a round'], [240, '4:00 a round'], [180, '3:00 (hard)'], [420, '7:00 (first timers)']], def: 300 },
    { key: 'rounds', label: 'Rounds', choices: [['each', 'Everyone defuses once'], [3, '3 rounds'], [5, '5 rounds'], [0, 'Keep going']], def: 'each' },
    { key: 'pages', label: 'Runbook', choices: [['split', 'Split pages between Experts'], ['full', 'Every Expert gets every page']], def: 'split' },
  ],

  setup(players, opts, ctx) { return fresh(players.map(p => p.id), opts, ctx.rand) },

  act(S, pid, a, ctx) {
    const t = a.type;
    if (t === 'start') { if (S.phase === 'brief' && (pid === '@host' || pid === S.defuser)) { S.phase = 'live'; ctx.timer(S.time) } return }
    if (t === 'next') { if (S.phase === 'result' && (pid === '@host' || S.order.includes(pid))) nextRound(S, ctx); return }
    if (t === 'size') { const n = +a.n; if (pid === '@host' && S.phase === 'result' && n >= 3 && n <= 6) S.nextMods = n; return }
    if (t === 'again') { if (S.phase === 'final') { const keep = { ...ctx.opts }; Object.keys(S).forEach(k => delete S[k]); Object.assign(S, fresh(ctx.players.map(p => p.id), keep, ctx.rand)) } return }
    // Everything else is a move on the console: only the Defuser, only while the clock runs.
    if (S.phase !== 'live' || pid !== S.defuser) return;
    const m = S.con.mods[parseInt(a.module, 10)];
    if (!m || m.done) return;
    const con = S.con;
    if (t === 'cut' && m.type === 'wires') {
      const w = parseInt(a.wire, 10);
      if (!(w >= 0 && w < m.colors.length) || m.cut.includes(w)) return;
      m.cut.push(w);
      if (w === wiresAns(con, m)) done(S, m, ctx); else strike(S, `Wrong wire cut (wire ${w + 1}).`, ctx);
    } else if (t === 'apply' && m.type === 'flags') {
      const bits = String(a.bits || ''); if (!/^[01]{4}$/.test(bits)) return;
      if (bits === flagsAns(con, m)) done(S, m, ctx); else strike(S, 'Feature flags do not match the runbook.', ctx);
    } else if (t === 'pin' && m.type === 'version') {
      const v = String(a.value || ''); if (!/^\d{1,3}$/.test(v)) return;
      if (+v === versionAns(con, m)) done(S, m, ctx); else strike(S, `Wrong version pin (${v}).`, ctx);
    } else if (t === 'tap' && m.type === 'button') {
      m.strip = null;
      if (buttonHold(m)) strike(S, 'That button needed a hold, not a tap.', ctx); else done(S, m, ctx);
    } else if (t === 'press' && m.type === 'button') {
      m.strip = pick(Object.keys(STRIP), ctx.rand);
    } else if (t === 'release' && m.type === 'button') {
      if (!m.strip) { if (buttonHold(m)) strike(S, 'That button needed a hold, not a tap.', ctx); else done(S, m, ctx); return }
      const digit = STRIP[m.strip], L = ctx.left() ?? 0; m.strip = null;
      if (!buttonHold(m)) return strike(S, 'That button needed a quick tap.', ctx);
      // A second either way, so a slow connection doesn't cost a strike.
      if ([L - 1, L, L + 1].some(x => x >= 0 && fmt(x).includes(digit))) done(S, m, ctx); else strike(S, 'Released the button on the wrong digit.', ctx);
    } else if (t === 'merge' && m.type === 'merge') {
      const k = parseInt(a.i, 10); if (!(k >= 0 && k < 4) || m.merged.includes(k)) return;
      if (mergeAns(m)[m.merged.length] === k) { m.merged.push(k); if (m.merged.length === 4) done(S, m, ctx) }
      else strike(S, `Merged ${m.names[k]} out of order.`, ctx);
    } else if (t === 'pager' && m.type === 'pager') {
      if (!PAGER_ACTS.some(([k]) => k === a.choice)) return;
      if (a.choice === pagerAns(con, m)) done(S, m, ctx); else strike(S, `Wrong call on the pager alert.`, ctx);
    } else if (t === 'codename' && m.type === 'codename') {
      const w = String(a.word || '').toUpperCase(); if (!/^[A-Z]{5}$/.test(w)) return;
      if (w === codenameAns(m)) done(S, m, ctx); else strike(S, `${w} is not the release codename.`, ctx);
    }
  },

  timeout(S, ctx) { if (S.phase === 'live') end(S, false, 'time', ctx) },
  skip(S, ctx) { if (S.phase === 'brief') { S.phase = 'live'; ctx.timer(S.time) } else if (S.phase === 'result') nextRound(S, ctx) },

  leave(S, pid, ctx) {
    if (!S.order.includes(pid)) return;
    const wasDefuser = pid === S.defuser, idx = S.order.indexOf(pid);
    S.order = S.order.filter(id => id !== pid);
    delete S.pages[pid];
    if (!S.order.length) return;
    const n = S.order.length;
    // S.turn only picks the Defuser's seat, so re-point it at the same seat in the shorter order.
    if (!wasDefuser) S.turn = S.order.indexOf(S.defuser);
    else if (S.phase === 'brief' || S.phase === 'live') {
      // The console left with them. Hand a fresh one to the next player in line.
      S.turn = idx % n; ctx.stopTimer(); newRound(S, ctx.rand); return;
    } else S.turn = (idx - 1 + n) % n;
    if (S.phase === 'brief' || S.phase === 'live') assignPages(S);
  },

  view(S) {
    const last = S.history[S.history.length - 1];
    return {
      phase: S.phase, round: S.round, limit: S.limit, defuser: S.defuser, order: S.order,
      n: S.con.mods.length, lights: S.con.mods.map(m => !!m.done), strikes: S.strikes, maxStrikes: MAX_STRIKES,
      lastStrike: S.lastStrike, time: S.time, nextMods: S.nextMods,
      history: S.history, total: S.history.reduce((s, h) => s + h.points, 0),
      result: S.phase === 'result' ? last : null,
      nextDefuser: S.order.length ? S.order[(S.turn + 1) % S.order.length] : null,
      lastRound: !!S.limit && S.round >= S.limit,
      over: S.phase === 'final',
    };
  },
  mine(S, pid) {
    const types = S.con.mods.map(m => m.type);
    if (pid === S.defuser) return { role: 'defuser', con: S.phase === 'brief' ? null : S.con, solo: experts(S).length === 0 ? types : [] };
    if (!S.order.includes(pid)) return { role: 'watch' };
    const holders = {};
    for (const [id, ps] of Object.entries(S.pages)) for (const t of ps) (holders[t] = holders[t] || []).push(id);
    return { role: 'expert', pages: S.pages[pid] || [], mods: S.con.mods.map(m => ({ type: m.type, done: !!m.done })), holders };
  },

  // ---- big screen (public only: never the console)
  host(v, c) {
    const nm = id => (c.byId[id] || {}).name || (v.history.find(h => h.pid === id) || {}).name || 'Someone';
    const chip = (id, cls = '') => `<span class="dd-chip ${cls}" style="--pc:${(c.byId[id] || {}).color || '#666'}">${esc(nm(id))}</span>`;
    const lamps = (n, on, cls, size = '') => Array.from({ length: n }, (_, i) => `<i class="dd-lamp ${size} ${on(i) ? cls : ''}"></i>`).join('');
    const solved = v.lights.filter(Boolean).length;
    const roundTxt = `Round ${v.round}${v.limit ? ` of ${v.limit}` : ''}`;
    const exp = v.order.filter(id => id !== v.defuser);
    const board = `<aside class="dd-board card">
      <div class="dd-label">Team score</div><div class="dd-total">${v.total}</div>
      ${v.history.length ? `<table class="dd-table"><thead><tr><th>#</th><th>Defuser</th><th>Result</th><th>Pts</th></tr></thead><tbody>${v.history.slice().reverse().slice(0, 8).map(h => `<tr><td>${h.round}</td><td>${esc(h.name)}</td><td class="${h.win ? 'dd-win' : 'dd-loss'}">${h.win ? `Shipped · ${fmt(h.left)} left` : h.why === 'time' ? 'Out of time' : '3 strikes'}</td><td><b>${h.points}</b></td></tr>`).join('')}</tbody></table>` : '<p class="mut">No deploys yet. Scores land here after each round.</p>'}
      <p class="dd-small"><b>Scoring.</b> Ship it: 100 a module, plus a point for each second left, minus 20 a strike. Production down: 25 a module you solved.</p>
    </aside>`;
    let main;
    if (v.phase === 'brief') {
      main = `<div class="dd-stop"><span>${roundTxt}</span><span>${v.n} modules · ${fmt(v.time)} on the clock</span></div>
        <div class="dd-brief"><div class="dd-label">This round's Defuser</div><div class="dd-bigname">${chip(v.defuser, 'big')}</div>
        <ol class="dd-steps"><li><b>${esc(nm(v.defuser))}</b>, the console is on your phone. Keep it to yourself.</li><li><b>Experts</b>${exp.length ? ` (${exp.map(id => esc(nm(id))).join(', ')})` : ''}: open the runbook on your phones.</li><li>When the clock starts, ask for the <b>build serial</b> first.</li></ol></div>
        <div class="dd-cta"><button class="go big dd-hbtn" data-hact="start">Start the clock</button></div>`;
    } else if (v.phase === 'live') {
      const low = c.left != null && c.left <= 30;
      const ls = v.lastStrike;
      main = `<div class="dd-stop"><span>${roundTxt}</span><span>Defuser ${chip(v.defuser)}</span></div>
        <div class="dd-bigclock ${low ? 'low' : ''}">${c.left != null ? fmt(c.left) : fmt(v.time)}</div>
        <div class="dd-row"><div><div class="dd-label">Strikes</div><div class="dd-biglamps">${lamps(v.maxStrikes, i => i < v.strikes, 'red', 'xl')}</div></div>
        <div><div class="dd-label">Modules defused · ${solved} of ${v.n}</div><div class="dd-biglamps">${lamps(v.n, i => v.lights[i], 'led', 'xl')}</div></div></div>
        ${ls && !ls.old ? `<${ls.n % 2 ? 'div' : 'section'} class="dd-strikemsg">STRIKE ${ls.n}: ${esc(ls.why)}</${ls.n % 2 ? 'div' : 'section'}>` : `<p class="dd-hint">${solved ? 'Keep going. Read out the next module.' : 'Defuser: read the build serial out loud. Experts: find the right page.'}</p>`}
        ${exp.length ? `<div class="dd-crew"><span class="dd-label">On the runbook</span>${exp.map(id => chip(id)).join('')}</div>` : ''}`;
    } else if (v.phase === 'result') {
      const r = v.result || {};
      const head = r.win ? 'Deploy shipped' : 'Production is down';
      const sub = r.win ? `${esc(r.name)} defused all ${r.n} modules with ${fmt(r.left)} to spare.` : r.why === 'time' ? `The clock ran out with ${r.solved} of ${r.n} modules solved. The postmortem starts now.` : `Three strikes with ${r.solved} of ${r.n} modules solved. The postmortem starts now.`;
      main = `<div class="dd-stop"><span>${roundTxt}</span><span>Defuser ${chip(r.pid)}</span></div>
        <div class="dd-result ${r.win ? 'win' : 'loss'}"><div class="dd-rhead">${head}</div><p>${sub}</p></div>
        <div class="dd-stats"><div><b>${fmt(r.left || 0)}</b><span>time left</span></div><div><b>${r.strikes}</b><span>${r.strikes === 1 ? 'strike' : 'strikes'}</span></div><div><b>${r.solved}/${r.n}</b><span>modules</span></div><div><b>+${r.points}</b><span>points</span></div></div>
        ${v.lastRound ? `<div class="dd-cta"><button class="go big dd-hbtn" data-hact="next">See the final score</button></div>` : `
        <div class="dd-next"><div><div class="dd-label">Next Defuser</div>${v.nextDefuser ? chip(v.nextDefuser, 'big') : ''}</div>
        <div><div class="dd-label">Next console</div><div class="dd-sizes">${[3, 4, 5, 6].map(n => `<button class="${v.nextMods === n ? 'on' : ''}" data-hact="size" data-n="${n}">${n} modules</button>`).join('')}</div></div></div>
        <div class="dd-cta"><button class="go big dd-hbtn" data-hact="next">Next round</button></div>`}`;
    } else {
      const wins = v.history.filter(h => h.win).length;
      const best = v.history.filter(h => h.win).sort((a, b) => b.left - a.left)[0];
      main = `<div class="dd-stop"><span>Release season over</span><span>${plural(v.history.length, 'round')}</span></div>
        <div class="dd-brief"><div class="dd-label">Final team score</div><div class="dd-bigclock dd-final">${v.total}</div>
        <p class="dd-finaltxt">${wins} of ${v.history.length} deploys shipped.${best ? ` Fastest hands: <b>${esc(best.name)}</b> with ${fmt(best.left)} to spare.` : ' Production had a rough day.'}</p></div>
        <div class="dd-cta"><button class="go big dd-hbtn" data-hact="again">Play again</button></div>`;
    }
    return `<div class="dd-screen"><section class="dd-stage">${main}</section>${board}</div>`;
  },

  // ---- phones
  phone(v, me, c) {
    const nm = id => (c.byId[id] || {}).name || 'Someone';
    const chip = id => `<span class="dd-chip" style="--pc:${(c.byId[id] || {}).color || '#666'}">${esc(nm(id))}</span>`;
    const solved = v.lights.filter(Boolean).length;
    const strikeLamps = Array.from({ length: v.maxStrikes }, (_, i) => `<i class="dd-lamp ${i < v.strikes ? 'red' : ''}"></i>`).join('');
    const top = `<div class="dd-phud"><span>Round <b>${v.round}</b>${v.limit ? `/${v.limit}` : ''}</span><span class="dd-strikes" title="Strikes"><small>Strikes</small>${strikeLamps}</span><span><b>${solved}</b>/${v.n} done</span></div>`;
    const isDef = me.role === 'defuser';

    if (v.phase === 'final') {
      return `<div class="kwait"><p class="dd-label">Final team score</p><p class="kbig">${v.total}</p><p>${v.history.filter(h => h.win).length} of ${v.history.length} deploys shipped.</p><p class="mut">Same crew, fresh consoles. Anyone can start the next game.</p></div>
        <button class="go big wide" data-act="again">Play again</button>`;
    }
    if (v.phase === 'result') {
      const r = v.result || {};
      return `${top}<div class="dd-result ${r.win ? 'win' : 'loss'}"><div class="dd-rhead">${r.win ? 'Deploy shipped' : 'Production is down'}</div><p>${r.win ? `${fmt(r.left)} to spare. +${r.points} points.` : `${r.why === 'time' ? 'Out of time' : 'Three strikes'}. ${r.solved} of ${r.n} solved. +${r.points} points.`}</p></div>
        ${v.lastRound ? '<p class="mut" style="text-align:center">That was the last round. Final score on the big screen.</p>' : `<p style="text-align:center">Next Defuser: ${v.nextDefuser ? chip(v.nextDefuser) : '?'}${v.nextDefuser === c.pid ? ' <b>(you!)</b>' : ''}</p>`}
        <button class="go big wide" data-act="next">${v.lastRound ? 'See the final score' : 'Next round'}</button>
        ${isDef && me.con ? `<p class="dd-label" style="margin-top:18px">Your console</p>${consoleHTML(me.con, v, c, false)}` : ''}`;
    }
    if (isDef) {
      if (v.phase === 'brief' || !me.con) {
        return `${top}<div class="dd-case dd-sealed"><div class="dd-clock">${fmt(v.time)}</div><div class="dd-sealtxt">Console sealed</div><p>${v.n} modules inside</p></div>
          <h2 class="dd-h">You're the Defuser</h2>
          <ol class="dd-steps sm"><li>Only you see the console. Don't show your screen.</li><li>When the clock starts, read the <b>build serial</b> out loud.</li><li>Describe each module. Your Experts tell you what to do.</li></ol>
          <button class="go big wide" data-act="start">Start the clock</button><p class="note" style="text-align:center">Or the host starts it from the big screen.</p>`;
      }
      const solo = me.solo && me.solo.length ? `<details class="dd-solo" open><summary>No Experts this round, so here is the runbook</summary><div class="dd-binder">${SERIAL_NOTE}${me.solo.map(t => PAGES[t]()).join('')}</div></details>` : '';
      return `${top}${consoleHTML(me.con, v, c, true)}${solo}`;
    }
    if (me.role !== 'expert') return `${top}<div class="kwait"><p>Watch the big screen. You're in the next game.</p></div>`;
    // Expert: the runbook.
    const pages = me.pages || [];
    const cur = pages.includes(c.ui.pg) ? c.ui.pg : pages[0];
    const doneT = t => (me.mods || []).some(m => m.type === t && m.done);
    const others = (me.mods || []).map(m => m.type).filter(t => !pages.includes(t));
    const say = v.phase === 'brief'
      ? `<p class="dd-say">${chip(v.defuser)} is the Defuser. Read your pages now. The clock starts soon.</p>`
      : `<p class="dd-say">${chip(v.defuser)} has the console. Ask for the <b>build serial</b>, then talk them through each module.</p>`;
    return `${top}${say}
      <div class="dd-tabs" role="tablist">${pages.map(t => `<button data-ui="pg" data-v="${t}" class="${t === cur ? 'on' : ''} ${doneT(t) ? 'ok' : ''}">${TITLE[t]}${doneT(t) ? ' ✓' : ''}</button>`).join('')}</div>
      <div class="dd-binder">${SERIAL_NOTE}${cur ? (doneT(cur) ? '<p class="dd-donepage">This module is defused. Pick another page.</p>' : '') + PAGES[cur]() : '<p>No pages this round.</p>'}</div>
      ${others.length ? `<p class="dd-others">Other pages on this console: ${others.map(t => `<b>${TITLE[t]}</b>${doneT(t) ? ' ✓' : ''} (${(me.holders[t] || []).map(id => esc(nm(id))).join(', ') || 'nobody'})`).join(' · ')}</p>` : ''}`;
  },

  // The big button needs press and release, so it uses pointer events instead of data-act.
  bindPhone(el, k) {
    if (el.__ddBound) return; el.__ddBound = true;
    let hold = null;
    el.addEventListener('pointerdown', e => {
      const b = e.target.closest('[data-press]');
      if (!b || b.disabled || document.body.classList.contains('kpausedbody') || hold) return;
      e.preventDefault();
      try { b.setPointerCapture(e.pointerId) } catch (x) { }
      const m = b.dataset.press;
      hold = { m, sent: false, t: setTimeout(() => { if (!hold) return; hold.sent = true; k.ui.holdSent = true; k.send({ type: 'press', module: m }); k.repaint() }, HOLD_MS) };
      k.ui.holding = m; k.ui.holdSent = false; k.repaint();
    });
    const up = () => {
      if (!hold) return;
      const h = hold; hold = null; clearTimeout(h.t);
      k.ui.holding = null; k.ui.holdSent = false;
      k.send(h.sent ? { type: 'release', module: h.m } : { type: 'tap', module: h.m }); k.repaint();
    };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    el.addEventListener('contextmenu', e => { if (e.target.closest('[data-press]')) e.preventDefault() });
  },

  css: `
.dd-chip{--pc:#666;display:inline-block;background:var(--pc);color:#fff;font:700 15px/1.2 Inter,sans-serif;padding:3px 10px;border-radius:99px;vertical-align:middle;white-space:nowrap}
.dd-chip.big{font-size:clamp(28px,4vw,48px);padding:6px 26px;font-family:"Chakra Petch",Inter,sans-serif}
.dd-label{font:700 13px/1.3 Inter,sans-serif;text-transform:uppercase;letter-spacing:.12em;color:#9aa1a9;margin-bottom:6px}
.dd-lamp{width:16px;height:16px;border-radius:50%;background:#4a4e55;display:inline-block;box-shadow:inset 0 0 0 2px rgba(0,0,0,.35);flex:none}
.dd-lamp.red{background:#ff3b30;box-shadow:0 0 12px #ff3b30}
.dd-lamp.led{background:#35e07a;box-shadow:0 0 12px #35e07a}
.dd-lamp.xl{width:44px;height:44px}
/* big screen */
.dd-screen{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(280px,1fr);gap:18px;align-items:start}
@media(max-width:900px){.dd-screen{grid-template-columns:minmax(0,1fr)}}
.dd-stage{background:#2a2d31;color:#e9ecef;border-radius:22px;padding:20px 26px 24px;box-shadow:inset 0 0 0 3px #3a3e44,0 10px 0 #1c1e21;display:grid;gap:18px;align-content:start}
.dd-crew{display:flex;gap:8px;align-items:center;flex-wrap:wrap;border-top:1px solid #3a3e44;padding-top:14px}
.dd-crew .dd-label{margin:0 6px 0 0}
.dd-stop{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;font:700 18px Inter,sans-serif;text-transform:uppercase;letter-spacing:.1em;color:#aab1b9}
.dd-stop .dd-chip{text-transform:none;letter-spacing:0;font-size:20px;margin-left:6px}
.dd-bigclock{font:700 clamp(96px,13vw,180px)/1 "Chakra Petch",monospace;color:#ff3b30;background:#101112;border-radius:16px;text-align:center;padding:18px 0 10px;letter-spacing:.04em;text-shadow:0 0 28px rgba(255,59,48,.55);font-variant-numeric:tabular-nums;box-shadow:inset 0 0 0 2px #000}
.dd-bigclock.low{animation:ddpulse 1s infinite}
.dd-bigclock.dd-final{color:#35e07a;text-shadow:0 0 28px rgba(53,224,122,.45)}
@keyframes ddpulse{50%{opacity:.55}}
.dd-row{display:flex;gap:20px 40px;justify-content:space-between;flex-wrap:wrap;align-items:flex-end}
.dd-biglamps{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
.dd-hint{font-size:22px;color:#cfd4da;margin:0;text-align:center}
.dd-strikemsg{background:#ff3b30;color:#fff;font:700 26px/1.2 "Chakra Petch",sans-serif;text-align:center;padding:12px;border-radius:12px;animation:ddflash .9s ease-out}
@keyframes ddflash{0%{transform:scale(1.06);background:#fff;color:#ff3b30}}
.dd-brief{text-align:center;display:grid;gap:12px;justify-items:center;padding:10px 0}
.dd-bigname{margin:4px 0 8px}
.dd-steps{text-align:left;font-size:22px;line-height:1.45;margin:0;padding-left:28px;max-width:760px}
.dd-steps li{margin:4px 0}
.dd-steps.sm{font-size:16px;padding-left:22px}
.dd-cta{display:flex;justify-content:center}
.dd-hbtn{min-height:76px!important;font:700 30px "Chakra Petch",sans-serif!important;padding:0 56px!important;border-radius:40px!important;box-shadow:0 6px 0 #a63f00;letter-spacing:.04em}
.dd-hbtn:active{transform:translateY(4px);box-shadow:0 2px 0 #a63f00}
.dd-result{border-radius:16px;padding:18px 22px;text-align:center;color:#111}
.dd-result.win{background:#35e07a}.dd-result.loss{background:#ff3b30;color:#fff}
.dd-result p{margin:4px 0 0;font-size:20px;font-weight:600}
.dd-rhead{font:700 clamp(30px,4.2vw,54px)/1.05 "Chakra Petch",sans-serif;text-transform:uppercase;letter-spacing:.03em}
.dd-stats{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}
.dd-stats div{background:#1d1f22;border-radius:12px;padding:12px;text-align:center;display:grid}
.dd-stats b{font:700 40px/1.1 "Chakra Petch",sans-serif;color:#fff}
.dd-stats span{font-size:14px;color:#9aa1a9;text-transform:uppercase;letter-spacing:.1em}
.dd-next{display:flex;gap:20px 40px;justify-content:space-between;flex-wrap:wrap;align-items:flex-end}
.dd-sizes{display:flex;gap:8px;flex-wrap:wrap}
.dd-sizes button{background:#1d1f22;color:#e9ecef;border-color:#555}
.dd-sizes button.on{background:#ff6a13;color:#111;border-color:#ff6a13}
.dd-finaltxt{font-size:24px;margin:0}
.dd-board{display:grid;gap:8px;align-content:start}
.dd-total{font:700 72px/1 "Chakra Petch",sans-serif;color:var(--acc)}
.dd-table{width:100%;border-collapse:collapse;font-size:15px}
.dd-table th{text-align:left;font-size:12px;text-transform:uppercase;letter-spacing:.08em;color:var(--mut);padding:4px 6px;border-bottom:1px solid var(--line)}
.dd-table td{padding:6px;border-bottom:1px solid var(--line)}
.dd-win{color:var(--ok);font-weight:600}.dd-loss{color:var(--bad);font-weight:600}
.dd-small{font-size:13px;color:var(--mut);margin-top:6px}
/* phone */
.dd-phud{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#2a2d31;color:#e9ecef;border-radius:12px;padding:8px 14px;margin-bottom:12px;font-size:15px}
.dd-phud b{font:700 20px "Chakra Petch",sans-serif}
.dd-strikes{display:flex;gap:6px;align-items:center}
.dd-strikes small{font-size:11px;text-transform:uppercase;letter-spacing:.1em;color:#9aa1a9;margin-right:2px}
.dd-say{margin:0 0 10px;font-size:16px}
.dd-h{font-size:26px;margin:16px 0 4px}
.dd-case{background:#2a2d31;border-radius:18px;padding:12px;box-shadow:inset 0 0 0 3px #3a3e44,0 6px 0 #1c1e21;color:#e9ecef;margin-bottom:12px}
.dd-sealed{text-align:center;padding:22px 12px}
.dd-sealtxt{font:700 26px "Chakra Petch",sans-serif;letter-spacing:.12em;text-transform:uppercase;color:#ff6a13;margin-top:12px}
.dd-sealed p{margin:2px 0 0;color:#aab1b9}
.dd-hud{display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:12px}
.dd-clock{display:inline-block;font:700 40px/1 "Chakra Petch",monospace;color:#ff3b30;background:#101112;padding:6px 12px;border-radius:8px;font-variant-numeric:tabular-nums;letter-spacing:.04em;text-shadow:0 0 12px rgba(255,59,48,.5)}
.dd-serial{background:#f4f1e8;color:#222;font:700 16px/1 "Chakra Petch",monospace;padding:8px 10px;border-radius:4px;letter-spacing:.04em}
.dd-serial small{display:block;font:700 9px Inter,sans-serif;letter-spacing:.14em;color:#777;margin-bottom:3px}
.dd-msg{background:#ff3b30;color:#fff;font-weight:700;border-radius:10px;padding:8px 12px;margin:0 0 12px}
.dd-mods{display:grid;gap:12px}
.dd-mod{background:#34383d;border-radius:12px;padding:12px;position:relative;box-shadow:inset 0 0 0 1px #474c53}
.dd-mod h3{font:700 14px/1.2 "Chakra Petch",sans-serif;color:#cfd4da;margin:0 0 10px;padding-right:26px;letter-spacing:.06em;text-transform:uppercase}
.dd-mod .dd-ok{position:absolute;top:12px;right:12px;width:14px;height:14px;border-radius:50%;background:#555}
.dd-mod.done{box-shadow:inset 0 0 0 2px #35e07a;padding:10px 12px}
.dd-mod.done h3{margin:0;color:#35e07a}
.dd-mod.done .dd-ok{top:10px;background:#35e07a;box-shadow:0 0 10px #35e07a}
.dd-case button{font-family:"Chakra Petch",Inter,sans-serif}
.dd-k{background:#1d1f22!important;color:#eee!important;border-color:#555!important}
.dd-k.on{background:#35e07a!important;color:#06210f!important;border-color:#35e07a!important}
.dd-wires{display:grid;gap:8px}
.dd-wire{all:unset;cursor:pointer;display:grid;grid-template-columns:22px minmax(0,1fr) 60px;align-items:center;gap:8px;min-height:40px}
.dd-wire:focus-visible{outline:3px solid #ff6a13}
.dd-wn{font:700 14px "Chakra Petch",monospace;color:#9aa1a9;text-align:center}
.dd-wbar{height:18px;border-radius:9px;background:var(--wc);box-shadow:inset 0 -3px 0 rgba(0,0,0,.25)}
.dd-wl{font:600 12px Inter,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#aab1b9}
.dd-wire.cut .dd-wbar{background:repeating-linear-gradient(90deg,var(--wc) 0 30%,transparent 30% 70%,var(--wc) 70%);opacity:.55}
.dd-wire.cut .dd-wl::after{content:' · cut'}
.dd-wire:disabled{cursor:default}
.dd-flag{display:flex;justify-content:space-between;align-items:center;gap:8px;font:700 15px "Chakra Petch",monospace;margin-bottom:8px}
.dd-flag button{min-width:76px}
.dd-lampline{display:flex;align-items:center;gap:8px;margin-bottom:10px;font:600 13px Inter,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:#aab1b9}
.dd-lampline .dd-lamp{width:22px;height:22px}
.dd-ver{display:flex;gap:10px;align-items:center;margin-bottom:8px;font:700 26px "Chakra Petch",monospace}
.dd-chan{font-size:13px;padding:3px 8px;border-radius:4px;background:#f4f1e8;color:#222}
.dd-entry{background:#101112;color:#35e07a;font:700 26px/1 "Chakra Petch",monospace;padding:8px 12px;border-radius:6px;min-height:44px;margin-bottom:8px;letter-spacing:.2em}
.dd-keys{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.dd-keys button{padding:0;min-height:48px;font-size:20px}
.dd-two{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}
.dd-press{width:100%;min-height:110px;border-radius:60px;font:700 28px "Chakra Petch",sans-serif;letter-spacing:.08em;border:0!important;box-shadow:0 7px 0 rgba(0,0,0,.45);touch-action:none;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
.dd-press.down{transform:translateY(5px);box-shadow:0 2px 0 rgba(0,0,0,.45)}
body.kpausedbody .dd-press{pointer-events:none;opacity:.45}
.dd-strip{height:16px;border-radius:8px;margin-top:12px;background:#444;transition:background .15s}
.dd-cap{font-size:13px;color:#aab1b9;margin:6px 0 0;text-align:center}
.dd-merge{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.dd-merge button{min-height:56px;font-size:18px;position:relative}
.dd-merge button.on{opacity:1}
.dd-merge i{position:absolute;top:4px;left:8px;font:700 12px Inter,sans-serif;font-style:normal}
.dd-pager{background:#9fb59a;color:#18230f;border-radius:8px;padding:10px 12px;font:700 16px/1.35 "Chakra Petch",monospace;box-shadow:inset 0 0 0 3px #6e8566;margin-bottom:8px;display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center}
.dd-pager .dd-lamp{width:26px;height:26px;grid-row:span 2}
.dd-pager small{font-size:12px;letter-spacing:.1em}
.dd-cn{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.dd-cn div{display:grid;gap:4px}
.dd-cn button{min-height:40px;padding:0;font-size:16px}
.dd-cn b{background:#101112;color:#35e07a;font:700 30px/1.3 "Chakra Petch",monospace;text-align:center;border-radius:6px}
.dd-solo{margin-top:12px}.dd-solo summary{cursor:pointer;font-weight:700;margin-bottom:8px}
.dd-tabs{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px}
.dd-tabs button{flex:none;min-height:40px;font-size:14px;padding:0 12px}
.dd-tabs button.ok:not(.on){color:var(--ok);border-color:var(--ok)}
.dd-others{font-size:14px;color:var(--mut);margin-top:12px}
.dd-binder{background:light-dark(#fff,#1b1d21);color:light-dark(#1d1d1b,#e8e6e1);border:1px solid var(--line);border-left:12px solid #c9cdd3;border-radius:6px;padding:14px 16px;font:17px/1.55 "Source Serif 4",Georgia,serif}
.dd-binder h3{font:700 22px/1.15 "Chakra Petch",sans-serif;margin:14px 0 6px;border-top:1px solid var(--line);padding-top:12px}
.dd-binder .dd-serialnote{font-size:15px;background:light-dark(#fff6e5,#2a2418);border-radius:6px;padding:8px 10px;margin:0}
.dd-binder ol{padding-left:22px;margin:6px 0}.dd-binder li{margin:4px 0}
.dd-binder p{margin:6px 0}
.dd-binder table{border-collapse:collapse;width:100%;font:13px Inter,sans-serif;margin:6px 0}
.dd-binder th,.dd-binder td{border:1px solid var(--line);padding:5px 4px;text-align:center}
.dd-binder th{font-size:10px;letter-spacing:0;line-height:1.2;padding:5px 2px}
.dd-binder td:first-child,.dd-binder th:first-child{text-align:left;white-space:nowrap}
.dd-binder code{font:700 15px "Chakra Petch",monospace}
.dd-swatch{display:inline-block;width:12px;height:12px;border-radius:50%;vertical-align:-1px;margin-right:4px;box-shadow:inset 0 0 0 1px rgba(0,0,0,.3)}
.dd-train{margin:8px 0;font:14px/1.9 Inter,sans-serif}
.dd-train b{display:block;font:700 14px "Chakra Petch",sans-serif;line-height:1.3}
.dd-train code{font:600 13px "Chakra Petch",monospace;background:light-dark(#f1f2f4,#262a2f);border-radius:4px;padding:1px 6px;white-space:nowrap}
.dd-words{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px 8px;font:700 16px "Chakra Petch",monospace;margin:8px 0}
.dd-donepage{background:var(--ok);color:#fff;border-radius:6px;padding:6px 10px;font:600 15px Inter,sans-serif}
`,
};

// ---- the Defuser's console
function consoleHTML(con, v, c, live) {
  const lock = !live || v.phase !== 'live';
  const ui = c.ui || {};
  const ls = v.lastStrike;
  const mods = con.mods.map((m, i) => {
    const head = `<span class="dd-ok"></span><h3>Module ${i + 1} · ${TITLE[m.type]}${m.done ? ' · defused' : ''}</h3>`;
    if (m.done) return `<div class="dd-mod done">${head}</div>`;
    const dis = lock ? 'disabled' : '';
    const k = `${con.cid}_${i}`;
    let body = '';
    if (m.type === 'wires') {
      body = `<div class="dd-wires">${m.colors.map((col, w) => { const cut = m.cut.includes(w); return `<button class="dd-wire ${cut ? 'cut' : ''}" style="--wc:${WIRE[col]}" data-act="cut" data-module="${i}" data-wire="${w}" aria-label="Cut wire ${w + 1}, ${col}" ${dis || (cut ? 'disabled' : '')}><span class="dd-wn">${w + 1}</span><span class="dd-wbar"></span><span class="dd-wl">${col}</span></button>` }).join('')}</div><p class="dd-cap">Tap a wire to cut it.</p>`;
    } else if (m.type === 'flags') {
      const bits = /^[01]{4}$/.test(ui['fl' + k] || '') ? ui['fl' + k] : m.start.join('');
      body = `<div class="dd-lampline">Status lamp <i class="dd-lamp" style="background:${LAMP[m.lamp]};box-shadow:0 0 12px ${LAMP[m.lamp]}"></i> ${m.lamp}</div>
        ${FLAGS.map((f, j) => { const on = bits[j] === '1'; const nb = bits.slice(0, j) + (on ? '0' : '1') + bits.slice(j + 1); return `<div class="dd-flag">${f}<button class="dd-k ${on ? 'on' : ''}" data-ui="fl${k}" data-v="${nb}" ${dis}>${on ? 'ON' : 'OFF'}</button></div>` }).join('')}
        <button class="dd-k wide" data-act="apply" data-module="${i}" data-bits="${bits}" ${dis}>Apply flags</button>`;
    } else if (m.type === 'version') {
      const entry = /^\d{0,3}$/.test(ui['pin' + k] || '') ? (ui['pin' + k] || '') : '';
      body = `<div class="dd-ver">v${m.maj}.${m.min}.${m.pat}<span class="dd-chan">${m.ch}</span></div><div class="dd-entry">${entry || '_'}</div>
        <div class="dd-keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map(n => `<button class="dd-k" data-ui="pin${k}" data-v="${entry.length < 3 ? entry + n : entry}" ${dis}>${n}</button>`).join('')}</div>
        <div class="dd-two"><button class="dd-k" data-ui="pin${k}" data-v="" ${dis}>Clear</button><button class="dd-k" data-act="pin" data-module="${i}" data-value="${entry}" data-ui="pin${k}" data-v="" ${dis || (entry ? '' : 'disabled')}>Enter</button></div>`;
    } else if (m.type === 'button') {
      const holding = ui.holding === String(i);
      const strip = m.strip && holding ? STRIPC[m.strip] : '#444';
      body = `<button class="dd-press ${holding ? 'down' : ''}" data-press="${i}" style="background:${BTN[m.color]};color:${m.color === 'yellow' || m.color === 'white' ? '#222' : '#fff'}" aria-label="${m.color} button labelled ${m.label}" ${dis}>${m.label}</button>
        <div class="dd-strip" style="background:${strip}"></div>
        <p class="dd-cap">${holding ? (m.strip ? `Holding. The strip is <b>${m.strip.toUpperCase()}</b>. Let go at the right moment.` : 'Holding…') : `A ${m.color} button. Tap it, or press and hold.`}</p>`;
    } else if (m.type === 'merge') {
      body = `<div class="dd-merge">${m.names.map((n, j) => { const at = m.merged.indexOf(j); return `<button class="dd-k ${at >= 0 ? 'on' : ''}" data-act="merge" data-module="${i}" data-i="${j}" ${dis || (at >= 0 ? 'disabled' : '')}>${at >= 0 ? `<i>#${at + 1}</i>` : ''}${esc(n)}</button>` }).join('')}</div><p class="dd-cap">Tap the branches in the order they should merge.</p>`;
    } else if (m.type === 'pager') {
      body = `<div class="dd-pager"><span>${m.service.toUpperCase()}</span><i class="dd-lamp" style="background:${SEV[m.sev]};box-shadow:0 0 12px ${SEV[m.sev]}"></i><span>${m.metric} <small>${esc(m.reading)}</small></span></div>
        <p class="dd-cap" style="margin:0 0 8px">Severity light: ${m.sev}</p>
        <div class="dd-two">${PAGER_ACTS.map(([key, label]) => `<button class="dd-k" data-act="pager" data-module="${i}" data-choice="${key}" ${dis}>${label}</button>`).join('')}</div>`;
    } else if (m.type === 'codename') {
      const raw = String(ui['cn' + k] || ''), pos = /^\d(,\d){4}$/.test(raw) ? raw.split(',').map(Number) : [...m.start];
      const word = pos.map((p, j) => m.cols[j][p]).join('');
      const at = (j, d) => pos.map((p, x) => x === j ? (p + d + 5) % 5 : p).join(',');
      body = `<div class="dd-cn">${m.cols.map((col, j) => `<div><button class="dd-k" data-ui="cn${k}" data-v="${at(j, -1)}" aria-label="Letter ${j + 1} up" ${dis}>▲</button><b>${col[pos[j]]}</b><button class="dd-k" data-ui="cn${k}" data-v="${at(j, 1)}" aria-label="Letter ${j + 1} down" ${dis}>▼</button></div>`).join('')}</div>
        <button class="dd-k wide" style="margin-top:8px" data-act="codename" data-module="${i}" data-word="${word}" ${dis}>Ship as ${word}</button>`;
    }
    return `<div class="dd-mod">${head}${body}</div>`;
  }).join('');
  const clock = v.phase === 'live' ? (c.left != null ? fmt(c.left) : fmt(v.time)) : fmt((v.result && v.result.left) || 0);
  return `<div class="dd-case"><div class="dd-hud"><div class="dd-clock">${clock}</div><div class="dd-serial"><small>BUILD SERIAL</small>${con.serial}</div></div>
    ${ls && !ls.old && v.phase === 'live' ? `<p class="dd-msg">Strike ${ls.n}: ${esc(ls.why)}</p>` : ''}
    <div class="dd-mods">${mods}</div></div>`;
}

// ---- the runbook pages (Experts' phones)
const sw = c => `<span class="dd-swatch" style="background:${c}"></span>`;
const SERIAL_NOTE = `<p class="dd-serialnote"><b>Ask the Defuser for the build serial first.</b> Several rules depend on it. A vowel means A, E, I, O or U. Even digits are 0, 2, 4, 6 and 8.</p>`;
const PAGES = {
  wires: () => `<h3>Wires</h3><p>Wires are counted from the top. Follow the first rule that applies. Cut only one wire.</p>
    <ol><li>If the serial ends in an even digit and there is a black wire, cut the first black wire.</li><li>Otherwise, if there are no red wires, cut the last wire.</li><li>Otherwise, count the red wires. Cut the wire at that position.</li></ol>
    <p>Example: red, blue, red, yellow with a serial ending in 3. Two red wires, so cut wire 2.</p>`,
  flags: () => `<h3>Feature flags</h3><p>Look at the status lamp. Set the flags to match its row, then press Apply.</p>
    <table><thead><tr><th>Lamp</th><th>DARK_<wbr>LAUNCH</th><th>CANARY</th><th>KILL_<wbr>SWITCH</th><th>CACHE_<wbr>V2</th></tr></thead><tbody>
    ${Object.entries(LAMP_TABLE).map(([l, row]) => `<tr><td>${sw(LAMP[l])}${l[0].toUpperCase() + l.slice(1)}</td>${row.map(b => `<td>${b ? 'on' : 'off'}</td>`).join('')}</tr>`).join('')}</tbody></table>
    <p>If the serial has a vowel, flip the CACHE_V2 setting from the table.</p>`,
  version: () => `<h3>Version pin</h3><p>Read the version as major.minor.patch and the channel tag next to it.</p>
    <ol><li>If the channel is <code>RC</code>, enter the minor number times the patch number.</li><li>If the channel is <code>STABLE</code>, enter major plus minor plus patch.</li><li>If the channel is <code>BETA</code>, enter the major number times 10, plus the patch number.</li><li>Then, if the serial ends in an odd digit, add 10 to your answer.</li></ol>
    <p>Example: <code>v2.4.3 RC</code> with a serial ending in 7 is 4 × 3 + 10 = <b>22</b>. Press Enter to submit.</p>`,
  button: () => `<h3>The button</h3><p>Follow the first rule that applies.</p>
    <ol><li>If it says DEPLOY and is red, tap it.</li><li>If it says HOLD, hold it.</li><li>If it is blue, hold it.</li><li>Otherwise, tap it.</li></ol>
    <p>When holding, a strip lights up. Release when the clock shows that digit anywhere.</p>
    <table><thead><tr><th>Strip</th><th>Release on</th></tr></thead><tbody>${Object.entries(STRIP).map(([s, d]) => `<tr><td>${sw(STRIPC[s])}${s[0].toUpperCase() + s.slice(1)}</td><td><b>${d}</b></td></tr>`).join('')}</tbody></table>`,
  merge: () => `<h3>Merge queue</h3><p>Four branches are waiting. Exactly one release train below has all four of them. Merge them in the order they appear on that train, first to last. A wrong merge is a strike; merges already done stay done.</p>
    ${TRAINS.map(([d, b]) => `<div class="dd-train"><b>${d} train</b>${b.map(n => `<code>${n}</code>`).join(' → ')}</div>`).join('')}`,
  pager: () => `<h3>Pager alert</h3><p>The pager shows a service, a metric and a severity light. The reading next to the metric never matters. Follow the first rule that applies.</p>
    <ol><li>If the light is red and the serial has a vowel, <b>Roll back</b>.</li><li>If the metric is CPU or LATENCY on <code>search</code>, <b>Scale up</b>.</li><li>If the metric is ERRORS, <b>Restart</b>.</li><li>If the metric is DISK and the serial ends in an even digit, <b>Escalate</b>.</li><li>If the light is blue, <b>Scale up</b>.</li><li>Otherwise, <b>Roll back</b>.</li></ol>`,
  codename: () => `<h3>Release codename</h3><p>The display has five letter wheels. Each wheel turns with ▲ and ▼. Only one codename below can be spelled with the letters on the wheels. Spell it, then press Ship.</p>
    <p>Tip: ask for every letter on wheel 1, then cross off names until one is left.</p>
    <div class="dd-words">${CODENAMES.map(w => `<span>${w}</span>`).join('')}</div>`,
};
