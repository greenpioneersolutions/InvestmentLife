// Cipher Standup: two teams pass secret three-digit codes with one-word clues, while the other team
// listens in and tries to crack them. Rules run on the big screen (host). Each phone sees only its own
// team's keywords, and only the clue giver sees the code.
import { esc, shuffle, plural } from '../../shared/util.js';

// Keywords: words with several meanings make the best puzzles. The first twelve come from the solo demo.
const WORDS = [
  'COFFEE', 'CLOUD', 'BUG', 'LAUNCH', 'PIZZA', 'MOUSE', 'TABLE', 'PYTHON', 'WAVE', 'BRIDGE', 'SHIELD', 'ORBIT',
  'ANCHOR', 'BADGE', 'BANK', 'BATTERY', 'BEACON', 'BOOKMARK', 'BROWSER', 'CACTUS', 'CANDLE', 'CASTLE', 'CHAIN', 'COMPASS',
  'COOKIE', 'CROWN', 'DECK', 'DESERT', 'DIAMOND', 'DRAGON', 'DRUM', 'ECHO', 'ENGINE', 'FALCON', 'FIREWALL', 'FORK',
  'FOX', 'GARDEN', 'GHOST', 'GLASS', 'HAMMER', 'HARBOR', 'HELMET', 'HONEY', 'ICEBERG', 'INK', 'ISLAND', 'JAM',
  'JET', 'JUNGLE', 'KEY', 'KITE', 'LADDER', 'LASER', 'LEMON', 'LIGHTHOUSE', 'MAGNET', 'MAP', 'MARATHON', 'MIRROR',
  'NEEDLE', 'NEST', 'NINJA', 'OCTOPUS', 'OLIVE', 'PANDA', 'PAPER', 'PARROT', 'PEPPER', 'PIANO', 'PILOT', 'PORT',
  'PRINTER', 'PUMPKIN', 'PUZZLE', 'QUEEN', 'RADAR', 'RIVER', 'ROBOT', 'ROCKET', 'SAFARI', 'SALT', 'SATURN', 'SCREEN',
  'SERVER', 'SHARK', 'SIGNAL', 'SNOW', 'SPIDER', 'SPRINT', 'STAMP', 'STAR', 'SUBMARINE', 'TICKET', 'TIGER', 'TOWER',
  'TRAIN', 'TROPHY', 'TUNNEL', 'UMBRELLA', 'VAULT', 'VOLCANO', 'WHALE', 'WINDOW', 'WIRE', 'WIZARD', 'YOGA', 'ZEBRA',
];
const TEAMS = ['b', 'r'];
const NAME = { b: 'Blue', r: 'Red' };
const REVEAL = 25;
const NOCLUE = '(no clue)';  // stands in when the clue timer runs out; kept out of the ledger          // seconds the reveal stays up before moving on by itself
const other = t => t === 'b' ? 'r' : 'b';
const fmt = c => c && c.length ? c.join('-') : '–';
const same = (a, b) => !!a && !!b && a.join() === b.join();
const full = d => Array.isArray(d) && d.length === 3 && d.every(n => n >= 1 && n <= 4) && new Set(d).size === 3;
const teamOf = (S, pid) => TEAMS.find(t => S.teams[t].ids.includes(pid)) || null;
const words = s => String(s).toUpperCase().split(/[^A-Z0-9]+/).filter(Boolean);
// A clue may not be one of your own keywords (or its plural).
const usesKeyword = (clue, kws) => words(clue).some(w => kws.some(k => w === k || w === k + 'S' || w === k + 'ES'));
const score = T => T.tok.i - T.tok.m;
const canGuess = (S, t, pid) => S.phase === 'guess' && !!t && (S.turn === t ? pid !== S.giver[t] : S.round >= 2);

function log(S, line) { S.log.unshift(line); S.log.length = Math.min(S.log.length, 20) }

function fresh(players, opts, rnd) {
  const kw = shuffle(WORDS, rnd);
  const S = {
    round: 0, rounds: opts.rounds || 8, phase: 'clue', turn: null,
    teams: { b: { ids: [], kw: kw.slice(0, 4), tok: { i: 0, m: 0 }, hist: [[], [], [], []], fresh: [] },
             r: { ids: [], kw: kw.slice(4, 8), tok: { i: 0, m: 0 }, hist: [[], [], [], []], fresh: [] } },
    rot: { b: 0, r: 0 }, giver: { b: null, r: null }, code: { b: null, r: null }, clues: { b: null, r: null },
    draft: { b: [0, 0, 0], r: [0, 0, 0] }, lock: { b: null, r: null }, result: null, final: null, err: {}, log: [],
  };
  // Balanced by seat order: 1st Blue, 2nd Red, 3rd Blue ...
  players.forEach((p, i) => S.teams[i % 2 ? 'r' : 'b'].ids.push(p.id));
  return S;
}

function newRound(S, ctx) {
  S.round++; S.phase = 'clue'; S.turn = null; S.result = null; S.err = {};
  for (const t of TEAMS) {
    const ids = S.teams[t].ids;
    S.giver[t] = ids[S.rot[t] % ids.length]; S.rot[t]++;
    S.code[t] = shuffle([1, 2, 3, 4], ctx.rand).slice(0, 3);
    S.clues[t] = null; S.draft[t] = [0, 0, 0]; S.lock[t] = null;
  }
  const nm = id => (ctx.byId[id] || {}).name || 'Someone';
  log(S, `Round ${S.round}: ${nm(S.giver.b)} gives Blue's clues, ${nm(S.giver.r)} gives Red's.`);
  ctx.timer(ctx.opts.clueTime || 90);
}

