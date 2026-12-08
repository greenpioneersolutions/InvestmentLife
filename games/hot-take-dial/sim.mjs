// node games/hot-take-dial/sim.mjs — plays Hot Take Dial headlessly and checks the rules.
import game, { scoreFor } from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

const other = t => t === 'a' ? 'b' : 'a';
// The hot spot must stay off the big screen and off every phone but the DJ's until the reveal.
function secretSafe(h) {
  const S = h.S, out = h.render();
  if (!['clue', 'dial', 'call'].includes(S.phase)) return out;
  const v = h.view();
  assert.ok(!('target' in v) && !('res' in v), 'no hot spot in the public view');
  h.noLeak(pid => pid === S.dj ? [h.mine(pid), { target: S.target }] : []);
  for (const p of h.players) {
    const m = h.mine(p.id);
    if (p.id === S.dj) assert.equal(m.target, S.target, 'the DJ sees the hot spot');
    else assert.ok(!('target' in m), `${p.id} must not see the hot spot`);
  }
  assert.ok(!out.host.includes('htd-zones'), 'big screen draws no scoring zones before the reveal');
  for (const [pid, html] of Object.entries(out.phones)) assert.equal(html.includes('htd-zones'), pid === S.dj, `${pid} zones only on the DJ phone`);
  return out;
}
// One full turn. aim: where the guessers put the needle relative to the hot spot. call: the other team's vote.
function turn(h, { aim = 0, call = null, expireDial = false } = {}) {
  const S = h.S;
  assert.equal(S.phase, 'clue'); secretSafe(h);
  const dj = S.dj, t = S.team, mem = S.teams[t], guessers = mem.filter(id => id !== dj), opp = S.teams[other(t)];
  // Invalid moves are ignored.
  h.act(guessers[0], { type: 'clue', text: 'nope' }); assert.equal(S.phase, 'clue');
  h.act(dj, { type: 'clue', text: '   ' }); assert.equal(S.phase, 'clue');
  h.act(dj, { type: 'clue', text: '  A demo  where it actually works  ' });
  assert.equal(S.phase, 'dial'); assert.equal(S.clue, 'A demo where it actually works'); secretSafe(h);
  assert.equal(h.R.t.total, 90000, 'dial timer');
  const goal = Math.max(0, Math.min(180, S.target + aim));
  h.act(dj, { type: 'dial', value: '0' }); assert.equal(S.needle, 90, 'the DJ cannot touch the dial');
  if (opp[0]) { h.act(opp[0], { type: 'dial', value: '0' }); assert.equal(S.needle, 90, 'the other team cannot touch the dial') }
  h.act(guessers[0], { type: 'dial', value: '12' }); assert.equal(S.needle, 12); h.render();
  h.act(guessers[guessers.length - 1], { type: 'dial', value: String(goal) }); assert.equal(S.needle, goal, 'last mover wins');
  h.act(guessers[0], { type: 'dial', value: 'abc' }); assert.equal(S.needle, goal);
  secretSafe(h);
  if (expireDial) h.expire(); else h.act(guessers[0], { type: 'lock' });
  if (S.mode === 'teams') {
    assert.equal(S.phase, 'call'); secretSafe(h);
    h.act(guessers[0], { type: 'call', side: 'L' }); assert.deepEqual(S.votes, {}, 'only the other team calls');
    if (call) { for (const id of opp) { h.act(id, { type: 'call', side: call === 'L' ? 'R' : 'L' }); if (S.phase === 'call') h.act(id, { type: 'call', side: call }) } }
    if (S.phase === 'call') h.expire();
  }
  assert.ok(['reveal', 'over'].includes(S.phase)); h.render();
  assert.equal(h.view().target, S.target, 'hot spot public at the reveal');
  return S.res;
}

// Scoring bands from the demo.
assert.equal(scoreFor(90, 90), 4); assert.equal(scoreFor(94, 90), 4); assert.equal(scoreFor(95, 90), 3);
assert.equal(scoreFor(78, 90), 3); assert.equal(scoreFor(77, 90), 2); assert.equal(scoreFor(110, 90), 2); assert.equal(scoreFor(111, 90), 0);

