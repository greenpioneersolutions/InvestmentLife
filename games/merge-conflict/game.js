// Merge Conflict: two teams, 25 keycaps, one-word clues. Never hit the Friday deploy to PROD.
// Rules run on the big screen (host). Only each team's Spymaster ever gets the key, on their own phone.
import { esc, shuffle, plural } from '../../shared/util.js';

// ---- word packs (one word each, 10 letters at most so they fit a phone keycap)
const ENG = `Branch Merge Commit Fork Tree Root Stack Queue Heap Cache Cookie Token Key Lock Thread Pipe Shell Bug Patch Release
Container Pod Cluster Node Cloud Bucket Python Ruby Rust Swift Java Kernel Port Socket Proxy Mouse Monitor Driver Mirror Hook
State Prop Render Jenkins Monorepo Pipeline Build Script Console Terminal Firewall Server Agent Prompt Model Lint Test Mock Flag Rollback
Array String Loop Class Object Lambda Pointer Index Table Query Schema Shard Replica Latency Ping Packet Router Switch Bridge Tunnel
Gateway Domain Host Daemon Zombie Process Signal Trap Panic Crash Dump Trace Debug Compile Binary Byte Hash Salt Seed Float
Null Echo Cron Sudo Helm Canary Staging Hotfix Sandbox Snapshot Backup Rebase Cherry Stash Blame Diff Tag Origin Remote Pull
Push Clone Crawler Bot Virus Worm Trojan Spam Captcha Password Vault Secret Cipher Session Header Payload Endpoint Webhook Stream Buffer
Batch Worker Timeout Retry Circuit Scale Pager Incident Outage Uptime Alert Metric Leaf Garbage Memory Leak Swap Disk Chip Core
Fan Battery Cable Keyboard Laptop Window Tab Cursor Scroll Click Paste Undo Refresh Reboot Version Beta Legacy Spaghetti Monolith Service
Mesh Matrix Vector Neuron Robot`;
const PD = `Pixel Grid Layout Font Frame Canvas Palette Shadow Border Margin Padding Modal Toggle Button Wireframe Persona Sticky Figma Spike Sprint
Story Epic Backlog Ticket Board Retro Roadmap Launch Feature Feedback Survey Interview Journey Funnel Churn Pivot Mockup Prototype Sketch Icon
Logo Brand Gradient Contrast Kerning Serif Bold Italic Bullet Banner Hero Card Badge Avatar Tooltip Dropdown Slider Checkbox Radio Toast
Drawer Carousel Accordion Hamburger Kebab Spinner Skeleton Swatch Ruler Lasso Pen Brush Eraser Layer Mask Blur Crop Zoom Flow Handoff
Spec Demo Pitch Deck Slide Goal Milestone Deadline Estimate Velocity Points Scope Lane Insight Heatmap Cohort Segment Pricing Trial Upsell
Unicorn Dogfood Moonshot`;
const OFFICE = `Standup Meeting Calendar Inbox Coffee Desk Lunch Offsite Huddle Agenda Minutes Mute Camera Headset Snack Kitchen Printer Stapler Whiteboard Marker
Elevator Parking Commute Hybrid Holiday Payroll Bonus Review Promotion Manager Intern Mentor Hackathon Pizza Swag Hoodie Lanyard Plant Chair Lamp
Wifi Reply Emoji Channel Status Sync Bandwidth Circle Vacation Birthday Cake Donut Fridge Couch Beanbag Gong Bell Trophy Award Water
Jargon Synergy Lobby Locker Rocket Ladder Bingo Karaoke`;
const words = s => [...new Set(s.split(/\s+/).filter(Boolean))];
export const PACKS = { eng: words(ENG), pd: words(PD), office: words(OFFICE) };
PACKS.all = [...new Set([...PACKS.eng, ...PACKS.pd, ...PACKS.office])];

const NAME = { b: 'Blue', r: 'Red' };
const other = t => t === 'b' ? 'r' : 'b';
const teamOf = (S, pid) => S.teams.b.includes(pid) ? 'b' : S.teams.r.includes(pid) ? 'r' : null;
const remain = (S, t) => S.key.filter((k, i) => k === t && S.rev[i] == null).length;
const numTxt = n => n === 99 ? '∞' : String(n);
const nameOf = (ctx, id) => (ctx.byId[id] || {}).name || 'Someone';

function log(S, t, m) { S.log.unshift({ t, m }); S.log.length = Math.min(S.log.length, 40) }

