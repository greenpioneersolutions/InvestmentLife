// Runway: everyone runs a startup rolling down its cash runway. Each sprint, all phones play at once:
// flip a Market card, buy an Opportunity, write a one-line pitch. Then the pitches go up on the big screen
// one by one and everyone else (the Board) rates them in secret. Payday, a Funding Round, and one hidden
// Short Seller who profits when others fail. Rules run on the big screen (host); phones only send choices.
import { esc, shuffle, plural } from '../../shared/util.js';

// ---------------------------------------------------------------- cards
const OPP = [
  ['Dark Mode', 'Small'], ['Smart Notifications', 'Small'], ['Referral Program', 'Small'], ['Search That Actually Works', 'Small'], ['Onboarding in Three Taps', 'Small'],
  ['Empty States That Spark Joy', 'Small'], ['Accessibility Pass', 'Small'], ['Keyboard Shortcuts', 'Small'], ['Two-Step Login', 'Small'], ['Saved Searches', 'Small'],
  ['Mobile App', 'Core'], ['Subscriptions and Billing', 'Core'], ['Social Feed', 'Core'], ['Admin Dashboard', 'Core'], ['Offline Mode', 'Core'],
  ['Personalized Home Screen', 'Core'], ['Team Accounts', 'Core'], ['In-App Chat', 'Core'],
  ['AI Assistant', 'Big Bet'], ['Marketplace', 'Big Bet'], ['One-Click Checkout', 'Big Bet'], ['Real-Time Collaboration', 'Big Bet'], ['Public API and Integrations', 'Big Bet'], ['Same-Day Delivery Network', 'Big Bet'],
];
const TIER = { 'Small': { cost: 10, pp: 2, min: 1 }, 'Core': { cost: 20, pp: 4, min: 1 }, 'Big Bet': { cost: 40, pp: 7, min: 3 } };
const MKT = [
  { t: 'doodad', n: 'Offsite at a Fancy Steakhouse', d: 'Pay $8K.', cash: -8 },
  { t: 'doodad', n: 'Standing Desks for Everyone', d: 'Pay $5K.', cash: -5 },
  { t: 'doodad', n: 'Surprise Cloud Bill', d: 'Somebody left a test cluster running. Pay $10K.', cash: -10 },
  { t: 'doodad', n: 'A Rebrand Nobody Asked For', d: 'Pay $6K.', cash: -6 },
  { t: 'doodad', n: 'Conference Booth', d: 'Pay $7K.', cash: -7 },
  { t: 'doodad', n: '500 Company Hoodies', d: 'Pay $4K.', cash: -4 },
  { t: 'doodad', n: 'The Consultant Says Microservices', d: 'Pay $10K and take a Debt token.', cash: -10, debt: 1 },
  { t: 'doodad', n: 'Office Espresso Machine', d: 'Pay $3K. Worth it.', cash: -3 },
  { t: 'doodad', n: 'The Pen Test Found Things', d: 'Pay $8K to patch it all.', cash: -8 },
  { t: 'doodad', n: 'Rush Job on the Investor Deck', d: 'Pay $5K and take a Debt token.', cash: -5, debt: 1 },
  { t: 'lucky', n: 'A Customer Goes Viral', d: 'Gain $10K.', cash: 10 },
  { t: 'lucky', n: 'Big Customer Renews Early', d: 'Gain $15K.', cash: 15 },
  { t: 'lucky', n: 'Competitor Shuts Down', d: 'Gain $5K MRR.', mrr: 5 },
  { t: 'lucky', n: 'Grant Approved', d: 'Gain $10K.', cash: 10 },
  { t: 'lucky', n: 'The Intern Ships a Gem', d: 'Your next feature costs $0.', free: 1 },
  { t: 'lucky', n: 'App Store Feature', d: 'Gain $8K.', cash: 8 },
  { t: 'lucky', n: 'A Glowing Review', d: 'Gain $3K MRR.', mrr: 3 },
  { t: 'lucky', n: 'That Old Invoice Finally Paid', d: 'Gain $7K.', cash: 7 },
  { t: 'incident', n: 'Checkout Is Throwing 500s', q: 'Log: 14:01 deploy a1f3 · 14:05 200 /checkout · 14:09 deploy b7c2 · 14:10 500 /checkout · 14:12 deploy c9d4 · 14:13 500 /checkout. Which deploy broke checkout?', o: ['a1f3', 'b7c2', 'c9d4', 'The load balancer'], a: 1 },
  { t: 'incident', n: 'Memory Leak', q: 'Memory readings in MB: 100, 120, 145, 175, 210. What is the next reading?', o: ['245', '280', '250', '255'], a: 2 },
  { t: 'incident', n: 'The Pager Will Not Stop', q: 'The on-call note is shifted one letter forward: SPMMCBDL. What does it say?', o: ['ROLLBACK', 'RESTARTS', 'REDEPLOY', 'ROLLOUTS'], a: 0 },
  { t: 'incident', n: 'It Was DNS. It Is Always DNS.', q: 'Config: timeout_ms 3000 · retries 3 · max_conn 100 · cache_ttl -60. Which line is wrong?', o: ['timeout_ms 3000', 'retries 3', 'max_conn 100', 'cache_ttl -60'], a: 3 },
  { t: 'incident', n: 'Login Loop', q: 'Flag A needs flag B on. Flag B needs flag C off. All three are on. Which one flag do you flip?', o: ['Turn off A', 'Turn off B', 'Turn off C', 'Turn them all off'], a: 2 },
  { t: 'incident', n: 'The Page Is So Slow', q: 'The page runs 1 query to get 50 orders, then 1 query per order to get its customer. How many queries?', o: ['2', '50', '51', '100'], a: 2 },
  { t: 'incident', n: 'The Midnight Bug', q: 'Servers run on UTC. A Dallas user (UTC−6) books 11 PM on December 4. What date does the server store?', o: ['December 3', 'December 4', 'December 5', 'December 6'], a: 2 },
  { t: 'incident', n: 'Disk Full at 3 AM', q: 'The disk has 14 GB free. Logs grow 2 GB a day. How many days until it is full?', o: ['6', '7', '8', '14'], a: 1 },
  { t: 'incident', n: 'Retry Storm', q: 'A client retries after 1s, then 2s, 4s, 8s, 16s. How long has it waited in total after the 5th retry?', o: ['16 seconds', '32 seconds', '31 seconds', '63 seconds'], a: 2 },
  { t: 'incident', n: 'Off by One', q: 'A loop should email users 1 to 10. It starts at i = 1 and runs while i < 10. How many emails go out?', o: ['9', '10', '11', '1'], a: 0 },
  { t: 'incident', n: 'Status Page Panic', q: 'The promise is 99.9% uptime over a 30 day month. About how much downtime is allowed?', o: ['4 minutes', '43 minutes', '7 hours', '1 day'], a: 1 },
  { t: 'incident', n: 'Rebase Gone Wrong', q: 'main has commits A, B, C. Your branch started at A and added X, Y. After a rebase onto main, what is the order?', o: ['A X Y B C', 'X Y A B C', 'A B C X Y', 'A B X C Y'], a: 2 },
];
const FAST = [
  { k: 'enterprise', n: 'Enterprise Deal', cost: 20, d: 'Needs two features rated 4+. Pitch to procurement. Earn rating × $8K MRR.' },
  { k: 'acquire', n: 'Acquire a Feature', cost: 30, d: 'Take one rival feature and its MRR. They defend it in a pitch-off.' },
  { k: 'ipo', n: 'IPO Roadshow', cost: 0, d: 'A longer company pitch. 5 = value × 1.5, 4 = × 1.2, 3 or less = −$20K. Once.' },
  { k: 'intl', n: 'Go International', cost: 40, d: 'Pitch your startup abroad. Earn rating × $8K MRR.' },
  { k: 'star', n: 'Hire a Rockstar', cost: 0, d: 'Burn +$10K for the rest of the game. Every future rating +1.' },
  { k: 'platform', n: 'Platform Play', cost: 30, d: 'Earn $5K MRR for every feature you own. No pitch.' },
  { k: 'partner', n: 'Strategic Partnership', cost: 10, d: 'Pick a rival. You both pay $10K and pitch together. Both earn rating × $4K MRR.' },
  { k: 'steal', n: 'Steal Their Customers', cost: 15, d: 'A rival feature loses $5K MRR and you gain it. They defend it in a pitch-off.' },
];
const STARTUPS = [
  ['LeafShare', 'neighbors share yard tools'], ['Plated', 'home cooks sell extra portions'], ['SitStay', 'last minute pet sitting'], ['Carpool Karma', 'parents trade school pickups'],
  ['Parkly', 'rent out your driveway by the hour'], ['Gigsy', 'one hour odd jobs for retirees'], ['Hand-Me-Up', 'swap the clothes your kids outgrew'], ['TutorTeen', 'teens tutor younger kids'],
  ['FixFolk', 'neighbors fix each other’s stuff'], ['Shelfie', 'borrow books from the house next door'], ['PlantPal', 'someone waters your plants while you travel'], ['QuietDesk', 'book a spare room to work in'],
  ['BandMates', 'find musicians on your street'], ['Last Loaf', 'bakeries sell end-of-day bread'], ['ChoreSwap', 'families trade chores for points'], ['RideAlong', 'share the drive to the big game'],
];
const FUND = [[0, 0, 'Decline'], [25, 10, '$25K for 10%'], [50, 20, '$50K for 20%']];
const LEN = { opp: OPP.length, mkt: MKT.length, fast: FAST.length };
const SPRINT_SEC = 150, VOTE_SEC = 12, RESULT_SEC = 7, DEBT_SEC = 20, PAID_SEC = 15, FUND_SEC = 40, LOCKED_SEC = 12, ACCUSE_SEC = 45, INTRO_SEC = 45;

// ---------------------------------------------------------------- helpers
const k = v => (v < 0 ? '−$' : '$') + Math.abs(Math.round(v * 10) / 10) + 'K';
const mrrOf = c => Math.max(0, c.feats.reduce((s, f) => s + f.mrr, 0) + c.adj);
const valueOf = c => c.cash + 3 * mrrOf(c) - 5 * c.debt;
const incSec = c => Math.max(20, 60 - 10 * c.debt);
const isPO = p => p && (p.kind === 'acquire' || p.kind === 'steal');
function draw(S, d, rnd) { if (!S.decks[d].length) S.decks[d] = shuffle([...Array(LEN[d]).keys()], rnd); return S.decks[d].pop() }
function log(S, p, t, x) { S.log.unshift({ p, t, x }); if (S.log.length > 40) S.log.length = 40 }
function addFeat(S, c, name, r, mrr) { c.feats.push({ id: ++S.fid, name, r, mrr }) }
// The Short Seller's book pays when their current target fails.
function short(S, pid, amt, why) {
  if (!S.ss || S.short.target !== pid || pid === S.ss) return;
  S.short.book += amt; S.short.notes.unshift(`+${k(amt)}: ${S.names[pid]} ${why}`);
}
function talkLen(S, p) { const L = S.pitchLen; return p.kind === 'ipo' ? L + 30 : p.kind === 'partner' ? L + 15 : isPO(p) ? L * 2 : L }
function fastOK(S, pid, f) {
  const c = S.co[pid], rivals = S.order.filter(id => id !== pid);
  if (c.cash < f.cost) return false;
  if (f.k === 'enterprise') return c.feats.filter(x => x.r >= 4).length >= 2;
  if (f.k === 'acquire' || f.k === 'steal') return rivals.some(id => S.co[id].feats.some(x => x.mrr >= (f.k === 'steal' ? 5 : 1)));
  if (f.k === 'ipo') return !c.ipoUsed;
  if (f.k === 'star') return !c.star;
  if (f.k === 'partner') return rivals.some(id => S.co[id].cash >= 10);
  return true;
}

