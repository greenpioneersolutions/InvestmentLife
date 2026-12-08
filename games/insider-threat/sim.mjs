// node games/insider-threat/sim.mjs — plays Insider Threat headlessly and checks the rules and the secrets.
import game from './game.js';
import { harness, assert } from '../../tools/harness.mjs';
import { esc } from '../../shared/util.js';

const ROOMS = ['Server Room', 'Design Lab', 'War Room', 'Kitchen', 'Deploy Bay'];
const J = x => JSON.parse(JSON.stringify(x));

// ---- a tiny phone driver: draws a phone with its own ui state and taps buttons the way shared/room.js does
function phoneHTML(h, pid, ui) {
  const pub = h.players.map(p => ({ ...p, on: true, in: true }));
  return game.phone(J(h.view()), J(h.mine(pid)), { players: pub, all: pub, byId: Object.fromEntries(pub.map(p => [p.id, p])), esc, left: null, paused: false, opts: h.R.opts, pid, ui });
}
function buttons(html) {
  const out = [];
  for (const m of html.matchAll(/<button([^>]*)>([\s\S]*?)<\/button>/g)) {
    const a = {}; for (const d of m[1].matchAll(/data-([\w-]+)="([^"]*)"/g)) a[d[1]] = d[2];
    const lab = (m[1].match(/aria-label="([^"]*)"/) || [])[1] || '';
    out.push({ a, html: m[2], lab, disabled: /\sdisabled(\s|$)/.test(m[1]) });
  }
  return out;
}
function tap(h, pid, ui, b) {
  assert.ok(b, 'button exists'); assert.ok(!b.disabled, 'button is enabled');
  if (b.a.ui) ui[b.a.ui] = 'v' in b.a ? b.a.v : !ui[b.a.ui];
  if (b.a.act) { const a = { ...b.a, type: b.a.act }; delete a.act; delete a.ui; delete a.v; h.act(pid, a) }
}
const find = (h, pid, ui, pred) => buttons(phoneHTML(h, pid, ui)).find(pred);
function wait(h, ms) { for (let t = 0; t < ms; t += 1000) h.advance(1000) }
function move(h, pid, room) { tap(h, pid, {}, find(h, pid, {}, b => b.a.act === 'move' && b.a.room === room)) }
// Do the task in the player's current room through the phone screen. Returns true if it was done.
function solve(h, pid) {
  const t = h.mine(pid).task; if (!t) return false;
  const ui = {}, k = 'k' + t.id;
  wait(h, t.room === 'Deploy Bay' ? 4000 : 2000);
  if (t.room === 'Server Room') for (const [n] of t.L) {
    tap(h, pid, ui, find(h, pid, ui, b => b.a.ui === k && b.lab.startsWith('Port') && b.lab.endsWith(', ' + n)));
    tap(h, pid, ui, find(h, pid, ui, b => b.a.ui === k && b.lab.startsWith('Jack') && b.lab.endsWith(', ' + n)));
  }
  else if (t.room === 'Design Lab') [...t.want].forEach((w, i) => { if (w === '1') tap(h, pid, ui, buttons(phoneHTML(h, pid, ui)).filter(b => b.a.ui === k)[i]) });
  else if (t.room === 'War Room') t.pages.forEach(([sev, txt], i) => { if (sev === 'P1') tap(h, pid, ui, find(h, pid, ui, b => b.a.ui === k && b.html.includes(esc(txt)))) });
  else if (t.room === 'Kitchen') {
    // A wrong first tap resets the order.
    tap(h, pid, ui, find(h, pid, ui, b => b.a.ui === k && b.html.includes(t.steps[3])));
    assert.equal(ui[k], 'x'); assert.ok(phoneHTML(h, pid, ui).includes('Wrong order'));
    for (const s of t.steps) tap(h, pid, ui, find(h, pid, ui, b => b.a.ui === k && b.html.includes(esc(s))));
  }
  else tap(h, pid, ui, find(h, pid, ui, b => b.a.act === 'task'));
  return !h.mine(pid).task;
}
const insiders = h => h.S.order.filter(id => h.S.role[id] === 'ins');
const engineers = h => h.S.order.filter(id => h.S.role[id] === 'eng');
const rolesPhase = h => ['roles', 'work', 'meet', 'vote'].includes(h.S.phase);
function secrets(h) {
  h.render();
  if (rolesPhase(h)) {
    h.noLeak(pid => [h.S.role[pid], { [pid]: h.S.role[pid] }, ...(h.S.role[pid] === 'ins' ? [pid + ':ins'] : [])]);
    const pub = JSON.stringify(h.view());
    assert.ok(!/insider|"ins"|"eng"|"role"/i.test(pub.replace(/Insiders? among|nIns|insOut|"phase":"roles"/g, '')), 'no roles in the public view: ' + pub.slice(0, 300));
    // The public view is the same whoever the Insider is.
    const S2 = J(h.S), [i0] = insiders(h), e0 = engineers(h).find(id => !h.S.out[id]);
    if (i0 && e0) { S2.role[i0] = 'eng'; S2.role[e0] = 'ins'; assert.deepEqual(game.view(S2, h.ctx()), h.view(), 'view does not depend on who the Insider is') }
  }
  if (h.S.phase === 'vote') {
    h.noLeak(pid => h.S.votes[pid] ? [{ [pid]: h.S.votes[pid] }, { voter: pid, target: h.S.votes[pid] }] : []);
    const v = h.view(); assert.ok(!v.reveal || v.reveal.shift !== h.S.shift, 'no tally before the vote closes');
    // The public view is the same whatever people voted.
    const S2 = J(h.S); for (const k in S2.votes) S2.votes[k] = 'skip'; assert.deepEqual(game.view(S2, h.ctx()), v, 'view does not depend on the votes');
  }
  // Engineers never see another player's role.
  for (const id of engineers(h)) { const m = h.mine(id); assert.ok(!m.mates && !m.targets, 'engineer has no Insider info') }
}
function toWork(h) {
  assert.equal(h.S.phase, 'roles'); secrets(h);
  for (const p of h.players) { h.act(p.id, { type: 'ready' }); }
  assert.equal(h.S.phase, 'work'); secrets(h);
}
function voteAll(h, choose) {
  for (const id of h.S.order.filter(id => !h.S.out[id])) {
    if (h.S.phase !== 'vote') break;
    const t = choose(id), ui = {};
    tap(h, id, ui, find(h, id, ui, b => b.a.ui === 'vt' && b.a.v === t));
    const btn = find(h, id, ui, b => b.a.act === 'vote'); assert.equal(btn.a.target, t);
    tap(h, id, ui, btn);
    if (h.S.phase === 'vote') { secrets(h); assert.ok(phoneHTML(h, id, {}).includes('Vote locked in')) }
  }
}

