// node games/cipher-standup/sim.mjs — plays Cipher Standup headlessly and checks the rules and the secrets.
import game from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

const other = t => t === 'b' ? 'r' : 'b';
const fmt = c => c.join('-');
const wrong = c => [c[1], c[2], c[0]];

// Every secret a player's phone holds must stay out of the public view and off the other team's screens.
function check(h) {
  const S = h.S, over = S.phase === 'end';
  const out = h.render();
  const kw = { b: S.teams.b.kw, r: S.teams.r.kw };
  if (!over) {
    h.noLeak(pid => { const t = S.teams.b.ids.includes(pid) ? 'b' : 'r'; return kw[t] });
    for (const k of [...kw.b, ...kw.r]) assert.ok(!out.host.includes(k), `big screen shows keyword ${k}`);
    // A code is secret until its own reveal. (Guard the rare round where both codes match.)
    const R = S.phase === 'reveal' ? S.result : null, revealed = R ? [R.code, R.dec, R.icp] : [];
    const secret = [];
    for (const t of ['b', 'r']) {
      const open = S.phase === 'reveal' && (S.turn === t || S.turn === 'r');
      if (S.code[t] && !open && !revealed.includes(fmt(S.code[t]))) secret.push(fmt(S.code[t]));
    }
    h.noLeak(() => secret);
    // Drafts and locked answers stay with their team until the reveal.
    const pub = JSON.stringify(h.view());
    assert.ok(!pub.includes('"draft"') && !pub.includes('"lock"'), 'drafts stay private');
    // Clues are only public once that team's turn comes up.
    if (S.phase === 'clue' || (S.turn === 'b' && S.phase !== 'end')) {
      const hidden = S.phase === 'clue' ? ['b', 'r'] : ['r'];
      for (const t of hidden) for (const w of S.clues[t] || []) if (w !== '(no clue)') assert.ok(!pub.includes(JSON.stringify(w)), `clue ${w} shown early`);
    }
  } else {
    for (const k of [...kw.b, ...kw.r]) assert.ok(out.host.includes(k), `end screen reveals ${k}`);
    assert.ok(h.view().over);
  }
  for (const p of h.players) {
    const t = S.teams.b.ids.includes(p.id) ? 'b' : S.teams.r.ids.includes(p.id) ? 'r' : null; if (!t) continue;
    const m = JSON.stringify(h.mine(p.id));
    if (!over) for (const k of kw[other(t)]) { assert.ok(!m.includes(`"${k}"`), `${p.id} can see ${other(t)} keyword ${k}`); assert.ok(!out.phones[p.id].includes(k), `${p.id}'s phone shows ${k}`) }
    const mi = h.mine(p.id);
    if (S.giver[t] !== p.id) assert.equal(mi.code, undefined, `${p.id} is not the clue giver but sees the code`);
  }
  return out;
}

let n = 0;
const clue = () => 'word' + (++n);
function giveClues(h, t) { const g = h.S.giver[t]; h.act(g, { type: 'clues', c1: clue(), c2: clue(), c3: clue() }) }
function answer(h, t, pid, code, lock = true) {
  code.forEach((d, i) => h.act(pid, { type: 'pick', i: String(i), n: String(d) }));
  assert.deepEqual(h.S.draft[t], code, 'draft follows the picks');
  if (lock) h.act(pid, { type: 'lock', code: fmt(code) });
}
const decoder = (h, t) => h.S.teams[t].ids.find(id => id !== h.S.giver[t]);
// One half of a round: team t's clues are up. ok: they decode right. icp: 'right' | 'wrong' | null (other team).
function half(h, t, ok, icp) {
  assert.equal(h.S.phase, 'guess'); assert.equal(h.S.turn, t); check(h);
  const code = h.S.code[t], o = other(t);
  // The clue giver can't help decode.
  h.act(h.S.giver[t], { type: 'pick', i: '0', n: '1' }); assert.deepEqual(h.S.draft[t], [0, 0, 0], 'giver is benched');
  if (icp && h.S.round >= 2) answer(h, o, h.S.teams[o].ids[0], icp === 'right' ? code : wrong(code));
  check(h);
  answer(h, t, decoder(h, t), ok ? code : wrong(code));
  assert.equal(h.S.phase, 'reveal', 'all locks in: reveal at once'); check(h);
}
function round(h, b = {}, r = {}) {
  assert.equal(h.S.phase, 'clue'); check(h);
  giveClues(h, 'b'); assert.equal(h.S.phase, 'clue'); check(h);
  giveClues(h, 'r');
  half(h, 'b', b.ok !== false, b.icp ?? 'wrong');
  h.act('@host', { type: 'next' });
  half(h, 'r', r.ok !== false, r.icp ?? 'wrong');
  if (!h.S.final) { h.act('@host', { type: 'next' }); }
}
const tok = h => [h.S.teams.b.tok.i, h.S.teams.b.tok.m, h.S.teams.r.tok.i, h.S.teams.r.tok.m];

