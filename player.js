import { IND, BY, RULES, econ, value, val, qProfit, count, cap, heat, crowdLabel, money, pc, esc, ranked, ord, cityMood, howTo, slotsOf } from './engine.js';
import { morph } from './dom.js';
import { mapSVG } from './mapview.js';
import { connect } from './net.js';
import { toast, confetti, localNote, pid, go } from './app.js';

export async function runPlayer(app, code, name) {
  if (!name) { go({ join: code }); return }
  const id = pid();
  let S = null, tab = 'market', filter = null, lastPhase = null, lastYear = 0, lastNote = null, deadline = 0, pending = {}, swap = { to: '', give: '', get: '' }, popSeen = {}, overDone = false, lost = false, moved = false, lastLook = null, net, heard = 0, hostGone = false;
  const $ = s => document.getElementById(s);
  app.innerHTML = `${localNote()}<div class="ph"><header class="phead"><div class="who"><i id="pcolor" style="background:#888"></i><span id="pname">${esc(name)}</span></div><div class="ph-time" id="ptime"></div><div class="ph-phase" id="pphase">Connecting to game ${esc(code)}…</div></header>
    <div class="pnews" id="pnews" hidden></div><div id="pmoney"></div><div class="pbody" id="pbody"><div class="wait"><p class="note">Looking for game</p><p class="huge">${esc(code)}</p><p class="note" id="waitmsg">Make sure the big screen is showing this code.</p></div></div></div>
    <div class="readybar" id="ready" hidden></div><nav class="tabs" id="tabs" hidden></nav>`;
  setTimeout(() => { if (!S && $('waitmsg')) $('waitmsg').innerHTML = `Still looking. Check the code on the big screen. <br><br><button onclick="location.href=location.pathname">Enter a different code</button>` }, 7000);

  const me = () => S && S.players.find(p => p.id === id);
  const priv = () => (S && S.priv && S.priv[id]) || { known: [], swapsIn: [] };
  const send = a => net && net.send({ t: 'act', id, a });

  function clock() { if (hostGone) return '⏸'; if (S && S.paused && S.phase !== 'lobby' && S.phase !== 'over') return '⏸'; if (!S || !['tips', 'market', 'review'].includes(S.phase)) return ''; const l = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); return `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` }
  function paintClock() { const t = $('ptime'); t.textContent = clock(); t.classList.toggle('hot', S && S.phase === 'market' && (deadline - Date.now()) < 10500) }

  function dealCard(d, m) { const e = econ(S, d, 1), y = Math.round(4 * e.profit / d.price * 100), n = count(S, d.s), c = cap(S, d.s);
    const warn = BY[d.s].cap < 99 && n + 1 > c ? `Crowded if you buy: ${n + 1} businesses, room for ${c}. Everyone there earns less.` : '';
    const tag = d.price < d.P0 * .93 ? ['Bargain', 'var(--up)'] : d.price > d.P0 * 1.1 ? ['Hot price', 'var(--down)'] : null;
    const own = d.owner && S.players.find(p => p.id === d.owner), mk = S.phase === 'market', live = mk && !S.paused, full = m.opps.length >= slotsOf(S);
    const nb = d.price + RULES.BID, allIn = m.cash < nb && m.cash > d.price, wait = pending[d.id] === (d.owner || '') + '|' + d.price;
    const btn = own && own.id === id ? `<div class="soldto" style="background:${own.color}">Yours!${mk ? ' For now' : ''}</div>${mk ? '<p class="note" style="margin:4px 0 0;text-align:center">You hold the top bid. Others can outbid you until the market closes.</p>' : ''}`
      : own && !mk ? `<div class="soldto" style="background:${own.color}">Sold to ${esc(own.name)}</div>`
      : wait ? `<button class="buy" disabled>${own ? 'Bidding…' : 'Buying…'}</button>`
      : own ? `<div class="bidrow"><span><i class="dot" style="background:${own.color}"></i> ${esc(own.name)} holds it at <b>${money(d.price)}</b></span></div><button class="buy bid" data-a="bid" data-id="${d.id}" data-at="${d.price}" ${allIn ? 'data-all="1"' : ''} ${!live || full || (m.cash < nb && !allIn) ? 'disabled' : ''}>${S.paused ? 'Paused' : full ? 'Slots full. Sell one to buy' : m.cash < nb && !allIn ? 'Not enough cash to bid' : allIn ? `Bid all your cash: ${money(Math.floor(m.cash))}` : `Outbid: ${money(nb)}`}</button>`
      : `<button class="buy" data-a="bid" data-id="${d.id}" data-at="${d.price}" ${!live || m.cash < d.price || full ? 'disabled' : ''}>${S.paused && mk ? 'Paused' : !mk ? 'Market opens soon' : full ? 'Slots full. Sell one to buy' : m.cash < d.price ? 'Not enough cash' : 'Buy for ' + money(d.price)}</button>`;
    return `<div class="deal ${own ? 'sold' : ''}" style="--c:${BY[d.s].c}${d.flash && !own ? ';box-shadow:0 0 0 4px var(--sun)' : ''}">${d.flash ? '<b style="font:800 13px Sora;color:#c77700">⚡ FLASH SALE</b>' : ''}${d.big ? '<b style="font:800 13px Sora;color:#7950f2">🏙️ BIG BUSINESS</b>' : ''}<span class="k" style="color:${BY[d.s].c}">${BY[d.s].d} · ${BY[d.s].n} · ${heat(S, d.s)[0]}</span><h3>${esc(d.n)}</h3><div class="row"><span>${d.bids ? 'Top bid' : 'Price'}${tag ? ` <b style="font:700 12px Inter;color:${tag[1]}">${tag[0]}</b>` : ''}</span><b>${money(d.price)}</b></div>${d.bids ? `<div class="math">Listed at ${money(d.list)} · ${d.bids} outbid${d.bids === 1 ? '' : 's'} so far</div>` : ''}<div class="row pl ${e.profit < 0 ? 'neg' : ''}"><span>Profit each quarter now</span><b>${e.profit >= 0 ? '+' : ''}${money(e.profit)}</b></div><div class="math">${d.s === 'BOND' ? 'Fixed interest. Never changes.' : `${money(e.rev)} sales minus ${money(e.cost)} costs · ${y}% back a year`}</div>${warn ? `<div class="warn">${warn}</div>` : ''}${btn}</div>` }
  function oppCard(o, canSell, age) { const e = econ(S, o), v = value(S, o), ch = (v / o.paid - 1) * 100, pr = S.pops && S.pops[o.id];
    const pop = pr != null && age < 2.2 ? `<span class="earn ${pr >= 0 ? 'up' : 'down'}" style="animation-delay:-${age.toFixed(2)}s">${pr >= 0 ? '+' : ''}${money(pr)}</span>` : '';
    return `<div class="deal mine" style="--c:${BY[o.s].c}"><span class="k" style="color:${BY[o.s].c}">${BY[o.s].d} · ${heat(S, o.s)[0]} · ${crowdLabel(S, o.s)}</span><h3>${esc(o.n)}</h3><div class="row pl ${e.profit < 0 ? 'neg' : ''}"><span>Profit each quarter</span><b>${e.profit >= 0 ? '+' : ''}${money(e.profit)}</b></div><div class="math">${o.s === 'BOND' ? 'Fixed interest' : `${money(e.rev)} sales minus ${money(e.cost)} costs`}</div><div class="row"><span>Worth now</span><b>${money(v)} <span class="${ch >= 0 ? 'up' : 'down'}" style="font-size:12px">${pc(ch)}</span></b></div><div class="math">Paid ${money(o.paid)} · made you ${money(o.earned)} so far</div>${canSell ? `<button data-a="sell" data-id="${o.id}">Sell to the bank for ${money(v * RULES.SELL)}</button>` : ''}${pop}</div>` }

  function tabMarket(m) { const off = priv().offer, list = S.deals.filter(d => !filter || d.s === filter).sort((a, b) => (b.flash && !b.owner) - (a.flash && !a.owner)), open = S.deals.filter(d => !d.owner).length;
    return `<div>${off ? `<div class="offer"><b>Incoming offer.</b> ${esc(off.text)}<div class="btns"><button class="go" data-a="offer" data-ok="1">Accept</button><button data-a="offer" data-ok="0">Decline</button></div></div>` : ''}</div>
      <h2>Deal market</h2><p class="note">${S.phase === 'market' ? `${open} of ${S.deals.length} still for sale. The first buyer holds a business, but anyone can outbid them by ${money(RULES.BID)} until the clock runs out. Bids can't be taken back.` : S.phase === 'tips' ? `${S.deals.length} businesses listed. The market opens after tips and trades. Plan your buys now.` : 'The market is closed until next year.'}</p>
      <div class="filters"><button class="${!filter ? 'on' : ''}" data-a="filter" data-s="">All</button>${IND.filter(x => S.deals.some(d => d.s === x.s)).map(x => `<button class="${filter === x.s ? 'on' : ''}" data-a="filter" data-s="${x.s}">${x.d} (${S.deals.filter(d => d.s === x.s && !d.owner).length})</button>`).join('')}</div>
      ${list.length ? `<div class="deals">${list.map(d => dealCard(d, m)).join('')}</div>` : '<div class="empty">Nothing for sale here this year. Slow districts list fewer businesses.</div>'}` }
  function tabMine(m) { const can = S.phase === 'tips' || S.phase === 'market', age = S.popK ? (Date.now() - (popSeen[S.popK] || 0)) / 1000 : 9;
    const slots = slotsOf(S) - m.opps.length;
    return `<h2>Your businesses</h2>${m.opps.length ? `<div class="deals">${m.opps.map(o => oppCard(o, can, age)).join('')}</div>` : '<div class="empty">You do not own anything yet. Buy in the deal market.</div>'}<p class="note">${slots} empty slot${slots === 1 ? '' : 's'} of ${slotsOf(S)}. Selling to the bank pays 90% of what a business is worth today.</p>` }
  function tabTips() { const done = S.phase === 'review' || S.phase === 'over', k = priv().known || [];
    return `<h2>Your secret tips</h2><p class="note">Tips are usually right. Not always. Keep them to yourself or use them to bargain.</p><div class="stack">${k.map(t => `<div class="tip ${done && t.right != null ? (t.right ? 'right' : 'wrong') : ''}">${esc(t.text)}<small>${t.from ? `Bought from ${esc(t.from)} · ` : ''}${done && t.right != null ? (t.right ? 'This tip was right' : 'This tip was wrong') : 'Usually right'}</small></div>`).join('') || '<div class="empty">No tips yet.</div>'}</div>` }
  function tabTrade(m) { const can = S.phase === 'tips' || S.phase === 'market', ins = priv().swapsIn || [], others = S.players.filter(p => p.id !== id);
    const to = others.find(p => p.id === swap.to);
    return `<div>${ins.map(s => `<div class="offer"><b>Trade offer.</b> ${esc(s.text)}<div class="btns"><button class="go" data-a="swapReply" data-id="${s.id}" data-ok="1" ${can ? '' : 'disabled'}>Accept</button><button data-a="swapReply" data-id="${s.id}" data-ok="0">Decline</button></div></div>`).join('')}</div>
      <h2>Buy a tip</h2><p class="note">Computer players sell one of their secret tips once a year.</p><div class="stack">${others.filter(p => p.bot).map(p => `<div class="who2"><div class="hd"><b style="color:${p.color}">${esc(p.name)}</b><span class="note">${esc(p.tag)}</span></div><button data-a="tip" data-id="${p.id}" ${can && !p.soldTip && m.cash >= p.ask ? '' : 'disabled'}>${p.soldTip ? 'Tip already sold' : `Buy a tip for ${money(p.ask)}`}</button></div>`).join('') || '<p class="note">No computer players in this game.</p>'}</div>
      <h2 style="margin-top:16px">Propose a swap</h2><p class="note">Trade one of your businesses for one of theirs. Real players get your offer on their phone.</p>
      ${!m.opps.length ? '<div class="empty">Buy a business first.</div>' : `<div class="stack"><label class="field">Trade with<select data-s="to"><option value="">Pick a player</option>${others.filter(p => p.opps.length).map(p => `<option value="${p.id}" ${swap.to === p.id ? 'selected' : ''}>${esc(p.name)}${p.bot ? ' (computer)' : ''}</option>`).join('')}</select></label>
        <label class="field">You give<select data-s="give">${m.opps.map(o => `<option value="${o.id}" ${swap.give === o.id ? 'selected' : ''}>${esc(o.n)} · ${money(econ(S, o).profit)}/qtr · worth ${money(value(S, o))}</option>`).join('')}</select></label>
        ${to ? `<label class="field">You get<select data-s="get">${to.opps.map(o => `<option value="${o.id}" ${swap.get === o.id ? 'selected' : ''}>${esc(o.n)} · ${money(econ(S, o).profit)}/qtr · worth ${money(value(S, o))}</option>`).join('')}</select></label>` : ''}
        <button class="go" data-a="swap" ${can && to ? '' : 'disabled'}>${can ? 'Send the offer' : 'Trading opens next year'}</button></div>`}` }
  function tabCity() { return `<h2>Neo Harbor today: ${cityMood(S)}</h2><div class="mapwrap"><div class="mapscroll"><svg viewBox="0 0 1000 600" style="min-width:620px" role="img" aria-label="Map of Neo Harbor">${mapSVG(S, { me: id, filter })}</svg></div></div><p class="note">Swipe the map. Tap a district to filter the deal market.</p>
      <div class="dlist">${IND.map(x => { const h = heat(S, x.s); return `<div style="--c:${x.c}"><b>${x.d}</b><span style="color:${h[1] === '#cfd8dc' ? 'inherit' : h[1]};font-weight:700">${h[0]}</span><span class="mut">${x.n} · ${x.cap >= 99 ? 'no limit' : `${count(S, x.s)} businesses, room for ${cap(S, x.s)}`}</span><span class="mut">${S.frozen && S.frozen[x.s] ? 'Frozen by City Hall' : S.double === x.s ? '2× payday next quarter' : crowdLabel(S, x.s)}</span></div>` }).join('')}</div>
      <h2 style="margin-top:16px">Leaderboard</h2><div class="dlist">${ranked(S).map((p, i) => `<div style="--c:${p.color}"><b>${i + 1}. ${esc(p.name)}${p.id === id ? ' (you)' : ''}</b><b>${money(val(S, p))}</b><span class="mut">${p.opps.length} business${p.opps.length === 1 ? '' : 'es'}${p.bot ? ' · computer' : ''}</span><span class="${p.yearIncome >= 0 ? 'up' : 'down'}">${p.yearIncome >= 0 ? '+' : ''}${money(p.yearIncome)} this year</span></div>`).join('')}</div>` }

  function render() { const m = me(); if (!S) return;
    if (!m) { morph($('pbody'), `<div class="wait"><p class="huge">${esc(code)}</p><p>Joining…</p></div>`); return }
    $('pcolor').style.background = m.color; $('pname').textContent = m.name;
    const ph = { lobby: 'In the lobby', tips: `Year ${S.year} · Tips and trades`, market: `Year ${S.year} · Market open`, year: `Year ${S.year} · Q${Math.max(1, S.q)}`, review: `Year ${S.year} · Results`, over: 'Game over' }[S.phase];
    $('pphase').textContent = S.paused ? 'Paused by the host' : ph; paintClock();
    const pn = $('pnews'); pn.hidden = S.phase === 'lobby'; pn.textContent = (S.newsTag && S.newsTag !== 'NEWS' ? S.newsTag + ': ' : '') + S.news; pn.classList.toggle('swan', !!S.swan);
    const qp = qProfit(S, m);
    morph($('pmoney'), S.phase === 'lobby' ? '' : `<div class="pmoney"><div>Net worth<b>${money(val(S, m))}</b></div><div>Cash<b>${money(m.cash)}</b></div><div>Per quarter<b class="${qp >= 0 ? 'up' : 'down'}">${qp >= 0 ? '+' : ''}${money(qp)}</b></div></div>`);
    const showTabs = S.phase !== 'lobby' && S.phase !== 'over'; $('tabs').hidden = !showTabs;
    // Let the Game Master see who has actually looked at their tips and the market this year.
    if (showTabs && !document.hidden) { const lk = tab + S.year + S.phase; if (lk !== lastLook) { lastLook = lk; send({ t: 'look', tab }) } }
    const rb = $('ready'), canReady = S.phase === 'tips' || S.phase === 'market'; rb.hidden = !canReady;
    if (canReady) morph(rb, `<button class="big ${m.ready ? 'on' : 'sun'}" data-a="ready">${m.ready ? '✓ Done. Waiting for the others (tap to undo)' : S.phase === 'tips' ? "I'm done. Open the market" : "I'm done buying"}</button>`);
    if (S.phase === 'lobby') { const hs = S.players.filter(p => !p.bot);
      morph($('pbody'), `<div class="wait"><p class="note">You're in!</p><p class="huge" style="color:${m.color}">${esc(m.name)}</p><p>Watch the big screen. The game starts when the host is ready.</p></div><p class="note" style="font-weight:600">${hs.length} player${hs.length === 1 ? '' : 's'} in the lobby</p><div class="dlist">${hs.map(p => `<div style="--c:${p.color}"><b>${esc(p.name)}${p.id === id ? ' (you)' : ''}</b><span></span></div>`).join('')}</div>
        <details style="margin-top:14px"><summary style="font-weight:600;cursor:pointer">How to play</summary><ol style="padding-left:20px">${howTo(S).map(t => `<li>${t}</li>`).join('')}</ol></details>`); return }
    if (S.phase === 'over') { const rk = S.final.ranking.indexOf(id) + 1;
      morph($('pbody'), `<div class="wait"><p class="note">You finished</p><p class="huge">${ord(rk)}</p><p>${money(val(S, m))} net worth · ${money(m.income)} in profit</p></div><div class="awards">${S.final.awards.map(a => `<div><b>${esc(a[0])}</b>${esc(a[1])}</div>`).join('')}</div><p class="note" style="text-align:center">Stay on this screen. If the host starts another game, you'll join it automatically.</p><div class="btns" style="justify-content:center"><button data-a="leave">Join a different game</button></div>`);
      if (!overDone) { overDone = true; if (rk === 1) confetti() } return }
    overDone = false;
    morph($('tabs'), [['market', '🏪', 'Market', S.phase === 'market' ? S.deals.filter(d => !d.owner).length : 0], ['mine', '💼', 'Mine', 0], ['tips', '🤫', 'Tips', 0], ['trade', '🤝', 'Trade', (priv().swapsIn || []).length + (priv().offer ? 1 : 0)], ['city', '🌆', 'City', 0]].map(([k, ic, l, b]) => `<button class="${tab === k ? 'on' : ''}" data-a="tab" data-t="${k}"><b>${ic}</b>${l}${b ? `<span class="badge">${b}</span>` : ''}</button>`).join(''));
    const body = $('pbody'); if (body.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
    morph(body, tab === 'market' ? tabMarket(m) : tab === 'mine' ? tabMine(m) : tab === 'tips' ? tabTips() : tab === 'trade' ? tabTrade(m) : tabCity()) }

  // Only listen to the newest host screen (highest lease). Within one screen, ignore out-of-order states.
  function onState(st) { if (st.code !== code) return; if (S && (st.lease || 0) < (S.lease || 0)) return; if (S && st.hid === S.hid && st.seq < S.seq && st.seq > 3) return;
    heard = Date.now(); if (hostGone) { hostGone = false; paintGone() }
    // The host moved everyone to a new game code. Follow it, keeping this player's name and id.
    if (st.next) { if (!moved) { moved = true; toast('Joining the new game ' + st.next + '…'); const u = new URLSearchParams(location.search), p = { play: st.next }; for (const k of ['pid', 'name']) if (u.get(k)) p[k] = u.get(k); setTimeout(() => go(p), 600) } return }
    S = st; deadline = Date.now() + st.left * 1000; lost = false;
    if (S.popK && !popSeen[S.popK]) popSeen = { [S.popK]: Date.now() };
    const m = me();
    if (m) { for (const k in pending) { const d = S.deals.find(x => x.id === k); if (!d || pending[k] !== (d.owner || '') + '|' + d.price) delete pending[k] } }
    if (S.phase !== lastPhase || S.year !== lastYear) { if (S.phase === 'tips') { tab = 'tips'; filter = null } if (S.phase === 'market') tab = 'market'; if (S.phase === 'year') tab = 'mine'; lastPhase = S.phase; lastYear = S.year; window.scrollTo(0, 0) }
    const n = priv().note; if (n && n.k !== lastNote) { if (lastNote !== null || Date.now() - start > 2500) toast(n.t); lastNote = n.k }
    render() }
  const start = Date.now();

  app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || !S) return; if (hostGone && !['tab', 'filter', 'leave'].includes(b.dataset.a)) { toast('Waiting for the big screen. Try again in a moment.'); return } const a = b.dataset.a, m = me();
    if (a === 'leave') { go({}); return } if (!m) return;
    if (a === 'tab') { tab = b.dataset.t; window.scrollTo(0, 0); render(); return }
    if (a === 'filter' || a === 'dist') { filter = b.dataset.s || null; if (a === 'dist') tab = 'market'; render(); return }
    if (a === 'bid') { const k = b.dataset.id, d = S.deals.find(x => x.id === k); if (!d) return; const tag = (d.owner || '') + '|' + d.price; pending[k] = tag; send({ t: 'bid', deal: k, at: +b.dataset.at, all: !!b.dataset.all }); render(); setTimeout(() => { if (pending[k] === tag) { delete pending[k]; render() } }, 4000); return }
    if (a === 'sell') { b.disabled = true; send({ t: 'sell', opp: b.dataset.id }); return }
    if (a === 'ready') { send({ t: 'ready', on: !m.ready }); m.ready = !m.ready; render(); return }
    if (a === 'tip') { b.disabled = true; send({ t: 'tip', from: b.dataset.id }); return }
    if (a === 'offer') { send({ t: 'offerReply', id: priv().offer.id, accept: b.dataset.ok === '1' }); return }
    if (a === 'swapReply') { send({ t: 'swapReply', id: b.dataset.id, accept: b.dataset.ok === '1' }); return }
    if (a === 'swap') { const to = S.players.find(p => p.id === swap.to); if (!to) return; const give = swap.give || (m.opps[0] && m.opps[0].id), get = swap.get && to.opps.some(o => o.id === swap.get) ? swap.get : (to.opps[0] && to.opps[0].id); send({ t: 'swap', to: to.id, give, get }); b.disabled = true; b.textContent = 'Sent…'; return } });
  app.addEventListener('change', e => { const s = e.target.closest('[data-s]'); if (!s) return; swap[s.dataset.s] = s.value; if (s.dataset.s === 'to') swap.get = ''; s.blur(); render() });

  // The host sends at least every 2.5 seconds. Fifteen seconds of silence means the big screen is away.
  // This only changes what this phone shows; it never changes the game.
  function paintGone() { document.body.classList.toggle('hostgone', hostGone); let b = $('gonebar'); if (hostGone && !b) { b = document.createElement('div'); b.id = 'gonebar'; b.className = 'gonebar'; b.innerHTML = '<b>Waiting for the big screen…</b><span>Your money and businesses are safe. This clears by itself when the host is back.</span>'; app.prepend(b) } if (!hostGone && b) b.remove(); paintClock() }
  setInterval(() => { const g = !!S && !S.next && Date.now() - heard > 15000; if (g !== hostGone) { hostGone = g; paintGone() } }, 1000);
  setInterval(paintClock, 250);
  net = await connect(code, msg => { if (!msg) return; if (msg.t === 'state') onState(msg); else if (msg.t === 'full' && msg.to === id) { $('pbody').innerHTML = `<div class="wait"><p class="huge">Sorry</p><p>This game is full or the host removed you.</p><button onclick="location.href=location.pathname">Back</button></div>` } }, s => { if (s !== 'live') toast('Reconnecting…') });
  const hello = first => net.send({ t: 'hello', id, name, first });
  hello(true); setInterval(() => hello(false), 4000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { heard = Math.max(heard, Date.now() - 5000); hello(true); lastLook = null; render() } });
}
