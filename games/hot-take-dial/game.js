// Hot Take Dial: one player (the DJ) secretly sees where a hot spot sits on a spectrum and gives one clue.
// Their team turns a shared dial from their phones; the other team calls left or right for a bonus.
// Rules run on the big screen (host). Only the DJ's phone ever sees the hot spot before the reveal.
import { esc, shuffle, plural } from '../../shared/util.js';

// Spectrum cards: [left end, right end].
const CARDS = [
  ['Legacy', 'Cutting edge'], ['Overrated', 'Underrated'], ['Easy to review', 'Nightmare to review'],
  ['Junior task', 'Principal level task'], ['Tiny bug', 'Sev 1'], ['Useless meeting', 'Essential meeting'],
  ['Ugly UI', 'Beautiful UI'], ['Fad', 'Timeless'], ['Bad on a Friday', 'Fine on a Friday'],
  ['Boring tech', 'Exciting tech'], ['Should be a Slack message', 'Should be a meeting'], ['Hard to name', 'Easy to name'],
  ['Cheap', 'Expensive'], ['Underengineered', 'Overengineered'], ['Loved by designers', 'Loved by engineers'],
  ['Quick fix', 'Total rewrite'], ['Works on my machine', 'Works everywhere'], ['Tech debt', 'Tech asset'],
  ['Ship it', 'Needs another sprint'], ['An intern could do it', 'Needs a PhD'], ['Read the docs', 'Read the source'],
  ['Copied from the internet', 'Written from scratch'], ['Bug', 'Feature'], ['Nobody uses it', 'Everybody uses it'],
  ['Users hate it', 'Users love it'], ['Calm on-call shift', 'Pager on fire'], ['Readable code', 'Clever code'],
  ['Will scale', 'Will fall over'], ['Front end problem', 'Back end problem'], ['Great commit message', 'Terrible commit message'],
  ['Startup energy', 'Enterprise energy'], ['Needs a ticket', 'Just do it'], ['Hype', 'Substance'],
  ['Easy to explain to your parents', 'Impossible to explain to your parents'], ['Ancient', 'Brand new'], ['Safe to delete', 'Do not touch'],
  ['Good default', 'Bad default'], ['Low risk', 'High risk'], ['Five minute job', 'Five week job'],
  ['Love to pair on it', 'Leave me alone with it'], ['Clean code', 'Spaghetti'], ['Belongs in a README', 'Belongs in a postmortem'],
  ['Sounds made up', 'Sounds real'], ['Best part of the job', 'Worst part of the job'], ['Needs more tests', 'Has too many tests'],
  ['Simple', 'Complicated'], ['Cozy', 'Stressful'], ['Quiet launch', 'Big launch'],
  ['Rookie mistake', 'Veteran mistake'], ['Scary word in a standup', 'Happy word in a standup'], ['Smells like 1999', 'Smells like 2035'],
  ['Sync', 'Async'], ['Feels slow', 'Feels fast'], ['Mildly annoying', 'Rage inducing'],
  ['Fake productivity', 'Real productivity'], ['Needs a designer', 'Needs an engineer'], ['Easy to learn', 'Hard to learn'],
  ['Mobile first', 'Desktop only'], ['Normal hobby', 'Weird hobby'], ['Calm font', 'Loud font'],
  ['Terrible password', 'Great password'], ['Harmless', 'Dangerous'], ['Silent failure', 'Loud failure'],
  ['Small change', 'Breaking change'], ['Team player', 'Lone wolf'], ['Cheap to run', 'Burns money'],
  ['Meme', 'Serious business'], ['Great server name', 'Awful server name'], ['Instant regret', 'No regrets'],
  ['Needs no comments', 'Needs a comment on every line'], ['Nice to have', 'Must have'], ['Silly AI use', 'Brilliant AI use'],
  ['Monday task', 'Friday task'], ['Low effort', 'High effort'], ['Spreadsheet', 'Database'],
  ['Beginner language', 'Expert language'], ['Polite error message', 'Rude error message'], ['Easy to estimate', 'Impossible to estimate'],
  ['Optional', 'Mandatory'], ['Cold take', 'Hot take'], ['Should be automated', 'Should stay manual'],
  ['Cursed', 'Blessed'], ['Feels like a chore', 'Feels like a game'], ['Reasonable number of tabs', 'Way too many tabs'],
  ['Fake emergency', 'Real emergency'], ['Great for a demo', 'Terrible for a demo'], ['Weekend project', 'Five year roadmap'],
  ['Underpaid skill', 'Overpaid skill'], ['Gets better with age', 'Gets worse with age'], ['Feels illegal', 'Totally fine'],
];
const LEN = { normal: { goal: 10, cards: 8 }, short: { goal: 7, cards: 5 }, long: { goal: 15, cards: 12 } };
const PACE = { normal: { clue: 60, dial: 90, call: 30 }, relaxed: { clue: 90, dial: 150, call: 45 }, fast: { clue: 40, dial: 60, call: 20 } };
const MAX_TURNS = 40;
const TEAM = { a: { name: 'Team A', col: '#1f8a7d' }, b: { name: 'Team B', col: '#c2386b' } };
const LIVE = ['clue', 'dial', 'call'];
const other = t => t === 'a' ? 'b' : 'a';
const pace = S => PACE[S.pace] || PACE.normal;

// The demo's scoring: within 4 of the hot spot = 4, within 12 = 3, within 20 = 2.
export function scoreFor(n, t) { const d = Math.abs(n - t); return d <= 4 ? 4 : d <= 12 ? 3 : d <= 20 ? 2 : 0 }
const LABEL = { 4: 'Bullseye!', 3: 'So close!', 2: 'Close', 0: 'Way off' };
const QUIP = {
  4: ['Mind meld. Same frequency.', 'Dead on. Somebody frame that clue.'],
  3: ['One notch off. Painful.', 'Almost a bullseye.'],
  2: ['In the neighbourhood.', 'Warm, not hot.'],
  0: ['Static on the line. Somebody explain that clue.', 'Most teams argue about this one for a full minute.'],
};