// 1. Blue wins by intercepting Red twice (5 players: 3 Blue, 2 Red).
{
  const h = harness(game, 5);
  assert.deepEqual(h.S.teams.b.ids, ['p1', 'p3', 'p5']); assert.deepEqual(h.S.teams.r.ids, ['p2', 'p4']);
  assert.equal(h.S.round, 1); assert.equal(h.S.giver.b, 'p1'); assert.equal(h.S.giver.r, 'p2');
  assert.ok(h.R.t, 'clue timer running');
  round(h);
  assert.deepEqual(tok(h), [0, 0, 0, 0], 'no intercepts in round 1');
  assert.equal(h.S.giver.b, 'p3', 'clue giver rotates'); assert.equal(h.S.giver.r, 'p4');
  round(h, { icp: 'wrong' }, { icp: 'right' });
  assert.deepEqual(tok(h), [1, 0, 0, 0]);
  // The ledger groups clues by keyword number.
  assert.equal(h.S.teams.b.hist.flat().length, 6);
  round(h, {}, { icp: 'right' });
  assert.deepEqual(tok(h), [2, 0, 0, 0]);
  assert.equal(h.S.final.w, 'b'); assert.match(h.S.final.why, /intercepted Red twice/);
  assert.ok(h.view().last); assert.ok(!h.view().over, 'reveal first');
  const html = check(h).host; assert.ok(html.includes('See who won'));
  h.act('@host', { type: 'next' });
  assert.equal(h.S.phase, 'end'); check(h);
  assert.ok(check(h).phones.p1.includes('Your team wins'));
  h.act('@host', { type: 'next' }); assert.equal(h.S.phase, 'end', 'nothing after the end');
}

// 2. Blue loses by mixing up its own code twice (4 players). Round-1 intercepts are ignored.
{
  const h = harness(game, 4, { seed: 7 });
  giveClues(h, 'b'); giveClues(h, 'r');
  h.act('p2', { type: 'pick', i: '0', n: String(h.S.code.b[0]) }); h.act('p2', { type: 'lock' });
  assert.deepEqual(h.S.draft.r, [0, 0, 0]); assert.equal(h.S.lock.r, null, 'no intercepting in round 1');
  answer(h, 'b', 'p3', wrong(h.S.code.b));
  assert.equal(h.S.phase, 'reveal'); assert.equal(h.S.teams.b.tok.m, 1); check(h);
  h.act('p1', { type: 'next' }); assert.equal(h.S.phase, 'reveal', 'only the big screen moves on');
  h.act('@host', { type: 'next' });
  half(h, 'r', true, null); h.act('@host', { type: 'next' });
  round(h, { ok: false, icp: 'wrong' }, { icp: 'wrong' });
  assert.deepEqual(tok(h), [0, 2, 0, 0]);
  assert.equal(h.S.final.w, 'r'); assert.match(h.S.final.why, /Blue mixed up their own code twice/);
  h.act('@host', { type: 'next' }); assert.equal(h.S.phase, 'end'); check(h);
}

// 3. Timeouts: no clues, an unlocked full answer, an empty answer, and reveals that move on by themselves.
{
  const h = harness(game, 6, { seed: 3 });
  giveClues(h, 'b'); check(h);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'guess');
  assert.deepEqual(h.S.clues.r, ['(no clue)', '(no clue)', '(no clue)'], 'red ran out of time');
  const redHist = () => h.S.teams.r.hist.flat().length;
  answer(h, 'b', decoder(h, 'b'), h.S.code.b, false); check(h);   // full answer, never locked
  assert.ok(h.expire()); assert.equal(h.S.phase, 'reveal');
  assert.equal(h.S.teams.b.tok.m, 0, 'a full answer on the pad counts when time runs out'); check(h);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'guess'); assert.equal(h.S.turn, 'r');
  h.act(decoder(h, 'r'), { type: 'pick', i: '0', n: '2' }); check(h);
  assert.ok(h.expire()); assert.equal(h.S.teams.r.tok.m, 1, 'no answer is a mix-up'); check(h);
  assert.equal(redHist(), 0, 'missing clues stay out of the ledger');
  assert.ok(h.expire()); assert.equal(h.S.round, 2); assert.equal(h.S.phase, 'clue');
  giveClues(h, 'b'); giveClues(h, 'r');
  // Red half-fills an intercept and runs out of time: no intercept.
  h.act('p2', { type: 'pick', i: '0', n: String(h.S.code.b[0]) });
  answer(h, 'b', decoder(h, 'b'), h.S.code.b);
  assert.equal(h.S.phase, 'guess', 'waiting on the intercept');
  assert.ok(h.expire()); assert.equal(h.S.teams.r.tok.i, 0); check(h);
  // Skip via the host menu while a reveal is up.
  h.R.t = null; game.skip(h.S, h.ctx()); assert.equal(h.S.turn, 'r'); assert.equal(h.S.phase, 'guess');
}

