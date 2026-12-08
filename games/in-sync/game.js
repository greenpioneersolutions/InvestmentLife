// In Sync: everyone plays their numbers onto one pile, low to high, without talking.
// Rules run on the big screen (host). Each phone only ever sees its own hand.
import { esc, shuffle, plural } from '../../shared/util.js';

const MAX_LIVES = 5;
const maxLevel = n => n <= 2 ? 12 : n === 3 ? 10 : 8;
const cardsLeft = S => Object.values(S.hands).reduce((s, h) => s + h.length, 0);

function deal(S, rnd) {
  const deck = shuffle(Array.from({ length: 100 }, (_, i) => i + 1), rnd);
  S.hands = Object.fromEntries(S.order.map(id => [id, deck.splice(0, S.level).sort((a, b) => a - b)]));
  S.top = 0; S.last = null; S.ready = {}; S.stage = 'ready';
}
function fresh(players, rnd) {
  const S = { level: 1, lives: 3, maxLevel: maxLevel(players.length), order: players.map(p => p.id), hands: {}, ready: {}, top: 0, last: null, stage: 'ready', log: [], best: 0 };
  deal(S, rnd); S.log.unshift('Level 1 dealt. Hands on the table when you are ready.');
  return S;
}
function allReady(S) { return S.order.every(id => S.ready[id] || !S.hands[id] || !S.hands[id].length) }
function startPlay(S) { S.stage = 'play'; S.log.unshift(`Level ${S.level}: quiet please.`) }
function finishIfClear(S) {
  if (S.stage !== 'play' || cardsLeft(S)) return;
  S.best = Math.max(S.best, S.level);
  if (S.level >= S.maxLevel) { S.stage = 'champ'; S.log.unshift(`Level ${S.level} cleared. That's the whole game. You're in sync!`) }
  else { S.stage = 'won'; S.log.unshift(`Level ${S.level} cleared.`) }
}

