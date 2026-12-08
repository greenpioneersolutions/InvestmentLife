// node games/runway/sim.mjs — plays Runway headlessly and checks the rules, timeouts and secrets.
import game from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

const seen = new Set();               // coverage across all games
const mark = x => seen.add(x);
let rs = 7; const rnd = () => { rs = (rs * 48271) % 2147483647; return rs / 2147483647 };

// Which answer fixes the incident (tried on a copy of the state).
function rightAnswer(h, pid) {
  const cash = h.S.co[pid].cash;
  for (let j = 0; j < 4; j++) { const cp = JSON.parse(JSON.stringify(h.S)); game.act(cp, pid, { type: 'answer', n: String(j) }, h.ctx()); if (cp.co[pid].cash === cash) return j }
  throw new Error('no right answer');
}

// The public view must not change when we swap who the Short Seller is, or shuffle who voted what.
function secretsSafe(h) {
  const S = h.S; if (S.phase === 'end') return;
  const base = JSON.stringify(h.view());
  const ss = S.ss, other = S.order.find(id => id !== ss);
  if (other) { S.ss = other; assert.equal(JSON.stringify(h.view()), base, 'view depends on who the Short Seller is'); S.ss = ss }
  const short = JSON.stringify(S.short);
  S.short = { target: S.order[0], book: 999, notes: ['x'], rumor: S.short.rumor, rumorUsed: S.short.rumorUsed, rumorHit: S.short.rumorHit };
  assert.equal(JSON.stringify(h.view()), base, 'view shows the short book or target'); S.short = JSON.parse(short);
  const p = S.cur;
  if (p && p.stage !== 'result') {
    const saved = JSON.stringify(p.votes), ids = Object.keys(p.votes);
    for (const id of ids) p.votes[id] = p.kind === 'acquire' || p.kind === 'steal' ? (p.votes[id] === 'a' ? 'd' : 'a') : (p.votes[id] % 5) + 1;
    assert.equal(JSON.stringify(h.view()), base, 'view shows sealed votes'); p.votes = JSON.parse(saved);
  }
  h.noLeak(pid => [pid === S.ss ? S.short.notes : [], S.cur && S.cur.votes[pid] != null && S.cur.stage !== 'result' ? { [pid]: S.cur.votes[pid] } : []].flat());
}
function step(h) {
  const out = h.render(); secretsSafe(h);
  // Only the Short Seller's phone mentions a short book.
  for (const id of h.S.order) if (h.S.phase !== 'end') assert.equal(out.phones[id].includes('Short book'), false, 'short book shown on a closed phone');
  return out;
}

// One player's move in the sprint. script(h, pid, c) may force cards before the move.
function sprintMove(h, pid, script) {
  const S = h.S, c = S.co[pid];
  if (script) script(h, pid, c);
  const me = h.mine(pid);
  if (c.step === 'market') { h.act(pid, { type: 'flip' }); mark('mkt:' + S.co[pid].flip.t); return }
  if (c.step === 'incident') {
    const m = me.inc; assert.ok(m && m.o.length === 4);
    const cash = c.cash, r = rightAnswer(h, pid), n = rnd() < 0.5 ? r : (r + 1) % 4;
    h.act(pid, { type: 'answer', n: String(n) });
    mark(c.cash === cash ? 'incident:solved' : 'incident:failed'); return;
  }
  if (c.step === 'opp') {
    const cards = me.cards;
    if (cards[0].fast) {
      const ok = cards.find(x => x.ok);
      if (ok) { h.act(pid, { type: 'ft', i: String(ok.idx) }); mark('fast:' + ok.k) }
      else if (S.full && c.debt) { h.act(pid, { type: 'refactor' }); mark('refactor') }
      else h.act(pid, { type: 'pass' });
      return;
    }
    if (S.full && c.debt >= 2 && rnd() < 0.5) { h.act(pid, { type: 'refactor' }); mark('refactor'); return }
    const buy = cards.find(x => x.canBuy), ship = cards.find(x => x.canShip);
    const r = rnd();
    if (buy && (r < 0.6 || me.free)) { h.act(pid, { type: 'buy', i: String(buy.idx) }); mark('buy:' + buy.tier); if (me.free) mark('free') }
    else if (ship && r < 0.85) { h.act(pid, { type: 'ship', i: String(ship.idx) }); mark('ship') }
    else { h.act(pid, { type: 'pass' }); mark('pass') }
    return;
  }
  if (c.step === 'pick') { const t = me.targets[0]; h.act(pid, { type: 'target', to: t.to, fid: String(t.fid) }); return }
  if (c.step === 'partner') { h.act(pid, { type: 'partner', to: me.partners[0] }); return }
  if (c.step === 'line') { h.act(pid, { type: 'line', line: `${c.pend.name} for <b>${c.name}</b>, it just works` }); return }
}