// ---------------------------------------------------------------- flow
function startSprint(S, ctx) {
  S.phase = 'sprint'; S.stage = null; S.cur = null; S.queue = []; S.ready = {};
  for (const id of S.order) Object.assign(S.co[id], { step: 'market', card: null, inc: null, draw: [], drawKind: 'opp', pend: null, flip: null, did: null });
  log(S, null, 'sprint', `Sprint ${S.sprint} of ${S.total}. Phones out: flip your Market card.`);
  ctx.timer(SPRINT_SEC);
}
function flip(S, pid, ctx) {
  const c = S.co[pid], i = draw(S, 'mkt', ctx.rand), m = MKT[i]; c.card = i;
  if (m.t === 'incident') {
    const sec = incSec(c), l = ctx.left();
    c.step = 'incident'; c.inc = { i, sec, until: Math.max(0, (l == null ? sec : l) - sec) };
    c.flip = { t: 'incident', n: m.n, d: `${sec} seconds to fix it${c.debt ? ` (Debt cuts ${c.debt * 10}s)` : ''}.` };
    log(S, pid, 'incident', `${S.names[pid]} hit an incident: ${m.n}.`);
  } else {
    if (m.cash) c.cash += m.cash; if (m.debt) c.debt += m.debt; if (m.mrr) c.adj += m.mrr; if (m.free) c.free = true;
    c.flip = { t: m.t, n: m.n, d: m.d };
    log(S, pid, m.t, `${S.names[pid]}: ${m.n}. ${m.d}`);
    toOpp(S, pid, ctx);
  }
}
function endIncident(S, pid, ctx, ok, why) {
  const c = S.co[pid];
  if (ok) { c.flip.d = 'Fixed in time.'; log(S, pid, 'incident', `${S.names[pid]} fixed it in time.`) }
  else {
    const loss = 5 * c.debt; c.cash -= 10; c.adj -= loss;
    c.flip.d = `Failed: −$10K${loss ? ` and −${k(loss)} MRR` : ''}.`;
    log(S, pid, 'incident', `${S.names[pid]} ${why}: −$10K${loss ? ` and −${k(loss)} MRR` : ''}.`);
    short(S, pid, 10, 'failed an incident');
  }
  c.inc = null; toOpp(S, pid, ctx);
}
function toOpp(S, pid, ctx) {
  const c = S.co[pid]; c.step = 'opp'; c.drawKind = S.full && c.esc ? 'fast' : 'opp';
  c.draw = [draw(S, c.drawKind, ctx.rand), draw(S, c.drawKind, ctx.rand)];
}
function done(S, pid, did) { const c = S.co[pid]; c.step = 'done'; c.did = did; c.pend = null; c.draw = [] }
function queuePitch(S, pid, line) {
  const c = S.co[pid]; S.queue.push({ id: ++S.qid, pid, line: String(line || '').trim().slice(0, 100), ...c.pend });
  done(S, pid, c.did || `Pitching ${c.pend.name}`);
}
function endSprint(S, ctx) {
  // The market happens to you whether you look or not.
  for (const id of S.order) {
    const c = S.co[id];
    if (c.step === 'market') flip(S, id, ctx);
    if (c.step === 'incident') endIncident(S, id, ctx, false, 'ran out the clock on an incident');
    if (c.step === 'opp' || c.step === 'pick' || c.step === 'partner') { log(S, id, 'pass', `${S.names[id]} ran out of time and passed.`); done(S, id, 'Passed') }
    if (c.step === 'line') queuePitch(S, id, '');
  }
  // Rotate who pitches first each sprint.
  const n = S.order.length, seat = id => (S.order.indexOf(id) - (S.sprint - 1) % n + n) % n;
  S.queue.sort((a, b) => seat(a.pid) - seat(b.pid));
  S.phase = 'pitch'; S.pi = 0; S.pn = S.queue.length;
  if (S.pn) log(S, null, 'pitch', `Pitch round: ${plural(S.pn, 'pitch', 'pitches')}.`);
  nextPitch(S, ctx);
}
function nextPitch(S, ctx) {
  S.cur = null;
  while (S.queue.length) {
    const p = S.queue.shift();
    if (!S.order.includes(p.pid)) continue;
    if (p.with && !S.order.includes(p.with)) p.with = null;
    if (isPO(p)) {
      const d = S.co[p.target.pid], f = d && d.feats.find(x => x.id === p.target.fid);
      if (!f || !S.order.includes(p.target.pid)) { S.co[p.pid].cash += p.cost; log(S, p.pid, 'pitch', `${S.names[p.pid]}'s target is gone. ${k(p.cost)} refunded.`); continue }
      p.target.mrr = f.mrr;
    }
    S.pi++;
    p.board = S.order.filter(id => id !== p.pid && id !== p.with && !(isPO(p) && id === p.target.pid));
    p.stage = 'talk'; p.votes = {}; p.help = {}; p.res = null;
    S.cur = p;
    if (!p.board.length) return resolvePitch(S, ctx);
    ctx.timer(talkLen(S, p));
    return;
  }
  startPayday(S, ctx);
}
function openVote(S, ctx) {
  const p = S.cur; p.stage = 'vote';
  if (p.board.every(id => p.votes[id] != null)) return resolvePitch(S, ctx);
  ctx.timer(VOTE_SEC);
}
function resolvePitch(S, ctx) {
  const p = S.cur, c = S.co[p.pid], who = S.names[p.pid];
  const votes = p.board.map(id => p.votes[id]).filter(x => x != null);
  if (isPO(p)) {
    const a = votes.filter(x => x === 'a').length, d = votes.filter(x => x === 'd').length;
    const def = S.co[p.target.pid], f = def.feats.find(x => x.id === p.target.fid), dn = S.names[p.target.pid];
    const won = a > d || !S.order.includes(p.target.pid);
    let text;
    if (!won) { text = `${dn} defends ${p.target.name}.`; short(S, p.pid, 10, 'lost a pitch-off') }
    else if (p.kind === 'acquire') { def.feats = def.feats.filter(x => x !== f); c.feats.push(f); text = `${who} acquires ${f.name} (+${k(f.mrr)} MRR).`; short(S, p.target.pid, 10, 'lost a pitch-off') }
    else { const g = Math.min(5, f.mrr); f.mrr -= g; addFeat(S, c, 'Stolen customers', 0, g); text = `${who} steals ${k(g)} MRR from ${p.target.name}.`; short(S, p.target.pid, 10, 'lost a pitch-off') }
    p.res = { po: true, a, d, won, text, notes: [] };
    log(S, p.pid, 'pitch', `Pitch-off for ${p.target.name}: ${a} to ${d}. ${text}`);
  } else {
    const tally = [0, 0, 0, 0, 0]; votes.forEach(n => tally[n - 1]++);
    let r = votes.length ? Math.round(votes.reduce((s, n) => s + n, 0) / votes.length) : 3;
    const notes = []; if (!votes.length) notes.push('No votes: rated 3');
    if (c.star) { r++; notes.push('Rockstar +1') }
    if (p.acc) { const h = p.board.filter(id => p.help[id]).length; if (votes.length && h * 2 > votes.length) { r++; notes.push('Says who it helps +1') } }
    if (S.short.rumor === p.pid) { r--; notes.push('A rumor went around −1'); S.short.rumor = null; S.short.rumorHit = p.pid }
    r = Math.max(1, Math.min(5, r));
    let text, flop = r <= 2;
    if (p.kind === 'feat') {
      const T = TIER[p.tier], m = r < T.min ? 0 : r * T.pp; addFeat(S, c, p.name, r, m);
      text = m ? `+${k(m)} MRR` : 'earns $0'; if (!m) flop = true;
    } else if (p.kind === 'enterprise' || p.kind === 'intl') { addFeat(S, c, p.name, r, r * 8); text = `+${k(r * 8)} MRR` }
    else if (p.kind === 'partner') {
      addFeat(S, c, 'Partnership', r, r * 4);
      if (p.with) addFeat(S, S.co[p.with], 'Partnership', r, r * 4);
      text = p.with ? `both earn +${k(r * 4)} MRR` : `+${k(r * 4)} MRR`;
      if (flop && p.with) short(S, p.with, 10, 'flopped a pitch');
    } else if (p.kind === 'ipo') {
      if (r >= 5) { c.ipo = 1.5; text = 'value × 1.5' } else if (r === 4) { c.ipo = 1.2; text = 'value × 1.2' } else { c.cash -= 20; text = 'bad press, −$20K'; flop = true }
    }
    if (flop) short(S, p.pid, 10, 'flopped a pitch');
    p.res = { tally, r, text, notes, flop, n: votes.length };
    log(S, p.pid, 'pitch', `${who}'s ${p.name} rated ${r}: ${text}.`);
  }
  p.stage = 'result';
  ctx.timer(RESULT_SEC);
}
function startPayday(S, ctx) {
  S.cur = null; S.phase = 'payday'; S.stage = 'debt'; S.pay = null; S.ready = {};
  for (const id of S.order) if (!S.co[id].debt) S.ready[id] = true;
  if (S.order.every(id => S.ready[id])) return runPayday(S, ctx);
  ctx.timer(DEBT_SEC);
}
function runPayday(S, ctx) {
  S.pay = S.order.map(pid => {
    const c = S.co[pid], m = mrrOf(c), before = c.cash; c.cash += m - c.burn;
    let bridge = false;
    if (c.cash < 0) { c.cash += 30; c.debt += 2; bridge = true; short(S, pid, 20, 'needed a Bridge Loan') }
    const was = c.esc; c.esc = m > c.burn; c.hist.push(m);
    log(S, pid, 'pay', `Payday: ${S.names[pid]} ends sprint ${S.sprint} with ${k(c.cash)}.${bridge ? ' Bridge Loan: +$30K and 2 Debt.' : ''}${S.full && c.esc && !was ? ' Out of the rat race!' : ''}`);
    return { pid, before, mrr: m, burn: c.burn, after: c.cash, bridge, up: c.esc && !was, down: was && !c.esc };
  });
  S.stage = 'paid';
  ctx.timer(PAID_SEC);
}
function afterPayday(S, ctx) {
  if (S.sprint >= S.total) return startAccuse(S, ctx);
  if (S.full && S.sprint === 2) { S.phase = 'funding'; S.stage = 'open'; S.fundPick = {}; ctx.timer(FUND_SEC); return }
  S.sprint++; startSprint(S, ctx);
}
function lockFunding(S, ctx) {
  for (const id of S.order) {
    const o = S.fundPick[id] || 0, [cash, eq] = FUND[o], c = S.co[id];
    S.fundPick[id] = o; c.cash += cash; c.fund = cash; c.eq = eq;
    log(S, id, 'fund', eq ? `${S.names[id]} took ${k(cash)} for ${eq}%.` : `${S.names[id]} turned down the Board.`);
  }
  S.stage = 'locked'; ctx.timer(LOCKED_SEC);
}
function startAccuse(S, ctx) { S.phase = 'accuse'; S.stage = null; S.accuse = {}; log(S, null, 'end', 'Final sprint done. Who was the Short Seller?'); ctx.timer(ACCUSE_SEC) }
function reveal(S, ctx) {
  const tally = {}; for (const t of Object.values(S.accuse)) tally[t] = (tally[t] || 0) + 1;
  const ssIn = S.order.includes(S.ss), ssV = tally[S.ss] || 0;
  const caught = ssIn && ssV > 0 && Object.entries(tally).every(([id, n]) => id === S.ss || n < ssV);
  const rows = S.order.map(pid => {
    const c = S.co[pid], m = mrrOf(c), base = c.cash + 3 * m - 5 * c.debt, named = pid !== S.ss && S.accuse[pid] === S.ss;
    const fin0 = Math.round((base * c.ipo + (named ? 25 : 0)) * (1 - c.eq / 100)), book = pid === S.ss && !caught ? S.short.book : 0;
    return { pid, cash: c.cash, m3: 3 * m, debt: 5 * c.debt, ipo: c.ipo, named, eq: c.eq, book, fin: fin0 + book };
  }).sort((a, b) => b.fin - a.fin);
  const top = rows.length ? rows[0].fin : 0;
  S.final = { rows, winners: rows.filter(r => r.fin === top).map(r => r.pid), ss: S.ss, ssIn, caught, book: S.short.book, notes: S.short.notes.slice(0, 8), tally, picks: { ...S.accuse }, rumorHit: S.short.rumorHit || null };
  S.phase = 'end'; S.stage = null; ctx.stopTimer();
  log(S, null, 'end', `The Short Seller was ${S.names[S.ss]}. ${caught ? 'Caught!' : 'They got away with it.'}`);
}
// Move on when everyone has acted.
function settle(S, ctx) {
  const all = f => S.order.length && S.order.every(f);
  if (S.phase === 'intro' && all(id => S.ready[id])) startSprint(S, ctx);
  else if (S.phase === 'sprint' && all(id => S.co[id].step === 'done')) endSprint(S, ctx);
  else if (S.phase === 'pitch' && S.cur && S.cur.stage === 'vote' && S.cur.board.every(id => S.cur.votes[id] != null || !S.order.includes(id))) resolvePitch(S, ctx);
  else if (S.phase === 'payday' && S.stage === 'debt' && all(id => S.ready[id])) runPayday(S, ctx);
  else if (S.phase === 'funding' && S.stage === 'open' && all(id => S.fundPick[id] != null)) lockFunding(S, ctx);
  else if (S.phase === 'accuse' && all(id => S.accuse[id] != null)) reveal(S, ctx);
}
function advance(S, ctx) {
  const p = S.cur;
  if (S.phase === 'intro') startSprint(S, ctx);
  else if (S.phase === 'sprint') endSprint(S, ctx);
  else if (S.phase === 'pitch') { if (!p || p.stage === 'result') nextPitch(S, ctx); else if (p.stage === 'talk') openVote(S, ctx); else resolvePitch(S, ctx) }
  else if (S.phase === 'payday') { if (S.stage === 'debt') runPayday(S, ctx); else afterPayday(S, ctx) }
  else if (S.phase === 'funding') { if (S.stage === 'open') lockFunding(S, ctx); else { S.sprint++; startSprint(S, ctx) } }
  else if (S.phase === 'accuse') reveal(S, ctx);
}

