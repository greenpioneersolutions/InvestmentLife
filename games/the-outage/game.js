// The Outage: a co-op escape puzzle about a production outage. Half the team is in the War room with the
// printouts, half is Remote with the incident channel. Every lock needs facts from both halves.
// Rules run on the big screen (host). Each phone only ever sees its own documents (mine), and answers
// are checked on the host. The big screen is the public status page.
import { esc, plural } from '../../shared/util.js';

// ---------------------------------------------------------------- the incident
const LOCKS = [
  { name: 'Envelope 1', q: 'Which deploy caused the spike?', fmt: '3 digit deploy number', kind: 'digits', len: 3, ans: '312',
    opened: 'Envelope 1 is open. New printout in the War room, the runbook is pinned for Remote.' },
  { name: 'Lockbox', q: 'What is the lockbox combination?', fmt: '4 digit combination', kind: 'digits', len: 4, ans: '8372',
    opened: 'The lockbox is open. Three suspects on the desk, and other teams are chiming in on the channel.' },
  { name: 'Root cause', q: 'Which suspect broke checkout?', fmt: 'Suspect A, B or C', kind: 'pick', ans: 'C',
    opened: 'Root cause confirmed. Envelope 2 is open and the on-call rota is pinned.' },
  { name: 'Page the owner', q: 'Who do you page to turn the flag off?', fmt: 'A first name', kind: 'name', ans: 'MARCO',
    opened: 'The on-call engineer is on the bridge. Envelope 3 is open.' },
  { name: 'Kill switch', q: 'What is the break-glass override code?', fmt: '4 digit override code', kind: 'digits', len: 4, ans: '0916',
    opened: 'The flag is off. Checkout is back.' },
];
const STATUS = [
  'Investigating. Checkout is failing for many customers. Engineers are on the bridge.',
  'Update. We have matched the error spike to a recent deploy and are reviewing its changes.',
  'Update. We have narrowed it down to three possible causes.',
  'Identified. A feature flag switched on by default broke the new checkout. Paging its owner.',
  'Update. The flag owner’s on-call engineer has joined and is preparing the kill switch.',
  'Resolved. The flag is off and customers can pay again.',
];
const HINTS = [
  ['The War room knows when the spike started. Remote knows which deploy went out at that minute.',
    'Ignore the sticky note. Find where the red line jumps on the printed dashboard.',
    'The spike starts nine minutes past two. Remote: which deploy went out at exactly that minute?'],
  ['Remote has the severity order. The War room has a line number next to each symbol.',
    'Take only the last digit of each changed line number.',
    'Most severe first: the square is critical, then the triangle, the circle, the diamond.'],
  ['Check each suspect against what the other teams said in the channel.',
    'A timeout only trips if requests are slower than it. Ask Remote how fast payments are today.',
    'The button styling was tested everywhere. Who exactly are the failing customers?'],
  ['The War room knows which team owns the guilty flag. Remote knows who is on call for each team.',
    'The owning team’s primary on-call cannot answer. Read the auto-reply.',
    'When the primary cannot answer, the runbook says to page the secondary.'],
  ['The on-call engineer said what goes where. The dashboard printout on the desk has the numbers.',
    'Do not use the time the pager fired or its rounded error rate.',
    'First two digits: the minute past 14:00 when errors began. Last two: the top of the red line.'],
];
const SOLUTION = [
  ['Envelope 1', '312', 'The dashboard shows the spike at 14:09. The deploy list has deploy 312 (checkout-web) at 14:09.'],
  ['Lockbox', '8372', 'Severity order ■ ▲ ● ◆ against diff lines 48, 33, 27, 12. Last digits: 8, 3, 7, 2.'],
  ['Root cause', 'C', 'Payments p99 is 120 ms, far under the 300 ms timeout. The CSS passed staging. Every failing customer is in the new checkout: CHECKOUT_V2 on by default.'],
  ['Page the owner', 'Marco', 'CHECKOUT_V2 belongs to team-lynx. Their primary, Priya, is on a flight, so page the secondary: Marco.'],
  ['Kill switch', '0916', 'Marco: the minute errors started (09), then the peak error rate (16%). Not the pager’s 14:21 or “above 15%”.'],
];
const AWARDS = [
  { id: 'herring', name: 'Best Red Herring', blurb: 'Chased the most convincing wrong lead.' },
  { id: 'calm', name: 'Calmest Under Pressure', blurb: 'Kept the bridge steady when the pager screamed.' },
  { id: 'wrong', name: 'Most Confident Wrong Answer', blurb: 'A proud tradition.' },
  { id: 'chaos', name: 'Chaos Engineer of the Year', blurb: 'Who was secretly steering the team wrong?', chaos: true },
];

