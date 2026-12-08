// Insider Threat: one badge on the office floor plan is quietly revoking prod access.
// Rules run on the big screen (host). Roles, lockouts, room sightings and votes only ever go out in each phone's sealed view.
import { esc, shuffle, plural } from '../../shared/util.js';

const ROOMS = ['Server Room', 'Design Lab', 'War Room', 'Kitchen', 'Deploy Bay'];
const START = 'Kitchen';
const TASK = { 'Server Room': 'Reconnect the cables', 'Design Lab': 'Fix the feature flags', 'War Room': 'Triage the pages', 'Kitchen': 'Brew the coffee', 'Deploy Bay': 'Approve the release' };
const ROLES_SEC = 15, VOTE_SEC = 35, REVEAL_SEC = 14;
const DEPLOY_MS = 4000;
const CABLES = [['red', '#e03131'], ['blue', '#1971c2'], ['amber', '#f08c00'], ['green', '#2f9e44'], ['violet', '#9c36b5']];
const FLAGS = ['new_checkout', 'dark_mode', 'beta_search', 'fast_deploy', 'ai_summaries', 'v2_billing', 'big_red_button', 'legacy_login', 'free_shipping', 'chaos_monkey', 'read_only_mode', 'holiday_theme'];
const PAGES_P1 = ['Checkout returning 500s', 'Login down in Europe', 'Payments queue stuck', 'Prod database 98% full', 'API p99 over 8 seconds', 'TLS cert expires in 1 hour', 'Search returns nothing', 'App crash spike on iOS', 'Orders not reaching the warehouse', 'Password reset emails bouncing'];
const PAGES_LOW = [['P3', 'Flaky test in CI'], ['P4', 'Typo on the status page'], ['P3', 'Staging slow again'], ['P4', 'Lint warning in utils'], ['P3', 'Docs link returns 404'], ['P4', 'Unused feature flag'], ['P3', 'Dependabot PR waiting'], ['P2', 'Dashboard loads slowly'], ['P2', 'Disk 70% on build agent'], ['P4', 'Old branches not deleted']];
const BREWS = [
  ['Brew the coffee', ['Grind the beans', 'Tamp it down', 'Pull the shot', 'Pour it out']],
  ['Make the tea', ['Boil the kettle', 'Warm the pot', 'Add the tea', 'Steep three minutes']],
  ['Refill the snacks', ['Open the box', 'Sort by flavor', 'Fill the jars', 'Flatten the box']],
];
const SAY = ['Where were you?', 'Who did you see, and when?', 'Who was alone?', 'Whose story changed?', 'Who claimed a task the bar never showed?'];

const nm = (c, id) => esc((c.byId[id] || {}).name || 'Someone');
const alive = S => S.order.filter(id => !S.out[id]);
const ins = S => S.order.filter(id => S.role[id] === 'ins');
const sec = S => Math.floor(S.clock / 1000);
const mmss = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const opt = (ctx, k, d) => (ctx.opts && ctx.opts[k] != null ? +ctx.opts[k] : d);
function log(S, t) { S.log.unshift(t); S.log.length = Math.min(S.log.length, 30) }

function makeTask(S, room, rnd) {
  const t = { id: ++S.seq, room, t0: S.clock, kind: room };
  if (room === 'Server Room') { const L = shuffle(CABLES, rnd).slice(0, 3); t.L = L; t.R = shuffle(L, rnd) }
  else if (room === 'Design Lab') { const names = shuffle(FLAGS, rnd).slice(0, 4); let want; do { want = names.map(() => rnd() < .5 ? 1 : 0) } while (want.filter(Boolean).length < 2); t.flags = names; t.want = want.join('') }
  else if (room === 'War Room') { const p1 = shuffle(PAGES_P1, rnd).slice(0, 2 + (rnd() < .5 ? 1 : 0)).map(x => ['P1', x]); t.pages = shuffle([...p1, ...shuffle(PAGES_LOW, rnd).slice(0, 5 - p1.length)], rnd) }
  else if (room === 'Kitchen') { const [title, steps] = BREWS[Math.floor(rnd() * BREWS.length)]; t.title = title; t.steps = steps; t.order = shuffle([0, 1, 2, 3], rnd) }
  else if (room === 'Deploy Bay') t.ver = `v${2 + Math.floor(rnd() * 3)}.${Math.floor(rnd() * 30)}.${Math.floor(rnd() * 9)}`;
  return t;
}
// Everyone in a room sees everyone else there, and any locked-out badge lying in it.
function sightings(S) {
  for (const id of alive(S)) {
    const e = S.hist[id][S.hist[id].length - 1]; if (!e || e.b != null) continue;
    for (const o of alive(S)) if (o !== id && S.at[o] === S.at[id] && !e.saw.includes(o)) e.saw.push(o);
    for (const l of S.locks) if (l.shift === S.shift && l.room === S.at[id] && !(e.body || []).includes(l.id)) (e.body = e.body || []).push(l.id);
  }
}
function closeHist(S, id) { const e = S.hist[id] && S.hist[id][S.hist[id].length - 1]; if (e && e.b == null) e.b = sec(S) }
function enter(S, id, room, rnd) {
  closeHist(S, id);
  S.at[id] = room; S.hist[id].push({ sh: S.shift, r: room, a: sec(S), b: null, saw: [] });
  S.task[id] = (S.done[id] || []).includes(room) ? null : makeTask(S, room, rnd);
  sightings(S);
}
function winCheck(S, ctx) {
  if (S.phase === 'over') return true;
  const inIns = alive(S).filter(id => S.role[id] === 'ins').length, inEng = alive(S).length - inIns;
  let w = null, why = '';
  if (S.prog >= S.goal) { w = 'eng'; why = 'tasks' }
  else if (!inIns) { w = 'eng'; why = 'caught' }
  else if (inIns >= inEng) { w = 'ins'; why = 'outnumber' }
  if (!w) return false;
  S.phase = 'over'; S.winner = w; S.why = why; ctx.stopTimer();
  for (const id of S.order) closeHist(S, id);
  for (const id in S.out) S.out[id].seen = true;
  log(S, w === 'eng' ? (why === 'tasks' ? 'Every task done. The Engineers win.' : 'Every Insider escorted out. The Engineers win.') : `${ins(S).length > 1 ? 'The Insiders win' : 'The Insider wins'}: they now match the Engineers still in.`);
  return true;
}
function startShift(S, ctx) {
  S.phase = 'work'; S.clock = 0; S.last = ctx.now; S.meet = null; S.reveal = null; S.ready = {}; S.votes = {}; S.note = {};
  for (const id of S.order) if (S.out[id]) delete S.at[id];
  const cd = opt(ctx, 'cd', 30) * 1000;
  for (const id of alive(S)) { S.done[id] = []; S.at[id] = null; enter(S, id, START, ctx.rand); if (S.role[id] === 'ins') S.cd[id] = Math.round(cd / 2) }
  log(S, `Shift ${S.shift} started. Everyone badged in at the ${START}.`);
  ctx.timer(opt(ctx, 'shift', 75));
}
function startMeeting(S, ctx, by) {
  const bodies = S.locks.filter(l => l.shift === S.shift);
  for (const l of bodies) { l.found = true; S.out[l.id].seen = true }
  for (const id of S.order) closeHist(S, id);
  S.meet = { kind: bodies.length ? 'alarm' : 'standup', bodies: bodies.map(l => ({ id: l.id, room: l.room })), by: by || null, room: by ? S.at[by] : null, sec: sec(S) };
  S.phase = 'meet'; S.ready = {};
  const name = id => (ctx.byId[id] || {}).name || 'Someone';
  if (by) log(S, `${name(by)} raised the alarm in the ${S.at[by]}.`);
  for (const l of bodies) log(S, `${name(l.id)} was found locked out of prod in the ${l.room}.`);
  if (!bodies.length) log(S, `Shift ${S.shift} ended. No lockouts this time. Stand-up.`);
  ctx.timer(opt(ctx, 'talk', 60));
}
function startVote(S, ctx) { S.phase = 'vote'; S.votes = {}; ctx.timer(VOTE_SEC) }
function count(S, ctx) {
  const voters = alive(S), tally = {};
  for (const v of voters) { const t = S.votes[v] && (S.votes[v] === 'skip' || !S.out[S.votes[v]]) ? S.votes[v] : null; if (t) (tally[t] = tally[t] || []).push(v) }
  const rows = Object.entries(tally).sort((a, b) => b[1].length - a[1].length);
  const top = rows[0], tie = rows[1] && top && rows[1][1].length === top[1].length;
  const ej = !top || tie || top[0] === 'skip' ? null : top[0];
  S.reveal = { rows, ej, role: ej ? S.role[ej] : null, tie: !!tie, none: voters.filter(v => !S.votes[v]), shift: S.shift };
  const name = id => (ctx.byId[id] || {}).name || 'Someone';
  if (ej) {
    S.out[ej] = { how: 'escorted', shift: S.shift, seen: true };
    log(S, `${name(ej)} was escorted out. ${S.role[ej] === 'ins' ? 'They were the Insider!' : 'They were an Engineer.'}`);
  } else log(S, tie ? 'The vote was tied. Nobody was escorted out.' : 'The team skipped. Nobody was escorted out.');
  S.votes = {};
  if (winCheck(S, ctx)) return;
  S.phase = 'reveal'; ctx.timer(REVEAL_SEC);
}
function nextShift(S, ctx) { S.shift++; startShift(S, ctx) }
function advance(S, ctx) {
  if (S.phase === 'roles') startShift(S, ctx);
  else if (S.phase === 'work') startMeeting(S, ctx, null);
  else if (S.phase === 'meet') startVote(S, ctx);
  else if (S.phase === 'vote') count(S, ctx);
  else if (S.phase === 'reveal') nextShift(S, ctx);
}

