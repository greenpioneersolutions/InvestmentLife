// node games/merge-conflict/sim.mjs — plays Merge Conflict headlessly and checks the rules.
import game, { PACKS } from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

const other = t => t === 'b' ? 'r' : 'b';
const spyOf = (h, t) => h.S.spy[t];
const guesserOf = (h, t) => h.S.teams[t].find(id => id !== h.S.spy[t]);
const idxOf = (h, k) => h.S.key.findIndex((x, i) => x === k && h.S.rev[i] == null);
const clue = (h, w = 'PIZZAZZ', n = '2') => h.act(spyOf(h, h.S.turn), { type: 'clue', w, n });
const KEYCLS = /class="mc-cap[^"]*\bk-[brnx]\b/;

// The key never reaches the public view, the big screen or a guesser's phone before the board ends.
function checkSecret(h) {
  if (h.S.stage === 'over') return;
  h.noLeak(() => [h.S.key]);
  const v = h.view();
  v.cards.forEach((c, i) => { if (h.S.rev[i] == null) assert.ok(!('k' in c), 'unrevealed card has no key in the view') });
  const out = h.render();
  assert.ok(!KEYCLS.test(out.host), 'big screen shows no key rings mid-board');
  for (const p of h.players) {
    const spy = h.S.spy.b === p.id || h.S.spy.r === p.id;
    assert.equal(KEYCLS.test(out.phones[p.id]), spy, `${p.id} sees the key only if Spymaster`);
    assert.equal(!!h.mine(p.id).key, spy);
  }
}

