# Team Games party kit

Every multiplayer game in `games/<id>/` runs on `shared/room.js`. A game supplies its **rules** and two **views** (big screen and phone). The kit does the rest: landing page, lobby with QR code, realtime, private per-player views, timers, pause, +30s, skip, saves (localStorage and Supabase), moving the host to another computer, phone rejoin, kicking a dead seat, and "Play again".

No build step. Plain ES modules, served as static files (GitHub Pages).

```
index.html, hub/          the hub: game shelf + "Enter a game code"
games/registry.js         the shelf's list of games
games/<id>/index.html     loads the kit and the game (copy games/in-sync/index.html)
games/<id>/game.js        the game module (this doc)
games/<id>/sim.mjs        headless rules test: node games/<id>/sim.mjs  (npm test runs them all)
games/<id>/demo.html      the original single-player prototype, kept as a solo practice mode
shared/                   the kit: room.js, net.js, seal.js, dom.js, util.js, kit.css
tools/harness.mjs         runs a game module under Node for sims
```

Investment Life predates the kit. It still runs from the root files (`app.js`, `engine.js`, `host.js` …); its page is `games/investment-life/index.html`.

## How a game runs

- The **host** (big screen, `?host=CODE`) holds the only real game state `S` and runs every rule. Phones never run rules.
- Each **phone** (`?play=CODE`) sends actions and draws what the host sends.
- The host broadcasts a public **view** of `S` to everyone, plus a private **mine** view sealed for each player with a key only that phone has (ECDH + AES-GCM). Hidden roles, hands and keys are safe from dev tools. **Never put a secret in `view`.**
- Actions from phones are sealed too, so votes and secret moves can't be read off the channel.
- The channel is `tg-CODE` on Supabase Realtime (or a BroadcastChannel with `?local`).

## The game module

`games/<id>/game.js` default-exports one object:

```js
export default {
  id: 'in-sync',                 // folder name, also used in saves and the hub
  name: 'In Sync',
  tagline: 'One line for the shelf and the lobby.',
  players: '2 to 8 players',     // display text
  time: '20 min',
  min: 2, max: 8,                // Start is disabled below min; the lobby stops at max
  theme: { acc: '#0f5c56', acc2: '#ff6b57', font: 'Fraunces, serif' },   // also bg, ink, mut, pan, line, accInk
  rules: ['How to play, one step per line. Shown on the landing page, lobby and phones.'],
  options: [{ key: 'lives', label: 'Starting lives', choices: [[3, '3 lives'], [2, '2 lives']], def: 3 }],
  lateJoin: false,               // optional: true + join() lets people join mid-game
  css: `...`,                    // the game's own styles; prefix every class (e.g. .is-) so games never clash

  // ---- rules (run on the host only; must be plain functions over plain JSON) ----
  setup(players, opts, ctx) { return S },      // players: [{id, name, color}] in seat order
  act(S, pid, action, ctx) { },                // mutate S. pid is a player id, or '@host' for a big-screen button
  timeout(S, ctx) { },                         // optional: the timer from ctx.timer() ran out
  tick(S, ctx) { return changed },             // optional: every 250 ms while playing; return true if S changed
  skip(S, ctx) { },                            // optional: Host menu "Skip ahead" when no timer is running
  leave(S, pid, ctx) { },                      // optional: the host removed a player mid-game
  join(S, player, ctx) { },                    // optional, with lateJoin: add a player mid-game (return false to refuse)

  // ---- what people see ----
  view(S, ctx) { return publicView },          // everyone, including the big screen. Set over: true at game end.
  mine(S, pid, ctx) { return privateView },    // only that player's phone. Omit mine() if nothing is secret.
  host(v, c) { return html },                  // big screen, from the public view only
  phone(v, me, c) { return html },             // a phone: public view + its private view
  bindPhone(el, k) { },                        // optional, rarely needed: custom input (drawing, drag). k.send(action)
};
```

`S`, `view` and `mine` must be plain JSON (no Maps, Sets, functions, class instances, `undefined` holes). `S` is saved every second and restored after a refresh.

### ctx (rules)

