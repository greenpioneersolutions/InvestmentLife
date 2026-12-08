// Ship It: two squads build a product on a sticky-note wall, pitch it, then swap and review each other's work.
// One person on each squad is secretly the Saboteur, slipping a bad idea onto their own wall.
// Rules run on the big screen (host). Roles, flaw ideas, sticky authors and votes stay off the public view until the reveal.
import { esc, shuffle, plural } from '../../shared/util.js';

const SQUADS = [{ key: 'blue', name: 'Squad Blue', color: '#2369d1' }, { key: 'red', name: 'Squad Red', color: '#e5383b' }];

// [product, one-line brief, three starter stickies]
const BRIEFS = [
  ['LeafShare', 'An app that lets neighbors share yard tools instead of each buying a leaf blower.', ['Map of tools near you', 'Borrow in two taps', 'Return reminders']],
  ['Plated', 'Home cooks sell extra dinner portions to people on their street.', ["Tonight's menu feed", 'Pay on pickup', 'Allergy tags']],
  ['SitStay', 'Last minute pet sitting from verified neighbors.', ['Book a sitter in 60 seconds', 'Photo updates', 'Sitter reviews']],
  ['PetPal', 'A social network for the dogs in your neighborhood.', ['Daily walk buddies', 'Bark-o-meter mood tracker', 'Group playdate calendar']],
  ['RideAlong', 'Carpools to the office with coworkers who live nearby.', ['Match by commute', 'Split gas costs', 'Driver ratings']],
  ['FixIt', 'Book a local handyperson for jobs that take under an hour.', ['Snap a photo of the problem', 'Flat price up front', 'Same-day slots']],
  ['StudyBuddy', 'Matches students who need help with tutors one grade ahead.', ['Match by subject', '20 minute video sessions', 'Homework photo upload']],
  ['Plantly', 'Reminds you to water your plants and finds plant sitters when you travel.', ['Watering schedule', 'Plant ID by photo', 'Neighbor plant sitters']],
  ['GiftPool', 'Coworkers chip in together for birthday and farewell gifts.', ['Collect money with one link', 'Vote on the gift', 'Group card signing']],
  ['Lunchline', 'Order from the food trucks near your office and skip the queue.', ['Live truck map', 'Order ahead', 'Pickup alerts']],
  ['TinyGym', 'Ten minute workouts you can do at your desk.', ['Daily desk workout', 'Team step challenge', 'Stretch reminders']],
  ['SwapShelf', 'Trade books and board games with people in your building.', ['Scan a barcode to list', 'Building-only feed', 'Swap ratings']],
  ['ParkPal', 'Find and pay for street parking before you arrive.', ['Live open-spot map', 'Pay from your phone', 'Meter running out alerts']],
  ['KidRide', 'Parents share school pickups with families on the same route.', ['Shared pickup calendar', 'Verified parent profiles', '"Kids picked up" alerts']],
  ['ChoreChart', 'Roommates split chores fairly and stop arguing about the dishes.', ['Rotating chore wheel', 'Photo proof', 'House points leaderboard']],
  ['MeetMeter', 'Ends pointless meetings by voting on whether each one should have been an email.', ['Worth-it vote', 'Auto agenda', 'Hand-raise queue']],
  ['LostLoop', 'Report and find lost items around town.', ['Post a found item', 'Match alerts', 'Safe meetup spots']],
  ['QuietRoom', 'Book a quiet room at the office or library in two taps.', ['Live room map', 'Two-tap booking', 'Auto release for no-shows']],
  ['FridgeFriend', 'Tracks what is in your fridge and suggests dinners before food goes off.', ['Scan your receipt', 'Use-it-up recipes', 'Expiry nudges']],
  ['GearLoop', 'Rent camping gear from people nearby for the weekend.', ['Gear near you', 'Damage deposit', 'Pickup and drop-off times']],
];

// [the bad idea a Saboteur tries to slip onto the wall, the reviewer most likely to spot it]
const FLAWS = [
  ['Confirm every booking with a phone call', 'Customer'],
  ['Passwords must be exactly 6 digits', 'Security Auditor'],
  ['Light gray text on a white background', 'Accessibility Reviewer'],
  ['We keep all user photos forever, no delete', 'Legal'],
  ["Show everyone's home address on their profile", 'Security Auditor'],
  ['Sign up needs a fax number', 'Customer'],
  ['Log in again every 5 minutes, for safety', 'Customer'],
  ['Errors shown only as a red flash, no words', 'Accessibility Reviewer'],
  ['Auto-post to all your contacts when you join', 'Legal'],
  ['Keep card numbers in a shared spreadsheet', 'Security Auditor'],
  ['Main button only works with a fast double tap', 'Accessibility Reviewer'],
  ['Free forever, unlimited, for everyone', 'CFO'],
  ['Refunds by printed form, mailed to us', 'Support Lead'],
  ['Delete your account by writing us a letter', 'Legal'],
  ['Every screen plays music when it opens', 'Customer'],
  ["Anyone can edit anyone's profile", 'Security Auditor'],
  ['Sell location history to advertisers', 'Legal'],
  ['Only accept payment in gift cards', 'CFO'],
  ['No undo. Every tap is final', 'Support Lead'],
  ['Videos with no captions, ever', 'Accessibility Reviewer'],
  ['A pop-up survey after every tap', 'Customer'],
  ['Push notifications every 10 minutes', 'Customer'],
  ['Admin password printed in the footer', 'Security Auditor'],
  ['Tiny 8px text so it all fits on one screen', 'Accessibility Reviewer'],
  ['Support line open Tuesdays, 2 to 3 am', 'Support Lead'],
  ['Share your whole contact list to unlock the app', 'Legal'],
  ['Launch promo: a free phone for every signup', 'CFO'],
  ['One shared login for the whole family', 'Security Auditor'],
  ['Users rate each other publicly, no blocking', 'Support Lead'],
  ['Only works on the newest phone model', 'Customer'],
];

// Secret reviewer cards: what to look for, and the bugs you can file in character.
const ROLES = {
  'Customer': { qs: ['Can I do the main thing in under a minute?', 'Is anything annoying or confusing?'], reasons: ['Too many steps to do the main thing', "Confusing. I don't get it", 'Annoying. I would turn this off'] },
  'Security Auditor': { qs: ["Is anyone's private data exposed?", 'Are logins and payments safe?'], reasons: ['Exposes private data', 'Logins or payments are not safe', 'Easy to abuse or spam'] },
  'Accessibility Reviewer': { qs: ['Can everyone read and use it?', 'Does it work without a mouse, sound or perfect eyesight?'], reasons: ['Hard to read or see', 'Leaves some people out', 'Needs perfect eyesight or hands'] },
  'VP': { qs: ['Does it pop? Will it make the board meeting?', 'Is the name good enough for a billboard?'], reasons: ["Doesn't pop", "Won't impress the board", 'Nobody will pay for this'] },
  'Legal': { qs: ['Are we keeping data we should not?', 'Could this get us sued?'], reasons: ['Keeps data we should not', 'Could get us sued', 'Breaks a rule we must follow'] },
  'Support Lead': { qs: ['Will this flood us with tickets?', 'Can people fix their own mistakes?'], reasons: ['This will flood support', 'People will get stuck here', "Can't undo a mistake"] },
  'CFO': { qs: ['Does this cost more than it earns?', 'Is there any way it makes money?'], reasons: ['Costs way too much to run', 'Gives money away', 'No way to make money'] },
};
const ROLE_NAMES = Object.keys(ROLES);
// Any reviewer can call out a sticky that smells planted, whatever their card.
for (const r of Object.values(ROLES)) r.reasons.push('Smells like a planted flaw');

