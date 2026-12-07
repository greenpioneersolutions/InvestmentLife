# Investment Life · Neo Harbor

A party game for 2 to 14 players. A laptop runs the game on the big screen and everyone plays on their phone. You can add up to 5 computer players (none by default). It takes about 30 minutes.

No build step. It's plain HTML, CSS and JavaScript modules plus two vendored libraries:
- `vendor/supabase.js` (Supabase JS v2, used for realtime)
- `vendor/qrcode.mjs` (QR codes)

## How it works

- **Host** (`?host=CODE`): the laptop on the TV. It runs the whole game engine and broadcasts the full game state about 3 times a second.
- **Players** (`?play=CODE`): the phones. They send actions like buy, sell, swap and ready, and render whatever state the host sends.
- **Transport:** Supabase Realtime broadcast on the channel `neoharbor-CODE`. No database tables are used.
- **Host reload:** the host saves the game to localStorage. If its tab reloads, the game comes back paused at the same point. Press Resume.
- **Phone reload:** each phone keeps its player id in localStorage. A reloaded phone rejoins as the same player.

## Setup

1. Create a free Supabase project.
2. Copy the Project URL and the publishable (anon) key from Project Settings > API into `config.js`. Never use the service role key.
3. Realtime broadcast works on public channels by default. If you turned on "private channels only" under Realtime settings, turn it off for this project.
4. Deploy as a static site. For Render:
   - New > Static Site and pick this repo.
   - Build command: none.
   - Publish directory: `.`

## Running a game

1. On the TV laptop, open the site and click **Host a new game**.
2. Share **only that browser window** in Zoom (not your whole screen), so the host controls stay private.
3. Players scan the QR code or go to the site and type the 4-letter code.
4. In the lobby, pick the pace (20, 30 or 40 minutes), the number of computer players (default: none) and the number of years, then press Start. You can also do this from the host controls.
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

## Host controls (Game Master)

Press **Host controls** at the top right of the big screen. The controls open in their own window, already signed in. Keep that window off the shared screen.

To use your phone instead, open "Use these controls on your phone" at the bottom of the controls window and scan the QR code. Or open the site on your phone, go to Host controls, and enter the game code and the PIN shown there. The PIN never appears on the big screen.

Each move shows on the big screen as breaking news. From the controls you can:

- **Setup (lobby):** pace, computer players, years, and start the game. Years and pace can also change during the game.
- **Game flow:** pause, resume, skip to the next phase or add 15 seconds.
- **Central Bank:** set the stance from very tight to very easy. Easy money lifts prices and growth, most of all in real estate, tech and crypto, and lowers running costs. Tight money does the reverse.
- **City Hall** (pick a district):
  - open new permits for more listings now, or next year if the market is closed;
  - freeze building to pull its listings, which slowly helps current owners;
  - give a subsidy (+15%) or add a tax (-12%);
  - announce a 2x payday next quarter;
  - start a rumor, which can be true or false.
- **Breaking news:** fire any event now, or fire an extra Black Swan.
- **Flash sale:** drop one business at 40% off while the market is open.
- **Scenarios:** Boom Times, Recession, Gold Rush, Crypto Winter or Tourist Season.
- **Twists:** audit the leader (they pay up to 10% of their net worth from cash), or give a $6,000 windfall to last place.
- **Difficulty dials:** crowding, market swings, running costs and yearly savings.
- **God view:** this year's coming events, everyone's secret tips and full standings.

## Local testing without Supabase

Leave `config.js` empty, or add `&local` to the URL. Tabs in one browser then talk to each other over BroadcastChannel.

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
- `net.js`: realtime transport.
- `app.js`: landing page and routing.
- `style.css`: all styles.

## Notes

- Every phone receives the full state, including other players' tips. A curious engineer with dev tools could peek. That's fine for a team game.
- Supabase free tier limits are far above what 14 players need.
