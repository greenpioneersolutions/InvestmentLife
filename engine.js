// Neo Harbor game engine. The host runs the Game. Phones import the helpers to show numbers.
export const RULES = { START: 20000, RAISE: 5000, SLOTS: 5, SELL: 0.9, BID: 1000, HOLD: 15, MIN_YEARS: 2, MAX_YEARS: 10 };
export const IND = [
  { s: 'TRVL', n: 'Travel', d: 'Skyport', c: '#22c3e6', v: 6, cap: 3, x: 20, y: 20, w: 230, h: 170 },
  { s: 'TECH', n: 'Tech', d: 'Circuit Row', c: '#5b8cff', v: 6, cap: 3, x: 265, y: 20, w: 240, h: 170 },
  { s: 'COIN', n: 'Crypto', d: 'Data Docks', c: '#2ee6b0', v: 14, cap: 2, x: 520, y: 20, w: 200, h: 170 },
  { s: 'ENRG', n: 'Energy', d: 'Sunfield', c: '#ffab3d', v: 5, cap: 3, x: 735, y: 20, w: 245, h: 170 },
  { s: 'FUN', n: 'Entertainment', d: 'Neon Strip', c: '#ff5fa8', v: 5, cap: 3, x: 20, y: 205, w: 240, h: 180 },
  { s: 'FOOD', n: 'Food', d: 'Market Hall', c: '#ff7a45', v: 2.5, cap: 4, x: 275, y: 205, w: 225, h: 180 },
  { s: 'REAL', n: 'Real Estate', d: 'Harbor Heights', c: '#a98bff', v: 2.5, cap: 4, x: 515, y: 205, w: 245, h: 180 },
  { s: 'HLTH', n: 'Health', d: 'Wellspring', c: '#3ddc84', v: 3, cap: 3, x: 20, y: 400, w: 240, h: 180 },
  { s: 'BOND', n: 'Savings', d: 'Old Bank Square', c: '#a9b4bf', v: 0, cap: 99, x: 275, y: 400, w: 225, h: 180 },
  { s: 'GOLD', n: 'Gold', d: 'Vault Quarter', c: '#ffd43b', v: 3, cap: 99, x: 515, y: 400, w: 245, h: 180 }];
export const BY = Object.fromEntries(IND.map(x => [x.s, x]));
const CARDS = [['Phone repair shop', 'TECH', 6000, 270], ['Gaming cafe', 'TECH', 9000, 400], ['Robot repair bay', 'TECH', 11000, 500], ['App studio', 'TECH', 14000, 640],
  ['Battery swap kiosk', 'ENRG', 6000, 270], ['EV charging station', 'ENRG', 8000, 360], ['Hydrogen fuel stop', 'ENRG', 12000, 540], ['Solar panel farm', 'ENRG', 16000, 720],
  ['Yoga studio', 'HLTH', 7000, 300], ['Smart gym', 'HLTH', 9000, 400], ['Pharmacy', 'HLTH', 12000, 520], ['Urgent care clinic', 'HLTH', 18000, 790],
  ['Taco truck', 'FOOD', 4000, 190], ['Neighborhood bakery', 'FOOD', 7000, 310], ['Pizza place', 'FOOD', 10000, 440], ['Vertical farm cafe', 'FOOD', 13000, 570],
  ['Lake cabin rental', 'TRVL', 9000, 430], ['Tour boat', 'TRVL', 12000, 550], ['Air taxi stand', 'TRVL', 14000, 650], ['Boutique hotel', 'TRVL', 20000, 920],
  ['Duplex rental', 'REAL', 10000, 400], ['Self storage units', 'REAL', 14000, 560], ['Micro loft tower', 'REAL', 17000, 690], ['Apartment building', 'REAL', 22000, 880],
  ['Escape room', 'FUN', 6000, 290], ['Mini golf course', 'FUN', 8000, 370], ['VR arcade', 'FUN', 11000, 510], ['Holo movie theater', 'FUN', 15000, 700],
  ['Gold coins in a vault', 'GOLD', 6000, 40], ['Gold bars', 'GOLD', 12000, 80], ['City savings bond', 'BOND', 5000, 80], ['Big savings bond', 'BOND', 10000, 160],
  ['Crypto mining rig', 'COIN', 5000, 330], ['Crypto mining farm', 'COIN', 11000, 740],
  ['Drone repair shop', 'TECH', 7000, 310], ['Coding school', 'TECH', 12000, 540], ['Solar roof installer', 'ENRG', 9000, 400], ['Wind turbine', 'ENRG', 14000, 630],
  ['Dental office', 'HLTH', 10000, 440], ['Physical therapy clinic', 'HLTH', 13000, 570], ['Coffee cart', 'FOOD', 3000, 140], ['Sushi bar', 'FOOD', 11000, 480],
  ['Bike rental hut', 'TRVL', 5000, 240], ['Surf school', 'TRVL', 7000, 330], ['Tiny home lot', 'REAL', 8000, 320], ['Parking garage', 'REAL', 12000, 480],
  ['Karaoke bar', 'FUN', 5000, 240], ['Bowling alley', 'FUN', 13000, 600], ['Crypto ATM network', 'COIN', 8000, 530]];
// Big businesses. They join the market from year 3, or sooner when players are rich, so late-game cash has somewhere to go.
const BIG = [['Data center', 'TECH', 40000, 1760], ['Chip design lab', 'TECH', 60000, 2600], ['Wind farm', 'ENRG', 38000, 1680], ['Battery gigafactory', 'ENRG', 65000, 2850],
  ['Biotech lab', 'HLTH', 42000, 1850], ['Private hospital', 'HLTH', 70000, 3050], ['Food hall', 'FOOD', 30000, 1330], ['Restaurant chain', 'FOOD', 50000, 2200],
  ['Cruise ship', 'TRVL', 55000, 2400], ['Beach resort', 'TRVL', 75000, 3250], ['Shopping mall', 'REAL', 50000, 2050], ['Office skyscraper', 'REAL', 80000, 3200],
  ['Concert arena', 'FUN', 45000, 2000], ['Sports stadium', 'FUN', 70000, 3100], ['Crypto exchange', 'COIN', 35000, 2350], ['Gold reserve vault', 'GOLD', 30000, 200], ['City bond fund', 'BOND', 25000, 400]];
export const EVENTS = [{ t: 'Oil prices spike', e: { ENRG: 22, TRVL: -18, FOOD: -6 } }, { t: 'A breakthrough AI chip is unveiled', e: { TECH: 25, COIN: 8, ENRG: 5 } }, { t: 'Record summer at Skyport', e: { TRVL: 25, FUN: 10, FOOD: 5 } }, { t: 'Recession fears hit spending', e: { TECH: -12, TRVL: -16, FUN: -14, FOOD: -4, GOLD: 18 } }, { t: 'Interest rates get cut', e: { REAL: 18, TECH: 6 } }, { t: 'Interest rates jump', e: { REAL: -15, TECH: -6 } }, { t: 'A big crypto exchange collapses', e: { COIN: -45, TECH: -4 } }, { t: 'Crypto goes mainstream', e: { COIN: 45 } }, { t: 'Blockbuster season on the Neon Strip', e: { FUN: 25 } }, { t: 'A new wonder drug gets approved', e: { HLTH: 22 } }, { t: 'Health care shake up', e: { HLTH: -14 } }, { t: 'Food delivery drones arrive', e: { FOOD: 16 } }, { t: 'Bad harvest season', e: { FOOD: -12, GOLD: 4 } }, { t: 'Everyone wants to live in Harbor Heights', e: { REAL: 20, FOOD: 3 } }, { t: 'New phone laws hit tech shops', e: { TECH: -18 } }, { t: 'Green energy subsidies pass', e: { ENRG: 16, TECH: 4 } }, { t: 'Streaming keeps people at home', e: { FUN: -16, FOOD: 4 } }, { t: 'Air taxi strike', e: { TRVL: -20 } }, { t: 'Huge new gold mine found', e: { GOLD: -14 } }, { t: 'Everybody is spending!', e: { TECH: 7, ENRG: 7, HLTH: 7, FOOD: 7, TRVL: 7, REAL: 7, FUN: 7, COIN: 7, GOLD: -5 } }, { t: 'Concert tour mania', e: { FUN: 16, TRVL: 8 } }, { t: 'Cyber attack on the banks', e: { TECH: -8, COIN: -16, GOLD: 12 } }, { t: 'Theme parks break attendance records', e: { FUN: 14, TRVL: 10 } }, { t: 'A new diet trend sweeps the city', e: { FOOD: 12, HLTH: 8 } }];
export const SWANS = [{ t: 'BLACK SWAN: A solar flare knocks out satellites', e: { TECH: -32, COIN: -50, ENRG: 14, GOLD: 30 } }, { t: 'BLACK SWAN: A health scare shuts down Skyport', e: { TRVL: -42, FUN: -28, HLTH: 32, TECH: 10, GOLD: 18 } }, { t: 'BLACK SWAN: Robots go mainstream overnight', e: { TECH: 40, ENRG: 10, FOOD: -12, TRVL: -8 } }];
export const BOTS = [{ name: 'Priya', color: '#e64980', pers: 'hot', tag: 'chases what is booming' }, { name: 'Leo', color: '#868e96', pers: 'safe', tag: 'keeps lots of cash' }, { name: 'Nova', color: '#12b886', pers: 'wild', tag: 'loves big payouts' }, { name: 'Gus', color: '#1c7ed6', pers: 'tipster', tag: 'trusts every tip' }, { name: 'Ines', color: '#7950f2', pers: 'value', tag: 'buys when others sell' }];
export const COLORS = ['#ffb000', '#ff6b35', '#3bc9db', '#a9e34b', '#f783ac', '#9775fa', '#ff922b', '#51cf66', '#4dabf7', '#ffd43b', '#e599f7', '#63e6be', '#ff8787', '#74c0fc', '#c0eb75', '#ffa8a8', '#d9480f', '#0ca678', '#5f3dc4', '#e8590c', '#1098ad', '#c2255c', '#66a80f', '#f08c00'];
export const MAX_HUMANS = 20;
// Money and market settings the Game Master can change. Custom amounts are allowed between lo and hi.
export const MONEY = { startCash: { o: [10000, 20000, 35000, 50000, 100000], lo: 1000, hi: 1000000 }, raise: { o: [2500, 5000, 8000, 15000, 25000], lo: 0, hi: 500000 }, stimulus: { o: [5000, 10000, 25000, 50000], lo: 500, hi: 1000000 }, slots: { o: [5, 8, 10, 12], lo: 3, hi: 15 }, mkt: { o: [[1, 'Normal'], [1.5, 'Big'], [2, 'Huge']] }, raiseUp: { o: [[0, 'Flat'], [.1, '+10% a year'], [.2, '+20% a year']] } };
// How many businesses one player can own. Games saved before this setting existed keep the old 5.
export const slotsOf = G => (G && G.slots) || RULES.SLOTS;
// Round lengths in seconds, by phase. The Game Master can set tips, market and results to anything in TIMER_LIMITS.
export const TIMER_LIMITS = { tips: [15, 600, 15], market: [15, 600, 15], review: [5, 180, 5] };
export const PACES = { normal: { tips: 45, market: 60, quarter: 3, review: 25 }, quick: { tips: 30, market: 40, quarter: 2, review: 15 }, relaxed: { tips: 75, market: 90, quarter: 4, review: 40 } };

