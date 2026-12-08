// node games/defuse-the-deploy/sim.mjs — plays Defuse the Deploy headlessly and checks the rules.
import game, { solve, makeConsole, fmt, wiresAns, flagsAns, versionAns, buttonHold, mergeAns, pagerAns, codenameAns } from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

const STRIP = { blue: '4', white: '1', yellow: '5' };
const left = h => h.ctx().left();

// The console must never reach the public view, the big screen or an Expert's phone.
function checkPrivate(h) {
  const S = h.S, con = S.con;
  h.noLeak(pid => pid === S.defuser ? [con, con.serial, ...con.mods] : []);
  const out = h.render();
  assert.ok(!out.host.includes(con.serial), 'big screen shows the serial');
  for (const p of h.players) {
    const html = out.phones[p.id];
    if (p.id === S.defuser && S.phase !== 'brief') assert.ok(html.includes(con.serial), 'Defuser sees the serial');
    else assert.ok(!html.includes(con.serial), `${p.id} sees the serial`);
    if (p.id !== S.defuser) assert.equal(h.mine(p.id).con, undefined, 'Experts get no console');
  }
  return out;
}

// Play one module perfectly, the way the runbook says.
function solveModule(h, i) {
  const S = h.S, m = S.con.mods[i], d = S.defuser;
  for (const a of solve(S.con, i)) {
    if (a.type === 'release') {
      const digit = STRIP[m.strip]; assert.ok(digit, 'press lit a strip');
      let guard = 0; while (!fmt(left(h)).includes(digit)) { h.advance(1000); assert.ok(++guard < 70, 'digit shows within a minute') }
    }
    h.act(d, a); h.render();
  }
  assert.ok(m.done, `module ${m.type} solved by the runbook`);
}
// A move the runbook says is wrong for module i (always exists).
function wrongMove(S, i) {
  const con = S.con, m = con.mods[i], module = String(i);
  switch (m.type) {
    case 'wires': return { type: 'cut', module, wire: String(m.colors.findIndex((_, w) => w !== wiresAns(con, m) && !m.cut.includes(w))) };
    case 'flags': return { type: 'apply', module, bits: flagsAns(con, m).replace(/^./, b => b === '1' ? '0' : '1') };
    case 'version': return { type: 'pin', module, value: String(versionAns(con, m) + 1) };
    case 'button': return buttonHold(m) ? { type: 'tap', module } : { type: 'release', module, _press: true };
    case 'merge': return { type: 'merge', module, i: String(mergeAns(m)[m.merged.length + 1] ?? mergeAns(m)[0]) };
    case 'pager': return { type: 'pager', module, choice: ['restart', 'scale', 'rollback', 'escalate'].find(c => c !== pagerAns(con, m)) };
    case 'codename': return { type: 'codename', module, word: ['BISON', 'ZEBRA'].find(w => w !== codenameAns(m)) };
  }
}
function doWrong(h, i) {
  const a = wrongMove(h.S, i);
  if (a._press) { h.act(h.S.defuser, { type: 'press', module: a.module }); delete a._press }
  h.act(h.S.defuser, a);
}

