# Team Games

Party games for the team. One screen everyone can see (a laptop on the TV, or a window shared in Zoom) runs the game, and everyone plays on their phone.

Live at the site root: a shelf of games, and one **Join a game** box that takes any game's 4-letter code and sends the phone to the right game.

| Game | Players | What it is |
|---|---|---|
| [Investment Life](games/investment-life/) | 2 to 20 | Buy businesses in Neo Harbor and grow the most money (details below) |
| [Runway](games/runway/) | 3 to 12 | Startup money race with pitches, a Board vote and a hidden Short Seller |
| [Merge Conflict](games/merge-conflict/) | 4 to 12 | One-word clues, two teams, a secret key on the Spymasters' phones |
| [Insider Threat](games/insider-threat/) | 5 to 10 | Social deduction: find who is quietly revoking prod access |
| [Defuse the Deploy](games/defuse-the-deploy/) | 2 to 8 | One phone sees the console, everyone else has the runbook |
| [Cipher Standup](games/cipher-standup/) | 4 to 10 | Send secret codes to your team while the other team intercepts |
| [In Sync](games/in-sync/) | 2 to 8 | Play numbers low to high with no talking |
| [Hot Take Dial](games/hot-take-dial/) | 2 to 12 | Guess where a clue lands on a spectrum |
| [The Outage](games/the-outage/) | 2 to 12 | Co-op escape puzzle; the clues are split across everyone's phones |
| [Ship It](games/ship-it/) | 4 to 12 | Build a product wall, review the other squad's, catch the Saboteur |

Each game folder also has `demo.html`, the original single-player prototype, kept as a solo practice mode.

## Hosting a game

1. On the laptop everyone can see, open the site, pick a game and press **Host a new game**.
2. Players scan the QR code, or open the site and type the code into **Join a game**.
3. Press **Start**. The top bar has Pause (or press P), +30s and the **Host menu** (skip a timer, restart, back to the lobby, remove a player whose phone died, and the host PIN).
4. Refresh the big screen any time; the game comes back. To move it to another computer, open the same game there with the code, enter the host PIN and press **Move it here**.

## How it's built

No build step: static HTML, CSS and JavaScript modules on GitHub Pages, plus Supabase.

- `index.html` + `hub/`: the hub. `games/registry.js`: the shelf.
- `shared/`: the **party kit** every game except Investment Life runs on. The big screen runs the rules; phones send actions. Everything travels on a Supabase Realtime channel (`tg-CODE`); each phone's secrets (role, cards, key) and actions are sealed with a key only that phone and the big screen share, so nobody can peek with dev tools.
- Saves: the big screen saves to localStorage every second and to the same Supabase `games` table Investment Life uses (locked behind the host PIN) every few seconds.
- `docs/game-kit.md`: how to write a game. `npm test` plays every game's rules headlessly (`games/*/sim.mjs`).
- Local testing without Supabase: serve the folder (`python3 -m http.server`) and add `&local` to URLs, e.g. `/games/in-sync/?host=TEST&local` and `/games/in-sync/?play=TEST&local&pid=a&name=Ann` in other tabs.

Investment Life predates the kit and still runs from the root files (`app.js`, `engine.js`, `host.js`, …) through `games/investment-life/index.html`. Old links (`/?host=`, `/?play=`, `/?gm=`, `/?join=`) redirect there.

---

## Investment Life · Neo Harbor

A party game for 2 to 20 players. A laptop runs the game on the big screen and everyone plays on their phone. You can add up to 5 computer players (none by default). It takes about 30 minutes.

No build step. It's plain HTML, CSS and JavaScript modules plus two vendored libraries:
- `vendor/supabase.js` (Supabase JS v2, used for realtime)
- `vendor/qrcode.mjs` (QR codes)

## How it works

- **Host** (`?host=CODE`): the laptop on the TV. It runs the whole game engine and broadcasts the full game state about 3 times a second.
- **Players** (`?play=CODE`): the phones. They send actions like buy, sell, expand, trade offers and ready, and render whatever state the host sends.
- **Transport:** Supabase Realtime broadcast on the channel `neoharbor-CODE`. Gameplay never waits on the database.
- **Saves:** the host saves the game to localStorage every second, and to the Supabase `games` table in the background every 3 seconds (only when something changed, including the clock) and again when the tab closes.
- **Host reload:** the game comes back from whichever save is newer. If the host was gone under 30 seconds, the game carries straight on. If longer, it comes back paused. Press Resume.
- **Another computer:** on the landing page, "Resume a game from another computer" takes the game code and the host PIN and loads the game from Supabase. Opening `?host=CODE` for a saved game on a new computer asks for the PIN too.
- **One host at a time:** a host screen listens for 3.5 seconds before it starts. If another screen is already running the game, it asks before taking over ("Take over here"), and the old screen stops and shows "This game moved to another screen". Every message carries the screen's lease (when it took charge), and phones only follow the newest one.
- **Host away:** the game clock only runs on the host, so nothing moves while it's gone. If a phone hears nothing for 15 seconds, it shows "Waiting for the big screen…" and greys out buying until the host is back. This is display only and never changes the game.
- **Hidden host tab:** the host's game clock and realtime heartbeat run in Web Workers, so the game keeps full speed when the host window is minimized or behind another tab.
- **Phone reload:** each phone keeps its player id in localStorage. A reloaded phone rejoins as the same player.