function playSprint(h, script, { timeoutSome = false } = {}) {
  const S = h.S; assert.equal(S.phase, 'sprint');
  let guard = 0;
  while (S.phase === 'sprint' && guard++ < 500) {
    const todo = S.order.filter(id => S.co[id].step !== 'done');
    if (timeoutSome && todo.length <= 2) {
      // Leave the last two mid-move and let the sprint clock run out.
      h.advance(10_000); step(h);
      assert.ok(h.expire(), 'sprint timer running'); mark('timeout:sprint'); break;
    }
    sprintMove(h, todo[0], script); step(h);
  }
  assert.notEqual(S.phase, 'sprint');
}
function playPitches(h, { expireTalk = false } = {}) {
  const S = h.S; let guard = 0;
  while (S.phase === 'pitch' && guard++ < 300) {
    const p = S.cur; assert.ok(p, 'a pitch is up');
    const po = p.kind === 'acquire' || p.kind === 'steal';
    mark('pitch:' + p.kind);
    if (p.stage === 'talk') {
      // Pitchers can't vote, the Board can (while they talk), help ticks on the Accessibility Pass.
      h.act(p.pid, { type: 'vote', n: '5' }); assert.equal(p.votes[p.pid], undefined, 'pitcher cannot vote');
      const half = p.board.slice(0, Math.ceil(p.board.length / 2));
      for (const id of half) h.act(id, { type: 'vote', n: po ? (rnd() < 0.5 ? 'a' : 'd') : String(1 + Math.floor(rnd() * 5)) });
      h.act(half[0], { type: 'vote', n: '9' });                // ignored
      if (p.acc) { for (const id of p.board) h.act(id, { type: 'help', on: '1' }); mark('help') }
      step(h);
      if (expireTalk || rnd() < 0.3) { assert.ok(h.expire()); mark('timeout:talk') } else h.act(p.with || p.pid, { type: 'done' });
      step(h);
    } else if (p.stage === 'vote') {
      const rest = p.board.filter(id => p.votes[id] == null);
      if (rest.length > 1 && rnd() < 0.3) { h.act(rest[0], { type: 'vote', n: po ? 'a' : '2' }); step(h); assert.ok(h.expire()); mark('timeout:vote') }
      else for (const id of rest) h.act(id, { type: 'vote', n: po ? 'a' : String(1 + Math.floor(rnd() * 5)) });
      step(h);
    } else {
      assert.ok(p.res); if (p.res.po) mark(p.res.won ? 'po:won' : 'po:defended'); else mark('rated:' + p.res.r);
      if (p.res.notes.some(n => n.includes('rumor'))) mark('rumor:hit');
      if (rnd() < 0.5) { assert.ok(h.expire()); mark('timeout:result') } else h.act('@host', { type: 'next' });
      step(h);
    }
  }
}
function playPayday(h) {
  const S = h.S; assert.equal(S.phase, 'payday');
  if (S.stage === 'debt') {
    for (const id of S.order) if (S.co[id].debt && S.co[id].cash >= 10 && rnd() < 0.6) { const d = S.co[id].debt; h.act(id, { type: 'paydebt' }); assert.equal(S.co[id].debt, d - 1); mark('paydebt') }
    step(h);
    if (rnd() < 0.5) { assert.ok(h.expire()); mark('timeout:debt') } else for (const id of S.order) h.act(id, { type: 'ready' });
  }
  assert.equal(S.stage, 'paid'); mark('payday'); if (S.pay.some(r => r.bridge)) mark('bridge');
  step(h);
  if (rnd() < 0.5) h.expire(); else h.act('@host', { type: 'next' });
  step(h);
}
function playFunding(h) {
  const S = h.S; assert.equal(S.phase, 'funding'); step(h);
  const before = Object.fromEntries(S.order.map(id => [id, S.co[id].cash]));
  S.order.forEach((id, j) => h.act(id, { type: 'fund', o: String(j % 3) }));
  assert.equal(S.stage, 'locked'); mark('funding');
  S.order.forEach((id, j) => assert.equal(S.co[id].cash - before[id], [0, 25, 50][j % 3]));
  S.order.forEach((id, j) => assert.equal(S.co[id].eq, [0, 10, 20][j % 3]));
  step(h); h.act('@host', { type: 'next' }); step(h);
}
function playEnd(h, catchThem) {
  const S = h.S; assert.equal(S.phase, 'accuse'); step(h);
  const ss = S.ss, scape = S.order.find(id => id !== ss);
  for (const id of S.order) h.act(id, { type: 'accuse', to: id });            // self-votes ignored
  assert.equal(Object.keys(S.accuse).length, 0);
  // With more than 3 players one stays silent and the vote closes on the clock.
  const quiet = S.order.length > 3 ? S.order.find(id => id !== ss && id !== scape) : null;
  for (const id of S.order) if (id !== quiet) h.act(id, { type: 'accuse', to: catchThem ? (id === ss ? scape : ss) : (id === scape ? S.order.find(x => x !== scape) : scape) });
  step(h);
  if (quiet) { assert.equal(S.phase, 'accuse'); assert.ok(h.expire()); mark('timeout:accuse') }
  assert.equal(S.phase, 'end'); assert.ok(h.view().over);
  const f = h.view().final; assert.equal(f.ss, ss); assert.equal(f.caught, catchThem); mark(catchThem ? 'ss:caught' : 'ss:escaped');
  const ssRow = f.rows.find(r => r.pid === ss); assert.equal(ssRow.book, catchThem ? 0 : S.short.book);
  for (const r of f.rows) if (r.pid !== ss) assert.equal(r.named, S.accuse[r.pid] === ss);
  assert.ok(f.winners.length >= 1 && f.rows[0].fin >= f.rows[f.rows.length - 1].fin);
  const out = step(h); assert.ok(out.host.includes('THE SHORT SELLER'));
}