const rnd = (a, b) => a + Math.random() * (b - a), ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1)), pick = a => a[Math.floor(Math.random() * a.length)];
const shuf = a => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a };
const gauss = () => { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v) };
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const money = n => (n < 0 ? '-$' : '$') + Math.abs(Math.round(n)).toLocaleString('en-US');
const cleanName = n => String(n || '').trim().slice(0, 14);
export const howTo = (G = {}) => [`Everyone starts with ${money(G.startCash ?? RULES.START)} and saves ${money(G.raise ?? RULES.RAISE)} a year${G.raiseUp ? `, and savings grow ${Math.round(G.raiseUp * 100)}% every year` : ''}. You can own up to ${slotsOf(G)} businesses.`, `Each year you get secret tips, then a timed deal market. The first buyer holds a business, but anyone can outbid them by ${money(RULES.BID)} until the clock runs out. Bids can't be taken back.`, 'Businesses earn sales minus costs every quarter. In a slump sales fall but costs stay.', 'Crowded districts split their customers. Spread out and buy when others are scared.', 'Got spare cash? Expand a business you own to grow its sales. Slots full? Trade up: sell one and buy in one tap.', 'Trade with anyone: businesses, cash or both. They review your offer before saying yes.', 'Bigger businesses come to town in later years.', 'Richest after the last year wins.'];
export const pc = n => (n >= 0 ? '+' : '') + Math.round(n) + '%';
export const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- economics (pure, used by host and phones) ----------
export const count = (G, s, extra = 0) => G.players.reduce((m, p) => m + p.opps.filter(o => o.s === s).length, 0) + extra;
export const cap = (G, s) => BY[s].cap >= 99 ? 99 : Math.max(1, Math.round(BY[s].cap * (G.scale || 1) * slotsOf(G) / RULES.SLOTS * G.H[s] / 100));
export const crowd = (G, s, extra = 0) => { const n = count(G, s, extra), c = cap(G, s); return n <= c ? 1 : Math.pow(c / n, G.crowdK ?? .75) };
export function econ(G, o, extra = 0) {
  const h = G.H[o.s];
  if (o.s === 'BOND') return { rev: o.p0, cost: 0, profit: o.p0 };
  if (o.s === 'GOLD') return { rev: o.p0 * h / 100, cost: 0, profit: o.p0 * h / 100 };
  const R0 = o.s === 'COIN' ? o.p0 * 3.4 : o.p0 * 2.6, U0 = (o.s === 'COIN' ? o.p0 * 1.8 : o.p0) * (G.costK ?? 1) * (1 - .04 * (G.rate || 0));
  const rev = R0 * lvMul(o) * h / 100 * crowd(G, o.s, extra); return { rev, cost: U0, profit: rev - U0 }
}
export function value(G, o) { if (o.s === 'BOND') return o.P0; if (o.s === 'GOLD') return o.P0 * G.H.GOLD / 100; const pr = econ(G, o).profit; return Math.max(o.P0 * .3, o.P0 * (.6 * pr / (1.6 * o.p0) + .4 * G.H[o.s] / 100)) }
// Expanding a business you own: each level adds 35% to its sales. Level 2 costs half its list price, level 3 three quarters.
export const EXPAND = { up: .35, cost: [0, 0, .5, .75], max: 3 };
export const lvMul = o => 1 + EXPAND.up * ((o.lv || 1) - 1);
export const expandCost = o => o.s === 'BOND' || o.s === 'GOLD' || (o.lv || 1) >= EXPAND.max ? 0 : Math.round(o.P0 * EXPAND.cost[(o.lv || 1) + 1] / 100) * 100;
// This year's savings. With growing savings on, it rises every year after year 2.
export const savingsNow = (G, y = G.year) => Math.round((G.raise ?? RULES.RAISE) * Math.pow(1 + (G.raiseUp || 0), Math.max(0, (y || 1) - 2)) / 100) * 100;
// Game Master moves aimed at one player. Each reason has a label and how the big screen tells it.
export const GM_WHY = { take: { tax: ['Back taxes', 'pays X in back taxes'], suit: ['Lawsuit', 'loses a lawsuit and pays X'], fine: ['Fine', 'gets fined X'], repair: ['Repair bill', 'pays a X repair bill'], catch: ['Catch-up tax', 'pays X in catch-up tax'] },
  give: { aunt: ['Inheritance', 'inherits X from a distant aunt'], grant: ['City grant', 'wins a X city grant'], lotto: ['Lottery', 'wins X in the lottery'], refund: ['Tax refund', 'gets a X tax refund'] } };
// District subsidy and tax strength: small, normal, big.
export const GM_POW = { subsidy: [0, 6, 15, 25], tax: [0, 6, 12, 25], word: [0, 'small', 'new', 'huge'] };
// When players can trade with each other: any time the game is running.
export const TRADE_PHASES = ['tips', 'market', 'year', 'review'];
// One emoji per industry, for filters and cards.
export const EMO = { TRVL: '✈️', TECH: '💻', COIN: '🪙', ENRG: '⚡', FUN: '🎉', FOOD: '🍔', REAL: '🏠', HLTH: '🩺', BOND: '🏦', GOLD: '🥇' };
// Why a trade can't happen right now, or '' when it can. The host checks this before a trade goes through, and phones use it to warn early.
// The sender (from) gives businesses `give` and cash `cg`; the receiver (to) gives businesses `get` and cash `cr`.
export function tradeIssue(G, t) { const a = G.players.find(x => x.id === t.from), b = G.players.find(x => x.id === t.to), sl = slotsOf(G);
  if (!a || !b) return 'That player left the game.'; if (!TRADE_PHASES.includes(G.phase) || G.paused) return 'Trading is closed right now.';
  const A = t.give.map(i => a.opps.find(o => o.id === i)), B = t.get.map(i => b.opps.find(o => o.id === i)), bidding = o => G.phase === 'market' && G.deals.some(d => d.opp === o.id);
  if (A.some(o => !o)) return `${a.name} no longer owns everything in this offer.`; if (B.some(o => !o)) return `${b.name} no longer owns everything in this offer.`;
  if ([...A, ...B].some(bidding)) return 'Bidding is still open on one of these. Try after the market closes.';
  if (a.cash < t.cg) return `${a.name} doesn't have ${money(t.cg)} in cash.`; if (b.cash < t.cr) return `${b.name} doesn't have ${money(t.cr)} in cash.`;
  if (a.opps.length - A.length + B.length > sl) return `${a.name} has no room for that many businesses.`; if (b.opps.length - B.length + A.length > sl) return `${b.name} has no room for that many businesses.`;
  return '' }
export const val = (G, p) => p.cash + p.opps.reduce((s, o) => s + value(G, o), 0);
export const qProfit = (G, p) => p.opps.reduce((s, o) => s + econ(G, o).profit, 0);
export const heat = (G, s) => { const h = G.H[s]; return h >= 125 ? ['Booming', '#3ddc84'] : h >= 106 ? ['Growing', '#9be15d'] : h >= 92 ? ['Steady', '#cfd8dc'] : h >= 76 ? ['Slow', '#ffb347'] : ['Slump', '#ff5c5c'] };
export const crowdLabel = (G, s) => { if (BY[s].cap >= 99) return 'No limit'; const n = count(G, s), c = cap(G, s); return n > c ? 'Crowded' : n >= c * .75 ? 'Filling up' : 'Room to grow' };
export const cityMood = G => { const avg = IND.filter(x => x.s !== 'BOND').reduce((m, x) => m + G.H[x.s], 0) / 9; return avg >= 112 ? 'Booming' : avg >= 98 ? 'Healthy' : avg >= 88 ? 'Cooling' : 'Slow' };
export const STANCES = { '-2': 'Very tight money', '-1': 'Tight money', '0': 'Neutral', '1': 'Easy money', '2': 'Very easy money' };
export const SCENARIOS = { boom: { n: 'Boom Times', t: 'BOOM TIMES! Shoppers are everywhere and the bank is lending freely', e: { TECH: 15, ENRG: 12, HLTH: 10, FOOD: 10, TRVL: 15, REAL: 15, FUN: 15, COIN: 20, GOLD: -10 }, rate: 1 },
  recession: { n: 'Recession', t: 'RECESSION! Layoffs hit Neo Harbor and everyone stops spending', e: { TECH: -15, ENRG: -10, HLTH: -5, FOOD: -6, TRVL: -20, REAL: -15, FUN: -18, COIN: -25, GOLD: 20 }, rate: -1 },
  goldrush: { n: 'Gold Rush', t: 'GOLD RUSH! Everyone wants something safe to hold', e: { GOLD: 40, COIN: -15, TECH: -6 } },
  cryptowinter: { n: 'Crypto Winter', t: 'CRYPTO WINTER! The Data Docks go dark', e: { COIN: -45, TECH: -10, GOLD: 8 } },
  tourism: { n: 'Tourist Season', t: 'TOURIST SEASON! Skyport and the Neon Strip are packed', e: { TRVL: 30, FUN: 20, FOOD: 10 } } };
export const DIALS = { crowdK: { n: 'Crowding', o: [[.5, 'Gentle'], [.75, 'Normal'], [1.1, 'Harsh']] }, volK: { n: 'Market swings', o: [[.5, 'Calm'], [1, 'Normal'], [1.7, 'Wild']] }, costK: { n: 'Running costs', o: [[.85, 'Low'], [1, 'Normal'], [1.15, 'High']] } };
export const clock = s => s < 60 ? s + 's' : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
export const ranked = G => [...G.players].sort((a, b) => val(G, b) - val(G, a));
export const ord = n => n + (['st', 'nd', 'rd'][((n + 90) % 100 - 10) % 10 - 1] || 'th');

let uid = 0;
const nid = () => (++uid).toString(36) + Math.random().toString(36).slice(2, 5);

// ---------- the host's game ----------
export class Game {
  constructor(code, onChange) {
    this.onChange = onChange;
    this.G = { code, phase: 'lobby', players: [], deals: [], H: Object.fromEntries(IND.map(x => [x.s, 100])), startH: {}, move: {}, scale: 1, year: 0, years: 5, pace: 'normal', times: {}, bots: '0', left: 0, q: 0, paused: false, news: 'Scan the code on your phone to join.', newsTag: 'NEWS', swan: false, rate: 0, crowdK: .75, volK: 1, costK: 1, raise: 5000, raiseUp: 0, startCash: 20000, slots: 8, mkt: 1, frozen: {}, permits: {}, double: null, gmPin: String(ri(1000, 9999)), gmSeen: 0, log: [], trades: [], lost: {}, notes: {}, gmLog: [], popH: null, pops: null, report: null, final: null, flood: [], seq: 0 };
    this.timer = setInterval(() => this.tick(), 1000);
  }
  restore(G) { G.gmLog = G.gmLog || []; G.trades = G.trades || []; G.lost = G.lost || {}; G.notes = G.notes || {}; this.G = G; this.changed() }
  destroy() { clearInterval(this.timer) }
  changed() { this.G.seq++; this.onChange && this.onChange() }
  get humans() { return this.G.players.filter(p => !p.bot) }
  online(p) { return p.bot || Date.now() - (p.seen || 0) < 15000 }
  log(p, t) { this.G.log.unshift({ c: p ? p.color : '#9aa5b1', n: p ? p.name : '', t }); if (this.G.log.length > 40) this.G.log.pop() }
  // Messages for one phone. Several can arrive between broadcasts, so keep the last few and let the phone show each one once.
  note(p, t) { if (p.bot) return; const G = this.G, a = Array.isArray(G.notes[p.id]) ? G.notes[p.id] : []; a.push({ t, k: nid() }); if (a.length > 6) a.shift(); G.notes[p.id] = a }
  mk(o) { const G = this.G, late = Math.max(0, G.year - 1) * (G.raise ?? RULES.RAISE); const p = { id: nid(), cash: (G.startCash ?? RULES.START) + late, opps: [], known: [], tips: [], hist: [], income: 0, yearIncome: 0, swaps: 0, best: null, dips: 0, ready: false, seen: Date.now(), ...o }; p.hist = G.year ? Array(G.year - 1).fill(null).concat([p.cash]) : [p.cash]; return p }

