// node games/the-outage/sim.mjs — plays The Outage headlessly and checks the rules.
import game from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

const ANSWERS = ['312', '8372', 'C', 'Marco', '0916'];
// Phrases that only appear inside private documents. None may ever reach the public view.
const DOC_TEXT = ['deploy 312', 'checkout-web', 'timeoutMs', 'border-radius', 'Severity key', 'last digit of each', 'p99', 'staging on every browser',
  'new checkout cohort', 'team-lynx', 'Lisbon', 'Priya    Marco', 'peak error rate in percent', 'spike starts', 'search-api CPU', 'FLAG CONSOLE'];
const KEYS = { 0: ['dash', 'pager'], 1: ['diff', 'sevkey', 'rule'], 2: ['suspects', 'payments', 'design', 'support'], 3: ['registry', 'rota', 'auto'], 4: ['dash', 'marco'] };

function noDocLeak(h) {
  const pub = JSON.stringify(h.view());
  for (const t of DOC_TEXT) assert.ok(!pub.includes(t), `public view leaks document text "${t}"`);
  for (let i = h.S.lock; i < ANSWERS.length; i++) assert.ok(!pub.toUpperCase().includes(`"${ANSWERS[i].toUpperCase()}"`), `public view leaks the answer to lock ${i + 1}`);
  h.noLeak(pid => h.mine(pid).docs);
  const vv = h.view(); if (vv.stage !== 'reveal') assert.ok(!('results' in vv) && Object.keys(vv).every(k => k === 'chaosOn' || !/chaos/i.test(k)), 'public view names the Chaos Engineer');
  assert.ok(!pub.includes('responder') && !pub.includes('You are the Chaos'), 'roles stay on phones');
}
// Every lock's key facts must be spread: nobody holds them all, but together the team does.
function spreadOK(h) {
  const held = Object.fromEntries(h.players.filter(p => h.S.order.includes(p.id)).map(p => [p.id, h.mine(p.id).docs]));
  const lock = h.S.lock, keys = KEYS[lock];
  const all = new Set(Object.values(held).flat());
  for (const k of keys) assert.ok(all.has(k), `lock ${lock + 1}: nobody holds ${k} (${h.players.length} players)`);
  for (const [pid, d] of Object.entries(held)) assert.ok(!keys.every(k => d.includes(k)), `lock ${lock + 1}: ${pid} holds every fact alone`);
  for (const [pid, d] of Object.entries(held)) assert.ok(d.length > 0, `${pid} holds nothing on lock ${lock + 1}`);
}
const solve = (h, pid, i) => h.act(pid, { type: 'try', lock: String(i), guess: ANSWERS[i] });

// 1. A full winning game with wrong answers, a repeat guess, hints, votes and the awards.
{
  const h = harness(game, 6, { opts: { mins: 30, chaos: 5 } });
  assert.equal(h.S.stage, 'brief'); h.render();
  assert.ok(h.S.chaos, 'a Chaos Engineer with 6 players');
  assert.deepEqual(h.mine('p1').docs, [], 'no documents before the clock starts');
  assert.equal(h.mine('p1').side, 'room'); assert.equal(h.mine('p2').side, 'remote');
  noDocLeak(h);
  h.act('p1', { type: 'start' }); assert.equal(h.S.stage, 'brief', 'only the big screen starts the clock');
  h.act('@host', { type: 'start' }); assert.equal(h.S.stage, 'play'); assert.equal(h.R.t.total, 1800_000);
  spreadOK(h); noDocLeak(h); h.render();

  // Wrong answer: costs a minute and is logged.
  h.act('p2', { type: 'try', lock: '0', guess: '311' });
  assert.equal(h.S.wrong, 1); assert.equal(h.S.lostSec, 60); assert.equal(h.ctx().left(), 1740);
  assert.ok(h.render().host.includes('311'), 'big screen shows the wrong guess');
  // Same wrong guess again: no extra cost.
  h.act('p3', { type: 'try', lock: '0', guess: '311' }); assert.equal(h.S.wrong, 1); assert.equal(h.ctx().left(), 1740);
  // Stale lock number and junk are ignored.
  h.act('p3', { type: 'try', lock: '1', guess: '8372' }); assert.equal(h.S.lock, 0);
  h.act('p3', { type: 'try', lock: '0', guess: 'abc' }); assert.equal(h.S.wrong, 1);
  // Hint: costs two minutes, shows on the big screen.
  h.act('p1', { type: 'hint', lock: '0' }); assert.equal(h.S.hintTotal, 0, 'phones cannot buy hints');
  h.act('@host', { type: 'hint', lock: '0' }); assert.equal(h.S.hintTotal, 1); assert.equal(h.ctx().left(), 1620);
  assert.ok(h.render().host.includes('Remote knows which deploy'), 'hint text on the big screen');
  noDocLeak(h);

  h.advance(60_000);
  solve(h, 'p4', 0); assert.equal(h.S.lock, 1); assert.ok(h.S.last.ok);
  assert.ok(h.mine('p1').docs.includes('diff') || h.mine('p3').docs.includes('diff'), 'Envelope 1 reaches the War room');
  spreadOK(h); noDocLeak(h); h.render();

  h.act('p1', { type: 'try', lock: '1', guess: '2738' }); assert.equal(h.S.wrong, 2);
  solve(h, 'p2', 1); assert.equal(h.S.lock, 2); spreadOK(h); noDocLeak(h); h.render();

  h.act('p5', { type: 'try', lock: '2', guess: 'A' }); assert.equal(h.S.wrong, 3);
  h.act('p5', { type: 'try', lock: '2', guess: 'c' }); assert.equal(h.S.lock, 3, 'lower case pick works');
  spreadOK(h); noDocLeak(h); h.render();

  h.act('p6', { type: 'try', lock: '3', guess: 'Priya' }); assert.equal(h.S.wrong, 4);
  h.act('p6', { type: 'try', lock: '3', guess: ' marco ' }); assert.equal(h.S.lock, 4, 'names ignore case and spaces');
  spreadOK(h); noDocLeak(h); h.render();
  assert.ok(h.render().phones.p2.includes('Marco') || h.render().phones.p4.includes('Marco') || h.render().phones.p6.includes('Marco'), 'Marco messages Remote');

  h.act('p1', { type: 'try', lock: '4', guess: '2115' }); assert.equal(h.S.wrong, 5);
  solve(h, 'p3', 4);
  assert.equal(h.S.stage, 'vote'); assert.ok(!h.view().over); assert.equal(h.S.fixedLeft, 1320, '30:00 - 5 wrong - 1 hint - 1 min played');
  h.render();
  // Votes: no self votes, no unknown awards.
  h.act('p1', { type: 'vote', award: 'calm', target: 'p1' }); assert.deepEqual(h.S.votes, {});
  h.act('p1', { type: 'vote', award: 'nope', target: 'p2' }); assert.deepEqual(h.S.votes, {});
  const awards = ['herring', 'calm', 'wrong', 'chaos'];
  for (const p of h.players) for (const a of awards) h.act(p.id, { type: 'vote', award: a, target: a === 'chaos' && p.id !== h.S.chaos ? h.S.chaos : (p.id === 'p1' ? 'p2' : 'p1') });
  assert.equal(h.S.stage, 'reveal', 'everyone voted: reveal');
  const v = h.view(); assert.ok(v.over); assert.ok(v.results.chaos.caught); assert.equal(v.results.chaos.wins, false);
  assert.equal(v.results.magnet.n, 2); assert.equal(v.results.magnet.who[0].name, 'Player1'); assert.ok(v.results.picker.n >= 1);
  const out = h.render(); assert.ok(out.host.includes('Postmortem awards')); assert.ok(out.host.includes('Chaos Engineer of the Year'));
}