// ---------------------------------------------------------------- full game, n players, with scripted cards
const MKTI = {}; const FASTI = {};
{ // index market cards by type through a throwaway game
  const h = harness(game, 3); const S = h.S; S.phase = 'sprint';
  for (let i = 0; ; i++) {
    const c = S.co.p1; Object.assign(c, { step: 'market', debt: 0, flip: null }); S.decks.mkt = [i];
    try { game.act(S, 'p1', { type: 'flip' }, h.ctx()) } catch (e) { break }
    if (!c.flip) break; (MKTI[c.flip.t] ||= []).push(i);
  }
}
function playFull(n, catchThem) {
  const h = harness(game, n, { seed: n * 11 }); const S = h.S;
  assert.equal(S.phase, 'intro'); assert.equal(S.total, 4); assert.ok(S.order.includes(S.ss));
  step(h);
  // Everyone gets a startup, all different.
  assert.equal(new Set(Object.values(S.co).map(c => c.name)).size, n);
  // Invalid moves are ignored.
  h.act('p1', { type: 'flip' }); h.act('p1', { type: 'vote', n: '5' }); h.act('zz', { type: 'ready' }); h.act('@host', { type: 'next' });
  assert.equal(S.phase, 'intro');
  for (const p of h.players.slice(0, -1)) h.act(p.id, { type: 'ready' });
  step(h); assert.equal(S.phase, 'intro');
  if (n === 3) { assert.ok(h.expire()); mark('timeout:intro') } else h.act(h.players[n - 1].id, { type: 'ready' });
  assert.equal(S.phase, 'sprint'); assert.equal(S.sprint, 1);
  const ss = S.ss, rivals = S.order.filter(id => id !== ss);
  // Only the Short Seller can short, only rivals, only during a sprint.
  h.act(rivals[0], { type: 'short', to: rivals[1] }); assert.equal(S.short.target, null);
  h.act(ss, { type: 'short', to: ss }); assert.equal(S.short.target, null);
  h.act(ss, { type: 'short', to: rivals[0] }); assert.equal(S.short.target, rivals[0]);
  h.act(ss, { type: 'rumor', to: rivals[0] }); assert.equal(S.short.rumor, rivals[0]); h.act(ss, { type: 'rumor', to: rivals[1] }); assert.equal(S.short.rumor, rivals[0], 'one rumor per game');
  assert.ok(h.render().phones[ss].includes('Short book') === false, 'role box closed by default');
  // Sprint 1: force one of each market card type; the shorted rival gets an incident and fails it.
  const others = S.order.filter(id => id !== rivals[0]);
  const force = { [rivals[0]]: MKTI.incident[0], [others[0]]: MKTI.doodad[6], [others[1]]: MKTI.lucky[4] };
  playSprint(h, (h, pid, c) => {
    if (c.step === 'market' && force[pid] != null) S.decks.mkt.push(force[pid]);
    if (c.step === 'incident' && pid === rivals[0]) { const b = S.short.book; h.act(pid, { type: 'answer', n: String((rightAnswer(h, pid) + 1) % 4) }); assert.equal(S.short.book, b + 10, 'short paid on a failed incident'); mark('incident:failed') }
  });
  assert.ok(S.co[others[0]].debt >= 1 || S.co[others[0]].step === 'done');
  playPitches(h); playPayday(h);
  // Sprint 2: someone ends up broke for a Bridge Loan, and an incident times out on the clock.
  assert.equal(S.sprint, 2);
  h.act(ss, { type: 'short', to: rivals[1] });
  const broke = rivals[1];
  S.co[broke].debt = Math.max(1, S.co[broke].debt);           // so payday waits for the debt step
  playSprint(h, (h, pid, c) => {
    if (pid === broke && c.step === 'opp') h.act(pid, { type: 'pass' });
    if (pid === S.order[0] && c.step === 'market') { S.decks.mkt.push(MKTI.incident[1]); h.act(pid, { type: 'flip' }); assert.equal(c.step, 'incident'); const until = c.inc.until; h.advance((h.ctx().left() - until) * 1000); assert.equal(c.step, 'opp', 'incident clock ran out'); mark('timeout:incident') }
  }, { timeoutSome: true });
  S.co[broke].cash = 2; S.co[broke].feats = []; S.co[broke].adj = 0;
  playPitches(h, { expireTalk: true });
  assert.equal(S.phase, 'payday'); assert.equal(S.stage, 'debt');
  const bookB = S.short.book; S.co[broke].cash = 2;
  playPayday(h);
  assert.ok(S.co[broke].debt >= 2 && S.short.book >= bookB + 20, 'bridge loan pays the short');
  // Funding round after sprint 2.
  playFunding(h);
  assert.equal(S.sprint, 3); assert.equal(S.phase, 'sprint');
  // Sprint 3: everyone is on the Fast Track; deal each player a different Fast Track card.
  const kinds = ['enterprise', 'acquire', 'ipo', 'intl', 'star', 'platform', 'partner', 'steal'];
  for (const id of S.order) { const c = S.co[id]; c.esc = true; c.cash = Math.max(c.cash, 60) }
  // Enterprise needs two features rated 4+; make sure targets exist for acquire/steal.
  const e0 = S.order[0]; S.co[e0].feats.push({ id: 900, name: 'Test A', r: 4, mrr: 16 }, { id: 901, name: 'Test B', r: 5, mrr: 20 });
  for (const id of S.order) if (id !== e0) S.co[id].feats.push({ id: 910 + S.order.indexOf(id), name: 'Widget ' + id, r: 3, mrr: 12 });
  const dealt = new Set();
  playSprint(h, (h, pid, c) => {
    if (c.step === 'opp' && c.drawKind === 'fast' && !dealt.has(pid)) {
      dealt.add(pid); const j = S.order.indexOf(pid);
      c.draw = n >= 8 ? [FASTI[kinds[j]], FASTI[kinds[j]]] : [FASTI[kinds[j % 8]], FASTI[kinds[(j + 4) % 8]]];
    }
  });
  playPitches(h); playPayday(h);
  // Sprint 4 (last), then the accusation and reveal.
  assert.equal(S.sprint, 4);
  playSprint(h); playPitches(h); playPayday(h);
  playEnd(h, catchThem);
  return h;
}
// Fast Track indexes
{ const h = harness(game, 3); const S = h.S; S.phase = 'sprint'; S.full = true; const c = S.co.p1;
  for (let i = 0; i < 8; i++) { c.step = 'opp'; c.drawKind = 'fast'; c.draw = [i, i]; const me = h.mine('p1'); FASTI[me.cards[0].k] = i } }