function startGuess(S, t, ctx) {
  S.phase = 'guess'; S.turn = t; S.result = null;
  S.draft = { b: [0, 0, 0], r: [0, 0, 0] }; S.lock = { b: null, r: null };
  ctx.timer(ctx.opts.guessTime || 90);
}

function maybeReveal(S, ctx) {
  const t = S.turn;
  if (S.phase === 'guess' && S.lock[t] && (S.round < 2 || S.lock[other(t)])) reveal(S, ctx);
}

function reveal(S, ctx) {
  const t = S.turn, o = other(t), T = S.teams[t], O = S.teams[o], code = S.code[t];
  // Time ran out: a complete answer on the team's shared pad still counts.
  for (const x of S.round >= 2 ? [t, o] : [t]) if (!S.lock[x] && full(S.draft[x])) S.lock[x] = { code: [...S.draft[x]], by: null };
  const dec = S.lock[t] ? S.lock[t].code : null, icp = S.round >= 2 && S.lock[o] ? S.lock[o].code : null;
  const ok = same(dec, code), stole = same(icp, code);
  if (!ok) T.tok.m++;
  if (stole) O.tok.i++;
  code.forEach((d, i) => { if (S.clues[t][i] !== NOCLUE) T.hist[d - 1].push(S.clues[t][i]) });
  T.fresh = code.filter((d, i) => S.clues[t][i] !== NOCLUE).map(d => d - 1); O.fresh = [];
  S.result = { t, code: fmt(code), map: code, dec: dec ? fmt(dec) : null, icp: icp ? fmt(icp) : null, ok, stole, early: S.round < 2 };
  log(S, `${NAME[t]}'s code was ${fmt(code)}. ${ok ? `${NAME[t]} decoded it.` : `${NAME[t]} took a mix-up.`}${stole ? ` ${NAME[o]} intercepted it.` : ''}`);
  S.phase = 'reveal';
  if (t === 'r') S.final = check(S);
  ctx.timer(REVEAL);
}

function check(S) {
  const win = t => S.teams[t].tok.i >= 2 || S.teams[other(t)].tok.m >= 2;
  const wb = win('b'), wr = win('r');
  if (wb !== wr) {
    const w = wb ? 'b' : 'r', l = other(w);
    return { w, why: S.teams[w].tok.i >= 2 ? `${NAME[w]} intercepted ${NAME[l]} twice.` : `${NAME[l]} mixed up their own code twice.` };
  }
  if (!wb && S.round < S.rounds) return null;
  const sb = score(S.teams.b), sr = score(S.teams.r);
  const head = wb ? 'Both teams crossed the line in the same round.' : `${S.rounds} rounds played.`;
  if (sb === sr) return { w: null, why: `${head} Intercepts minus mix-ups is ${sb} each. A dead heat: run it back.` };
  const w = sb > sr ? 'b' : 'r';
  return { w, why: `${head} ${NAME[w]} wins on intercepts minus mix-ups, ${Math.max(sb, sr)} to ${Math.min(sb, sr)}.` };
}

function next(S, ctx) {
  if (S.phase !== 'reveal') return;
  if (S.turn === 'b') startGuess(S, 'r', ctx);
  else if (S.final) finish(S, ctx);
  else newRound(S, ctx);
}
function finish(S, ctx) {
  S.phase = 'end'; ctx.stopTimer();
  log(S, S.final.w ? `${NAME[S.final.w]} wins. ${S.final.why}` : S.final.why);
}

// ------------------------------------------------------------------ views: shared pieces
const pips = n => `<span class="cs-pips">${Array.from({ length: Math.max(2, n) }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
const toks = T => `<span class="cs-tk">Intercepts ${pips(T.tok.i)}</span><span class="cs-tk">Mix-ups ${pips(T.tok.m)}</span>`;
const nameOf = (c, id) => esc((c.byId[id] || {}).name || 'Someone');
// Name chips wear the team colour (player colours would clash with Blue and Red).
const chip = (c, id, star) => { const p = c.byId[id] || { name: '?' }; return `<span class="cs-chip ${p.on === false ? 'off' : ''} ${star ? 'star' : ''}">${esc(p.name)}${star ? ' <small>clues</small>' : ''}</span>` };
const codeBox = (code, cls = '') => `<span class="cs-code ${cls}">${esc(code)}</span>`;

function ledger(v, t, c, kw, compact) {
  const T = v.teams[t], names = kw || T.kw;
  return `<div class="cs-team ${t} ${compact ? 'compact' : ''}">
    <div class="cs-thd"><h2>${NAME[t]}</h2>${compact ? '' : `<div class="cs-mem">${T.ids.map(id => chip(c, id, id === T.giver && v.phase !== 'end')).join('')}</div>`}<div class="cs-tok">${toks(T)}</div></div>
    <div class="cs-led">${[0, 1, 2, 3].map(i => `<div class="cs-col"><div class="cs-kw"><i>${i + 1}</i><span>${names ? esc(names[i]) : '???'}</span></div><ul>${T.hist[i].map((w, j) => `<li class="${T.fresh.includes(i) && j === T.hist[i].length - 1 ? 'new' : ''}">${esc(w)}</li>`).join('') || '<li class="none">no clues yet</li>'}</ul></div>`).join('')}</div>
  </div>`;
}

function resultLines(v) {
  const R = v.result, t = R.t, o = other(t);
  return `<div class="cs-res ${R.ok ? 'good' : 'bad'}">${R.dec ? `${NAME[t]} decoded ${codeBox(R.dec, 'sm')}. ` : `${NAME[t]} never locked in a decode. `}${R.ok ? 'Clean handoff.' : `Mix-up. ${NAME[t]} takes a token.`}</div>
    ${R.early ? `<div class="cs-res">${NAME[o]} can't intercept in round 1. There is no history yet.</div>`
      : `<div class="cs-res ${R.stole ? 'bad' : 'good'}">${R.icp ? `${NAME[o]} tried to intercept with ${codeBox(R.icp, 'sm')}. ` : `${NAME[o]} didn't lock in an intercept. `}${R.stole ? `They cracked it. ${NAME[o]} takes an intercept.` : R.icp ? 'They missed.' : ''}</div>`}`;
}