// ---- 1. Engineers catch the Insider: lockout, alarm, meeting, sealed vote.
{
  const h = harness(game, 6, { seed: 7 });
  assert.equal(h.S.nIns, 1); assert.equal(h.S.goal, 5 * 8);
  toWork(h);
  const [ins] = insiders(h), eng = engineers(h), [vic, finder, ...rest] = eng;
  assert.equal(h.mine(ins).role, 'ins'); assert.ok(phoneHTML(h, ins, {}).includes('Lock someone out'));
  assert.equal(h.view().heads.Kitchen, 6);
  // Everyone does a task; the Insider's is fake.
  for (const id of h.S.order) solve(h, id);
  assert.equal(h.S.prog, 5, 'five engineer tasks count, the fake does not'); assert.equal(h.S.fakes[ins], 1);
  assert.ok(phoneHTML(h, vic, {}).includes('Task done here'));
  // Spread out; the Insider follows the victim into the Server Room.
  rest.forEach((id, i) => move(h, id, ROOMS[[1, 2, 4][i]]));
  move(h, finder, 'Design Lab'); move(h, vic, 'Server Room'); move(h, ins, 'Server Room');
  assert.deepEqual(h.mine(vic).here.map(x => x.id), [ins], 'phones show who is in your room');
  assert.ok(!h.mine(finder).here.some(x => x.id === ins), 'and only your room');
  // Cooldown: not before 15 s into the shift.
  h.act(ins, { type: 'lock', target: vic }); assert.ok(!h.S.out[vic], 'cooldown blocks an early lockout');
  assert.ok(h.mine(ins).cd > 0); h.render();
  wait(h, 15000);
  assert.equal(h.mine(ins).cd, 0); assert.deepEqual(h.mine(ins).targets, [vic]);
  h.act(ins, { type: 'lock', target: 'nobody' }); h.act(rest[0], { type: 'lock', target: vic }); assert.ok(!h.S.out[vic], 'only the Insider, only real targets');
  const before = JSON.stringify(h.view());
  tap(h, ins, { lk: vic }, find(h, ins, { lk: vic }, b => b.a.act === 'lock'));
  assert.ok(h.S.out[vic]); assert.equal(h.S.phase, 'work');
  assert.equal(JSON.stringify(h.view()), before, 'a lockout changes nothing on the big screen until the meeting');
  secrets(h);
  assert.ok(phoneHTML(h, vic, {}).includes('You were locked out'));
  h.act(vic, { type: 'move', room: 'Kitchen' }); assert.equal(h.S.at[vic], 'Server Room', 'locked out badges stay put');
  h.act(ins, { type: 'lock', target: finder }); // cooldown again, and not in the room
  // The finder walks in, sees the badge, raises the alarm.
  move(h, finder, 'Server Room');
  assert.ok(h.mine(finder).body); assert.ok(h.mine(finder).here.find(x => x.id === vic).out);
  const fh = h.mine(finder).hist; assert.deepEqual(fh[fh.length - 1].body, [vic], 'the record notes the badge you found');
  tap(h, finder, {}, find(h, finder, {}, b => b.a.act === 'alarm'));
  assert.equal(h.S.phase, 'meet'); secrets(h);
  const v = h.view(); assert.equal(v.meet.kind, 'alarm'); assert.deepEqual(v.meet.bodies, [{ id: vic, room: 'Server Room' }]); assert.equal(v.meet.by, finder);
  assert.ok(h.render().host.includes('Emergency meeting'));
  // Where-were-you records: the victim's own phone shows its history; the Insider's shows the victim.
  assert.ok(h.mine(ins).hist.some(e => e.r === 'Server Room' && e.saw.includes(vic)));
  for (const id of h.S.order.filter(id => !h.S.out[id])) h.act(id, { type: 'ready' });
  assert.equal(h.S.phase, 'vote');
  h.act(vic, { type: 'vote', target: ins }); assert.equal(h.S.votes[vic], undefined, 'locked out players do not vote');
  h.act(finder, { type: 'vote', target: finder }); assert.equal(h.S.votes[finder], undefined, 'no voting for yourself');
  voteAll(h, id => id === ins ? finder : ins);
  assert.equal(h.S.phase, 'over'); assert.equal(h.S.winner, 'eng'); assert.equal(h.S.why, 'caught');
  const end = h.view(); assert.ok(end.over); assert.equal(end.reveal.ej, ins); assert.equal(end.reveal.role, 'ins');
  assert.equal(end.end.role[ins], 'ins'); assert.equal(end.end.locks[0].by, ins);
  const r = h.render(); assert.ok(r.host.includes('The Engineers win')); assert.ok(r.phones[ins].includes('You lose')); assert.ok(r.phones[finder].includes('You win'));
  h.act(ins, { type: 'move', room: 'Kitchen' }); assert.equal(h.S.phase, 'over', 'nothing moves after the end');
}