// ---- Board 1: every kind of reveal, a normal win, then Next board.
{
  const h = harness(game, 6);
  const { teams } = h.S;
  assert.deepEqual(teams, { b: ['p1', 'p3', 'p5'], r: ['p2', 'p4', 'p6'] }, 'teams alternate by seat');
  assert.deepEqual(h.S.spy, { b: 'p1', r: 'p2' });
  const count = k => h.S.key.filter(x => x === k).length;
  assert.equal(count(h.S.first), 9); assert.equal(count(other(h.S.first)), 8); assert.equal(count('n'), 7); assert.equal(count('x'), 1);
  assert.equal(new Set(h.S.words).size, 25);
  assert.equal(h.S.stage, 'clue'); assert.equal(h.R.t, null, 'no timer by default');
  checkSecret(h);

  const T = h.S.turn, O = other(T);
  // Bad clues are refused with a message to the Spymaster only.
  h.act(guesserOf(h, T), { type: 'clue', w: 'NOPE', n: '1' }); assert.equal(h.S.stage, 'clue', 'guesser cannot give the clue');
  h.act(spyOf(h, O), { type: 'clue', w: 'NOPE', n: '1' }); assert.equal(h.S.stage, 'clue', 'other Spymaster cannot clue now');
  clue(h, 'two words'); assert.equal(h.S.stage, 'clue'); assert.match(h.mine(spyOf(h, T)).err, /One word/);
  clue(h, h.S.words[3].toLowerCase()); assert.match(h.mine(spyOf(h, T)).err, /on the board/);
  clue(h, 'FINE', '0'); assert.match(h.mine(spyOf(h, T)).err, /number/);
  assert.equal(h.mine(guesserOf(h, T)).err, '');
  h.render();
  // Clue 1: two right words, then out of guesses after the +1.
  clue(h, 'Pizzazz', '1'); assert.equal(h.S.stage, 'guess'); assert.equal(h.S.guesses, 2); assert.equal(h.S.clue.w, 'PIZZAZZ'); assert.equal(h.mine(spyOf(h, T)).err, '');
  // The Spymaster and the other team cannot guess.
  h.act(spyOf(h, T), { type: 'reveal', i: String(idxOf(h, T)) }); h.act(guesserOf(h, O), { type: 'reveal', i: String(idxOf(h, T)) });
  assert.equal(h.S.rev.filter(x => x != null).length, 0);
  // Pointing shows on the big screen, then the reveal clears it.
  const g = guesserOf(h, T), a = idxOf(h, T);
  h.act(g, { type: 'point', i: String(a) }); assert.equal(h.view().points[g], a);
  let out = h.render(); assert.ok(out.host.includes('mc-pts'), 'pointing dots on the big screen');
  // Phone with a selection shows the Reveal button for that word.
  const ph = game.phone(h.view(), h.mine(g), { ...h.ctx(), byId: Object.fromEntries(h.players.map(p => [p.id, p])), pid: g, ui: { ['sel' + h.S.turnNo]: String(a) }, esc: x => x });
  assert.ok(ph.includes(`data-act="reveal" data-i="${a}"`) && ph.includes(`Reveal ${h.S.words[a]}`));
  h.act(g, { type: 'reveal', i: String(a) }); assert.equal(h.S.rev[a], g); assert.deepEqual(h.S.points, {});
  h.act(g, { type: 'reveal', i: String(a) }); assert.equal(h.S.guesses, 1, 'revealing twice is ignored');
  checkSecret(h);
  h.act(g, { type: 'reveal', i: String(idxOf(h, T)) });
  assert.equal(h.S.turn, O, 'out of guesses ends the turn'); assert.equal(h.S.stage, 'clue'); assert.match(h.S.log[0].m, /Out of guesses/);
  // Other team: bystander ends the turn.
  clue(h, 'ROBOTS', '3'); h.act(guesserOf(h, O), { type: 'reveal', i: String(idxOf(h, 'n')) });
  assert.equal(h.S.turn, T, 'bystander ends the turn'); checkSecret(h);
  // Revealing the other team's word ends the turn.
  clue(h, 'ROBOTS', '3'); h.act(guesserOf(h, T), { type: 'reveal', i: String(idxOf(h, O)) });
  assert.equal(h.S.turn, O); assert.match(h.S.log[0].m, /that was/);
  // A guesser can end the turn; the big screen can skip a stuck clue.
  clue(h, 'ROBOTS', 'inf'); assert.equal(h.S.guesses, 99); h.act(guesserOf(h, O), { type: 'pass' }); assert.equal(h.S.turn, T);
  h.act('@host', { type: 'pass' }); assert.equal(h.S.turn, O, 'big screen skips a stuck turn');
  game.skip(h.S, h.ctx()); assert.equal(h.S.turn, T, 'Host menu skip ahead');
  // T now finds every remaining word with unlimited guesses and wins.
  clue(h, 'EVERYTHING', 'inf');
  while (h.S.stage === 'guess') { h.act(guesserOf(h, T), { type: 'reveal', i: String(idxOf(h, T)) }); h.render() }
  assert.equal(h.S.stage, 'over'); assert.equal(h.S.win, T); assert.equal(h.S.how, 'all'); assert.equal(h.S.scores[T], 1);
  const v = h.view(); assert.ok(v.over); assert.ok(v.cards.every(c => c.k), 'full key on the big screen at board end');
  out = h.render(); assert.ok(KEYCLS.test(out.host)); assert.ok(out.host.includes('data-hact="next"'));
  // Phones and the wrong people cannot start the next board.
  h.act('p1', { type: 'next' }); assert.equal(h.S.boardNo, 1);
  const used = [...h.S.words], firstWas = h.S.first;
  h.act('@host', { type: 'next' });
  assert.equal(h.S.boardNo, 2); assert.equal(h.S.stage, 'clue'); assert.deepEqual(h.S.spy, { b: 'p3', r: 'p4' }, 'Spymasters rotate');
  assert.equal(h.S.scores[T], 1, 'scores carry over'); assert.equal(h.S.first, other(firstWas), 'the other team starts');
  assert.ok(h.S.words.every(w => !used.includes(w)), 'no repeated words on the next board');
  checkSecret(h);
  h.act('@host', { type: 'next' }); h.act('@host', { type: 'next' }); assert.equal(h.S.boardNo, 2);
}