// ---------------------------------------------------------------- rules
function draw(S, rnd) {
  if (S.di >= S.deck.length) { S.deck = shuffle(CARDS.map((_, i) => i), rnd); S.di = 0 }
  return CARDS[S.deck[S.di++]].slice();
}
// Pick this turn's DJ and card, and hide a new hot spot.
function deal(S, ctx) {
  const mem = S.teams[S.team];
  S.dj = mem.length ? mem[S.pi[S.team] % mem.length] : null;
  S.card = draw(S, ctx.rand); S.target = 8 + Math.floor(ctx.rand() * 164);
  S.clue = ''; S.needle = 90; S.mover = null; S.votes = {}; S.swaps = 1; S.res = null;
  S.phase = 'clue'; ctx.timer(pace(S).clue);
}
// Keep two playable teams (2+ each). Too few people left: everyone plays together.
function fixTeams(S, name) {
  if (S.mode !== 'teams') return;
  const all = [...S.teams.a, ...S.teams.b];
  if (all.length < 4) {
    S.mode = 'coop'; S.teams = { a: all, b: [] }; S.team = 'a';
    S.score = { a: S.score.a + S.score.b, b: 0 }; S.turnsBy = { a: S.turnsBy.a + S.turnsBy.b, b: 0 }; S.limit = S.turnsBy.a + 4;
    S.note = 'Too few players left for two teams, so everyone plays together for 4 more cards.';
    return;
  }
  for (const t of ['a', 'b']) while (S.teams[t].length < 2) { const id = S.teams[other(t)].pop(); S.teams[t].push(id); S.note = `${name(id)} moved to ${TEAM[t].name} to even things up.` }
}
function newTurn(S, ctx) {
  const name = id => (ctx.byId[id] || {}).name || 'Someone';
  S.note = '';
  fixTeams(S, name);
  if (S.mode === 'teams' && S.turn > 0) S.team = other(S.team);
  if (S.mode === 'coop') S.team = 'a';
  S.turn++; S.retry = 0;
  deal(S, ctx);
}
function lockDial(S, ctx) {
  if (S.mode === 'teams' && S.teams[other(S.team)].length) { S.phase = 'call'; S.votes = {}; ctx.timer(pace(S).call) }
  else reveal(S, ctx);
}
const allVoted = S => S.teams[other(S.team)].every(id => S.votes[id]);
function reveal(S, ctx, forfeit) {
  ctx.stopTimer();
  const t = S.team, o = other(t);
  const pts = forfeit ? 0 : scoreFor(S.needle, S.target);
  const side = S.target < S.needle ? 'L' : 'R';
  const tally = { L: 0, R: 0 }; for (const k in S.votes) tally[S.votes[k]]++;
  const call = S.mode === 'teams' && !forfeit ? (tally.L > tally.R ? 'L' : tally.R > tally.L ? 'R' : null) : null;
  const bonus = !!call && pts < 4 && call === side;
  S.score[t] += pts; if (bonus) S.score[o]++;
  S.turnsBy[t]++; S.pi[t]++;
  S.res = { pts, side, call, tally, bonus, forfeit: !!forfeit };
  S.hist.unshift({ n: S.turn, team: t, mode: S.mode, dj: S.dj, card: S.card, clue: S.clue, target: S.target, needle: S.needle, pts, bonus, call });
  S.hist.length = Math.min(S.hist.length, 60);
  S.phase = 'reveal';
  if (S.mode === 'teams') {
    const { a, b } = S.score, even = S.turnsBy.a === S.turnsBy.b;
    if (even && ((Math.max(a, b) >= S.goal && a !== b) || S.turn >= MAX_TURNS)) { S.phase = 'over'; S.winner = a > b ? 'a' : b > a ? 'b' : 'draw' }
  } else if (S.turnsBy.a >= S.limit) S.phase = 'over';
}
function nextUp(S) {
  if (S.phase !== 'reveal') return null;
  const t = S.mode === 'teams' ? other(S.team) : 'a', mem = S.teams[t];
  return { team: t, dj: mem.length ? mem[S.pi[t] % mem.length] : null };
}