// ---- 2. The Insider wins: a wrong vote, then a second lockout evens the numbers. Timers drive the phases.
{
  const h = harness(game, 5, { seed: 3 });
  assert.equal(h.S.phase, 'roles'); h.render();
  assert.ok(h.expire()); assert.equal(h.S.phase, 'work', 'the roles timer starts the shift');
  const [ins] = insiders(h); let [a, b, c, d] = engineers(h);
  move(h, a, 'War Room'); move(h, ins, 'War Room');
  move(h, b, 'War Room'); // a witness
  wait(h, 16000);
  h.act(ins, { type: 'lock', target: a }); assert.ok(h.S.out[a]);
  assert.ok(h.mine(b).note.includes('right here'), 'witnesses are told'); assert.ok(phoneHTML(h, b, {}).includes('Raise the alarm'));
  assert.ok(!h.mine(c).note, 'others are not');
  secrets(h);
  // Nobody reports; the shift timer runs out and the meeting starts anyway.
  assert.ok(h.expire()); assert.equal(h.S.phase, 'meet'); assert.equal(h.view().meet.kind, 'alarm'); assert.equal(h.view().meet.by, null);
  secrets(h);
  assert.ok(h.expire()); assert.equal(h.S.phase, 'vote'); secrets(h);
  // The team gets it wrong and escorts out b. The Insider's vote is sealed like everyone's.
  h.act(ins, { type: 'vote', target: b }); h.act(c, { type: 'vote', target: b }); secrets(h);
  h.act(d, { type: 'vote', target: 'skip' });
  assert.equal(h.S.phase, 'vote', 'b has not voted yet'); assert.ok(h.expire(), 'the vote timer closes the vote');
  assert.equal(h.S.phase, 'reveal'); assert.equal(h.view().reveal.ej, b); assert.equal(h.view().reveal.role, 'eng');
  assert.deepEqual(h.view().reveal.none, [b]); h.render();
  assert.ok(h.expire()); assert.equal(h.S.phase, 'work'); assert.equal(h.S.shift, 2);
  assert.equal(h.view().heads.Kitchen, 3, 'out players are off the floor'); assert.ok(!h.S.at[a] && !h.S.at[b]);
  move(h, c, 'Deploy Bay'); move(h, ins, 'Deploy Bay');
  wait(h, 16000);
  h.act(ins, { type: 'lock', target: c });
  assert.equal(h.S.phase, 'over'); assert.equal(h.S.winner, 'ins'); assert.equal(h.S.why, 'outnumber');
  const r = h.render(); assert.ok(r.host.includes('The Insider wins')); assert.ok(r.phones[ins].includes('You win'));
  assert.equal(h.view().end.locks.length, 2); assert.deepEqual(h.view().end.locks[0].wit, [b]);
}