// Teams: six players play to a winner. Team A always hits, Team B is always close.
{
  const h = harness(game, 6);
  assert.equal(h.S.mode, 'teams'); assert.deepEqual(h.S.teams, { a: ['p1', 'p3', 'p5'], b: ['p2', 'p4', 'p6'] });
  assert.equal(h.S.team, 'a'); assert.equal(h.S.dj, 'p1'); assert.equal(h.R.t.total, 60000, 'clue timer');
  // Swap the card once.
  const c0 = h.S.card.join(); h.act('p1', { type: 'swap' }); assert.notEqual(h.S.card.join(), c0); h.act('p1', { type: 'swap' }); assert.equal(h.S.swaps, 0);
  const djs = [];
  let guard = 0;
  while (h.S.phase !== 'over' && guard++ < 40) {
    djs.push(h.S.dj);
    const before = { ...h.S.score }, t = h.S.team;
    // Both teams land within 12 (3 points). Team B calls correctly on A's turns; Team A calls wrong on B's.
    const res = turn(h, { aim: t === 'a' ? -6 : 10, call: 'R' });
    assert.equal(res.pts, 3);
    assert.equal(h.S.score[t], before[t] + res.pts);
    if (t === 'a') { assert.ok(res.bonus, 'right call earns a bonus'); assert.equal(h.S.score.b, before.b + 1) }
    else { assert.ok(!res.bonus, 'wrong call, no bonus'); assert.equal(h.S.score.a, before.a) }
    if (h.S.phase === 'reveal') {
      const nx = h.view().next;
      assert.equal(nx.team, other(t));
      h.act(h.S.dj, { type: 'next' }); if (h.S.dj !== nx.dj) assert.equal(h.S.phase, 'reveal', 'only the next DJ (or the big screen) deals');
      h.act(nx.dj, { type: 'next' }); assert.equal(h.S.phase, 'clue'); assert.equal(h.S.dj, nx.dj);
    }
  }
  assert.equal(h.S.phase, 'over'); assert.ok(h.view().over); assert.equal(h.S.winner, 'b');
  assert.equal(h.S.turnsBy.a, h.S.turnsBy.b, 'both teams had the same number of turns');
  assert.ok(h.S.score.b >= 10); assert.equal(h.S.turn, 6); h.render();
  assert.deepEqual(djs.slice(0, 6), ['p1', 'p2', 'p3', 'p4', 'p5', 'p6'], 'DJ rotates through each team');
  assert.ok(h.render().host.includes('Every hot take'));
}

// Timeouts: no clue (new DJ, then a forfeit), dial runs out (locks where it is), nobody votes (no bonus).
{
  const h = harness(game, 4, { opts: { pace: 'fast' } });
  assert.equal(h.R.t.total, 40000);
  const first = h.S.dj; h.expire(); h.render();
  assert.equal(h.S.phase, 'clue'); assert.notEqual(h.S.dj, first); assert.ok(h.S.note.includes('ran out of time'));
  h.expire(); assert.equal(h.S.phase, 'reveal'); assert.equal(h.S.res.pts, 0); assert.ok(h.S.res.forfeit); h.render();
  h.act('@host', { type: 'next' }); assert.equal(h.S.team, 'b');
  h.act(h.S.dj, { type: 'clue', text: 'Vim' }); assert.equal(h.R.t.total, 60000);
  h.expire(); assert.equal(h.S.phase, 'call', 'dial timer locks the needle'); assert.equal(h.S.needle, 90);
  h.expire(); assert.equal(h.S.phase, 'reveal'); assert.equal(h.S.res.call, null); assert.ok(!h.S.res.bonus); h.render();
  // Split vote: no bonus.
  game.skip(h.S, h.ctx()); assert.equal(h.S.phase, 'clue'); assert.equal(h.S.team, 'a');
  h.act(h.S.dj, { type: 'clue', text: 'Blockchain' }); h.act(h.S.teams.a.find(id => id !== h.S.dj), { type: 'lock' });
  h.S.target = 60; h.S.needle = 90;
  h.act('p2', { type: 'call', side: 'L' }); h.act('p4', { type: 'call', side: 'R' });
  assert.equal(h.S.phase, 'reveal'); assert.equal(h.S.res.call, null); assert.equal(h.S.score.b, 0); h.render();
}