function clueList(v, withNums) {
  const R = v.result;
  return `<ol class="cs-clues">${(v.clues || []).map((w, i) => `<li>${withNums && R ? `<i class="cs-n ${R.t}">${R.map[i]}</i>` : `<em>Clue ${i + 1}</em>`}<span>${esc(w)}</span></li>`).join('')}</ol>`;
}

export default {
  id: 'cipher-standup',
  name: 'Cipher Standup',
  tagline: 'Send secret codes to your team without the other team cracking them.',
  players: '4 to 10 players, two teams', time: '30 min',
  min: 4, max: 10,
  theme: {
    acc: '#1f5fc9', acc2: '#cc3326', font: 'Oswald, Inter, sans-serif',
    bg: 'light-dark(#ffffff,#101215)', ink: 'light-dark(#17191d,#eceef2)', mut: 'light-dark(#5c636e,#9ea6b2)',
    pan: 'light-dark(#f1f3f6,#191c21)', line: 'light-dark(#d8dce3,#2c3139)',
  },
  rules: [
    'Two teams, Blue and Red. Each team has four secret keywords, numbered 1 to 4. Only your own team\'s phones show them.',
    'Each round, one player per team gives the clues. Their phone shows a secret code like 3-1-4. They type one clue for each digit, in order: a word that points at that keyword.',
    'The big screen shows the clues. The rest of the team works out the code together on their phones and locks it in. Get it wrong and your team takes a mix-up.',
    'From round 2, the other team tries to intercept your code. Every clue lands in a public ledger under its number, so the pattern builds up. Crack it and they take an intercept.',
    'Two intercepts wins. Two mix-ups loses. After the last round, intercepts minus mix-ups decides.',
  ],
  options: [
    { key: 'rounds', label: 'Rounds', choices: [[8, '8 rounds'], [6, '6 rounds (shorter)'], [10, '10 rounds']], def: 8 },
    { key: 'clueTime', label: 'Time to write clues', choices: [[90, '90 seconds'], [120, '2 minutes'], [60, '60 seconds']], def: 90 },
    { key: 'guessTime', label: 'Time to decode', choices: [[90, '90 seconds'], [120, '2 minutes'], [60, '60 seconds']], def: 90 },
  ],

  setup(players, opts, ctx) { const S = fresh(players, opts, ctx.rand); newRound(S, ctx); return S },

  act(S, pid, a, ctx) {
    const t = teamOf(S, pid), nm = id => (ctx.byId[id] || {}).name || 'Someone';
    if (a.type === 'clues' && S.phase === 'clue') {
      if (!t || S.giver[t] !== pid || S.clues[t]) return;
      const cs = [a.c1, a.c2, a.c3].map(x => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, 32));
      if (cs.some(x => !x)) { S.err[pid] = 'Write all three clues.'; return }
      const bad = cs.findIndex(x => usesKeyword(x, S.teams[t].kw));
      if (bad >= 0) { S.err[pid] = `Clue ${bad + 1} uses one of your keywords. Pick another word.`; return }
      S.clues[t] = cs; delete S.err[pid];
      log(S, `${nm(pid)} sent ${NAME[t]}'s clues.`);
      if (S.clues.b && S.clues.r) startGuess(S, 'b', ctx);
    } else if (a.type === 'pick' && canGuess(S, t, pid) && !S.lock[t]) {
      const i = +a.i, n = +a.n, d = S.draft[t];
      if (!(i >= 0 && i <= 2) || !(n >= 1 && n <= 4)) return;
      if (d[i] === n) d[i] = 0;
      else { for (let j = 0; j < 3; j++) if (d[j] === n) d[j] = 0; d[i] = n }
      delete S.err[pid];
    } else if (a.type === 'clear' && canGuess(S, t, pid) && !S.lock[t]) {
      S.draft[t] = [0, 0, 0];
    } else if (a.type === 'lock' && canGuess(S, t, pid) && !S.lock[t]) {
      const d = S.draft[t];
      if (!full(d)) return;
      if (a.code && a.code !== fmt(d)) { S.err[pid] = 'A teammate changed the answer. Check it and lock in again.'; return }
      S.lock[t] = { code: [...d], by: pid }; delete S.err[pid];
      log(S, `${NAME[t]} locked in ${S.turn === t ? 'their decode' : 'an intercept'}.`);
      maybeReveal(S, ctx);
    } else if (a.type === 'next' && pid === '@host') {
      next(S, ctx);
    }
  },

  timeout(S, ctx) {
    if (S.phase === 'clue') {
      for (const t of TEAMS) if (!S.clues[t]) { S.clues[t] = [NOCLUE, NOCLUE, NOCLUE]; log(S, `Time's up. ${NAME[t]} sent no clues.`) }
      startGuess(S, 'b', ctx);
    } else if (S.phase === 'guess') reveal(S, ctx);
    else if (S.phase === 'reveal') next(S, ctx);
  },
  skip(S, ctx) { if (S.phase === 'reveal') next(S, ctx) },

  leave(S, pid, ctx) {
    const t = teamOf(S, pid); if (!t) return;
    const T = S.teams[t];
    T.ids = T.ids.filter(id => id !== pid); delete S.err[pid];
    if (S.phase === 'end') return;
    if (T.ids.length < 2) {
      S.final = { w: null, why: `${NAME[t]} is down to ${plural(T.ids.length, 'player')}, so the game stops here. Play again to rebalance the teams.` };
      finish(S, ctx); return;
    }
    if (S.giver[t] === pid) {
      // Mid-clue: the next teammate takes over the same code. Later: nobody is benched from decoding.
      S.giver[t] = S.phase === 'clue' && !S.clues[t] ? T.ids[(S.rot[t] - 1) % T.ids.length] : null;
    }
  },

  view(S) {
    const over = S.phase === 'end', showClues = S.phase === 'guess' || S.phase === 'reveal';
    const team = t => { const T = S.teams[t]; return { ids: T.ids, giver: S.giver[t], tok: T.tok, hist: T.hist, fresh: T.fresh, kw: over ? T.kw : null } };
    return {
      round: S.round, rounds: S.rounds, phase: S.phase, turn: S.turn,
      teams: { b: team('b'), r: team('r') },
      sent: { b: !!S.clues.b, r: !!S.clues.r },
      clues: showClues ? S.clues[S.turn] : null,
      locked: { b: !!S.lock.b, r: !!S.lock.r },
      result: S.phase === 'reveal' ? S.result : null,
      last: S.phase === 'reveal' && !!S.final,
      final: over ? S.final : null,
      log: S.log.slice(0, 6), over,
    };
  },

  mine(S, pid) {
    const t = teamOf(S, pid); if (!t) return { team: null };
    const me = { team: t, kw: S.teams[t].kw, giver: S.giver[t] === pid, err: S.err[pid] || '' };
    if (me.giver && S.phase !== 'end') { me.code = S.code[t]; me.sent = S.clues[t] }
    if (S.phase === 'guess') {
      me.role = S.turn === t ? (me.giver ? 'giver' : 'decode') : (S.round >= 2 ? 'intercept' : 'watch');
      if (me.role === 'decode' || me.role === 'intercept') { me.draft = S.draft[t]; me.lock = S.lock[t] }
    }
    if (S.phase === 'reveal' && S.result && S.lock[t] && S.lock[t].by) me.lockedBy = S.lock[t].by;
    return me;
  },

  // ------------------------------------------------------------------ big screen
  host(v, c) {
    const t = v.turn, o = t && other(t);
    let con = '';
    if (v.phase === 'clue') {
      con = `<p class="cs-kick">Round ${v.round} of ${v.rounds}</p><h2 class="cs-h">Clue givers are writing</h2>
        <div class="cs-givers">${['b', 'r'].map(x => `<div class="cs-giver ${x}"><span class="cs-tn">${NAME[x]}</span><b>${nameOf(c, v.teams[x].giver)}</b><span class="cs-st ${v.sent[x] ? 'ok' : ''}">${v.sent[x] ? '✓ Clues in' : 'Writing…'}</span></div>`).join('')}</div>
        <p class="cs-msg">${v.round === 1 ? 'Everyone else: check your phone for your team\'s four keywords.' : 'Everyone else: study the other team\'s ledger. Can you spot their pattern?'}</p>`;
    } else if (v.phase === 'guess') {
      con = `<p class="cs-kick">Round ${v.round} of ${v.rounds} · ${NAME[t]}'s turn</p><h2 class="cs-h ${t}">${NAME[t]}'s clues from ${nameOf(c, v.teams[t].giver)}</h2>
        ${clueList(v)}
        <div class="cs-status">
          <div class="${v.locked[t] ? 'ok' : ''}"><span class="cs-tn ${t}">${NAME[t]}</span> decoding <b>${v.locked[t] ? '✓ Locked in' : 'Thinking…'}</b></div>
          <div class="${v.locked[o] ? 'ok' : ''}"><span class="cs-tn ${o}">${NAME[o]}</span> ${v.round < 2 ? 'just listens in round 1' : `intercepting <b>${v.locked[o] ? '✓ Locked in' : 'Thinking…'}</b>`}</div>
        </div>
        <p class="cs-msg">${NAME[t]}: which keyword does each clue point to? ${v.round < 2 ? '' : `${NAME[o]}: use ${NAME[t]}'s ledger to crack it.`}</p>`;
    } else if (v.phase === 'reveal') {
      const R = v.result;
      con = `<p class="cs-kick">Round ${v.round} of ${v.rounds} · reveal</p><h2 class="cs-h ${t}">${NAME[t]}'s code was ${codeBox(R.code)}</h2>
        ${clueList(v, true)}${resultLines(v)}
        <div class="kbtnrow"><button class="go big" data-hact="next">${t === 'b' ? 'Red\'s clues →' : v.last ? 'See who won →' : `Start round ${v.round + 1} →`}</button></div>`;
    } else if (v.phase === 'end') {
      const F = v.final || {};
      con = `<p class="cs-kick">Game over after ${plural(v.round, 'round')}</p><h2 class="cs-win ${F.w || ''}">${F.w ? `${NAME[F.w]} wins` : 'No winner'}</h2>
        <p class="cs-msg">${esc(F.why || '')}</p><p class="note">Both teams' keywords are now shown in the ledgers. Look back at how the clues lined up.</p>
        <div class="kbtnrow"><button class="go big" data-h="again">Play again</button></div>`;
    }
    return `<div class="cs-main">
      <section class="cs-ledgers">${ledger(v, 'b', c)}${ledger(v, 'r', c)}</section>
      <section class="cs-con ${v.phase === 'end' ? (v.final && v.final.w) || '' : t || ''}" aria-live="polite">${con}
        ${v.log.length ? `<details class="cs-logbox"><summary>What happened</summary><ul class="log">${v.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul></details>` : ''}</section>
    </div>`;
  },

  // ------------------------------------------------------------------ phone
  phone(v, me, c) {
    const t = me.team;
    if (!t) return `<div class="kwait"><p class="kbig">Watching</p><p>You're not on a team this game. Follow along on the big screen.</p></div>`;
    const o = other(t), T = v.teams[t], kw = me.kw || [];
    const top = `<div class="cs-ptop ${t}"><span>Team <b>${NAME[t]}</b></span><span>Round ${v.round}/${v.rounds}</span><span class="cs-ptok">${toks(T)}</span></div>`;
    const kwCard = `<div class="cs-pkw ${t}"><h3>Your team's keywords</h3><div class="cs-kwg">${kw.map((k, i) => `<div><i>${i + 1}</i>${esc(k)}</div>`).join('')}</div><p class="note">Keep these to your team. ${NAME[o]} can't see them.</p></div>`;
    // Open: the first team's ledger is shown outright (to study), the other one folds away.
    const fold = x => `<details class="kdetails cs-pled"><summary>${x === t ? 'Your' : `${NAME[x]}'s`} clue ledger</summary>${ledger(v, x, c, x === t ? kw : null, true)}</details>`;
    const ledgers = (open, first) => open
      ? `<div class="cs-pled"><h3>${first === t ? 'Your' : `${NAME[first]}'s`} clue ledger</h3>${ledger(v, first, c, first === t ? kw : null, true)}</div>${fold(other(first))}`
      : fold(first) + fold(other(first));
    const err = `<p class="cs-err" role="alert">${esc(me.err || '')}</p>`;
    let body = '';

    if (v.phase === 'clue') {
      if (me.giver && !me.sent) {
        body = `<h2 class="cs-ph">You're giving the clues</h2><p class="cs-lead">Your secret code</p><div class="cs-bigcode ${t}">${me.code.map(d => `<span>${d}</span>`).join('')}</div>
          <p>Give one clue for each digit, in this order. Your team must work out the code. ${v.round > 1 ? `${NAME[o]} is listening, so don't make it too obvious.` : ''}</p>
          <form class="cs-form" data-act="clues" data-keep>${me.code.map((d, i) => `<label class="cs-fl"><span><i class="cs-n ${t}">${d}</i>Clue ${i + 1} points to <b>${esc(kw[d - 1])}</b></span><input name="c${i + 1}" maxlength="32" autocomplete="off" autocapitalize="off" spellcheck="false" required placeholder="A word or short phrase"></label>`).join('')}
            <button class="go big wide">Send clues</button></form>${err}
          <p class="note">Don't use the keyword itself. Everyone sees your clues, and they stay in the ledger all game.</p>`;
      } else if (me.giver) {
        body = `<div class="kwait"><p class="kbig">Clues sent</p><p>${v.sent[o] ? 'Both teams are in.' : `Waiting for ${NAME[o]}'s clue giver, ${nameOf(c, v.teams[o].giver)}.`}</p></div>
          <div class="cs-pcard"><p class="cs-lead">Your code ${codeBox(fmt(me.code))}</p><ol class="cs-clues sm">${me.sent.map((w, i) => `<li><i class="cs-n ${t}">${me.code[i]}</i><span>${esc(w)}</span></li>`).join('')}</ol><p class="note">When your team decodes, stay poker faced. No hints.</p></div>`;
      } else {
        body = `<div class="kwait"><p class="kbig">${nameOf(c, T.giver)} is writing</p><p>${nameOf(c, T.giver)} is giving your team's clues this round. ${v.sent[t] ? 'They\'re in. ' : ''}Get ready to decode.</p></div>`;
      }
      return top + body + kwCard + ledgers(v.round > 1 && !(me.giver && !me.sent), o);
    }

    if (v.phase === 'guess') {
      const turnT = v.turn;
      if (me.role === 'giver') {
        body = `<h2 class="cs-ph">Your team is decoding</h2><p>Stay poker faced. No hints, no reactions.</p>
          <div class="cs-pcard"><p class="cs-lead">Your code ${codeBox(fmt(me.code))}</p><ol class="cs-clues sm">${v.clues.map((w, i) => `<li><i class="cs-n ${t}">${me.code[i]}</i><span>${esc(w)}</span></li>`).join('')}</ol>
          <p class="cs-st ${v.locked[t] ? 'ok' : ''}">${v.locked[t] ? '✓ Your team locked in.' : 'Your team is still thinking…'}</p></div>`;
        return top + body + kwCard + ledgers(false, t);
      }
      if (me.role === 'watch') {
        body = `<h2 class="cs-ph">${NAME[turnT]} is decoding</h2><p>Round 1: just listen. ${NAME[turnT]}'s clues go into their ledger so you can study them for later rounds.</p>${clueList(v)}`;
        return top + body + kwCard + ledgers(false, turnT);
      }
      const dec = me.role === 'decode', d = me.draft || [0, 0, 0], L = me.lock, sure = c.ui.sure === `${v.round}${turnT}`;
      const done = d.every(Boolean);
      if (L) {
        body = `<h2 class="cs-ph">${dec ? 'Decode locked in' : 'Intercept locked in'}</h2><div class="cs-pcard"><p class="cs-lead">${L.by ? `${nameOf(c, L.by)} locked in` : 'Locked in'} ${codeBox(fmt(L.code))}</p>${clueList(v)}</div>
          <p class="cs-st">${v.round < 2 || v.locked[o] ? 'Revealing…' : `Waiting for ${NAME[o]} to ${dec ? 'try their intercept' : 'decode'}.`}</p>`;
        return top + body + (dec ? kwCard : '') + ledgers(!dec, turnT);
      }
      body = `<h2 class="cs-ph">${dec ? `Decode ${nameOf(c, v.teams[t].giver)}'s clues` : `Intercept ${NAME[turnT]}'s code`}</h2>
        <p class="note">${dec ? 'Which keyword does each clue point to?' : `Match each clue to a number using ${NAME[turnT]}'s ledger below.`} Your team shares one answer: anyone can change it, anyone can lock it in.</p>
        <div class="cs-rows">${v.clues.map((w, i) => `<div class="cs-row"><div class="cs-rclue"><em>${i + 1}</em>${esc(w)}</div><div class="cs-digs">${[1, 2, 3, 4].map(n => `<button class="cs-dig ${t} ${d[i] === n ? 'on' : ''}" data-act="pick" data-i="${i}" data-n="${n}" aria-pressed="${d[i] === n}" aria-label="Clue ${i + 1} is ${n}"><b>${n}</b>${dec ? `<small>${esc(kw[n - 1])}</small>` : ''}</button>`).join('')}</div></div>`).join('')}</div>
        <div class="cs-lockrow"><span class="cs-code ${done ? '' : 'dim'}">${d.map(n => n || '?').join('-')}</span>
          ${done ? (sure ? `<button class="alt big" data-act="lock" data-code="${fmt(d)}" data-ui="sure" data-v="">Tap again to lock ${fmt(d)}</button>` : `<button class="go big" data-ui="sure" data-v="${v.round}${turnT}">Lock it in</button>`) : '<span class="note">Pick a number for each clue</span>'}
          ${d.some(Boolean) ? '<button data-act="clear">Clear</button>' : ''}</div>${err}`;
      return top + body + (dec ? kwCard + ledgers(false, turnT) : ledgers(true, turnT) + kwCard);
    }

    if (v.phase === 'reveal') {
      const R = v.result, mineTurn = R.t === t;
      body = `<h2 class="cs-ph">${NAME[R.t]}'s code was ${codeBox(R.code)}</h2>${clueList(v, true)}${resultLines(v)}
        <p class="cs-st">${mineTurn ? (R.ok ? 'Nice work.' : 'Ouch. Look at which clue tripped you up.') : R.early ? '' : R.stole ? 'Cracked it!' : 'Their ledger is growing. Keep reading it.'} Watch the big screen. ${R.t === 'b' ? 'Red\'s clues are next.' : v.last ? 'The result is next.' : `Round ${v.round + 1} is next.`}</p>`;
      return top + body + kwCard + ledgers(false, R.t);
    }

    // end
    const F = v.final || {};
    body = `<div class="kwait"><p class="kbig cs-win ${F.w || ''}">${F.w ? (F.w === t ? 'Your team wins!' : `${NAME[F.w]} wins`) : 'No winner'}</p><p>${esc(F.why || '')}</p></div>
      <div class="grid2">${['b', 'r'].map(x => `<div class="cs-pkw ${x}"><h3>${NAME[x]}'s keywords</h3><div class="cs-kwg">${(v.teams[x].kw || []).map((k, i) => `<div><i>${i + 1}</i>${esc(k)}</div>`).join('')}</div></div>`).join('')}</div>`;
    return top + body + ledgers(true, t);
  },

  css: `
:root{--cs-b:light-dark(#1f5fc9,#5d98f2);--cs-r:light-dark(#cc3326,#f06a5e);--cs-hl:#ffe066;--cs-mono:"Space Mono",ui-monospace,monospace}
.cs-main{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:18px;align-items:start}
@media(max-width:940px){.cs-main{grid-template-columns:minmax(0,1fr)}.cs-con{order:-1}}
.cs-ledgers{display:grid;gap:14px}
.cs-team{border-radius:14px;padding:12px 14px;border:2px solid var(--line)}
.cs-team.b{border-color:var(--cs-b)}.cs-team.r{border-color:var(--cs-r)}
.cs-thd{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;margin-bottom:10px}
.cs-thd h2{font-size:30px;margin:0;text-transform:uppercase;letter-spacing:.02em}
.cs-team.b h2{color:var(--cs-b)}.cs-team.r h2{color:var(--cs-r)}
.cs-mem{display:flex;flex-wrap:wrap;gap:5px;flex:1}
.cs-chip{--pc:var(--mut);font-size:15px;font-weight:700;padding:2px 10px;border-radius:99px;border:2px solid var(--pc);color:var(--ink)}
.cs-team.b .cs-chip{--pc:var(--cs-b)}.cs-team.r .cs-chip{--pc:var(--cs-r)}
.cs-chip.star{background:var(--pc);color:#fff}.cs-chip small{font-weight:600;opacity:.85}
.cs-chip.off{opacity:.45}
.cs-tok{display:flex;gap:14px;font-size:14px;color:var(--mut);margin-left:auto}
.cs-tk{display:inline-flex;align-items:center;gap:6px;white-space:nowrap}
.cs-pips{display:inline-flex;gap:4px}.cs-pips i{width:14px;height:14px;border-radius:50%;border:2px solid var(--mut)}
.cs-pips i.on{background:var(--ink);border-color:var(--ink)}
.cs-led{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.cs-col{background:var(--pan);border-radius:10px;padding:8px 10px;min-height:150px}
.cs-kw{display:flex;gap:8px;align-items:center;font:800 17px Inter,sans-serif;padding-bottom:6px;border-bottom:2px solid var(--line);margin-bottom:6px;min-height:38px}
.cs-kw i{font:600 22px Oswald,sans-serif;font-style:normal;width:30px;height:30px;border-radius:8px;display:grid;place-items:center;color:#fff;flex:none}
.cs-team.b .cs-kw i{background:var(--cs-b)}.cs-team.r .cs-kw i{background:var(--cs-r)}
.cs-kw span{overflow-wrap:anywhere;letter-spacing:.03em}
.cs-col ul{list-style:none;padding:0;margin:0;font:700 19px/1.5 var(--cs-mono);overflow-wrap:anywhere}
.cs-col li.new{background:var(--cs-hl);color:#111;border-radius:4px;padding:0 4px}
.cs-col li.none{color:var(--mut);font:13px Inter,sans-serif}
.cs-con{background:var(--pan);border-radius:14px;padding:18px 20px;border-top:8px solid var(--ink);position:sticky;top:76px}
.cs-con.b{border-top-color:var(--cs-b)}.cs-con.r{border-top-color:var(--cs-r)}
.cs-kick{font-weight:700;text-transform:uppercase;letter-spacing:.08em;font-size:14px;color:var(--mut);margin:0 0 4px}
.cs-h{font-size:clamp(28px,2.6vw,40px);margin:0 0 10px}
.cs-h.b,.cs-tn.b{color:var(--cs-b)}.cs-h.r,.cs-tn.r{color:var(--cs-r)}
.cs-tn{font:600 15px Oswald,sans-serif;text-transform:uppercase;letter-spacing:.06em}
.cs-givers{display:grid;gap:10px;margin:12px 0}
.cs-giver{display:grid;grid-template-columns:auto 1fr auto;gap:12px;align-items:center;background:var(--bg);border-radius:12px;padding:14px 16px;border-left:8px solid var(--line);font-size:22px}
.cs-giver.b{border-left-color:var(--cs-b)}.cs-giver.r{border-left-color:var(--cs-r)}
.cs-giver.b .cs-tn{color:var(--cs-b)}.cs-giver.r .cs-tn{color:var(--cs-r)}
.cs-giver .cs-tn{font-size:20px}
.cs-st{color:var(--mut);font-weight:600}.cs-st.ok{color:var(--ok)}
.cs-giver .cs-st{font-size:18px}
.cs-msg{font-size:19px;font-weight:500;margin:10px 0}
.cs-clues{list-style:none;padding:0;margin:10px 0;display:grid;gap:8px}
.cs-clues li{display:flex;gap:14px;align-items:center;background:var(--bg);border:1px solid var(--line);border-radius:12px;padding:10px 14px;font:700 clamp(24px,2.4vw,34px)/1.2 var(--cs-mono);overflow-wrap:anywhere}
.cs-clues li em{font:600 14px Inter,sans-serif;font-style:normal;color:var(--mut);width:52px;flex:none}
.cs-clues.sm li{font-size:20px;padding:8px 12px}
.cs-n{font:600 22px Oswald,sans-serif;font-style:normal;min-width:34px;height:34px;border-radius:8px;display:inline-grid;place-items:center;color:#fff;background:var(--ink);flex:none}
.cs-n.b{background:var(--cs-b)}.cs-n.r{background:var(--cs-r)}
.cs-code{font:700 1em var(--cs-mono);background:var(--cs-hl);color:#111;padding:0 .3em;border-radius:6px;white-space:nowrap}
.cs-code.sm{font-size:.95em}
.cs-code.dim{background:var(--line);color:var(--mut)}
.cs-status{display:grid;gap:8px;margin:12px 0;font-size:19px}
.cs-status>div{background:var(--bg);border-radius:10px;padding:10px 14px;display:flex;flex-wrap:wrap;gap:4px 10px;align-items:baseline}
.cs-status b{margin-left:auto}.cs-status .ok b{color:var(--ok)}
.cs-res{border-radius:10px;padding:10px 14px;margin:8px 0;font-weight:600;font-size:18px;background:var(--bg);border:1px solid var(--line)}
.cs-res.good{background:color-mix(in srgb,#2f9e44 18%,var(--bg))}.cs-res.bad{background:color-mix(in srgb,var(--cs-r) 20%,var(--bg))}
.cs-win{font-size:clamp(44px,5vw,72px);margin:4px 0 8px;text-transform:uppercase}
.cs-win.b{color:var(--cs-b)}.cs-win.r{color:var(--cs-r)}
.cs-logbox{margin-top:14px;font-size:14px}.cs-logbox summary{cursor:pointer;color:var(--mut);font-weight:600}
/* phone: the kit's own name chip takes the team colour too */
body:has(.cs-ptop.b) .kme .kp{background:#1f5fc9}body:has(.cs-ptop.r) .kme .kp{background:#cc3326}
.cs-ptop{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:center;justify-content:space-between;color:#fff;border-radius:12px;padding:8px 12px;margin-bottom:12px;font-size:14px}
.cs-ptop.b{background:#1f5fc9}.cs-ptop.r{background:#cc3326}
.cs-ptop b{font:600 20px Oswald,sans-serif;text-transform:uppercase;letter-spacing:.04em}
.cs-ptok{display:flex;gap:10px;font-size:12px}.cs-ptok .cs-pips i{width:11px;height:11px;border-color:#fff}.cs-ptok .cs-pips i.on{background:#fff}
.cs-ph{font-size:28px;margin:6px 0 6px}
.cs-lead{font-weight:700;margin:6px 0}
.cs-bigcode{display:flex;gap:10px;justify-content:center;margin:6px 0 12px}
.cs-bigcode span{width:72px;height:84px;border-radius:14px;background:var(--cs-hl);color:#111;display:grid;place-items:center;font:700 52px var(--cs-mono);box-shadow:0 5px 0 rgba(0,0,0,.18)}
.cs-form{display:grid;gap:12px;margin:12px 0}
.cs-fl{display:grid;gap:6px;font-size:15px}
.cs-fl>span{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.cs-fl .cs-n{min-width:30px;height:30px;font-size:19px}
.cs-fl input{font:700 18px var(--cs-mono)}
.cs-err{color:var(--bad);font-weight:700;margin:4px 0;min-height:0}.cs-err:empty{display:none}
.cs-pcard{background:var(--pan);border-radius:12px;padding:12px;margin:10px 0}
.cs-pkw{background:var(--pan);border-radius:12px;padding:12px;margin:14px 0;border-left:6px solid var(--line)}
.cs-pkw.b{border-left-color:var(--cs-b)}.cs-pkw.r{border-left-color:var(--cs-r)}
.cs-pkw h3{margin:0 0 8px}.cs-pkw .note{margin:8px 0 0}
.cs-kwg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.cs-kwg div{display:flex;gap:8px;align-items:center;background:var(--bg);border-radius:8px;padding:6px 8px;font-weight:800;letter-spacing:.03em;overflow-wrap:anywhere;font-size:15px}
.cs-kwg i{font:600 18px Oswald,sans-serif;font-style:normal;width:26px;height:26px;border-radius:6px;display:grid;place-items:center;color:#fff;background:var(--ink);flex:none}
.cs-pkw.b .cs-kwg i{background:var(--cs-b)}.cs-pkw.r .cs-kwg i{background:var(--cs-r)}
.cs-rows{display:grid;gap:12px;margin:12px 0}
.cs-row{background:var(--pan);border-radius:12px;padding:10px}
.cs-rclue{font:700 22px/1.2 var(--cs-mono);margin-bottom:8px;display:flex;gap:10px;align-items:center;overflow-wrap:anywhere}
.cs-rclue em{font:600 13px Inter,sans-serif;font-style:normal;color:var(--mut);background:var(--bg);border-radius:6px;padding:2px 7px;flex:none}
.cs-digs{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px}
.cs-dig{display:grid;gap:2px;padding:6px 2px;min-height:56px;align-content:center;text-align:center}
.cs-dig b{font:600 22px/1 Oswald,sans-serif}
.cs-dig small{font-size:10.5px;font-weight:700;letter-spacing:.02em;overflow-wrap:anywhere;line-height:1.1;opacity:.8}
.cs-dig.on.b{background:var(--cs-b);border-color:var(--cs-b);color:#fff}.cs-dig.on.r{background:var(--cs-r);border-color:var(--cs-r);color:#fff}
.cs-lockrow{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin:8px 0}
.cs-lockrow .cs-code{font-size:26px;padding:4px 10px}
.cs-lockrow .big{flex:1}
.cs-pled{margin-top:14px}.cs-pled .cs-team{margin-top:10px;padding:10px}
.cs-team.compact .cs-thd h2{font-size:22px}.cs-team.compact .cs-tok{font-size:12px;gap:8px}
.cs-team.compact .cs-led{grid-template-columns:repeat(2,minmax(0,1fr))}
.cs-team.compact .cs-col{min-height:70px}.cs-team.compact .cs-col ul{font-size:15px;font-weight:400}
.cs-team.compact .cs-kw{font-size:14px;min-height:32px}.cs-team.compact .cs-kw i{width:26px;height:26px;font-size:18px}
`,
};