| | |
|---|---|
| `ctx.now` | ms timestamp. Use it, not `Date.now()`, so sims can control time. |
| `ctx.rand()` | random 0–1. Use it, not `Math.random()`, so sims are repeatable. |
| `ctx.players`, `ctx.byId` | players in this game: `{id, name, color}` |
| `ctx.opts` | lobby options |
| `ctx.timer(seconds)` | start the one round timer. When it runs out, `timeout(S, ctx)` is called once. Calling it again replaces it. |
| `ctx.stopTimer()` | clear it (for example when everyone answered early) |
| `ctx.left()` | seconds left, or null |

There is **one timer**, owned by the kit, so Pause, +30s and "End this timer now" work in every game for free. Use it for every timed phase: set it when a phase starts; in `timeout` move to the next phase, which usually sets a new timer. When everyone has acted early, move on yourself and call `ctx.timer` for the next phase, or `ctx.stopTimer()`.

Players can drop out or reload. A phone that reloads gets the same seat back. Don't wait forever on one player: timed phases should end on the timer, and untimed waits should have a big-screen button (`data-hact`) to move on.

### c (views)

`host(v, c)` and `phone(v, me, c)` get `c.players` (in this game, with `on` false when their phone is away), `c.all`, `c.byId`, `c.left` (seconds on the timer, or null), `c.paused`, `c.opts`, `c.esc`. Phones also get `c.pid` (this phone's player id) and `c.ui` (local screen state, see below).

**Escape every string a player typed** with `esc()` from `shared/util.js`.

## Inputs (no event listeners needed)

Views return HTML strings. The kit redraws them in place (`shared/dom.js` morph), so typed text, focus and open `<details>` survive the redraws (several a second).

- `<button data-act="vote" data-target="p3">` on a phone sends `{type: 'vote', target: 'p3'}`. All `data-*` values arrive as **strings**.
- `<form data-act="clue"><input name="word"><button>Send</button></form>` sends `{type: 'clue', word: '...'}` and clears the form. Add `data-keep` to keep the text.
- `<input type="range" data-live="dial">` sends `{type: 'dial', value}` as it moves (throttled).
- `<button data-ui="tab" data-v="rules">` changes `c.ui.tab` on that phone only, then redraws. Without `data-v` it toggles. Use it for tabs, selecting before confirming, and so on. A button can have both `data-ui` and `data-act`. `data-ui` and `data-v` are not sent with the action, so name action fields something else (`data-choice`, `data-n`).
- On the big screen, `<button data-hact="next">` calls `act(S, '@host', {type: 'next'})`. Use it for "Next round" moments the room controls together. Keep big-screen buttons few and large.

Phone buttons are disabled automatically while the game is paused or the big screen is away. Validate every action in `act`: check the phase, the player's role, and whether they already acted. Ignore anything invalid.

## Design rules

- **The big screen is public.** It may be shared on Zoom. Show the board, scores, who has acted ("4 of 6 voted"), the timer moment, reveals. Never a secret. Big type, readable from across a room, laid out for a 16:9 laptop.
- **The phone is private and does the playing.** Your role, your cards, your choices. Design for a 360 px wide phone first: big tap targets, one clear thing to do at a time. Say what to do next ("Vote for who to escort out").
- **Hybrid and remote.** Remote players join on a laptop or phone with the same code. Anything said "out loud" in a room also works over Zoom. Prefer typing short clues into the phone when a game needs them recorded or revealed later.
- **Every screen answers "what do I do now?"** Show waiting states ("Waiting for Dev and Sam…").
- **Pace.** Short phases with timers, a clear reveal moment on the big screen, a score or result screen, and `over: true` at the end so the host gets Play again.
- **Keep it original.** Several games are inspired by published games. Keep our names, themes, words and art; never use the original game's name, terms, card text or look.

## Testing

1. `node games/<id>/sim.mjs` must play a full game headlessly with `tools/harness.mjs`: every phase, timeouts (`h.expire()`), a win and a loss if the game has both, `h.render()` at each step (draws every screen), and `h.noLeak()` for each secret. `npm test` runs every sim.
2. In a browser, serve the repo root (`python3 -m http.server 8000`) and open:
   - `http://localhost:8000/games/<id>/?host=TEST&local`
   - `http://localhost:8000/games/<id>/?play=TEST&local&pid=a&name=Ann` (more tabs with other `pid`/`name`)

## Adding a game

1. Copy `games/in-sync/` as a starting point (index.html, game.js, sim.mjs).
2. Add the game to `games/registry.js`.
3. `npm test`, then a browser run with three or more tabs.
