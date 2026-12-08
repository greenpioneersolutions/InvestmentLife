// Run a game module's rules under Node, the way shared/room.js does on the big screen, without a browser.
// Usage in a sim:  const h = harness(game, 5); h.act('p1', {type:'ready'}); h.expire(); h.render();
import assert from 'node:assert/strict';

const COLORS = ['#e0392b', '#2369d1', '#1d8a4e', '#b8590a', '#7b3fd1', '#c2185b', '#00838f', '#6d4c41', '#3f51b5', '#7a8a00', '#d84315', '#455a64'];

export function harness(game, n, { opts = {}, seed = 1 } = {}) {
  let s = seed;
  const rand = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646 };
  const players = Array.from({ length: n }, (_, i) => ({ id: 'p' + (i + 1), name: 'Player' + (i + 1), color: COLORS[i % COLORS.length] }));
  const R = { t: null, now: 1_700_000_000_000, opts: Object.fromEntries((game.options || []).map(o => [o.key, o.def ?? o.choices[0][0]])) };
  Object.assign(R.opts, opts);
  const ctx = () => ({
    now: R.now, rand, players, byId: Object.fromEntries(players.map(p => [p.id, p])), opts: R.opts,
    timer(sec) { R.t = { end: R.now + sec * 1000, total: sec * 1000 } }, stopTimer() { R.t = null },
    left() { return R.t ? Math.max(0, Math.ceil((R.t.end - R.now) / 1000)) : null },
  });
  const S = game.setup(players, R.opts, ctx());
  assert.ok(S && typeof S === 'object', 'setup returns a state object');
  JSON.stringify(S);   // state must be plain JSON (it is saved and restored)
  const h = {
    S, players, R, ctx, rand,
    act(pid, a) { game.act(h.S, pid, a, ctx()); JSON.parse(JSON.stringify(h.S)); return h },
    // Jump the clock to the end of the running timer and fire timeout, like the host loop.
    expire() { if (!R.t) return false; R.now = R.t.end; R.t = null; game.timeout && game.timeout(h.S, ctx()); return true },
    advance(ms) { R.now += ms; if (R.t && R.now >= R.t.end) { R.t = null; game.timeout && game.timeout(h.S, ctx()) } if (game.tick) game.tick(h.S, ctx()) },
    view() { return game.view(h.S, ctx()) },
    mine(pid) { return game.mine ? game.mine(h.S, pid, ctx()) : {} },
    // Draw every screen. Throws if any view breaks. Returns the html so a sim can check what's shown.
    render() {
      const v = JSON.parse(JSON.stringify(game.view(h.S, ctx())));
      const pub = players.map(p => ({ ...p, on: true, in: true }));
      const c = { players: pub, all: pub, byId: Object.fromEntries(pub.map(p => [p.id, p])), esc: x => String(x), left: ctx().left(), paused: false, opts: R.opts };
      const out = { host: game.host(v, c), phones: {} };
      assert.equal(typeof out.host, 'string', 'host() returns html');
      for (const p of players) { const me = JSON.parse(JSON.stringify(h.mine(p.id) ?? {})); out.phones[p.id] = game.phone(v, me, { ...c, pid: p.id, ui: {} }); assert.equal(typeof out.phones[p.id], 'string', 'phone() returns html') }
      return out;
    },
    // Secret check: no other player's private view may leak into the public view.
    noLeak(secretOf) {
      const pub = JSON.stringify(game.view(h.S, ctx()));
      for (const p of players) for (const sec of [].concat(secretOf(p.id, h.S) || [])) assert.ok(!pub.includes(JSON.stringify(sec)), `public view leaks ${p.id}'s secret ${JSON.stringify(sec)}`);
    },
  };
  return h;
}
export { assert };