// ---------------------------------------------------------------- actions
function sprintAct(S, pid, a, ctx) {
  const c = S.co[pid], t = a.type, i = Number(a.i), nm = S.names[pid];
  if (t === 'flip' && c.step === 'market') return flip(S, pid, ctx);
  if (t === 'answer' && c.step === 'incident' && c.inc) { const m = MKT[c.inc.i], n = Number(a.n); if (!(n >= 0 && n < m.o.length)) return; return endIncident(S, pid, ctx, n === m.a, `got the incident wrong (${m.o[n]})`) }
  if ((t === 'buy' || t === 'ship') && c.step === 'opp' && c.drawKind === 'opp' && (i === 0 || i === 1)) {
    const [n, tier] = OPP[c.draw[i]], T = TIER[tier];
    if (c.free) { if (t !== 'buy') return; c.free = false; c.did = `Got ${n} free`; log(S, pid, 'buy', `${nm} got ${n} free, thanks to the intern.`) }
    else if (t === 'ship') { if (c.cash < T.cost / 2) return; c.cash -= T.cost / 2; c.debt++; c.did = `Shipped ${n} fast`; log(S, pid, 'buy', `${nm} shipped ${n} fast for ${k(T.cost / 2)} and took a Debt token.`) }
    else { if (c.cash < T.cost) return; c.cash -= T.cost; c.did = `Bought ${n}`; log(S, pid, 'buy', `${nm} bought ${n} for ${k(T.cost)}.`) }
    c.pend = { kind: 'feat', name: n, tier, acc: n === 'Accessibility Pass' }; c.step = 'line'; return;
  }
  if (t === 'ft' && c.step === 'opp' && c.drawKind === 'fast' && (i === 0 || i === 1)) {
    const f = FAST[c.draw[i]]; if (!fastOK(S, pid, f)) return;
    if (f.k === 'star') { c.star = true; c.burn += 10; log(S, pid, 'fast', `${nm} hired a Rockstar. Burn is now ${k(c.burn)}.`); return done(S, pid, 'Hired a Rockstar') }
    if (f.k === 'platform') { c.cash -= 30; const g = 5 * c.feats.length; addFeat(S, c, 'Platform Play', 0, g); log(S, pid, 'fast', `${nm} made a Platform Play: +${k(g)} MRR.`); return done(S, pid, 'Platform Play') }
    c.pend = { kind: f.k, name: f.n, cost: f.cost };
    if (f.k === 'acquire' || f.k === 'steal') { c.step = 'pick'; return }
    if (f.k === 'partner') { c.step = 'partner'; return }
    if (f.k === 'ipo') c.ipoUsed = true;
    c.cash -= f.cost; c.did = f.n; c.step = 'line';
    log(S, pid, 'fast', `${nm} played ${f.n}${f.cost ? ' for ' + k(f.cost) : ''}.`); return;
  }
  if (t === 'target' && c.step === 'pick') {
    const to = String(a.to), fid = Number(a.fid), d = S.co[to];
    if (to === pid || !S.order.includes(to)) return;
    const f = d.feats.find(x => x.id === fid); if (!f || f.mrr < (c.pend.kind === 'steal' ? 5 : 1) || c.cash < c.pend.cost) return;
    c.cash -= c.pend.cost; c.pend.target = { pid: to, fid, name: f.name, mrr: f.mrr }; c.did = c.pend.name; c.step = 'line';
    log(S, pid, 'fast', `${nm} is coming for ${S.names[to]}'s ${f.name}. Pitch-off!`); return;
  }
  if (t === 'partner' && c.step === 'partner') {
    const to = String(a.to); if (to === pid || !S.order.includes(to) || S.co[to].cash < 10 || c.cash < 10) return;
    c.cash -= 10; S.co[to].cash -= 10; c.pend.with = to; c.did = 'Strategic Partnership'; c.step = 'line';
    log(S, pid, 'fast', `${nm} and ${S.names[to]} each paid $10K for a Strategic Partnership.`); return;
  }
  if (t === 'back' && (c.step === 'pick' || c.step === 'partner')) { c.pend = null; c.step = 'opp'; return }
  if (t === 'pass' && (c.step === 'opp' || c.step === 'pick' || c.step === 'partner')) { log(S, pid, 'pass', `${nm} passed.`); return done(S, pid, 'Passed') }
  if (t === 'refactor' && c.step === 'opp' && S.full && c.debt > 0) { log(S, pid, 'pass', `${nm} ran a Refactor Sprint and cleared ${c.debt} Debt.`); const n = c.debt; c.debt = 0; return done(S, pid, `Refactored ${n} Debt`) }
  if (t === 'line' && c.step === 'line') return queuePitch(S, pid, a.line);
  // Short Seller only, and only while the sprint is on.
  if (pid === S.ss && (t === 'short' || t === 'rumor')) {
    const to = a.to === '' || a.to == null ? null : String(a.to);
    if (to !== null && (to === pid || !S.order.includes(to))) return;
    if (t === 'short') S.short.target = to;
    else if (to && !S.short.rumorUsed) { S.short.rumor = to; S.short.rumorUsed = true }
  }
}
function pitchAct(S, pid, a, ctx) {
  const p = S.cur; if (!p) return;
  if (a.type === 'vote' && p.stage !== 'result' && p.board.includes(pid)) {
    const n = isPO(p) ? (a.n === 'a' || a.n === 'd' ? a.n : null) : Number(a.n);
    if (n == null || (!isPO(p) && !(n >= 1 && n <= 5 && Number.isInteger(n)))) return;
    p.votes[pid] = n;
  } else if (a.type === 'help' && p.acc && p.stage !== 'result' && p.board.includes(pid)) p.help[pid] = a.on === '1' || a.on === true;
  else if (a.type === 'done' && p.stage === 'talk' && (pid === p.pid || pid === p.with)) openVote(S, ctx);
}