// ---------------------------------------------------------------- the documents (private, per phone)
function chart() {
  const pts = [[0, 2], [2, 2.2], [4, 2], [6, 2.4], [8, 2.1], [10, 2.3], [12, 2.2], [14, 2.1], [16, 2.3], [18, 2.2], [19, 9], [20, 14], [22, 15], [24, 16], [26, 15.5], [28, 16], [30, 15], [32, 16], [34, 15.5], [36, 16], [38, 15.8], [40, 16]];
  const X = m => 44 + m * 6.4, Y = v => 120 - v * 6;
  const path = pts.map(([m, v], i) => `${i ? 'L' : 'M'}${X(m)} ${Y(v)}`).join(' ');
  const ticks = [[0, '13:50'], [10, '14:00'], [20, '14:10'], [30, '14:20'], [40, '14:30']].map(([m, t]) => `<text x="${X(m)}" y="138" font-size="11" text-anchor="middle" fill="#555">${t}</text>`).join('');
  return `<svg viewBox="0 0 320 145" class="ot-chart" role="img" aria-label="Checkout error rate. Flat near 2 percent, then a sharp jump at 14:09 up to a peak of 16 percent.">
<line x1="44" x2="304" y1="120" y2="120" stroke="#999"/><line x1="44" x2="304" y1="${Y(16)}" y2="${Y(16)}" stroke="#bbb" stroke-dasharray="2 3"/><line x1="44" x2="304" y1="${Y(8)}" y2="${Y(8)}" stroke="#ddd" stroke-dasharray="2 3"/>
<text x="4" y="${Y(16) + 4}" font-size="11" fill="#555">16%</text><text x="4" y="${Y(8) + 4}" font-size="11" fill="#555">8%</text><text x="4" y="124" font-size="11" fill="#555">0%</text>
<path d="${path}" fill="none" stroke="#d7261e" stroke-width="2.5"/><line x1="${X(19)}" x2="${X(19)}" y1="14" y2="120" stroke="#222" stroke-dasharray="3 3"/>
<text x="${X(19) - 6}" y="66" font-size="11" fill="#222" font-weight="700" text-anchor="end">spike starts 14:09</text>${ticks}</svg>`;
}
const MSG = (i, col, n, t, body) => `<div class="ot-msg"><i style="background:${col}">${i}</i><div><b>${n}</b><small>${t}</small>${body}</div></div>`;
const PRE = s => `<pre>${s}</pre>`;
// side: room (War room printouts) or remote (#inc-checkout channel). lock: the lock that opens it (0 = from the start).
// key: the locks this document is needed for (the sim checks no single phone holds every key fact).
const DOCS = [
  { id: 'dash', side: 'room', lock: 0, key: [0, 4], title: 'Printed dashboard: checkout error rate',
    body: `${chart()}<p>Note in pen: “it was fine at lunch”</p>` },
  { id: 'sticky', side: 'room', lock: 0, key: [], title: 'Sticky note on the monitor',
    body: `<p class="ot-hand">search-api CPU blip around 13:58?? probably nothing. Somebody check. — K</p>` },
  { id: 'pager', side: 'remote', lock: 0, key: [0], title: 'PagerBot',
    body: MSG('PB', '#7048e8', 'PagerBot', '14:21', `<p>SEV 1 opened. Checkout errors above 15%. Recent deploys:</p>${PRE('13:58  deploy 307  search-api\n14:02  deploy 311  payments\n14:09  deploy 312  checkout-web\n14:15  deploy 318  email-worker')}`) },
  { id: 'ic', side: 'remote', lock: 0, key: [], title: 'Incident Commander',
    body: MSG('IC', '#e8590c', 'Incident Commander', '14:22', `<p>War room, tell us when the errors started. We have the deploy list, you have the dashboard.</p><p>Everyone: read your screen out loud. No passing phones around.</p>`) },

  { id: 'diff', side: 'room', lock: 1, key: [1], title: 'Envelope 1: config diff for the bad deploy',
    body: `<pre class="ot-diff">  12 <span class="ot-sym">◆</span> button.css: border-radius 8 → 12
  27 <span class="ot-sym">●</span> copy: "Pay now" → "Complete order"
  33 <span class="ot-sym">▲</span> flags.CHECKOUT_V2: false → true
  48 <span class="ot-sym">■</span> payments.timeoutMs: 2000 → 300</pre>` },
  { id: 'sevkey', side: 'remote', lock: 1, key: [1], title: 'Runbook: severity key',
    body: MSG('RB', '#1c7ed6', 'Runbook', 'pinned', `<p><b>Severity key for config diffs</b></p>${PRE('■ critical   ▲ high\n● medium     ◆ low')}`) },
  { id: 'rule', side: 'remote', lock: 1, key: [1], title: 'Runbook: lockbox rule',
    body: MSG('RB', '#1c7ed6', 'Runbook', 'pinned', `<p><b>Evidence lockbox</b></p><p>The combination is the last digit of each changed line number, read from most severe to least severe.</p>`) },

  { id: 'suspects', side: 'room', lock: 2, key: [2], title: 'Lockbox: three suspects',
    body: `<p>Pick the real root cause. Only one fits every fact.</p><ol class="ot-sus" type="A"><li><b>A.</b> Payments timeout cut from 2000 to 300 ms (line 48)</li><li><b>B.</b> New CSS on the checkout button (line 12)</li><li><b>C.</b> CHECKOUT_V2 flag turned on by default (line 33)</li></ol>` },
  { id: 'payments', side: 'remote', lock: 2, key: [2], title: 'Payments team',
    body: MSG('PY', '#2b8a3e', 'Payments team', '14:31', `<p>Our p99 latency is a steady 120 ms today. Nothing is anywhere close to timing out.</p>`) },
  { id: 'design', side: 'remote', lock: 2, key: [2], title: 'Design',
    body: MSG('DS', '#c2255c', 'Design', '14:32', `<p>The button CSS went through staging on every browser yesterday. Looked great.</p>`) },
  { id: 'support', side: 'remote', lock: 2, key: [2], title: 'Support',
    body: MSG('SU', '#0b7285', 'Support', '14:33', `<p>Every failing customer is in the new checkout cohort. Old checkout users are paying fine.</p>`) },

  { id: 'registry', side: 'room', lock: 3, key: [3], title: 'Envelope 2: feature flag registry',
    body: `<pre>FLAG                OWNER       SINCE
CHECKOUT_V2         team-lynx   Nov 21
CHECKOUT_BTN_STYLE  team-otter  Nov 28
PAY_RETRY_BACKOFF   team-heron  Oct 02
SEARCH_RERANK       team-otter  Sep 14</pre><p class="ot-hand">Owners get paged by the on-call rota. NOT by DM!</p>` },
  { id: 'rota', side: 'remote', lock: 3, key: [3], title: 'On-call rota',
    body: MSG('OC', '#5f3dc4', 'On-call bot', 'pinned', `<p><b>On call this week</b></p>${PRE('TEAM        PRIMARY  SECONDARY\nteam-heron  Dana     Kofi\nteam-lynx   Priya    Marco\nteam-otter  Sam      Priya')}<p>If the primary does not answer in 5 minutes, page the secondary.</p>`) },
  { id: 'auto', side: 'remote', lock: 3, key: [3], title: 'Priya (auto-reply)',
    body: MSG('PR', '#868e96', 'Priya', 'auto-reply', `<p>✈️ Flying to Lisbon today, no wifi until 18:00. For anything urgent, use the rota.</p>`) },

  { id: 'glass', side: 'room', lock: 4, key: [], title: 'Envelope 3: break-glass card',
    body: `<div class="ot-glass"><b>FLAG CONSOLE · BREAK GLASS</b><span>Override: 4 digits</span><span class="ot-keys">1 2 3<br>4 5 6<br>7 8 9<br>&nbsp;&nbsp;0&nbsp;&nbsp;</span><small>Wrong codes page the CTO. Please don’t.</small></div><p class="ot-hand">The dashboard on this desk is the source of truth. The pager rounds.</p>` },
  { id: 'marco', side: 'remote', lock: 4, key: [4], title: 'Marco',
    body: MSG('MA', '#1098ad', 'Marco', '14:44', `<p>On it. The flag console wants the break-glass override, 4 digits:</p><p><b>first two</b> = the minute the errors started, <b>last two</b> = the peak error rate in percent.</p><p>Use the real dashboard, not the pager.</p>`) },
  { id: 'vp', side: 'remote', lock: 4, key: [], title: 'VP of Engineering',
    body: MSG('VP', '#e03131', 'VP of Engineering', '14:45', `<p>Is it fixed yet? Customers are posting screenshots.</p>`) },
];
const DOC = Object.fromEntries(DOCS.map(d => [d.id, d]));

// ---------------------------------------------------------------- rules helpers
const SIDES = { room: 'War room', remote: 'Remote', both: 'Both halves' };
const SIDE_SUB = { room: 'printouts on the desk', remote: '#inc-checkout channel', both: 'you hold everything' };
const pad = n => String(n).padStart(2, '0');
const fmt = s => s == null ? '–' : `${Math.floor(s / 60)}:${pad(s % 60)}`;
const costs = S => S.mins <= 15 ? { wrong: 30, hint: 60 } : { wrong: 60, hint: 120 };
const members = (S, side) => S.order.filter(id => S.side[id] === side);
const awardsFor = S => AWARDS.filter(a => !a.chaos || S.chaosOn);
// Seconds used so far. Penalties shorten the clock, so they count as time used too.
function used(S, ctx) { if (S.usedAt != null) return S.usedAt; const l = ctx.left(); return S.stage === 'play' && l != null ? Math.max(0, S.mins * 60 - l) : 0 }
function itime(S, ctx) { const m = 21 + Math.floor(used(S, ctx) / 60); return `${14 + Math.floor(m / 60)}:${pad(m % 60)}` }

