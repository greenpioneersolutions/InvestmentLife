// node games/ship-it/sim.mjs — plays Ship It headlessly and checks the rules and the secrets.
import game from './game.js';
import { harness, assert } from '../../tools/harness.mjs';

const sabOf = (h, i) => h.S.squads[i].sab;
const members = (h, i) => h.S.squads[i].members;
// Before the verdicts the public view must not say who the Saboteurs are, which sticky was planted,
// who wrote which sticky, the unused flaw ideas, or how anyone voted.
function secretsSafe(h) {
  const v = h.view(), pub = JSON.stringify(v);
  if (!['verdict', 'who', 'over'].includes(h.S.phase)) assert.ok(!/"planted":/.test(pub), 'planted flag hidden before the verdicts');
  if (h.S.phase !== 'over') {
    assert.ok(!/"(sab|sabWas|ideas|idea|votes|rates)":/.test(pub), 'no secret keys in the public view: ' + h.S.phase);
    assert.equal(v.result, null);
  }
  assert.ok(!/"by":"@brief"/.test(pub) && !v.stickies.some(s => 'by' in s), 'sticky authors stay off the public view');
  h.noLeak(pid => {
    const i = h.S.team[pid]; if (i === undefined) return [];
    const q = h.S.squads[i]; if (q.sab !== pid) return [];
    // Flaw ideas that never made it onto the wall must never show.
    return q.ideas.map(x => x.t).filter(t => !h.S.stickies.some(s => s.t === t));
  });
  const out = h.render();
  if (h.S.phase !== 'over') for (const q of h.S.squads) if (q.sab) assert.ok(!out.host.includes('was the Saboteur'), 'host screen does not name a Saboteur before the end');
  return out;
}