// ---- Instant loss on the Friday deploy to PROD, a postmortem, and the timer.
{
  const h = harness(game, 4, { opts: { timer: 90 }, seed: 7 });
  assert.ok(h.R.t, 'timer starts for the first clue');
  const T = h.S.turn, O = other(T);
  assert.ok(h.expire()); assert.equal(h.S.turn, O, 'clue clock running out passes the turn'); assert.match(h.S.log[0].m, /clue clock/);
  clue(h, 'GADGET', '2'); assert.ok(h.R.t, 'timer restarts for guessing');
  h.act(guesserOf(h, O), { type: 'reveal', i: String(idxOf(h, O)) });
  h.expire(); assert.equal(h.S.turn, T, 'guessing time runs out'); assert.match(h.S.log[0].m, /Time is up/);
  h.render(); checkSecret(h);
  clue(h, 'GADGET', '2');
  h.act(guesserOf(h, T), { type: 'reveal', i: String(idxOf(h, 'x')) });
  assert.equal(h.S.stage, 'over'); assert.equal(h.S.win, O); assert.equal(h.S.how, 'x'); assert.equal(h.R.t, null, 'timer stops at board end');
  assert.equal(h.S.scores[O], 1);
  // Only the losing Spymaster writes the postmortem.
  h.act(guesserOf(h, T), { type: 'pm', text: 'not me' }); assert.equal(h.S.pm, '');
  h.act(spyOf(h, O), { type: 'pm', text: 'not me' }); assert.equal(h.S.pm, '');
  let out = h.render(); assert.ok(out.phones[spyOf(h, T)].includes('data-act="pm"'));
  h.act(spyOf(h, T), { type: 'pm', text: 'Root cause: <b>Friday</b>' }); assert.equal(h.S.pm, 'Root cause: <b>Friday</b>');
  out = h.render(); assert.ok(out.host.includes('Friday deploy to PROD')); assert.ok(out.host.includes('Root cause'));
  h.act('@host', { type: 'next' }); assert.equal(h.S.boardNo, 2); assert.ok(h.R.t, 'timer for the new board');
  assert.deepEqual(h.S.spy, { b: 'p3', r: 'p4' }); checkSecret(h);
}

// ---- 12 players, people leaving and joining, and every word pack.
{
  const h = harness(game, 12, { opts: { pack: 'office' } });
  assert.equal(h.S.teams.b.length, 6); assert.equal(h.S.teams.r.length, 6);
  assert.ok(h.S.words.every(w => PACKS.office.includes(w)));
  game.leave(h.S, 'p1', h.ctx()); assert.equal(h.S.spy.b, 'p3', 'next teammate takes over as Spymaster');
  game.leave(h.S, 'p4', h.ctx()); assert.equal(h.S.spy.r, 'p2');
  assert.ok(game.join(h.S, { id: 'p13', name: 'Late' }, h.ctx())); assert.ok(h.S.teams.b.includes('p13') || h.S.teams.r.includes('p13'));
  checkSecret(h);
  // Play boards until the office pack runs dry and refills.
  for (let b = 0; b < 4; b++) {
    const T = h.S.turn;
    clue(h, 'HURRY', 'inf'); h.act(guesserOf(h, T), { type: 'reveal', i: String(idxOf(h, 'x')) });
    assert.equal(h.S.stage, 'over'); h.render(); h.act('@host', { type: 'next' });
    assert.equal(new Set(h.S.words).size, 25);
  }
  for (const k of Object.keys(PACKS)) { assert.ok(PACKS[k].length >= 50, k); assert.ok(PACKS[k].every(w => w.length <= 10 && !/\s/.test(w)), k) }
}

// ---- 4 players minimum: each team is a Spymaster and one guesser; 5 players gives Blue the extra.
{
  const h = harness(game, 5);
  assert.equal(h.S.teams.b.length, 3); assert.equal(h.S.teams.r.length, 2);
  const T = h.S.turn;
  clue(h, 'GO', '1');
  for (const p of h.players) h.act(p.id, { type: 'point', i: '0' });
  assert.deepEqual(Object.keys(h.S.points).sort(), h.S.teams[T].filter(id => id !== h.S.spy[T]).sort(), 'only active guessers can point');
  h.render();
}
console.log('merge-conflict: all checks passed');