// Co-op: three players, no left/right phase, a set number of cards.
for (const opts of [{ mode: 'coop', length: 'short' }, { mode: 'teams', length: 'short' }]) {
  const h = harness(game, 3, { opts });
  assert.equal(h.S.mode, 'coop', 'fewer than 4 players always play together');
  if (opts.mode === 'teams') assert.ok(h.S.note.includes('co-op'));
  const djs = [];
  for (let i = 0; i < 5; i++) {
    djs.push(h.S.dj);
    const res = turn(h, { aim: i === 4 ? 30 : 6, expireDial: i === 2 });
    assert.equal(res.pts, i === 4 ? 0 : 3);
    if (i < 4) { assert.equal(h.S.phase, 'reveal'); h.render(); h.act('@host', { type: 'next' }) }
  }
  assert.equal(h.S.phase, 'over'); assert.ok(h.view().over); assert.equal(h.S.score.a, 12); h.render();
  assert.deepEqual(djs, ['p1', 'p2', 'p3', 'p1', 'p2']);
}
// Co-op works with just two.
{
  const h = harness(game, 2, { opts: { mode: 'coop' } });
  assert.equal(h.S.limit, 8);
  const res = turn(h, { aim: -3 }); assert.equal(res.pts, 4);
}

// A bullseye leaves no bonus, even for a correct call.
{
  const h = harness(game, 4);
  h.act('p1', { type: 'clue', text: 'Vim' }); h.act('p3', { type: 'dial', value: String(h.S.target + 1) }); h.act('p3', { type: 'lock' });
  h.act('p2', { type: 'call', side: 'L' }); h.act('p4', { type: 'call', side: 'L' });
  assert.equal(h.S.res.pts, 4); assert.equal(h.S.res.call, 'L'); assert.ok(!h.S.res.bonus); assert.deepEqual(h.S.score, { a: 4, b: 0 });
}

// People leaving and joining.
{
  const h = harness(game, 7);
  assert.deepEqual(h.S.teams, { a: ['p1', 'p3', 'p5', 'p7'], b: ['p2', 'p4', 'p6'] });
  // The DJ leaves while thinking: a teammate takes over with a fresh card.
  game.leave(h.S, 'p1', h.ctx()); assert.equal(h.S.phase, 'clue'); assert.equal(h.S.dj, 'p3'); secretSafe(h);
  // A voter leaves: the rest decide.
  h.act('p3', { type: 'clue', text: 'Tabs' }); h.act('p5', { type: 'lock' });
  h.act('p2', { type: 'call', side: 'L' }); h.act('p6', { type: 'call', side: 'L' }); assert.equal(h.S.phase, 'call');
  game.leave(h.S, 'p4', h.ctx()); assert.equal(h.S.phase, 'reveal', 'everyone left on the team has voted');
  // B is down to one: teams even out at the next turn.
  game.leave(h.S, 'p6', h.ctx()); h.render();
  h.act('@host', { type: 'next' });
  assert.equal(h.S.mode, 'teams'); assert.deepEqual(h.S.teams, { a: ['p3', 'p5'], b: ['p2', 'p7'] }); assert.ok(h.S.note.includes('moved'));
  assert.equal(h.S.team, 'b'); secretSafe(h);
  // A late joiner goes to the smaller team.
  game.join(h.S, { id: 'p9', name: 'Late' }, h.ctx()); assert.deepEqual(h.S.teams.a, ['p3', 'p5', 'p9']);
  // Down to three people: everyone plays together from the next turn.
  game.leave(h.S, 'p9', h.ctx()); game.leave(h.S, 'p5', h.ctx());
  h.act(h.S.dj, { type: 'clue', text: 'x' }); h.expire(); h.expire(); assert.equal(h.S.phase, 'reveal');
  h.act('@host', { type: 'next' });
  assert.equal(h.S.mode, 'coop'); assert.deepEqual(h.S.teams.a.sort(), ['p2', 'p3', 'p7']); assert.equal(h.S.limit, h.S.turnsBy.a + 4); secretSafe(h);
}

console.log('hot-take-dial: all checks passed');