function deal(S, ctx) {
  const pool = PACKS[ctx.opts.pack] || PACKS.all;
  let fresh = pool.filter(w => !S.used.includes(w));
  if (fresh.length < 25) { S.used = []; fresh = pool }
  S.words = shuffle(fresh, ctx.rand).slice(0, 25);
  S.used.push(...S.words);
  S.first = S.boardNo === 0 ? (ctx.rand() < .5 ? 'b' : 'r') : other(S.first);
  S.key = shuffle([...Array(9).fill(S.first), ...Array(8).fill(other(S.first)), ...Array(7).fill('n'), 'x'], ctx.rand);
  S.rev = Array(25).fill(null);
  S.boardNo++; S.turn = S.first; S.turnNo++; S.stage = 'clue'; S.clue = null; S.guesses = 0;
  S.points = {}; S.err = {}; S.last = null; S.win = null; S.how = null; S.pm = '';
  log(S, S.first, `Board ${S.boardNo}. ${NAME[S.first]} goes first with 9 words to find. Spymasters: ${nameOf(ctx, S.spy.b)} (Blue) and ${nameOf(ctx, S.spy.r)} (Red).`);
  startClock(S, ctx);
}
function startClock(S, ctx) { if (ctx.opts.timer) ctx.timer(ctx.opts.timer); else ctx.stopTimer() }
function endTurn(S, ctx, why) {
  if (why) log(S, S.turn, why);
  S.turn = other(S.turn); S.turnNo++; S.stage = 'clue'; S.clue = null; S.guesses = 0; S.points = {}; S.err = {};
  startClock(S, ctx);
}
function finish(S, ctx, t, how) {
  S.stage = 'over'; S.win = t; S.how = how; S.scores[t]++; S.clue = null; S.points = {};
  ctx.stopTimer();
  log(S, t, how === 'x' ? `${NAME[t]} wins the board. ${NAME[other(t)]} deployed to PROD on a Friday.` : `${NAME[t]} found every word. Nice merge.`);
}
function reveal(S, ctx, i, pid) {
  const k = S.key[i], t = S.turn, w = S.words[i], who = nameOf(ctx, pid);
  S.rev[i] = pid; S.last = { i, k, by: pid, t }; S.points = {};
  if (k === 'x') { log(S, t, `${who} revealed ${w}: deployed to PROD on a Friday.`); finish(S, ctx, other(t), 'x') }
  else if (k === t) {
    log(S, t, `${who} revealed ${w}: correct.`);
    if (!remain(S, t)) finish(S, ctx, t, 'all');
    else if (S.guesses !== 99 && --S.guesses === 0) endTurn(S, ctx, 'Out of guesses.');
  } else if (k === 'n') { log(S, t, `${who} revealed ${w}: bystander. Turn over.`); endTurn(S, ctx) }
  else { log(S, t, `${who} revealed ${w}: that was ${NAME[k]}'s word.`); if (!remain(S, k)) finish(S, ctx, k, 'all'); else endTurn(S, ctx) }
}
const nextSpy = (S, t) => { const T = S.teams[t]; if (!T.length) return null; return T[(T.indexOf(S.spy[t]) + 1) % T.length] };