// Which documents a player holds. Within a half, each lock's documents are dealt round the half so
// everyone holds something and nobody holds a whole lock. The deal rotates each lock.
function docsFor(S, pid) {
  const side = S.side[pid]; if (!side || S.stage === 'brief') return [];
  const open = DOCS.filter(d => d.lock <= S.lock);
  if (side === 'both') return open.map(d => d.id);
  const mem = members(S, side), i = mem.indexOf(pid), k = mem.length;
  return open.filter(d => {
    if (d.side !== side) return false;
    const grp = DOCS.filter(x => x.side === side && x.lock === d.lock), m = grp.length, j = grp.indexOf(d), q = (i + d.lock) % k;
    return k >= m ? q % m === j : j % k === q;
  }).map(d => d.id).reverse();
}
// Alternate seats into the two halves. One player left holds both.
function deal(S) {
  if (S.order.length === 1) { S.side = { [S.order[0]]: 'both' }; return }
  S.side = Object.fromEntries(S.order.map((id, i) => [id, i % 2 ? 'remote' : 'room']));
}
function note(S, ctx, e) { S.log.unshift({ ...e, at: itime(S, ctx) }); S.log.length = Math.min(S.log.length, 40) }
function status(S, ctx, text, kind = 'upd') { S.status.unshift({ at: itime(S, ctx), text, kind }) }

function startClock(S, ctx) {
  S.stage = 'play'; S.lock = 0; ctx.timer(S.mins * 60);
  status(S, ctx, STATUS[0], 'inv');
}
function escalate(S, ctx) {
  if (S.stage !== 'play') return;
  S.usedAt = S.mins * 60; S.stage = 'escalated'; S.lost = true; ctx.stopTimer();
  status(S, ctx, 'Escalated. The clock ran out and leadership has joined the bridge.', 'esc');
}
function penalty(S, ctx, sec) {
  S.lostSec += sec;
  const l = ctx.left(); if (l == null) return;
  if (l - sec <= 0) escalate(S, ctx); else ctx.timer(l - sec);
}
function startVote(S, ctx) {
  S.stage = 'vote'; S.votes = {};
  if (S.order.length < 2) { reveal(S, ctx); return }
  ctx.timer(150);
}
function allVoted(S) { const n = awardsFor(S).length; return S.order.every(id => Object.keys(S.votes[id] || {}).length >= n) }
function top(counts) { const max = Math.max(0, ...Object.values(counts)); return { n: max, ids: max ? Object.keys(counts).filter(k => counts[k] === max) : [] } }
function reveal(S, ctx) {
  const who = id => { const p = ctx.byId[id]; return p ? { name: p.name, color: p.color } : { name: 'Someone who left', color: '#888' } };
  const awards = awardsFor(S).map(a => {
    const cnt = {}; for (const id of S.order) { const t = (S.votes[id] || {})[a.id]; if (t) cnt[t] = (cnt[t] || 0) + 1 }
    const t = top(cnt); return { id: a.id, n: t.n, who: t.ids.map(who), ids: t.ids };
  });
  const stat = m => { const t = top(m); return { n: t.n, who: t.ids.map(who) } };
  const ch = awards.find(a => a.id === 'chaos');
  const chaos = S.chaosOn ? { who: S.chaos ? who(S.chaos) : null, caught: !!(S.chaos && ch && ch.ids.includes(S.chaos)) } : null;
  if (chaos) chaos.wins = S.lost || !chaos.caught;
  S.results = { awards, chaos, picker: stat(S.opens), magnet: stat(S.misses) };
  S.stage = 'reveal'; ctx.stopTimer();
}
function tryLock(S, pid, a, ctx) {
  const L = LOCKS[S.lock];
  let g = String(a.guess ?? '').toUpperCase();
  g = L.kind === 'name' ? g.replace(/[^A-Z]/g, '') : L.kind === 'pick' ? g.replace(/[^ABC]/g, '').slice(0, 1) : g.replace(/\D/g, '');
  g = g.slice(0, 12); if (!g) return;
  const lock = S.lock, c = costs(S);
  if (g === L.ans) {
    S.opens[pid] = (S.opens[pid] || 0) + 1;
    S.last = { ok: true, who: pid, lock, guess: g };
    note(S, ctx, { k: 'open', who: pid, lock });
    S.lock++;
    status(S, ctx, STATUS[S.lock], S.lock === LOCKS.length ? 'ok' : 'upd');
    if (S.lock === LOCKS.length) { S.fixedLeft = ctx.left(); S.usedAt = used(S, ctx); startVote(S, ctx) }
  } else if (S.tried[lock].includes(g)) {
    S.last = { ok: false, dup: true, who: pid, lock, guess: g };
    note(S, ctx, { k: 'dup', who: pid, lock, guess: g });
  } else {
    S.tried[lock].push(g); S.wrong++; S.misses[pid] = (S.misses[pid] || 0) + 1;
    S.last = { ok: false, who: pid, lock, guess: g, cost: c.wrong };
    note(S, ctx, { k: 'wrong', who: pid, lock, guess: g, cost: c.wrong });
    penalty(S, ctx, c.wrong);
  }
  S.lastN = (S.lastN || 0) + 1;
}