  // ---- players ----
  hello(id, name) {
    const G = this.G; let p = G.players.find(x => x.id === id);
    // Phones re-send their name every few seconds. Only treat it as a rename when it differs from the name
    // this player asked for, and keep names unique, so two "Jason"s don't flip back to the same name.
    if (p) { const wasOff = !this.online(p); p.seen = Date.now(); const want = cleanName(name);
      if (want && want !== (p.asked ?? p.name) && G.phase === 'lobby') { p.asked = want; p.name = this.uniqueName(want, p.id); this.changed() }
      if (wasOff) { this.log(p, 'is back.'); this.changed() } return p }
    if (!name || (G.kicked || []).includes(id)) return null;
    if (this.humans.length >= MAX_HUMANS) return null;
    const used = new Set(G.players.map(x => x.color));
    const asked = cleanName(name) || 'Player';
    p = this.mk({ id, name: this.uniqueName(asked, id), asked, color: COLORS.find(c => !used.has(c)) || pick(COLORS), bot: false, tag: '' });
    G.players.push(p);
    if (G.phase !== 'lobby' && G.phase !== 'over') { this.rescale(); p.tips = [this.makeTip(), this.makeTip()]; p.known = [...p.tips]; this.log(p, 'joined late with ' + money(p.cash) + '.') } else this.log(p, 'joined the game.');
    this.changed(); return p
  }
  uniqueName(want, id) { const taken = n => this.G.players.some(x => x.id !== id && x.name.toLowerCase() === n.toLowerCase());
    let nm = want, i = 2; while (taken(nm)) nm = want.slice(0, 11) + ' ' + i++; return nm }
  resetLobby() { const G = this.G, keep = this.humans.filter(p => Date.now() - (p.seen || 0) < 60000).map(p => ({ id: p.id, name: p.name, asked: p.asked, color: p.color, seen: p.seen }));
    Object.assign(G, { phase: 'lobby', deals: [], H: Object.fromEntries(IND.map(x => [x.s, 100])), startH: {}, move: {}, year: 0, left: 0, q: 0, paused: false, next: null, alert: null, flashQ: null, news: 'New game! Same players. The host can start when ready.', swan: false, log: [], trades: [], lost: {}, notes: {}, gmLog: [], popH: null, pops: null, report: null, final: null, flood: [], rate: 0, frozen: {}, permits: {}, double: null, newsTag: 'NEWS', bigOn: null, bigNew: null, waved: null });
    G.players = keep.map(k => this.mk({ ...k, bot: false, tag: '' })); this.rescale(); this.changed() }
  kick(id) { const G = this.G; G.kicked = [...(G.kicked || []), id]; G.players = G.players.filter(p => p.id !== id || p.bot); this.changed() }
  // Change how many years the game runs. In the lobby: any length. During the game: never shorter than the current year,
  // and a Black Swan that was planned for a year that no longer exists moves to one that still does.
  setYears(v) { const G = this.G, n = Math.round(+v), was = G.years, lo = G.phase === 'lobby' ? RULES.MIN_YEARS : Math.max(RULES.MIN_YEARS, G.year);
    if (G.phase === 'over') return { ok: false, t: 'The game is over. Use Keep playing to add bonus years' };
    if (!(n >= lo && n <= RULES.MAX_YEARS)) return { ok: false, t: n < lo && G.phase !== 'lobby' ? `It's already year ${G.year}` : `Pick ${lo} to ${RULES.MAX_YEARS} years` };
    if (n === was) return { ok: false, t: `Already ${n} years` }; G.years = n;
    if (G.phase === 'lobby') { this.changed(); return { ok: true, t: `${n} years` } }
    if (G.swanYear > n) G.swanYear = G.year < n ? ri(G.year + 1, n) : null;
    const left = n - G.year, more = n > was;
    this.headline(more ? `The game now runs ${n} years. ${left === 1 ? 'One more year' : left + ' more years'} to go after this one!` : !left && G.phase === 'review' ? `That was the final year! Final results are coming up.` : left ? `The game now ends after year ${n}. ${left === 1 ? 'One more year' : left + ' more years'} after this one.` : `This is now the final year! The game ends after year ${n}.`, more ? 'BONUS YEARS' : 'GAME MASTER');
    this.tellAll(more ? `Good news: the game now runs ${n} years.` : `Heads up: the game now ends after year ${n}.`); return { ok: true, t: `Game runs ${n} years` } }
  setOption(k, v) { if (this.G.phase !== 'lobby') return; this.G[k] = v; if (k === 'pace') this.G.times = {}; this.changed() }
  // How long this market was when it opened. Changing the pace mid-market only affects the next timer.
  mLen() { return this.G.mLen || this.T('market') }
  // How long a round lasts: the Game Master's own setting, or the pace's.
  T(k) { const t = this.G.times; return (t && t[k]) || PACES[this.G.pace][k] }
  rescale() { this.G.scale = clamp(this.G.players.length / 6, .5, 4) }

  start() {
    const G = this.G; if (G.phase !== 'lobby' || !this.humans.length) return;
    const nBots = G.bots === 'fill' ? clamp(6 - this.humans.length, 0, 5) : +G.bots;
    BOTS.slice(0, nBots).forEach(b => G.players.push(this.mk({ ...b, id: 'bot-' + b.name, bot: true })));
    this.rescale();
    G.H = Object.fromEntries(IND.map(x => [x.s, x.s === 'BOND' ? 100 : clamp(100 + gauss() * 12, 75, 130)]));
    G.swanYear = ri(Math.min(3, G.years), G.years); G.swanQ = ri(0, 3); G.year = 1;
    this.log(null, `The game starts with ${this.humans.length} player${this.humans.length > 1 ? 's' : ''}${nBots ? ` and ${nBots} computer player${nBots > 1 ? 's' : ''}` : ''}.`);
    this.startYear()
  }

  // ---- year setup ----
  weightOf(ev) { const G = this.G; let w = 1; for (const k in ev.e) { if (BY[k].cap >= 99) continue; const sat = count(G, k) / cap(G, k); if (ev.e[k] < 0 && (sat > 1.05 || G.H[k] > 130)) w += 2.5; if (ev.e[k] > 0 && G.H[k] < 78) w += 1.5; if (ev.e[k] > 0 && sat > 1.1) w -= .5 } return Math.max(.2, w) }
  pickEvents(list, n) { const out = []; const pool = [...list]; for (let i = 0; i < n && pool.length; i++) { const ws = pool.map(e => this.weightOf(e)), tot = ws.reduce((a, b) => a + b, 0); let r = Math.random() * tot, k = 0; while (r > ws[k]) { r -= ws[k]; k++ } out.push(pool[k]); pool.splice(k, 1) } return out }
  priceWars() { const G = this.G; return IND.filter(x => x.cap < 99 && count(G, x.s) > cap(G, x.s) * 1.05).map(x => ({ t: `Price war in ${x.d}! Too many ${x.n.toLowerCase()} businesses chasing the same customers`, e: { [x.s]: -16 } })) }
  genYear() { const G = this.G; const pool = [...EVENTS, ...this.priceWars(), ...this.priceWars()]; const qs = shuf([...this.pickEvents(pool, 3), null]); if (G.year === G.swanYear) qs[G.swanQ] = pick(SWANS); G._qs = qs; const E = Object.fromEntries(IND.map(x => [x.s, 0])); qs.forEach(q => { if (q) for (const k in q.e) E[k] += q.e[k] }); G._E = E; G.startH = { ...G.H }; G.move = Object.fromEntries(IND.map(x => [x.s, 0])) }
  makeTip() { const E = this.G._E, syms = IND.map(x => x.s).filter(s => s !== 'BOND'); const ups = [...syms].sort((a, b) => E[b] - E[a]), downs = [...ups].reverse(); const r = Math.random();
    if (r < .45) { const s = Math.random() < .75 ? pick(ups.slice(0, 3)) : pick(downs.slice(0, 3)); return { k: 'up', s, text: `${BY[s].d} (${BY[s].n}) will have a great year.` } }
    if (r < .85) { const s = Math.random() < .75 ? pick(downs.slice(0, 3)) : pick(ups.slice(0, 3)); return { k: 'down', s, text: `${BY[s].d} (${BY[s].n}) will struggle this year.` } }
    const byAbs = [...syms].sort((a, b) => Math.abs(E[b]) - Math.abs(E[a])); const s = pick(byAbs.slice(0, 2)); return { k: 'big', s, text: `Something big is coming for ${BY[s].d}.` } }
  judge(t) { const G = this.G, m = (G.H[t.s] / G.startH[t.s] - 1) * 100; if (t.k === 'up') return m > 0; if (t.k === 'down') return m < 0; return Math.abs(m) >= 15 }
  // A listing from a card. f overrides the usual price (heat, a little luck and the bank's stance).
  deal(c, f) { const G = this.G, s = c[1]; f = f ?? (s === 'BOND' ? 1 : Math.pow(G.H[s] / 100, 1.2) * rnd(.92, 1.08) * (1 + .03 * (G.rate || 0)));
    const d = { id: nid(), n: c[0], s, P0: c[2], p0: c[3], price: Math.round(c[2] * f / 100) * 100, owner: null }; if (BIG.includes(c)) d.big = true; return d }
  // How many businesses players could buy right now: open slots, limited by cash (about $12k a business).
  demand(minus = 0) { const G = this.G, sl = slotsOf(G); return G.players.reduce((m, p) => m + Math.min(sl - p.opps.length, Math.max(0, p.cash) / 12000), 0) - minus / 12000 }
  // Big businesses arrive in year 3 (sooner in a short game), or right away when players start rich. Once here, they stay.
  bigNow() { const G = this.G, avg = G.players.reduce((m, p) => m + p.cash, 0) / Math.max(1, G.players.length);
    if (!G.bigOn && (G.year >= Math.min(3, G.years) || avg >= 40000)) { G.bigOn = G.year; return 'new' } return G.bigOn ? 'on' : '' }
  // At least one big business for every 5 players, and one more for every $50k of spare cash, up to one per player.
  // Full players count too: a rich player sells a small business to trade up.
  // Prices stay within reach: a big business never costs more than 1.2x its list price, and the richest player can nearly afford it.
  bigListings() { const G = this.G, n = G.players.length, spare = G.players.reduce((m, p) => m + Math.max(0, p.cash - 15000), 0), reach = Math.max(25000, ...G.players.map(p => p.cash));
    const k = clamp(Math.round(spare / 50000 * (G.mkt || 1)), Math.max(1, Math.round(n / 5)), Math.max(2, n)), ds = IND.filter(x => !G.frozen[x.s] && BIG.some(c => c[1] === x.s)), out = [];
    for (let i = 0; i < k; i++) { const ws = ds.map(x => Math.pow(G.H[x.s] / 100, 2) * (x.cap >= 99 ? .5 : 1)); let r = Math.random() * ws.reduce((a, b) => a + b, 0), j = 0; while (r > ws[j] && j < ds.length - 1) { r -= ws[j]; j++ }
      const f = s => Math.min(1.2, Math.pow(G.H[s] / 100, 1.2)) * rnd(.92, 1.08) * (1 + .03 * (G.rate || 0)), here = BIG.filter(c => c[1] === ds[j].s), fit = here.filter(c => c[2] * f(c[1]) <= reach * 1.25);
      out.push(this.deal(fit.length ? pick(fit) : here.reduce((a, b) => b[2] < a[2] ? b : a), ds[j].s === 'BOND' ? 1 : f(ds[j].s))) } return out }
  listings() { const G = this.G, out = [], flood = [], big = this.bigNow(), bigs = big ? this.bigListings() : [];
    // The market grows with the number of players (scale) and again when players hold more cash or slots than a normal game.
    const normal = 12.8 * G.scale, sc = G.scale * clamp(this.demand(bigs.reduce((m, d) => m + d.price, 0) / 2) * 1.25 / normal, 1, 3) * (G.mkt || 1), most = clamp(Math.round(4 * sc), 9, 20);
    IND.forEach(x => { if (G.frozen[x.s]) return; let n; if (x.s === 'BOND') n = Math.max(1, Math.round(sc)); else if (x.s === 'GOLD') n = Math.max(1, Math.round((G.H.GOLD > 105 ? 2 : 1) * sc)); else n = clamp(Math.round((Math.pow(G.H[x.s] / 100, 2.4) * 1.3 + rnd(-.5, .6)) * sc), 0, most);
      n += G.permits[x.s] || 0; if (x.s !== 'BOND' && x.s !== 'GOLD' && n >= 3 * sc) flood.push(x.d); const cards = shuf(CARDS.filter(c => c[1] === x.s));
      for (let i = 0; i < n; i++) out.push(this.deal(cards[i % cards.length])) });
    G.flood = flood; G.permits = {}; G.bigNew = big === 'new' ? bigs.map(d => d.n) : null; return [...bigs, ...out] }
  // Second wave: if the market nearly sells out in its first half while people still have cash and room, fresh listings drop. Once a year.
  wave() { const G = this.G, sl = slotsOf(G), len = this.mLen(), el = len - G.left; if (G.waved === G.year || el < 5 || el > len * .6) return;
    const open = G.deals.filter(d => !d.owner).length, hungry = G.players.filter(p => p.opps.length < sl && p.cash >= 5000); if (open > Math.max(2, G.deals.length * .2) || hungry.length < 2) return;
    G.waved = G.year; const top = Math.max(...hungry.map(p => p.cash)), pool = [...CARDS, ...(G.bigOn ? BIG : [])].filter(c => !G.frozen[c[1]] && c[2] * Math.pow(G.H[c[1]] / 100, 1.2) <= top);
    if (!pool.length) return; const n = clamp(Math.round(hungry.length * 1.2 * (G.mkt || 1)), 3, 20), add = Array.from({ length: n }, () => this.deal(pick(pool))); G.deals.push(...add);
    G.players.filter(p => p.bot).forEach(p => { p.buyAt = [...(p.buyAt || []), el + ri(3, 8)] });
    this.headline(`Second wave! ${n} fresh businesses just hit the market. Check your phone.`, 'NEW LISTINGS'); this.tellAll(`${n} new businesses just listed. Go!`) }
  startYear() { const G = this.G, P = PACES[G.pace];
    const sav = savingsNow(G); if (G.year > 1) G.players.forEach(p => { p.cash += sav });
    G.players.forEach(p => { p.yearStart = val(G, p); p.yearIncome = 0; p.soldTip = false; p.ask = null; p.ready = false; if (p.st) p.st.ya = 0 });
    this.genYear();
    G.players.forEach(p => { const a = this.makeTip(); let b = this.makeTip(), n = 0; while ((b.text === a.text || b.s === a.s) && n++ < 30) b = this.makeTip(); p.tips = [a, b]; p.known = [a, b] });
    // Trade offers carry over into the new year (they still expire after 3 minutes). Outbid alerts start fresh.
    G.deals = this.listings(); G.lost = {}; G.pops = null; G.popH = null; G.report = null;
    if (G.year > 1) this.humans.forEach(p => { if (Math.random() < .6) { const o = this.incoming(p); if (o) G.trades.push(o) } });
    G.players.filter(p => p.bot).forEach(p => this.botPrune(p));
    G.phase = 'tips'; G.left = this.T('tips'); G.swan = false;
    G.newsTag = 'NEWS'; G.news = (G.year > 1 ? `Year ${G.year}. Everyone saved ${money(sav)}. ` : '') + (G.flood.length ? `New listings flood ${G.flood.join(' and ')}. Hot districts get crowded fast.` : G.year === 1 ? 'Read your secret tips on your phone. The deal market opens soon.' : 'A quiet year for new listings. Bargains are rare.');
    const bigs = G.deals.filter(d => d.big).length; if (bigs && !G.bigNew) G.news += ` ${bigs === 1 ? 'One big business is' : bigs + ' big businesses are'} for sale too.`;
    if (G.bigNew) { const names = [...new Set(G.bigNew)]; this.alert('NEW IN TOWN', `Big businesses arrive in Neo Harbor: ${names.slice(0, 3).join(', ')}${names.length > 3 ? ' and more' : ''}. They cost more and earn more.`); G.news = `New in town: big businesses like the ${names[0]}! ` + G.news; this.tellAll('Big businesses just arrived. Check the market.') }
    this.log(null, `Year ${G.year} begins. ${G.deals.length} businesses are for sale.`); this.changed() }