export default {
  id: 'insider-threat',
  name: 'Insider Threat',
  tagline: 'One badge on the office floor plan is quietly revoking prod access. Do your tasks, remember who you saw where, and vote them out.',
  players: '5 to 10 players', time: '15 min',
  min: 5, max: 10,
  theme: { acc: '#3557d6', acc2: '#e0392b', font: 'Archivo, Inter, sans-serif', bg: 'light-dark(#ffffff,#0e1116)', ink: 'light-dark(#141821,#edf0f5)', mut: 'light-dark(#5a6372,#9ca6b5)', pan: 'light-dark(#f1f3f7,#171b22)', line: 'light-dark(#d6dbe3,#2b313b)' },
  rules: [
    'Everyone gets a secret role on their phone. One player is the <b>Insider</b> (two in big games). Everyone else is an <b>Engineer</b>.',
    'In each shift, pick a room on your phone and do its task. Engineers\' tasks fill the team bar on the big screen.',
    'Your phone shows who is in the room with you right now, and keeps a record of where you were and who you saw.',
    'The Insider fakes tasks and, now and then, locks out someone who is in the same room. Find a locked-out badge? Raise the alarm.',
    'Meetings: talk it over out loud, then vote in secret on your phone to escort someone out, or skip.',
    'Engineers win by filling the task bar or escorting out every Insider. Insiders win once they match the Engineers still in.',
    'Locked out or escorted out? You\'re out. Keep watching, but no hints about what you saw.',
  ],
  options: [
    { key: 'insiders', label: 'Insiders', choices: [[1, '1 Insider'], [2, '2 Insiders (8+ players)']], def: 1 },
    { key: 'shift', label: 'Shift length', choices: [[75, '75 seconds'], [60, '60 seconds'], [90, '90 seconds']], def: 75 },
    { key: 'talk', label: 'Meeting talk time', choices: [[60, '60 seconds'], [45, '45 seconds'], [90, '90 seconds'], [120, '2 minutes']], def: 60 },
    { key: 'goal', label: 'Task bar', choices: [[8, 'Normal (8 per Engineer)'], [6, 'Short (6 each)'], [11, 'Long (11 each)']], def: 8 },
    { key: 'cd', label: 'Lockout cooldown', choices: [[30, '30 seconds'], [20, '20 seconds'], [45, '45 seconds']], def: 30 },
  ],

  setup(players, opts, ctx) {
    const order = players.map(p => p.id);
    const k = (+opts.insiders === 2 && order.length >= 8) ? 2 : 1;
    const bad = shuffle(order, ctx.rand).slice(0, k);
    const S = {
      phase: 'roles', shift: 1, clock: 0, last: ctx.now, seq: 0, order,
      role: Object.fromEntries(order.map(id => [id, bad.includes(id) ? 'ins' : 'eng'])),
      out: {}, at: {}, hist: Object.fromEntries(order.map(id => [id, []])), done: {}, task: {}, cd: {}, tasksBy: {}, fakes: {},
      prog: 0, goal: (order.length - k) * (+opts.goal || 8), nIns: k,
      locks: [], note: {}, meet: null, ready: {}, votes: {}, reveal: null, winner: null, why: '', log: [],
    };
    log(S, `${plural(k, 'Insider')} among ${order.length} badges. Check your phone in private.`);
    ctx.timer(ROLES_SEC);
    return S;
  },

  act(S, pid, a, ctx) {
    if (S.phase === 'over') return;
    const host = pid === '@host', me = !host && S.role[pid] && !S.out[pid];
    const name = id => (ctx.byId[id] || {}).name || 'Someone';
    if (a.type === 'start' && S.phase === 'roles' && host) return startShift(S, ctx);
    if (a.type === 'ready' && S.phase === 'roles' && S.role[pid]) { S.ready[pid] = true; if (S.order.every(id => S.ready[id])) startShift(S, ctx); return }
    if (a.type === 'callvote' && S.phase === 'meet' && host) return startVote(S, ctx);
    if (a.type === 'ready' && S.phase === 'meet' && me) { S.ready[pid] = true; if (alive(S).every(id => S.ready[id])) startVote(S, ctx); return }
    if (a.type === 'close' && S.phase === 'vote' && host) return count(S, ctx);
    if (a.type === 'next' && S.phase === 'reveal' && host) return nextShift(S, ctx);
    if (a.type === 'vote' && S.phase === 'vote' && me && !S.votes[pid]) {
      const t = String(a.target || '');
      if (t !== 'skip' && (t === pid || !S.role[t] || S.out[t])) return;
      S.votes[pid] = t;
      if (alive(S).every(id => S.votes[id])) count(S, ctx);
      return;
    }
    if (S.phase !== 'work' || !me) return;
    if (a.type === 'move' && ROOMS.includes(a.room) && S.at[pid] !== a.room) { enter(S, pid, a.room, ctx.rand); return }
    if (a.type === 'task') {
      const t = S.task[pid];
      if (!t || String(t.id) !== String(a.id) || S.at[pid] !== t.room) return;
      if (t.room === 'Deploy Bay' && S.clock - t.t0 < DEPLOY_MS) return;
      S.task[pid] = null; S.done[pid].push(t.room);
      const e = S.hist[pid][S.hist[pid].length - 1]; if (e) e.did = true;
      if (S.role[pid] === 'ins') S.fakes[pid] = (S.fakes[pid] || 0) + 1;
      else { S.prog++; S.tasksBy[pid] = (S.tasksBy[pid] || 0) + 1 }
      winCheck(S, ctx);
      return;
    }
    if (a.type === 'lock' && S.role[pid] === 'ins') {
      const v = String(a.target || ''), room = S.at[pid];
      if ((S.cd[pid] || 0) > S.clock || !S.role[v] || S.out[v] || S.role[v] === 'ins' || S.at[v] !== room) return;
      const wit = alive(S).filter(id => id !== pid && id !== v && S.at[id] === room);
      S.out[v] = { how: 'locked', shift: S.shift, room, seen: false };
      closeHist(S, v);
      S.locks.push({ id: v, by: pid, room, shift: S.shift, s: sec(S), wit, found: false });
      S.cd[pid] = S.clock + opt(ctx, 'cd', 30) * 1000;
      S.task[v] = null;
      for (const w of wit) S.note[w] = `${name(v)} was just locked out of prod right here in the ${room}. Someone in this room did it.`;
      sightings(S);
      winCheck(S, ctx);
      return;
    }
    if (a.type === 'alarm' && S.locks.some(l => l.shift === S.shift && !l.found && l.room === S.at[pid])) { startMeeting(S, ctx, pid); return }
  },

  timeout(S, ctx) { advance(S, ctx) },
  skip(S, ctx) { advance(S, ctx) },

  // The shift clock only runs while the game runs, so Pause also pauses cooldowns and the deploy pipeline.
  tick(S, ctx) {
    const dt = Math.max(0, Math.min(2000, ctx.now - (S.last || ctx.now))); S.last = ctx.now;
    if (S.phase !== 'work') return false;
    const before = sec(S); S.clock += dt;
    return sec(S) !== before;
  },

  leave(S, pid, ctx) {
    if (!S.role[pid]) return;
    S.order = S.order.filter(id => id !== pid);
    for (const k of ['role', 'out', 'at', 'hist', 'done', 'task', 'cd', 'ready', 'votes', 'note']) delete S[k][pid];
    for (const v in S.votes) if (S.votes[v] === pid) delete S.votes[v];
    S.locks = S.locks.filter(l => l.id !== pid);
    if (S.phase === 'over') return;
    if (winCheck(S, ctx)) return;
    if (S.phase === 'roles' && S.order.every(id => S.ready[id])) startShift(S, ctx);
    else if (S.phase === 'meet' && alive(S).every(id => S.ready[id])) startVote(S, ctx);
    else if (S.phase === 'vote' && alive(S).every(id => S.votes[id])) count(S, ctx);
  },

  view(S) {
    const over = S.phase === 'over';
    const publicOut = S.order.filter(id => S.out[id] && S.out[id].seen);
    const v = {
      phase: S.phase, shift: S.shift, prog: S.prog, goal: S.goal, nIns: S.nIns, order: S.order,
      insOut: publicOut.filter(id => S.out[id].how === 'escorted' && S.role[id] === 'ins').length,
      outs: publicOut.map(id => ({ id, how: S.out[id].how, shift: S.out[id].shift, room: S.out[id].room || null })),
      meet: S.meet, ready: Object.keys(S.ready), voted: S.phase === 'vote' ? Object.keys(S.votes) : [],
      reveal: S.reveal, log: S.log.slice(0, 10), over, winner: S.winner, why: S.why,
    };
    // Headcounts only (locked-out badges stay where they fell, so counts never give a lockout away).
    if (S.phase === 'work') v.heads = Object.fromEntries(ROOMS.map(r => [r, S.order.filter(id => S.at[id] === r && (!S.out[id] || S.out[id].shift === S.shift)).length]));
    if (over) v.end = { role: S.role, locks: S.locks.map(({ id, by, room, shift, s, wit }) => ({ id, by, room, shift, s, wit })), tasksBy: S.tasksBy, fakes: S.fakes };
    return v;
  },

  mine(S, pid) {
    const role = S.role[pid]; if (!role) return {};
    const out = S.out[pid] ? { how: S.out[pid].how, room: S.out[pid].room || null, shift: S.out[pid].shift } : null;
    const m = { role, out, hist: S.hist[pid] || [], ready: !!S.ready[pid], voted: S.votes[pid] || null, note: S.note[pid] || null };
    if (role === 'ins') { m.mates = ins(S).filter(id => id !== pid); m.fakes = S.fakes[pid] || 0 }
    if (S.phase === 'work' && !out) {
      const room = S.at[pid];
      m.room = room; m.done = S.done[pid] || [];
      m.here = S.order.filter(id => id !== pid && S.at[id] === room && (!S.out[id] || S.out[id].shift === S.shift)).map(id => ({ id, out: !!S.out[id] }));
      m.body = S.locks.some(l => l.shift === S.shift && !l.found && l.room === room);
      const t = S.task[pid];
      if (t) { m.task = { ...t }; if (t.room === 'Deploy Bay') { const e = S.clock - t.t0; m.task.ready = e >= DEPLOY_MS; m.task.pct = Math.min(100, Math.round(e / DEPLOY_MS * 100)) } }
      if (role === 'ins') { m.cd = Math.max(0, Math.ceil(((S.cd[pid] || 0) - S.clock) / 1000)); m.targets = m.here.filter(h => !h.out && S.role[h.id] !== 'ins').map(h => h.id) }
    }
    return m;
  },

  // ------------------------------------------------------------ big screen
  host(v, c) {
    const P = v.phase;
    const B = (id, cls = '') => badge(c, id, cls);
    const outIds = (v.outs || []).map(o => o.id);
    const bodies = (v.meet && v.meet.bodies) || [];
    const hitRooms = ['meet', 'vote', 'reveal'].includes(P) ? bodies.map(b => b.room) : [];
    const rooms = ROOMS.map((r, j) => {
      let inner = '';
      if (P === 'work') { const n = (v.heads || {})[r] || 0; inner = `<div class="it-heads">${'<i></i>'.repeat(n)}</div><div class="it-n">${n ? plural(n, 'badge') : 'empty'}</div>` }
      else if (['meet', 'vote', 'reveal'].includes(P)) inner = `<div class="it-badges">${bodies.filter(b => b.room === r).map(b => B(b.id, 'out')).join('')}</div>`;
      else if (P === 'over') inner = `<div class="it-badges">${v.end.locks.filter(l => l.room === r).map(l => `${B(l.id, 'out')}<span class="it-by">by ${nm(c, l.by)} · shift ${l.shift}</span>`).join('')}</div>`;
      return `<div class="it-room ${j === 3 ? 'wide' : ''} ${hitRooms.includes(r) ? 'hit' : ''}"><h3>${r}</h3><span class="it-task">${TASK[r]}</span>${inner}</div>`;
    }).join('');
    const alarm = P === 'meet' && v.meet && v.meet.kind === 'alarm';
    const pct = Math.min(100, Math.round(v.prog / Math.max(1, v.goal) * 100));
    const legend = { roles: 'The office floor plan. Each room has one task.', work: 'Badges in each room right now. Who they are is on the phones, not here.', meet: 'Everyone has left the floor for the meeting. Only locked-out badges are still on the map.', vote: 'Only locked-out badges are still on the map.', reveal: 'Only locked-out badges are still on the map.', over: 'Every lockout of the game, where it happened and who did it.' }[P];
    const left = v.nIns - v.insOut;
    const still = v.order.filter(id => !outIds.includes(id));
    let step = '', red = false;
    if (P === 'roles') step = `<h2>Badge in</h2><p class="it-lead">Check your phone in private. ${v.nIns > 1 ? `Two of you are <b>Insiders</b>` : `One of you is the <b>Insider</b>`}. Everyone else is an Engineer.</p><p><b>${v.ready.length} of ${v.order.length}</b> ready.</p><div class="kbtnrow"><button class="go big" data-hact="start">Start shift 1</button></div>`;
    else if (P === 'work') step = `<h2>Shift ${v.shift}</h2><p class="it-lead">Pick a room on your phone and do its task. Remember who you see where.</p><p class="note">Find a locked-out badge? Raise the alarm on your phone. The shift ends with a meeting either way.</p>`;
    else if (P === 'meet') {
      red = alarm;
      const by = v.meet.by ? `<p>Alarm raised by ${B(v.meet.by)} in the ${esc(v.meet.room)}.</p>` : (alarm ? '<p>Found when the shift ended.</p>' : '');
      step = `<h2>${alarm ? 'Emergency meeting' : 'Stand-up'}</h2>${alarm ? bodies.map(b => `<p class="it-lead">${B(b.id, 'out')} was locked out of prod in the <b>${esc(b.room)}</b>.</p>`).join('') : '<p class="it-lead">Shift over. Nobody was locked out this time.</p>'}${by}
        <p><b>Talk it over out loud.</b></p><ul class="it-say">${SAY.map(s => `<li>${s}</li>`).join('')}</ul>
        <p><b>${v.ready.length} of ${still.length}</b> ready to vote.</p><div class="kbtnrow"><button class="go big" data-hact="callvote">Start the vote</button></div>`;
    } else if (P === 'vote') { red = true; step = `<h2>Vote on your phone</h2><p class="it-lead">Who do you escort out? Votes are secret until everyone is in.</p><div class="it-badges">${still.map(id => B(id, v.voted.includes(id) ? 'voted' : 'wait')).join('')}</div><p><b>${v.voted.length} of ${still.length}</b> voted.</p><div class="kbtnrow"><button data-hact="close">Close the vote now</button></div>` }
    else if (P === 'reveal' || P === 'over') {
      const rv = v.reveal;
      if (rv) step = `<h2>The vote</h2>${tally(rv, c, B)}${result(rv, c, B)}`;
      if (P === 'reveal') step += `<p>${left === 1 ? '1 Insider is' : `${left} Insiders are`} still in the building.</p><div class="kbtnrow"><button class="go big" data-hact="next">Start shift ${v.shift + 1}</button></div>`;
      else {
        const eng = v.winner === 'eng';
        step = `<div class="it-win ${eng ? 'ok' : 'bad'}">${eng ? 'The Engineers win' : v.nIns > 1 ? 'The Insiders win' : 'The Insider wins'}</div>${rv ? result(rv, c, B) : ''}<p class="it-lead">${{ tasks: 'Every task is done. Prod is safe.', caught: 'Every Insider was escorted out.', outnumber: 'The Insiders now match the Engineers still in. Prod is theirs.' }[v.why] || ''}</p>
          <div class="it-roles">${v.order.map(id => `<div>${B(id, v.end.role[id] === 'ins' ? 'ins' : '')}<span class="${v.end.role[id] === 'ins' ? 'it-ins' : 'mut'}">${v.end.role[id] === 'ins' ? `Insider · ${plural(v.end.fakes[id] || 0, 'fake task')}` : `Engineer · ${plural(v.end.tasksBy[id] || 0, 'task')}`}</span></div>`).join('')}</div>
          ${v.end.locks.length ? `<h3>Lockouts</h3><ul class="log">${v.end.locks.map(l => `<li>Shift ${l.shift}, ${mmss(l.s)}: ${nm(c, l.by)} locked out ${nm(c, l.id)} in the ${esc(l.room)}${l.wit.length ? ` with ${l.wit.map(w => nm(c, w)).join(', ')} watching` : ', alone'}.</li>`).join('')}</ul>` : ''}${rv ? `<h3 style="margin-top:12px">Last vote</h3>${tally(rv, c, B)}` : ''}`;
        red = !eng;
      }
    }
    return `<div class="it-main">
      <section>
        <div class="it-plan">${rooms}${alarm ? '<div class="it-alarm"></div>' : ''}</div>
        <p class="it-legend">${legend}</p>
        <div class="it-prog"><div class="it-progtop"><span>Team tasks</span><b>${v.prog} / ${v.goal}</b></div><div class="it-bar"><b style="width:${pct}%"></b></div></div>
        <div class="it-people"><span class="mut">Still in</span> ${still.map(id => B(id)).join('')}${outIds.length ? `<span class="mut" style="margin-left:8px">Out</span> ${outIds.map(id => B(id, 'out')).join('')}` : ''}</div>
      </section>
      <section class="it-side"><div class="it-step ${red ? 'red' : ''}">${step}</div>
        <div class="card" style="margin-top:14px"><h3>What happened</h3><ul class="log">${v.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div></section>
    </div>`;
  },

  // ------------------------------------------------------------ phone
  phone(v, me, c) {
    const P = v.phase, ui = c.ui || {};
    if (!me || !me.role) return `<div class="kwait"><p class="mut">Getting your badge…</p></div>`;
    const B = (id, cls = '') => badge(c, id, cls);
    const isIns = me.role === 'ins';
    const roleCard = () => `<div class="it-rolecard ${isIns ? 'ins' : ''}"><small>Your secret role</small><b>${isIns ? 'Insider' : 'Engineer'}</b>
      <p>${isIns ? `Fake your tasks. When you are alone with someone, lock them out of prod. Then survive the meetings.${me.mates && me.mates.length ? ` Your fellow Insider: ${me.mates.map(id => B(id)).join(' ')}` : ''}` : `Finish tasks around the office and remember who you see where. ${v.nIns > 1 ? 'Two of your teammates are Insiders' : 'One of your teammates is the Insider'}.`}</p></div>`;
    const peek = ui.role ? `<button class="it-rolechip ${isIns ? 'ins' : ''}" data-ui="role">${isIns ? 'Insider' : 'Engineer'} · hide</button>` : `<button class="it-rolechip" data-ui="role">Show my role</button>`;
    const top = `<div class="it-ptop"><span>${P === 'over' ? 'Game over' : `Shift <b>${v.shift}</b>`} · tasks <b>${v.prog}/${v.goal}</b></span>${P === 'roles' || P === 'over' ? '' : peek}</div>`;
    const hist = (open) => histHTML(me.hist, c, v.shift, open);
    const outMsg = me.out ? `<div class="it-outcard"><b>${me.out.how === 'locked' ? `You were locked out of prod in the ${esc(me.out.room)}.` : 'You were escorted out.'}</b><p>You're out of the game, but stay and watch. No hints about what you saw.</p></div>` : '';

    if (P === 'roles') return `${top}${roleCard()}${me.ready ? `<p class="it-c"><b>Ready.</b> Waiting for the others.</p>` : `<button class="go big wide" data-act="ready">Got it</button>`}<p class="note it-c">Keep your screen to yourself. The shift starts in the ${START}.</p>`;

    if (P === 'over') {
      const won = (v.winner === 'eng') === !isIns;
      return `${top}<div class="it-win ${won ? 'ok' : 'bad'}">${won ? 'You win!' : 'You lose'}</div><p class="it-c">${v.winner === 'eng' ? 'The Engineers win.' : v.nIns > 1 ? 'The Insiders win.' : 'The Insider wins.'} You were ${isIns ? 'the Insider' : 'an Engineer'}.</p>
        <div class="it-roles">${v.order.map(id => `<div>${B(id, v.end.role[id] === 'ins' ? 'ins' : '')}<span class="${v.end.role[id] === 'ins' ? 'it-ins' : 'mut'}">${v.end.role[id] === 'ins' ? 'Insider' : 'Engineer'}</span></div>`).join('')}</div>${hist(false)}`;
    }

    if (P === 'work') {
      if (me.out) return `${top}${outMsg}${hist(true)}`;
      const note = me.note ? `<div class="it-note">${esc(me.note)}</div>` : '';
      const map = `<div class="it-pmap">${ROOMS.map((r, j) => `<button class="${j === 3 ? 'wide' : ''} ${me.room === r ? 'here' : ''}" data-act="move" data-room="${r}" ${me.room === r ? 'disabled' : ''}>${me.done.includes(r) ? '✓ ' : ''}${r}${me.room === r ? '<small>You are here</small>' : ''}</button>`).join('')}</div>`;
      const here = `<div class="it-here"><b>In the ${esc(me.room)} with you</b><div class="it-badges">${me.here.length ? me.here.map(h => h.out ? `${B(h.id, 'out')}` : B(h.id)).join('') : '<span class="mut">Nobody. You\'re alone.</span>'}</div>
        ${me.body ? `<button class="it-alarmbtn big wide" data-act="alarm">Raise the alarm</button><p class="note">A locked-out badge is right here. Call everyone to a meeting.</p>` : ''}</div>`;
      let lock = '';
      if (isIns) {
        const pickd = ui.lk && me.targets.includes(ui.lk) ? ui.lk : null;
        lock = `<div class="it-lock"><b>Lock someone out</b>${me.cd ? `<p class="note">Ready in <b>${me.cd}s</b>. Blend in.</p>` : !me.targets.length ? `<p class="note">Nobody here you can lock out. Find someone alone.</p>` : `<p class="note">${me.here.filter(h => !h.out).length > 1 ? 'Careful: everyone in this room will see it.' : 'Just the two of you. Nobody will see.'}</p><div class="it-targets">${me.targets.map(id => pickd === id ? `<button class="alt" data-act="lock" data-target="${esc(id)}">Tap again to lock out ${nm(c, id)}</button>` : `<button data-ui="lk" data-v="${esc(id)}">${B(id)}</button>`).join('')}</div>`}</div>`;
      }
      const task = me.task ? taskHTML(me.task, ui, isIns) : `<div class="it-task-done"><b>${me.done.includes(me.room) ? 'Task done here.' : 'No task.'}</b> <span class="note">Move to another room for the next one.</span></div>`;
      return `${top}${note}${map}${here}${lock}${task}${hist(false)}`;
    }

    const bodies = (v.meet && v.meet.bodies) || [];
    const head = v.meet ? `<div class="it-meet ${v.meet.kind === 'alarm' ? 'red' : ''}"><b>${v.meet.kind === 'alarm' ? 'Emergency meeting' : 'Stand-up'}</b>${bodies.map(b => `<p>${B(b.id, 'out')} locked out in the ${esc(b.room)}</p>`).join('') || '<p>Nobody was locked out this shift.</p>'}${v.meet.by ? `<p class="note">Alarm raised by ${nm(c, v.meet.by)}.</p>` : ''}</div>` : '';

    if (P === 'meet') {
      if (me.out) return `${top}${outMsg}${head}${hist(true)}`;
      return `${top}${head}${me.note ? `<div class="it-note">${esc(me.note)}</div>` : ''}<p class="it-c"><b>Talk it over out loud.</b> Say where you were and who you saw. Your record:</p>${hist(true)}
        ${me.ready ? `<p class="it-c"><b>Ready to vote.</b> Waiting for the others.</p>` : `<button class="go big wide" data-act="ready">Ready to vote</button>`}`;
    }
    if (P === 'vote') {
      if (me.out) return `${top}${outMsg}<p class="it-c">The others are voting.</p>`;
      if (me.voted) return `${top}<div class="kwait"><p class="kbig">Vote locked in</p><p>Waiting for ${plural(Math.max(0, v.order.filter(id => !(v.outs || []).some(o => o.id === id)).length - v.voted.length), 'more vote')}.</p></div>${hist(false)}`;
      const outIds = (v.outs || []).map(o => o.id), cand = v.order.filter(id => !outIds.includes(id) && id !== c.pid);
      const sel = ui.vt && (ui.vt === 'skip' || cand.includes(ui.vt)) ? ui.vt : null;
      return `${top}<p class="it-c"><b>Who do you escort out?</b> Your vote is secret until everyone is in.</p>
        <div class="it-vote">${cand.map(id => `<button class="${sel === id ? 'sel' : ''}" data-ui="vt" data-v="${esc(id)}">${B(id)}</button>`).join('')}<button class="${sel === 'skip' ? 'sel' : ''}" data-ui="vt" data-v="skip">Skip vote</button></div>
        <button class="go big wide" data-act="vote" data-target="${esc(sel || '')}" ${sel ? '' : 'disabled'}>${sel ? (sel === 'skip' ? 'Lock in: skip' : `Lock in: ${nm(c, sel)}`) : 'Pick someone first'}</button>${hist(false)}`;
    }
    if (P === 'reveal') {
      const rv = v.reveal;
      return `${top}${rv ? `${result(rv, c, B)}${tally(rv, c, B)}` : ''}${me.out ? outMsg : `<p class="it-c">${v.nIns - v.insOut === 1 ? '1 Insider is' : `${v.nIns - v.insOut} Insiders are`} still in the building. Next shift starts soon.</p>`}`;
    }
    return top;
  },

  css: `
.it-main{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:20px;align-items:start}
@media(max-width:900px){.it-main{grid-template-columns:minmax(0,1fr)}}
.it-plan{--floor:light-dark(#f7f8fb,#141820);--wall:light-dark(#36405a,#8b96ad);position:relative;background:var(--floor);border:3px solid var(--wall);border-radius:14px;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:3px;padding:3px;background-image:linear-gradient(var(--line) 1px,transparent 1px),linear-gradient(90deg,var(--line) 1px,transparent 1px);background-size:24px 24px}
.it-room{background:light-dark(rgba(255,255,255,.86),rgba(14,17,22,.86));border:2px solid var(--wall);border-radius:8px;min-height:170px;padding:12px;display:flex;flex-direction:column;gap:8px;transition:background .3s}
.it-room.wide{grid-column:span 2}
.it-room h3{font-size:21px;font-weight:800;margin:0}
.it-room .it-task{font-size:13px;color:light-dark(#3557d6,#8ea6ff);font-weight:600;margin-top:-6px}
.it-room.hit{background:light-dark(#fbe0dd,#3b1d1d)}
.it-heads{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto}
.it-heads i{width:30px;height:30px;border-radius:50%;background:var(--wall);opacity:.75;position:relative}
.it-heads i::after{content:'';position:absolute;left:50%;top:7px;width:10px;height:10px;margin-left:-5px;border-radius:50%;background:var(--floor)}
.it-n{font:700 16px Archivo,sans-serif;color:var(--mut)}
.it-badges{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
.it-b{--pc:#888;display:inline-flex;align-items:center;gap:6px;padding:3px 10px 3px 3px;border-radius:99px;background:var(--bg);border:1px solid var(--line);font-size:14px;font-weight:600;white-space:nowrap;color:var(--ink);vertical-align:middle}
.it-b i{width:24px;height:24px;border-radius:50%;display:grid;place-items:center;color:#fff;background:var(--pc);font:700 12px/1 Archivo,sans-serif;font-style:normal}
.it-b.out{opacity:.6}.it-b.out>span{text-decoration:line-through}.it-b.out i{background:#8a93a3}
.it-b.ins{border:2px solid #e0392b}
.it-b.voted{border:2px solid var(--ok)}.it-b.voted::after{content:'✓';color:var(--ok);font-weight:800}
.it-b.wait{opacity:.55}
.it-by{font-size:12px;color:var(--mut);margin-right:6px}
.it-alarm{position:absolute;inset:-3px;border-radius:14px;box-shadow:inset 0 0 0 6px #e0392b;animation:itblink 1s steps(2) infinite;pointer-events:none}
@keyframes itblink{50%{opacity:.2}}
.it-legend{font-size:14px;color:var(--mut);margin:8px 0 12px}
.it-prog{background:var(--pan);border-radius:12px;padding:10px 14px}
.it-progtop{display:flex;justify-content:space-between;align-items:baseline;font-size:15px;color:var(--mut)}
.it-progtop b{font:800 22px Archivo,sans-serif;color:var(--ink)}
.it-bar{height:16px;background:var(--line);border-radius:99px;overflow:hidden;margin-top:6px}.it-bar b{display:block;height:100%;background:var(--ok);transition:width .4s}
.it-people{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:12px;font-size:14px}
.it-step{background:var(--pan);border-radius:14px;padding:18px 20px;border-top:6px solid var(--acc)}
.it-step.red{border-top-color:#e0392b}
.it-step h2{font-size:34px;font-weight:800;margin-bottom:8px}
.it-lead{font-size:20px;line-height:1.35}
.it-say{margin:6px 0 10px;padding-left:20px;font-size:17px}
.it-trow{display:grid;grid-template-columns:minmax(0,auto) minmax(0,1fr) auto;gap:10px;align-items:center;padding:6px 0;border-bottom:1px solid var(--line)}
.it-trow .it-dots{display:flex;gap:4px;flex-wrap:wrap}
.it-trow .it-dots i{width:16px;height:16px;border-radius:50%;background:var(--pc)}
.it-trow b{font:800 20px Archivo,sans-serif}
.it-skip{font-weight:700}
.it-win{padding:12px 16px;border-radius:12px;color:#fff;font:800 24px/1.2 Archivo,sans-serif;margin:12px 0;text-align:center}
.it-win.ok{background:var(--ok)}.it-win.bad{background:#e0392b}
.it-res{padding:12px 14px;border-radius:12px;background:var(--bg);border:2px solid var(--line);font-size:18px;margin:12px 0}
.it-res.ins{border-color:#e0392b}
.it-roles{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:8px;margin:10px 0}
.it-roles>div{display:grid;gap:2px;justify-items:start;font-size:13px}
.it-ins{color:#e0392b;font-weight:700}
.it-ptop{display:flex;justify-content:space-between;align-items:center;gap:8px;background:var(--pan);border-radius:12px;padding:6px 6px 6px 12px;margin-bottom:12px;font-size:14px}
.it-ptop b{font:800 17px Archivo,sans-serif}
.it-rolechip{min-height:34px;font-size:13px;padding:0 10px}
.it-rolechip.ins{background:#e0392b;border-color:#e0392b;color:#fff}
.it-rolecard{background:var(--acc);color:#fff;border-radius:16px;padding:18px;margin:8px 0 16px;text-align:center}
.it-rolecard.ins{background:#e0392b}
.it-rolecard small{display:block;opacity:.85;font-weight:600}
.it-rolecard>b{display:block;font:800 44px/1.1 Archivo,sans-serif;margin:4px 0 8px}
.it-rolecard p{margin:0;font-size:16px}
.it-rolecard .it-b{color:var(--ink)}
.it-c{text-align:center}
.it-pmap{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-bottom:12px;padding:5px;border:3px solid light-dark(#36405a,#8b96ad);border-radius:12px;background:light-dark(#f7f8fb,#141820)}
.it-pmap button{min-height:64px;padding:4px 6px;font-size:14px;line-height:1.15;display:flex;flex-direction:column;border-radius:8px;border-width:2px}
.it-pmap button.wide{grid-column:span 2}
.it-pmap button.here{opacity:1;background:var(--acc);border-color:var(--acc);color:#fff;cursor:default}
.it-pmap small{font-size:11px;font-weight:600;opacity:.9}
.it-here,.it-lock,.it-tk,.it-task-done{background:var(--pan);border-radius:14px;padding:12px 14px;margin-bottom:12px}
.it-here>b,.it-lock>b,.it-tk>b{display:block;margin-bottom:6px;font-family:Archivo,sans-serif;font-size:17px}
.it-lock{border:2px solid #e0392b}
.it-targets{display:grid;gap:8px}
.it-targets button{justify-content:flex-start}
.it-alarmbtn{margin-top:10px;background:#e0392b;border-color:#e0392b;color:#fff;animation:itblink 1s steps(2) infinite}
.it-note{background:light-dark(#fbe0dd,#3b1d1d);border:2px solid #e0392b;border-radius:12px;padding:10px 12px;font-weight:600;margin-bottom:12px}
.it-outcard{background:var(--pan);border-left:6px solid #e0392b;border-radius:12px;padding:12px 14px;margin-bottom:12px}
.it-meet{background:var(--pan);border-top:6px solid var(--acc);border-radius:12px;padding:12px 14px;margin-bottom:12px}
.it-meet.red{border-top-color:#e0392b}
.it-meet>b{font:800 24px Archivo,sans-serif}
.it-tk .note{margin:0 0 8px}
.it-row{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px 18px}
.it-row button{justify-content:flex-start}
.it-dot{width:18px;height:18px;border-radius:50%;flex:none}
.it-tk button.sel{outline:3px solid var(--acc);outline-offset:1px}
.it-tk button.done{opacity:.35}
.it-flag{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid var(--line)}
.it-flag code{font-size:13px;font-weight:600}
.it-flag span{font-size:12px;color:var(--mut)}
.it-flag button{width:70px;flex:none}
.it-flag button.on{background:var(--ok);border-color:var(--ok);color:#fff}
.it-list{display:grid;gap:6px}
.it-list button{justify-content:flex-start;text-align:left;line-height:1.2;padding:6px 10px}
.it-list button em{font-style:normal;font:800 12px Archivo,sans-serif;padding:2px 6px;border-radius:6px;background:var(--line);flex:none}
.it-list button em.p1{background:#e0392b;color:#fff}
.it-err{color:#e0392b;font-weight:700;font-size:14px}
.it-pipe{height:14px;background:var(--line);border-radius:99px;overflow:hidden;margin:8px 0}.it-pipe b{display:block;height:100%;background:var(--acc);transition:width .9s linear}
.it-fake{font-size:12px;color:#e0392b;font-weight:600;margin-top:6px}
.it-hist summary,.it-hist h3{cursor:pointer;font-weight:700;font-family:Archivo,sans-serif;padding:6px 0;font-size:16px;margin:0}
.it-hist ol{list-style:none;padding:0;margin:4px 0;display:grid;gap:6px;font-size:14px}
.it-hist li{background:var(--pan);border-radius:10px;padding:6px 10px}
.it-hist li .t{color:var(--mut);font-variant-numeric:tabular-nums}
.it-vote{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin:10px 0 14px}
.it-vote button{justify-content:flex-start;min-height:52px}
.it-vote button.sel{border:3px solid var(--acc);background:light-dark(#e6ebfb,#1b2448)}
`,
};