const game = {
  id: 'runway',
  name: 'Runway',
  tagline: 'Run a startup on a cash runway. Ship features, pitch them to the Board, survive payday. One of you is shorting the rest.',
  players: '3 to 12 players', time: '30 or 45 min',
  min: 3, max: 12,
  theme: { acc: '#ffc20e', accInk: '#14181d', acc2: '#d23b30', font: '"Barlow Condensed", Inter, sans-serif' },
  rules: [
    'Everyone runs a startup: $100K cash and $20K burn every sprint. Revenue (MRR) comes from the features you ship and pitch.',
    'Each sprint, everyone plays at once on their phone: flip a Market card (a doodad, a lucky break or an incident puzzle against the clock), then buy one Opportunity or pass.',
    'Bought a feature? Type a one-line pitch. In the pitch round it goes up on the big screen and you sell it out loud. Everyone else is the Board and rates it 1 to 5 in secret. Rating × the card value is new MRR.',
    'Payday: cash + MRR − burn. Run dry and you take a Bridge Loan (+$30K and 2 Debt). Shipping fast costs half now plus a Debt token. Debt shortens your incident clock.',
    'Full game: once MRR beats burn you are out of the rat race and draw from the Fast Track deck. After sprint 2, a Funding Round offers cash for a share of your company.',
    'One player is secretly a Short Seller who profits when others fail. At the end everyone names a suspect. Name them right for +$25K. If the room catches them, their profits are seized.',
    'Valuation = cash + 3 × MRR − $5K per Debt, times any IPO bonus, minus the Board’s share. Highest valuation wins.',
  ],
  options: [
    { key: 'mode', label: 'Game length', choices: [['full', 'Full: 45 min, 4 sprints, Fast Track'], ['lite', 'Lite: 30 min, 3 sprints']], def: 'full' },
    { key: 'pitch', label: 'Pitch length', choices: [[30, '30 seconds'], [45, '45 seconds'], [60, '60 seconds']], def: 30 },
  ],

  setup(players, opts, ctx) {
    const full = (opts.mode || 'full') !== 'lite', st = shuffle([...STARTUPS.keys()], ctx.rand);
    const S = {
      phase: 'intro', stage: null, sprint: 1, total: full ? 4 : 3, full, pitchLen: Number(opts.pitch) || 30,
      order: players.map(p => p.id), names: Object.fromEntries(players.map(p => [p.id, p.name])),
      ss: players[Math.floor(ctx.rand() * players.length)].id,
      short: { target: null, book: 0, notes: [], rumor: null, rumorUsed: false, rumorHit: null },
      decks: { opp: shuffle([...Array(LEN.opp).keys()], ctx.rand), mkt: shuffle([...Array(LEN.mkt).keys()], ctx.rand), fast: shuffle([...Array(LEN.fast).keys()], ctx.rand) },
      co: {}, ready: {}, queue: [], cur: null, pi: 0, pn: 0, qid: 0, fid: 0, pay: null, fundPick: {}, accuse: {}, final: null, log: [],
    };
    players.forEach((p, j) => {
      const [name, pitch] = STARTUPS[st[j % st.length]];
      S.co[p.id] = { name, pitch, cash: 100, burn: 20, debt: 0, feats: [], adj: 0, esc: false, ipo: 1, ipoUsed: false, eq: 0, fund: 0, star: false, free: false, hist: [0],
        step: 'wait', card: null, inc: null, draw: [], drawKind: 'opp', pend: null, flip: null, did: null };
    });
    log(S, null, 'sprint', 'Startups assigned. Check your phone for your company and your secret role.');
    ctx.timer(INTRO_SEC);
    return S;
  },

  act(S, pid, a, ctx) {
    if (!a || typeof a.type !== 'string') return;
    if (pid === '@host') {
      const t = a.type, p = S.cur;
      if (t === 'go' && S.phase === 'intro') startSprint(S, ctx);
      else if (t === 'open' && S.phase === 'pitch' && p && p.stage === 'talk') openVote(S, ctx);
      else if (t === 'close' && S.phase === 'pitch' && p && p.stage === 'vote') resolvePitch(S, ctx);
      else if (t === 'next' && S.phase === 'pitch' && p && p.stage === 'result') nextPitch(S, ctx);
      else if (t === 'payday' && S.phase === 'payday' && S.stage === 'debt') runPayday(S, ctx);
      else if (t === 'next' && S.phase === 'payday' && S.stage === 'paid') afterPayday(S, ctx);
      else if (t === 'lock' && S.phase === 'funding' && S.stage === 'open') lockFunding(S, ctx);
      else if (t === 'next' && S.phase === 'funding' && S.stage === 'locked') { S.sprint++; startSprint(S, ctx) }
      else if (t === 'reveal' && S.phase === 'accuse') reveal(S, ctx);
      return;
    }
    if (!S.order.includes(pid)) return;
    const c = S.co[pid];
    if (S.phase === 'intro' && a.type === 'ready') S.ready[pid] = true;
    else if (S.phase === 'sprint') sprintAct(S, pid, a, ctx);
    else if (S.phase === 'pitch') pitchAct(S, pid, a, ctx);
    else if (S.phase === 'payday' && S.stage === 'debt') {
      if (a.type === 'paydebt' && c.debt > 0 && c.cash >= 10) { c.debt--; c.cash -= 10; log(S, pid, 'pay', `${S.names[pid]} paid $10K to clear a Debt token.`) }
      else if (a.type === 'ready') S.ready[pid] = true;
    } else if (S.phase === 'funding' && S.stage === 'open' && a.type === 'fund') { const o = Number(a.o); if (o === 0 || o === 1 || o === 2) S.fundPick[pid] = o }
    else if (S.phase === 'accuse' && a.type === 'accuse') { const to = String(a.to); if (to !== pid && S.order.includes(to)) S.accuse[pid] = to }
    settle(S, ctx);
  },

  timeout(S, ctx) { advance(S, ctx) },
  skip(S, ctx) { advance(S, ctx) },
  tick(S, ctx) {
    if (S.phase !== 'sprint') return false;
    const l = ctx.left(); if (l == null) return false;
    let ch = false;
    for (const id of S.order) { const c = S.co[id]; if (c.step === 'incident' && c.inc && l <= c.inc.until) { endIncident(S, id, ctx, false, 'ran out the clock on an incident'); ch = true } }
    if (ch) settle(S, ctx);
    return ch;
  },
  leave(S, pid, ctx) {
    S.order = S.order.filter(id => id !== pid);
    S.queue = S.queue.filter(p => p.pid !== pid);
    if (S.short.target === pid) S.short.target = null;
    if (S.short.rumor === pid) S.short.rumor = null;
    for (const [id, t] of Object.entries(S.accuse)) if (t === pid || id === pid) delete S.accuse[id];
    delete S.ready[pid]; delete S.fundPick[pid];
    if (S.cur) {
      S.cur.board = S.cur.board.filter(id => id !== pid); delete S.cur.votes[pid];
      if (S.cur.with === pid) S.cur.with = null;
      if (S.cur.pid === pid && S.cur.stage !== 'result') { S.pi--; nextPitch(S, ctx); return }
      if (S.cur.stage !== 'result' && !S.cur.board.length) { resolvePitch(S, ctx); return }
    }
    if (S.order.length) settle(S, ctx);
  },

  view(S) {
    const co = {};
    for (const id of S.order) {
      const c = S.co[id];
      co[id] = { name: c.name, pitch: c.pitch, cash: c.cash, mrr: mrrOf(c), burn: c.burn, debt: c.debt, feats: c.feats.map(f => ({ id: f.id, name: f.name, r: f.r, mrr: f.mrr })),
        esc: c.esc, eq: c.eq, fund: c.fund, ipo: c.ipo, star: c.star, value: valueOf(c), step: c.step, flip: c.flip, did: c.did, hist: c.hist };
    }
    const p = S.cur;
    return {
      phase: S.phase, stage: S.stage, sprint: S.sprint, total: S.total, full: S.full, pitchLen: S.pitchLen, order: S.order, co,
      ready: S.order.filter(id => S.ready[id]),
      cur: p ? { kind: p.kind, pid: p.pid, with: p.with || null, name: p.name, tier: p.tier || null, acc: !!p.acc, line: p.line, target: p.target || null, stage: p.stage, board: p.board,
        voted: p.board.filter(id => p.votes[id] != null), res: p.stage === 'result' ? p.res : null } : null,
      queue: S.queue.map(q => ({ pid: q.pid, with: q.with || null, kind: q.kind, name: q.name })), pi: S.pi, pn: S.pn,
      pay: S.phase === 'payday' ? S.pay : null,
      fund: S.phase === 'funding' ? { decided: S.order.filter(id => S.fundPick[id] != null), picks: S.stage === 'locked' ? S.fundPick : null } : null,
      accused: S.phase === 'accuse' ? S.order.filter(id => S.accuse[id] != null) : [],
      log: S.log.slice(0, 12), final: S.phase === 'end' ? S.final : null, over: S.phase === 'end',
    };
  },

  mine(S, pid) {
    const c = S.co[pid]; if (!c || !S.order.includes(pid)) return { out: true };
    const me = { role: pid === S.ss ? 'ss' : 'founder', step: c.step, free: c.free, pend: c.pend, ready: !!S.ready[pid], fund: S.fundPick[pid] ?? null, accuse: S.accuse[pid] ?? null, vote: null, help: false };
    if (c.step === 'incident' && c.inc) { const m = MKT[c.inc.i]; me.inc = { n: m.n, q: m.q, o: m.o, until: c.inc.until, sec: c.inc.sec } }
    if (c.step === 'opp') me.cards = c.draw.map((i, idx) => {
      if (c.drawKind === 'fast') { const f = FAST[i]; return { idx, fast: true, k: f.k, name: f.n, cost: f.cost, d: f.d, ok: fastOK(S, pid, f) } }
      const [name, tier] = OPP[i], T = TIER[tier];
      return { idx, fast: false, name, tier, cost: T.cost, pp: T.pp, min: T.min, acc: name === 'Accessibility Pass', canBuy: c.free || c.cash >= T.cost, canShip: !c.free && c.cash >= T.cost / 2 };
    });
    if (c.step === 'pick' && c.pend) me.targets = S.order.filter(id => id !== pid).flatMap(id => S.co[id].feats.filter(f => f.mrr >= (c.pend.kind === 'steal' ? 5 : 1)).map(f => ({ to: id, fid: f.id, name: f.name, mrr: f.mrr, co: S.co[id].name })));
    if (c.step === 'partner') me.partners = S.order.filter(id => id !== pid && S.co[id].cash >= 10);
    if (S.cur) { me.vote = S.cur.votes[pid] ?? null; me.help = !!S.cur.help[pid] }
    me.queued = S.queue.filter(q => q.pid === pid || q.with === pid).map(q => ({ name: q.name, line: q.line, kind: q.kind }));
    if (pid === S.ss) me.short = { target: S.short.target, book: S.short.book, notes: S.short.notes.slice(0, 6), rumor: S.short.rumor, rumorUsed: S.short.rumorUsed };
    return me;
  },

  host(v, c) { return hostHTML(v, c) },
  phone(v, me, c) { return phoneHTML(v, me, c) },
  css: CSS(),
};
export default game;

// ---------------------------------------------------------------- shared view bits
const PLANE = '<path d="M0 7 L44 5 Q60 6 62 10 Q60 14 44 15 L0 13 Z"/><path d="M22 10 L36 10 L27 24 L20 24 Z" opacity=".8"/><path d="M1 7 L8 -4 L13 -4 L11 7 Z"/>';
function runway(o) {
  const gap = o.burn - o.mrr, air = gap <= 0, left = air ? null : Math.max(0, o.cash / gap);
  const x = air ? 1 : 1 - Math.min(left, 6) / 6;
  const sp = left >= 6 ? '6+' : left == null ? '' : left.toFixed(1);
  const label = air ? 'Airborne: MRR beats burn' : left <= 0 ? 'Out of runway' : sp + ' sprints of runway';
  const short = air ? 'Airborne' : left <= 0 ? 'Out of runway' : sp + ' sprints left';
  return { air, left, html: `<div class="rw-strip ${air ? 'air' : ''} ${!air && left <= 0 ? 'out' : ''}" title="${label}"><div class="rw-tar"></div><svg class="rw-plane" style="--x:${x.toFixed(3)}" viewBox="0 -5 64 30" aria-hidden="true">${PLANE}</svg></div>`, label, short };
}
const nameOf = (c, id) => esc((c.byId[id] || {}).name || 'Someone');
const whoTag = (c, id) => `<span class="who" style="--pc:${(c.byId[id] || {}).color || '#888'}">${nameOf(c, id)}</span>`;
const BAND = { doodad: 'MARKET · DOODAD', lucky: 'MARKET · LUCKY BREAK', incident: 'MARKET · INCIDENT' };
const STEP = { wait: '', market: 'Flipping', incident: 'Incident!', opp: 'Choosing', pick: 'Targeting', partner: 'Partnering', line: 'Writing pitch', done: '✓ Done' };
const phaseName = v => ({ intro: 'Get ready', sprint: 'Market + build', pitch: 'Pitch round', payday: 'Payday', funding: 'Funding Round', accuse: 'Name the Short Seller', end: 'Final' })[v.phase];
const fundTxt = o => FUND[o] ? FUND[o][2] : '';

function flaps(v) {
  const f = [['Sprint', v.phase === 'end' ? 'Done' : `${v.sprint} of ${v.total}`], ['Step', phaseName(v)], ['Mode', v.full ? 'Full · 45 min' : 'Lite · 30 min']];
  if (v.phase === 'pitch' && v.pn) f.push(['Pitch', `${Math.min(v.pi, v.pn)} of ${v.pn}`]);
  return `<div class="rw-top"><div class="rw-logo">Run<span>way</span></div><div class="rw-flaps">${f.map(([a, b]) => `<div class="rw-flap"><small>${a}</small><b>${b}</b></div>`).join('')}</div></div>`;
}
function statusOf(v, c, id) {
  const o = v.co[id];
  if (v.phase === 'intro') return v.ready.includes(id) ? '<span class="rw-ok">✓ Ready</span>' : '';
  if (v.phase === 'sprint') return o.step === 'done' ? '<span class="rw-ok">✓ Done</span>' : o.step === 'incident' ? '<span class="rw-hot">Incident!</span>' : `<span class="mut">${STEP[o.step] || ''}</span>`;
  if (v.phase === 'pitch' && v.cur) {
    const p = v.cur;
    if (id === p.pid || id === p.with) return '<span class="rw-on">On stage</span>';
    if (p.target && id === p.target.pid) return '<span class="rw-on">Defending</span>';
    if (p.stage !== 'result') return p.voted.includes(id) ? '<span class="rw-ok">✓ Voted</span>' : '<span class="mut">Board</span>';
    return '';
  }
  if (v.phase === 'payday' && v.pay) { const r = v.pay.find(x => x.pid === id); if (!r) return ''; const d = r.after - r.before; return r.bridge ? '<span class="rw-hot">Bridge loan</span>' : `<span class="${d >= 0 ? 'rw-ok' : 'rw-hot'}">${d >= 0 ? '+' : ''}${k(d)}</span>` }
  if (v.phase === 'payday') return v.ready.includes(id) ? '<span class="rw-ok">✓ Ready</span>' : o.debt ? '<span class="mut">Paying debt?</span>' : '';
  if (v.phase === 'funding') return v.fund && v.fund.picks ? `<span class="${v.fund.picks[id] ? 'rw-on' : 'mut'}">${fundTxt(v.fund.picks[id])}</span>` : v.fund && v.fund.decided.includes(id) ? '<span class="rw-ok">✓ Decided</span>' : '';
  if (v.phase === 'accuse') return v.accused.includes(id) ? '<span class="rw-ok">✓ Voted</span>' : '';
  return '';
}
function board(v, c) {
  const ids = [...v.order].sort((a, b) => v.co[b].value - v.co[a].value);
  return `<section class="rw-board"><div class="rw-bhd"><span></span><span>Startup</span><span>Runway</span><span>Cash</span><span>MRR</span><span>Burn</span><span>Value</span><span></span></div>
    ${ids.map((id, n) => { const o = v.co[id], p = c.byId[id] || { color: '#888', name: '?' }, rw = runway(o);
      const hot = v.phase === 'pitch' && v.cur && (id === v.cur.pid || id === v.cur.with || (v.cur.target && id === v.cur.target.pid));
      return `<div class="rw-row ${hot ? 'on' : ''} ${p.on === false ? 'off' : ''}" style="--pc:${p.color}">
        <span class="rw-rank">${n + 1}</span>
        <span class="rw-id"><b>${esc(o.name)}</b><small>${esc(p.name)}${o.feats.length ? ` · ${plural(o.feats.length, 'feature')}` : ''}${o.debt ? ` · <i class="rw-debt">${o.debt} Debt</i>` : ''}${o.eq ? ` · Board ${o.eq}%` : ''}${o.ipo > 1 ? ` · IPO × ${o.ipo}` : ''}${o.star ? ' · ★' : ''}</small></span>
        <span class="rw-rw">${rw.html}<small class="${rw.air ? 'rw-ok' : !rw.air && rw.left < 1.5 ? 'rw-hot' : ''}">${rw.short}</small></span>
        <span class="rw-n">${k(o.cash)}</span><span class="rw-n">${k(o.mrr)}</span><span class="rw-n mut">${k(o.burn)}</span><span class="rw-n rw-val">${k(o.value)}</span>
        <span class="rw-st">${statusOf(v, c, id)}</span></div>` }).join('')}
  </section>`;
}
function logHTML(v, c, n = 6) {
  return `<ul class="log rw-log">${v.log.slice(0, n).map(l => `<li>${l.p ? `<span class="dot" style="--pc:${(c.byId[l.p] || {}).color || '#888'}"></span>` : ''}${esc(l.x)}</li>`).join('')}</ul>`;
}
function hostBtn(act, label, cls = '') { return `<div class="kbtnrow"><button class="go big ${cls}" data-hact="${act}">${label}</button></div>` }