assert.equal(Object.keys(FASTI).length, 8);
assert.ok(MKTI.incident.length >= 10 && MKTI.doodad.length >= 8 && MKTI.lucky.length >= 5, 'card lists');

playFull(3, true);
playFull(8, false);
playFull(5, true);

// ---------------------------------------------------------------- lite game: 3 sprints, no Fast Track, no Funding Round
{
  const h = harness(game, 4, { opts: { mode: 'lite', pitch: 45 }, seed: 3 }); const S = h.S;
  assert.equal(S.total, 3); assert.equal(S.pitchLen, 45);
  h.act('@host', { type: 'go' }); assert.equal(S.phase, 'sprint');
  for (let s = 1; s <= 3; s++) {
    for (const id of S.order) S.co[id].esc = true;          // even airborne, Lite never deals Fast Track
    playSprint(h, (h, pid, c) => { if (c.step === 'opp') { assert.equal(c.drawKind, 'opp'); c.debt = 1; assert.ok(!step(h).phones[pid].includes('Refactor'), 'no refactor in Lite'); c.debt = 0 } });
    playPitches(h); playPayday(h);
  }
  assert.equal(S.phase, 'accuse', 'lite skips the funding round'); mark('lite');
  playEnd(h, false);
}

// ---------------------------------------------------------------- pitch rules in detail
{
  const h = harness(game, 4, { seed: 5 }); const S = h.S; const ctx = h.ctx;
  h.act('@host', { type: 'go' });
  const [a, b, c, d] = S.order;
  // a buys a Big Bet and gets rated low by everyone: earns $0.
  S.decks.mkt.push(MKTI.doodad[0]); h.act(a, { type: 'flip' });
  S.co[a].draw = [18, 0]; S.co[a].cash = 100;              // 18 = AI Assistant (Big Bet)
  h.act(a, { type: 'buy', i: '0' }); assert.equal(S.co[a].cash, 60); assert.equal(S.co[a].step, 'line');
  h.act(a, { type: 'line', line: '' });
  // b ships a Small fast: half price plus Debt.
  S.decks.mkt.push(MKTI.lucky[0]); h.act(b, { type: 'flip' }); S.co[b].draw = [6, 0];      // Accessibility Pass
  const cb = S.co[b].cash; h.act(b, { type: 'ship', i: '0' }); assert.equal(S.co[b].cash, cb - 5); assert.equal(S.co[b].debt, 1);
  h.act(b, { type: 'line', line: 'Screen reader support so blind gardeners can borrow a mower' });
  // c can't afford anything; buying is refused.
  S.decks.mkt.push(MKTI.doodad[0]); h.act(c, { type: 'flip' }); S.co[c].cash = 3; S.co[c].draw = [10, 11];
  h.act(c, { type: 'buy', i: '0' }); h.act(c, { type: 'ship', i: '1' }); assert.equal(S.co[c].step, 'opp'); assert.equal(S.co[c].cash, 3);
  h.act(c, { type: 'pass' });
  // d rumor target (d is not the SS necessarily: plant the rumor as the SS on b)
  const ss = S.ss; if (ss !== b) h.act(ss, { type: 'rumor', to: b });
  S.decks.mkt.push(MKTI.doodad[0]); h.act(d, { type: 'flip' }); h.act(d, { type: 'pass' });
  assert.equal(S.phase, 'pitch'); assert.equal(S.pn, 2);
  // queue order rotates with the sprint; sprint 1 starts at seat 0
  assert.equal(S.cur.pid, a);
  for (const id of S.cur.board) h.act(id, { type: 'vote', n: '2' });
  h.act(a, { type: 'done' }); assert.equal(S.cur.stage, 'result', 'everyone voted during the talk: straight to the result');
  assert.equal(S.cur.res.r, 2); assert.equal(S.co[a].feats.at(-1).mrr, 0, 'Big Bet rated 2 earns $0'); assert.ok(S.cur.res.flop);
  assert.deepEqual(h.view().cur.res.tally, [0, 3, 0, 0, 0]);
  h.act('@host', { type: 'next' });
  assert.equal(S.cur.pid, b); assert.ok(S.cur.acc);
  for (const id of S.cur.board) { h.act(id, { type: 'vote', n: '4' }); h.act(id, { type: 'help', on: '1' }) }
  h.act(b, { type: 'done' });
  const exp = 4 + 1 - (ss !== b ? 1 : 0);
  assert.equal(S.cur.res.r, exp, 'help +1, rumor −1'); assert.equal(S.co[b].feats.at(-1).mrr, exp * 2);
  if (ss !== b) { assert.equal(S.short.rumor, null); assert.equal(S.short.rumorHit, b) }
  step(h);
  h.act('@host', { type: 'next' }); assert.equal(S.phase, 'payday');
  assert.equal(S.stage, 'debt', 'b holds Debt, so payday waits');
  h.act(b, { type: 'paydebt' }); assert.equal(S.co[b].debt, 0); h.act(b, { type: 'paydebt' }); assert.equal(S.co[b].debt, 0);
  h.act(b, { type: 'ready' }); assert.equal(S.stage, 'paid');
  mark('rules');
}

