// node games/in-sync/sim.mjs — plays In Sync headlessly and checks the rules.
import game from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

// A perfect team clears every level.
{
  const h = harness(game, 4);
  assert.equal(h.view().maxLevel, 8);
  for (let lvl = 1; lvl <= 8; lvl++) {
    assert.equal(h.S.stage, 'ready'); h.render();
    for (const p of h.players) h.act(p.id, { type: 'ready' });
    assert.equal(h.S.stage, 'play');
    // Always play the true lowest card.
    while (h.view().left) { const [pid] = Object.entries(h.S.hands).filter(([, x]) => x.length).sort((a, b) => a[1][0] - b[1][0])[0]; h.act(pid, { type: 'play' }); h.render() }
    if (lvl < 8) { assert.equal(h.S.stage, 'won'); h.act('p2', { type: 'next' }); assert.equal(h.S.level, lvl + 1) }
  }
  assert.equal(h.S.stage, 'champ'); assert.ok(h.view().over); h.render();
  assert.equal(h.S.lives, 5, 'two bonus lives, capped at 5');
  h.act('p1', { type: 'again' }); assert.equal(h.S.level, 1); assert.equal(h.S.stage, 'ready');
}
// Playing too early costs a life and throws away the lower cards.
{
  const h = harness(game, 3);
  h.act('@host', { type: 'go' }); assert.equal(h.S.stage, 'play');
  const [hi] = Object.entries(h.S.hands).sort((a, b) => b[1][0] - a[1][0]);
  h.act(hi[0], { type: 'play' });
  assert.equal(h.S.lives, 2); assert.ok(h.S.last.bad); assert.equal(h.S.last.lost.length, 2);
  assert.equal(h.S.stage, 'won', 'all cards gone, level still clears');
  // Run out of lives.
  h.act('p1', { type: 'next' }); h.act('@host', { type: 'go' });
  while (h.S.stage === 'play') { const [pid] = Object.entries(h.S.hands).filter(([, x]) => x.length).sort((a, b) => b[1][0] - a[1][0])[0]; h.act(pid, { type: 'play' }) }
  assert.ok(['lost', 'won'].includes(h.S.stage)); h.render();
}
// Hands stay private, and a player who leaves takes their cards.
{
  const h = harness(game, 5);
  h.act('p1', { type: 'next' }); h.act('p1', { type: 'next' }); // ignored outside 'won'
  assert.equal(h.S.level, 1);
  h.noLeak(pid => h.S.hands[pid]);
  for (const p of h.players.slice(0, 4)) h.act(p.id, { type: 'ready' });
  assert.equal(h.S.stage, 'ready');
  game.leave(h.S, 'p5'); assert.equal(h.S.stage, 'play', 'everyone left is ready');
  assert.ok(!h.S.order.includes('p5'));
}
console.log('in-sync: all checks passed');