// ---------------------------------------------------------------- big screen
function hostHTML(v, c) {
  if (!v.phase) return '';
  const dense = v.order.length > 8 ? 'rw-dense' : '';
  if (v.phase === 'end') return `<div class="${dense}">${flaps(v)}${endHost(v, c)}</div>`;
  return `<div class="${dense}">${flaps(v)}<div class="rw-main"><div>${board(v, c)}${dense ? '' : `<div class="card rw-logbox"><h3>What happened</h3>${logHTML(v, c, 6)}</div>`}</div><section class="rw-event">${eventHost(v, c)}</section></div></div>`;
}
function eventHost(v, c) {
  const n = v.order.length;
  if (v.phase === 'intro') return `<div class="rw-act"><h2>Meet the startups</h2>
    <p class="rw-lead">Everyone runs one. Check your phone for your company and peek at your <b>secret role</b>. Tap <b>Ready</b>.</p>
    <p class="rw-count">${v.ready.length} of ${n} ready</p>
    <ol class="rw-how"><li><b>Sprint</b>: everyone flips a Market card and picks an Opportunity on their phone, at the same time.</li><li><b>Pitch round</b>: your one-liner goes up here. Sell it out loud. The Board votes 1 to 5 in secret.</li><li><b>Payday</b>: cash + MRR − burn. Don't run out of runway.</li></ol>
    <p class="note">One of you is a Short Seller who profits when others fail. Watch for suspicious low votes.</p>${hostBtn('go', 'Start sprint 1')}</div>`;
  if (v.phase === 'sprint') {
    const flipped = v.order.filter(id => v.co[id].flip), doneN = v.order.filter(id => v.co[id].step === 'done').length;
    return `<div class="rw-act"><h2>Sprint ${v.sprint}: market and build</h2>
      <p class="rw-lead">On your phone: <b>1</b> flip a Market card · <b>2</b> buy an Opportunity or pass · <b>3</b> type your one-line pitch.</p>
      <p class="rw-count">${doneN} of ${n} done</p>
      <div class="rw-mkt">${flipped.length ? flipped.map(id => { const f = v.co[id].flip; return `<div class="rw-mc t-${f.t}"><div class="rw-band">${BAND[f.t]} · ${nameOf(c, id)}</div><b>${esc(f.n)}</b><small>${esc(f.d)}${v.co[id].did ? ` · <i>${esc(v.co[id].did)}</i>` : ''}</small></div>` }).join('') : '<p class="mut">No cards flipped yet.</p>'}</div></div>`;
  }
  if (v.phase === 'pitch') return pitchHost(v, c);
  if (v.phase === 'payday') return paydayHost(v, c);
  if (v.phase === 'funding') {
    const f = v.fund || { decided: [] };
    return `<div class="rw-act"><h2>Funding Round</h2><p class="rw-lead">The Board is offering cash for a share of your final valuation. Choose on your phone.</p>
      <div class="rw-offers">${FUND.map(([cash, eq, l]) => `<div class="rw-offer"><b>${eq ? `${k(cash)}` : 'Decline'}</b><small>${eq ? `for ${eq}% of your company` : 'keep 100%'}</small></div>`).join('')}</div>
      ${f.picks ? `<div class="rw-paid">${v.order.map(id => `<div class="rw-prow"><span>${whoTag(c, id)} <span class="mut">${esc(v.co[id].name)}</span></span><b>${fundTxt(f.picks[id])}</b></div>`).join('')}</div>${hostBtn('next', `Start sprint ${v.sprint + 1}`)}`
        : `<p class="rw-count">${f.decided.length} of ${n} decided</p>${hostBtn('lock', 'Lock the offers', '')}`}</div>`;
  }
  if (v.phase === 'accuse') return `<div class="rw-act rw-accuse"><h2>Who was the Short Seller?</h2>
    <p class="rw-lead">Someone has been betting against you all game. Name your suspect on your phone, in secret.</p>
    <p class="rw-count">${v.accused.length} of ${n} named a suspect</p>
    <p class="note">Name them right: +$25K. If the most votes land on them, their short profits are seized.</p>${hostBtn('reveal', 'Close the vote and reveal')}</div>`;
  return '';
}
function pitchHost(v, c) {
  const p = v.cur;
  if (!p) return `<div class="rw-act"><h2>Pitch round</h2><p class="mut">No pitches this sprint.</p></div>`;
  const o = v.co[p.pid] || { name: '?', pitch: '' }, po = isPO(p), T = p.tier ? TIER[p.tier] : null;
  const band = p.kind === 'feat' ? `OPPORTUNITY · ${p.tier.toUpperCase()}` : po ? `FAST TRACK · PITCH-OFF` : `FAST TRACK · ${p.name.toUpperCase()}`;
  const stakes = p.kind === 'feat' ? `Earns rating × ${k(T.pp)} MRR${T.min > 1 ? '. A 1 or 2 earns $0' : ''}.${p.acc ? ' +1 if the pitch says who it helps.' : ''}`
    : p.kind === 'ipo' ? '5 = value × 1.5 · 4 = value × 1.2 · 3 or less = −$20K'
    : p.kind === 'partner' ? 'Both startups earn rating × $4K MRR.'
    : po ? (p.kind === 'acquire' ? `Winner keeps ${esc(p.target.name)} and its ${k(p.target.mrr)} MRR.` : `If the attacker wins, $5K MRR moves from ${esc(p.target.name)} to them.`)
    : 'Earns rating × $8K MRR.';
  const who = po ? `${whoTag(c, p.pid)} <span class="mut">(${esc(o.name)})</span> takes on ${whoTag(c, p.target.pid)} <span class="mut">(${esc((v.co[p.target.pid] || {}).name || '')})</span>`
    : `${whoTag(c, p.pid)}${p.with ? ` and ${whoTag(c, p.with)}` : ''} <span class="mut">for ${esc(o.name)}: ${esc(o.pitch)}</span>`;
  let body = '';
  const votesIn = `${p.voted.length} of ${p.board.length} Board votes in`;
  if (p.stage === 'talk') body = `<p class="rw-cue">${po ? 'Attacker, then defender: make your case.' : 'Sell it! Out loud.'} <span class="mut">Board: vote on your phone when they finish.</span></p><p class="rw-count">${votesIn}</p>${hostBtn('open', 'Pitch done: Board votes')}`;
  else if (p.stage === 'vote') body = `<p class="rw-cue">Board, lock your votes in.</p><p class="rw-count">${votesIn}</p>${hostBtn('close', 'Close voting now')}`;
  else if (p.res) {
    const r = p.res;
    if (r.po) body = `<div class="rw-po"><div class="${r.won ? 'win' : ''}"><small>${nameOf(c, p.pid)}</small><b>${r.a}</b></div><div class="${r.won ? '' : 'win'}"><small>${nameOf(c, p.target.pid)}</small><b>${r.d}</b></div></div><p class="rw-out">${esc(r.text)}</p>`;
    else {
      const mx = Math.max(1, ...r.tally);
      body = `<div class="rw-res"><div class="rw-hist">${r.tally.map((x, j) => `<div><span class="rw-bar" style="--h:${x / mx}">${x || ''}</span><small>${j + 1}</small></div>`).join('')}</div>
        <div class="rw-rating"><small>Rating</small><b>${r.r}</b></div></div>
        <p class="rw-out ${r.flop ? 'bad' : ''}">${esc(r.text)}${r.notes.length ? ` <span class="mut">(${esc(r.notes.join(' · '))})</span>` : ''}</p>`;
    }
    body += hostBtn('next', v.queue.length ? 'Next pitch' : 'On to payday');
  }
  const next = v.queue.slice(0, 4);
  return `<div class="rw-act rw-pitch t-${po ? 'fast' : p.kind === 'feat' ? 'opp' : 'fast'}"><div class="rw-band">${band}</div>
    <h2 class="rw-feat">${esc(po ? p.target.name : p.name)}</h2>
    <p class="rw-wholine">${who}</p>
    <blockquote class="rw-line">${p.line ? `“${esc(p.line)}”` : '<span class="mut">No line typed. Wing it!</span>'}</blockquote>
    <p class="rw-stakes">${stakes}</p>${body}
    ${next.length ? `<p class="note rw-next">Up next: ${next.map(q => `${nameOf(c, q.pid)} (${esc(q.name)})`).join(' · ')}${v.queue.length > 4 ? ` · +${v.queue.length - 4} more` : ''}</p>` : ''}</div>`;
}
function paydayHost(v, c) {
  const rows = v.pay || v.order.map(id => { const o = v.co[id]; return { pid: id, before: o.cash, mrr: o.mrr, burn: o.burn, after: o.cash + o.mrr - o.burn, proj: true } });
  const last = v.sprint >= v.total;
  return `<div class="rw-act"><h2>Sprint ${v.sprint}: payday</h2>
    ${v.pay ? `<p class="rw-lead">Cash + MRR − burn.${v.pay.some(r => r.bridge) ? ' Out of cash? Bridge Loan: +$30K and 2 Debt.' : ''}</p>` : `<p class="rw-lead">Pay off Debt on your phone now if you want ($10K a token), then tap Ready.</p><p class="rw-count">${v.ready.length} of ${v.order.length} ready</p>`}
    <table class="rw-table"><thead><tr><th>Startup</th><th>Cash</th><th>+ MRR</th><th>− Burn</th><th>${v.pay ? 'Now' : 'After'}</th><th></th></tr></thead><tbody>
    ${rows.map(r => `<tr><td>${whoTag(c, r.pid)}</td><td>${k(r.before)}</td><td>${k(r.mrr)}</td><td>${k(r.burn)}</td><td><b>${k(r.after)}</b></td><td>${r.bridge ? '<span class="rw-hot">Bridge loan</span>' : r.up && v.full ? '<span class="rw-ok">Fast Track!</span>' : r.up ? '<span class="rw-ok">Airborne!</span>' : r.down ? '<span class="rw-hot">Back on the ground</span>' : ''}</td></tr>`).join('')}</tbody></table>
    ${v.pay && v.order.length <= 6 ? chart(v, c) : ''}
    ${v.pay ? hostBtn('next', last ? 'Final round: name the Short Seller' : v.full && v.sprint === 2 ? 'Funding Round' : `Start sprint ${v.sprint + 1}`) : hostBtn('payday', 'Run payday now')}</div>`;
}
function chart(v, c) {
  const W = 560, H = 150, l = 40, r = W - 10, t = 8, b = H - 20, n = v.total;
  const hi = Math.max(40, ...v.order.flatMap(id => v.co[id].hist)), step = hi > 90 ? 30 : hi > 50 ? 20 : 10, mx = Math.ceil(hi * 1.05 / step) * step;
  const X = i => l + i * (r - l) / n, Y = x => b - x / mx * (b - t);
  let g = [...Array(mx / step + 1).keys()].map(i => i * step).map(x => `<line x1="${l}" x2="${r}" y1="${Y(x)}" y2="${Y(x)}" stroke="var(--line)"/><text x="${l - 6}" y="${Y(x) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">$${x}K</text>`).join('');
  g += [...Array(n + 1).keys()].map(i => `<text x="${X(i)}" y="${H - 4}" text-anchor="middle" font-size="11" fill="var(--mut)">${i ? 'S' + i : 'Start'}</text>`).join('');
  g += `<line x1="${l}" x2="${r}" y1="${Y(20)}" y2="${Y(20)}" stroke="#ffc20e" stroke-width="2.5" stroke-dasharray="6 4"/>`;
  for (const id of v.order) { const h = v.co[id].hist, col = (c.byId[id] || {}).color || '#888'; g += `<path d="${h.map((x, j) => `${j ? 'L' : 'M'}${X(j)} ${Y(x)}`).join(' ')}" fill="none" stroke="${col}" stroke-width="2.5"/>${h.map((x, j) => `<circle cx="${X(j)}" cy="${Y(x)}" r="3" fill="${col}"/>`).join('')}` }
  return `<div class="rw-chart"><small class="mut">MRR after each payday. Above the yellow line ($20K burn) a startup is off the ground.</small><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="MRR by sprint">${g}</svg></div>`;
}
function endHost(v, c) {
  const f = v.final; if (!f) return '';
  const win = f.winners.map(id => whoTag(c, id)).join(' and ');
  const top = f.rows[0];
  const ssCo = v.co[f.ss];
  const tallyRows = Object.entries(f.tally).sort((a, b) => b[1] - a[1]);
  return `<div class="rw-end">
    <section><div class="rw-win">${win} ${f.winners.length > 1 ? 'tie' : 'wins'} with ${k(top ? top.fin : 0)}${f.winners.length === 1 && top ? ` <span>(${esc((v.co[top.pid] || {}).name || '')})</span>` : ''}.${f.ssIn && !f.caught ? ' The Short Seller got away with it, so they win too.' : ''}</div>
      <table class="rw-table rw-final"><thead><tr><th></th><th>Startup</th><th>Cash</th><th>MRR × 3</th><th>Debt</th><th>IPO</th><th>Named the SS</th><th>Board share</th><th>Short book</th><th>Valuation</th></tr></thead><tbody>
      ${f.rows.map((r, n) => `<tr class="${f.winners.includes(r.pid) ? 'top' : ''}"><td>${n + 1}</td><td>${whoTag(c, r.pid)} <span class="mut">${esc((v.co[r.pid] || {}).name || '')}</span></td><td>${k(r.cash)}</td><td>${k(r.m3)}</td><td>${r.debt ? '−' + k(r.debt) : '–'}</td><td>${r.ipo > 1 ? '× ' + r.ipo : '–'}</td><td>${r.pid === f.ss ? '<span class="rw-hot">Short Seller</span>' : r.named ? '+$25K' : '–'}</td><td>${r.eq ? '−' + r.eq + '%' : '–'}</td><td>${r.book ? '+' + k(r.book) : r.pid === f.ss && f.caught ? '<span class="rw-hot">Seized</span>' : '–'}</td><td><b class="rw-fin">${k(r.fin)}</b></td></tr>`).join('')}</tbody></table>
      ${v.order.length <= 8 ? chart(v, c) : ''}</section>
    <section class="rw-ssbox"><div class="rw-band">THE SHORT SELLER</div>
      <p class="rw-ssname">${whoTag(c, f.ss)}</p><p class="mut">${ssCo ? esc(ssCo.name) : 'Left the game'}</p>
      <p class="rw-ssverdict ${f.caught ? 'caught' : ''}">${!f.ssIn ? 'They left before the end.' : f.caught ? `Caught! ${k(f.book)} in short profits seized.` : `Got away with it: +${k(f.book)} short profits.`}</p>
      ${f.notes.length ? `<ul class="log">${f.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '<p class="mut">Their short book never paid out.</p>'}
      ${f.rumorHit ? `<p class="note">They planted the rumor on ${nameOf(c, f.rumorHit)}.</p>` : ''}
      <h3>The room's votes</h3><div class="rw-tally">${tallyRows.map(([id, n]) => `<span class="${id === f.ss ? 'hit' : ''}">${nameOf(c, id)} <b>${n}</b></span>`).join('') || '<span class="mut">Nobody voted.</span>'}</div></section></div>`;
}