  // ---- bots ----
  signal(p, s) { let v = 0; for (const t of p.known) { if (t.s !== s) continue; const w = p.pers === 'tipster' ? 2 : 1; if (t.k === 'up') v += .12 * w; if (t.k === 'down') v -= .14 * w; if (t.k === 'big') v += (p.pers === 'wild' ? .08 : 0) * w } return v }
  botScore(p, d) { const G = this.G; let pr;
    if (d.s === 'BOND' || d.s === 'GOLD') pr = econ(G, d).profit; else { const save = G.H[d.s]; G.H[d.s] = save * (1 + this.signal(p, d.s)); pr = econ(G, d, p.pers === 'hot' ? 0 : 1).profit; G.H[d.s] = save }
    let y = 4 * pr / d.price; const h = G.H[d.s]; if (p.pers === 'hot') y += (h - 100) / 400; if (p.pers === 'value') y += (100 - h) / 300; if (p.pers === 'safe') { if (d.s === 'BOND' || d.s === 'GOLD') y += .08; if (d.s === 'COIN') y -= .3 } if (p.pers === 'wild' && (d.s === 'COIN' || d.s === 'TECH')) y += .06;
    if (p.opps.some(o => o.s === d.s)) y -= p.pers === 'hot' ? 0 : .05; return y + rnd(-.02, .02) }
  botBuy(p, canBid) { const G = this.G; if (p.opps.length >= slotsOf(G)) return; const buffer = { safe: 6000, wild: 0, hot: 500, tipster: 1500, value: 2500 }[p.pers], min = { safe: .1, wild: .08, hot: .06, tipster: .1, value: .12 }[p.pers];
    const opts = G.deals.filter(d => !d.owner && d.price <= p.cash - buffer).map(d => [d, this.botScore(p, d)]).filter(x => x[1] > min).sort((a, b) => b[1] - a[1]); if (opts.length) return this.buyDeal(p, opts[0][0]);
    // Sometimes a computer player gets into a bidding war, if the business still looks good at the higher price.
    if (!canBid || Math.random() > .4) return; const bids = G.deals.filter(d => d.owner && d.owner !== p.id && d.price + RULES.BID <= p.cash - buffer).map(d => [d, this.botScore(p, { ...d, price: d.price + RULES.BID })]).filter(x => x[1] > min + .02).sort((a, b) => b[1] - a[1]); if (bids.length) this.outbid(p, bids[0][0]) }
  // A computer player with spare cash grows its best business in a district that isn't slumping.
  botExpand(p) { const G = this.G, keep = { safe: 9000, wild: 2000, hot: 4000, tipster: 5000, value: 6000 }[p.pers] || 5000; if (Math.random() < .4) return;
    const o = p.opps.filter(o => expandCost(o) && expandCost(o) <= p.cash - keep && G.H[o.s] >= 95 && econ(G, o).profit > 0).sort((a, b) => econ(G, b).profit / b.P0 - econ(G, a).profit / a.P0)[0]; if (o) this.expand(p, o, expandCost(o)) }
  botPrune(p) { const G = this.G; for (const o of [...p.opps]) { const pr = econ(G, o).profit, h = G.H[o.s]; let sell = false;
    if (pr < 0 && p.pers !== 'value' && Math.random() < .7) sell = true; if (p.pers === 'value' && h > 140) sell = true; if (p.pers === 'hot' && h < 90) sell = true; if (this.signal(p, o.s) < -.2 && p.pers !== 'value' && Math.random() < .5) sell = true;
    if (sell) this.sellOpp(p, o) } }
  incoming(me) { const G = this.G, bots = G.players.filter(p => p.bot); if (!bots.length || !me.opps.length) return null; const b = pick(bots), o = pick(me.opps), v = value(G, o);
    if (Math.random() < .6) { const cash = Math.round(v * rnd(1.08, 1.22) / 50) * 50; if (b.cash < cash || b.opps.length >= slotsOf(G)) return null; return { id: nid(), from: b.id, to: me.id, give: [], get: [o.id], cg: cash, cr: 0, at: Date.now() } }
    if (!b.opps.length) return null; const t = pick(b.opps); return { id: nid(), from: b.id, to: me.id, give: [t.id], get: [o.id], cg: 0, cr: 0, at: Date.now() } }

  // ---- shared actions ----
  buyDeal(p, d, how) { const G = this.G; if (d.owner || p.cash < d.price || p.opps.length >= slotsOf(G)) return false; if (d.list == null) d.list = d.price; d.owner = p.id; p.cash -= d.price; const o = { id: nid(), n: d.n, s: d.s, P0: d.P0, p0: d.p0, paid: d.price, y: G.year, earned: 0, boughtH: G.H[d.s] }; p.opps.push(o); d.opp = o.id; this.log(p, how || `bought the ${d.n} in ${BY[d.s].d} for ${money(d.price)}.`); if (!p.bot) this.stat(p)[how ? 'bids' : 'buys']++; this.changed(); return true }
  // Outbid the current holder while the market is open: they get their money back, the new bidder pays more. No take-backs.
  outbid(p, d, all) { const G = this.G, prev = G.players.find(x => x.id === d.owner);
    if (G.phase !== 'market' || G.paused || !d.owner || d.owner === p.id || p.opps.length >= slotsOf(G)) return false;
    let amt = d.price + RULES.BID; if (p.cash < amt) { if (!all || p.cash <= d.price) return false; amt = Math.floor(p.cash) }
    if (d.list == null) d.list = d.price;
    if (prev) { if (!prev.bot) this.stat(prev).lost++; const o = prev.opps.find(x => x.id === d.opp); if (o) { prev.opps = prev.opps.filter(x => x !== o); prev.cash += o.paid } prev.ready = false;
      if (prev.bot) { (prev.buyAt = prev.buyAt || []).push(this.mLen() - G.left + ri(3, 7)) } else { const L = G.lost[prev.id] = (G.lost[prev.id] || []).filter(x => x.deal !== d.id); L.push({ id: nid(), deal: d.id, n: d.n, by: p.name, price: amt }); if (L.length > 8) L.shift() } }
    d.owner = null; d.price = amt; d.bids = (d.bids || 0) + 1;
    this.buyDeal(p, d, `outbid ${prev ? prev.name : 'someone'} for the ${d.n}: ${money(amt)}.`);
    if (G.left < RULES.HOLD) { G.mLen = this.mLen() + RULES.HOLD - G.left; G.left = RULES.HOLD; this.headline(`Bidding war on the ${d.n}! The clock holds at ${RULES.HOLD} seconds so everyone can answer.`, 'BIDDING WAR') }
    return true }
  // A business still being bid on can't be sold or traded until the market closes.
  bidding(o) { const G = this.G; return !!o && G.phase === 'market' && G.deals.some(d => d.opp === o.id) }
  sellOpp(p, o) { const G = this.G; if (!p.bot) this.stat(p).sells++; p.opps = p.opps.filter(x => x !== o); const v = value(G, o) * RULES.SELL; p.cash += v; this.log(p, `sold their ${o.n} for ${money(v)}.`); this.changed() }
  tipAsk(p) { return p.ask || (p.ask = Math.round(({ safe: 700, wild: 300, hot: 500, tipster: 900, value: 500 }[p.pers] + rnd(-100, 150)) / 50) * 50) }
  swapOk(bot, give, get) { const worth = o => value(this.G, o) + 4 * econ(this.G, o).profit * (1 + this.signal(bot, o.s) * 2); return worth(give) >= worth(get) * 1.05 }
  doSwap(a, give, b, get) { a.opps = a.opps.filter(o => o !== give); b.opps = b.opps.filter(o => o !== get); a.opps.push(get); b.opps.push(give); a.swaps++; b.swaps++; [a, b].forEach(x => { if (!x.bot) this.stat(x).trades++ }); this.log(a, `swapped their ${give.n} for ${b.name}'s ${get.n}.`); this.changed() }