// 1. A full game: 4 players, everyone defuses once. Round 1 is a clean defuse.
{
  const h = harness(game, 4);
  const S = h.S;
  assert.equal(S.phase, 'brief'); assert.equal(S.limit, 4); assert.equal(S.con.mods.length, 4); assert.equal(S.defuser, 'p1');
  let out = checkPrivate(h);
  assert.ok(out.host.includes('data-hact="start"'), 'big screen has Start');
  assert.ok(out.phones.p1.includes('Console sealed'), 'console sealed before the clock');
  assert.equal(h.mine('p1').con, null);
  // Split runbook: three Experts, every console page held by someone, everyone holds a page.
  const held = new Set(Object.values(S.pages).flat());
  assert.deepEqual([...held].sort(), S.con.mods.map(m => m.type).sort(), 'the whole runbook is covered');
  for (const id of ['p2', 'p3', 'p4']) assert.ok(S.pages[id].length >= 1, `${id} holds a page`);
  // Only the Defuser or the big screen can start, and moves before the clock are ignored.
  h.act('p2', { type: 'start' }); assert.equal(S.phase, 'brief');
  h.act('p1', solve(S.con, 0)[0]); assert.ok(!S.con.mods[0].done);
  h.act('p1', { type: 'start' }); assert.equal(S.phase, 'live'); assert.equal(left(h), 300);
  checkPrivate(h);
  // Experts can't touch the console.
  for (const a of solve(S.con, 0)) h.act('p2', a);
  assert.ok(!S.con.mods[0].done, 'Expert moves are ignored');
  // Junk is ignored.
  h.act('p1', { type: 'cut', module: '99', wire: '0' }); h.act('p1', { type: 'pin', module: '0', value: 'abc' }); h.act('p1', { type: 'nonsense' });
  assert.equal(S.strikes, 0);
  h.advance(20_000);
  for (let i = 0; i < S.con.mods.length; i++) { solveModule(h, i); checkPrivate(h) }
  assert.equal(S.phase, 'result'); assert.equal(S.strikes, 0);
  const r = h.view().result;
  assert.ok(r.win && r.points >= 400, 'win scores 100 a module plus time'); assert.equal(left(h), null, 'clock stopped');
  out = h.render(); assert.ok(out.host.includes('Deploy shipped')); assert.ok(out.host.includes('data-hact="next"'));
  // Next console size from the big screen, then Next round rotates the Defuser.
  h.act('p2', { type: 'size', n: '6' }); assert.equal(S.nextMods, 4, 'only the big screen sets the size');
  h.act('@host', { type: 'size', n: '5' }); assert.equal(S.nextMods, 5);
  const serial1 = S.con.serial;
  h.act('@host', { type: 'next' });
  assert.equal(S.round, 2); assert.equal(S.defuser, 'p2'); assert.equal(S.con.mods.length, 5); assert.equal(S.phase, 'brief');
  assert.notEqual(S.con.serial + JSON.stringify(S.con.mods), serial1, 'a fresh console');
  checkPrivate(h);

  // 2. Round 2: strike out.
  h.act('@host', { type: 'start' }); assert.equal(S.phase, 'live');
  for (let k = 0; k < 3; k++) {
    const i = S.con.mods.findIndex(m => !m.done);
    doWrong(h, i); h.render();
    assert.equal(S.strikes, k + 1, `strike ${k + 1} from ${S.con.mods[i].type}`);
    assert.ok(h.view().lastStrike.why);
  }
  assert.equal(S.phase, 'result'); assert.equal(h.view().result.why, 'strikes'); assert.equal(h.view().result.win, false);
  out = h.render(); assert.ok(out.host.includes('Production is down'));
  h.act('p3', { type: 'next' }); assert.equal(S.defuser, 'p3', 'a phone can press Next too');

  // 3. Round 3: the clock runs out.
  h.act('p3', { type: 'start' }); solveModule(h, 0);
  assert.ok(h.expire()); assert.equal(S.phase, 'result'); assert.equal(h.view().result.why, 'time'); assert.equal(h.view().result.left, 0);
  assert.equal(h.view().result.points, 25, '25 for the one solved module'); h.render();
  h.act('@host', { type: 'next' }); assert.equal(S.defuser, 'p4');

  // 4. Round 4 is the last: win it, then the final score.
  h.act('@host', { type: 'start' });
  for (let i = 0; i < S.con.mods.length; i++) solveModule(h, i);
  assert.ok(h.view().lastRound); out = h.render(); assert.ok(out.host.includes('See the final score'));
  h.act('@host', { type: 'next' }); assert.equal(S.phase, 'final'); assert.ok(h.view().over);
  out = h.render(); assert.ok(out.host.includes('Final team score'));
  assert.equal(h.view().history.length, 4); assert.equal(h.view().total, h.view().history.reduce((s, x) => s + x.points, 0));
  h.act('p1', { type: 'again' }); assert.equal(S.phase, 'brief'); assert.equal(S.round, 1); assert.equal(S.history.length, 0);
}

// 5. The button: tap vs hold, release digit, and a hold that needed a tap.
{
  let checked = { hold: 0, tap: 0 };
  for (let seed = 1; seed < 400 && (checked.hold < 5 || checked.tap < 5); seed++) {
    const h = harness(game, 2, { seed, opts: { mods: 6 } });
    const i = h.S.con.mods.findIndex(m => m.type === 'button'); if (i < 0) continue;
    const m = h.S.con.mods[i];
    h.act('@host', { type: 'start' });
    if (buttonHold(m)) {
      checked.hold++;
      h.act('p1', { type: 'tap', module: String(i) }); assert.equal(h.S.strikes, 1, 'tap on a hold button strikes');
      h.act('p1', { type: 'press', module: String(i) }); assert.ok(m.strip);
      const digit = STRIP[m.strip];
      const bad = L => ![L - 1, L, L + 1].some(x => fmt(x).includes(digit));
      let g = 0; while (!bad(left(h))) { h.advance(1000); assert.ok(++g < 300) }
      h.act('p1', { type: 'release', module: String(i) }); assert.equal(h.S.strikes, 2, 'wrong digit strikes'); assert.ok(!m.done);
      solveModule(h, i);
    } else {
      checked.tap++;
      h.act('p1', { type: 'press', module: String(i) }); h.act('p1', { type: 'release', module: String(i) });
      assert.equal(h.S.strikes, 1, 'holding a tap button strikes');
      h.act('p1', { type: 'tap', module: String(i) }); assert.ok(m.done);
    }
  }
  assert.ok(checked.hold >= 5 && checked.tap >= 5, 'saw both kinds of button');
}