// ---------------------------------------------------------------- phone
function phoneHTML(v, me, c) {
  if (!v.phase || !v.co) return '<div class="kwait"><p class="mut">Loading…</p></div>';
  const o = v.co[c.pid];
  if (!o || me.out) return `<div class="kwait"><p class="kbig">Watching</p><p>You're not running a startup in this game. Enjoy the show on the big screen.</p></div>`;
  const rw = runway(o), rank = [...v.order].sort((a, b) => v.co[b].value - v.co[a].value).indexOf(c.pid) + 1;
  const head = `<div class="rw-me" style="--pc:${(c.byId[c.pid] || {}).color || '#888'}"><div class="rw-mehd"><b>${esc(o.name)}</b><span class="pill">#${rank} of ${v.order.length}</span></div><small class="mut">${esc(o.pitch)}</small>
    <div class="rw-ms"><div><small>Cash</small><b>${k(o.cash)}</b></div><div><small>MRR</small><b>${k(o.mrr)}</b></div><div><small>Burn</small><b>${k(o.burn)}</b></div><div><small>Debt</small><b>${o.debt}</b></div></div>
    ${rw.html}<small class="rw-rl">${rw.label}${v.full && o.esc ? ' · Fast Track' : ''}${o.star ? ' · Rockstar ★' : ''}${o.eq ? ` · Board owns ${o.eq}%` : ''}${o.ipo > 1 ? ` · IPO × ${o.ipo}` : ''}</small></div>`;
  const feats = o.feats.length ? `<div class="rw-chips">${o.feats.map(f => `<span class="rw-chip">${esc(f.name)}${f.r ? ' · ' + f.r + '★' : ''} · ${k(f.mrr)}</span>`).join('')}</div>` : '';
  return `${head}<div class="rw-pact">${phoneAct(v, me, c)}</div>${feats}${roleBox(v, me, c)}`;
}
const card = (t, band, title, body, btns = '') => `<div class="rw-card t-${t}"><div class="rw-band">${band}</div><div class="rw-cbd"><b>${esc(title)}</b><p>${body}</p>${btns ? `<div class="rw-cbtns">${btns}</div>` : ''}</div></div>`;
const waitingFor = (v, c, ids) => ids.length ? `Waiting for ${ids.slice(0, 5).map(id => nameOf(c, id)).join(', ')}${ids.length > 5 ? ` and ${ids.length - 5} more` : ''}.` : '';
function phoneAct(v, me, c) {
  const o = v.co[c.pid];
  if (v.phase === 'intro') return `<h3>You run ${esc(o.name)}</h3><p>${esc(o.pitch)}. $100K in the bank, $20K burn a sprint. Grow revenue before the runway ends.</p>
    <p class="note">Peek at your secret role below (keep your screen to yourself).</p>
    ${me.ready ? `<p class="rw-done">Ready. ${waitingFor(v, c, v.order.filter(id => !v.ready.includes(id)))}</p>` : `<button class="go big wide" data-act="ready">Ready</button>`}`;
  if (v.phase === 'sprint') return sprintPhone(v, me, c);
  if (v.phase === 'pitch') return pitchPhone(v, me, c);
  if (v.phase === 'payday') {
    if (v.pay) { const r = v.pay.find(x => x.pid === c.pid); return r ? `<h3>Payday</h3><p class="rw-big">${k(r.before)} + ${k(r.mrr)} − ${k(r.burn)} = <b>${k(r.after)}</b></p>${r.bridge ? '<p class="rw-hot">Out of cash: Bridge Loan, +$30K and 2 Debt.</p>' : ''}${r.up ? `<p class="rw-ok">${v.full ? 'MRR beats burn: out of the rat race. Next sprint you draw from the Fast Track deck.' : 'MRR beats burn: airborne!'}</p>` : ''}${r.down ? '<p class="rw-hot">Burn caught up with you. Back in the rat race.</p>' : ''}<p class="note">Watch the big screen.</p>` : '' }
    return `<h3>Payday is coming</h3><p class="rw-big">${k(o.cash)} + ${k(o.mrr)} − ${k(o.burn)} = <b>${k(o.cash + o.mrr - o.burn)}</b></p>
      ${o.debt ? `<p>You hold <b>${plural(o.debt, 'Debt token')}</b>. Each one costs $5K of valuation at the end and 10 seconds on every incident. Clear one for $10K?</p><button class="wide big" data-act="paydebt" ${o.cash >= 10 ? '' : 'disabled'}>Pay $10K: clear 1 Debt</button>` : ''}
      ${me.ready ? `<p class="rw-done">Ready. ${waitingFor(v, c, v.order.filter(id => !v.ready.includes(id)))}</p>` : `<button class="go big wide" data-act="ready">Ready for payday</button>`}`;
  }
  if (v.phase === 'funding') {
    if (v.fund && v.fund.picks) return `<h3>Funding Round</h3><p>You chose: <b>${fundTxt(v.fund.picks[c.pid])}</b>.</p><p class="note">Watch the big screen.</p>`;
    return `<h3>Funding Round</h3><p>The Board offers cash now for a share of your <b>final valuation</b>. Pick one. You can change it until the offers lock.</p>
      <div class="stack">${FUND.map(([cash, eq, l], j) => `<button class="big wide ${me.fund === j ? 'on' : ''}" data-act="fund" data-o="${j}">${l}</button>`).join('')}</div>
      ${me.fund != null ? `<p class="rw-done">Chosen. ${waitingFor(v, c, v.order.filter(id => !v.fund.decided.includes(id)))}</p>` : ''}`;
  }
  if (v.phase === 'accuse') return `<h3>Who was the Short Seller?</h3><p>Name your suspect. Right = +$25K. Nobody sees your vote until the reveal.</p>
    <div class="stack">${v.order.filter(id => id !== c.pid).map(id => `<button class="big wide ${me.accuse === id ? 'on' : ''}" data-act="accuse" data-to="${esc(id)}">${nameOf(c, id)} <span class="mut">· ${esc(v.co[id].name)}</span></button>`).join('')}</div>
    ${me.accuse ? `<p class="rw-done">Locked: ${nameOf(c, me.accuse)}. You can change it until the vote closes.</p>` : ''}`;
  if (v.phase === 'end' && v.final) {
    const f = v.final, r = f.rows.find(x => x.pid === c.pid), n = f.rows.indexOf(r) + 1;
    return `<h3>${f.winners.includes(c.pid) ? 'You win!' : `You finished #${n}`}</h3>${r ? `<p class="rw-big">Valuation <b>${k(r.fin)}</b></p>` : ''}
      <p>The Short Seller was <b>${nameOf(c, f.ss)}</b>. ${f.ss === c.pid ? (f.caught ? 'You were caught. Your short book was seized.' : `You got away with it: +${k(f.book)}.`) : r && r.named ? 'You named them: +$25K.' : 'You missed them.'}</p><p class="note">Full results on the big screen.</p>`;
  }
  return '';
}
function sprintPhone(v, me, c) {
  const o = v.co[c.pid], step = me.step;
  const flipLine = o.flip && step !== 'incident' ? `<div class="rw-fl t-${o.flip.t}"><small>${BAND[o.flip.t]}</small> <b>${esc(o.flip.n)}</b> · ${esc(o.flip.d)}</div>` : '';
  if (step === 'market') return `<h3>Sprint ${v.sprint}: the Market</h3><p>Flip your Market card. Doodads cost cash, lucky breaks help, and an incident is a puzzle against the clock.</p><button class="go big wide" data-act="flip">Flip Market card</button>`;
  if (step === 'incident' && me.inc) {
    const left = c.left != null ? Math.max(0, c.left - me.inc.until) : me.inc.sec;
    return `${card('incident', 'MARKET · INCIDENT', me.inc.n, esc(me.inc.q))}<p class="rw-clock ${left <= 10 ? 'low' : ''}">${left}s</p>
      <div class="stack">${me.inc.o.map((x, j) => `<button class="big wide" data-act="answer" data-n="${j}">${esc(x)}</button>`).join('')}</div>
      <p class="note">Wrong or too slow: −$10K${o.debt ? ` and −${k(5 * o.debt)} MRR (your Debt)` : ''}.</p>`;
  }
  if (step === 'opp') {
    const cards = (me.cards || []).map(x => x.fast
      ? card('fast', 'FAST TRACK', x.name, esc(x.d) + (x.ok ? '' : ' <b>Not playable right now.</b>'), `<button class="go" data-act="ft" data-i="${x.idx}" ${x.ok ? '' : 'disabled'}>${x.cost ? 'Play ' + k(x.cost) : 'Play'}</button>`)
      : card('opp', `OPPORTUNITY · ${x.tier.toUpperCase()}`, x.name, `Cost ${k(x.cost)}. Earns rating × ${k(x.pp)} MRR.${x.min > 1 ? ' A 1 or 2 earns $0.' : ''}${x.acc ? ' +1 if your pitch says who it helps.' : ''}`,
        `<button class="go" data-act="buy" data-i="${x.idx}" ${x.canBuy ? '' : 'disabled'}>${me.free ? 'Free (intern)' : 'Buy ' + k(x.cost)}</button>${me.free ? '' : `<button data-act="ship" data-i="${x.idx}" ${x.canShip ? '' : 'disabled'}>Ship fast ${k(x.cost / 2)} + Debt</button>`}`)).join('');
    return `${flipLine}<h3>${(me.cards || [])[0] && me.cards[0].fast ? 'Fast Track' : 'Opportunity'}</h3><p class="note">Cash ${k(o.cash)}. Pick one card, or pass.</p><div class="rw-cards">${cards}</div>
      <div class="kbtnrow"><button data-act="pass">Pass this sprint</button>${v.full && o.debt ? `<button data-act="refactor">Refactor sprint: clear ${o.debt} Debt</button>` : ''}</div>`;
  }
  if (step === 'pick') return `<h3>${esc(me.pend ? me.pend.name : '')}: pick a target</h3><p class="note">Which rival feature are you going after? They will defend it in a pitch-off. Costs ${k(me.pend ? me.pend.cost : 0)}.</p>
    <div class="stack">${(me.targets || []).map(t => `<button class="wide" data-act="target" data-to="${esc(t.to)}" data-fid="${t.fid}">${esc(t.name)} · ${esc(t.co)} (${nameOf(c, t.to)}) · ${k(t.mrr)} MRR</button>`).join('')}</div><div class="kbtnrow"><button data-act="back">Back</button></div>`;
  if (step === 'partner') return `<h3>Strategic Partnership: pick a partner</h3><p class="note">You both pay $10K and pitch together. Both earn rating × $4K MRR.</p>
    <div class="stack">${(me.partners || []).map(id => `<button class="wide" data-act="partner" data-to="${esc(id)}">${nameOf(c, id)} · ${esc(v.co[id].name)}</button>`).join('')}</div><div class="kbtnrow"><button data-act="back">Back</button></div>`;
  if (step === 'line') {
    const p = me.pend || {}, po = isPO(p);
    return `${flipLine}<h3>${po ? `Pitch-off for ${esc(p.target ? p.target.name : '')}` : `Pitch: ${esc(p.name || '')}`}</h3>
      <p>Write <b>one line</b> for the big screen${po ? ': why customers should switch to you' : `: what ${esc(p.name || '')} does for ${esc(o.name)}`}${p.acc ? ', and <b>who it helps</b>' : ''}. In the pitch round you sell it out loud.</p>
      <form data-act="line" class="stack"><input name="line" maxlength="100" autocomplete="off" placeholder="${po ? 'Our version is faster, friendlier and half the price.' : 'One line that makes the Board want it'}" aria-label="Your one-line pitch"><button class="go big wide">Lock in my pitch</button></form>`;
  }
  if (step === 'done') {
    const waiting = v.order.filter(id => v.co[id].step !== 'done');
    return `${flipLine}<h3>${o.did === 'Passed' ? 'You passed this sprint' : 'Locked in'}</h3>${(me.queued || []).length ? `<p>You pitch <b>${esc(me.queued.map(q => q.name).join(', '))}</b> in the pitch round. Get your line ready to say out loud.</p>` : o.did && o.did !== 'Passed' ? `<p>${esc(o.did)}.</p>` : ''}<p class="rw-done">${waitingFor(v, c, waiting) || 'Everyone is done.'}</p>`;
  }
  return '<p class="mut">Get ready…</p>';
}
function pitchPhone(v, me, c) {
  const p = v.cur;
  if (!p) return '<p class="mut">On to payday…</p>';
  const po = isPO(p), mine = c.pid === p.pid || c.pid === p.with, def = po && p.target.pid === c.pid;
  const title = po ? `Pitch-off: ${esc(p.target.name)}` : esc(p.name);
  const coName = esc((v.co[p.pid] || {}).name || '');
  const upNext = (me.queued || []).length ? `<p class="note">You still pitch: ${esc(me.queued.map(q => q.name).join(', '))}.</p>` : '';
  if (p.stage === 'result' && p.res) {
    const r = p.res;
    return `<h3>${title}</h3>${r.po ? `<p class="rw-big">${r.a} to ${r.d}</p><p>${esc(r.text)}</p>` : `<p class="rw-big">Rated <b>${r.r}</b>: ${esc(r.text)}</p>${r.notes.length ? `<p class="note">${esc(r.notes.join(' · '))}</p>` : ''}`}${upNext}`;
  }
  if (mine) return `<div class="rw-onstage"><small>You're on!</small><b>${title}</b><p>${po ? 'Make your case out loud: why should their customers switch to you?' : `Sell it out loud for ${coName}.`}${p.line ? ` Your line is on the big screen: “${esc(p.line)}”` : ''}</p></div>
    ${p.stage === 'talk' ? `<button class="go big wide" data-act="done">I'm done: Board, vote!</button>` : `<p class="rw-done">The Board is voting: ${p.voted.length} of ${p.board.length} in.</p>`}`;
  if (def) return `<div class="rw-onstage"><small>Defend!</small><b>${esc(p.target.name)}</b><p>${nameOf(c, p.pid)} wants your feature. After their pitch, tell the Board why your customers stay.</p></div><p class="rw-done">Board votes: ${p.voted.length} of ${p.board.length} in.</p>`;
  if (!p.board.includes(c.pid)) return `<p>Watch the big screen.</p>`;
  const help = p.acc ? `<div class="kbtnrow"><button class="wide ${me.help ? 'on' : ''}" data-act="help" data-on="${me.help ? '0' : '1'}">${me.help ? '✓ ' : ''}The pitch says who it helps (+1)</button></div>` : '';
  const btns = po
    ? `<div class="grid2 rw-po2"><button class="big ${me.vote === 'a' ? 'on' : ''}" data-act="vote" data-n="a">${nameOf(c, p.pid)}<small>attacker</small></button><button class="big ${me.vote === 'd' ? 'on' : ''}" data-act="vote" data-n="d">${nameOf(c, p.target.pid)}<small>defender</small></button></div>`
    : `<div class="rw-rate">${[1, 2, 3, 4, 5].map(n => `<button class="${me.vote === n ? 'on' : ''}" data-act="vote" data-n="${n}" aria-pressed="${me.vote === n}">${n}</button>`).join('')}</div><div class="rw-ratehint"><span>Pass</span><span>Ship it!</span></div>`;
  return `<p class="rw-kicker">You're on the Board</p><h3>${title}</h3><p class="note">${po ? `${nameOf(c, p.pid)} vs ${nameOf(c, p.target.pid)}. Who wins it?` : `${nameOf(c, p.pid)}${p.with ? ` and ${nameOf(c, p.with)}` : ''} for ${coName}.`} ${p.stage === 'talk' ? 'Listen, then vote. You can change it until voting closes.' : '<b>Voting is open. Lock it in!</b>'}</p>
    ${btns}${help}${me.vote != null ? `<p class="rw-done">Your vote is in (secret). ${p.voted.length} of ${p.board.length} in.</p>` : ''}${upNext}`;
}
function roleBox(v, me, c) {
  const open = !!c.ui.peek;
  const ss = me.role === 'ss';
  if (v.phase === 'end') return '';
  let body = '';
  if (open && !ss) body = `<p><b>Founder.</b> Build the most valuable startup. One player is secretly a <b>Short Seller</b> who profits when others fail. Look for low votes that don't fit. Name them at the end for +$25K.</p>`;
  if (open && ss) {
    const s = me.short || {}, inSprint = v.phase === 'sprint', rivals = v.order.filter(id => id !== c.pid);
    body = `<p><b>Short Seller.</b> You still run ${esc(v.co[c.pid].name)}, but you also profit when a rival fails. Pick who to short each sprint: you earn <b>$10K</b> when they fail an incident, flop a pitch (2 or less) or lose a pitch-off, and <b>$20K</b> if they need a Bridge Loan. If the room names you at the end, your short book is seized. Blend in.</p>
      <p class="rw-book">Short book <b>${k(s.book || 0)}</b> · shorting <b>${s.target ? nameOf(c, s.target) : 'nobody'}</b></p>
      ${inSprint ? `<p class="note">Change your short (only during a sprint):</p><div class="rw-chips">${rivals.map(id => `<button class="${s.target === id ? 'on' : ''}" data-act="short" data-to="${esc(id)}">${nameOf(c, id)}</button>`).join('')}</div>` : ''}
      ${!s.rumorUsed ? (inSprint ? `<p class="note">Once per game, plant a rumor: a rival's next pitch is rated 1 lower.</p><div class="rw-chips">${rivals.map(id => `<button data-act="rumor" data-to="${esc(id)}">Rumor: ${nameOf(c, id)}</button>`).join('')}</div>` : '<p class="note">Your rumor is still unused. Plant it during a sprint.</p>') : s.rumor ? `<p class="note">Rumor planted on ${nameOf(c, s.rumor)}. It hits their next pitch.</p>` : '<p class="note">Your rumor has been used.</p>'}
      ${(s.notes || []).length ? `<ul class="log">${s.notes.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
  }
  return `<div class="rw-role"><button class="wide" data-ui="peek">${open ? 'Hide my secret role' : 'Peek at my secret role'}</button>${body}</div>`;
}

// ---------------------------------------------------------------- styles (every class starts with rw-)
function CSS() {
  return `
:root{--rw-tar:#262b31;--rw-yel:#ffc20e;--rw-blue:light-dark(#2369d1,#5c9cf0);--rw-red:light-dark(#d23b30,#f0695f);--rw-grn:light-dark(#1d8549,#4cc27f);--rw-org:light-dark(#cf5d17,#f39a5b);--rw-pink:light-dark(#b8366f,#ea7fb0)}
.rw-top{background:var(--rw-tar);color:#fff;border-radius:14px;padding:8px 16px;display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;justify-content:space-between;margin-bottom:12px}
.rw-logo{font:700 38px/1 "Barlow Condensed",sans-serif;color:#fff}.rw-logo span{color:var(--rw-yel)}
.rw-flaps{display:flex;gap:8px;flex-wrap:wrap}
.rw-flap{background:#14171b;border-radius:6px;padding:4px 12px;color:#fff;min-width:90px}
.rw-flap small{display:block;font-size:11px;color:#aab3bd;text-transform:uppercase;letter-spacing:.06em}
.rw-flap b{font:700 22px/1.1 "Barlow Condensed",sans-serif;color:var(--rw-yel)}
.rw-main{display:grid;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:16px;align-items:start}
@media(max-width:900px){.rw-main{grid-template-columns:minmax(0,1fr)}}
.rw-board{background:var(--pan);border-radius:14px;padding:8px 12px}
.rw-bhd,.rw-row{display:grid;grid-template-columns:22px minmax(0,1.35fr) minmax(0,1fr) 62px 52px 52px 66px 92px;gap:8px;align-items:center}
.rw-bhd{font-size:11px;text-transform:uppercase;letter-spacing:.06em;color:var(--mut);padding:2px 0 4px}
.rw-bhd span:nth-child(n+4){text-align:right}
.rw-row{padding:7px 6px;border-top:1px solid var(--line);border-left:5px solid var(--pc);border-radius:4px;transition:background .3s}
.rw-row.on{background:color-mix(in srgb,var(--rw-yel) 22%,transparent)}
.rw-row.off{opacity:.55}
.rw-rank{font:700 20px/1 "Barlow Condensed",sans-serif;color:var(--mut);text-align:center}
.rw-id b{display:block;font:700 22px/1.05 "Barlow Condensed",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-id small{display:block;font-size:12.5px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.rw-debt{color:var(--rw-red);font-style:normal;font-weight:700}
.rw-rw small{display:block;font-size:11px;color:var(--mut);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw-rw small.rw-ok{color:var(--rw-grn)}.rw-rw small.rw-hot{color:var(--rw-red)}
.rw-n{font:700 21px/1 "Barlow Condensed",sans-serif;text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums}
.rw-val{color:var(--ink)}
.rw-st{font-size:13px;font-weight:700;text-align:right;white-space:nowrap}
.rw-ok{color:var(--rw-grn);font-weight:700}.rw-hot{color:var(--rw-red);font-weight:700}
.rw-on{background:var(--rw-yel);color:#14181d;border-radius:6px;padding:2px 8px;font-weight:700}
.rw-dense .rw-top{padding:4px 14px;margin-bottom:8px}.rw-dense .rw-logo{font-size:30px}
.rw-dense .rw-row{padding:3px 6px}.rw-dense .rw-id{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.rw-dense .rw-id b{font-size:18px;display:inline}.rw-dense .rw-id small{display:inline;margin-left:6px}
.rw-dense .rw-n{font-size:18px}.rw-dense .rw-strip{height:17px}.rw-dense .rw-plane{width:26px;height:12px;bottom:4px;left:calc((100% - 26px) * var(--x))}.rw-dense .rw-strip.air .rw-plane{bottom:7px}
.rw-dense .rw-rw small{display:none}.rw-dense .rw-st{font-size:12px}
.rw-dense .rw-mkt{grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}.rw-dense .rw-mc b{font-size:13px}.rw-dense .rw-mc small{font-size:11.5px}.rw-dense .rw-mc .rw-band{font-size:9.5px;padding:3px 8px}
.rw-dense .rw-table{font-size:14px;margin:4px 0}.rw-dense .rw-table td,.rw-dense .rw-table th{padding:2px 6px}
.rw-dense .rw-act{padding:12px 16px}.rw-dense .rw-act h2{font-size:30px}.rw-dense .rw-feat{font-size:44px!important}.rw-dense .rw-win{font-size:24px;padding:8px 14px}
.rw-strip{position:relative;height:22px}
.rw-tar{position:absolute;left:0;right:0;bottom:2px;height:9px;border-radius:3px;background:var(--rw-tar) repeating-linear-gradient(90deg,transparent 0 6px,rgba(255,255,255,.8) 6px 14px,transparent 14px 20px) center/100% 2px no-repeat;border-right:4px solid #d23b30}
.rw-plane{position:absolute;bottom:6px;width:30px;height:14px;fill:var(--pc,#2369d1);left:calc((100% - 30px) * var(--x));transition:left .8s ease,bottom .8s ease,transform .8s ease}
.rw-strip.air .rw-plane{bottom:12px;transform:rotate(-14deg)}
.rw-strip.out .rw-tar{border-right-color:var(--rw-red);box-shadow:0 0 0 2px var(--rw-red)}
.rw-logbox{margin-top:12px;padding:10px 14px}.rw-logbox h3{margin:0 0 4px;font-size:18px}
.rw-log{font-size:14px}.rw-log li{padding:3px 0}
.rw-event{min-width:0}
.rw-act{background:var(--pan);border-radius:14px;padding:16px 18px;border-top:6px solid var(--rw-yel)}
.rw-act h2{font-size:34px;margin:0 0 6px}
.rw-lead{font-size:18px;margin:4px 0 8px}
.rw-count{font:700 26px/1.1 "Barlow Condensed",sans-serif;margin:6px 0}
.rw-how{padding-left:20px;font-size:16px}.rw-how li{margin:6px 0}
.rw-mkt{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-top:8px}
.rw-mc{background:var(--bg);border:2px solid var(--line);border-radius:10px;overflow:hidden;display:grid}
.rw-mc b{padding:4px 10px 0;font-size:15px;line-height:1.2}.rw-mc small{padding:2px 10px 6px;font-size:12.5px;color:var(--mut);line-height:1.3}
.rw-band{padding:4px 10px;font-size:11px;font-weight:800;letter-spacing:.04em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.t-opp{border-color:var(--rw-blue)}.t-opp>.rw-band{background:color-mix(in srgb,var(--rw-blue) 18%,transparent)}
.t-doodad{border-color:var(--rw-org)}.t-doodad>.rw-band{background:color-mix(in srgb,var(--rw-org) 18%,transparent)}
.t-lucky{border-color:var(--rw-grn)}.t-lucky>.rw-band{background:color-mix(in srgb,var(--rw-grn) 18%,transparent)}
.t-incident{border-color:var(--rw-red)}.t-incident>.rw-band{background:color-mix(in srgb,var(--rw-red) 18%,transparent)}
.t-fast{border-color:var(--rw-pink)}.t-fast>.rw-band{background:color-mix(in srgb,var(--rw-pink) 18%,transparent)}
.rw-pitch{border-top-color:var(--rw-blue);padding-top:0;overflow:hidden}.rw-pitch.t-fast{border-top-color:var(--rw-pink)}
.rw-pitch>.rw-band{margin:0 -18px 10px;padding:6px 18px;font-size:13px}
.rw-feat{font-size:52px!important;line-height:1}
.rw-wholine{font-size:17px;margin:4px 0}
.rw-line{margin:10px 0;padding:12px 16px;background:var(--bg);border-left:6px solid var(--rw-yel);border-radius:8px;font-size:26px;font-weight:600;line-height:1.25}
.rw-stakes{font-size:15px;color:var(--mut);margin:4px 0}
.rw-cue{font-size:20px;font-weight:700;margin:10px 0 0}
.rw-res{display:flex;gap:24px;align-items:end;margin:10px 0}
.rw-hist{display:grid;grid-template-columns:repeat(5,44px);gap:8px;align-items:end;height:120px}
.rw-hist div{display:grid;justify-items:center;align-content:end;height:100%}
.rw-bar{display:grid;place-items:start center;width:100%;height:calc(var(--h) * 96px + 4px);background:var(--rw-yel);color:#14181d;font-weight:800;border-radius:6px 6px 0 0;font-size:14px;animation:rwgrow .5s ease-out}
.rw-hist small{font:700 18px/1.2 "Barlow Condensed",sans-serif}
@keyframes rwgrow{from{height:4px}}
.rw-rating small{display:block;color:var(--mut);font-size:13px}.rw-rating b{font:700 96px/0.9 "Barlow Condensed",sans-serif}
.rw-out{font:700 28px/1.15 "Barlow Condensed",sans-serif;margin:6px 0}.rw-out.bad{color:var(--rw-red)}
.rw-po{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin:10px 0}
.rw-po div{background:var(--bg);border-radius:10px;padding:10px;text-align:center;border:3px solid var(--line)}.rw-po div.win{border-color:var(--rw-yel)}
.rw-po small{display:block;font-weight:700}.rw-po b{font:700 64px/1 "Barlow Condensed",sans-serif}
.rw-next{margin-top:10px}
.rw-table{border-collapse:collapse;width:100%;font-size:15px;margin:8px 0}
.rw-table th,.rw-table td{padding:5px 6px;border-bottom:1px solid var(--line);text-align:right;white-space:nowrap}
.rw-table th:first-child,.rw-table td:first-child,.rw-final td:nth-child(2),.rw-final th:nth-child(2){text-align:left}
.rw-table th{font-size:12px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em}
.rw-chart svg{display:block;width:100%;height:auto}
.rw-offers{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0}
.rw-offer{background:var(--bg);border-radius:10px;padding:10px;text-align:center}.rw-offer b{display:block;font:700 30px/1 "Barlow Condensed",sans-serif}.rw-offer small{color:var(--mut)}
.rw-paid{display:grid;gap:4px;margin:8px 0}.rw-prow{display:flex;justify-content:space-between;gap:8px;border-bottom:1px solid var(--line);padding:4px 0}
.rw-accuse{border-top-color:var(--rw-red)}
.rw-end{display:grid;grid-template-columns:minmax(0,1.7fr) minmax(0,1fr);gap:16px;align-items:start}
@media(max-width:900px){.rw-end{grid-template-columns:minmax(0,1fr)}}
.rw-win{background:var(--rw-yel);color:#14181d;border-radius:12px;padding:12px 16px;font:700 30px/1.15 "Barlow Condensed",sans-serif}.rw-win span{font-weight:600;opacity:.75}.rw-win .who{color:#14181d}
.rw-final tr.top td{background:color-mix(in srgb,var(--rw-yel) 20%,transparent)}.rw-fin{font:700 22px/1 "Barlow Condensed",sans-serif}
.rw-ssbox{background:var(--pan);border-radius:14px;padding:0 16px 16px;border:3px solid var(--rw-red);overflow:hidden}
.rw-ssbox>.rw-band{margin:0 -16px 8px;padding:6px 16px;background:var(--rw-red);color:#fff;font-size:13px}
.rw-ssname{font:700 44px/1 "Barlow Condensed",sans-serif;margin:6px 0 0}
.rw-ssverdict{font:700 26px/1.1 "Barlow Condensed",sans-serif;color:var(--rw-grn)}.rw-ssverdict.caught{color:var(--rw-red)}
.rw-tally{display:flex;flex-wrap:wrap;gap:6px}.rw-tally span{background:var(--bg);border-radius:99px;padding:3px 10px;font-weight:600}.rw-tally span.hit{background:var(--rw-red);color:#fff}
/* phone */
.rw-me{background:var(--pan);border-radius:14px;padding:10px 14px 8px;border-left:6px solid var(--pc)}
.rw-mehd{display:flex;justify-content:space-between;align-items:center;gap:8px}.rw-mehd b{font:700 28px/1 "Barlow Condensed",sans-serif}
.rw-ms{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin:6px 0 2px}
.rw-ms small{display:block;font-size:11px;color:var(--mut);text-transform:uppercase;letter-spacing:.05em}.rw-ms b{font:700 24px/1 "Barlow Condensed",sans-serif}
.rw-rl{display:block;font-size:12px;color:var(--mut)}
.rw-pact{margin:12px 0}.rw-pact h3{font-size:26px;margin:4px 0}
.rw-cards{display:grid;gap:10px;margin:8px 0}
.rw-card{background:var(--bg);border:2px solid var(--line);border-radius:12px;overflow:hidden}
.rw-cbd{padding:8px 12px 12px}.rw-cbd b{font-size:18px}.rw-cbd p{margin:4px 0;font-size:14.5px;color:var(--mut)}
.rw-cbtns{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
.rw-fl{background:var(--pan);border-radius:10px;padding:6px 10px;font-size:14px;border-left:5px solid var(--line)}.rw-fl small{font-size:10.5px;font-weight:800;color:var(--mut)}
.rw-fl.t-doodad{border-left-color:var(--rw-org)}.rw-fl.t-lucky{border-left-color:var(--rw-grn)}.rw-fl.t-incident{border-left-color:var(--rw-red)}
.rw-clock{font:700 56px/1 "Barlow Condensed",sans-serif;text-align:center;margin:8px 0;font-variant-numeric:tabular-nums}.rw-clock.low{color:var(--rw-red)}
.rw-done{font-weight:600;color:var(--mut)}
.rw-big{font:600 22px/1.3 "Barlow Condensed",sans-serif}.rw-big b{font-size:30px}
.rw-kicker{font-size:12px;font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:var(--mut);margin:0}
.rw-rate{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin:10px 0 2px}
.rw-rate button{min-height:64px;font:700 30px/1 "Barlow Condensed",sans-serif;padding:0}
.rw-ratehint{display:flex;justify-content:space-between;font-size:12px;color:var(--mut)}
.rw-po2 button{display:grid;gap:2px;min-height:72px}.rw-po2 small{font-weight:500;font-size:12px;opacity:.8}
.rw-onstage{background:var(--rw-tar);color:#fff;border-radius:14px;padding:14px}.rw-onstage small{font-weight:800;text-transform:uppercase;letter-spacing:.08em;color:var(--rw-yel)}.rw-onstage b{display:block;font:700 34px/1 "Barlow Condensed",sans-serif;margin:4px 0}.rw-onstage p{margin:4px 0}
.rw-onstage+button{margin-top:12px}
.rw-chips{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}
.rw-chip{font-size:13px;padding:3px 10px;border-radius:99px;background:var(--pan);border:1px solid var(--line)}
.rw-chips button{min-height:38px;font-size:14px;padding:0 12px}
.rw-role{margin-top:14px;border-top:1px dashed var(--line);padding-top:12px}.rw-role p{font-size:14.5px}
.rw-book{background:var(--pan);border-radius:10px;padding:8px 12px}
`;
}