const STICKY_MAX = 60, PLANT_MAX = 70, PER_PLAYER = 4, WALL_MAX = 20, BUGS_EACH = 2;
const T = { intro: 45, pitch: 60, rate: 30, result: 15, review: 150, defend: 90, verdict: 45, who: 75 };
const STICKY_BG = ['#ffe27a', '#ffb3cf', '#b6f0d3'];
const RATES = [[0, 'Pass'], [1, 'Maybe'], [2, 'Take my money']];

// ---------------------------------------------------------------- rules helpers
const everyone = S => S.squads.flatMap(q => q.members);
const stepKey = S => S.phase + (S.step ? ':' + S.step : '');
const wall = (S, i) => S.stickies.filter(s => s.sq === i);
const bugsBy = (S, pid) => S.bugs.filter(b => b.by === pid).length;
const openStickies = (S, i) => wall(S, i).filter(s => !S.bugs.some(b => b.sticky === s.id));
const openBugs = S => S.bugs.filter(b => !b.res);
const clean = (t, max) => String(t || '').replace(/\s+/g, ' ').trim().slice(0, max);
const short = t => t.length > 34 ? t.slice(0, 32) + '…' : t;
const voters = S => S.squads.flatMap(q => q.sab && q.members.length > 1 ? q.members : []);
function log(S, t) { S.log.unshift(t); if (S.log.length > 24) S.log.length = 24 }
function award(S, i, n, why) { S.squads[i].score += n; log(S, `${S.squads[i].name} +${n}: ${why}`) }
function reviewerDone(S, pid) { const i = S.team[pid]; return !!S.done[pid] || bugsBy(S, pid) >= BUGS_EACH || !openStickies(S, 1 - i).length }
function defenderDone(S, pid) { const i = S.team[pid]; return openBugs(S).filter(b => b.sq === i).every(b => b.votes[pid]) }

// Who the current phase is waiting on, and who is done.
function waitingOn(S) {
  if (S.phase === 'who') return voters(S);
  if (S.phase === 'pitch' && S.step !== 'rate') return [];
  if (['intro', 'build', 'pitch', 'review', 'defend'].includes(S.phase)) return everyone(S);
  return [];
}
function isDone(S, pid) {
  switch (S.phase) {
    case 'intro': case 'build': return !!S.done[pid];
    case 'pitch': return S.rates[pid] != null;
    case 'review': return reviewerDone(S, pid);
    case 'defend': return defenderDone(S, pid);
    case 'who': return !!S.votes[pid];
  }
  return false;
}

// ---------------------------------------------------------------- phases
function toBuild(S, ctx) { S.phase = 'build'; S.step = null; S.done = {}; ctx.timer(+ctx.opts.build || 240) }
function plant(S, i, text, ctx) {
  const q = S.squads[i];
  const s = { id: 's' + S.nid++, sq: i, t: text, by: q.sab, planted: true, at: ctx.now };
  S.stickies.push(s); q.planted = s.id;
}
function endBuild(S, ctx) {
  // A Saboteur who never planted gets their idea posted at the last second, like the demo.
  S.squads.forEach((q, i) => { if (q.sab && !q.planted) plant(S, i, q.ideas[q.idea].t, ctx) });
  if (+ctx.opts.pitch) toPitch(S, ctx, 'a'); else toReview(S, ctx);
}
function toPitch(S, ctx, step) { S.phase = 'pitch'; S.step = step; S.done = {}; ctx.timer(step === 'a' || step === 'b' ? T.pitch : T[step]) }
function scorePitch(S) {
  // Each squad is rated by the other squad. Higher average takes the bonus.
  const n = [0, 1].map(i => S.squads[1 - i].members.filter(id => S.rates[id] != null).length);
  const avg = [0, 1].map(i => { const r = S.squads[1 - i].members.map(id => S.rates[id]).filter(x => x != null); return r.length ? Math.round(r.reduce((a, b) => a + b, 0) / r.length * 10) / 10 : null });
  let win = -1;
  if (avg[0] != null || avg[1] != null) { const a = avg[0] ?? 0, b = avg[1] ?? 0; win = a > b ? 0 : b > a ? 1 : 2 }
  if (win === 0 || win === 1) award(S, win, 2, 'best pitch');
  else if (win === 2) { award(S, 0, 1, 'pitches tied'); award(S, 1, 1, 'pitches tied') }
  else log(S, 'Nobody rated the pitches.');
  S.pitch = { avg, n, win };
}
function nextPitch(S, ctx) {
  if (S.step === 'a') toPitch(S, ctx, 'b');
  else if (S.step === 'b') toPitch(S, ctx, 'rate');
  else if (S.step === 'rate') { scorePitch(S); toPitch(S, ctx, 'result') }
  else toReview(S, ctx);
}
function toReview(S, ctx) { S.phase = 'review'; S.step = null; S.done = {}; ctx.timer(T.review) }
function endReview(S, ctx) {
  S.phase = 'defend'; S.step = null; S.done = {};
  for (const b of S.bugs) {
    const s = S.stickies.find(x => x.id === b.sticky);
    if (s && s.planted) { b.res = 'flaw'; award(S, 1 - b.sq, 3, `found the planted flaw on ${S.squads[b.sq].brief.name}`) }
  }
  if (!openBugs(S).length) toVerdict(S, ctx); else ctx.timer(T.defend);
}
function toVerdict(S, ctx) {
  for (const b of openBugs(S)) {
    const vs = Object.values(b.votes), d = vs.filter(x => x === 'def').length;
    const s = S.stickies.find(x => x.id === b.sticky), t = s ? short(s.t) : 'a sticky';
    // Defending needs a majority of the votes cast. Ties and silence count as Accept.
    if (d > vs.length - d) { b.res = 'def'; award(S, b.sq, 1, `defended "${t}"`) }
    else { b.res = 'acc'; award(S, 1 - b.sq, 1, `bug accepted on "${t}"`) }
  }
  S.squads.forEach((q, i) => { const s = S.stickies.find(x => x.id === q.planted); if (s && !S.bugs.some(b => b.sticky === s.id)) log(S, `${S.squads[1 - i].name} missed the planted flaw on ${q.brief.name}.`) });
  S.phase = 'verdict'; S.step = null; S.done = {}; ctx.timer(T.verdict);
}
function toWho(S, ctx) { S.phase = 'who'; S.step = null; S.done = {}; S.votes = {}; if (!voters(S).length) return toOver(S, ctx); ctx.timer(T.who) }
function toOver(S, ctx) {
  ctx.stopTimer();
  const res = S.squads.map(q => {
    const planted = (S.stickies.find(x => x.id === q.planted) || {}).t || null;
    if (!q.sab) return { sab: q.sabWas || null, gone: !!q.sabWas, caught: false, votes: [], planted };
    const counts = {};
    for (const id of q.members) { const t = S.votes[id]; if (t) counts[t] = (counts[t] || 0) + 1 }
    const top = Math.max(0, ...Object.values(counts)), leaders = Object.keys(counts).filter(k => counts[k] === top);
    // Caught only with the clear most votes. A tie lets the Saboteur slip away.
    const caught = top > 0 && leaders.length === 1 && leaders[0] === q.sab;
    return { sab: q.sab, gone: false, caught, n: counts[q.sab] || 0, of: q.members.length, votes: q.members.map(id => [id, S.votes[id] || null]), planted };
  });
  res.forEach((r, i) => {
    if (!r.sab || r.gone) return;
    const nm = S.names[r.sab] || 'The Saboteur';
    if (r.caught) award(S, i, 3, `caught ${nm}, the Saboteur`); else award(S, 1 - i, 2, `${nm} got away with it on ${S.squads[i].name}`);
  });
  const [a, b] = S.squads.map(q => q.score);
  S.result = res; S.win = a > b ? 0 : b > a ? 1 : -1;
  S.phase = 'over'; S.step = null;
}
function advance(S, ctx) {
  switch (S.phase) {
    case 'intro': return toBuild(S, ctx);
    case 'build': return endBuild(S, ctx);
    case 'pitch': return nextPitch(S, ctx);
    case 'review': return endReview(S, ctx);
    case 'defend': return toVerdict(S, ctx);
    case 'verdict': return toWho(S, ctx);
    case 'who': return toOver(S, ctx);
  }
}
// Move on early when everyone the phase waits for is done.
function check(S, ctx) {
  const w = waitingOn(S);
  if (S.phase === 'pitch' && S.step !== 'rate') return;
  if (['intro', 'build', 'pitch', 'review', 'defend', 'who'].includes(S.phase) && w.every(id => isDone(S, id))) advance(S, ctx);
}