// ---------------------------------------------------------------- players leaving mid-game
{
  const h = harness(game, 4, { seed: 9 }); const S = h.S;
  h.act('@host', { type: 'go' });
  const [a, b, c, d] = S.order;
  for (const id of [a, b, c]) { S.decks.mkt.push(MKTI.doodad[0]); h.act(id, { type: 'flip' }); S.co[id].draw = [0, 1]; h.act(id, { type: 'buy', i: '0' }); h.act(id, { type: 'line', line: 'hi' }) }
  S.decks.mkt.push(MKTI.doodad[0]); h.act(d, { type: 'flip' });
  game.leave(S, d, h.ctx()); h.players.splice(3, 1);
  assert.equal(S.phase, 'pitch', 'the last one leaving ends the sprint');
  assert.equal(S.cur.pid, a);
  game.leave(S, a, h.ctx()); h.players.splice(0, 1);
  assert.equal(S.cur.pid, b, 'pitcher left: next pitch'); assert.deepEqual(S.cur.board, [c]);
  h.act(b, { type: 'done' }); h.act(c, { type: 'vote', n: '5' }); assert.equal(S.cur.stage, 'result');
  step(h);
  game.leave(S, S.ss === b ? c : b, h.ctx());
  mark('leave');
}

// ---------------------------------------------------------------- coverage
const need = ['mkt:doodad', 'mkt:lucky', 'mkt:incident', 'incident:solved', 'incident:failed', 'timeout:incident', 'buy:Small', 'buy:Core', 'buy:Big Bet', 'ship', 'pass', 'free', 'refactor',
  ...['enterprise', 'acquire', 'ipo', 'intl', 'star', 'platform', 'partner', 'steal'].map(x => 'fast:' + x),
  'pitch:feat', 'pitch:enterprise', 'pitch:intl', 'pitch:ipo', 'pitch:partner', 'pitch:acquire', 'pitch:steal', 'help', 'rumor:hit',
  'payday', 'paydebt', 'bridge', 'funding', 'ss:caught', 'ss:escaped', 'lite', 'rules', 'leave',
  'timeout:intro', 'timeout:sprint', 'timeout:talk', 'timeout:vote', 'timeout:result', 'timeout:debt', 'timeout:accuse'];
const missing = need.filter(x => !seen.has(x));
assert.deepEqual(missing, [], 'not covered: ' + missing.join(', '));
console.log(`runway: all checks passed (${seen.size} things covered)`);