// ---- A full 8-player game: Blue catches its Saboteur, Red's gets away.
{
  const h = harness(game, 8, { seed: 7 });
  const [blue, red] = [members(h, 0), members(h, 1)];
  assert.deepEqual(blue, ['p1', 'p3', 'p5', 'p7'], 'squads alternate by seat');
  assert.deepEqual(red, ['p2', 'p4', 'p6', 'p8']);
  assert.ok(blue.includes(sabOf(h, 0)) && red.includes(sabOf(h, 1)), 'one Saboteur in each squad');
  assert.notEqual(h.S.squads[0].brief.name, h.S.squads[1].brief.name, 'squads get different briefs');
  assert.equal(h.S.phase, 'intro'); secretsSafe(h);
  const out = h.render();
  assert.ok(out.phones[sabOf(h, 0)].includes("You're the Saboteur"), 'Saboteur sees their role');
  assert.ok(!out.phones[blue.find(id => id !== sabOf(h, 0))].includes("You're the Saboteur"), 'Builders do not');
  // Ideas can be rerolled before planting.
  const idea0 = h.mine(sabOf(h, 0)).sab.idea;
  h.act(sabOf(h, 0), { type: 'idea' }); assert.notEqual(h.mine(sabOf(h, 0)).sab.idea, idea0);
  h.act(blue[0], { type: 'idea' }); // not a Saboteur: ignored
  for (const p of h.players) h.act(p.id, { type: 'ready' });
  assert.equal(h.S.phase, 'build', 'everyone ready starts the build');
  assert.equal(h.R.t.total, 240000, 'build uses the lobby time');

  // Build: everyone adds stickies. Blue's Saboteur plants a reworded flaw; Red's never does.
  const feats = ['Dark mode', 'One tap sign in', 'Share with friends', 'Offline mode', 'Weekly digest'];
  for (const id of [...blue, ...red]) for (const f of feats) h.act(id, { type: 'sticky', text: f + ' ' + id });
  assert.equal(h.S.stickies.filter(s => s.by === 'p1').length, 4, 'capped at 4 stickies each');
  h.act('p1', { type: 'sticky', text: '   ' }); assert.equal(h.S.stickies.filter(s => s.by === 'p1').length, 4);
  const p1s = h.S.stickies.find(s => s.by === 'p1'); h.act('p3', { type: 'unstick', id: p1s.id });
  assert.ok(h.S.stickies.includes(p1s), "can't remove someone else's sticky");
  h.act('p1', { type: 'unstick', id: p1s.id }); assert.ok(!h.S.stickies.includes(p1s), 'can remove your own');
  h.act(blue.find(id => id !== sabOf(h, 0)), { type: 'plant', text: 'not allowed' });
  assert.equal(h.S.squads[0].planted, null, 'only the Saboteur can plant');
  secretsSafe(h);
  h.act(sabOf(h, 0), { type: 'plant', text: 'Passwords are just your birthday' });
  const plantedBlue = h.S.stickies.find(s => s.id === h.S.squads[0].planted);
  assert.equal(plantedBlue.t, 'Passwords are just your birthday');
  h.act(sabOf(h, 0), { type: 'plant', text: 'twice' }); assert.equal(h.S.stickies.filter(s => s.planted).length, 1, 'plant once');
  assert.ok(!('planted' in h.view().stickies.find(s => s.id === plantedBlue.id)), 'planted sticky looks like any other');
  secretsSafe(h);
  const ph = h.render().phones;
  assert.ok(ph[sabOf(h, 0)].includes('your planted flaw'), 'Saboteur sees which sticky is theirs');
  assert.ok(!ph[blue.find(id => id !== sabOf(h, 0))].includes('your planted flaw'));
  // Build ends early when everyone's done; Red's flaw goes up automatically.
  h.act('p2', { type: 'done', on: '1' }); h.act('p2', { type: 'done', on: '0' }); assert.equal(h.S.done.p2, false, 'undo done');
  for (const p of h.players) h.act(p.id, { type: 'done', on: '1' });
  assert.equal(h.S.phase, 'pitch'); assert.equal(h.S.step, 'a');
  const plantedRed = h.S.stickies.find(s => s.id === h.S.squads[1].planted);
  assert.ok(plantedRed && plantedRed.sq === 1, "Red's flaw auto-planted at the end of the build");
  secretsSafe(h);

  // Pitch: a stale Next from the previous step is ignored; then Blue pitches, Red pitches, everyone rates.
  h.act('@host', { type: 'next', from: 'build' }); assert.equal(h.S.step, 'a', 'stale Next ignored');
  h.act('@host', { type: 'next', from: 'pitch:a' }); assert.equal(h.S.step, 'b'); secretsSafe(h);
  assert.ok(h.expire()); assert.equal(h.S.step, 'rate'); secretsSafe(h);
  for (const id of red) h.act(id, { type: 'rate', n: '2' });   // Red loves Blue's pitch
  for (const id of blue) h.act(id, { type: 'rate', n: '1' });
  h.act('p1', { type: 'rate', n: '7' }); assert.equal(h.S.rates.p1, 1, 'bad rating ignored');
  assert.equal(h.S.step, 'result'); assert.equal(h.S.squads[0].score, 2, 'Blue +2 for best pitch');
  secretsSafe(h);
  h.act('@host', { type: 'next', from: 'pitch:result' }); assert.equal(h.S.phase, 'review');

  // Review: Red's reviewers hit Blue's planted flaw and one ordinary sticky. Blue files two ordinary bugs.
  const blueWall = h.S.stickies.filter(s => s.sq === 0 && !s.planted), redWall = h.S.stickies.filter(s => s.sq === 1 && !s.planted);
  h.act('p2', { type: 'bug', sticky: plantedBlue.id, reason: '0' });
  h.act('p4', { type: 'bug', sticky: plantedBlue.id, reason: '0' }); assert.equal(h.S.bugs.length, 1, 'one bug per sticky');
  h.act('p4', { type: 'bug', sticky: blueWall[0].id, reason: '1' });
  h.act('p4', { type: 'bug', sticky: redWall[0].id, reason: '1' }); assert.equal(h.S.bugs.length, 2, "can't bug your own wall");
  h.act('p4', { type: 'bug', sticky: blueWall[1].id, reason: '9' }); assert.equal(h.S.bugs.length, 2, 'unknown reason ignored');
  h.act('p1', { type: 'bug', sticky: redWall[0].id, reason: '0' });
  h.act('p1', { type: 'bug', sticky: redWall[1].id, reason: '2' });
  h.act('p1', { type: 'bug', sticky: redWall[2].id, reason: '2' }); assert.equal(h.S.bugs.filter(b => b.by === 'p1').length, 2, 'two bugs each');
  const b3 = h.S.bugs.find(b => b.by === 'p1' && b.sticky === redWall[1].id);
  h.act('p1', { type: 'unbug', id: b3.id }); assert.equal(h.S.bugs.filter(b => b.by === 'p1').length, 1, 'take a bug back');
  h.act('p1', { type: 'bug', sticky: redWall[1].id, reason: '1' });
  secretsSafe(h);
  assert.ok(h.render().phones.p2.includes('Bug by'), 'reviewers see bugs filed');
  for (const p of h.players) h.act(p.id, { type: 'done', on: '1' });
  assert.equal(h.S.phase, 'defend');
  assert.equal(h.S.bugs.find(b => b.sticky === plantedBlue.id).res, 'flaw', 'planted flaw bug is automatic');
  assert.equal(h.S.squads[1].score, 3, 'Red +3 for finding the planted flaw');
  secretsSafe(h);

  // Defend: Blue defends its ordinary bug 3-1 (the Saboteur accepts). Red ties 2-2 on one bug (Accept) and defends the other.
  const blueBug = h.S.bugs.find(b => b.sq === 0 && !b.res), redBugs = h.S.bugs.filter(b => b.sq === 1);
  h.act('p2', { type: 'defend', bug: blueBug.id, choice: 'def' }); assert.equal(Object.keys(blueBug.votes).length, 0, "can't vote on the other squad's bugs");
  for (const id of blue) h.act(id, { type: 'defend', bug: blueBug.id, choice: id === sabOf(h, 0) ? 'acc' : 'def' });
  red.forEach((id, k) => h.act(id, { type: 'defend', bug: redBugs[0].id, choice: k < 2 ? 'def' : 'acc' }));
  assert.equal(h.S.phase, 'defend'); secretsSafe(h);
  for (const id of red) h.act(id, { type: 'defend', bug: redBugs[1].id, choice: 'def' });
  assert.equal(h.S.phase, 'verdict', 'all votes in moves on');
  assert.equal(blueBug.res, 'def'); assert.equal(redBugs[0].res, 'acc', 'a tie counts as Accept'); assert.equal(redBugs[1].res, 'def');
  assert.equal(h.S.squads[0].score, 2 + 1 + 1, 'Blue: pitch 2, defended 1, Red accepted 1');
  assert.equal(h.S.squads[1].score, 3 + 1, 'Red: flaw 3, defended 1');
  const vv = h.view(); assert.ok(vv.stickies.find(s => s.id === plantedRed.id).planted, 'planted stickies revealed at the verdicts');
  assert.ok(vv.bugs.find(b => b.id === blueBug.id).acc.includes(sabOf(h, 0)), 'squad sees who accepted');
  assert.ok(h.S.log.some(l => l.includes('missed the planted flaw')), 'missed flaw logged');
  secretsSafe(h);

  // Who planted it: Blue votes its Saboteur out; Red splits so its Saboteur slips away.
  h.act('@host', { type: 'next', from: 'verdict' }); assert.equal(h.S.phase, 'who'); secretsSafe(h);
  const bs = sabOf(h, 0), rs = sabOf(h, 1);
  h.act(blue[0], { type: 'vote', target: blue[0] }); assert.equal(h.S.votes[blue[0]], undefined, "can't vote for yourself");
  h.act(blue[0], { type: 'vote', target: red[0] }); assert.equal(h.S.votes[blue[0]], undefined, 'only your own squad');
  for (const id of blue) h.act(id, { type: 'vote', target: id === bs ? blue.find(x => x !== bs) : bs });
  const redHonest = red.filter(id => id !== rs);
  h.act(rs, { type: 'vote', target: redHonest[0] });
  h.act(redHonest[0], { type: 'vote', target: redHonest[1] });
  h.act(redHonest[1], { type: 'vote', target: redHonest[0] });
  assert.equal(h.S.phase, 'who'); secretsSafe(h);
  h.act(redHonest[2], { type: 'vote', target: rs });
  assert.equal(h.S.phase, 'over');
  const v = h.view(); assert.ok(v.over);
  assert.ok(v.result[0].caught, 'Blue caught its Saboteur'); assert.equal(v.result[0].sab, bs);
  assert.ok(!v.result[1].caught, 'Red Saboteur escaped'); assert.equal(v.result[1].sab, rs);
  assert.equal(h.S.squads[0].score, 4 + 3 + 2, 'Blue: +3 catch, +2 from Red escape');
  assert.equal(h.S.squads[1].score, 4);
  assert.equal(v.win, 0);
  const end = h.render();
  assert.ok(end.host.includes('wins too'), "Red's Saboteur wins because Red lost");
  assert.ok(end.phones[rs].includes('You win!'), "Red's Saboteur phone says they won");
  assert.ok(end.phones[bs].includes('Your squad won'), "Blue's Saboteur lost");
  h.act('p1', { type: 'vote', target: 'p3' }); assert.ok(h.view().over, 'nothing happens after the end');
}