// 6. Many random consoles: every module is solvable by the runbook, and ambiguous puzzles never appear.
{
  let r = 7; const rnd = () => { r = (r * 16807) % 2147483647; return (r - 1) / 2147483646 };
  const seen = {};
  for (let k = 0; k < 3000; k++) {
    const con = makeConsole(1 + (k % 7), rnd);
    assert.match(con.serial, /^RLS-[A-Z]\d[A-Z][A-Z]\d$/);
    assert.equal(new Set(con.mods.map(m => m.type)).size, con.mods.length, 'no repeated module types');
    for (let i = 0; i < con.mods.length; i++) {
      const m = con.mods[i]; seen[m.type] = (seen[m.type] || 0) + 1;
      const steps = solve(con, i); assert.ok(steps.length >= 1);
      if (m.type === 'wires') { const w = wiresAns(con, m); assert.ok(w >= 0 && w < m.colors.length) }
      if (m.type === 'flags') assert.notEqual(m.start.join(''), flagsAns(con, m), 'flags never start solved');
      if (m.type === 'version') assert.ok(versionAns(con, m) <= 999);
      if (m.type === 'merge') { assert.equal(new Set(mergeAns(m)).size, 4); assert.notEqual(mergeAns(m).join(), '0,1,2,3') }
      if (m.type === 'codename') assert.ok(codenameAns(m), 'one codename fits');
    }
  }
  assert.equal(Object.keys(seen).length, 7, 'all seven module types appear');
  // Full random rounds, solved by the runbook, with renders and leak checks.
  for (let seed = 1; seed <= 150; seed++) {
    const n = 2 + (seed % 7), h = harness(game, n, { seed, opts: { mods: 3 + (seed % 4), pages: seed % 3 ? 'split' : 'full' } });
    const held = new Set(Object.values(h.S.pages).flat());
    assert.equal(held.size, h.S.con.mods.length, 'runbook fully covered');
    h.act(h.S.defuser, { type: 'start' }); checkPrivate(h);
    for (let i = 0; i < h.S.con.mods.length; i++) solveModule(h, i);
    assert.equal(h.S.phase, 'result'); assert.ok(h.view().result.win, `seed ${seed} defused`);
  }
}

// 7. Ramp difficulty, endless rounds, and players leaving.
{
  const h = harness(game, 3, { opts: { mods: 'ramp', rounds: 0 } });
  const S = h.S;
  assert.equal(S.con.mods.length, 3); assert.equal(S.limit, 0);
  for (let round = 1; round <= 5; round++) {
    h.act('@host', { type: 'start' }); h.expire(); assert.equal(S.phase, 'result');
    assert.ok(!h.view().lastRound); h.act('@host', { type: 'next' });
    assert.equal(S.con.mods.length, Math.min(6, 3 + round));
  }
  // The Defuser drops mid-round: the next player gets a fresh console.
  h.act('@host', { type: 'start' }); const gone = S.defuser;
  game.leave(S, gone, h.ctx()); h.R.t = null;
  assert.ok(!S.order.includes(gone)); assert.notEqual(S.defuser, gone); assert.equal(S.phase, 'brief'); h.render();
  // Down to two: one Defuser, one Expert with every page.
  const ex = S.order.find(id => id !== S.defuser);
  assert.deepEqual(S.pages[ex], S.con.mods.map(m => m.type));
  // An Expert leaves: the Defuser plays solo with the runbook on their phone.
  game.leave(S, ex, h.ctx());
  assert.equal(S.order.length, 1); h.act('@host', { type: 'start' });
  assert.deepEqual(h.mine(S.defuser).solo, S.con.mods.map(m => m.type)); h.render();
}

// 8. An Expert leaving between rounds keeps the rotation on the right seat.
{
  const h = harness(game, 4, { opts: { rounds: 0 } });
  const S = h.S;
  h.act('@host', { type: 'start' }); h.expire(); h.act('@host', { type: 'next' });
  assert.equal(S.defuser, 'p2');
  game.leave(S, 'p1', h.ctx()); assert.equal(S.defuser, 'p2', 'Defuser unchanged');
  h.act('@host', { type: 'start' }); h.expire(); h.act('@host', { type: 'next' });
  assert.equal(S.defuser, 'p3', 'rotation continues');
  h.act('@host', { type: 'start' }); h.expire();
  game.leave(S, 'p3', h.ctx()); h.act('@host', { type: 'next' });
  assert.equal(S.defuser, 'p4', 'the Defuser leaving on the result screen still hands on to the next seat');
}

console.log('defuse-the-deploy: all checks passed');