  expand(p, o, c) { p.cash -= c; o.lv = (o.lv || 1) + 1; o.spent = (o.spent || 0) + c; p.ex = (p.ex || 0) + 1; if (!p.bot) this.stat(p).ex = (this.stat(p).ex || 0) + 1; this.log(p, `expanded their ${o.n} to level ${o.lv} for ${money(c)}.`); this.changed() }

  // ---- trades between players ----
  // A trade: the sender (from) gives businesses `give` and cash `cg`; the receiver (to) gives businesses `get` and cash `cr`.
  // Returns why it can't happen right now, or '' when it can.
  tradeProblem(t) { return tradeIssue(this.G, t) }
  tradeText(t) { const G = this.G, a = G.players.find(x => x.id === t.from), b = G.players.find(x => x.id === t.to), side = (pl, ids, c) => [...ids.map(i => (pl.opps.find(o => o.id === i) || {}).n).filter(Boolean), c ? money(c) : ''].filter(Boolean).join(' + ') || 'nothing';
    return `${a.name} traded ${side(a, t.give, t.cg)} to ${b.name} for ${side(b, t.get, t.cr)}.` }
  doTrade(t) { const G = this.G, a = G.players.find(x => x.id === t.from), b = G.players.find(x => x.id === t.to), text = this.tradeText(t);
    const A = a.opps.filter(o => t.give.includes(o.id)), B = b.opps.filter(o => t.get.includes(o.id));
    a.opps = a.opps.filter(o => !A.includes(o)).concat(B); b.opps = b.opps.filter(o => !B.includes(o)).concat(A); a.cash += t.cr - t.cg; b.cash += t.cg - t.cr;
    [a, b].forEach(x => { x.swaps++; if (!x.bot) this.stat(x).trades++ });
    // Other open offers that include any business that just changed hands can't happen any more.
    const moved = new Set([...t.give, ...t.get]); G.trades = G.trades.filter(x => x !== t && !x.give.concat(x.get).some(i => moved.has(i)));
    this.log(a, text.slice(a.name.length + 1)); this.changed() }
  // What a computer player thinks something is worth to them: today's value plus a year of profit, nudged by their tips.
  botWorth(bot, o) { return value(this.G, o) + 4 * econ(this.G, o).profit * (1 + this.signal(bot, o.s) * 2) }
  offer(p, m) { const G = this.G, q = G.players.find(x => x.id === m.to), ids = v => [...new Set((Array.isArray(v) ? v : []).map(String))].slice(0, 5), amt = v => clamp(Math.round(+v || 0), 0, 1e9);
    if (!q || q === p) return; const t = { id: nid(), from: p.id, to: q.id, give: ids(m.give), get: ids(m.get), cg: amt(m.cg), cr: amt(m.cr), at: Date.now() };
    if (t.cg && t.cr) { const n = t.cg - t.cr; t.cg = Math.max(0, n); t.cr = Math.max(0, -n) }
    if (!t.give.length && !t.get.length) { this.note(p, 'Add at least one business to the trade.'); this.changed(); return }
    // A counter-offer replaces the offer it answers.
    if (m.re) { const old = G.trades.find(x => x.id === m.re && x.to === p.id); if (old) { G.trades = G.trades.filter(x => x !== old); const s = G.players.find(x => x.id === old.from); if (s && s.id !== q.id) this.note(s, `${p.name} turned down your offer.`) } }
    const why = this.tradeProblem(t); if (why) { this.note(p, why); this.changed(); return }
    if (q.bot) { const A = p.opps.filter(o => t.give.includes(o.id)), B = q.opps.filter(o => t.get.includes(o.id));
      const inn = A.reduce((s2, o) => s2 + this.botWorth(q, o), 0) + t.cg, out = B.reduce((s2, o) => s2 + this.botWorth(q, o), 0) + t.cr;
      if (inn >= out * 1.05 + 200 && (q.cash - t.cr + t.cg) >= 0) { this.doTrade(t); this.note(p, `${q.name} said yes! The trade is done.`) }
      else this.note(p, `${q.name}: ${pick(['No thanks. I like what I have.', 'Sweeten it and maybe.', 'My tips say keep it.', 'Ha. Nice try.', 'Not at that price.'])}`); this.changed(); return }
    G.trades = G.trades.filter(x => !(x.from === p.id && x.to === q.id)); G.trades.push(t); this.note(q, `${p.name} sent you a trade offer.`); this.changed() }
  tradeReply(p, id, ok) { const G = this.G, t = G.trades.find(x => x.id === id && x.to === p.id); if (!t) return; const a = G.players.find(x => x.id === t.from);
    if (!ok) { G.trades = G.trades.filter(x => x !== t); if (a) this.note(a, `${p.name} turned down your offer.`); this.changed(); return }
    const why = this.tradeProblem(t); if (why) { this.note(p, why); this.changed(); return }
    this.doTrade(t); this.note(p, 'Trade done!'); if (a) this.note(a, `${p.name} accepted your trade!`); this.changed() }

  action(id, m) {
    const G = this.G, p = G.players.find(x => x.id === id && !x.bot); if (!p) return; p.seen = Date.now();
    const st = this.stat(p); st.last = Date.now(); if (m.t === 'look') { if (m.tab === 'tips' || m.tab === 'market') st.saw[m.tab] = G.year + ':' + G.phase; return } st.acts++; st.ya++;
    const canTrade = G.phase === 'tips' || G.phase === 'market';
    if (m.t === 'ready' && canTrade) { p.ready = !!m.on; this.changed(); this.checkReady(); return }
    if (G.paused && ['buy', 'bid', 'sell', 'tip', 'expand', 'offer', 'tradeReply'].includes(m.t)) { this.note(p, 'The game is paused. Hold on until the host resumes.'); this.changed(); return }
    if (m.t === 'bid') { const d = G.deals.find(x => x.id === m.deal); if (G.phase !== 'market' || !d) return; if (d.price !== m.at) { this.note(p, `Someone bid first. The ${d.n} is ${money(d.price)} now.`); this.changed(); return }
      if (d.owner === p.id) return;
      // Trade up: slots are full, so sell one business to the bank and buy this one in the same tap.
      if (m.swap && p.opps.length >= slotsOf(G)) { const o = p.opps.find(x => x.id === m.swap), need = d.owner ? d.price + RULES.BID : d.price;
        if (!o) return; if (this.bidding(o)) { this.note(p, `Bidding is still open on your ${o.n}. Pick another one to sell.`); this.changed(); return }
        if (p.cash + value(G, o) * RULES.SELL < need) { this.note(p, `Selling your ${o.n} still would not cover ${money(need)}.`); this.changed(); return }
        this.sellOpp(p, o) }
      if (!d.owner) { if (!this.buyDeal(p, d)) { this.note(p, 'You cannot afford that one or your slots are full.'); this.changed() } return }
      if (d.owner === p.id) return; if (!this.outbid(p, d, m.all)) { this.note(p, 'You cannot cover that bid or your slots are full.'); this.changed() } return }
    if (m.t === 'buy') { const d = G.deals.find(x => x.id === m.deal); if (G.phase !== 'market') return this.note(p, 'The market is not open yet.'), this.changed(); if (!d) return; if (d.owner && d.owner !== p.id) { const w = G.players.find(x => x.id === d.owner); this.note(p, `${w ? w.name : 'Someone'} got the ${d.n} first. You can still outbid them.`); this.changed(); return } if (!this.buyDeal(p, d)) { this.note(p, 'You cannot afford that one or your slots are full.'); this.changed() } return }
    if (m.t === 'sell' && (canTrade || G.phase === 'review')) { const o = p.opps.find(x => x.id === m.opp); if (this.bidding(o)) { this.note(p, 'Bidding is still open on that one. You can sell it after the market closes.'); this.changed(); return } if (o) { this.sellOpp(p, o); this.note(p, `Sold your ${o.n} to the bank.`) } return }
    if (m.t === 'expand') { const o = p.opps.find(x => x.id === m.opp), c = o && expandCost(o); if (!o) return;
      if (!['tips', 'market', 'review'].includes(G.phase)) { this.note(p, 'You can expand during tips, the market or the year results.'); this.changed(); return }
      if (!c) { this.note(p, `Your ${o.n} can't grow any bigger.`); this.changed(); return } if (this.bidding(o)) { this.note(p, 'Bidding is still open on that one. Expand it after the market closes.'); this.changed(); return }
      if (p.cash < c) { this.note(p, `Expanding costs ${money(c)}. Not enough cash yet.`); this.changed(); return } this.expand(p, o, c); this.note(p, `Your ${o.n} is now level ${o.lv}. Sales are up.`); return }
    if (m.t === 'tip' && canTrade) { const b = G.players.find(x => x.id === m.from && x.bot); if (!b || b.soldTip) return; const ask = this.tipAsk(b); if (p.cash < ask) return; p.cash -= ask; b.cash += ask; b.soldTip = true; this.stat(p).tips++; const tip = { ...pick(b.tips), from: b.name }; p.known.push(tip); this.log(p, `bought a tip from ${b.name}.`); this.note(p, `New tip from ${b.name}: ${tip.text}`); this.changed(); return }
    if (m.t === 'offer') this.offer(p, m);
    if (m.t === 'tradeReply') this.tradeReply(p, m.id, !!m.ok);
    if (m.t === 'tradeCancel') { const t = G.trades.find(x => x.id === m.id && x.from === p.id); if (t) { G.trades = G.trades.filter(x => x !== t); this.changed() } }
  }
  // How each person is playing, for the Game Master's players and analytics panels.
  stat(p) { return p.st || (p.st = { acts: 0, ya: 0, buys: 0, bids: 0, lost: 0, sells: 0, tips: 0, trades: 0, last: 0, saw: {} }) }
  checkReady() { const G = this.G; if (G.paused) return; const hs = this.humans.filter(p => this.online(p)); if (hs.length && hs.every(p => p.ready)) { if (G.phase === 'tips') this.openMarket(); else if (G.phase === 'market') this.closeMarket() } }