// ---------------------------------------------------------------- views helpers
const PH = [['intro', 'Brief'], ['build', 'Build'], ['pitch', 'Pitch & roast'], ['review', 'Review'], ['defend', 'Defend'], ['verdict', 'Verdicts'], ['who', 'Who planted it?'], ['over', 'Scores']];
function pname(v, c, id) { const p = c.byId[id]; return esc(p ? p.name : (v.names || {})[id] || 'Someone') }
function pwho(v, c, id) { const p = c.byId[id]; return `<span class="who" style="--pc:${p ? p.color : '#888'}">${pname(v, c, id)}</span>` }
function ticket(s, b) {
  if (b) {
    if (b.res === 'flaw') return '<span class="si-tk flaw">PLANTED FLAW</span>';
    if (b.res === 'def') return '<span class="si-tk ok">DEFENDED</span>';
    if (b.res === 'acc') return '<span class="si-tk">BUG ACCEPTED</span>';
    return '<span class="si-tk">BUG</span>';
  }
  return s.planted ? '<span class="si-tk miss">PLANTED · MISSED</span>' : '';
}
function stickyHTML(v, s, k) {
  const b = v.bugs.find(x => x.sticky === s.id);
  return `<div class="si-st ${s.planted ? 'planted' : ''} ${b ? 'bugged r-' + (b.res || 'open') : ''}" style="--st:${STICKY_BG[k % 3]};--rot:${k % 2 ? 1 : -1.2}deg">${ticket(s, b)}<span class="si-t">${esc(s.t)}</span>${s.brief ? '<span class="si-tag">from the brief</span>' : ''}${b ? `<span class="si-why">${esc(b.role)}: ${esc(b.reason)}</span>` : ''}</div>`;
}
function wallHTML(v, c, i, o = {}) {
  const q = v.squads[i], st = v.stickies.filter(s => s.sq === i);
  const dense = st.length > 15 ? 'dense' : st.length > 8 ? 'mid' : '';
  const mem = q.members.map(id => `<span class="${o.ticks && v.done.includes(id) ? 'ok' : ''}"><i class="dot" style="--pc:${(c.byId[id] || {}).color || '#888'}"></i>${pname(v, c, id)}</span>`).join('');
  return `<section class="si-wall ${o.dim ? 'dim' : ''} ${o.focus ? 'focus' : ''}" style="--sq:${q.color}">
    <div class="si-whead"><span class="si-sqtag">${q.name}</span>${o.tag ? `<span class="si-by">${o.tag}</span>` : ''}</div>
    <h2 class="si-prod">${esc(q.brief.name)}</h2><p class="si-pitch">${esc(q.brief.pitch)}</p>
    <div class="si-sts ${dense}">${st.map((s, k) => stickyHTML(v, s, k)).join('') || '<p class="si-empty">No stickies yet</p>'}</div>
    <div class="si-mem">${mem}</div></section>`;
}
function waitText(v, c) {
  if (!v.need.length) return '';
  const left = v.need.filter(id => !v.done.includes(id));
  if (!left.length) return 'Everyone is in.';
  return `${v.need.length - left.length} of ${v.need.length} done · waiting for ${left.length <= 4 ? left.map(id => pname(v, c, id)).join(', ') : plural(left.length, 'player')}`;
}
function pitchText(v) {
  const p = v.pitch; if (!p) return '';
  if (p.win === -1) return 'Nobody rated the pitches. No bonus.';
  if (p.win === 2) return 'The pitches tied. +1 each.';
  return `${v.squads[p.win].name} wins the pitch. +2`;
}
const stars = a => a == null ? 'no ratings' : `${a} of 2`;