// ---------------------------------------------------------------- drawing
const CX = 228, CY = 234, R = 220;   // viewBox 0 0 456 260: tight around the half circle
const f1 = n => Math.round(n * 10) / 10;
const pt = (v, r = R) => { const a = Math.PI - v * Math.PI / 180; return [f1(CX + r * Math.cos(a)), f1(CY - r * Math.sin(a))] };
function wedge(a, b, col) { a = Math.max(0, a); b = Math.min(180, b); if (b <= a) return ''; const [x1, y1] = pt(a), [x2, y2] = pt(b); return `<path d="M${CX} ${CY} L${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2} Z" fill="${col}"/>` }
const ARC = `M${CX - R} ${CY} A${R} ${R} 0 0 1 ${CX + R} ${CY}`;
// The dial. needle: 0 (left end) to 180 (right end), or null to hide it. target: only when it may be shown.
function dialSVG({ needle = 90, target = null, cls = '' } = {}) {
  let g = `<path d="${ARC} Z" fill="#fff6e8"/>`;
  if (target != null) {
    const t = target;
    g += `<g class="htd-zones">${wedge(t - 20, t - 12, '#3bb7a9') + wedge(t - 12, t - 4, '#ff9f43') + wedge(t - 4, t + 4, '#e8467c') + wedge(t + 4, t + 12, '#ff9f43') + wedge(t + 12, t + 20, '#3bb7a9')}`;
    for (const [o, p] of [[-16, 2], [-8, 3], [0, 4], [8, 3], [16, 2]]) { const v = t + o; if (v >= 2 && v <= 178) { const [x, y] = pt(v, R - 26); g += `<text x="${x}" y="${y + 7}" text-anchor="middle" font-family="Rubik,sans-serif" font-weight="800" font-size="20" fill="#2a0f35">${p}</text>` } }
    g += '</g>';
  } else g += `<path d="M${CX - R + 14} ${CY} A${R - 14} ${R - 14} 0 0 1 ${CX + R - 14} ${CY} Z" fill="#2a0f35" opacity=".08"/>`;
  g += `<path d="${ARC} Z" fill="none" stroke="#2a0f35" stroke-width="5" stroke-linejoin="round"/>`;
  for (let v = 0; v <= 180; v += 10) { const [x1, y1] = pt(v, R), [x2, y2] = pt(v, R - (v % 30 ? 8 : 16)); g += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#2a0f35" stroke-width="${v % 30 ? 1.5 : 3}"/>` }
  if (needle != null) g += `<g class="htd-needle" style="transform:rotate(${Math.max(0, Math.min(180, +needle || 0))}deg)"><line x1="${CX}" y1="${CY}" x2="${CX - R + 30}" y2="${CY}" stroke="#2a0f35" stroke-width="9" stroke-linecap="round"/><circle cx="${CX - R + 30}" cy="${CY}" r="7" fill="#2a0f35"/></g>`;
  g += `<circle cx="${CX}" cy="${CY}" r="20" fill="#2a0f35"/><circle cx="${CX}" cy="${CY}" r="8" fill="#ff8a3d"/>`;
  return `<svg class="htd-dial ${cls}" viewBox="0 0 456 260" role="img" aria-label="Spectrum dial${target != null ? ' showing the hot spot' : ''}">${g}</svg>`;
}
const pname = (c, id) => esc((c.byId[id] || {}).name || 'Someone');
const who = (c, id) => { const p = c.byId[id] || { name: 'Someone', color: '#888' }; return `<b class="who" style="--pc:${p.color}">${esc(p.name)}</b>` };
const tName = (v, t) => v.mode === 'coop' ? 'Everyone' : TEAM[t].name;
const tTag = (v, t) => `<span class="htd-tag" style="--tc:${v.mode === 'coop' ? '#3d1a4a' : TEAM[t].col}">${tName(v, t)}</span>`;
const sideWord = s => s === 'L' ? 'left' : 'right';
const ends = v => `<div class="htd-ends"><span>${esc(v.card[0])}</span><span>${esc(v.card[1])}</span></div>`;
const cardNo = v => Math.min(v.limit, v.turnsBy.a + (v.phase === 'reveal' || v.phase === 'over' ? 0 : 1));
function bonusLine(v) {
  const r = v.res, O = tName(v, other(v.team));
  if (!r || v.mode !== 'teams' || r.forfeit) return '';
  if (!r.call) return `${O} split their vote${r.tally.L + r.tally.R ? '' : ' (nobody voted)'}: no bonus.`;
  if (r.pts === 4) return `${O} called ${sideWord(r.call)}, but a bullseye leaves no bonus.`;
  return r.bonus ? `${O} called ${sideWord(r.call)}: correct, +1 for ${O}!` : `${O} called ${sideWord(r.call)}: wrong, no bonus.`;
}
function overLine(v) {
  if (v.mode === 'coop') { const avg = v.score.a / Math.max(1, v.turnsBy.a); return avg >= 3 ? 'Mind melded. Same frequency all night.' : avg >= 2 ? 'Solid signal. You mostly get each other.' : avg >= 1 ? 'Some static on the line.' : 'Off the air. Rematch?' }
  return v.winner === 'draw' ? 'A draw. Nobody wins the argument.' : `${TEAM[v.winner].name} wins ${Math.max(v.score.a, v.score.b)} to ${Math.min(v.score.a, v.score.b)}!`;
}

export default {
  id: 'hot-take-dial',
  name: 'Hot Take Dial',
  tagline: "Read your teammate's mind on a spectrum. One clue, one dial, a lot of arguing.",
  players: '2 to 12 players (teams from 4)', time: '20 to 30 min',
  min: 2, max: 12,
  lateJoin: true,
  theme: { acc: '#3d1a4a', acc2: '#e8467c', font: 'Rubik, Inter, sans-serif', bg: 'light-dark(#ffffff,#141016)', ink: 'light-dark(#24142b,#f1eaf3)', mut: 'light-dark(#6a5b70,#b3a5b8)', pan: 'light-dark(#f6f1f7,#1e1822)', line: 'light-dark(#e1d6e4,#3a2f40)' },
  rules: [
    'Two teams take turns. Each turn one player is the <b>DJ</b>: only their phone shows where the hot spot sits on a spectrum, like <i>Legacy ↔ Cutting edge</i>.',
    'The DJ types one short clue that lands right there. "jQuery" sits near Legacy. "A 3,000 line PR called misc fixes" lands deep in Nightmare to review.',
    "The DJ's teammates argue it out, turn the dial on their phones and lock it in. The needle on the big screen follows whoever moved it last.",
    'The other team votes: is the hot spot left or right of the needle? A correct majority call earns them +1.',
    'Dead on scores 4, close 3, near 2. Once both teams have had the same number of turns, the first team at the goal wins.',
    'Co-op: everyone is one team, the DJ rotates, and you chase the best score over a set number of cards.',
  ],
  options: [
    { key: 'mode', label: 'Play as', choices: [['teams', 'Two teams (4+ players)'], ['coop', 'Everyone together (co-op)']], def: 'teams' },
    { key: 'length', label: 'Game length', choices: [['normal', 'Normal: first to 10 (co-op 8 cards)'], ['short', 'Quick: first to 7 (co-op 5 cards)'], ['long', 'Long: first to 15 (co-op 12 cards)']], def: 'normal' },
    { key: 'pace', label: 'Timers', choices: [['normal', 'Normal (60s clue, 90s dial)'], ['relaxed', 'Relaxed (90s clue, 2:30 dial)'], ['fast', 'Fast (40s clue, 60s dial)']], def: 'normal' },
  ],

  setup(players, opts, ctx) {
    const ids = players.map(p => p.id), L = LEN[opts.length] || LEN.normal;
    const teams = opts.mode !== 'coop' && ids.length >= 4;
    const S = {
      mode: teams ? 'teams' : 'coop', pace: opts.pace || 'normal', goal: L.goal, limit: L.cards,
      teams: teams ? { a: ids.filter((_, i) => i % 2 === 0), b: ids.filter((_, i) => i % 2 === 1) } : { a: ids, b: [] },
      pi: { a: 0, b: 0 }, score: { a: 0, b: 0 }, turnsBy: { a: 0, b: 0 }, team: 'a', turn: 0,
      deck: shuffle(CARDS.map((_, i) => i), ctx.rand), di: 0, hist: [], winner: null, note: '',
      phase: 'clue', dj: null, card: ['', ''], target: 90, clue: '', needle: 90, mover: null, votes: {}, swaps: 1, res: null, retry: 0,
    };
    newTurn(S, ctx);
    if (opts.mode !== 'coop' && !teams) S.note = 'Fewer than 4 players, so everyone plays together (co-op).';
    return S;
  },

  act(S, pid, a, ctx) {
    const mem = S.teams[S.team] || [], guesser = mem.includes(pid) && pid !== S.dj;
    if (a.type === 'clue' && S.phase === 'clue' && pid === S.dj) {
      const text = String(a.text || '').replace(/\s+/g, ' ').trim().slice(0, 60);
      if (!text) return;
      S.clue = text; S.phase = 'dial'; S.note = ''; ctx.timer(pace(S).dial);
    } else if (a.type === 'swap' && S.phase === 'clue' && pid === S.dj && S.swaps > 0) {
      S.swaps--; S.card = draw(S, ctx.rand);
    } else if (a.type === 'dial' && S.phase === 'dial' && guesser) {
      const n = Math.round(Number(a.value));
      if (!Number.isFinite(n)) return;
      S.needle = Math.max(0, Math.min(180, n)); S.mover = pid;
    } else if (a.type === 'lock' && S.phase === 'dial' && guesser) {
      lockDial(S, ctx);
    } else if (a.type === 'call' && S.phase === 'call' && S.teams[other(S.team)].includes(pid) && (a.side === 'L' || a.side === 'R')) {
      S.votes[pid] = a.side;
      if (allVoted(S)) reveal(S, ctx);
    } else if (a.type === 'next' && S.phase === 'reveal') {
      const nx = nextUp(S);
      if (pid === '@host' || (nx && nx.dj === pid)) newTurn(S, ctx);
    }
  },

  timeout(S, ctx) {
    const name = id => (ctx.byId[id] || {}).name || 'Someone';
    if (S.phase === 'clue') {
      const mem = S.teams[S.team];
      if (!S.retry && mem.length > 1) { const was = S.dj; S.retry = 1; S.pi[S.team]++; deal(S, ctx); S.note = `${name(was)} ran out of time. ${name(S.dj)} is the DJ now, with a new card.` }
      else { reveal(S, ctx, true); S.note = 'No clue in time, so no points this turn.' }
    } else if (S.phase === 'dial') lockDial(S, ctx);
    else if (S.phase === 'call') reveal(S, ctx);
  },
  skip(S, ctx) { if (S.phase === 'reveal') newTurn(S, ctx) },

  leave(S, pid, ctx) {
    for (const t of ['a', 'b']) S.teams[t] = S.teams[t].filter(x => x !== pid);
    delete S.votes[pid];
    if (S.phase === 'clue' && S.dj === pid) { if (S.teams[S.team].length) deal(S, ctx); else reveal(S, ctx, true) }
    else if (S.phase === 'call' && allVoted(S)) reveal(S, ctx);
  },
  join(S, p) {
    const t = S.mode === 'teams' ? (S.teams.a.length <= S.teams.b.length ? 'a' : 'b') : 'a';
    if (!S.teams[t].includes(p.id)) S.teams[t].push(p.id);
    S.note = `${p.name} joined ${S.mode === 'teams' ? TEAM[t].name : 'the game'}.`;
    return true;
  },

  view(S) {
    const open = S.phase === 'reveal' || S.phase === 'over';
    const v = {
      mode: S.mode, phase: S.phase, turn: S.turn, team: S.team, dj: S.dj, teams: S.teams, score: S.score, turnsBy: S.turnsBy,
      goal: S.goal, limit: S.limit, card: S.card, clue: S.clue, needle: S.needle, mover: S.mover, swaps: S.swaps,
      voted: S.phase === 'call' ? Object.keys(S.votes) : [], hist: S.hist, note: S.note,
      lastChance: S.mode === 'teams' && S.turnsBy.a !== S.turnsBy.b && Math.max(S.score.a, S.score.b) >= S.goal,
      over: S.phase === 'over', winner: S.winner,
    };
    // The hot spot only goes public at the reveal.
    if (open) { v.target = S.target; v.res = S.res; v.next = nextUp(S) }
    return v;
  },
  mine(S, pid) {
    const m = {};
    if (pid === S.dj && LIVE.includes(S.phase)) m.target = S.target;
    if (S.phase === 'call' && S.votes[pid]) m.vote = S.votes[pid];
    return m;
  },

  // ---------------------------------------------------------------- big screen
  host(v, c) {
    const open = v.phase === 'reveal' || v.phase === 'over';
    const t = v.team, o = other(t), T = tName(v, t), O = tName(v, o), tc = v.mode === 'coop' ? '#3d1a4a' : TEAM[t].col;
    const r = v.res || {};
    const clue = v.phase === 'clue' ? `<small>${pname(c, v.dj)} is the DJ</small><span class="htd-think">Thinking of a clue<i>.</i><i>.</i><i>.</i></span>`
      : r.forfeit ? `<small>${pname(c, v.dj)} was the DJ</small>No clue this time` : `<small>${pname(c, v.dj)}'s clue</small>“${esc(v.clue)}”`;
    const stage = `<section class="htd-stage">${ends(v)}
      <div class="htd-dialwrap">${dialSVG({ needle: v.phase === 'clue' ? null : v.needle, target: open ? v.target : null, cls: 'big' })}
      ${open ? `<div class="htd-pop p${r.pts} ${v.target > 90 ? 'l' : ''}"><b>+${r.pts}</b><span>${r.forfeit ? 'No clue' : LABEL[r.pts]}</span></div>` : ''}</div>
      <div class="htd-clue">${clue}</div></section>`;

    // scoreboard
    const score = v.mode === 'teams'
      ? `<div class="htd-score">${['a', 'b'].map(x => `<div class="htd-sb ${x === t && !v.over ? 'on' : ''}" style="--tc:${TEAM[x].col}"><span>${TEAM[x].name}</span><b>${v.score[x]}</b><i style="width:${Math.min(100, Math.round(v.score[x] / v.goal * 100))}%"></i></div>`).join('')}</div>
         <p class="htd-goal">First to <b>${v.goal}</b> · turn ${v.turn}${v.lastChance && !v.over ? ` · <b class="htd-hot">${TEAM.b.name}'s last chance</b>` : ''}</p>`
      : `<div class="htd-score one"><div class="htd-sb" style="--tc:#3d1a4a"><span>Everyone, together</span><b>${v.score.a}</b><i style="width:${Math.min(100, Math.round(v.score.a / (v.limit * 4) * 100))}%"></i></div></div>
         <p class="htd-goal">Card <b>${cardNo(v)}</b> of ${v.limit} · best possible ${v.limit * 4}</p>`;

    // what's happening now
    let card;
    if (v.phase === 'clue') card = `<h2>${v.mode === 'coop' ? `Card ${cardNo(v)}` : `${T}'s turn`}</h2><p>${who(c, v.dj)} is the DJ. Only their phone shows the hot spot, so no peeking.</p><p class="htd-status">${v.mode === 'coop' ? 'Everyone else' : T}: get ready to turn the dial.</p>`;
    else if (v.phase === 'dial') card = `<h2>${T}: turn the dial</h2><p>Argue it out. Move the dial on your phones, then lock it in.</p><p class="htd-status">${v.mover ? `${who(c, v.mover)} moved it last` : 'Nobody has touched the dial yet'}</p>${v.mode === 'teams' ? `<p class="mut">${O}: get ready to call left or right.</p>` : ''}`;
    else if (v.phase === 'call') {
      const voters = v.teams[o];
      card = `<h2>${O}: left or right?</h2><p>Is the hot spot left or right of ${T}'s needle? Vote on your phones. A correct call earns +1.</p>
        <p class="htd-status">${v.voted.length} of ${voters.length} voted</p><div class="htd-votes">${voters.map(id => `<span class="${v.voted.includes(id) ? 'ok' : ''}">${v.voted.includes(id) ? '✓' : '…'} ${pname(c, id)}</span>`).join('')}</div>`;
    } else if (v.phase === 'reveal') {
      const nx = v.next || {};
      card = `<h2>${r.forfeit ? 'No clue, no points' : LABEL[r.pts]}</h2><p class="htd-status">${v.mode === 'coop' ? `+${plural(r.pts, 'point')} for everyone.` : `${T} scores ${r.pts}.`}${bonusLine(v) ? ` ${bonusLine(v)}` : ''}</p>${r.forfeit ? '' : `<p>${QUIP[r.pts][v.turn % 2]}</p>`}
        ${v.lastChance ? `<p class="htd-hot">${TEAM.b.name} gets one last turn to catch up.</p>` : ''}
        <p>Next up: ${v.mode === 'teams' ? `${TEAM[nx.team].name}, ` : ''}${nx.dj ? `${who(c, nx.dj)} is the DJ.` : ''}</p>
        <button class="go big wide" data-hact="next">Next hot take</button>`;
    } else card = `<h2>${esc(overLine(v))}</h2>${v.mode === 'coop' ? `<p class="htd-status">${plural(v.score.a, 'point')} from ${plural(v.turnsBy.a, 'card')}.</p>` : ''}<p class="mut">${r.forfeit ? '' : `Last card: ${LABEL[r.pts]} (+${r.pts}). ${bonusLine(v)}`}</p><button class="go big wide" data-h="again">Play again</button>`;

    // who's on which team
    const li = id => { const p = c.byId[id] || { name: '?', color: '#888' }; return `<li class="${p.on === false ? 'off' : ''}"><span class="dot" style="--pc:${p.color}"></span>${esc(p.name)}${id === v.dj && !open ? '<span class="htd-djtag">DJ</span>' : ''}</li>` };
    const roster = v.mode === 'teams'
      ? `<div class="htd-roster">${['a', 'b'].map(x => `<div class="htd-team ${x === t && !open ? 'on' : ''}" style="--tc:${TEAM[x].col}"><h3>${TEAM[x].name}</h3><ul>${v.teams[x].map(li).join('')}</ul></div>`).join('')}</div>`
      : `<div class="htd-roster one"><div class="htd-team" style="--tc:#3d1a4a"><h3>Players</h3><ul>${v.teams.a.map(li).join('')}</ul></div></div>`;

    const hist = v.over && v.hist.length ? `<div class="card htd-hist"><h3>Every hot take</h3><ol>${v.hist.slice().reverse().map(h => `<li><span class="htd-tag sm" style="--tc:${h.mode === 'coop' ? '#3d1a4a' : TEAM[h.team].col}">${h.mode === 'coop' ? 'All' : TEAM[h.team].name}</span> <b>${esc(h.card[0])} ↔ ${esc(h.card[1])}</b> · ${pname(c, h.dj)}: ${h.clue ? `“${esc(h.clue)}”` : '<i>no clue</i>'} · <b>+${h.pts}</b>${h.bonus ? ' (bonus to the other team)' : ''}</li>`).join('')}</ol></div>` : '';
    return `<div class="htd-host">${stage}<aside class="htd-side">${score}<div class="htd-card" style="--tc:${tc}">${card}</div>${v.note ? `<p class="htd-note">${esc(v.note)}</p>` : ''}${roster}</aside></div>${hist}`;
  },

  // ---------------------------------------------------------------- phones
  phone(v, me, c) {
    const open = v.phase === 'reveal' || v.phase === 'over';
    const mt = v.teams.a.includes(c.pid) ? 'a' : v.teams.b.includes(c.pid) ? 'b' : null;
    const isDJ = c.pid === v.dj && !open, onTurn = mt === v.team, t = v.team, T = tName(v, t), O = tName(v, other(t));
    const r = v.res || {};
    const hud = v.mode === 'teams'
      ? `<div class="htd-phud">${mt ? tTag(v, mt) : '<span>Watching</span>'}<span>A <b>${v.score.a}</b> · B <b>${v.score.b}</b> <small>to ${v.goal}</small></span></div>`
      : `<div class="htd-phud">${tTag(v, 'a')}<span>Card <b>${cardNo(v)}</b>/${v.limit} · <b>${v.score.a}</b> pts</span></div>`;
    const clueBox = v.clue ? `<div class="htd-pclue"><small>${pname(c, v.dj)}'s clue</small>“${esc(v.clue)}”</div>` : '';
    const stage = (inner, opts) => `<div class="htd-pstage">${ends(v)}${dialSVG(opts)}${inner || ''}</div>`;

    if (v.phase === 'clue') {
      if (isDJ) return `${hud}<p class="htd-role">You're the DJ</p><p class="htd-do">Only you can see the hot spot. Give one clue that lands right on it.</p>
        ${stage('', { needle: null, target: me.target })}
        <form data-act="clue" class="htd-form"><input name="text" maxlength="60" placeholder="Type your clue" aria-label="Your clue" autocomplete="off" required><button class="go big wide">Send clue</button></form>
        ${v.swaps ? '<button class="wide" data-act="swap">Swap this card</button>' : ''}
        <p class="note">A thing, a person, a phrase: anything. No numbers, no "left" or "right". Keep a straight face.</p>`;
      return `${hud}<div class="kwait"><p class="kbig">${onTurn ? 'Your team is up' : `${T} is up`}</p><p>${who(c, v.dj)} is the DJ and is thinking of a clue.</p><p class="mut">${onTurn ? "Don't look at their phone. You'll turn the dial in a moment." : v.mode === 'teams' ? `After ${T} locks the dial, your team calls left or right.` : ''}</p></div>${stage('', { needle: null })}`;
    }
    if (v.phase === 'dial') {
      if (isDJ) return `${hud}<p class="htd-role">Poker face!</p><p class="htd-do">Your team is turning the dial. No hints, no groans.</p>${clueBox}${stage('', { needle: v.needle, target: me.target })}<p class="note" style="text-align:center">${v.mover ? `${pname(c, v.mover)} moved it last.` : 'Nobody has touched it yet.'}</p>`;
      if (onTurn) {
        const sure = c.ui.sure === String(v.turn);
        return `${hud}<p class="htd-do">Turn the dial to where the clue lands, then lock it in.</p>${clueBox}
          ${stage(`<input type="range" class="htd-range" min="0" max="180" step="1" value="${v.needle}" data-live="dial" aria-label="Dial: ${esc(v.card[0])} to ${esc(v.card[1])}">`, { needle: v.needle, cls: 'htd-pdial' })}
          <p class="note" style="text-align:center">${v.mover ? `${v.mover === c.pid ? 'You' : pname(c, v.mover)} moved it last. Talk it out!` : 'Slide to move the needle. Everyone on your team can.'}</p>
          ${sure ? `<p class="htd-do">Lock the dial right here?</p><div class="htd-two"><button class="go big" data-act="lock" data-ui="sure" data-v="0">Yes, lock it</button><button class="big" data-ui="sure" data-v="0">Keep turning</button></div>`
            : `<button class="go big wide" data-ui="sure" data-v="${v.turn}">Lock it in</button>`}`;
      }
      return `${hud}<p class="htd-do">${T} is turning the dial. Watch where it lands: you call left or right next.</p>${clueBox}${stage('', { needle: v.needle })}`;
    }
    if (v.phase === 'call') {
      if (mt === other(t)) {
        const n = v.teams[other(t)].length;
        return `${hud}<p class="htd-do">Is the hot spot <b>left</b> or <b>right</b> of ${T}'s needle?</p>${clueBox}${stage('', { needle: v.needle })}
          <div class="htd-lr"><button data-act="call" data-side="L" class="${me.vote === 'L' ? 'on' : ''}">◀ Left</button><button data-act="call" data-side="R" class="${me.vote === 'R' ? 'on' : ''}">Right ▶</button></div>
          <p class="note" style="text-align:center">${v.voted.length} of ${n} voted. ${me.vote ? `You said ${sideWord(me.vote)}. You can change it until everyone votes.` : 'Majority call wins +1.'}</p>`;
      }
      return `${hud}<p class="htd-do">Locked! ${O} is calling left or right for a bonus point.</p>${clueBox}${stage('', { needle: v.needle, target: isDJ ? me.target : null })}<p class="note" style="text-align:center">${v.voted.length} of ${v.teams[other(t)].length} voted.</p>`;
    }
    // reveal and game over
    const nx = v.next || {};
    const mine = v.mode === 'coop' || onTurn;
    const head = r.forfeit ? `<div class="htd-res p0"><b>+0</b><span>No clue in time</span></div>`
      : `<div class="htd-res p${r.pts}"><b>+${r.pts}</b><span>${LABEL[r.pts]}</span></div><p class="htd-do">${mine ? (v.mode === 'coop' ? 'You' : 'Your team') : T} scored ${r.pts}. ${esc(bonusLine(v))}</p>`;
    if (v.phase === 'over') {
      const won = v.mode === 'teams' && v.winner === mt;
      return `${hud}<div class="kwait"><p class="kbig">${v.mode === 'coop' ? `${v.score.a} points` : v.winner === 'draw' ? 'A draw!' : won ? 'Your team wins!' : `${TEAM[v.winner].name} wins`}</p><p>${esc(overLine(v))}</p></div>${clueBox}${stage('', { needle: v.needle, target: v.target })}<p class="note" style="text-align:center">The host can start a new game from the big screen.</p>`;
    }
    return `${hud}${head}${clueBox}${stage('', { needle: r.forfeit ? null : v.needle, target: v.target })}
      ${nx.dj === c.pid ? `<p class="htd-role">You're the next DJ</p><button class="go big wide" data-act="next">Deal my card</button><p class="note" style="text-align:center">Hide your screen from everyone first.</p>`
        : `<p class="htd-do">Next up: ${nx.dj ? `${who(c, nx.dj)} is the DJ${v.mode === 'teams' ? ` for ${TEAM[nx.team].name}` : ''}.` : 'the next turn.'}</p>`}`;
  },

  // The slider follows the shared needle unless this phone moved it in the last moment.
  bindPhone(el) {
    const r = el.querySelector('input.htd-range'); if (!r) return;
    const needle = () => { const n = el.querySelector('.htd-pdial .htd-needle'); if (n) n.style.transform = `rotate(${r.value}deg)` };
    if (!r._htd) { r._htd = true; r.addEventListener('input', () => { r._t = Date.now(); needle() }); r.addEventListener('pointerdown', () => { r._t = Date.now() }) }
    if (Date.now() - (r._t || 0) < 1500) needle();
    else if (r.value !== r.getAttribute('value')) r.value = r.getAttribute('value');
  },

  css: `
.htd-host{display:grid;grid-template-columns:minmax(0,1fr) minmax(300px,390px);gap:18px;align-items:start}
@media(max-width:900px){.htd-host{grid-template-columns:minmax(0,1fr)}}
.htd-stage{background:#ff8a3d;border-radius:24px;padding:18px 24px 20px;color:#2a0f35;display:grid;gap:8px}
.htd-ends{display:flex;justify-content:space-between;gap:16px;font:800 clamp(22px,2.7vw,40px)/1.05 Rubik,Inter,sans-serif;color:#2a0f35}
.htd-ends span{max-width:46%}.htd-ends span:last-child{text-align:right}
.htd-dialwrap{position:relative}
.htd-dial{display:block;width:100%;height:auto}
.htd-dial.big{max-height:calc(100vh - 330px);min-height:240px}
.htd-needle{transform-box:view-box;transform-origin:228px 234px;transition:transform .35s cubic-bezier(.3,.9,.4,1.1)}
.htd-zones{transform-box:view-box;transform-origin:228px 234px;animation:htdzone 1s cubic-bezier(.2,.9,.3,1.15) both}
@keyframes htdzone{from{transform:scale(.1);opacity:0}}
.htd-clue{background:#2a0f35;color:#fff;border-radius:16px;padding:10px 18px;text-align:center;font:700 clamp(22px,2.6vw,38px)/1.15 Rubik,Inter,sans-serif;overflow-wrap:anywhere}
.htd-clue small{display:block;font:500 15px Inter,sans-serif;opacity:.75;margin-bottom:2px}
.htd-think{opacity:.8}.htd-think i{font-style:normal;animation:htdblink 1.4s infinite}.htd-think i:nth-child(2){animation-delay:.2s}.htd-think i:nth-child(3){animation-delay:.4s}
@keyframes htdblink{50%{opacity:.15}}
.htd-pop{position:absolute;top:0;right:0;display:grid;justify-items:center;background:#2a0f35;color:#fff;border-radius:18px;padding:8px 18px 10px;box-shadow:0 8px 0 rgba(42,15,53,.25);animation:htdpop .6s .5s cubic-bezier(.2,.9,.3,1.4) both}
.htd-pop.l{right:auto;left:0}
.htd-pop b{font:800 64px/1 Rubik,sans-serif}.htd-pop span{font:700 18px Rubik,sans-serif}
.htd-pop.p4{background:#e8467c}.htd-pop.p3{background:#ff9f43;color:#2a0f35}.htd-pop.p2{background:#3bb7a9;color:#2a0f35}
@keyframes htdpop{from{transform:scale(.3) rotate(-12deg);opacity:0}}
.htd-side{display:grid;gap:12px}
.htd-score{display:grid;grid-template-columns:1fr 1fr;gap:10px}.htd-score.one{grid-template-columns:1fr}
.htd-sb{--tc:#888;position:relative;overflow:hidden;background:var(--pan);border-radius:14px;padding:8px 14px 12px;border-top:6px solid var(--tc)}
.htd-sb span{font-weight:800;color:var(--tc);font-size:16px}
.htd-sb b{display:block;font:800 56px/1 Rubik,sans-serif}
.htd-sb.on{box-shadow:0 0 0 3px var(--tc)}
.htd-sb i{position:absolute;left:0;bottom:0;height:6px;background:var(--tc);transition:width .6s}
.htd-goal{margin:0;color:var(--mut);font-size:15px}.htd-goal b{color:var(--ink)}
.htd-hot{color:#e8467c;font-weight:800}
.htd-card{background:var(--pan);border-radius:14px;padding:14px 18px;border-top:6px solid var(--tc,#3d1a4a)}
.htd-card h2{font-size:30px;margin-bottom:6px}
.htd-card p{font-size:18px}
.htd-status{font-weight:700}
.htd-votes{display:flex;flex-wrap:wrap;gap:6px 12px;font-size:16px;color:var(--mut)}.htd-votes .ok{color:var(--ink);font-weight:700}
.htd-note{background:#fff3bf;color:#5c4400;border-radius:10px;padding:8px 12px;margin:0;font-size:15px}
.htd-roster{display:grid;grid-template-columns:1fr 1fr;gap:10px}.htd-roster.one{grid-template-columns:1fr}
.htd-roster.one ul{grid-template-columns:1fr 1fr}
.htd-team{--tc:#888;background:var(--pan);border-radius:12px;padding:8px 12px;border-left:5px solid var(--tc)}
.htd-team.on{box-shadow:0 0 0 2px var(--tc)}
.htd-team h3{color:var(--tc);font-size:16px;margin:0 0 4px}
.htd-team ul{list-style:none;margin:0;padding:0;display:grid;gap:2px;font-size:16px;font-weight:600}
.htd-team li.off{opacity:.45}
.htd-djtag{font:800 11px Inter,sans-serif;background:#2a0f35;color:#fff;border-radius:6px;padding:2px 6px;margin-left:6px;vertical-align:2px}
.htd-hist{margin-top:16px}.htd-hist ol{margin:0;padding-left:22px;display:grid;gap:6px}
.htd-tag{--tc:#888;display:inline-block;background:var(--tc);color:#fff;font-weight:800;border-radius:8px;padding:2px 10px;font-size:14px}
.htd-tag.sm{font-size:12px;padding:1px 7px}
.htd-phud{display:flex;justify-content:space-between;align-items:center;gap:8px;background:#3d1a4a;color:#fff;border-radius:12px;padding:8px 12px;margin-bottom:10px;font-size:15px}
.htd-phud b{font:800 20px Rubik,sans-serif}.htd-phud small{opacity:.75}
.htd-phud .htd-tag{box-shadow:0 0 0 2px rgba(255,255,255,.6)}
.htd-pstage{background:#ff8a3d;border-radius:18px;padding:10px 12px 12px;color:#2a0f35;display:grid;gap:4px;margin:8px 0}
.htd-pstage .htd-ends{font-size:17px;gap:10px}
.htd-pclue{background:#2a0f35;color:#fff;border-radius:12px;padding:8px 12px;text-align:center;font:700 22px/1.15 Rubik,sans-serif;overflow-wrap:anywhere}
.htd-pclue small{display:block;font:500 13px Inter,sans-serif;opacity:.75}
.htd-do{font-size:17px;font-weight:600;margin:4px 0 8px;text-align:center}
.htd-role{font:800 28px/1.1 Rubik,sans-serif;text-align:center;margin:6px 0 2px;color:#e8467c}
.htd-form{display:grid;gap:8px;margin:8px 0}
.htd-form input{font-size:18px;min-height:52px}
.htd-range{-webkit-appearance:none;appearance:none;width:100%;height:52px;padding:0;margin:0;border:0;background:transparent;cursor:pointer;touch-action:pan-y}
.htd-range::-webkit-slider-runnable-track{height:14px;border-radius:99px;background:#2a0f35}
.htd-range::-webkit-slider-thumb{-webkit-appearance:none;width:44px;height:44px;border-radius:50%;background:#fff6e8;border:6px solid #2a0f35;margin-top:-15px;box-shadow:0 3px 8px rgba(0,0,0,.3)}
.htd-range::-moz-range-track{height:14px;border-radius:99px;background:#2a0f35}
.htd-range::-moz-range-thumb{width:32px;height:32px;border-radius:50%;background:#fff6e8;border:6px solid #2a0f35}
.htd-range:focus-visible{outline:3px solid #fff;outline-offset:2px}
.htd-two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
.htd-lr{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:10px 0}
.htd-lr button{min-height:84px;font:800 26px Rubik,sans-serif;border-radius:16px;border-width:3px}
.htd-res{display:grid;justify-items:center;margin:4px auto 6px;border-radius:18px;padding:8px 24px;width:max-content;background:#2a0f35;color:#fff}
.htd-res b{font:800 60px/1 Rubik,sans-serif}.htd-res span{font:700 18px Rubik,sans-serif}
.htd-res.p4{background:#e8467c}.htd-res.p3{background:#ff9f43;color:#2a0f35}.htd-res.p2{background:#3bb7a9;color:#2a0f35}
`,
};