// 2. Time runs out: the outage escalates, the solution shows, the postmortem can still run.
{
  const h = harness(game, 3, { opts: { mins: 15, chaos: 5 } });
  assert.equal(h.S.chaos, null, 'no Chaos Engineer under 5 players');
  h.act('@host', { type: 'start' }); assert.equal(h.R.t.total, 900_000);
  h.act('p1', { type: 'try', lock: '0', guess: '307' }); assert.equal(h.ctx().left(), 870, '15 minute game: 30 s penalty');
  h.act('@host', { type: 'hint', lock: '0' }); assert.equal(h.ctx().left(), 810, '15 minute game: 1 min hints');
  solve(h, 'p2', 0); noDocLeak(h);
  h.expire(); assert.equal(h.S.stage, 'escalated'); assert.ok(h.view().over); assert.ok(h.view().solution);
  const out = h.render(); assert.ok(out.host.includes('8372') && out.host.includes('0916'), 'solution on the big screen'); assert.ok(out.phones.p1.includes('Leadership'));
  h.act('p1', { type: 'try', lock: '1', guess: '8372' }); assert.equal(h.S.stage, 'escalated', 'no answers after time is up');
  h.act('@host', { type: 'postmortem' }); assert.equal(h.S.stage, 'vote'); h.render();
  h.act('p1', { type: 'vote', award: 'calm', target: 'p2' });
  h.expire(); assert.equal(h.S.stage, 'reveal'); assert.ok(h.view().over); assert.equal(h.view().results.chaos, null); h.render();
}

// 3. Wrong answers can run the clock out by themselves.
{
  const h = harness(game, 2, { opts: { mins: 15 } });
  h.act('@host', { type: 'start' });
  h.advance(880_000); assert.equal(h.S.stage, 'play');
  h.act('p1', { type: 'try', lock: '0', guess: '999' }); assert.equal(h.S.stage, 'escalated');
}

// 4. Two players: each holds one half, and every lock still needs both.
for (const n of [2, 3, 4, 5, 7, 8, 12]) {
  const h = harness(game, n, { seed: n });
  h.act('@host', { type: 'start' });
  for (let i = 0; i < 5; i++) { spreadOK(h); noDocLeak(h); h.render(); solve(h, 'p' + (1 + (i % n)), i) }
  assert.equal(h.S.stage, n >= 2 ? 'vote' : 'reveal');
  // The big screen's reveal button works even if not everyone voted.
  h.act('@host', { type: 'reveal' }); assert.equal(h.S.stage, 'reveal'); h.render();
}

// 5. Players leaving: documents move to whoever is left, and halves stay staffed.
{
  const h = harness(game, 4, { opts: { chaos: 0 } });
  h.act('@host', { type: 'start' });
  game.leave(h.S, 'p2', h.ctx()); game.leave(h.S, 'p4', h.ctx());
  assert.deepEqual(Object.values(h.S.side).sort(), ['remote', 'room'], 're-dealt so both halves have someone');
  spreadOK(h); h.render();
  game.leave(h.S, 'p3', h.ctx());
  assert.equal(h.S.side.p1, 'both'); assert.ok(h.mine('p1').docs.includes('pager') && h.mine('p1').docs.includes('dash'), 'last player holds everything');
  solve(h, 'p1', 0); h.render();
  // Host menu "Skip ahead" starts a briefing.
  const h2 = harness(game, 2); game.skip(h2.S, h2.ctx()); assert.equal(h2.S.stage, 'play');
}
console.log('the-outage: all checks passed');