## Setup

1. Create a free Supabase project.
2. Copy the Project URL and the publishable (anon) key from Project Settings > API into `config.js`. Never use the service role key.
3. Create the saves table and functions: `supabase link --project-ref <ref>` then `supabase db push` (see `supabase/migrations`). The table is locked; the browser only reaches it through `save_game`, `load_game` and `game_exists`, and the first two check the host PIN. Saves untouched for 7 days are cleared when a new game is created.
4. Realtime broadcast works on public channels by default. If you turned on "private channels only" under Realtime settings, turn it off for this project.
5. Deploy as a static site. For Render:
   - New > Static Site and pick this repo.
   - Build command: none.
   - Publish directory: `.`

## Running a game

1. On the TV laptop, open the site and click **Host a new game**.
2. Share **only that browser window** in Zoom (not your whole screen), so the host controls stay private.
3. Players scan the QR code or go to the site and type the 4-letter code.
4. In the lobby, pick the pace (20, 30 or 40 minutes), the number of computer players (default: none), starting cash, yearly savings (and whether it grows), business slots and the number of years, then press Start. You can also do this from the host controls.
5. Each year runs automatically:
   - tips and trades (timed);
   - deal market (timed);
   - four quarters;
   - results.

   The timer skips ahead when every player taps "I'm done". The host can also Pause or push the game forward.