// ---------------------------------------------------------------- view helpers
const chip = (c, id) => { const p = c.byId[id] || { name: '?', color: '#888' }; return `<span class="ot-chip ${p.on === false ? 'off' : ''}" style="--pc:${p.color}">${esc(p.name)}</span>` };
const name = (c, id) => esc((c.byId[id] || {}).name || 'Someone');
const pc = (c, id) => (c.byId[id] || {}).color || '#888';
function sevBar(v, c) {
  const pips = LOCKS.map((_, i) => `<i class="${i < v.lock ? 'on' : i === v.lock && v.stage === 'play' ? 'now' : ''}"></i>`).join('');
  if ((v.stage === 'vote' || v.stage === 'reveal') && !v.lost)
    return `<div class="ot-sev ok"><span><b>RESOLVED</b> · Checkout is back · customers can pay</span><span class="ot-pips">${pips}</span><span class="ot-clock">${fmt(v.fixedLeft)} <small>to spare</small></span></div>`;
  if (v.lost) return `<div class="ot-sev esc"><span><b>ESCALATED</b> · Checkout is still down · leadership is on the bridge</span><span class="ot-pips">${pips}</span><span class="ot-clock">0:00</span></div>`;
  const sec = v.stage === 'brief' ? v.mins * 60 : c.left;
  return `<div class="ot-sev ${sec != null && sec <= 60 && v.stage === 'play' ? 'low' : ''}"><span><b>SEV 1</b> · Checkout is down · customers cannot pay</span><span class="ot-pips">${pips}</span><span class="ot-clock">${fmt(sec)}</span></div>`;
}
function halvesHTML(v, c, big) {
  const row = side => `<div class="ot-half ${side}"><b>${SIDES[side]}</b><small>${SIDE_SUB[side]}</small><div>${v.sides[side].map(id => chip(c, id)).join('') || '<span class="mut">nobody</span>'}</div></div>`;
  return `<div class="ot-halves ${big ? 'big' : ''}">${v.sides.both.length ? row('both') : row('room') + row('remote')}</div>`;
}
function lastLine(v, c, phone) {
  const l = v.last; if (!l || l.lock == null) return '';
  const L = LOCKS[l.lock];
  if (l.ok) return `<p class="ot-fb ok">✓ ${name(c, l.who)} opened ${esc(L.name)}. The lock clicks open.</p>`;
  if (l.dup) return `<p class="ot-fb">${name(c, l.who)} tried <b>${esc(l.guess)}</b> again. Already ruled out, no time lost.</p>`;
  return `<p class="ot-fb bad">✗ ${name(c, l.who)} tried <b>${esc(l.guess)}</b>. Wrong. The pager screams. −${fmt(l.cost)}</p>`;
}
function logLine(e, c) {
  const L = LOCKS[e.lock] || {};
  if (e.k === 'open') return `<li class="ok"><time>${e.at}</time> <span class="dot" style="--pc:${pc(c, e.who)}"></span>${name(c, e.who)} opened <b>${esc(L.name)}</b></li>`;
  if (e.k === 'wrong') return `<li class="bad"><time>${e.at}</time> <span class="dot" style="--pc:${pc(c, e.who)}"></span>${name(c, e.who)} tried ${esc(e.guess)} on ${esc(L.name)} · −${fmt(e.cost)}</li>`;
  if (e.k === 'dup') return `<li><time>${e.at}</time> <span class="dot" style="--pc:${pc(c, e.who)}"></span>${name(c, e.who)} retried ${esc(e.guess)} · no cost</li>`;
  if (e.k === 'hint') return `<li><time>${e.at}</time> Hint bought for ${esc(L.name)} · −${fmt(e.cost)}</li>`;
  return '';
}
function hintsHTML(v, phone) {
  if (v.lock >= LOCKS.length) return '';
  const shown = HINTS[v.lock].slice(0, v.hints[v.lock]);
  return shown.length ? `<ol class="ot-hints">${shown.map(h => `<li>${h}</li>`).join('')}</ol>` : (phone ? '' : `<p class="mut">No hints used on this lock yet.</p>`);
}
function solutionHTML() {
  return `<ol class="ot-sol">${SOLUTION.map(([n, a, why]) => `<li><b>${n}: <code>${a}</code></b><span>${why}</span></li>`).join('')}</ol>`;
}
function resultsHTML(v, c, phone) {
  const r = v.results; if (!r) return '';
  const who = w => w.length ? w.map(p => `<span class="ot-chip" style="--pc:${p.color}">${esc(p.name)}</span>`).join(' ') : '<span class="mut">No votes</span>';
  const cards = r.awards.filter(a => a.id !== 'chaos').map(a => { const A = AWARDS.find(x => x.id === a.id); return `<div class="ot-award"><b>${A.name}</b><div>${who(a.who)}</div><small>${a.n ? plural(a.n, 'vote') : A.blurb}</small></div>` });
  if (r.picker.n) cards.push(`<div class="ot-award stat"><b>Lock Picker</b><div>${who(r.picker.who)}</div><small>opened ${plural(r.picker.n, 'lock')}</small></div>`);
  if (r.magnet.n) cards.push(`<div class="ot-award stat"><b>Pager Magnet</b><div>${who(r.magnet.who)}</div><small>${plural(r.magnet.n, 'wrong guess', 'wrong guesses')}</small></div>`);
  let chaos = '';
  if (r.chaos) {
    const ch = r.awards.find(a => a.id === 'chaos');
    chaos = `<div class="ot-chaos"><small>Chaos Engineer of the Year</small>${r.chaos.who ? `<div class="ot-cname">${who([r.chaos.who])}</div>` : '<div class="ot-cname">Left the incident early</div>'}
      <p>The team named ${ch && ch.who.length ? who(ch.who) : 'nobody'}. ${r.chaos.who ? (r.chaos.caught ? 'Caught! ' : 'They got away with it. ') : ''}${r.chaos.wins ? '<b>Chaos wins.</b>' : '<b>The team wins.</b>'}</p></div>`;
  }
  return `<div class="ot-awards ${phone ? 'phone' : ''}">${cards.join('')}</div>${chaos}`;
}