// 4. Round limit: a dead heat, and a win on intercepts minus mix-ups.
{
  const h = harness(game, 4, { opts: { rounds: 6 }, seed: 11 });
  for (let i = 0; i < 6; i++) round(h);
  assert.equal(h.S.round, 6); assert.equal(h.S.final.w, null); assert.match(h.S.final.why, /dead heat/);
  h.act('@host', { type: 'next' }); assert.equal(h.S.phase, 'end'); check(h);
  assert.ok(check(h).host.includes('No winner'));
}
{
  const h = harness(game, 4, { opts: { rounds: 6 }, seed: 12 });
  round(h); round(h, { icp: 'right' }); for (let i = 0; i < 4; i++) round(h);
  assert.deepEqual(tok(h), [0, 0, 1, 0]); assert.equal(h.S.final.w, 'r'); assert.match(h.S.final.why, /6 rounds played/);
  h.act('@host', { type: 'next' }); check(h);
}
// Both teams cross the line in the same round: the score decides.
{
  const h = harness(game, 4, { seed: 5 });
  round(h); round(h, { icp: 'right' }, { icp: 'right' });
  round(h, { ok: false, icp: 'right' }, { icp: 'right' });
  assert.deepEqual(tok(h), [2, 1, 2, 0]);
  assert.equal(h.S.final.w, 'r'); assert.match(h.S.final.why, /same round/);
}

// 5. Validation, keywords in clues, a changed answer, and players leaving.
{
  const h = harness(game, 6, { seed: 9 });
  const g = h.S.giver.b, kw = h.S.teams.b.kw;
  h.act('p3', { type: 'clues', c1: 'a', c2: 'b', c3: 'c' }); assert.equal(h.S.clues.b, null, 'only the clue giver sends clues');
  h.act(g, { type: 'clues', c1: 'x', c2: '  ', c3: 'z' }); assert.equal(h.S.clues.b, null); assert.ok(h.mine(g).err);
  h.act(g, { type: 'clues', c1: 'nice', c2: `big ${kw[2].toLowerCase()}s`, c3: 'z' }); assert.equal(h.S.clues.b, null, 'keyword in a clue');
  assert.match(h.mine(g).err, /Clue 2/); check(h);
  assert.ok(check(h).phones[g].includes('Clue 2 uses'));
  h.act(g, { type: 'clues', c1: '<b>bold</b>', c2: 'two', c3: 'three' }); assert.ok(h.S.clues.b); assert.equal(h.mine(g).err, '');
  // The Red clue giver drops out mid-clue: the next teammate takes over the same code.
  const rg = h.S.giver.r, code = h.S.code.r;
  game.leave(h.S, rg, h.ctx()); assert.notEqual(h.S.giver.r, rg); assert.deepEqual(h.mine(h.S.giver.r).code, code);
  giveClues(h, 'r'); assert.equal(h.S.phase, 'guess');
  const d = decoder(h, 'b');
  h.act(d, { type: 'pick', i: '0', n: '1' }); h.act(d, { type: 'pick', i: '1', n: '1' });
  assert.deepEqual(h.S.draft.b, [0, 1, 0], 'one number per clue');
  h.act(d, { type: 'pick', i: '1', n: '1' }); assert.deepEqual(h.S.draft.b, [0, 0, 0], 'tap again to clear');
  h.act(d, { type: 'lock' }); assert.equal(h.S.lock.b, null, "can't lock half an answer");
  answer(h, 'b', d, h.S.code.b, false);
  const mate = h.S.teams.b.ids.find(id => id !== d && id !== h.S.giver.b);
  h.act(mate, { type: 'lock', code: '9-9-9' }); assert.equal(h.S.lock.b, null, 'stale answer'); assert.ok(h.mine(mate).err);
  h.act(mate, { type: 'clear' }); assert.deepEqual(h.S.draft.b, [0, 0, 0]);
  answer(h, 'b', mate, h.S.code.b); check(h);
  assert.equal(h.S.phase, 'reveal'); assert.ok(check(h).host.includes('&lt;b&gt;bold'), 'clues are escaped');
  // Red loses another player: down to one, the game stops.
  const left = h.S.teams.r.ids[0];
  game.leave(h.S, left, h.ctx()); assert.equal(h.S.phase, 'end'); assert.equal(h.S.final.w, null); check(h);
}

// 6. Ten players, a full game to the round limit with expiring reveals.
{
  const h = harness(game, 10, { seed: 21 });
  assert.equal(h.S.teams.b.ids.length, 5); assert.equal(h.S.teams.r.ids.length, 5);
  const givers = new Set();
  for (let i = 0; i < 8 && !h.S.final; i++) {
    givers.add(h.S.giver.b); giveClues(h, 'b'); giveClues(h, 'r');
    half(h, 'b', true, 'wrong'); assert.ok(h.expire());
    half(h, 'r', true, 'wrong'); if (!h.S.final) assert.ok(h.expire());
  }
  assert.equal(givers.size, 5, 'everyone on Blue gives clues');
  assert.ok(h.S.final); assert.ok(h.expire()); assert.equal(h.S.phase, 'end'); check(h);
}
console.log('cipher-standup: all checks passed');