// ---------------------------------------------------------------- the module
export default {
  id: 'ship-it',
  name: 'Ship It',
  tagline: 'Two squads build a product, pitch it, then swap and roast each other\'s work. Somebody planted a flaw.',
  players: '4 to 12 players', time: '25 min',
  min: 4, max: 12,
  theme: { acc: '#2369d1', acc2: '#e5383b', font: 'Inter, system-ui, sans-serif' },
  rules: [
    'Two squads each get a product brief and fill a wall with feature stickies from their phones.',
    'One person on each squad is secretly the <b>Saboteur</b>, with a bad idea to slip onto their own wall. Saboteurs win if their own squad loses.',
    'Pitch your product out loud, in character, then rate the other squad\'s pitch. Best pitch scores 2.',
    'Swap walls. Each reviewer gets a secret reviewer card and files up to two bugs. Finding the planted flaw scores 3.',
    'Builders vote Defend or Accept on each bug. Defended: builders score 1. Accepted: reviewers score 1.',
    'Finally each squad votes on who planted its flaw. Catch them for 3, or the other squad scores 2.',
  ],
  options: [
    { key: 'build', label: 'Build time', choices: [[180, '3 minutes'], [240, '4 minutes'], [360, '6 minutes'], [600, '10 minutes']], def: 240 },
    { key: 'pitch', label: 'Pitch & roast', choices: [[1, 'Pitch & roast on'], [0, 'Skip the pitches']], def: 1 },
  ],

  setup(players, opts, ctx) {
    const r = ctx.rand, briefs = shuffle(BRIEFS, r), flaws = shuffle(FLAWS, r);
    const S = { phase: 'intro', step: null, squads: [], team: {}, names: {}, role: {}, stickies: [], nid: 1, done: {}, bugs: [], rates: {}, votes: {}, pitch: null, result: null, win: null, log: [] };
    players.forEach((p, k) => { S.team[p.id] = k % 2; S.names[p.id] = p.name });
    SQUADS.forEach((base, i) => {
      const members = players.filter((p, k) => k % 2 === i).map(p => p.id);
      const [name, pitch, starters] = briefs[i];
      const sab = members.length ? members[Math.floor(r() * members.length)] : null;
      S.squads.push({ ...base, members, brief: { name, pitch }, sab, sabWas: null, ideas: flaws.slice(i * 3, i * 3 + 3).map(([t, role]) => ({ t, role })), idea: 0, planted: null, score: 0 });
      for (const t of starters) S.stickies.push({ id: 's' + S.nid++, sq: i, t, by: '@brief', planted: false, at: ctx.now });
      shuffle(ROLE_NAMES, r).forEach((role, k) => { if (members[k]) S.role[members[k]] = role });
      members.forEach((id, k) => { if (!S.role[id]) S.role[id] = ROLE_NAMES[k % ROLE_NAMES.length] });
    });
    log(S, `${S.squads[0].name} is building ${S.squads[0].brief.name}. ${S.squads[1].name} is building ${S.squads[1].brief.name}.`);
    ctx.timer(T.intro);
    return S;
  },

  act(S, pid, a, ctx) {
    if (pid === '@host') { if (a.type === 'next' && a.from === stepKey(S)) advance(S, ctx); return }
    const i = S.team[pid]; if (i === undefined || S.phase === 'over') return;
    const q = S.squads[i], t = a.type, P = S.phase;
    if (t === 'ready' && P === 'intro') S.done[pid] = true;
    else if (t === 'done' && (P === 'build' || P === 'review')) S.done[pid] = a.on !== '0';
    else if (t === 'sticky' && P === 'build') {
      const text = clean(a.text, STICKY_MAX); if (!text) return;
      if (S.stickies.filter(s => s.by === pid && !s.planted).length >= PER_PLAYER) return;
      if (wall(S, i).filter(s => s.by !== '@brief' && !s.planted).length >= WALL_MAX) return;
      S.stickies.push({ id: 's' + S.nid++, sq: i, t: text, by: pid, planted: false, at: ctx.now });
    }
    else if (t === 'unstick' && P === 'build') { const k = S.stickies.findIndex(s => s.id === a.id && s.by === pid && !s.planted); if (k >= 0) S.stickies.splice(k, 1) }
    else if (t === 'plant' && P === 'build' && q.sab === pid && !q.planted) plant(S, i, clean(a.text, PLANT_MAX) || q.ideas[q.idea].t, ctx);
    else if (t === 'idea' && (P === 'intro' || P === 'build') && q.sab === pid && !q.planted) q.idea = (q.idea + 1) % q.ideas.length;
    else if (t === 'rate' && P === 'pitch' && S.step === 'rate') { const n = +a.n; if (n === 0 || n === 1 || n === 2) S.rates[pid] = n }
    else if (t === 'bug' && P === 'review') {
      const s = S.stickies.find(x => x.id === a.sticky); if (!s || s.sq === i) return;
      if (bugsBy(S, pid) >= BUGS_EACH || S.bugs.some(b => b.sticky === s.id)) return;
      const role = S.role[pid], reason = ((ROLES[role] || {}).reasons || [])[+a.reason]; if (!reason) return;
      S.bugs.push({ id: 'b' + S.nid++, sticky: s.id, sq: s.sq, by: pid, role, reason, res: null, votes: {} });
    }
    else if (t === 'unbug' && P === 'review') { const k = S.bugs.findIndex(b => b.id === a.id && b.by === pid); if (k >= 0) S.bugs.splice(k, 1) }
    else if (t === 'defend' && P === 'defend') { const b = S.bugs.find(x => x.id === a.bug); if (!b || b.res || b.sq !== i || (a.choice !== 'def' && a.choice !== 'acc')) return; b.votes[pid] = a.choice }
    else if (t === 'vote' && P === 'who') { if (!q.sab || a.target === pid || !q.members.includes(a.target)) return; S.votes[pid] = a.target }
    else return;
    check(S, ctx);
  },

  timeout(S, ctx) { advance(S, ctx) },
  skip(S, ctx) { advance(S, ctx) },

  leave(S, pid, ctx) {
    const i = S.team[pid]; if (i === undefined) return;
    const q = S.squads[i];
    q.members = q.members.filter(x => x !== pid);
    if (q.sab === pid) { q.sab = null; q.sabWas = pid }
    delete S.team[pid]; delete S.done[pid]; delete S.rates[pid]; delete S.votes[pid];
    for (const k in S.votes) if (S.votes[k] === pid) delete S.votes[k];
    for (const b of S.bugs) delete b.votes[pid];
    if (S.phase !== 'over') check(S, ctx);
  },

  view(S, ctx) {
    const rev = ['verdict', 'who', 'over'].includes(S.phase), over = S.phase === 'over';
    const need = waitingOn(S);
    return {
      phase: S.phase, step: S.step, key: stepKey(S), pitchOn: !!+ctx.opts.pitch,
      squads: S.squads.map(q => ({ key: q.key, name: q.name, color: q.color, members: q.members, brief: q.brief, score: q.score })),
      // Stickies are anonymous on the public view. Which one was planted shows only from the verdicts on.
      stickies: S.stickies.map(s => { const o = { id: s.id, sq: s.sq, t: s.t }; if (s.by === '@brief') o.brief = true; if (rev && s.planted) o.planted = true; return o }),
      bugs: S.bugs.map(b => {
        const o = { id: b.id, sticky: b.sticky, sq: b.sq, by: b.by, role: b.role, reason: b.reason, res: b.res, n: Object.keys(b.votes).length };
        if (rev) { o.def = Object.keys(b.votes).filter(k => b.votes[k] === 'def'); o.acc = Object.keys(b.votes).filter(k => b.votes[k] === 'acc') }
        return o;
      }),
      need, done: need.filter(id => isDone(S, id)),
      voting: S.phase === 'who' ? S.squads.map(q => !!q.sab && q.members.length > 1) : null,
      pitch: S.pitch, names: S.names,
      result: over ? S.result : null, win: over ? S.win : null,
      log: over ? S.log.slice().reverse() : S.log.slice(0, 10), over,
    };
  },

  mine(S, pid) {
    const i = S.team[pid]; if (i === undefined) return {};
    const q = S.squads[i], role = S.role[pid];
    const m = {
      sq: i, mine: S.stickies.filter(s => s.by === pid).map(s => s.id), card: { name: role, ...ROLES[role] },
      rate: S.rates[pid] ?? null, vote: S.votes[pid] ?? null,
      dv: Object.fromEntries(S.bugs.filter(b => b.votes[pid]).map(b => [b.id, b.votes[pid]])),
    };
    if (q.sab === pid) m.sab = { idea: q.ideas[q.idea].t, hint: q.ideas[q.idea].role, planted: q.planted };
    return m;
  },

  // ---------------------------------------------------------------- big screen
  host(v, c) {
    if (!v.squads) return '';
    const steps = PH.filter(([k]) => k !== 'pitch' || v.pitchOn), at = steps.findIndex(([k]) => k === v.phase);
    const top = `<div class="si-top"><div class="si-steps">${steps.map(([k, l], n) => `<span class="${n === at ? 'on' : n < at ? 'past' : ''}">${l}</span>`).join('')}</div>
      <div class="si-sb">${v.squads.map(q => `<span style="--sq:${q.color}">${q.name}<b>${q.score}</b></span>`).join('')}</div></div>`;
    const next = label => `<button class="go big" data-hact="next" data-from="${v.key}">${label}</button>`;
    const msg = (h, p, btn, w) => `<div class="si-msg"><div><h2>${h}</h2>${p ? `<p>${p}</p>` : ''}${w ? `<p class="si-wait">${w}</p>` : ''}</div>${btn || ''}</div>`;
    const [A, B] = v.squads, w = waitText(v, c);
    const walls = (o0 = {}, o1 = {}) => `<div class="si-walls">${wallHTML(v, c, 0, o0)}${wallHTML(v, c, 1, o1)}</div>`;
    const P = v.phase;

    if (P === 'intro') return top + msg('Check your phone, privately.', 'Read your brief. One person on each squad is secretly the <b>Saboteur</b>, with a bad idea to slip onto their own wall. Saboteurs win if their own squad loses.', next('Start building'), w) + walls({ ticks: 1 }, { ticks: 1 });
    if (P === 'build') return top + msg('Build! Add feature stickies from your phone.', 'Talk it through out loud. Somebody on each squad is sneaking in a bad idea, so notice who pushes for what. The walls don\'t show who wrote what.', next('Finish building'), w) + walls({ ticks: 1 }, { ticks: 1 });
    if (P === 'pitch') {
      if (v.step === 'a' || v.step === 'b') {
        const p = v.step === 'a' ? 0 : 1, q = v.squads[p], o = v.squads[1 - p];
        return top + msg(`<span style="color:${q.color}">${q.name}</span>, pitch ${esc(q.brief.name)}!`, `In character, one minute. Sell it like it's demo day. ${o.name}: get one roast question ready for the end.`, next(p === 0 ? `${o.name}'s turn` : 'Time to rate')) + walls({ dim: p !== 0, tag: p === 0 ? 'pitching now' : '' }, { dim: p !== 1, tag: p === 1 ? 'pitching now' : '' });
      }
      if (v.step === 'rate') return top + msg('Would you fund it?', 'Rate the other squad\'s pitch on your phone: Pass, Maybe or Take my money.', next('Show the results'), w) + walls({ ticks: 1 }, { ticks: 1 });
      return top + `<div class="si-result"><p class="si-kick">Pitch results</p><div class="huge">${pitchText(v)}</div><div class="si-avg">${v.squads.map((q, i) => `<span style="--sq:${q.color}"><b>${q.name}</b> ${stars(v.pitch && v.pitch.avg[i])}</span>`).join('')}</div>${next('Swap walls')}</div>` + walls();
    }
    if (P === 'review') return top + msg('Swap walls! Review the other squad\'s product.', 'File up to two bugs each, from your phone, in character. Find the planted flaw for 3 points. A bug the builders defend scores them 1.', next('Finish review'), `${plural(v.bugs.length, 'bug')} filed · ${w}`) + walls({ tag: `reviewed by ${B.name}` }, { tag: `reviewed by ${A.name}` });
    if (P === 'defend') return top + msg('Defend your wall.', 'Builders: vote Defend or Accept on each bug, on your phone. Make your case out loud. Planted flaws can\'t be defended.', next('Lock in the verdicts'), w) + walls({ ticks: 1, tag: `bugs from ${B.name}` }, { ticks: 1, tag: `bugs from ${A.name}` });
    if (P === 'verdict') {
      const lines = v.squads.map((q, i) => { const s = v.stickies.find(x => x.sq === i && x.planted); return s ? `<b style="color:${q.color}">${q.name}</b>'s wall had a planted sticky: "${esc(s.t)}"` : `Nothing was planted on <b style="color:${q.color}">${q.name}</b>'s wall.` }).join('<br>');
      return top + msg('The verdicts', lines, next('Who planted it?')) + walls() + `<div class="card si-logc"><h3>How the points came in</h3><ul class="log">${v.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
    }
    if (P === 'who') return top + msg('Who planted it?', 'Each squad votes on its own members, on their phones. Who pushed for it? Who accepted bugs? Votes stay sealed until the reveal.', next('Reveal the Saboteurs'), w) + walls({ focus: 1, ticks: 1 }, { focus: 1, ticks: 1 });

    // over: the reveal and final scores
    const R = v.result || [], win = v.win;
    const head = win === -1 ? 'Dead even!' : `<span style="color:${v.squads[win].color}">${v.squads[win].name}</span> wins!`;
    const cards = v.squads.map((q, i) => {
      const r = R[i] || {};
      let status;
      if (!r.sab) status = '<p class="si-big">No Saboteur this time</p>';
      else if (r.gone) status = `<p class="si-big">${pname(v, c, r.sab)}</p><p>was the Saboteur, and left the game early.</p>`;
      else status = `<p class="si-big">${pwho(v, c, r.sab)}</p><p class="si-verdict ${r.caught ? 'ok' : 'bad'}">${r.caught ? `Caught! ${r.n} of ${r.of} votes. +3 ${q.name}` : `Got away! +2 ${v.squads[1 - i].name}`}</p>`;
      const votes = (r.votes || []).map(([a, t]) => `<li>${pname(v, c, a)} <span class="mut">voted</span> ${t ? pname(v, c, t) : '<span class="mut">nobody</span>'}</li>`).join('');
      const sabWins = r.sab && !r.gone && win === 1 - i ? `<p class="si-sabwin">${pname(v, c, r.sab)} wins too: their own squad lost.</p>` : '';
      return `<section class="si-fcard" style="--sq:${q.color}"><div class="si-whead"><span class="si-sqtag">${q.name}</span><span class="si-by">${esc(q.brief.name)}</span></div>
        <div class="si-fscore">${q.score}</div><p class="si-kick">The Saboteur</p>${status}${sabWins}
        ${r.planted ? `<div class="si-st planted" style="--st:${STICKY_BG[0]};--rot:-1deg"><span class="si-t">${esc(r.planted)}</span><span class="si-tag">the planted sticky</span></div>` : ''}
        ${votes ? `<ul class="si-votes">${votes}</ul>` : ''}</section>`;
    }).join('');
    return top + `<div class="si-final"><div class="si-win"><p class="si-kick">Final scores</p><div class="huge">${head}</div><p>${A.name} ${A.score} · ${B.name} ${B.score}</p></div>
      <div class="si-walls">${cards}</div>
      <div class="card si-logc"><h3>How the points came in</h3><ul class="log">${v.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>
      <p class="note" style="text-align:center">Awards, out loud: Best Pitch, Best Bug Filed, Most Convincing Saboteur.</p></div>`;
  },

  // ---------------------------------------------------------------- phone
  phone(v, me, c) {
    if (!v.squads || me.sq == null) return '<div class="kwait"><p class="mut">Getting your squad…</p></div>';
    const i = me.sq, q = v.squads[i], o = v.squads[1 - i], P = v.phase, sab = me.sab;
    const head = `<div class="si-ph" style="--sq:${q.color}"><span class="si-phsq">${q.name}</span><b>${esc(q.brief.name)}</b><span class="si-phsc" title="Score">${q.score} : ${o.score}</span></div>`;
    const done = v.done.includes(c.pid);
    const mates = q.members.filter(id => id !== c.pid);
    const myWall = v.stickies.filter(s => s.sq === i), theirWall = v.stickies.filter(s => s.sq === 1 - i);
    const waiting = () => { const left = v.need.filter(id => !v.done.includes(id)); return left.length ? `<p class="note si-center">Waiting for ${left.length <= 4 ? left.map(id => pname(v, c, id)).join(', ') : plural(left.length, 'player')}…</p>` : '' };

    // The secret role card looks the same on every phone until it's opened.
    let secret = '';
    if (P !== 'over') {
      let body;
      if (sab) {
        if (P === 'intro' || (P === 'build' && !sab.planted)) {
          body = `<p class="si-role bad">You're the Saboteur.</p><p>Get this bad idea onto your squad's wall without getting caught. You win if your squad loses.</p>
            <div class="si-pst si-idea" style="--st:${STICKY_BG[1]}">${esc(sab.idea)}</div><p class="note">A sharp ${esc(sab.hint)} might spot it. Reword it so it sounds reasonable.</p>
            ${P === 'build' ? `<form data-act="plant" class="si-plant"><input name="text" maxlength="${PLANT_MAX}" value="${esc(sab.idea)}" aria-label="Your planted sticky" autocomplete="off"><button class="alt wide">Post it as a sticky</button></form><p class="note">It looks just like everyone else's. If you don't post it, it goes up anyway when the build ends.</p>` : '<p class="note">You can post it once the build starts.</p>'}
            <button data-act="idea" class="wide">Different idea</button>`;
        } else if (P === 'build') body = `<p class="si-role bad">Saboteur. Planted.</p><p>Your flaw is on the wall. Blend in: add normal stickies and back the idea up out loud if anyone questions it.</p>`;
        else if (P === 'pitch') body = `<p class="si-role bad">Saboteur.</p><p>Talk up the planted idea in the pitch if you dare. Rate the other squad generously: you want them to win.</p>`;
        else if (P === 'review') body = `<p class="si-role bad">Saboteur.</p><p>Weak bugs hand the other squad points when they defend them. Your squad sees who filed what, so don't be obvious.</p>`;
        else if (P === 'defend') body = `<p class="si-role bad">Saboteur.</p><p>Voting Accept hands the other squad a point. Your squad sees how everyone voted after the verdicts.</p>`;
        else body = `<p class="si-role bad">Saboteur.</p><p>Vote for someone else and act surprised.</p>`;
      } else {
        body = P === 'intro'
          ? `<p class="si-role">You're a Builder.</p><p>Make a product people would actually use. Someone on your squad is the Saboteur and will sneak a bad idea onto your wall. Notice who pushes for odd ideas.</p>`
          : `<p class="si-role">You're a Builder.</p><p>One of ${mates.length ? mates.map(id => pname(v, c, id)).join(', ') : 'your squad'} is the Saboteur. Watch who pushes for what.</p>`;
      }
      secret = `<details class="si-secret"><summary>Your secret role · tap to peek</summary>${body}</details>`;
    }

    if (P === 'intro') {
      return head + secret + `<div class="si-card"><p class="si-kick">Your brief</p><h2 class="si-prod">${esc(q.brief.name)}</h2><p>${esc(q.brief.pitch)}</p><p class="note">Your squad: ${q.members.map(id => pwho(v, c, id)).join(', ')}</p><p class="note">${o.name} is building ${esc(o.brief.name)}.</p></div>
        ${done ? `<p class="si-center"><b>Got it.</b></p>${waiting()}` : '<button class="go big wide" data-act="ready">Got it</button>'}`;
    }

    if (P === 'build') {
      const mineN = myWall.filter(s => me.mine.includes(s.id) && !s.planted && !(sab && s.id === sab.planted)).length;
      const full = mineN >= PER_PLAYER;
      const list = myWall.map((s, k) => {
        const own = me.mine.includes(s.id), planted = sab && s.id === sab.planted;
        return `<div class="si-pst" style="--st:${STICKY_BG[k % 3]}">${esc(s.t)}${s.brief ? '<span class="si-tag">from the brief</span>' : ''}${planted ? '<span class="si-tag bad">your planted flaw</span>' : own ? `<span class="si-tag">yours</span><button data-act="unstick" data-id="${s.id}">Remove</button>` : ''}</div>`;
      }).join('');
      return head + secret + `<div class="si-card"><p class="si-brief">${esc(q.brief.pitch)}</p>
        ${full ? `<p class="note">You've added ${PER_PLAYER} stickies, the most each. Remove one to add another.</p>` : `<form data-act="sticky" class="krow si-add"><input name="text" maxlength="${STICKY_MAX}" placeholder="A feature idea" autocomplete="off" aria-label="New sticky"><button class="go">Stick it</button></form><p class="note">${mineN} of ${PER_PLAYER} added. Short and punchy. The big screen doesn't show who wrote what.</p>`}</div>
        <h3 class="si-h">Our wall <span class="mut">(${myWall.length})</span></h3><div class="si-plist">${list}</div>
        ${done ? `<button class="wide" data-act="done" data-on="0">Done ✓ · tap to keep building</button>${waiting()}` : '<button class="go big wide" data-act="done" data-on="1">We\'re done building</button>'}`;
    }

    if (P === 'pitch') {
      if (v.step === 'a' || v.step === 'b') {
        const p = v.step === 'a' ? 0 : 1;
        if (p === i) return head + secret + `<div class="si-card si-on"><p class="si-kick">You're up!</p><h2>Pitch ${esc(q.brief.name)}, in character.</h2><p>One minute. Who is it for? What's the one thing it does best? Why now?</p></div>
          <h3 class="si-h">Cue cards</h3><div class="si-plist">${myWall.map((s, k) => `<div class="si-pst" style="--st:${STICKY_BG[k % 3]}">${esc(s.t)}</div>`).join('')}</div>`;
        const pq = v.squads[p];
        return head + secret + `<div class="kwait"><p class="si-kick">Listen up</p><p class="kbig" style="color:${pq.color}">${pq.name} is pitching ${esc(pq.brief.name)}</p><p>Get one roast question ready, in character. "So what happens when…"</p></div>`;
      }
      if (v.step === 'rate') return head + secret + `<div class="si-card"><p class="si-kick">Rate their pitch</p><h2>Would you fund ${esc(o.brief.name)}?</h2><p class="note">${o.name}'s pitch. You can change your mind until the results.</p></div>
        <div class="stack">${RATES.map(([n, l]) => `<button class="big wide ${me.rate === n ? 'on' : ''}" data-act="rate" data-n="${n}">${l}</button>`).join('')}</div>${me.rate != null ? waiting() : ''}`;
      return head + secret + `<div class="kwait"><p class="si-kick">Pitch results</p><p class="kbig">${pitchText(v)}</p><p>${v.squads.map((s, k) => `${s.name}: ${stars(v.pitch && v.pitch.avg[k])}`).join(' · ')}</p><p class="mut">Next: swap walls and review.</p></div>`;
    }

    if (P === 'review') {
      const card = me.card || {}, left = BUGS_EACH - v.bugs.filter(b => b.by === c.pid).length, pick = c.ui.pick;
      const list = theirWall.map((s, k) => {
        const b = v.bugs.find(x => x.sticky === s.id), bg = STICKY_BG[k % 3];
        if (b) return `<div class="si-pst bugged" style="--st:${bg}">${esc(s.t)}<span class="si-bugline">Bug by ${pname(v, c, b.by)}: ${esc(b.reason)}</span>${b.by === c.pid ? `<button data-act="unbug" data-id="${b.id}">Take it back</button>` : ''}</div>`;
        if (pick === s.id && left > 0) return `<div class="si-pst on" style="--st:${bg}">${esc(s.t)}<span class="si-tag">What's wrong with it, ${esc(card.name)}?</span><div class="si-reasons">${(card.reasons || []).map((r, n) => `<button data-act="bug" data-sticky="${s.id}" data-reason="${n}" data-ui="pick" data-v="">${esc(r)}</button>`).join('')}<button data-ui="pick" data-v="" class="si-cancel">Cancel</button></div></div>`;
        return `<button class="si-pst" style="--st:${bg}" data-ui="pick" data-v="${s.id}" ${left > 0 ? '' : 'disabled'}>${esc(s.t)}${s.brief ? '<span class="si-tag">from the brief</span>' : ''}</button>`;
      }).join('');
      return head + secret + `<div class="si-card si-rolecard"><p class="si-kick">Your reviewer card</p><h3>${esc(card.name)}</h3><ul>${(card.qs || []).map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
        <p><b>Review ${o.name}'s ${esc(o.brief.name)}.</b> ${left > 0 ? `Tap a sticky to file a bug. <b>${left} of ${BUGS_EACH}</b> left.` : 'You\'ve filed both your bugs.'}</p>
        <div class="si-rlist">${list}</div>
        ${done ? `<button class="wide" data-act="done" data-on="0">Done ✓ · tap to keep reviewing</button>${waiting()}` : left > 0 ? '<button class="big wide" data-act="done" data-on="1">Done reviewing</button>' : waiting()}
        <p class="note si-center">${o.name} is reviewing your wall right now.</p>`;
    }

    if (P === 'defend') {
      const mine = v.bugs.filter(b => b.sq === i), theirs = v.bugs.filter(b => b.sq !== i);
      const txt = b => esc((v.stickies.find(s => s.id === b.sticky) || {}).t || '');
      const own = mine.map(b => `<div class="si-bugc"><div class="si-pst" style="--st:${STICKY_BG[0]}">${txt(b)}</div><p><b>${pname(v, c, b.by)}</b> <span class="mut">(${esc(b.role)})</span>: ${esc(b.reason)}</p>
        ${b.res === 'flaw' ? `<p class="si-role bad">That was the planted flaw. It can't be defended: ${o.name} +3.</p>` : `<div class="grid2"><button class="big ${me.dv[b.id] === 'def' ? 'on' : ''}" data-act="defend" data-bug="${b.id}" data-choice="def">Defend it</button><button class="big ${me.dv[b.id] === 'acc' ? 'on' : ''}" data-act="defend" data-bug="${b.id}" data-choice="acc">Accept it</button></div><p class="note">${b.n} of ${q.members.length} voted</p>`}</div>`).join('');
      return head + secret + `<div class="si-card"><h2>Defend your wall</h2><p>${mine.length ? `${o.name} filed ${plural(mine.length, 'bug')} on ${esc(q.brief.name)}. Defend a bug if they're wrong, accept it if they got you. Argue it out loud!` : 'No bugs on your wall. Nothing to defend.'}</p><p class="note">Defending needs a majority. A tie counts as Accept.</p></div>
        ${own}${mine.length ? waiting() : ''}
        ${theirs.length ? `<h3 class="si-h">Your squad's bugs on ${esc(o.brief.name)}</h3><ul class="log">${theirs.map(b => `<li>"${txt(b)}" · ${pname(v, c, b.by)}: ${esc(b.reason)} · ${b.res === 'flaw' ? '<b>planted flaw! +3</b>' : `<span class="mut">${o.name} is deciding</span>`}</li>`).join('')}</ul>` : ''}`;
    }

    if (P === 'verdict') {
      const planted = myWall.find(s => s.planted);
      const res = b => b.res === 'flaw' ? '<b class="si-bad">planted flaw</b>' : b.res === 'def' ? '<b class="si-ok">defended</b>' : '<b class="si-bad">accepted</b>';
      const how = b => b.res === 'flaw' ? '' : `<br><span class="note">Defend: ${b.def.length ? b.def.map(id => pname(v, c, id)).join(', ') : 'nobody'} · Accept: ${b.acc.length ? b.acc.map(id => pname(v, c, id)).join(', ') : 'nobody'}</span>`;
      const txt = b => esc((v.stickies.find(s => s.id === b.sticky) || {}).t || '');
      const mine = v.bugs.filter(b => b.sq === i), theirs = v.bugs.filter(b => b.sq !== i);
      return head + secret + `<div class="si-card si-on"><p class="si-kick">The planted sticky on your wall</p>${planted ? `<div class="si-pst" style="--st:${STICKY_BG[1]}">${esc(planted.t)}</div><p>Someone on your squad put it there. Who? The vote is next.</p>` : '<p>Nothing was planted on your wall.</p>'}</div>
        ${mine.length ? `<h3 class="si-h">Bugs on your wall</h3><ul class="log">${mine.map(b => `<li>"${txt(b)}" · ${res(b)}${how(b)}</li>`).join('')}</ul>` : ''}
        ${theirs.length ? `<h3 class="si-h">Your squad's bugs</h3><ul class="log">${theirs.map(b => `<li>"${txt(b)}" · ${pname(v, c, b.by)} · ${res(b)}</li>`).join('')}</ul>` : ''}
        <p class="note si-center">Score: ${q.name} ${q.score} · ${o.name} ${o.score}</p>`;
    }

    if (P === 'who') {
      if (!v.voting[i]) return head + secret + `<div class="kwait"><p class="kbig">No vote for you</p><p>${q.members.length > 1 ? 'Your squad\'s Saboteur left the game early.' : 'There is nobody left on your squad to vote for.'} Watch ${o.name} squirm.</p></div>`;
      const planted = myWall.find(s => s.planted);
      return head + secret + `<div class="si-card"><h2>Who planted it?</h2>${planted ? `<p>Someone on your squad added:</p><div class="si-pst" style="--st:${STICKY_BG[1]}">${esc(planted.t)}</div>` : ''}<p class="note">Who was pushing for it? Who accepted bugs? Who filed weak ones? Your vote is sealed. Change it any time until everyone's in.</p></div>
        <div class="stack">${mates.map(id => `<button class="big wide si-vote ${me.vote === id ? 'on' : ''}" data-act="vote" data-target="${id}"><i class="dot" style="--pc:${(c.byId[id] || {}).color || '#888'}"></i>${pname(v, c, id)}</button>`).join('')}</div>${me.vote ? waiting() : ''}`;
    }

    // over
    const R = (v.result || [])[i] || {}, iWasSab = R.sab === c.pid, win = v.win;
    let headline, sub;
    if (iWasSab) { headline = win === 1 - i ? 'You win!' : win === -1 ? 'A draw' : 'Your squad won…'; sub = `You were the Saboteur and ${R.caught ? 'they caught you' : 'you got away with it'}. ${win === 1 - i ? 'Your own squad lost, so you win.' : win === -1 ? 'Dead even, so nobody wins outright.' : 'Saboteurs only win when their squad loses.'}` }
    else { headline = win === i ? 'Your squad wins!' : win === -1 ? 'Dead even!' : `${o.name} wins`; sub = R.sab ? (R.gone ? `${pname(v, c, R.sab)} was your Saboteur and left early.` : `${pname(v, c, R.sab)} was your Saboteur. ${R.caught ? 'You caught them!' : 'They got away with it.'}`) : '' }
    return head + `<div class="kwait"><p class="kbig">${headline}</p><p>${sub}</p></div>
      <div class="grid2">${v.squads.map((s, k) => { const r = (v.result || [])[k] || {}; return `<div class="si-card" style="border-top:6px solid ${s.color}"><b>${s.name}</b><div class="si-fscore">${s.score}</div><p class="note">${r.sab ? `Saboteur: ${pname(v, c, r.sab)}${r.gone ? ' (left)' : r.caught ? ', caught' : ', got away'}` : 'No Saboteur'}</p></div>` }).join('')}</div>
      <p class="note si-center">The host can start a new game from the big screen.</p>`;
  },

  css: `
.si-top{display:flex;justify-content:space-between;align-items:center;gap:10px 20px;flex-wrap:wrap;margin-bottom:12px}
.si-steps{display:flex;gap:6px;flex-wrap:wrap}
.si-steps span{font-size:13px;font-weight:600;padding:6px 12px;border-radius:99px;background:var(--pan);color:var(--mut)}
.si-steps span.past{color:var(--ink)}
.si-steps span.on{background:var(--ink);color:var(--bg)}
.si-sb{display:flex;gap:10px}
.si-sb span{display:flex;align-items:center;gap:10px;font-weight:700;padding:4px 5px 4px 14px;border-radius:99px;background:var(--sq);color:#fff;font-size:16px}
.si-sb b{background:#fff;color:#17191c;border-radius:99px;min-width:40px;text-align:center;padding:2px 10px;font:800 22px/1.2 Inter,sans-serif}
.si-msg{display:flex;align-items:center;justify-content:space-between;gap:16px 28px;background:var(--pan);border-radius:16px;padding:12px 22px;margin-bottom:14px;border-left:8px solid var(--ink)}
.si-msg h2{font-size:28px;margin:0 0 4px}
.si-msg p{margin:0;font-size:16px;color:var(--mut);max-width:80ch}
.si-msg p.si-wait{color:var(--ink);font-weight:600;margin-top:6px;font-size:16px}
.si-msg button{flex:none}
.si-walls{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px;align-items:start}
@media(max-width:760px){.si-walls{grid-template-columns:minmax(0,1fr)}}
.si-wall,.si-fcard{background:#fdfdfb;color:#1b1b1b;border-radius:16px;padding:16px 20px 14px;box-shadow:inset 0 0 0 8px #d9dde2;transition:opacity .3s}
.si-wall.dim{opacity:.35}
.si-whead{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.si-sqtag{background:var(--sq);color:#fff;font:700 13px Inter,sans-serif;padding:3px 10px;border-radius:99px;letter-spacing:.02em}
.si-by{font:600 13px Inter,sans-serif;color:#5e656e}
.si-prod{font:700 36px/1 Caveat,cursive;margin:4px 0 2px;letter-spacing:0}
.si-pitch{font-size:14px;color:#555;margin:0 0 12px;line-height:1.35}
.si-sts{display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:14px 12px}
.si-sts.mid{grid-template-columns:repeat(auto-fill,minmax(100px,1fr));gap:12px 10px}
.si-sts.dense{grid-template-columns:repeat(auto-fill,minmax(88px,1fr));gap:10px 8px}
.si-st{position:relative;background:var(--st);color:#1b1b1b;padding:10px 10px 8px;border-radius:2px;font:700 22px/1.05 Caveat,cursive;box-shadow:0 6px 12px rgba(0,0,0,.13);min-height:76px;display:flex;flex-direction:column;gap:4px;transform:rotate(var(--rot));overflow-wrap:anywhere;animation:sipop .35s ease-out}
.si-sts.mid .si-st{font-size:19px;min-height:66px}
.si-sts.dense .si-st{font-size:17px;min-height:56px;padding:8px 7px 6px}
@keyframes sipop{from{transform:scale(.7) rotate(var(--rot));opacity:0}}
.si-tag{font:600 10px/1.2 Inter,sans-serif;color:#555;text-transform:uppercase;letter-spacing:.05em;margin-top:auto}
.si-tag.bad{color:#b3261e}
.si-why{font:600 11px/1.2 Inter,sans-serif;color:#8a1c1e;margin-top:auto}
.si-tk{position:absolute;top:-10px;right:-6px;background:#e5383b;color:#fff;font:800 10px/1 Inter,sans-serif;padding:4px 7px;border-radius:4px;transform:rotate(4deg);letter-spacing:.04em;white-space:nowrap;box-shadow:0 2px 4px rgba(0,0,0,.2)}
.si-tk.ok{background:#1d8a4e}.si-tk.flaw{background:#17191c}.si-tk.miss{background:#7b3fd1}
.si-st.bugged{outline:3px solid #e5383b;outline-offset:2px}
.si-st.r-def{outline-color:#1d8a4e}
.si-st.r-flaw,.si-st.planted{outline:3px dashed #17191c;outline-offset:2px}
.si-wall.focus .si-st:not(.planted){opacity:.28}
.si-wall.focus .si-st.planted{transform:scale(1.06) rotate(var(--rot));z-index:1}
.si-empty{color:#888;font:600 15px Inter,sans-serif}
.si-mem{display:flex;flex-wrap:wrap;gap:4px 14px;margin-top:14px;padding-top:8px;border-top:1px dashed #c9ced4;font:600 14px Inter,sans-serif;color:#444}
.si-mem span.ok::after{content:" ✓";color:#1d8a4e;font-weight:800}
.si-mem .dot{font-style:normal}
.si-result,.si-win{text-align:center;background:var(--pan);border-radius:16px;padding:18px;margin-bottom:16px;display:grid;gap:8px;justify-items:center}
.si-kick{font:700 13px Inter,sans-serif;text-transform:uppercase;letter-spacing:.08em;color:var(--mut);margin:0}
.si-avg{display:flex;gap:20px;font-size:18px}.si-avg b{color:var(--sq)}
.si-final{display:grid;gap:16px}
.si-fcard{display:grid;gap:6px;align-content:start;justify-items:start}
.si-fcard .si-st{min-width:220px;max-width:320px;margin:8px 0}
.si-fscore{font:800 64px/1 Inter,sans-serif;color:var(--sq,var(--ink))}
.si-big{font:800 30px/1.1 Inter,sans-serif;margin:0}
.si-verdict{font:700 18px Inter,sans-serif;margin:0}.si-verdict.ok{color:#1d8a4e}.si-verdict.bad{color:#b3261e}
.si-sabwin{background:#17191c;color:#fff;padding:4px 10px;border-radius:8px;font-weight:700;margin:4px 0}
.si-votes{list-style:none;padding:0;margin:4px 0 0;font-size:14px;display:flex;flex-wrap:wrap;gap:2px 16px;color:#333}
.si-votes .mut{color:#777}
.si-fcard .who{color:var(--pc)}
.si-logc{margin-top:16px}
.si-ph{display:flex;align-items:center;gap:10px;background:var(--sq);color:#fff;border-radius:12px;padding:6px 14px;margin-bottom:12px}
.si-phsq{font:700 13px Inter,sans-serif;opacity:.9}
.si-ph b{font:700 28px/1.1 Caveat,cursive;flex:1}
.si-phsc{font:800 16px Inter,sans-serif;background:rgba(0,0,0,.2);padding:2px 10px;border-radius:99px}
.si-secret{border:2px dashed var(--line);border-radius:12px;padding:8px 14px;margin-bottom:12px}
.si-secret summary{cursor:pointer;font-weight:700;min-height:32px;display:flex;align-items:center}
.si-secret[open]{background:var(--pan)}
.si-secret p{margin:.5em 0}
.si-role{font:800 20px Inter,sans-serif}.si-role.bad,.si-bad{color:var(--bad)}.si-ok{color:var(--ok)}
.si-plant{display:grid;gap:8px;margin:10px 0}
.si-card{background:var(--pan);border-radius:14px;padding:14px 16px;margin-bottom:12px}
.si-card.si-on{border-left:6px solid var(--acc)}
.si-card h2{font-size:24px;margin:.1em 0 .3em}
.si-card .si-prod{color:var(--ink)}
.si-rolecard ul{margin:4px 0 0;padding-left:20px;font-size:15px}
.si-rolecard h3{margin:.2em 0}
.si-brief{margin:0 0 10px;color:var(--mut)}
.si-add input{flex:1}
.si-h{margin:16px 0 8px}
.si-center{text-align:center}
.si-plist{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;margin-bottom:14px}
.si-rlist{display:grid;gap:10px;margin:10px 0 14px}
.si-pst{background:var(--st,#ffe27a);color:#1b1b1b;font:700 21px/1.1 Caveat,cursive;padding:10px 12px;border-radius:3px;min-height:64px;display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;gap:6px;box-shadow:0 4px 10px rgba(0,0,0,.12);text-align:left;border:0;width:100%;overflow-wrap:anywhere}
button.si-pst:hover:not(:disabled){outline:3px solid var(--acc);border:0}
button.si-pst:disabled{opacity:.6}
.si-pst.on{outline:3px solid var(--acc)}
.si-pst.bugged{outline:3px solid #e5383b}
.si-pst button{font:600 13px Inter,sans-serif;min-height:34px;padding:0 10px;background:rgba(255,255,255,.75);color:#222;border-color:rgba(0,0,0,.2);align-self:flex-start;margin-top:auto}
.si-idea{margin:8px 0}
.si-bugline{font:600 13px/1.3 Inter,sans-serif;color:#8a1c1e}
.si-reasons{display:grid;gap:6px;margin-top:4px}
.si-reasons button{font:600 15px Inter,sans-serif;min-height:44px;background:#fff;color:#1b1b1b;border:1.5px solid rgba(0,0,0,.25);justify-content:flex-start;text-align:left;align-self:stretch;margin:0}
.si-reasons .si-cancel{background:transparent;justify-content:center}
.si-bugc{background:var(--pan);border-left:5px solid #e5383b;border-radius:12px;padding:12px;margin:10px 0}
.si-bugc .si-pst{min-height:0;box-shadow:none}
.si-bugc p{margin:8px 0}
.si-vote{justify-content:flex-start}
.si-card .si-fscore{font-size:44px}
`,
};