  // ---- phases ----
  openMarket() { const G = this.G, P = PACES[G.pace]; if (G.phase !== 'tips') return; G.phase = 'market'; G.left = G.mLen = this.T('market'); G.players.forEach(p => p.ready = false);
    G.players.filter(p => p.bot).forEach(p => { const speed = { hot: .25, wild: .35, tipster: .5, value: .7, safe: .75 }[p.pers]; p.buyAt = [0, 1, 2].map(k => Math.round(clamp(P.market * speed * rnd(.4, 1.3) + k * rnd(3, 7), 8, P.market - 2))) });
    G.news = 'The deal market is open. Buy on your phone. Anyone can outbid you until the clock runs out.'; this.log(null, 'The deal market is open.'); this.changed() }
  closeMarket() { const G = this.G; if (G.phase !== 'market') return; for (let r = 0; r < 2; r++) G.players.filter(p => p.bot).forEach(p => { if (r === 0 || Math.random() < .6) this.botBuy(p) });
    G.players.filter(p => p.bot).forEach(p => this.botExpand(p));
    G.phase = 'year'; G.q = 0; G.left = 1; G.players.forEach(p => p.ready = false); G.news = `Year ${G.year} begins. Watch the city.`; this.log(null, 'The deal market closes. The year begins.'); this.changed() }
  quarter(q) { const G = this.G, ev = G._qs[q], mv = {};
    IND.forEach(x => { if (x.s === 'BOND') { mv.BOND = 0; return } const e = ev && ev.e[x.s] || 0; let drag = 0; if (x.cap < 99) { const sat = count(G, x.s) / cap(G, x.s); if (sat > 1) drag = 4 * (sat - 1) } const m = e + gauss() * x.v * (G.volK ?? 1) - drag + (G.rate || 0) * ({ REAL: 1.5, TECH: 1, COIN: 2, GOLD: -1 }[x.s] ?? .5) + (G.frozen[x.s] ? 1.5 : 0); G.H[x.s] = clamp(G.H[x.s] * (1 + m / 100), 30, 260); mv[x.s] = m; G.move[x.s] = (G.H[x.s] / G.startH[x.s] - 1) * 100 });
    const pops = {}, dbl = G.double; G.players.forEach(p => p.opps.forEach(o => { const pr = Math.round(econ(G, o).profit * (dbl === o.s ? 2 : 1) * (o.bonus ? 2 : 1) * (o.skip ? 0 : 1)); delete o.bonus; delete o.skip; p.cash += pr; p.income += pr; p.yearIncome += pr; o.earned += pr; pops[o.id] = pr }));
    G.players.forEach(p => { while (p.cash < 0 && p.opps.length) { const w = [...p.opps].sort((a, b) => econ(G, a).profit - econ(G, b).profit)[0]; const v = value(G, w) * RULES.SELL; p.opps = p.opps.filter(x => x !== w); p.cash += v; this.log(p, `ran out of cash and had to sell the ${w.n}.`); this.note(p, `You ran out of cash. The bank sold your ${w.n} for ${money(v)}.`) } });
    G.double = null; G.pops = pops; G.popH = mv; G.popK = nid(); G.newsTag = 'NEWS'; G.swan = !!(ev && ev.t.startsWith('BLACK')); G.news = `Q${q + 1}: ${ev ? ev.t : 'A quiet quarter. Business as usual.'}`; if (G.swan) this.alert('BLACK SWAN', ev.t.replace('BLACK SWAN: ', ''), { e: ev.e }); this.log(null, `Q${q + 1}: ${ev ? ev.t : 'quiet quarter'}.`); this.changed() }
  endYear() { const G = this.G; G.phase = 'review'; G.newsTag = 'NEWS'; G.left = this.T('review'); G.pops = null; G.popH = null; G.swan = false;
    G.report = IND.filter(x => x.s !== 'BOND').map(x => [x.s, (G.H[x.s] / G.startH[x.s] - 1) * 100]).sort((a, b) => b[1] - a[1]);
    G.players.forEach(p => { p.hist.push(val(G, p)); p.lastGain = val(G, p) - p.yearStart; p.opps.forEach(o => { if (!p.best || o.earned > p.best.e) p.best = { e: o.earned, n: o.n } }); p.known = p.known.map(t => ({ ...t, right: this.judge(t) })) });
    IND.forEach(x => { if (x.s !== 'BOND') G.H[x.s] += .22 * (100 - G.H[x.s]) });
    const rep = G.report; G.news = `Year ${G.year} closes. Hottest district: ${BY[rep[0][0]].d}. Coldest: ${BY[rep.at(-1)[0]].d}.`; this.log(null, `Year ${G.year} is over.`);
    if (G.year >= G.years) this.endGame(); else this.changed() }
  nextYear() { const G = this.G; if (G.phase !== 'review') return; if (G.year >= G.years) return this.endGame(); G.year++; this.startYear() }
  endGame() { const G = this.G; G.phase = 'over'; G.players.forEach(p => { p.dips = p.opps.filter(o => o.boughtH < 88 && G.H[o.s] >= 100).length });
    const by = f => [...G.players].sort((a, b) => f(b) - f(a))[0], aw = [];
    const op = by(p => p.income); aw.push(['Best Operator', `${op.name} made ${money(op.income)} in profit`]);
    const dv = by(p => new Set(p.opps.map(o => o.s)).size), dn = new Set(dv.opps.map(o => o.s)).size; if (dn >= 3) aw.push(['Well Diversified', `${dv.name} owns in ${dn} districts`]);
    const dp = by(p => p.dips); if (dp.dips) aw.push(['Bought the Dip', `${dp.name} bought in a slow district that came back`]);
    const bc = [...G.players].filter(p => p.best).sort((a, b) => b.best.e - a.best.e)[0]; if (bc) aw.push(['Best Buy', `${bc.name}'s ${bc.best.n} made ${money(bc.best.e)}`]);
    const eb = by(p => p.ex || 0); if (eb.ex) aw.push(['Empire Builder', `${eb.name} expanded ${eb.ex} time${eb.ex > 1 ? 's' : ''}`]);
    const tr = by(p => p.swaps); if (tr.swaps) aw.push(['Deal Maker', `${tr.name} made ${tr.swaps} trade${tr.swaps > 1 ? 's' : ''}`]);
    G.final = { ranking: ranked(G).map(p => p.id), awards: aw }; G.news = `Game over! ${ranked(G)[0].name} wins Neo Harbor.`; this.log(null, 'Game over.'); this.changed() }