function badge(c, id, cls = '') {
  const p = c.byId[id] || { name: '?', color: '#888' };
  return `<span class="it-b ${cls}" style="--pc:${p.color}"><i>${esc((p.name || '?').slice(0, 1).toUpperCase())}</i><span>${esc(p.name)}</span></span>`;
}
function tally(rv, c, B) {
  if (!rv.rows.length) return '<p class="mut">Nobody voted.</p>';
  return `<div>${rv.rows.map(([t, from]) => `<div class="it-trow">${t === 'skip' ? '<span class="it-skip">Skip</span>' : B(t)}<span class="it-dots">${from.map(f => `<i style="--pc:${(c.byId[f] || {}).color || '#888'}" title="${nm(c, f)}"></i>`).join('')}</span><b>${from.length}</b></div>`).join('')}</div>${rv.none.length ? `<p class="note">Didn't vote: ${rv.none.map(id => nm(c, id)).join(', ')}</p>` : ''}`;
}
function result(rv, c, B) {
  if (!rv.ej) return `<div class="it-res">${rv.tie ? 'A tie.' : 'Skipped.'} <b>Nobody was escorted out.</b></div>`;
  return `<div class="it-res ${rv.role === 'ins' ? 'ins' : ''}">${B(rv.ej)} was escorted out. <b>${rv.role === 'ins' ? 'They were the Insider!' : 'They were an Engineer.'}</b></div>`;
}
function histHTML(hist, c, shift, open) {
  if (!hist || !hist.length) return '';
  const rows = [...hist].reverse().map(e => `<li><b>${esc(e.r)}</b> <span class="t">S${e.sh} ${mmss(e.a)}–${e.b == null ? 'now' : mmss(e.b)}</span>${e.did ? ' · ✓ task' : ''}<br><span class="mut">${e.saw.length ? `Saw ${e.saw.map(id => nm(c, id)).join(', ')}` : 'Saw nobody'}${e.body && e.body.length ? ` · found ${e.body.map(id => nm(c, id)).join(', ')} locked out` : ''}</span></li>`).join('');
  const head = `Where you've been (${plural(hist.filter(e => e.sh === shift).length, 'room')} this shift)`;
  // Open: a plain section (the kit's redraw keeps a <details> the way the reader left it, so it can't be opened from here).
  return open ? `<section class="it-hist"><h3>${head}</h3><ol>${rows}</ol></section>` : `<details class="it-hist"><summary>${head}</summary><ol>${rows}</ol></details>`;
}
// One room task. Progress lives in this phone's own screen state (c.ui) and the final tap sends {type:'task'}.
function taskHTML(t, ui, isIns) {
  const k = 'k' + t.id, st = ui[k] == null ? '' : String(ui[k]);
  const fake = isIns ? '<p class="it-fake">Fake task: it won\'t fill the bar.</p>' : '';
  const fin = `data-act="task" data-id="${t.id}"`;
  // If the last tap got lost on the way, the phone still knows it's solved: offer a plain Finish button.
  const finished = `<div class="it-tk"><b>${TASK[t.room] && t.room !== 'Kitchen' ? TASK[t.room] : esc(t.title || '')}</b><p class="note">All set.</p><button class="go big wide" ${fin}>Finish task</button>${fake}</div>`;
  if (t.room === 'Server Room') {
    const [d = '', sel = ''] = st.split('|'), done = d ? d.split(',') : [];
    if (done.length >= 3) return finished;
    return `<div class="it-tk"><b>${TASK[t.room]}</b><p class="note">Tap a port, then the jack with the same color.</p><div class="it-row">${t.L.map(([pn, ph], i) => {
      const [jn, jh] = t.R[i], isDone = n => done.includes(n), nd = sel === jn ? [...done, jn] : done;
      return `<button data-ui="${k}" data-v="${d}|${pn}" class="${sel === pn ? 'sel' : ''} ${isDone(pn) ? 'done' : ''}" ${isDone(pn) ? 'disabled' : ''} aria-label="Port ${i + 1}, ${pn}"><span class="it-dot" style="background:${ph}"></span>Port ${i + 1}</button>`
        + `<button data-ui="${k}" data-v="${nd.join(',')}|" ${sel === jn && nd.length === 3 ? fin : ''} class="${isDone(jn) ? 'done' : ''}" ${isDone(jn) ? 'disabled' : ''} aria-label="Jack ${'ABC'[i]}, ${jn}"><span class="it-dot" style="background:${jh}"></span>Jack ${'ABC'[i]}</button>`;
    }).join('')}</div>${sel ? `<p class="note">Port picked. Now its jack.</p>` : ''}${fake}</div>`;
  }
  if (t.room === 'Design Lab') {
    const have = st || '0000';
    if (have === t.want) return finished;
    return `<div class="it-tk"><b>${TASK[t.room]}</b><p class="note">Set every flag to what it should be.</p>${t.flags.map((f, i) => {
      const nx = have.slice(0, i) + (have[i] === '1' ? '0' : '1') + have.slice(i + 1);
      return `<div class="it-flag"><div><code>${f}</code><br><span>should be ${t.want[i] === '1' ? 'ON' : 'OFF'}</span></div><button class="${have[i] === '1' ? 'on' : ''}" data-ui="${k}" data-v="${nx}" ${nx === t.want ? fin : ''}>${have[i] === '1' ? 'ON' : 'OFF'}</button></div>`;
    }).join('')}${fake}</div>`;
  }
  if (t.room === 'War Room') {
    const bad = st === 'x', got = !st || bad ? [] : st.split(',').map(Number), p1 = t.pages.map((p, i) => p[0] === 'P1' ? i : -1).filter(i => i >= 0);
    if (p1.every(j => got.includes(j))) return finished;
    return `<div class="it-tk"><b>${TASK[t.room]}</b><p class="note">Acknowledge every P1 page. Leave the rest.</p>${bad ? '<p class="it-err">That one can wait. Start again.</p>' : ''}<div class="it-list">${t.pages.map(([sev, txt], i) => {
      const isP1 = sev === 'P1', nx = isP1 ? [...got, i] : null, last = nx && p1.every(j => nx.includes(j));
      return `<button data-ui="${k}" data-v="${isP1 ? nx.join(',') : 'x'}" ${last ? fin : ''} class="${got.includes(i) ? 'done' : ''}" ${got.includes(i) ? 'disabled' : ''}><em class="${isP1 ? 'p1' : ''}">${sev}</em>${esc(txt)}${got.includes(i) ? ' ✓' : ''}</button>`;
    }).join('')}</div>${fake}</div>`;
  }
  if (t.room === 'Kitchen') {
    const bad = st === 'x', n = !st || bad ? 0 : +st;
    if (n >= 4) return finished;
    return `<div class="it-tk"><b>${esc(t.title)}</b><p class="note">Tap the steps in the right order.</p>${bad ? '<p class="it-err">Wrong order. Start again.</p>' : ''}<div class="it-list">${t.order.map(j => `<button data-ui="${k}" data-v="${j === n ? n + 1 : 'x'}" ${j === n && n === 3 ? fin : ''} class="${j < n ? 'done' : ''}" ${j < n ? 'disabled' : ''}>${j < n ? `<em>${j + 1}</em>` : ''}${esc(t.steps[j])}</button>`).join('')}</div>${fake}</div>`;
  }
  // Deploy Bay: the pipeline runs for a few seconds on the host's clock, then approve.
  return `<div class="it-tk"><b>${TASK[t.room]}</b><p class="note">Release ${esc(t.ver)}. ${t.ready ? 'Checks passed. Approve it.' : 'Wait here while the pipeline runs.'}</p><div class="it-pipe"><b style="width:${t.pct || 0}%"></b></div><button class="go big wide" ${t.ready ? fin : 'disabled'}>${t.ready ? 'Approve the release' : 'Pipeline running…'}</button>${fake}</div>`;
}