// ---- Timeouts all the way, 4 players, pitches off: no bugs, no votes. Saboteurs escape.
{
  const h = harness(game, 4, { opts: { pitch: 0, build: 180 }, seed: 3 });
  assert.equal(h.S.phase, 'intro'); secretsSafe(h);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'build'); assert.equal(h.R.t.total, 180000); secretsSafe(h);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'review', 'no pitch when switched off');
  assert.equal(h.S.stickies.filter(s => s.planted).length, 2, 'both flaws auto-planted');
  secretsSafe(h);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'verdict', 'no bugs: straight to the verdicts'); secretsSafe(h);
  assert.equal(h.S.log.filter(l => l.includes('missed the planted flaw')).length, 2);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'who'); secretsSafe(h);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'over'); h.render();
  const v = h.view();
  assert.ok(!v.result[0].caught && !v.result[1].caught, 'no votes: both got away');
  assert.equal(h.S.squads[0].score, 2); assert.equal(h.S.squads[1].score, 2);
  assert.equal(v.win, -1, 'dead even');
  assert.ok(h.render().host.includes('Dead even'));
}

// ---- Timeouts with pitches on, partial actions in each timed phase, and host Next.
{
  const h = harness(game, 6, { seed: 11 });
  h.act('@host', { type: 'next', from: 'intro' }); assert.equal(h.S.phase, 'build');
  h.act('p1', { type: 'sticky', text: '<b>Bold</b> & "quoted"' });
  assert.ok(h.render().host.includes('&lt;b&gt;Bold&lt;/b&gt; &amp; &quot;quoted&quot;'), 'typed text is escaped');
  assert.ok(h.expire()); assert.equal(h.S.step, 'a'); h.render();
  assert.ok(h.expire()); assert.equal(h.S.step, 'b');
  assert.ok(h.expire()); assert.equal(h.S.step, 'rate');
  h.act('p2', { type: 'rate', n: '0' });          // only one rating: Blue average 0, Red none
  assert.ok(h.expire()); assert.equal(h.S.step, 'result'); h.render();
  assert.equal(h.S.pitch.win, 2, 'Blue 0 vs no ratings counts as a tie');
  assert.ok(h.expire()); assert.equal(h.S.phase, 'review');
  const target = h.S.stickies.find(s => s.sq === 1 && !s.planted);
  h.act('p1', { type: 'bug', sticky: target.id, reason: '0' });
  assert.ok(h.expire()); assert.equal(h.S.phase, 'defend'); h.render();
  assert.ok(h.expire()); assert.equal(h.S.phase, 'verdict');
  assert.equal(h.S.bugs[0].res, 'acc', 'no defend votes counts as Accept');
  h.render();
  assert.ok(h.expire()); assert.equal(h.S.phase, 'who');
  assert.ok(h.expire()); assert.ok(h.view().over); h.render();
}