// ---- 3. Engineers fill the task bar. Stand-up meetings with skips in between.
{
  const h = harness(game, 5, { seed: 11, opts: { goal: 6 } });
  assert.equal(h.S.goal, 24);
  toWork(h);
  const [ins] = insiders(h);
  let shifts = 0;
  while (h.S.phase !== 'over' && shifts < 6) {
    shifts++;
    for (let step = 0; step < ROOMS.length && h.S.phase === 'work'; step++) {
      for (const id of h.S.order) { if (h.S.phase !== 'work') break; const room = ROOMS[(step + h.S.order.indexOf(id)) % ROOMS.length]; if (h.S.at[id] !== room) move(h, id, room); solve(h, id) }
      secrets(h);
    }
    if (h.S.phase === 'over') break;
    // Nobody locked out: the shift ends in a stand-up, everyone skips.
    assert.ok(h.expire()); assert.equal(h.S.phase, 'meet'); assert.equal(h.view().meet.kind, 'standup');
    assert.ok(h.render().host.includes('Stand-up'));
    h.act('@host', { type: 'callvote' }); assert.equal(h.S.phase, 'vote');
    voteAll(h, () => 'skip');
    assert.equal(h.S.phase, 'reveal'); assert.equal(h.view().reveal.ej, null); h.render();
    h.act('@host', { type: 'next' }); assert.equal(h.S.phase, 'work');
  }
  assert.equal(h.S.phase, 'over'); assert.equal(h.S.winner, 'eng'); assert.equal(h.S.why, 'tasks');
  assert.ok(h.S.prog >= 24); assert.ok(h.S.fakes[ins] > 0, 'the Insider faked tasks');
  assert.equal(Object.values(h.S.tasksBy).reduce((s, n) => s + n, 0), h.S.prog);
  assert.ok(h.render().host.includes('Every task is done'));
  console.log(`  tasks win after ${shifts} shift(s)`);
}