export default {
  id: 'in-sync',
  name: 'In Sync',
  tagline: 'Play your numbers low to high with no talking at all. Pure team intuition.',
  players: '2 to 8 players', time: '20 min',
  min: 2, max: 8,
  theme: { acc: '#0f5c56', acc2: '#ff6b57', font: 'Fraunces, Georgia, serif' },
  rules: [
    'Everyone gets secret cards from 1 to 100. Level 1 is one card each, level 2 is two, and so on.',
    'Together, play every card onto one pile in rising order. Your phone plays your lowest card.',
    'No talking, no signals. You just feel when it is your turn. A big gap means a long wait.',
    'Play while someone still holds a lower card and the team loses a life. Those lower cards are thrown away.',
    'Clearing levels 2 and 4 earns an extra life. Clear the last level to win.',
  ],
  options: [{ key: 'lives', label: 'Starting lives', choices: [[3, '3 lives'], [2, '2 lives (hard)'], [4, '4 lives (easy)']], def: 3 }],

  setup(players, opts, ctx) { const S = fresh(players, ctx.rand); S.lives = opts.lives || 3; return S },

  act(S, pid, a, ctx) {
    const name = id => (ctx.byId[id] || {}).name || 'Someone';
    if (a.type === 'ready' && S.stage === 'ready' && S.hands[pid]) {
      S.ready[pid] = true;
      if (allReady(S)) startPlay(S);
    } else if (a.type === 'go' && S.stage === 'ready' && pid === '@host') {
      startPlay(S);
    } else if (a.type === 'play' && S.stage === 'play') {
      const h = S.hands[pid]; if (!h || !h.length) return;
      const n = h.shift();
      S.top = n;
      const lost = [];
      for (const id of S.order) { const hh = S.hands[id]; while (hh && hh.length && hh[0] < n) lost.push([id, hh.shift()]) }
      S.last = { pid, n, bad: lost.length > 0, lost };
      if (lost.length) {
        S.lives--;
        S.log.unshift(`${name(pid)} played ${n} too early. ${lost.map(([id, c]) => `${name(id)} had ${c}`).join(', ')}. Lost a life.`);
        if (S.lives <= 0) { S.stage = 'lost'; S.best = Math.max(S.best, S.level - 1); S.log.unshift(`Out of lives on level ${S.level}.`); return }
      } else S.log.unshift(`${name(pid)} played ${n}.`);
      finishIfClear(S);
    } else if (a.type === 'next' && S.stage === 'won') {
      S.level++;
      if ((S.level === 3 || S.level === 5) && S.lives < MAX_LIVES) { S.lives++; S.log.unshift('Extra life for clearing that level.') }
      deal(S, ctx.rand); S.log.unshift(`Level ${S.level} dealt.`);
    } else if (a.type === 'again' && (S.stage === 'lost' || S.stage === 'champ')) {
      const lives = ctx.opts.lives || 3;
      Object.assign(S, fresh(S.order.map(id => ({ id })), ctx.rand), { lives });
    }
    S.log.length = Math.min(S.log.length, 30);
  },

  leave(S, pid) {
    S.order = S.order.filter(id => id !== pid); delete S.hands[pid]; delete S.ready[pid];
    if (S.stage === 'ready' && allReady(S) && S.order.length) startPlay(S);
    finishIfClear(S);
  },

  view(S) {
    return {
      level: S.level, lives: S.lives, maxLevel: S.maxLevel, stage: S.stage, top: S.top, last: S.last, best: S.best,
      counts: Object.fromEntries(S.order.map(id => [id, (S.hands[id] || []).length])), ready: S.order.filter(id => S.ready[id]), order: S.order,
      left: cardsLeft(S), log: S.log.slice(0, 12), over: S.stage === 'lost' || S.stage === 'champ',
    };
  },
  mine(S, pid) { return { hand: S.hands[pid] || [] } },

  host(v, c) {
    const nm = id => c.byId[id] ? `<span class="who" style="--pc:${c.byId[id].color}">${esc(c.byId[id].name)}</span>` : 'Someone';
    const hearts = '♥'.repeat(Math.max(0, v.lives)) + '♡'.repeat(Math.max(0, MAX_LIVES - Math.max(v.lives, 0)));
    const msg = {
      ready: `Level ${v.level}. Everyone tap <b>Ready</b> on your phone when the room is quiet.`,
      play: v.last && v.last.bad ? 'Ouch. Lower cards were still out there.' : 'Silence. Play your lowest card when it feels right.',
      won: `Level ${v.level} clear! Anyone can deal the next level.`,
      lost: `Out of lives. You cleared ${plural(v.best, 'level')}.`,
      champ: `All ${v.maxLevel} levels cleared. Perfectly in sync.`,
    }[v.stage];
    return `<div class="is-table">
      <div class="is-hud"><span>Level <b>${v.level}</b><small> of ${v.maxLevel}</small></span><span>Lives <span class="is-hearts">${hearts}</span></span><span>Cards left <b>${v.left}</b></span></div>
      <div class="is-mates">${v.order.map(id => { const p = c.byId[id] || { name: '?', color: '#888' }; return `<div class="is-mate ${p.on === false ? 'off' : ''}" style="--pc:${p.color}"><div class="is-nm">${esc(p.name)}${v.stage === 'ready' ? (v.ready.includes(id) ? ' <span class="is-ok">✓ ready</span>' : '') : ''}</div><div class="is-backs">${'<span class="is-back"></span>'.repeat(v.counts[id] || 0) || '<span class="is-done">done</span>'}</div></div>` }).join('')}</div>
      <div class="is-pile">${v.last ? `<div class="is-card ${v.last.bad ? 'bad' : ''}" style="animation-delay:0s">${v.last.n}</div><div class="is-who">${nm(v.last.pid)} played it${v.last.bad ? ` · thrown away: ${v.last.lost.map(([, n]) => n).join(', ')}` : ''}</div>` : `<div class="is-card empty">Merge queue</div>`}</div>
      <p class="is-msg ${v.last && v.last.bad && v.stage === 'play' ? 'bad' : ''}">${msg}</p>
      ${v.stage === 'ready' ? `<div class="kbtnrow" style="justify-content:center"><button data-hact="go">Start without waiting</button></div>` : ''}
      ${v.stage === 'won' ? `<div class="kbtnrow" style="justify-content:center"><button class="go big" data-hact="next">Deal level ${v.level + 1}</button></div>` : ''}
      ${v.over ? `<div class="kbtnrow" style="justify-content:center"><button class="go big" data-hact="again">Play again</button></div>` : ''}
    </div>
    <div class="card" style="margin-top:16px"><h3>What happened</h3><ul class="log">${v.log.map(l => `<li>${esc(l)}</li>`).join('')}</ul></div>`;
  },

  phone(v, me, c) {
    const hand = me.hand || [];
    const hearts = '♥'.repeat(Math.max(0, v.lives));
    const top = `<div class="is-phud"><span>Level <b>${v.level}</b></span><span class="is-hearts">${hearts}</span><span>Pile <b>${v.top || '–'}</b></span></div>`;
    if (v.stage === 'ready') {
      const ready = v.ready.includes(c.pid), waiting = v.order.filter(id => !v.ready.includes(id) && v.counts[id]).map(id => esc((c.byId[id] || {}).name || '?'));
      return `${top}<p class="mut" style="text-align:center">Your cards. Keep them to yourself.</p><div class="is-hand">${hand.map(n => `<div class="is-hcard">${n}</div>`).join('')}</div>
        ${ready ? `<p style="text-align:center"><b>Ready.</b> Waiting for ${waiting.join(', ') || 'everyone'}.</p>` : `<button class="go big wide" data-act="ready">Ready</button><p class="note" style="text-align:center">Tap when the room is quiet and you're focused.</p>`}`;
    }
    if (v.stage === 'play') {
      const bad = v.last && v.last.bad;
      return `${top}${v.last ? `<p class="is-plast ${bad ? 'bad' : ''}">${esc((c.byId[v.last.pid] || {}).name || 'Someone')} played <b>${v.last.n}</b>${bad ? '. Too early, lost a life.' : ''}</p>` : '<p class="is-plast">Nothing played yet.</p>'}
        ${hand.length ? `<button class="is-play" data-act="play" aria-label="Play ${hand[0]}"><small>Tap to play</small>${hand[0]}</button>${hand.length > 1 ? `<p class="mut" style="text-align:center">Then: ${hand.slice(1).join(', ')}</p>` : ''}` : '<p class="is-empty">Your hand is empty. Watch the others.</p>'}
        <p class="note" style="text-align:center">No talking. The gap from ${v.top || 0} tells you how long to wait.</p>`;
    }
    if (v.stage === 'won') return `${top}<div class="kwait"><p class="kbig">Level clear!</p><p>Take a breath. Next is level ${v.level + 1}.</p></div><button class="go big wide" data-act="next">Deal level ${v.level + 1}</button>`;
    return `${top}<div class="kwait"><p class="kbig">${v.stage === 'champ' ? 'You won!' : 'Out of lives'}</p><p>${v.stage === 'champ' ? `All ${v.maxLevel} levels cleared.` : `The team cleared ${plural(v.best, 'level')}.`}</p></div><button class="go big wide" data-act="again">Play again</button>`;
  },

  css: `
.is-table{background:radial-gradient(ellipse at 50% 40%,#0f5c56,#0b4743);border-radius:24px;padding:20px;color:#eaf6f4;display:grid;gap:18px;box-shadow:inset 0 0 0 6px #0a3b37}
.is-hud{display:flex;flex-wrap:wrap;gap:8px 28px;justify-content:space-between;font-size:18px}
.is-hud b{font:800 30px Fraunces,serif;margin-left:6px}.is-hud small{opacity:.7}
.is-hearts{letter-spacing:4px;color:#ff6b57;font-size:24px}
.is-mates{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.is-mate{background:rgba(0,0,0,.2);border-radius:14px;padding:10px;text-align:center;border-top:5px solid var(--pc)}
.is-mate.off{opacity:.5}
.is-nm{font-weight:700;font-size:18px}.is-ok{color:#9ef0c4;font-size:14px}
.is-backs{display:flex;justify-content:center;gap:4px;margin-top:6px;min-height:42px;flex-wrap:wrap}
.is-back{width:28px;height:40px;border-radius:5px;background:repeating-linear-gradient(45deg,#e9f5f3 0 4px,#c9e4df 4px 8px);border:2px solid #fff}
.is-done{opacity:.7;font-size:14px;align-self:center}
.is-pile{display:grid;place-items:center;min-height:240px;gap:10px}
.is-card{width:160px;height:224px;border-radius:16px;background:#fbfaf7;color:#123;display:grid;place-items:center;font:800 88px Fraunces,serif;box-shadow:0 10px 0 rgba(0,0,0,.25);animation:isdrop .3s ease-out}
.is-card.empty{background:transparent;border:3px dashed rgba(255,255,255,.4);color:rgba(255,255,255,.6);font:600 18px Inter,sans-serif;box-shadow:none;animation:none}
.is-card.bad{outline:8px solid #ff6b57}
@keyframes isdrop{from{transform:translateY(-30px) rotate(-6deg);opacity:.3}}
.is-who{font-size:18px}.is-who .who{color:#fff;background:var(--pc);padding:1px 8px;border-radius:6px}
.is-msg{text-align:center;font-weight:600;font-size:22px;margin:0}.is-msg.bad{color:#ffb3a8}
.is-phud{display:flex;justify-content:space-between;align-items:center;background:#0f5c56;color:#eaf6f4;border-radius:12px;padding:8px 14px;margin-bottom:12px}
.is-phud b{font:800 22px Fraunces,serif}
.is-hand{display:flex;justify-content:center;gap:10px;flex-wrap:wrap;margin:10px 0 16px}
.is-hcard{width:84px;height:120px;border-radius:12px;background:#fbfaf7;color:#123;font:800 40px Fraunces,serif;display:grid;place-items:center;box-shadow:0 6px 0 rgba(0,0,0,.25);border:1px solid var(--line)}
.is-play{display:grid;gap:4px;width:100%;min-height:220px;border-radius:20px;background:#fbfaf7;color:#123;font:800 96px/1 Fraunces,serif;border:4px solid #0f5c56;box-shadow:0 8px 0 #0b4743;margin:8px 0}
.is-play small{font:600 15px Inter,sans-serif;color:#0f5c56}
.is-play:active{transform:translateY(4px);box-shadow:0 4px 0 #0b4743}
.is-plast{text-align:center;font-size:18px}.is-plast.bad{color:var(--bad);font-weight:700}
.is-empty{text-align:center;font-size:18px;padding:40px 0}
`,
};