// ---------------------------------------------------------------- the module
export default {
  id: 'the-outage',
  name: 'The Outage',
  tagline: 'Checkout is down. The War room has the printouts, Remote has the channel. Nobody solves it alone.',
  players: '2 to 12 players', time: '15 to 45 min',
  min: 2, max: 12,
  theme: { acc: '#d7261e', acc2: '#1e2227', font: 'Inter, system-ui, sans-serif' },
  rules: [
    'Production is down and the clock is running. Your phone puts you in the <b>War room</b> (printouts on the desk) or <b>Remote</b> (the incident channel).',
    'Your phone shows only your own documents. Read them out loud. No passing phones around.',
    'Every lock needs facts from both halves, so talk across the room and the call.',
    'Anyone can try the open lock from their phone. Wrong answers cost time. Hints on the big screen cost more.',
    'Open all five locks to turn checkout back on, then hold a quick postmortem and vote the awards.',
    'With 5 or more players, one of you may secretly be the <b>Chaos Engineer</b>, quietly steering the team wrong.',
  ],
  options: [
    { key: 'mins', label: 'Incident clock', choices: [[30, '30 minutes'], [45, '45 minutes (relaxed)'], [15, '15 minutes (fast)']], def: 30 },
    { key: 'chaos', label: 'Chaos Engineer', choices: [[5, 'With 5 or more players'], [0, 'Off'], [4, 'With 4 or more players']], def: 5 },
  ],

  setup(players, opts, ctx) {
    const S = {
      stage: 'brief', order: players.map(p => p.id), side: {}, lock: 0, mins: +opts.mins || 30,
      chaos: null, chaosOn: false, hints: LOCKS.map(() => 0), hintTotal: 0, wrong: 0, lostSec: 0,
      tried: LOCKS.map(() => []), log: [], status: [], last: null, lastN: 0, opens: {}, misses: {},
      votes: {}, results: null, fixedLeft: null, usedAt: null, lost: false,
    };
    deal(S);
    const need = +opts.chaos;
    if (need && players.length >= need) { S.chaos = players[Math.floor(ctx.rand() * players.length)].id; S.chaosOn = true }
    return S;
  },

  act(S, pid, a, ctx) {
    if (a.type === 'start' && S.stage === 'brief' && pid === '@host') startClock(S, ctx);
    else if (a.type === 'try' && S.stage === 'play' && S.side[pid] && String(a.lock) === String(S.lock)) tryLock(S, pid, a, ctx);
    else if (a.type === 'hint' && pid === '@host' && S.stage === 'play' && String(a.lock) === String(S.lock) && S.hints[S.lock] < HINTS[S.lock].length) {
      S.hints[S.lock]++; S.hintTotal++;
      const cost = costs(S).hint;
      note(S, ctx, { k: 'hint', lock: S.lock, cost });
      penalty(S, ctx, cost);
    }
    else if (a.type === 'postmortem' && pid === '@host' && S.stage === 'escalated') startVote(S, ctx);
    else if (a.type === 'vote' && S.stage === 'vote' && S.side[pid]) {
      if (!awardsFor(S).some(x => x.id === a.award) || !S.order.includes(a.target) || a.target === pid) return;
      S.votes[pid] = { ...(S.votes[pid] || {}), [a.award]: a.target };
      if (allVoted(S)) reveal(S, ctx);
    }
    else if (a.type === 'reveal' && pid === '@host' && S.stage === 'vote') reveal(S, ctx);
  },

  timeout(S, ctx) {
    if (S.stage === 'play') escalate(S, ctx);
    else if (S.stage === 'vote') reveal(S, ctx);
  },
  skip(S, ctx) { if (S.stage === 'brief') startClock(S, ctx) },

  leave(S, pid, ctx) {
    S.order = S.order.filter(id => id !== pid);
    delete S.votes[pid];
    for (const v of Object.values(S.votes)) for (const k in v) if (v[k] === pid) delete v[k];
    if (S.chaos === pid) S.chaos = null;
    // Keep both halves staffed: if one empties, deal the seats again.
    const sides = Object.fromEntries(S.order.map(id => [id, S.side[id]]));
    const has = s => S.order.some(id => sides[id] === s);
    if (S.order.length === 1 || !has('room') || !has('remote') || has('both')) deal(S); else S.side = sides;
    if (S.stage === 'vote' && S.order.length && allVoted(S)) reveal(S, ctx);
  },

  view(S, ctx) {
    const v = {
      stage: S.stage, lock: S.lock, mins: S.mins, cost: costs(S), hints: S.hints, hintTotal: S.hintTotal, wrong: S.wrong, lostSec: S.lostSec,
      tried: S.lock < LOCKS.length ? S.tried[S.lock] : [], last: S.last, lastN: S.lastN,
      sides: { room: members(S, 'room'), remote: members(S, 'remote'), both: members(S, 'both') },
      log: S.log.slice(0, 7), status: S.status.slice(0, 7), now: itime(S, ctx), chaosOn: S.chaosOn,
      fixedLeft: S.fixedLeft, used: S.usedAt, lost: S.lost,
      over: S.stage === 'escalated' || S.stage === 'reveal',
    };
    if (S.stage === 'vote') { const n = awardsFor(S).length; v.voted = S.order.filter(id => Object.keys(S.votes[id] || {}).length >= n); v.awardsN = n; v.order = S.order }
    if (S.stage === 'reveal') v.results = S.results;
    v.solution = S.stage === 'escalated' || S.stage === 'reveal';
    return v;
  },
  mine(S, pid) { return { side: S.side[pid] || null, docs: docsFor(S, pid), chaos: S.chaos === pid, votes: S.votes[pid] || {} } },

  // ---------------------------------------------------------------- big screen
  host(v, c) {
    const bar = sevBar(v, c);
    if (v.stage === 'brief') return `${bar}<div class="ot-board">
      <section class="ot-box"><h2>Incident briefing</h2><ol class="ot-how">
        <li>Checkout went down at lunch. You have <b>${v.mins} minutes</b> before this escalates.</li>
        <li>Your phone puts you in the <b>War room</b> with printouts from the desk, or <b>Remote</b> with the incident channel.</li>
        <li>Every lock needs facts from <b>both halves</b>. Read your documents out loud. No passing phones around.</li>
        <li>Anyone can try the open lock on their phone. A wrong answer costs <b>${fmt(v.cost.wrong)}</b>, a hint costs <b>${fmt(v.cost.hint)}</b>.</li>
        <li>Open five locks to bring checkout back, then vote the postmortem awards.</li>
      </ol>${v.chaosOn ? '<p class="ot-warn">One of you is secretly the <b>Chaos Engineer</b>. Check your phone for your secret role.</p>' : ''}
      <button class="go big" data-hact="start">Page the team · start the clock</button></section>
      <aside class="ot-col"><h3>Who’s where</h3>${halvesHTML(v, c, true)}<p class="note">Halves alternate by seat. Sit near your half, or keep the call open.</p></aside></div>`;

    if (v.stage === 'play') {
      const L = LOCKS[v.lock];
      const track = LOCKS.map((x, i) => `<div class="ot-tile ${i < v.lock ? 'done' : i === v.lock ? 'open' : ''}"><small>Lock ${i + 1}</small><b>${x.name}</b><span>${i < v.lock ? '✓ open' : i === v.lock ? 'working on it' : 'sealed'}</span></div>`).join('');
      return `${bar}<div class="ot-board">
        <section class="ot-main">
          <div class="ot-lock" ${v.lastN ? `data-n="${v.lastN}"` : ''}><div class="ot-lk">Lock ${v.lock + 1} of ${LOCKS.length} · ${L.name}</div><h2>${L.q}</h2>
            <p class="ot-sub">${L.fmt} · any phone can try it · wrong answers cost ${fmt(v.cost.wrong)}</p>
            ${v.last && (v.last.lock === v.lock || v.last.ok) ? lastLine(v, c) : '<p class="ot-fb mut">Talk it through, then try the lock from any phone.</p>'}
            ${v.last && v.last.ok && v.last.lock === v.lock - 1 ? `<p class="ot-new">${LOCKS[v.last.lock].opened}</p>` : ''}
            ${v.tried.length ? `<p class="ot-tried">Ruled out: ${v.tried.map(t => `<code>${esc(t)}</code>`).join(' ')}</p>` : ''}</div>
          <div class="ot-track">${track}</div>
          <div class="ot-hintbox"><div class="ot-hhead"><h3>Hints for this lock</h3><button data-hact="hint" data-lock="${v.lock}" ${v.hints[v.lock] >= HINTS[v.lock].length ? 'disabled' : ''}>${v.hints[v.lock] >= HINTS[v.lock].length ? 'No hints left' : `Buy a hint (−${fmt(v.cost.hint)})`}</button></div>${hintsHTML(v)}</div>
        </section>
        <aside class="ot-col">
          <div class="ot-status"><div class="ot-shead"><b>status.shop</b><span>Checkout · Major outage</span><time>${v.now}</time></div><ul>${v.status.map(s => `<li class="${s.kind}"><time>${s.at}</time>${s.text}</li>`).join('')}</ul></div>
          <div class="ot-stats"><div><b>${v.hintTotal}</b><small>hints</small></div><div><b>${v.wrong}</b><small>wrong guesses</small></div><div><b>${fmt(v.lostSec)}</b><small>time lost</small></div></div>
          ${halvesHTML(v, c)}
          ${v.log.length ? `<ul class="ot-log">${v.log.map(e => logLine(e, c)).join('')}</ul>` : ''}
        </aside></div>`;
    }

    if (v.stage === 'vote') {
      const pending = v.order.filter(id => !v.voted.includes(id));
      return `${bar}<div class="ot-board">
        <section class="ot-box ${v.lost ? 'esc' : 'ok'}"><h2>${v.lost ? 'Postmortem time.' : 'Checkout is back.'}</h2><p class="ot-big">${v.lost ? 'Too late, but the postmortem goes on.' : `Fixed with <b>${fmt(v.fixedLeft)}</b> to spare.`}</p>
          <p>${plural(v.hintTotal, 'hint')} · ${plural(v.wrong, 'wrong guess', 'wrong guesses')} · ${fmt(v.lostSec)} lost to the pager.</p>
          <h3>Postmortem</h3><p>Vote on your phone: ${AWARDS.filter(a => !a.chaos || v.chaosOn).map(a => `<b>${a.name}</b>`).join(', ')}.</p>
          <button class="go big" data-hact="reveal">Reveal the awards</button></section>
        <aside class="ot-col"><h3>${v.voted.length} of ${v.order.length} voted</h3><div class="ot-votes">${v.order.map(id => `<div class="${v.voted.includes(id) ? 'in' : ''}">${chip(c, id)}<span>${v.voted.includes(id) ? '✓ voted' : 'voting…'}</span></div>`).join('')}</div>
          ${pending.length ? `<p class="note">Waiting for ${pending.map(id => name(c, id)).join(', ')}.</p>` : ''}
          ${v.status.length ? `<div class="ot-status"><ul>${v.status.slice(0, 3).map(s => `<li class="${s.kind}"><time>${s.at}</time>${s.text}</li>`).join('')}</ul></div>` : ''}</aside></div>`;
    }

    if (v.stage === 'escalated') return `${bar}<div class="ot-board">
      <section class="ot-box esc"><h2>The clock ran out.</h2><p class="ot-big">The outage escalated. Leadership has questions.</p>
        <p>You opened ${plural(v.lock, 'lock')} of ${LOCKS.length} with ${plural(v.hintTotal, 'hint')} and ${plural(v.wrong, 'wrong guess', 'wrong guesses')}.</p>
        <div class="kbtnrow"><button class="go big" data-hact="postmortem">Hold the postmortem anyway</button></div>
        <p class="note">${v.chaosOn ? 'The Chaos Engineer is unmasked at the end of the postmortem. ' : ''}Or use Play again at the top for a fresh incident.</p></section>
      <aside class="ot-col"><h3>What actually happened</h3>${solutionHTML()}</aside></div>`;

    // reveal
    return `${bar}<div class="ot-board">
      <section class="ot-box ${v.lost ? 'esc' : 'ok'}"><h2>Postmortem awards</h2>${resultsHTML(v, c)}</section>
      <aside class="ot-col"><h3>${v.lost ? 'The clock ran out' : `Fixed in ${fmt(v.used)}`}</h3><p>${plural(v.hintTotal, 'hint')} · ${plural(v.wrong, 'wrong guess', 'wrong guesses')} · ${fmt(v.lostSec)} lost.</p>
        <h3>What actually happened</h3>${solutionHTML()}</aside></div>`;
  },

  // ---------------------------------------------------------------- phone
  phone(v, me, c) {
    const side = me.side || 'room';
    const head = `<div class="ot-ptop ${side}"><b>${SIDES[side]}</b><span>${SIDE_SUB[side]}</span></div>`;
    const role = `<details class="ot-role"><summary>Your secret role <span class="mut">(tap to peek, keep it hidden)</span></summary>${me.chaos
      ? '<p><b>You are the Chaos Engineer.</b> Quietly steer the team wrong: misread a number, champion a red herring, push a bad guess. Don’t get caught. You win if the clock runs out, or if the postmortem names someone else.</p>'
      : '<p><b>You are a responder.</b> Fix checkout. Somebody on this call might be the Chaos Engineer, so double-check numbers that sound off.</p>'}</details>`;
    const docs = (me.docs || []).map(id => DOC[id]).filter(Boolean);
    const docHTML = d => d.side === 'room'
      ? `<article class="ot-sheet ${d.lock === v.lock && v.lock > 0 ? 'new' : ''}"><h3>${d.title}</h3>${d.body}</article>`
      : `<article class="ot-chanmsg ${d.lock === v.lock && v.lock > 0 ? 'new' : ''}">${d.body}</article>`;
    const docList = (label) => {
      const room = docs.filter(d => d.side === 'room'), rem = docs.filter(d => d.side === 'remote');
      return `<h3 class="ot-dh">${label} <span class="pill">${docs.length}</span></h3>
        ${room.length ? `<div class="ot-desk">${room.map(docHTML).join('')}</div>` : ''}
        ${rem.length ? `<div class="ot-chan">${rem.map(docHTML).join('')}</div>` : ''}
        ${docs.length ? '' : '<p class="mut">Nothing in your hands yet.</p>'}`;
    };

    if (v.stage === 'brief') return `${head}<div class="kwait"><p class="kbig">${side === 'remote' ? 'You’re Remote' : side === 'both' ? 'You hold both halves' : 'You’re in the War room'}</p>
      <p>${side === 'remote' ? 'You’ll see the incident channel: pager alerts, runbooks, other teams.' : side === 'both' ? 'You’ll see every document.' : 'You’ll see the printouts and envelopes on the desk.'} The other half sees different things.</p>
      <p><b>Read your documents out loud.</b> No passing phones around.</p></div>
      ${halvesHTML(v, c)}${role}<p class="note" style="text-align:center">The clock starts when the big screen pages the team.</p>`;

    if (v.stage === 'play') {
      const L = LOCKS[v.lock], pick = c.ui.pick;
      const input = L.kind === 'pick'
        ? `<div class="ot-picks">${['A', 'B', 'C'].map(k => `<button data-ui="pick" data-v="${k}" class="${pick === k ? 'on' : ''}">${k}</button>`).join('')}</div>
           <button class="go big wide" data-act="try" data-lock="${v.lock}" data-guess="${esc(pick || '')}" ${pick ? '' : 'disabled'}>${pick ? `Confirm suspect ${esc(pick)}` : 'Pick a suspect first'}</button>`
        : `<form class="ot-form" data-act="try" data-lock="${v.lock}"><input name="guess" ${L.kind === 'digits' ? `inputmode="numeric" pattern="[0-9]*" maxlength="${L.len}"` : 'maxlength="16" autocapitalize="characters"'} autocomplete="off" aria-label="${esc(L.fmt)}" placeholder="${L.kind === 'digits' ? '·'.repeat(L.len) : 'Name'}"><button class="go big">Try it</button></form>`;
      return `${head}<section class="ot-plock"><div class="ot-lk">Lock ${v.lock + 1} of ${LOCKS.length} · ${L.name}</div><h2>${L.q}</h2><p class="ot-sub">${L.fmt} · wrong costs ${fmt(v.cost.wrong)}</p>
        ${input}${v.last && (v.last.lock === v.lock || v.last.ok) ? lastLine(v, c, true) : ''}
        ${v.tried.length ? `<p class="ot-tried">Ruled out: ${v.tried.map(t => `<code>${esc(t)}</code>`).join(' ')}</p>` : ''}
        ${v.hints[v.lock] ? `<details class="ot-phints"><summary>${plural(v.hints[v.lock], 'hint')} from the big screen</summary>${hintsHTML(v, true)}</details>` : ''}</section>
        ${docList('Your documents')}
        <p class="note">Only you can see these. Read them out loud. The other half has the facts you’re missing.</p>
        ${halvesHTML(v, c)}${role}`;
    }

    if (v.stage === 'vote') {
      const mine = me.votes || {}, others = (v.order || []).filter(id => id !== c.pid);
      const awards = AWARDS.filter(a => !a.chaos || v.chaosOn), done = awards.filter(a => mine[a.id]).length;
      return `<div class="ot-ptop ${v.lost ? 'esc' : 'ok'}"><b>${v.lost ? 'Postmortem' : 'Checkout is back'}</b><span>${v.lost ? 'the clock ran out' : `${fmt(v.fixedLeft)} to spare`}</span></div>
        <h2 style="margin-top:12px">Postmortem</h2><p>Vote for each award. You can change your mind until the reveal. <b>${done} of ${awards.length}</b> done.</p>
        ${awards.map(a => `<div class="ot-vote ${a.chaos ? 'chaos' : ''}"><b>${a.name}</b><small>${a.blurb}</small><div class="ot-vbtns">${others.map(id => `<button data-act="vote" data-award="${a.id}" data-target="${esc(id)}" class="${mine[a.id] === id ? 'on' : ''}">${name(c, id)}</button>`).join('')}</div></div>`).join('')}
        ${done >= awards.length ? '<p class="ot-fb ok" style="text-align:center">✓ All voted. Watch the big screen.</p>' : ''}${role}`;
    }

    if (v.stage === 'escalated') return `<div class="ot-ptop esc"><b>Escalated</b><span>the clock ran out</span></div>
      <div class="kwait"><p class="kbig">Leadership has questions.</p><p>You opened ${plural(v.lock, 'lock')} of ${LOCKS.length}. The answers are on the big screen.</p></div>
      ${solutionHTML()}${docList('What you were holding')}`;

    return `<div class="ot-ptop ${v.lost ? 'esc' : 'ok'}"><b>Postmortem</b><span>${v.lost ? 'the clock ran out' : `fixed in ${fmt(v.used)}`}</span></div>
      <h2 style="margin-top:12px">The awards</h2>${resultsHTML(v, c, true)}
      <details class="kdetails"><summary>The full solution</summary>${solutionHTML()}</details>`;
  },

  css: `
:root{--ot-sev:#d7261e;--ot-paper:#fffdf8;--ot-chan:#1e2227;--ot-brass:#f2b705;--ot-ok:#2b9a4a;--ot-desk:light-dark(#e9e1d3,#2a2520)}
.ot-sev{background:var(--ot-sev);color:#fff;display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;justify-content:space-between;padding:10px 20px;border-radius:14px;margin-bottom:14px;font-size:18px}
.ot-sev b{font-weight:800;letter-spacing:.04em}
.ot-sev.ok{background:var(--ot-ok)}.ot-sev.esc{background:#2b2f35}
.ot-sev.low .ot-clock{animation:kpulse 1s infinite}
.ot-clock{font:600 40px/1 "IBM Plex Mono",monospace;font-variant-numeric:tabular-nums}.ot-clock small{font:600 14px Inter,sans-serif;opacity:.85}
.ot-pips{display:flex;gap:6px}.ot-pips i{width:38px;height:9px;border-radius:5px;background:rgba(255,255,255,.3)}.ot-pips i.on{background:#fff}.ot-pips i.now{background:var(--ot-brass)}
.ot-board{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:16px;align-items:start}
@media(max-width:900px){.ot-board{grid-template-columns:minmax(0,1fr)}}
.ot-main,.ot-col{display:grid;gap:12px;align-content:start}
.ot-box{background:var(--pan);border-radius:16px;padding:20px 22px;border-left:10px solid var(--ot-brass)}
.ot-box.ok{border-left-color:var(--ot-ok)}.ot-box.esc{border-left-color:#2b2f35}
.ot-box h2{font-size:34px;font-weight:800}
.ot-big{font-size:22px;font-weight:600}
.ot-how{padding-left:22px;font-size:19px;margin:8px 0 14px}.ot-how li{margin:6px 0}
.ot-warn{background:#fff3bf;color:#5c4400;border-radius:10px;padding:8px 12px;font-size:17px}
.ot-lock{background:var(--pan);border-radius:16px;padding:18px 22px;border-left:10px solid var(--ot-brass)}
.ot-lk{font:600 14px "IBM Plex Mono",monospace;text-transform:uppercase;letter-spacing:.08em;color:var(--mut)}
.ot-lock h2{font-size:38px;font-weight:800;margin:6px 0 4px}
.ot-sub{color:var(--mut);margin:0 0 6px}
.ot-fb{font-weight:600;font-size:18px;margin:8px 0 0}.ot-fb.ok{color:var(--ot-ok)}.ot-fb.bad{color:var(--ot-sev)}
.ot-new{background:#fff8db;color:#5c4400;border-radius:10px;padding:8px 12px;font-weight:600;margin:8px 0 0}
.ot-tried{margin:8px 0 0;color:var(--mut)}.ot-tried code{font:600 15px "IBM Plex Mono",monospace;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:1px 6px;text-decoration:line-through}
.ot-track{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:8px}
.ot-tile{border:2px dashed var(--line);border-radius:12px;padding:8px 10px;display:grid;gap:2px;color:var(--mut)}
.ot-tile small{font:600 12px "IBM Plex Mono",monospace;text-transform:uppercase}.ot-tile b{color:var(--ink);font-size:16px;line-height:1.15}.ot-tile span{font-size:13px}
.ot-tile.open{border:3px solid var(--ot-brass);background:color-mix(in srgb,var(--ot-brass) 14%,transparent)}
.ot-tile.done{border:2px solid var(--ot-ok);background:color-mix(in srgb,var(--ot-ok) 12%,transparent)}.ot-tile.done span{color:var(--ot-ok);font-weight:700}
.ot-hintbox{background:var(--pan);border-radius:14px;padding:12px 16px}
.ot-hhead{display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap}.ot-hhead h3{margin:0}
.ot-hints{margin:8px 0 0;padding-left:22px;font-size:17px}.ot-hints li{margin:4px 0}
.ot-status{background:var(--ot-paper);color:#222;border-radius:14px;overflow:hidden;border:1px solid var(--line)}
.ot-shead{display:flex;gap:10px;align-items:baseline;padding:10px 14px;background:#f1efe9;border-bottom:1px solid #e2ddd2}
.ot-shead span{color:var(--ot-sev);font-weight:700;margin-right:auto}.ot-shead time{font:600 15px "IBM Plex Mono",monospace}
.ot-status ul{list-style:none;margin:0;padding:6px 14px 10px;display:grid;gap:6px;font-size:15px}
.ot-status li{display:grid;grid-template-columns:52px minmax(0,1fr);gap:8px;padding-left:8px;border-left:4px solid #f08c00}
.ot-status li.inv{border-left-color:var(--ot-sev)}.ot-status li.ok{border-left-color:var(--ot-ok)}.ot-status li.esc{border-left-color:#2b2f35}
.ot-status time,.ot-log time{font:600 13px "IBM Plex Mono",monospace;color:#777}
.ot-stats{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.ot-stats div{background:var(--pan);border-radius:12px;padding:8px 12px;display:grid}.ot-stats b{font:600 28px/1.1 "IBM Plex Mono",monospace}.ot-stats small{color:var(--mut)}
.ot-halves{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:8px}
.ot-half{border-radius:12px;padding:8px 12px}
.ot-half.room,.ot-half.both{background:var(--ot-desk)}.ot-half.remote{background:var(--ot-chan);color:#e6e8eb}
.ot-half small{display:block;opacity:.75;font-size:12px;margin-bottom:4px}
.ot-halves.big .ot-half{padding:14px 16px}.ot-halves.big b{font-size:22px}
.ot-chip{--pc:#888;display:inline-block;background:var(--pc);color:#fff;font-weight:700;font-size:14px;padding:2px 10px;border-radius:99px;margin:2px 2px}.ot-chip.off{opacity:.45}
.ot-log{list-style:none;margin:0;padding:0;font-size:14px;display:grid;gap:3px}
.ot-log li{padding:3px 0;border-bottom:1px solid var(--line)}.ot-log li.bad{color:var(--ot-sev)}.ot-log li.ok{color:var(--ot-ok);font-weight:600}
.ot-votes{display:grid;gap:6px}.ot-votes div{display:flex;justify-content:space-between;align-items:center;background:var(--pan);border-radius:10px;padding:6px 10px}.ot-votes div.in span{color:var(--ot-ok);font-weight:700}
.ot-sol{padding-left:20px;margin:6px 0;display:grid;gap:8px}.ot-sol li span{display:block;color:var(--mut);font-size:15px}.ot-sol code{font:600 15px "IBM Plex Mono",monospace;background:var(--ot-brass);color:#222;padding:0 6px;border-radius:4px}
.ot-awards{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:10px;margin-top:10px}
.ot-award{background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:12px 14px;display:grid;gap:6px;animation:otin .5s ease-out both}
.ot-award b{font-size:17px}.ot-award small{color:var(--mut)}.ot-award.stat{border-style:dashed}
.ot-award:nth-child(2){animation-delay:.3s}.ot-award:nth-child(3){animation-delay:.6s}.ot-award:nth-child(4){animation-delay:.9s}.ot-award:nth-child(5){animation-delay:1.2s}
.ot-chaos{margin-top:14px;background:#1e2227;color:#e6e8eb;border-radius:14px;padding:16px 18px;border:3px solid var(--ot-sev);animation:otin .6s 1.8s ease-out both}
.ot-chaos small{font:600 13px "IBM Plex Mono",monospace;text-transform:uppercase;color:var(--ot-brass)}.ot-cname{font-size:28px;margin:4px 0}.ot-cname .ot-chip{font-size:24px;padding:4px 16px}
@keyframes otin{from{opacity:0;transform:translateY(10px)}}
/* phone */
.ot-ptop{display:flex;justify-content:space-between;align-items:baseline;gap:8px;border-radius:12px;padding:10px 14px;margin-bottom:12px}
.ot-ptop b{font-size:19px;font-weight:800}.ot-ptop span{font-size:13px;opacity:.8}
.ot-ptop.room,.ot-ptop.both{background:var(--ot-desk)}.ot-ptop.remote{background:var(--ot-chan);color:#e6e8eb}
.ot-ptop.ok{background:var(--ot-ok);color:#fff}.ot-ptop.esc{background:#2b2f35;color:#fff}
.ot-plock{background:var(--pan);border-radius:14px;padding:14px;border-left:8px solid var(--ot-brass);margin-bottom:14px}
.ot-plock h2{font-size:22px;margin:4px 0}
.ot-form{display:flex;gap:8px}.ot-form input{flex:1;font:600 22px "IBM Plex Mono",monospace;letter-spacing:.2em;min-height:56px;text-transform:uppercase}
.ot-picks{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:8px}.ot-picks button{min-height:56px;font-size:24px;font-weight:800}
.ot-phints{margin-top:8px}.ot-phints summary{cursor:pointer;font-weight:600;color:var(--mut)}
.ot-dh{display:flex;align-items:center;gap:8px;margin:6px 0 8px}
.ot-desk{background:var(--ot-desk);border-radius:14px;padding:10px;display:grid;gap:10px;margin-bottom:10px}
.ot-sheet{background:var(--ot-paper);color:#222;border-radius:4px;padding:10px 12px;box-shadow:0 2px 0 rgba(0,0,0,.15),0 8px 18px rgba(0,0,0,.08);font:14px/1.5 "IBM Plex Mono",monospace}
.ot-sheet h3{font:800 15px Inter,sans-serif;margin:0 0 6px;color:#222}.ot-sheet p{margin:6px 0 0}
.ot-sheet pre{margin:0;white-space:pre-wrap;font:12.5px/1.6 "IBM Plex Mono",monospace;overflow-wrap:anywhere}
.ot-sheet.new,.ot-chanmsg.new{animation:otslide .5s ease-out}
@keyframes otslide{from{transform:translateY(10px) rotate(-1deg);opacity:0}}
.ot-chart{width:100%;display:block}
.ot-hand{font:italic 600 15px/1.4 "Segoe Print","Bradley Hand","Comic Sans MS",cursive;color:#1b3a8a}
.ot-sym{font-weight:700;font-size:16px}
.ot-sus{list-style:none;padding:0;margin:6px 0 0;display:grid;gap:6px}.ot-sus li{border:1.5px solid #cfc6b5;border-radius:8px;padding:6px 8px;font-family:Inter,sans-serif}
.ot-glass{border:3px solid var(--ot-sev);border-radius:8px;padding:10px;display:grid;gap:4px;text-align:center}.ot-glass b{color:var(--ot-sev)}
.ot-keys{font:600 18px/1.5 "IBM Plex Mono",monospace;letter-spacing:.4em}
.ot-chan{background:var(--ot-chan);color:#e6e8eb;border-radius:14px;padding:12px;display:grid;gap:12px;margin-bottom:10px}
.ot-msg{display:grid;grid-template-columns:32px minmax(0,1fr);gap:10px}
.ot-msg i{width:32px;height:32px;border-radius:8px;display:grid;place-items:center;font:800 12px Inter,sans-serif;font-style:normal;color:#fff}
.ot-msg b{font-size:14px}.ot-msg small{color:#9aa3ad;margin-left:6px;font-size:12px}
.ot-msg p{margin:2px 0 0;font-size:14.5px}
.ot-msg pre{margin:4px 0 0;background:#14171a;border-radius:6px;padding:8px 10px;font:12.5px/1.55 "IBM Plex Mono",monospace;white-space:pre-wrap;overflow-wrap:anywhere}
.ot-role{margin-top:14px;background:var(--pan);border-radius:12px;padding:8px 12px}.ot-role summary{cursor:pointer;font-weight:700}
.ot-vote{background:var(--pan);border-radius:12px;padding:12px;margin:10px 0;display:grid;gap:4px}.ot-vote small{color:var(--mut)}
.ot-vote.chaos{border:2px solid var(--ot-sev)}
.ot-vbtns{display:flex;flex-wrap:wrap;gap:6px;margin-top:4px}
.ot-awards.phone{grid-template-columns:minmax(0,1fr)}
`,
};