// ---- 4. Two Insiders at 8+, never at 7; partners know each other and can't lock each other out.
{
  const h7 = harness(game, 7, { opts: { insiders: 2 } }); assert.equal(h7.S.nIns, 1);
  const h = harness(game, 8, { seed: 5, opts: { insiders: 2 } });
  assert.equal(h.S.nIns, 2); assert.equal(h.S.goal, 6 * 8);
  const [i1, i2] = insiders(h);
  assert.deepEqual(h.mine(i1).mates, [i2]); assert.ok(phoneHTML(h, i1, {}).includes('fellow Insider'));
  toWork(h);
  wait(h, 16000);
  assert.ok(!h.mine(i1).targets.includes(i2)); h.act(i1, { type: 'lock', target: i2 }); assert.ok(!h.S.out[i2]);
  // A player whose phone died is removed mid-vote; the vote still closes.
  h.expire(); h.act('@host', { type: 'callvote' }); assert.equal(h.S.phase, 'vote');
  const live = h.S.order.slice(); const gone = live[live.length - 1];
  for (const id of live.slice(0, -1)) h.act(id, { type: 'vote', target: 'skip' });
  assert.equal(h.S.phase, 'vote'); secrets(h);
  game.leave(h.S, gone, h.ctx()); assert.equal(h.S.phase, 'reveal', 'vote closes once everyone left has voted');
  assert.ok(!h.S.order.includes(gone)); h.render();
}

// ---- 5. Pause safety: the shift clock never jumps more than 2 s, so a long pause doesn't burn the cooldown.
{
  const h = harness(game, 5); toWork(h);
  const [ins] = insiders(h);
  h.R.now += 10 * 60 * 1000; h.R.t.end += 10 * 60 * 1000; h.advance(0); // a 10 minute pause: the kit freezes its timer too
  assert.ok(h.S.clock <= 2000); assert.ok(h.mine(ins).cd >= 13);
  h.act('@host', { type: 'next' }); assert.equal(h.S.phase, 'work', 'host buttons only work in their phase');
  // A last tap that never reached the host: the phone still knows the task is solved and offers Finish.
  const e = engineers(h)[0], t = h.mine(e).task; assert.equal(t.room, 'Kitchen');
  const ui = { ['k' + t.id]: '4' }, fin = find(h, e, ui, b => b.a.act === 'task');
  assert.ok(fin && fin.html.includes('Finish task')); tap(h, e, ui, fin); assert.equal(h.S.prog, 1);
  // Deploy Bay can't be approved before its pipeline has run.
  move(h, e, 'Deploy Bay'); const d = h.mine(e).task; h.act(e, { type: 'task', id: String(d.id) }); assert.equal(h.S.prog, 1);
  assert.ok(find(h, e, {}, b => b.html.includes('Pipeline running')).disabled);
  wait(h, 4000); assert.ok(h.mine(e).task.ready); h.act(e, { type: 'task', id: String(d.id) }); assert.equal(h.S.prog, 2);
}
console.log('insider-threat: all checks passed');
