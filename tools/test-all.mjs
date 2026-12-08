// Runs every games/*/sim.mjs. Each sim plays its game's rules headlessly and throws on a broken rule.
import { readdirSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
let bad = 0;
for (const g of readdirSync('games')) {
  const f = `games/${g}/sim.mjs`; if (!existsSync(f)) continue;
  const r = spawnSync(process.execPath, [f], { encoding: 'utf8' });
  process.stdout.write(r.stdout); if (r.status) { bad++; process.stdout.write(`FAILED ${g}\n${r.stderr}\n`) }
}
if (bad) { console.log(`${bad} game(s) failed`); process.exit(1) } else console.log('All game sims passed');