  // ---- Game Master ----
  shock(e, news, tag) { const G = this.G, mv = {}; for (const k in e) { if (k === 'BOND') continue; G.H[k] = clamp(G.H[k] * (1 + e[k] / 100), 30, 260); mv[k] = e[k]; if (G.startH[k]) G.move[k] = (G.H[k] / G.startH[k] - 1) * 100 }
    G.popH = mv; G.popK = nid(); G.pops = null; this.headline(news, tag, { e }) }
  headline(news, tag, extra) { const G = this.G; G.news = news; G.newsTag = tag; G.swan = tag === 'BLACK SWAN'; if (tag !== 'GAME MASTER') this.alert(tag, news, extra); this.log(null, news.toUpperCase().startsWith(tag) ? news : `${tag}: ${news}`); this.changed() }
  // A big popup on the shared screen. The host shows it for a few seconds; anyone at the laptop can close it.
  alert(tag, text, extra) { this.G.alert = { k: nid(), tag, text, at: Date.now(), ...extra } }
  tellAll(t) { this.humans.forEach(p => this.note(p, t)) }
  flashSale(want) { const G = this.G, s = want && want !== 'any' && BY[want] ? want : pick(IND.filter(i => i.cap < 99).map(i => i.s)); const d = this.addDeals(s, 1, .6, true)[0]; G.flashQ = null;
    this.headline(`FLASH SALE! ${d.n} in ${BY[s].d} for only ${money(d.price)}. First tap wins!`, 'FLASH SALE', { deal: { id: d.id, n: d.n, s, price: d.price, was: d.P0 } }); this.tellAll(`FLASH SALE: ${d.n} for ${money(d.price)}. Go!`);
    G.players.filter(p => p.bot).forEach(p => { p.buyAt = [...(p.buyAt || []), this.mLen() - G.left + ri(4, 9)] }); return d }
  addDeals(s, n, f, label) { const G = this.G, cards = shuf(CARDS.filter(c => c[1] === s)), out = [];
    for (let i = 0; i < n; i++) { const d = this.deal(cards[i % cards.length], f); d.flash = !!label; G.deals.push(d); out.push(d) } return out }
  gmAction(a) { const G = this.G, live = G.phase !== 'lobby' && G.phase !== 'over', open = G.phase === 'tips' || G.phase === 'market', x = a.s && BY[a.s];
    const fail = t => ({ ok: false, t }), done = t => ({ ok: true, t });
    switch (a.t) {
      case 'pause': this.hostAction('pause'); return done(G.paused ? 'Paused' : 'Resumed');
      case 'next': this.hostAction('next'); return done('Moved to the next phase');
      case 'time': { if (!['tips', 'market', 'review'].includes(G.phase)) return fail('No timer is running'); const sec = [15, 30, 60].includes(+a.v) ? +a.v : 15, add = Math.min(sec, 900 - G.left); if (add <= 0) return fail('The clock is already at 15 minutes');
        if (G.phase === 'market') G.mLen = this.mLen() + add; G.left += add; this.changed(); return done(`Added ${sec === 60 ? '1 minute' : sec + ' seconds'}`) }
      case 'timer': { const lim = TIMER_LIMITS[a.k], v = Math.round(+a.v); if (!lim) return fail('Unknown timer'); if (G.phase === 'over') return fail('The game is over');
        if (!(v >= lim[0] && v <= lim[1])) return fail(`Pick ${clock(lim[0])} to ${clock(lim[1])}`); G.times = { ...(G.times || {}), [a.k]: v }; this.changed();
        const n = { tips: 'Tips and trades', market: 'Deal market', review: 'Results' }[a.k]; return done(`${n}: ${clock(v)}${live ? ' from the next round' : ''}`) }
      case 'rate': { const r = clamp(+a.v, -2, 2); if (r === G.rate) return fail('That is already the stance'); const up = r > G.rate; G.rate = r; if (!live) { this.changed(); return done('Bank stance set to ' + STANCES[r]) }
        this.headline(up ? `The Central Bank cuts rates. ${STANCES[r]} now. Borrowing is cheaper and prices rise. Real estate and tech love it.` : `The Central Bank raises rates. ${STANCES[r]} now. Costs go up and the city cools. Thin margins beware.`, 'CENTRAL BANK'); this.tellAll(`Central Bank: ${STANCES[r]}`); return done('Bank stance: ' + STANCES[r]) }
      case 'permits': { if (!x || x.cap >= 99 || !live) return fail('Pick a business district during the game'); if (G.frozen[a.s]) delete G.frozen[a.s]; const n = Math.max(2, Math.round(2 * G.scale));
        if (open) { this.addDeals(a.s, n); this.headline(`City Hall opens ${n} new business permits in ${x.d}! Fresh listings just hit the market.`, 'CITY HALL'); this.tellAll(`${n} new listings in ${x.d}`) } else { G.permits[a.s] = (G.permits[a.s] || 0) + n; this.headline(`City Hall approves ${n} new permits in ${x.d}. They hit the market next year.`, 'CITY HALL') } return done(`${n} permits in ${x.d}`) }
      case 'freeze': { if (!x || x.cap >= 99 || !live) return fail('Pick a business district during the game'); if (G.frozen[a.s]) { delete G.frozen[a.s]; this.headline(`City Hall lifts the building freeze in ${x.d}.`, 'CITY HALL'); return done('Freeze lifted') }
        G.frozen[a.s] = true; const pulled = G.deals.filter(d => d.s === a.s && !d.owner).length; G.deals = G.deals.filter(d => d.s !== a.s || d.owner); this.headline(`City Hall freezes new businesses in ${x.d}.${pulled ? ` ${pulled} listing${pulled > 1 ? 's are' : ' is'} pulled.` : ''} Owners there face less competition.`, 'CITY HALL'); return done('Froze ' + x.d) }
      case 'subsidy': case 'tax': { if (!x || !live || a.s === 'BOND') return fail('Pick a district during the game'); const w = [1, 2, 3].includes(+a.v) ? +a.v : 2, up = a.t === 'subsidy', e = (up ? 1 : -1) * GM_POW[a.t][w], word = GM_POW.word[w];
        this.shock({ [a.s]: e }, up ? `City Hall gives ${x.d} a ${w === 3 ? 'huge' : w === 1 ? 'small' : 'big'} subsidy. ${x.n} businesses get a boost.` : `City Hall slaps a ${word} tax on ${x.d}. ${x.n} businesses take a ${w === 1 ? 'small ' : w === 3 ? 'big ' : ''}hit.`, 'CITY HALL');
        this.gmNote({ kind: 'district', s: a.s, e, t: `${up ? 'Subsidy' : 'Tax'} on ${x.d} (${e > 0 ? '+' : ''}${e}%)` }); return done(`${up ? 'Subsidy for' : 'Taxed'} ${x.d} (${e > 0 ? '+' : ''}${e}%)`) }
      case 'catchup': { if (!live) return fail('The catch-up tax works during the game'); const r = ranked(G), p = r[0], q = r[1]; if (!q) return fail('It needs at least two players');
        const f = [25, 50, 75].includes(+a.v) ? +a.v : 50, lead = val(G, p) - val(G, q); if (lead < 1000) return fail(`${p.name} and ${q.name} are nearly tied`);
        const want = Math.round(lead * f / 100 / 100) * 100, amt = Math.min(want, Math.floor(p.cash / 100) * 100); if (!amt) return fail(`${p.name} has no cash to pay it. Try their businesses under One player`);
        const share = { 25: 'a quarter', 50: 'half', 75: 'three quarters' }[f];
        return this.gmCash({ p: p.id, v: -amt, why: 'catch', pub: true }, `Catch-up tax! ${p.name} pays ${money(amt)}, ${amt < want ? 'all their cash' : share + ' of their lead'} over ${q.name}. The lead drops to ${money(lead - amt)}.`) }
      case 'pcash': return this.gmCash(a);
      case 'pbiz': return this.gmBiz(a);
      case 'undo': return this.gmUndo(a.k);
      case 'event': { const ev = EVENTS[+a.i]; if (!ev || !live) return fail('Fire events during the game'); this.shock(ev.e, ev.t + '!', 'BREAKING'); return done(ev.t) }
      case 'swan': { const ev = SWANS[+a.i]; if (!ev || !live) return fail('Fire the Black Swan during the game'); this.shock(ev.e, ev.t.replace('BLACK SWAN: ', ''), 'BLACK SWAN'); this.tellAll('BLACK SWAN! Check the big screen.'); return done('Black Swan fired') }
      case 'scenario': { const sc = SCENARIOS[a.k]; if (!sc || !live) return fail('Pick a scenario during the game'); if (sc.rate != null) G.rate = clamp(sc.rate, -2, 2); this.shock(sc.e, sc.t, 'BREAKING'); this.tellAll(sc.n + '!'); return done(sc.n) }
      case 'rumor': { if (!x || !live) return fail('Pick a district during the game'); const t = a.up ? `Word on the street: ${x.d} is about to take off.` : `Word on the street: trouble is coming for ${x.d}.`; this.headline(t + ' Is it true?', 'RUMOR'); this.tellAll('Rumor: ' + t); return done('Rumor spread') }
      case 'flash': { if (G.phase === 'market') { const d = this.flashSale(a.s); return done('Flash sale: ' + d.n) } if (!live) return fail('Flash sales happen during the game');
        G.flashQ = a.s || 'any'; this.changed(); return done('Flash sale queued. It drops a few seconds after the market opens') }
      case 'audit': { if (!live) return fail('Audit during the game'); const p = ranked(G)[0], amt = Math.round(Math.min(p.cash, val(G, p) * .1) / 50) * 50; if (amt <= 0) return fail(`${p.name} has no cash to take`); p.cash -= amt; this.note(p, `You were audited! You paid ${money(amt)} in back taxes.`); this.gmNote({ kind: 'cash', p: p.id, v: -amt, why: 'tax', side: 'take', pub: true, t: `${p.name}: −${money(amt)} (audit)` }); this.headline(`The city audits the richest player. ${p.name} pays ${money(amt)} in back taxes!`, 'CITY HALL'); return done(`Audited ${p.name}`) }
      case 'windfall': { if (!live) return fail('Windfalls happen during the game'); const p = ranked(G).at(-1); p.cash += 6000; this.note(p, 'A distant aunt left you $6,000!'); this.gmNote({ kind: 'cash', p: p.id, v: 6000, why: 'aunt', side: 'give', pub: true, t: `${p.name}: +$6,000 (windfall)` }); this.headline(`${p.name} inherits $6,000 from a distant aunt. Never count them out!`, 'LUCKY BREAK'); return done(`Windfall to ${p.name}`) }
      case 'double': { if (!x || !live || a.s === 'BOND') return fail('Pick a district during the game'); G.double = a.s; this.headline(`Double payday in ${x.d}! Every business there pays twice next quarter.`, 'CITY HALL'); return done('Double payday in ' + x.d) }
      case 'dial': { const d = DIALS[a.k]; if (!d) return fail('Unknown setting'); G[a.k] = +a.v; const label = (d.o.find(o => o[0] === +a.v) || [0, a.v])[1]; if (live) this.headline(`${d.n} changed to ${label}.`, 'GAME MASTER'); else this.changed(); return done(`${d.n}: ${label}`) }
      case 'money': { const k = a.k, lim = MONEY[k], v = k === 'mkt' || k === 'raiseUp' ? +a.v : Math.round(+a.v); if (!lim || k === 'stimulus') return fail('Unknown setting'); if (G.phase === 'over') return fail('The game is over');
        if (k === 'raiseUp') { const o = lim.o.find(x => x[0] === v); if (!o) return fail('Unknown setting'); if ((G.raiseUp || 0) === v) return fail('Already ' + o[1]); G.raiseUp = v;
          if (live) { this.headline(v ? `Savings now grow ${Math.round(v * 100)}% every year. Next year everyone saves ${money(savingsNow(G, G.year + 1))}.` : 'Yearly savings stop growing.', 'GAME MASTER'); this.tellAll(v ? `Savings grow ${Math.round(v * 100)}% a year now.` : 'Savings stay flat now.') } else this.changed(); return done(`Savings: ${o[1]}`) }
        if (k === 'mkt') { const o = lim.o.find(x => x[0] === v); if (!o) return fail('Unknown market size'); if (G.mkt === v) return fail('Already ' + o[1]); G.mkt = v; this.changed(); return done(`Market size: ${o[1]}${live ? ' from the next listings' : ''}`) }
        if (!(v >= lim.lo && v <= lim.hi)) return fail(k === 'slots' ? `Pick ${lim.lo} to ${lim.hi} slots` : `Pick ${money(lim.lo)} to ${money(lim.hi)}`);
        if (k === 'startCash') { if (G.phase !== 'lobby') return fail('Starting cash is set in the lobby. Send a stimulus check instead'); G.startCash = v; G.players.forEach(p => { p.cash = v; p.hist = [v] }); this.changed(); return done(`Everyone starts with ${money(v)}`) }
        if (k === 'raise') { if (G.raise === v) return fail('Already ' + money(v)); G.raise = v; if (live) { this.headline(`Yearly savings are now ${money(v)}. Everyone gets it at the start of each new year.`, 'GAME MASTER'); this.tellAll(`Yearly savings: ${money(v)} from next year.`) } else this.changed(); return done(`Yearly savings: ${money(v)}`) }
        if (k === 'slots') { const most = Math.max(0, ...G.players.map(p => p.opps.length)); if (v < most) return fail(`Someone already owns ${most}. Pick ${most} or more`); if (slotsOf(G) === v) return fail(`Already ${v} slots`); G.slots = v;
          if (live) { this.headline(`Everyone can now own up to ${v} businesses.`, 'GAME MASTER'); this.tellAll(`You can now own up to ${v} businesses.`) } else this.changed(); return done(`${v} business slots`) } return fail('Unknown setting') }
      case 'stimulus': { const v = Math.round(+a.v), lim = MONEY.stimulus; if (!live) return fail('Stimulus checks go out during the game'); if (!(v >= lim.lo && v <= lim.hi)) return fail(`Pick ${money(lim.lo)} to ${money(lim.hi)}`);
        G.players.forEach(p => { p.cash += v }); this.headline(`Stimulus check! City Hall sends every player ${money(v)}.`, 'LUCKY BREAK'); this.tellAll(`Stimulus check: +${money(v)} cash.`); return done(`Everyone got ${money(v)}`) }
      case 'again': if (G.phase !== 'over') return fail('The game is still going'); this.resetLobby(); return done('New game ready. Everyone is back in the lobby');
      case 'newcode': { if (G.phase !== 'over' && G.phase !== 'lobby') return fail('Finish this game first'); if (!G.next) { let c; do c = Array.from({ length: 4 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ'[ri(0, 22)]).join(''); while (c === G.code); G.next = c; this.changed() } return done('Moving everyone to game ' + G.next) }
      case 'start': if (G.phase !== 'lobby') return fail('Already started'); if (!this.humans.length) return fail('Wait for at least one player'); this.start(); return done('Game started');
      case 'opt': { if (a.k === 'years') { const t = this.setYears(a.v); return t.ok ? done(t.t) : fail(t.t) }
        if (G.phase === 'over') return fail('The game is over');
        if (a.k === 'pace') { if (!PACES[a.v]) return fail('Unknown pace'); if (G.pace === a.v) return fail('Already that pace'); G.pace = a.v; G.times = {}; const n = { quick: 'Quick', normal: 'Normal', relaxed: 'Relaxed' }[a.v];
          if (live) { this.headline(`The pace is now ${n}. It starts with the next timer.`, 'GAME MASTER'); return done(`Pace: ${n}. The next timer uses it`) } this.changed(); return done('Pace: ' + n) }
        if (G.phase !== 'lobby') return fail('Computer players are set in the lobby'); if (a.k !== 'bots' || !['0', '1', '2', '3', '4', '5', 'fill'].includes(String(a.v))) return fail('Unknown setting'); this.setOption('bots', String(a.v)); return done('Setup updated') }
      case 'more': { const n = clamp(Math.round(+a.v || 1), 1, 5); if (G.phase !== 'over' || !G.final) return fail('Bonus years are added when the game is over. Use Game length during the game'); if (G.next) return fail('Already moving to a new game');
        if (G.years + n > RULES.MAX_YEARS) return fail(`The game tops out at ${RULES.MAX_YEARS} years`); G.years += n; G.final = null; G.paused = false; G.phase = 'review'; G.left = this.T('review');
        this.headline(`The game isn't over! ${n === 1 ? 'One bonus year' : n + ' bonus years'} added. Year ${G.year + 1} of ${G.years} starts soon.`, 'BONUS YEARS'); this.tellAll(`Keep playing! ${n === 1 ? 'One more year' : n + ' more years'}.`); this.log(null, `${n} bonus year${n > 1 ? 's' : ''} added.`); return done(`Game runs ${G.years} years now`) }
    }
    return fail('Unknown action') }
  // ---- Game Master moves aimed at one player, with undo ----
  gmNote(e) { const G = this.G; G.gmLog = [...(G.gmLog || []), { k: nid(), at: G.year, ...e }].slice(-20) }
  gmCash(a, news) { const G = this.G, p = G.players.find(x => x.id === a.p), fail = t => ({ ok: false, t });
    if (!p || G.phase === 'lobby' || G.phase === 'over') return fail('Pick a player during the game'); let v = Math.round(+a.v / 100) * 100; if (!v || !(Math.abs(v) <= 1e6)) return fail('Pick an amount');
    const side = v < 0 ? 'take' : 'give', why = GM_WHY[side][a.why] ? a.why : Object.keys(GM_WHY[side])[0], [label, how] = GM_WHY[side][why];
    if (v < 0) { v = -Math.min(-v, Math.floor(p.cash / 100) * 100); if (!v) return fail(`${p.name} has no cash to take`) }
    p.cash += v; const amt = money(Math.abs(v)); this.note(p, v < 0 ? `${label}: you paid ${amt}.` : `${label}: you got ${amt}!`);
    this.gmNote({ kind: 'cash', p: p.id, v, why, side, pub: !!a.pub, t: `${p.name}: ${v < 0 ? '−' : '+'}${amt} (${label.toLowerCase()})` });
    if (a.pub) this.headline(news || `${p.name} ${how.replace('X', amt)}!`, v < 0 ? 'CITY HALL' : 'LUCKY BREAK'); else this.changed();
    return { ok: true, t: `${p.name} ${v < 0 ? 'paid' : 'got'} ${amt}${a.pub ? '' : ' (quietly)'}` } }
  gmBiz(a) { const G = this.G, p = G.players.find(x => x.id === a.p), o = p && p.opps.find(x => x.id === a.o), fail = t => ({ ok: false, t }), m = a.m;
    if (!o || G.phase === 'lobby' || G.phase === 'over') return fail('Pick a business during the game'); const lv = o.lv || 1, fixed = o.s === 'BOND' || o.s === 'GOLD'; let mine, pub;
    if (m === 'up') { if (fixed) return fail("Bonds and gold don't have levels"); if (lv >= EXPAND.max) return fail('Already at the top level'); o.lv = lv + 1; mine = `City Hall upgraded your ${o.n} to level ${o.lv} for free!`; pub = `City Hall upgrades ${p.name}'s ${o.n} to level ${o.lv}.` }
    else if (m === 'down') { if (lv <= 1) return fail('Already level 1. Try "No profit next quarter"'); o.lv = lv - 1; mine = `An inspector downgraded your ${o.n} to level ${o.lv}.`; pub = `An inspector downgrades ${p.name}'s ${o.n} to level ${o.lv}.` }
    else if (m === 'bonus' || m === 'skip') { if (o.bonus || o.skip) return fail('This business already has a change for next quarter. Undo that first'); o[m] = 1;
      mine = m === 'bonus' ? `A rush of customers! Your ${o.n} pays double next quarter.` : `Your ${o.n} is closed for repairs next quarter. No profit.`;
      pub = m === 'bonus' ? `A rush of customers hits ${p.name}'s ${o.n}. It pays double next quarter!` : `${p.name}'s ${o.n} closes for repairs next quarter.` }
    else return fail('Unknown action');
    this.note(p, mine); const t = { up: 'level up', down: 'level down', bonus: '2× next quarter', skip: 'closed next quarter' }[m];
    this.gmNote({ kind: 'biz', p: p.id, o: o.id, m, lv: o.lv, pub: !!a.pub, t: `${p.name}'s ${o.n}: ${t}` });
    if (a.pub) this.headline(pub, m === 'up' || m === 'bonus' ? 'LUCKY BREAK' : 'CITY HALL'); else this.changed(); return { ok: true, t: `${o.n}: ${t}` } }
  gmUndo(k) { const G = this.G, e = (G.gmLog || []).find(x => x.k === k), fail = t => ({ ok: false, t }); if (!e || e.undone) return fail('Nothing to undo'); if (G.phase === 'lobby' || G.phase === 'over') return fail('The game is not running');
    const p = e.p && G.players.find(x => x.id === e.p);
    if (e.kind === 'cash') { if (!p) return fail('That player left'); let back = -e.v; if (back < 0) back = -Math.min(-back, Math.floor(p.cash / 100) * 100); if (!back) return fail(`${p.name} has already spent it`);
      p.cash += back; this.note(p, back > 0 ? `City Hall reversed your ${GM_WHY.take[e.why][0].toLowerCase()}. ${money(back)} back.` : `City Hall took back ${money(-back)} it gave you.`);
      e.undone = 1; if (e.pub) this.headline(back > 0 ? `City Hall reverses ${p.name}'s ${GM_WHY.take[e.why][0].toLowerCase()}. ${money(back)} goes back.` : `City Hall takes back ${p.name}'s ${GM_WHY.give[e.why][0].toLowerCase()}.`, 'CITY HALL'); else this.changed();
      return { ok: true, t: `Undid: ${e.t}${Math.abs(back) !== Math.abs(e.v) ? ` (only ${money(Math.abs(back))} was left)` : ''}` } }
    if (e.kind === 'biz') { const own = G.players.find(x => x.opps.some(o => o.id === e.o)), o = own && own.opps.find(x => x.id === e.o); if (!o) return fail('That business was sold');
      if (e.m === 'up' || e.m === 'down') { if ((o.lv || 1) !== e.lv) return fail('Its level has changed since'); o.lv = e.lv + (e.m === 'up' ? -1 : 1) }
      else { if (!o[e.m]) return fail('That quarter already paid out'); delete o[e.m] }
      e.undone = 1; this.note(own, `City Hall reversed the change to your ${o.n}.`); this.changed(); return { ok: true, t: 'Undid: ' + e.t } }
    if (e.kind === 'district') { G.H[e.s] = clamp(G.H[e.s] / (1 + e.e / 100), 30, 260); if (G.startH[e.s]) G.move[e.s] = (G.H[e.s] / G.startH[e.s] - 1) * 100; e.undone = 1;
      this.headline(`City Hall reverses the ${e.e > 0 ? 'subsidy for' : 'tax on'} ${BY[e.s].d}.`, 'CITY HALL'); return { ok: true, t: 'Undid: ' + e.t } }
    return fail('Nothing to undo') }
  gmView() { const G = this.G, upcoming = G.phase === 'tips' || G.phase === 'market' ? (G._qs || []) : G.phase === 'year' ? (G._qs || []).slice(G.q) : [];
    return { t: 'gm', code: G.code, seq: G.seq, rate: G.rate, dials: { crowdK: G.crowdK, volK: G.volK, costK: G.costK, raise: G.raise }, frozen: G.frozen, double: G.double,
      upcoming: upcoming.map((q, i) => ({ q: (G.phase === 'year' ? G.q : 0) + i + 1, t: q ? q.t : 'Quiet quarter', e: q ? q.e : {} })), swanYear: G.swanYear, gmLog: (G.gmLog || []).slice(-10).reverse().map(e => { if (e.undone || e.kind !== 'biz') return e; const o = G.players.flatMap(p => p.opps).find(x => x.id === e.o); return !o ? { ...e, gone: 'sold' } : (e.m === 'bonus' || e.m === 'skip') && !o[e.m] ? { ...e, gone: 'paid out' } : e }),
      tips: this.humans.map(p => ({ id: p.id, name: p.name, color: p.color, known: p.known.map(t => t.text) })), flashQ: G.flashQ || null,
      stats: Object.fromEntries(this.humans.map(p => { const st = this.stat(p), now = Date.now(); return [p.id, { acts: st.acts, ya: st.ya, buys: st.buys, bids: st.bids, lost: st.lost, sells: st.sells, tips: st.tips, trades: st.trades, idle: st.last ? Math.round((now - st.last) / 1000) : null, sawTips: (st.saw.tips || '').startsWith(G.year + ':'), sawMarket: st.saw.market === G.year + ':market' }] })) } }
  hostAction(a) { const G = this.G;
    if (a === 'start') return this.start();
    if (a === 'pause') { if (G.phase === 'lobby' || G.phase === 'over') return; G.paused = !G.paused; if (G.paused) { G.newsBefore = [G.news, G.newsTag]; G.news = 'Hold on a moment. The host will resume the game soon.'; G.newsTag = 'PAUSED' } else { if (G.newsTag === 'PAUSED' && G.newsBefore) [G.news, G.newsTag] = G.newsBefore; else if (G.newsTag === 'PAUSED') G.newsTag = 'NEWS'; G.newsBefore = null } this.changed(); if (!G.paused) this.checkReady(); return }
    if (a === 'next') { if (G.phase === 'tips') this.openMarket(); else if (G.phase === 'market') this.closeMarket(); else if (G.phase === 'year') { while (G.q < 4) { this.quarter(G.q); G.q++ } this.endYear() } else if (G.phase === 'review') this.nextYear(); return }
  }
  tick() { const G = this.G; if (G.paused || G.phase === 'lobby' || G.phase === 'over') return; const P = PACES[G.pace];
    if (G.trades && G.trades.some(t => Date.now() - t.at > 180000)) { G.trades.filter(t => Date.now() - t.at > 180000).forEach(t => { const a = G.players.find(x => x.id === t.from); if (a) this.note(a, 'Your trade offer expired.') }); G.trades = G.trades.filter(t => Date.now() - t.at <= 180000); this.changed() }
    G.left--;
    if (G.phase === 'market') { const el = this.mLen() - G.left; if (G.flashQ && el >= 5) this.flashSale(G.flashQ); if (!G.paused) this.wave(); G.players.filter(p => p.bot).forEach(p => { if (p.buyAt && p.buyAt.includes(el)) this.botBuy(p, true) }) }
    if (G.left <= 0) { if (G.phase === 'tips') return this.openMarket(); if (G.phase === 'market') return this.closeMarket(); if (G.phase === 'review') return this.nextYear();
      if (G.phase === 'year') { if (G.q < 4) { this.quarter(G.q); G.q++; G.left = P.quarter; return } return this.endYear() } }
  }

  // ---- what goes over the wire ----
  snapshot() { const G = this.G, now = Date.now();
    const players = G.players.map(p => ({ id: p.id, name: p.name, color: p.color, bot: p.bot, tag: p.tag, cash: Math.round(p.cash), opps: p.opps.map(o => ({ ...o, earned: Math.round(o.earned) })), income: Math.round(p.income), yearIncome: Math.round(p.yearIncome), hist: p.hist.map(v => v == null ? null : Math.round(v)), ready: p.ready, online: p.bot || now - (p.seen || 0) < 15000, soldTip: !!p.soldTip, ask: p.bot ? this.tipAsk(p) : 0, swaps: p.swaps }));
    const notes = p => Array.isArray(G.notes[p.id]) ? G.notes[p.id] : G.notes[p.id] ? [G.notes[p.id]] : [];
    const priv = Object.fromEntries(this.humans.map(p => [p.id, { known: p.known, trades: (G.trades || []).filter(t => t.from === p.id || t.to === p.id), lost: (G.lost || {})[p.id] || [], notes: notes(p) }]));
    return { t: 'state', code: G.code, seq: G.seq, phase: G.phase, year: G.year, years: G.years, pace: G.pace, times: { tips: this.T('tips'), market: this.T('market'), review: this.T('review') }, custom: !!(G.times && Object.keys(G.times).length), bots: G.bots, left: G.left, q: G.q, paused: G.paused, news: G.news, newsTag: G.newsTag || 'NEWS', rate: G.rate || 0, frozen: G.frozen || {}, double: G.double, crowdK: G.crowdK, volK: G.volK, costK: G.costK, raise: G.raise ?? RULES.RAISE, raiseUp: G.raiseUp || 0, save: savingsNow(G, Math.max(2, G.year + (G.phase === 'review' || G.phase === 'year' ? 1 : 0))), startCash: G.startCash ?? RULES.START, slots: slotsOf(G), mkt: G.mkt || 1, swan: G.swan, H: G.H, startH: G.startH, move: G.move, scale: G.scale, deals: G.deals, players, log: G.log.slice(0, 16), popH: G.popH, pops: G.pops, popK: G.popK, report: G.report, final: G.final, flood: G.flood, next: G.next || null, alert: G.alert || null, priv } }
}