- **Pause:** from the big screen (the Pause button, or press P) or from Host controls. Pausing freezes the timer, buying and bidding, and the game never skips ahead while paused.
- **Bidding:** the first buyer holds a business, but anyone can outbid them by $1,000 (or with all their remaining cash) until the market closes. The outbid player gets their money back. Bids can't be taken back. A bid in the last 15 seconds holds the clock at 15 so others can answer.
- **Play again:** at Game over, use "Play again with the same players" or "New game code" on the big screen or in Host controls. Phones follow automatically.
- **Longer or shorter games:** a game runs 2 to 10 years. During the game, Host controls → Game flow has a Game length stepper (it can't go below the current year) and the pace. At Game over, "Keep playing" adds bonus years and everyone carries on with their money and businesses.
- **Money and market:** each player starts with $20,000, saves $5,000 a year and can own up to 8 businesses by default. All three can be changed (see Host controls). The market grows with the number of players and with how much cash and how many open slots they have, so a rich start lists more businesses. When slots go up, districts make room for more businesses before they get crowded.
- **Big businesses:** from year 3 (or year 1 when players start with $40,000 or more on average), big businesses from $30,000 to $80,000 join the market. A popup announces them the first time. There are more of them when players hold a lot of spare cash.
- **Second wave:** if the market almost sells out in its first half while players still have cash and open slots, fresh listings drop once that year.
- **Outbid alerts:** when someone outbids you, at any point in the market, a red banner stays pinned at the top of your phone (on every tab) until you win it back or close it. It has a one-tap "Bid" button, the Market tab shows a red count, and Android phones buzz. After the market it tells you who won it.
- **Phone deal list:** cash, free slots, profit per quarter and net worth stay pinned at the top while you scroll. Filters are by industry (Energy, Real Estate, Crypto…), "What I can afford" is on by default, and you can sort by best return, cheapest or most profit. The list is split into: outbid (take it back), your top bids, for sale, taken but you can still outbid, and a collapsed one-line list of everything owned by others that you can't act on.
- **Trade up:** with full slots, a deal card offers "Trade up: sell X, buy for $Y". One tap sells your weakest earner to the bank (or the one you pick) and buys or outbids.
- **Expand:** on the Mine tab, spend cash to grow a business you own: +35% sales per level, up to level 3. Level 2 costs half its list price and level 3 three quarters. It doesn't use a slot. Open during tips, the market and the year results (not while it's still being bid on). Computer players expand too.
- **Trading:** on the Trade tab (or "Trade with…" on the leaderboard, "Offer to a player" on your business, "Ask to buy" on someone else's), pick a player and build an offer: any of your businesses plus cash for any of theirs plus cash. The other player gets a popup showing both sides with what each business earns and is worth, and can Accept, Counter (the offer opens pre-filled and reversed) or Decline. Trading is open whenever the game is running, but a business still being bid on can't change hands until the market closes. Offers expire after 3 minutes. Computer players answer right away, and sometimes make offers of their own.
- **Year recap:** during the results, each phone shows what your businesses made that year, your cash, how much net worth grew and next year's savings.
- **Round timers:** in Host controls (lobby or Game flow), set how long Tips and trades, the Deal market and Results last, from 15 seconds up to 10 minutes. Changes start with the next round, and a round still ends early once everyone taps "I'm done". Picking a pace resets them. During a round, +15s, +30s or +1 min adds time to the clock.

## Host controls (Game Master)

Press **Host controls** at the top right of the big screen. The controls open in their own window, already signed in. Keep that window off the shared screen.

To use your phone instead, open "Use these controls on your phone" at the bottom of the controls window and scan the QR code. Or open the site on your phone, go to Host controls, and enter the game code and the PIN shown there. The PIN never appears on the big screen.

Each move shows on the big screen as breaking news. From the controls you can:

- **Setup (lobby):** pace, computer players, years, and start the game. Years and pace can also change during the game.
- **Money and market:**
  - starting cash in the lobby: presets from $10k to $100k, or type any amount; everyone already in the lobby gets it right away;
  - during the game, a stimulus check gives every player more cash right now;
  - yearly savings, presets or any amount, any time; it applies from the next year;
  - savings growth: flat, +10% or +20% a year;
  - business slots (5, 8, 10 or 12), any time but never below what someone already owns;
  - market size: Normal, Big or Huge, applied from the next listings.
- **One player:** aim at one person instead of a whole district. Tap a player's chip, or their row in Players. It shows their rank, net worth, and how far they are ahead of or behind the players next to them.
  - Take cash (5%, 10% or 20% of net worth, half their lead, or any amount) or give cash ($2k to $25k, half the gap to the player above, or any amount). Pick a reason: back taxes, lawsuit, fine or repair bill; or inheritance, city grant, lottery or tax refund.
  - Before anything happens you see a preview: how much they pay or get, their new net worth, and where they land in the ranking. Nothing changes until you press Confirm. You can only take cash they have.
  - On any one of their businesses: level up or down, pay double next quarter, or pay nothing next quarter.
  - Choose whether the big screen announces it or only that player is told on their phone.
  - **Your recent moves** lists your last 10 moves, including audits, windfalls and district taxes and subsidies, with an Undo button. Undo returns the cash, puts the level back, or reverses a district change. A 2x or no-profit quarter can't be undone after it pays out.
- **Game flow:** pause, resume, skip to the next phase or add 15 seconds.
- **Central Bank:** set the stance from very tight to very easy. Easy money lifts prices and growth, most of all in real estate, tech and crypto, and lowers running costs. Tight money does the reverse.
- **City Hall** (pick a district):
  - open new permits for more listings now, or next year if the market is closed;
  - freeze building to pull its listings, which slowly helps current owners;
  - give a subsidy or add a tax, at Small (+6% / -6%), Normal (+15% / -12%) or Big (+25% / -25%) strength;
  - announce a 2x payday next quarter;
  - start a rumor, which can be true or false.
- **Breaking news:** fire any event now, or fire an extra Black Swan.
- **Flash sale:** drop one business at 40% off while the market is open.
- **Scenarios:** Boom Times, Recession, Gold Rush, Crypto Winter or Tourist Season.
- **Twists:** audit the leader (they pay up to 10% of their net worth from cash), or give a $6,000 windfall to last place.
- **Catch-up tax** (under Twists): the leader pays 25%, 50% or 75% of their lead over second place, from their cash. Nobody else pays, and since it's only part of the lead they always stay in first. You see the new lead before you confirm, it's always announced on the big screen, and you can undo it under Your recent moves.
- **Difficulty dials:** crowding, market swings and running costs.
- **God view:** this year's coming events, everyone's secret tips and full standings.

## Local testing without Supabase

Leave `config.js` empty, or add `&local` to the URL. Tabs in one browser then talk to each other over BroadcastChannel. Saves then stay in localStorage only.

Serve the folder with `python3 -m http.server`, then open:
- `/?host=TEST&local`
- `/?gm=TEST&local` (in the same browser as the host, it signs in by itself)
- `/?play=TEST&local&pid=a&name=Ann`
- `/?play=TEST&local&pid=b&name=Ben` and so on.

`pid` and `name` in the URL exist only for testing several players in one browser.

## Files

- `engine.js`: the economy, the bots and the game rules. Shared by host and phones.
- `host.js`: big screen view.
- `player.js`: phone view.
- `gm.js`: host controls (Game Master).
- `dom.js`: updates the screen in place, so redraws don't flash or reset what you're reading.
- `mapview.js`: the Neo Harbor map.
- `net.js`: realtime transport and the Supabase save/load calls.
- `supabase/migrations`: the `games` table and its functions.
- `app.js`: landing page and routing.
- `style.css`: all styles.

## Notes

- Every phone receives the full state, including other players' tips. A curious engineer with dev tools could peek. That's fine for a team game.
- Supabase free tier limits are far above what 14 players need.
