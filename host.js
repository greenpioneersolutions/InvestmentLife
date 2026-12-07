import { Game, IND, BY, RULES, PACES, STANCES, val, money, pc, esc, ranked, crowdLabel, cityMood, ord, howTo } from './engine.js';
import { morph } from './dom.js';
import { mapSVG } from './mapview.js';
import { connect, mode } from './net.js';
import { toast, confetti, localNote, go } from './app.js';
import qrcode from './vendor/qrcode.mjs';

export async function runHost(app, code) {
  let gmDirty = false, lastGm = 0, dirty = true, lastSent = 0, lastSave = 0, popSeen = {}, overShown = false, net = null, status = 'connecting';
  const game = new Game(code, () => { dirty = true; render() });
  try { const s = JSON.parse(localStorage.getItem('nh-host') || 'null'); if (s && s.G && s.G.code === code && s.G.phase !== 'over') { s.G.players.forEach(p => p.seen = Date.now()); game.G = s.G; if (s.G.phase !== 'lobby') s.G.paused = true; toast('Game restored. Press Resume when everyone is back.') } } catch (e) { }
  // Moved here from a finished game with "New game code": keep the PIN and the setup, and the players follow on their own.
  try { const c = JSON.parse(localStorage.getItem('nh-carry') || 'null'); if (c && c.to === code && Date.now() - c.at < 120000 && !game.G.players.length) { Object.assign(game.G, { gmPin: c.pin, pace: c.pace, bots: c.bots, years: c.years, news: 'New game! Everyone from the last game is joining.' }); localStorage.removeItem('nh-carry') } } catch (e) { }
  let moving = false;
  const G = () => game.G;
  const joinURL = (() => { const u = new URL(location.href); u.search = '?join=' + code + (mode() === 'local' && new URLSearchParams(location.search).has('local') ? '&local' : ''); return u.toString() })();
  // Host controls (the Game Master remote) open in their own window, so they stay off the shared screen.
  const gmURL = (() => { const u = new URL(location.href); u.hash = ''; u.search = '?gm=' + code + (mode() === 'local' && new URLSearchParams(location.search).has('local') ? '&local' : ''); return u.toString() })();
  const qr = (() => { const q = qrcode(0, 'M'); q.addData(joinURL); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }) })();

  app.innerHTML = `${localNote()}<header class="top"><h1>Investment <span>Life</span></h1><div class="meta" id="meta"></div></header>
    <div class="news" id="news"><b>NEWS</b><span id="newsText"></span></div>
    <main class="tv"><section><div class="pausebig" id="pausebig" hidden>⏸ Paused</div><div class="mapwrap"><div class="mapscroll"><svg id="map" viewBox="0 0 1000 600" role="img" aria-label="Map of Neo Harbor"></svg></div>
      <div class="mlegend"><span><i style="background:#3ddc84"></i>booming glow</span><span><i style="background:#ff5c5c"></i>slump glow</span><span>Circles: businesses a district can support. Filled means owned.</span><span><i style="background:#ffc93c;border-radius:4px"></i>yellow number: deals for sale</span></div></div>
      <div class="below"><div class="card" style="border-top-color:#ffc93c"><h2>Around the city</h2><ul class="feed" id="feed"></ul></div><div class="card" style="border-top-color:#1fa35b"><h2 id="chartTitle">Net worth by year</h2><div class="fig" id="chart"></div></div></div></section>
    <aside class="side"><div class="card" id="phase"></div><div class="card" style="border-top-color:#7950f2"><h2>Leaderboard</h2><div style="overflow-x:auto"><table class="lb" id="lb"></table></div></div></aside></main><div class="bigpop" id="bigpop" hidden></div>`;
  const $ = id => document.getElementById(id);

  function clockText() { const g = G(); if (!['tips', 'market', 'review'].includes(g.phase)) return ''; if (g.paused) return '⏸ Paused'; const l = Math.max(0, g.left); return `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` }
  function paintMeta() { const g = G(); const ph = { lobby: 'Waiting for players', tips: 'Tips and trades', market: 'Deal market open', year: 'The year plays out', review: 'Year results', over: 'Game over' }[g.phase];
    morph($('meta'), `<span class="pill code">${code}</span>${g.phase !== 'lobby' ? `<span class="pill">Neo Harbor: ${cityMood(g)}</span>${g.rate ? `<span class="pill" style="background:${g.rate > 0 ? '#1fa35b' : '#e5483b'}">Bank: ${STANCES[g.rate]}</span>` : ''}<span class="pill">${g.phase === 'over' ? 'Final' : `Year ${g.year} of ${g.years}`}</span>` : ''}<span class="pill ${g.phase === 'market' ? 'hot' : ''}">${g.paused ? 'Paused' : ph}</span>${clockText() ? `<span class="pill clock">${clockText()}</span>` : ''}<span class="pill" title="Connection">${status === 'live' ? '● live' : '○ ' + status}</span>${g.phase !== 'lobby' && g.phase !== 'over' ? `<button data-h="pause" class="${g.paused ? 'sun' : ''}" title="Freeze the timer and all buying. Shortcut: P">${g.paused ? '▶ Resume' : '⏸ Pause'}</button>` : ''}<button data-h="controls" title="Opens the Game Master controls in their own window. Don't share that window.">Host controls${Date.now() - (g.gmSeen || 0) < 15000 ? ' ●' : ''}</button><button data-h="full">Full screen</button>`) }
  // A big Pause / Resume in the phase card too, so it's always one tap away.
  const pauseBtn = () => { const g = G(); return `<button class="${g.paused ? 'sun' : ''} big" data-h="pause">${g.paused ? '▶ Resume the game' : '⏸ Pause'}</button>` };
  function readyRow() { const g = G(), hs = g.players.filter(p => !p.bot); const n = hs.filter(p => p.ready).length; return `<p class="note" style="margin-top:10px">${n} of ${hs.length} players are done. The timer skips ahead when everyone is.</p><div class="roster">${hs.map(p => `<span class="${p.ready ? 'rdy' : ''} ${game.online(p) ? '' : 'off'}"><i class="dot" style="background:${p.color}"></i>${esc(p.name)}${p.ready ? ' ✓' : ''}</span>`).join('')}</div>` }
  function phaseHTML() { const g = G(), hs = g.players.filter(p => !p.bot);
    if (g.phase === 'lobby') { const fill = Math.min(5, Math.max(0, 6 - hs.length)), nb = g.bots === 'fill' ? fill : +g.bots;
      return `<h2>Join the game</h2><div class="join"><div class="qr">${qr}</div><div><p class="note" style="margin:0">Scan with your phone camera or go to</p><p class="url">${esc(joinURL.replace(/^https?:\/\//, '').replace(/\?.*$/, ''))}</p><p class="note" style="margin:0">and enter code</p><p class="bigcode">${code}</p></div></div>
        <p style="margin-top:12px;font-weight:600">${hs.length ? `${hs.length} player${hs.length > 1 ? 's' : ''} in the lobby` : 'Waiting for the first player…'}</p><div class="roster">${hs.map(p => `<span class="${game.online(p) ? '' : 'off'}"><i class="dot" style="background:${p.color}"></i>${esc(p.name)} <button data-h="kick" data-id="${p.id}" aria-label="Remove ${esc(p.name)}">✕</button></span>`).join('')}</div>
        <div class="opts" style="margin-top:14px"><label class="field">Pace<select data-o="pace">${Object.keys(PACES).map(k => `<option value="${k}" ${g.pace === k ? 'selected' : ''}>${{ normal: 'Normal · 30 min', quick: 'Quick · 20 min', relaxed: 'Relaxed · 40 min' }[k]}</option>`).join('')}</select></label>
        <label class="field">Computer players<select data-o="bots">${[0, 1, 2, 3, 4, 5].map(n => `<option value="${n}" ${String(g.bots) === String(n) ? 'selected' : ''}>${n ? n : 'None'}</option>`).join('')}<option value="fill" ${g.bots === 'fill' ? 'selected' : ''}>Fill to 6 players${hs.length < 6 ? ` (+${fill})` : ''}</option></select></label>
        <label class="field">Years<select data-o="years">${Array.from({ length: RULES.MAX_YEARS - RULES.MIN_YEARS + 1 }, (_, i) => i + RULES.MIN_YEARS).map(n => `<option value="${n}" ${g.years === n ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
        <p class="note" style="margin-top:12px">${nb ? `${nb} computer player${nb > 1 ? 's' : ''} will join when you start.` : 'No computer players. Only the people on phones will play.'}</p>
        <p class="note" style="margin-top:6px"><b>Host controls</b> (top right) open in their own window. Share only this game window in Zoom so players can't see them. You can move the controls to your phone from there.${Date.now() - (g.gmSeen || 0) < 15000 ? ' <b class="up">● Controls connected</b>' : ''}</p><div class="btns"><button class="sun big" data-h="start" ${hs.length ? '' : 'disabled'}>Start the game</button></div>` }
    if (g.phase === 'tips') return `<h2>Year ${g.year}: tips and trades</h2><p class="huge">${clockText()}</p><p>Everyone has two secret tips on their phone. Read the map. Buy tips and trade before the market opens.</p>${readyRow()}<div class="btns">${pauseBtn()}<button class="big" data-h="next">Open the market now</button></div>`;
    if (g.phase === 'market') { const open = g.deals.filter(d => !d.owner).length, buys = g.log.filter(l => l.t.startsWith('bought the') || l.t.startsWith('outbid ')).slice(0, 5), wars = g.deals.filter(d => d.bids).length;
      return `<h2>The deal market is open</h2><p class="huge">${clockText()}</p><p style="font-weight:600">${open} of ${g.deals.length} businesses still for sale${wars ? ` · ${wars} bidding war${wars === 1 ? '' : 's'}` : ''}</p><p class="note" style="margin-top:0">Anyone can outbid the holder by ${money(RULES.BID)}. A late bid holds the clock at ${RULES.HOLD} seconds.</p><ul class="feed">${buys.map(l => `<li><span class="dot" style="background:${l.c}"></span><b>${esc(l.n)}</b>&nbsp;${esc(l.t)}</li>`).join('') || '<li class="mut">No one has bought yet…</li>'}</ul>${readyRow()}<div class="btns">${pauseBtn()}<button class="big" data-h="next">Close the market</button></div>` }
    if (g.phase === 'year') return `<h2>Year ${g.year} plays out</h2><p class="huge">Q${Math.max(1, g.q)}</p><p>Each quarter the news moves the districts, crowded districts lose steam and every business pays its profit.</p><div class="btns">${pauseBtn()}<button data-h="next">Skip to the results</button></div>`;
    if (g.phase === 'review') { const best = ranked(g).slice(0, 3);
      return `<h2>Year ${g.year} results</h2><ul class="report">${(g.report || []).map(([s, m]) => `<li><span style="color:${BY[s].c};font-weight:700">${BY[s].d}</span><span>${crowdLabel(g, s)} · <b class="${m >= 0 ? 'up' : 'down'}">${pc(m)}</b></span></li>`).join('')}</ul><p class="note">Districts drift back toward normal between years. What boomed may cool. What slumped may be a bargain.</p><p style="font-weight:600">Leading: ${best.map(p => esc(p.name)).join(', ')}</p><p class="note">${g.paused ? 'Paused.' : `Next year starts in ${clockText()}`}</p><div class="btns">${pauseBtn()}<button class="big" data-h="next">Start year ${g.year + 1}</button></div>` }
    if (g.phase === 'over') { const w = g.players.find(p => p.id === g.final.ranking[0]);
      return `<h2>${esc(w.name)} wins Neo Harbor!</h2><p class="huge up">${money(val(g, w))}</p><p>Everyone started with ${money(RULES.START)} and saved ${money(RULES.RAISE)} a year.</p><div class="awards">${g.final.awards.map(a => `<div><b>${esc(a[0])}</b>${esc(a[1])}</div>`).join('')}</div><div class="btns"><button class="sun big" data-h="again">Play again with the same players</button><button data-h="newgame">New game code</button><button data-h="more" ${g.years >= RULES.MAX_YEARS ? 'disabled' : ''}>Keep playing: +1 year</button></div><p class="note">Everyone stays on their phone either way. They land in the new lobby on their own.</p>` }
    return '' }
  function lbHTML() { const g = G(), rows = ranked(g), final = g.phase === 'over';
    return `<thead><tr><th>Player</th><th>Net worth</th><th>${final ? 'Total profit' : 'This year'}</th><th>Owns</th></tr></thead><tbody>${rows.map((p, i) => { const pr = final ? p.income : p.yearIncome; return `<tr style="${game.online(p) ? '' : 'opacity:.5'}"><td>${g.phase !== 'lobby' ? `<b>${i + 1}</b> ` : ''}<span class="dot" style="background:${p.color}"></span>${esc(p.name)}${p.bot ? ' <span class="mut" style="font-size:12px">cpu</span>' : ''}</td><td><b>${money(val(g, p))}</b></td><td class="${pr >= 0 ? 'up' : 'down'}">${pr >= 0 ? '+' : ''}${money(pr)}</td><td><span class="chips">${p.opps.map(o => `<span class="chip" style="background:${BY[o.s].c}" title="${esc(o.n)}">${esc(BY[o.s].n.split(' ')[0])}</span>`).join('')}</span></td></tr>` }).join('')}</tbody>` }
  function paintChart() { const g = G(), el = $('chart'), W = el.clientWidth, Hh = el.clientHeight;
    $('chartTitle').textContent = g.phase === 'lobby' ? 'How to play' : 'Net worth by year';
    if (g.phase === 'lobby') { morph(el, `<ol class="howto">${howTo().map(t => `<li>${t}</li>`).join('')}</ol>`); return }
    if (!W || !g.players.some(p => p.hist.filter(v => v != null).length > 1)) { el.innerHTML = '<p class="note">The chart fills in as the years go by.</p>'; return }
    const l = 56, r = W - 60, t = 12, b = Hh - 26; const all = g.players.flatMap(p => p.hist).filter(v => v != null), mn = Math.min(...all) * .95, mx = Math.max(...all) * 1.03;
    const X = i => l + i * (r - l) / g.years, Y = v => b - (v - mn) / (mx - mn || 1) * (b - t); const step = [1000, 2000, 5000, 10000, 20000, 50000, 100000].find(x => (mx - mn) / x <= 5) || 200000; const ticks = []; for (let v = Math.ceil(mn / step) * step; v <= mx; v += step) ticks.push(v);
    let s = ticks.map(v => `<line x1="${l}" x2="${r}" y1="${Y(v)}" y2="${Y(v)}" stroke="var(--line)"/><text x="${l - 6}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="var(--mut)">$${Math.round(v / 1000)}K</text>`).join('');
    s += Array.from({ length: g.years + 1 }, (_, i) => `<text x="${X(i)}" y="${Hh - 6}" text-anchor="middle" font-size="11" fill="var(--mut)">${i ? 'Y' + i : 'Start'}</text>`).join('');
    g.players.forEach(p => { const pts = p.hist.map((v, j) => v == null ? null : `${X(j)},${Y(v)}`).filter(Boolean); if (!pts.length) return; const last = pts.at(-1).split(','); s += `<polyline points="${pts.join(' ')}" fill="none" stroke="${p.color}" stroke-width="${p.bot ? 2 : 3}" opacity="${p.bot ? .6 : 1}"/><circle cx="${last[0]}" cy="${last[1]}" r="4" fill="${p.color}"/>` });
    el.innerHTML = `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="Net worth of every player by year">${s}</svg>` }
  // ---- Big popups on the shared screen for Game Master moves and the Black Swan. They close on their own, or tap ✕ / anywhere / Esc. ----
  const POP = { 'BREAKING': ['📰', 'Breaking news', '#ff7a45'], 'BLACK SWAN': ['🦢', 'Black Swan', '#7950f2'], 'CENTRAL BANK': ['🏦', 'Central Bank', '#1fa35b'], 'CITY HALL': ['🏛️', 'City Hall', '#c77700'], 'RUMOR': ['🤫', 'Rumor', '#7950f2'], 'FLASH SALE': ['⚡', 'Flash sale', '#141a22'], 'LUCKY BREAK': ['🍀', 'Lucky break', '#20c997'], 'BONUS YEARS': ['⏳', 'Bonus time', '#1fa35b'], 'BIDDING WAR': ['🔨', 'Bidding war', '#e64980'] };
  const ICONS = [[/green/i, '🌱'], [/oil|energy/i, '🛢️'], [/\bAI\b|chip|robot/i, '🤖'], [/skyport|air taxi|summer/i, '✈️'], [/recession|fears/i, '📉'], [/cuts? rates|rates get cut|easy/i, '💸'], [/rates jump|raises rates|tight/i, '📈'], [/collapse|crash|bubble/i, '💥'], [/crypto/i, '🪙'], [/blockbuster|movie|streaming/i, '🎬'], [/drug|health/i, '💊'], [/drone|delivery/i, '🚁'], [/harvest|food/i, '🌾'], [/heights|housing|live in/i, '🏙️'], [/phone|tech/i, '📱'], [/strike/i, '✊'], [/gold/i, '🥇'], [/spending/i, '🛍️'], [/concert|tour/i, '🎤'], [/cyber/i, '🛡️'], [/theme park/i, '🎢'], [/audit|back taxes/i, '🧾'], [/new tax/i, '💸'], [/subsidy/i, '💰'], [/freeze/i, '❄️'], [/permit/i, '🏗️'], [/double payday/i, '💵'], [/price war/i, '⚔️']];
  const popDur = a => ({ 'FLASH SALE': 12000, 'BLACK SWAN': 12000, 'BIDDING WAR': 5000 }[a.tag] || 9000);
  let popK = null, popClosed = null, popTimer = null;
  function popHTML(a, dur, age) { const [ti, label, col] = POP[a.tag] || ['📣', a.tag, '#3b6cf6'], icon = ['BREAKING', 'CITY HALL', 'CENTRAL BANK'].includes(a.tag) ? (ICONS.find(([r]) => r.test(a.text)) || [0, ti])[1] : ti;
    const bar = `<div class="bp-bar" style="animation-duration:${dur}ms;animation-delay:-${Math.max(0, age)}ms"></div>`, x = '<button class="bp-x" data-pop="x" aria-label="Close">✕</button>';
    if (a.tag === 'FLASH SALE' && a.deal) { const g = G(), d = g.deals.find(z => z.id === a.deal.id), own = d && d.owner && g.players.find(p => p.id === d.owner), D = BY[a.deal.s];
      return `<div class="bp-card flash">${x}<div class="bp-icon">⚡</div><div class="bp-tag">Flash sale</div><h2 class="bp-name">${esc(a.deal.n)}</h2><p class="bp-dist"><i class="dot" style="background:${D.c}"></i>${D.d} · ${D.n}</p><p class="bp-price"><s>${money(a.deal.was)}</s> <b>${money(a.deal.price)}</b></p><p class="bp-cta">${own ? `🎉 Grabbed by <b style="color:${own.color};text-shadow:0 1px 0 #141a22">${esc(own.name)}</b>!` : '40% off. First tap on your phone wins!'}</p>${bar}</div>` }
    const chips = a.e ? Object.entries(a.e).filter(([s, v]) => BY[s] && v).sort((p, q) => Math.abs(q[1]) - Math.abs(p[1])).map(([s, v]) => `<span class="chip ${v > 0 ? 'up' : 'down'}" style="--c:${BY[s].c}">${BY[s].d} ${v > 0 ? '▲' : '▼'} ${Math.abs(v)}%</span>`).join('') : '';
    return `<div class="bp-card ${a.tag === 'BLACK SWAN' ? 'swan' : ''} ${a.tag === 'BIDDING WAR' ? 'small' : ''}" style="--c:${col}">${x}<div class="bp-icon">${icon}</div><div class="bp-tag">${esc(label)}</div><p class="bp-text">${esc(a.text)}</p>${chips ? `<div class="bp-chips">${chips}</div>` : ''}${bar}</div>` }
  function paintPop() { const a = G().alert, el = $('bigpop'), dur = a ? popDur(a) : 0, age = a ? Date.now() - a.at : 0;
    if (!a || a.k === popClosed || age > dur) { el.hidden = true; return }
    const html = popHTML(a, dur, age); if (el.hidden || popK !== a.k) { el.innerHTML = html; popK = a.k; el.hidden = false; clearTimeout(popTimer); popTimer = setTimeout(paintPop, dur - age + 60) } else morph(el, html) }
  const closePop = () => { popClosed = popK; $('bigpop').hidden = true };
  $('bigpop').addEventListener('click', e => { if (e.target.id === 'bigpop' || e.target.closest('[data-pop]')) closePop() });
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('bigpop').hidden) closePop() });

  function render() { const g = G(); if (g.popK && !popSeen[g.popK]) popSeen = { [g.popK]: Date.now() };
    $('map').innerHTML = mapSVG(g, { popAge: g.popK ? (Date.now() - popSeen[g.popK]) / 1000 : 9 });
    $('news').querySelector('b').textContent = g.newsTag || 'NEWS'; $('newsText').textContent = g.news; $('news').classList.toggle('swan', !!g.swan);
    $('pausebig').hidden = !(g.paused && g.phase !== 'lobby' && g.phase !== 'over');
    paintMeta(); const ph = $('phase'); if (!ph.contains(document.activeElement) || document.activeElement.tagName !== 'SELECT') morph(ph, phaseHTML());
    morph($('lb'), lbHTML()); morph($('feed'), g.log.slice(0, 30).map(l => `<li><span class="dot" style="background:${l.c}"></span>${l.n ? `<b>${esc(l.n)}</b>&nbsp;` : ''}${esc(l.t)}</li>`).join('')); paintChart();
    if (g.phase === 'over' && !overShown) { overShown = true; confetti() } if (g.phase !== 'over') overShown = false;
    paintPop(); if (g.next && !moving) moveTo(g.next) }
  // Tell every phone and the host controls where the new game is, give that a moment to reach them, then follow.
  function moveTo(next) { moving = true; toast('Starting game ' + next + '. Everyone will move over.');
    try { localStorage.setItem('nh-carry', JSON.stringify({ to: next, at: Date.now(), pin: G().gmPin, pace: G().pace, bots: G().bots, years: G().years })) } catch (e) { }
    const nudge = setInterval(() => { dirty = true }, 300);
    setTimeout(() => { clearInterval(nudge); localStorage.removeItem('nh-host'); go({ host: next }) }, 2000) }

  function send() { if (!net) return; const now = Date.now(); if (dirty || now - lastSent > 2500) { if (dirty && now - (game.G.gmSeen || 0) < 15000) gmDirty = true; net.send(game.snapshot()); dirty = false; lastSent = now }
    if (gmDirty || (now - lastGm > 3000 && now - (game.G.gmSeen || 0) < 15000)) { net.send(game.gmView()); gmDirty = false; lastGm = now }
    if (now - lastSave > 1000 || lastSave < lastSent) save() }
  function save() { lastSave = Date.now(); try { localStorage.setItem('nh-host', JSON.stringify({ at: lastSave, G: game.G })) } catch (e) { } }
  addEventListener('pagehide', save);
  function onMsg(m) { if (!m || !m.id) return;
    if (m.t === 'hello') { const known = game.G.players.some(p => p.id === m.id); const p = game.hello(m.id, m.name); if (!p) { net.send({ t: 'full', to: m.id }); return } if (m.first || !known) dirty = true; return }
    if (m.t === 'act') game.action(m.id, m.a);
    if (m.t === 'gmHello' || m.t === 'gmAct') { if (String(m.pin) !== String(game.G.gmPin)) { net.send({ t: 'gmAck', to: m.id, ok: false, t2: 'Wrong PIN', bad: true }); return }
      const fresh = Date.now() - (game.G.gmSeen || 0) > 15000; game.G.gmSeen = Date.now(); if (fresh) render();
      if (m.t === 'gmAct') { const r = game.gmAction(m.a) || { ok: true, t: 'Done' }; net.send({ t: 'gmAck', to: m.id, ok: r.ok, t2: r.t }) }
      gmDirty = true } }

  app.addEventListener('click', e => { const b = e.target.closest('[data-h]'); if (!b || b.disabled) return; const h = b.dataset.h;
    if (h === 'full') { document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }); return }
    if (h === 'controls') { save(); const w = window.open(gmURL, 'nh-gm-' + code, 'popup,width=520,height=900'); if (!w) toast('Allow pop-ups for this site to open the host controls.'); return }
    if (h === 'kick') { game.kick(b.dataset.id); return }
    if (h === 'again') { game.resetLobby(); return }
    if (h === 'newgame') { game.gmAction({ t: 'newcode' }); return }
    if (h === 'more') { game.gmAction({ t: 'more', v: 1 }); return }
    game.hostAction(h) });
  addEventListener('keydown', e => { if ((e.key === 'p' || e.key === 'P') && !e.metaKey && !e.ctrlKey && !e.altKey && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) { const g = G(); if (g.phase !== 'lobby' && g.phase !== 'over') game.hostAction('pause') } });
  app.addEventListener('change', e => { const s = e.target.closest('[data-o]'); if (!s) return; const k = s.dataset.o; game.setOption(k, k === 'years' ? +s.value : s.value) });
  new ResizeObserver(() => paintChart()).observe($('chart'));
  render();
  setInterval(() => { paintMeta(); const g = G(); if (['tips', 'market', 'review', 'lobby'].includes(g.phase)) { const ph = $('phase'); if (document.activeElement.tagName !== 'SELECT' || !ph.contains(document.activeElement)) morph(ph, phaseHTML()) } }, 1000);
  net = await connect(code, onMsg, s => { status = s; paintMeta() });
  setInterval(send, 300); send();
}