// ---- 12 players; a Saboteur leaves mid-build, so that squad skips the vote.
{
  const h = harness(game, 12, { seed: 5 });
  assert.equal(members(h, 0).length, 6); assert.equal(members(h, 1).length, 6);
  const roles = members(h, 0).map(id => h.S.role[id]); assert.equal(new Set(roles).size, 6, 'reviewer cards are different within a squad');
  for (const p of h.players) h.act(p.id, { type: 'ready' });
  for (const p of h.players) for (let k = 0; k < 5; k++) h.act(p.id, { type: 'sticky', text: `Idea ${k} from ${p.id}` });
  assert.equal(h.S.stickies.filter(s => s.sq === 0 && s.by !== '@brief').length, 20, 'wall capped at 20 stickies');
  h.render(); secretsSafe(h);
  const gone = sabOf(h, 1);
  game.leave(h.S, gone, h.ctx());
  assert.equal(h.S.squads[1].sab, null); assert.ok(!members(h, 1).includes(gone));
  secretsSafe(h);
  for (const p of h.players) if (p.id !== gone) h.act(p.id, { type: 'done', on: '1' });
  assert.equal(h.S.phase, 'pitch'); assert.equal(h.S.stickies.filter(s => s.planted).length, 1, 'no plant from a Saboteur who left');
  h.act('@host', { type: 'next', from: 'pitch:a' }); h.act('@host', { type: 'next', from: 'pitch:b' });
  for (const p of h.players) if (p.id !== gone) h.act(p.id, { type: 'rate', n: '1' });
  assert.equal(h.S.step, 'result'); h.act('@host', { type: 'next', from: 'pitch:result' });
  for (const p of h.players) if (p.id !== gone) h.act(p.id, { type: 'done', on: '1' });
  assert.equal(h.S.phase, 'verdict');
  h.act('@host', { type: 'next', from: 'verdict' }); assert.equal(h.S.phase, 'who');
  assert.deepEqual(h.view().voting, [true, false]);
  const out = h.render(); assert.ok(out.phones[members(h, 1)[0]].includes('No vote for you'));
  for (const id of members(h, 0)) h.act(id, { type: 'vote', target: members(h, 0).find(x => x !== id) });
  assert.equal(h.S.phase, 'over', 'only Blue had to vote'); const v = h.view();
  assert.ok(v.result[1].gone); h.render();
}

console.log('ship-it: all checks passed');