export default {
  id: 'merge-conflict',
  name: 'Merge Conflict',
  tagline: 'Give one word clues to find your team\'s keys. Never hit the Friday deploy to PROD.',
  players: '4 to 12 players', time: '15 min a board',
  min: 4, max: 12,
  lateJoin: true,
  theme: {
    bg: 'light-dark(#ffffff,#0f1215)', ink: 'light-dark(#15191e,#eef1f4)', mut: 'light-dark(#57616c,#9ea9b4)', pan: 'light-dark(#f2f4f6,#181c21)', line: 'light-dark(#d9dde2,#2c333b)',
    acc: 'var(--ink)', accInk: 'var(--bg)', acc2: '#d23b30', font: '"IBM Plex Sans Condensed","Arial Narrow",Inter,sans-serif',
  },
  rules: [
    'Two teams, Blue and Red. Each board, one player per team is the Spymaster and sees the secret key on their phone. Spymasters rotate every board.',
    'On your turn, your Spymaster types one word plus a number: how many keycaps on the board that word points to.',
    'Talk it over, tap a word on your phone, then press Reveal. A right word lets you keep going, up to the number plus one.',
    'A bystander or the other team\'s word ends your turn. You can also end it yourself.',
    'One keycap is the Friday deploy to PROD. Reveal it and your team loses the board on the spot.',
    'Find all your team\'s words first to win the board.',
  ],
  options: [
    { key: 'timer', label: 'Turn timer', choices: [[0, 'Off'], [90, '90 seconds'], [120, '2 minutes']], def: 0 },
    { key: 'pack', label: 'Word pack', choices: [['all', 'Everything'], ['eng', 'Engineering'], ['pd', 'Product and design'], ['office', 'Office life']], def: 'all' },
  ],

  setup(players, opts, ctx) {
    const teams = { b: [], r: [] };
    players.forEach((p, i) => teams[i % 2 ? 'r' : 'b'].push(p.id));
    const S = { teams, spy: { b: teams.b[0] || null, r: teams.r[0] || null }, scores: { b: 0, r: 0 }, boardNo: 0, turnNo: 0, used: [], log: [], first: 'b' };
    deal(S, { ...ctx, opts });
    return S;
  },

  act(S, pid, a, ctx) {
    const t = teamOf(S, pid), host = pid === '@host';
    const guesser = t && t === S.turn && S.spy[t] !== pid;
    if (a.type === 'clue') {
      if (S.stage !== 'clue' || !t || t !== S.turn || S.spy[t] !== pid) return;
      const w = String(a.w || '').trim(), n = a.n === 'inf' ? 99 : parseInt(a.n, 10);
      if (!w || /\s/.test(w)) { S.err[pid] = 'One word, no spaces.'; return }
      if (!/^[\p{L}\p{N}'’-]{1,24}$/u.test(w)) { S.err[pid] = 'Letters and numbers only, up to 24.'; return }
      if (S.words.some((x, i) => S.rev[i] == null && x.toLowerCase() === w.toLowerCase())) { S.err[pid] = 'That word is on the board. Pick another.'; return }
      if (!(n === 99 || (n >= 1 && n <= 9))) { S.err[pid] = 'Pick a number too.'; return }
      S.clue = { w: w.toUpperCase(), n, by: pid }; S.guesses = n === 99 ? 99 : n + 1; S.stage = 'guess'; S.points = {}; delete S.err[pid];
      log(S, t, `${nameOf(ctx, pid)} gave the clue ${S.clue.w} for ${numTxt(n)}.`);
      startClock(S, ctx);
    } else if (a.type === 'point') {
      if (S.stage !== 'guess' || !guesser) return;
      const i = parseInt(a.i, 10);
      if (i >= 0 && i < 25 && S.rev[i] == null) S.points[pid] = i; else delete S.points[pid];
    } else if (a.type === 'reveal') {
      if (S.stage !== 'guess' || !guesser) return;
      const i = parseInt(a.i, 10);
      if (!(i >= 0 && i < 25) || S.rev[i] != null) return;
      reveal(S, ctx, i, pid);
    } else if (a.type === 'pass') {
      if (S.stage === 'guess' && guesser) endTurn(S, ctx, `${nameOf(ctx, pid)} ended the turn.`);
      else if (host && (S.stage === 'guess' || S.stage === 'clue')) endTurn(S, ctx, 'The big screen ended the turn.');
    } else if (a.type === 'pm') {
      if (S.stage !== 'over' || S.how !== 'x' || pid !== S.spy[other(S.win)]) return;
      S.pm = String(a.text || '').trim().slice(0, 100);
    } else if (a.type === 'next') {
      if (S.stage !== 'over' || !host) return;
      for (const x of ['b', 'r']) S.spy[x] = nextSpy(S, x);
      deal(S, ctx);
    }
  },

  timeout(S, ctx) {
    if (S.stage === 'clue') endTurn(S, ctx, 'The clue clock ran out. Turn passes.');
    else if (S.stage === 'guess') endTurn(S, ctx, 'Time is up.');
  },
  skip(S, ctx) { if (S.stage === 'clue' || S.stage === 'guess') endTurn(S, ctx, 'The host skipped ahead.') },

  leave(S, pid, ctx) {
    const t = teamOf(S, pid); if (!t) return;
    const T = S.teams[t], idx = T.indexOf(pid);
    T.splice(idx, 1); delete S.points[pid]; delete S.err[pid];
    if (S.spy[t] === pid) {
      S.spy[t] = T.length ? T[idx % T.length] : null;
      if (S.spy[t]) log(S, t, `${nameOf(ctx, pid)} left. ${nameOf(ctx, S.spy[t])} is ${NAME[t]}'s Spymaster now.`);
    } else log(S, t, `${nameOf(ctx, pid)} left the game.`);
    if (T.length < 2) log(S, t, `${NAME[t]} has ${plural(T.length, 'player')}. Add someone or restart from the Host menu.`);
  },
  join(S, p, ctx) {
    const t = S.teams.b.length <= S.teams.r.length ? 'b' : 'r';
    S.teams[t].push(p.id);
    if (!S.spy[t]) S.spy[t] = p.id;
    log(S, t, `${p.name} joined ${NAME[t]}.`);
    return true;
  },

  view(S) {
    const over = S.stage === 'over';
    return {
      board: S.boardNo, turnNo: S.turnNo, stage: S.stage, turn: S.turn, first: S.first,
      cards: S.words.map((w, i) => { const c = { w }; if (S.rev[i] != null || over) c.k = S.key[i]; if (S.rev[i] != null) c.by = S.rev[i]; return c }),
      clue: S.clue, guesses: S.guesses, remain: { b: remain(S, 'b'), r: remain(S, 'r') },
      teams: S.teams, spy: S.spy, points: S.points, scores: S.scores, last: S.last,
      win: S.win, how: S.how, pm: S.pm, next: over ? { b: nextSpy(S, 'b'), r: nextSpy(S, 'r') } : null,
      log: S.log.slice(0, 14), over,
    };
  },
  mine(S, pid) {
    const t = teamOf(S, pid), spy = !!t && S.spy[t] === pid;
    return { spy, key: spy && S.stage !== 'over' ? S.key : null, err: S.err[pid] || '' };
  },

  // ---------------- big screen
  host(v, c) {
    const nm = id => esc((c.byId[id] || {}).name || '—');
    const t = v.turn, over = v.over;
    const turnLine = over
      ? `<h2 class="mc-${v.win}">${NAME[v.win]} wins board ${v.board}</h2>`
      : `<h2 class="mc-${t}">${NAME[t]} team's turn</h2>${v.clue ? `<span class="mc-chip">${esc(v.clue.w)} · ${numTxt(v.clue.n)}</span>` : `<span class="mut">Waiting for ${nm(v.spy[t])}, ${NAME[t]}'s Spymaster, to give a clue</span>`}`;
    const banner = over ? (v.how === 'x'
      ? `<div class="mc-banner mc-prod">${NAME[other(v.win)]} hit the Friday deploy to PROD. ${NAME[v.win]} wins. ${NAME[other(v.win)]}'s Spymaster owes the room a one-line postmortem.${v.pm ? `<q>${esc(v.pm)}</q><small>${nm(v.spy[other(v.win)])}, postmortem</small>` : ''}</div>`
      : `<div class="mc-banner mc-bg-${v.win}">${NAME[v.win]} found every word. Nice merge.</div>`) : '';
    const tiles = ['b', 'r'].map(x => `<div class="mc-tm mc-bg-${x} ${!over && x !== t ? 'dim' : ''}"><small>${NAME[x]} left</small><b>${v.remain[x]}</b></div>`).join('<span class="mut">vs</span>');
    let console_;
    if (over) console_ = `${banner}<p>Boards won: <b class="mc-b">Blue ${v.scores.b}</b> · <b class="mc-r">Red ${v.scores.r}</b></p>
      <p class="mut">Next board: Spymasters <b>${nm(v.next.b)}</b> (Blue) and <b>${nm(v.next.r)}</b> (Red). ${NAME[other(v.first)]} goes first.</p>
      <button class="go big wide" data-hact="next">Next board</button>`;
    else if (!v.clue) console_ = `<h3>${NAME[t]} Spymaster's clue</h3><p class="mc-big mut">Thinking…</p><p class="mut">${nm(v.spy[t])} is typing one word and a number on their phone. ${NAME[t]}, eyes on the board.</p>${lastLine(v, c)}
      <div class="kbtnrow"><button data-hact="pass">Skip ${NAME[t]}'s turn</button></div>`;
    else console_ = `<h3>${NAME[t]} is guessing</h3><div class="mc-cluebig mc-${t}">${esc(v.clue.w)} <span>${numTxt(v.clue.n)}</span></div>
      <div class="mc-left"><span>Guesses left</span><b>${v.guesses === 99 ? '∞' : v.guesses}</b></div>
      <p class="mut">Talk it through. Tap a word on your phone, then Reveal.</p>${pointLine(v, c)}${lastLine(v, c)}
      <div class="kbtnrow"><button data-hact="pass">End ${NAME[t]}'s turn</button></div>`;
    const roster = x => `<div><h4 class="mc-${x}">${NAME[x]} · won ${v.scores[x]}</h4><ul class="mc-roster">${v.teams[x].map(id => { const p = c.byId[id] || { name: '?', color: '#888' }; return `<li class="${p.on === false ? 'off' : ''}"><span class="dot" style="--pc:${p.color}"></span>${esc(p.name)}${v.spy[x] === id ? ' <span class="mc-spytag">Spymaster</span>' : ''}</li>` }).join('')}</ul></div>`;
    return `<div class="mc-host">
      <section>
        <div class="mc-turn">${turnLine}</div>
        ${plate(v, c, { mode: 'host' })}
        <div class="mc-legend"><span><i class="mc-bg-b"></i>Blue team</span><span><i class="mc-bg-r"></i>Red team</span><span><i class="mc-bg-n"></i>Bystander: ends the turn</span><span><i class="mc-bg-x"></i>Friday deploy to PROD: instant loss</span></div>
      </section>
      <aside class="mc-side">
        <div class="mc-score">${tiles}<div class="mc-board">Board <b>${v.board}</b></div></div>
        <div class="card mc-console">${console_}</div>
        <div class="card mc-teams">${roster('b')}${roster('r')}</div>
        <div class="card"><h3>Clue log</h3>${logHTML(v)}</div>
      </aside>
    </div>`;
  },

  // ---------------- phones
  phone(v, me, c) {
    const nm = id => esc((c.byId[id] || {}).name || '—');
    const t = v.teams.b.includes(c.pid) ? 'b' : v.teams.r.includes(c.pid) ? 'r' : null;
    if (!t) return `<div class="kwait"><p class="kbig">Watching</p><p>You're not on a team this board. Watch the big screen.</p></div>`;
    const spy = !!me.spy, myTurn = !v.over && v.turn === t;
    const bar = `<div class="mc-pbar mc-bg-${t}"><span><b>${NAME[t]}</b> · ${spy ? 'Spymaster' : 'Guesser'}</span><span class="mc-mini" aria-label="Words left: Blue ${v.remain.b}, Red ${v.remain.r}"><small>left</small><i class="mc-bg-b">${v.remain.b}</i><i class="mc-bg-r">${v.remain.r}</i></span></div>`;
    const selKey = 'sel' + v.turnNo, nKey = 'n' + v.turnNo;
    const sel = c.ui[selKey] !== undefined && c.ui[selKey] !== '' ? parseInt(c.ui[selKey], 10) : -1;
    const selOk = sel >= 0 && v.cards[sel] && !v.cards[sel].k;
    let top = '', below = '', mode = spy ? 'spy' : 'watch';

    if (v.over) {
      const won = v.win === t, loserSpy = v.spy[other(v.win)];
      top = `<div class="mc-pmsg ${v.how === 'x' ? 'mc-prod' : 'mc-bg-' + v.win}"><b>${won ? 'Your team wins!' : `${NAME[v.win]} wins this one.`}</b><span>${v.how === 'x' ? `${NAME[other(v.win)]} hit the Friday deploy to PROD.` : `${NAME[v.win]} found every word.`}</span></div>`;
      if (v.how === 'x' && c.pid === loserSpy && !v.pm) top += `<form data-act="pm" class="mc-pm"><label class="kfield">You owe the room a one-line postmortem<input name="text" maxlength="100" autocomplete="off" placeholder="Root cause: I said Pipeline for 2 and forgot PROD was on the board."></label><button class="go wide">Post it to the big screen</button></form>`;
      else if (v.pm) top += `<p class="mc-pmq">“${esc(v.pm)}”</p>`;
      below = `<p class="note mc-c">Full key shown. Boards won: Blue ${v.scores.b} · Red ${v.scores.r}. Next board: Spymasters ${nm(v.next.b)} and ${nm(v.next.r)}. The big screen starts it.</p>`;
      mode = 'over';
    } else if (spy) {
      const left = v.remain[t], prod = me.key ? v.cards[me.key.indexOf('x')] : null;
      const hint = `<p class="note mc-c">${plural(left, 'word')} of yours left${prod && !prod.k ? ` · avoid <b class="mc-avoid">${esc(prod.w)}</b>` : ''}. Rings show the key: only you and ${NAME[other(t)]}'s Spymaster see it.</p>`;
      if (myTurn && v.stage === 'clue') {
        const n = c.ui[nKey];
        top = `<div class="mc-pmsg"><b>Your turn to give a clue</b><span>One word, plus how many of your words it points to.</span></div>
          <form data-act="clue" class="mc-clue"><input name="w" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="send" placeholder="Clue word" aria-label="Clue word"><input type="hidden" name="n" value="${esc(n || '')}">
          <div class="mc-nums">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 'inf'].map(x => `<button type="button" data-ui="${nKey}" data-v="${x}" class="${String(x) === n ? 'on' : ''}" aria-label="${x === 'inf' ? 'Unlimited' : x}">${x === 'inf' ? '∞' : x}</button>`).join('')}</div>
          <button class="go big wide" ${n ? '' : 'disabled'}>${n ? `Give clue for ${n === 'inf' ? '∞' : n}` : 'Pick a number'}</button>
          ${me.err ? `<p class="mc-err">${esc(me.err)}</p>` : ''}</form>`;
      } else if (myTurn) top = `<div class="mc-pmsg"><b>${NAME[t]} is guessing ${esc(v.clue.w)} · ${numTxt(v.clue.n)}</b><span>Poker face. Dots show where your team is pointing.</span></div>`;
      else top = `<div class="mc-pmsg"><b>${NAME[other(t)]}'s turn</b><span>${v.clue ? `Clue ${esc(v.clue.w)} · ${numTxt(v.clue.n)}` : `${nm(v.spy[other(t)])} is thinking of a clue.`} Plan your next one.</span></div>`;
      below = hint;
    } else if (myTurn && v.stage === 'guess') {
      mode = 'guess';
      top = `<div class="mc-pmsg mc-bg-${t}"><b>Clue: ${esc(v.clue.w)} · ${numTxt(v.clue.n)}</b><span>${v.guesses === 99 ? 'Unlimited guesses' : `${plural(v.guesses, 'guess', 'guesses')} left`}. Tap a word, then Reveal.</span></div>`;
      below = `<div class="mc-acts"><button class="go big wide" data-act="reveal" data-i="${selOk ? sel : -1}" ${selOk ? '' : 'disabled'}>${selOk ? `Reveal ${esc(v.cards[sel].w)}` : 'Tap a word, then Reveal'}</button><button class="wide" data-act="pass">End our turn</button></div>`;
    } else if (myTurn) top = `<div class="mc-pmsg"><b>Your Spymaster is thinking</b><span>${nm(v.spy[t])} is typing a clue. Get ready to guess.</span></div>`;
    else top = `<div class="mc-pmsg"><b>${NAME[other(t)]}'s turn</b><span>${v.clue ? `Clue ${esc(v.clue.w)} · ${numTxt(v.clue.n)}. ${v.guesses === 99 ? 'Unlimited' : v.guesses} left.` : `${nm(v.spy[other(t)])} is thinking of a clue.`} Watch and plan.</span></div>`;

    return `<div class="mc-ph ${spy && !v.over ? 'mc-spyph' : ''}">${bar}${top}${plate(v, c, { mode, key: me.key, sel: selOk ? sel : -1, selKey })}${below}
      <details class="mc-plog"><summary>Clue log</summary>${logHTML(v)}</details></div>`;
  },

  css: `
.mc-b{color:#2369d1}.mc-r{color:#d23b30}
.mc-bg-b{background:#2369d1;color:#fff}.mc-bg-r{background:#d23b30;color:#fff}.mc-bg-n{background:#7d858e;color:#fff}.mc-bg-x{background:#050505;color:#ffc20e;outline:1px solid #ffc20e}
.mc-host{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(300px,1fr);gap:20px;align-items:start}
@media(max-width:900px){.mc-host{grid-template-columns:minmax(0,1fr)}}
.mc-turn{display:flex;flex-wrap:wrap;align-items:baseline;gap:6px 16px;margin-bottom:12px;min-height:40px}
.mc-turn h2{font-size:32px;margin:0}.mc-turn h2.mc-b{color:#2369d1}.mc-turn h2.mc-r{color:#d23b30}
.mc-chip{font:700 24px/1.1 var(--display);padding:6px 14px;border-radius:8px;background:var(--pan);letter-spacing:.02em}
.mc-banner{border-radius:12px;padding:14px 18px;margin-bottom:12px;font-weight:600;font-size:18px}
.mc-banner q{display:block;font:700 24px/1.2 var(--display);margin-top:8px}.mc-banner small{display:block;opacity:.8}
.mc-prod{background:#050505;color:#ffc20e}
.mc-plate{background:#1f2328;border-radius:18px;padding:clamp(8px,1.2vw,16px);display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:clamp(5px,.8vw,12px);box-shadow:inset 0 2px 0 #2d3238}
.mc-cap{position:relative;aspect-ratio:1.55;border:0;border-radius:clamp(6px,.8vw,12px);background:#f7f6f2;color:#1b1f24;padding:4px;min-height:0;display:flex;align-items:center;justify-content:center;text-align:center;font:700 clamp(12px,1.5vw,26px)/1.05 var(--display);text-transform:uppercase;letter-spacing:.01em;box-shadow:0 clamp(3px,.45vw,6px) 0 #c9c6bc;transition:transform .12s,box-shadow .12s,background .2s;overflow:hidden;word-break:keep-all}
.mc-cap.lg{font-size:clamp(11px,1.3vw,22px);letter-spacing:-.01em}
.mc-cap.xl{font-size:clamp(10px,1.15vw,20px);letter-spacing:-.02em}
button.mc-cap:hover:not(:disabled){border:0;transform:translateY(1px)}
button.mc-cap:active{transform:translateY(4px);box-shadow:0 1px 0 #c9c6bc}
.mc-cap.k-b{background:#d6e4fb;box-shadow:0 clamp(3px,.45vw,6px) 0 #c9c6bc,inset 0 0 0 4px #2369d1}
.mc-cap.k-r{background:#fadcd8;box-shadow:0 clamp(3px,.45vw,6px) 0 #c9c6bc,inset 0 0 0 4px #d23b30}
.mc-cap.k-n{background:#e9e7e1;box-shadow:0 clamp(3px,.45vw,6px) 0 #c9c6bc,inset 0 0 0 4px #a9b0b8}
.mc-cap.k-x{background:#1b1d20;color:#ffc20e;box-shadow:0 clamp(3px,.45vw,6px) 0 #000,inset 0 0 0 4px #ffc20e}
.mc-cap.v-b{background:#2369d1;color:#fff;box-shadow:0 2px 0 #174a96;transform:translateY(3px)}
.mc-cap.v-r{background:#d23b30;color:#fff;box-shadow:0 2px 0 #922920;transform:translateY(3px)}
.mc-cap.v-n{background:#7d858e;color:#eef0f2;box-shadow:0 2px 0 #565d65;transform:translateY(3px)}
.mc-cap.v-x{background:#050505;color:#ffc20e;box-shadow:0 2px 0 #000;transform:translateY(3px)}
.mc-cap.ov{opacity:.92}
.mc-cap.sel{outline:4px solid #ffc20e;outline-offset:1px;transform:translateY(-2px);z-index:1}
.mc-cap.pop{animation:mcpop .35s ease-out}@keyframes mcpop{from{transform:translateY(6px) scale(.94)}}
.mc-tag{position:absolute;top:4px;left:6px;font:700 10px/1 Inter,sans-serif;text-transform:none;opacity:.9}
.mc-pts{position:absolute;bottom:4px;right:4px;display:flex;gap:2px}
.mc-pts i{width:clamp(14px,1.4vw,22px);height:clamp(14px,1.4vw,22px);border-radius:50%;background:var(--pc);color:#fff;font:700 clamp(9px,.8vw,12px)/clamp(14px,1.4vw,22px) Inter,sans-serif;font-style:normal;text-align:center;box-shadow:0 0 0 2px #f7f6f2}
.mc-legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:14px;color:var(--mut);margin-top:12px}
.mc-legend i{display:inline-block;width:12px;height:12px;border-radius:3px;vertical-align:-1px;margin-right:6px}
.mc-side{display:grid;gap:12px}
.mc-score{display:flex;gap:10px;align-items:center}
.mc-tm{border-radius:12px;padding:6px 14px;text-align:center;min-width:92px}
.mc-tm small{display:block;font-size:12px;opacity:.9}.mc-tm b{font:700 36px/1 var(--display)}
.mc-tm.dim{opacity:.45}
.mc-board{margin-left:auto;color:var(--mut);font-size:14px}.mc-board b{font:700 28px/1 var(--display);color:var(--ink)}
.mc-console h3{font-size:22px}
.mc-cluebig{font:700 44px/1 var(--display);letter-spacing:.01em;margin:4px 0 8px;word-break:break-word}
.mc-cluebig span{display:inline-block;min-width:1.2em;text-align:center;border-radius:8px;padding:0 8px;color:#fff;background:#57616c}
.mc-cluebig.mc-b span{background:#2369d1}.mc-cluebig.mc-r span{background:#d23b30}
.mc-left{display:flex;align-items:baseline;gap:10px}.mc-left span{color:var(--mut);font-size:14px}.mc-left b{font:700 36px/1 var(--display);font-variant-numeric:tabular-nums}
.mc-big{font:700 30px/1.1 var(--display)}
.mc-last{font-weight:600;margin:6px 0 0}.mc-last b{text-transform:uppercase}
.mc-console .kbtnrow{margin-bottom:0}
.mc-teams{display:grid;grid-template-columns:1fr 1fr;gap:12px}
.mc-teams h4{margin:0 0 4px;font:700 18px/1.1 var(--display)}
.mc-roster{list-style:none;margin:0;padding:0;font-size:15px}.mc-roster li{padding:2px 0}.mc-roster li.off{opacity:.45}
.mc-spytag{font-size:11px;font-weight:700;background:var(--ink);color:var(--bg);border-radius:99px;padding:1px 7px;vertical-align:1px}
.mc-log{max-height:190px;overflow:auto;font-size:14px}
.mc-log .t{display:inline-block;font:700 11px/1 Inter,sans-serif;text-transform:uppercase;letter-spacing:.04em;color:#fff;border-radius:4px;padding:3px 5px;margin-right:6px;vertical-align:1px}.mc-log .t.mc-b{background:#2369d1}.mc-log .t.mc-r{background:#d23b30}
.mc-ph{display:grid;gap:10px}
.mc-pbar{display:flex;justify-content:space-between;align-items:center;border-radius:12px;padding:8px 14px;font-size:16px}
.mc-pbar b{font:700 20px/1 var(--display)}
.mc-mini{display:flex;gap:6px;align-items:center}.mc-mini small{font-size:12px;opacity:.85}.mc-mini i{font:700 18px/1 var(--display);font-style:normal;padding:4px 9px;border-radius:7px;box-shadow:0 0 0 2px rgba(255,255,255,.7)}
.mc-pmsg{display:grid;gap:2px;background:var(--pan);border-radius:12px;padding:10px 14px}
.mc-pmsg b{font:700 20px/1.15 var(--display)}.mc-pmsg span{font-size:15px}
.mc-pmsg.mc-bg-b{background:#2369d1;color:#fff}.mc-pmsg.mc-bg-r{background:#d23b30;color:#fff}.mc-pmsg.mc-prod{background:#050505;color:#ffc20e}
.mc-ph .mc-plate{padding:7px;gap:5px;border-radius:12px}
.mc-ph .mc-cap{aspect-ratio:1.12;font-size:12.5px;border-radius:7px;padding:2px;box-shadow:0 3px 0 #c9c6bc}
.mc-ph .mc-cap.lg{font-size:11px}.mc-ph .mc-cap.xl{font-size:9.5px;letter-spacing:-.02em}
.mc-ph .mc-cap.k-b{box-shadow:0 3px 0 #c9c6bc,inset 0 0 0 3px #2369d1}.mc-ph .mc-cap.k-r{box-shadow:0 3px 0 #c9c6bc,inset 0 0 0 3px #d23b30}
.mc-ph .mc-cap.k-n{box-shadow:0 3px 0 #c9c6bc,inset 0 0 0 3px #a9b0b8}.mc-ph .mc-cap.k-x{box-shadow:0 3px 0 #000,inset 0 0 0 3px #ffc20e}
.mc-ph .mc-cap.v-b,.mc-ph .mc-cap.v-r,.mc-ph .mc-cap.v-n,.mc-ph .mc-cap.v-x{transform:translateY(2px)}
.mc-spyph .mc-cap[class*=" v-"]{opacity:.38}
.mc-ph .mc-tag{top:2px;left:3px;font-size:8px}
.mc-ph .mc-pts{bottom:2px;right:2px}.mc-ph .mc-pts i{width:13px;height:13px;font-size:8px;line-height:13px;box-shadow:0 0 0 1.5px #f7f6f2}
.mc-clue{display:grid;gap:8px}
.mc-clue input[name=w]{text-transform:uppercase;font:700 22px var(--display);letter-spacing:.04em;min-height:52px}
.mc-nums{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:6px}
.mc-nums button{font:700 20px var(--display);padding:0}
.mc-err{color:var(--bad);font-weight:700;margin:0}
.mc-acts{display:grid;gap:8px}
.mc-avoid{background:#050505;color:#ffc20e;padding:0 6px;border-radius:4px;text-transform:uppercase}
.mc-c{text-align:center;margin:0}
.mc-pm{display:grid;gap:8px}
.mc-pmq{font:700 20px/1.2 var(--display);text-align:center;margin:0}
.mc-plog summary{cursor:pointer;font-weight:600;color:var(--mut)}
.mc-plog .mc-log{max-height:none}
`,
};

function pointLine(v, c) {
  const P = Object.entries(v.points || {}); if (!P.length) return '';
  return `<p class="mc-last">Pointing: ${P.map(([pid, i]) => `${esc((c.byId[pid] || {}).name || '?')} at <b>${esc(v.cards[i].w)}</b>`).join(', ')}</p>`;
}
function lastLine(v, c) {
  const L = v.last; if (!L) return '';
  const w = v.cards[L.i].w, who = esc((c.byId[L.by] || {}).name || 'Someone');
  const what = L.k === 'x' ? 'the Friday deploy to PROD' : L.k === 'n' ? 'a bystander' : L.k === L.t ? 'correct!' : `${NAME[L.k]}'s word`;
  return `<p class="mc-last">Last: ${who} revealed <b>${esc(w)}</b>, ${what}</p>`;
}
function logHTML(v) {
  return `<ul class="log mc-log">${v.log.map(l => `<li><span class="t mc-${l.t}">${NAME[l.t]}</span>${esc(l.m)}</li>`).join('') || '<li class="mut">No clues yet.</li>'}</ul>`;
}
// The keyboard plate. mode: host | spy | guess | watch | over
function plate(v, c, o) {
  const pts = {};
  for (const [pid, i] of Object.entries(v.points || {})) (pts[i] = pts[i] || []).push(pid);
  return `<div class="mc-plate" aria-label="Word board">${v.cards.map((card, i) => {
    const k = card.k || (o.key && o.key[i]), rev = card.by != null;
    let cls = 'mc-cap';
    if (rev) cls += ' v-' + card.k; else if (k) cls += ' k-' + k + (v.over ? ' ov' : '');
    if (card.w.length > 9) cls += ' xl'; else if (card.w.length > 7) cls += ' lg';
    if (v.last && v.last.i === i && rev) cls += ' pop';
    if (o.sel === i) cls += ' sel';
    const dots = !rev && pts[i] ? `<span class="mc-pts">${pts[i].map(pid => { const p = c.byId[pid] || { name: '?', color: '#888' }; return `<i style="--pc:${p.color}" title="${esc(p.name)}">${esc(p.name.slice(0, 1).toUpperCase())}</i>` }).join('')}</span>` : '';
    const lab = rev ? `${card.w}, revealed: ${card.k === 'x' ? 'PROD' : card.k === 'n' ? 'bystander' : NAME[card.k]}` : k ? `${card.w}, key: ${k === 'x' ? 'PROD' : k === 'n' ? 'bystander' : NAME[k]}` : card.w;
    const inner = `${rev && card.k === 'x' ? '<span class="mc-tag">PROD</span>' : ''}${esc(card.w)}${dots}`;
    if (o.mode === 'guess' && !rev) return `<button class="${cls}" data-ui="${o.selKey}" data-v="${o.sel === i ? '' : i}" data-act="point" data-i="${o.sel === i ? -1 : i}" aria-pressed="${o.sel === i}" aria-label="${esc(lab)}">${inner}</button>`;
    return `<div class="${cls}" role="img" aria-label="${esc(lab)}">${inner}</div>`;
  }).join('')}</div>`;
}
