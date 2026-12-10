import { IND, BY, RULES, EMO, econ, value, val, qProfit, count, cap, heat, crowdLabel, money, pc, esc, ranked, ord, cityMood, howTo, slotsOf, expandCost, lvMul, tradeIssue, TRADE_PHASES, EXPAND } from './engine.js';
import { morph } from './dom.js';
import { mapSVG } from './mapview.js';
import { connect } from './net.js';
import { toast, confetti, localNote, pid, go } from './app.js';

export async function runPlayer(app, code, name) {
  if (!name) { go({ join: code }); return }
  const id = pid();
  let S = null, tab = 'market', filter = null, lastPhase = null, lastYear = 0, deadline = 0, pending = {}, popSeen = {}, overDone = false, moved = false, lastLook = null, net, heard = 0, hostGone = false;
  // Market view: only what I can afford, how to sort, and whether the condensed "owned by others" list is open.
  let afford = true, sort = 'best', showOut = false, outPick = '';
  // Messages and alerts this phone has already shown, the outbid alerts the player closed, and trade popups already seen.
  const seenNotes = new Set(), seenLost = new Set(), dismissed = new Set(), seenPop = new Set(); let firstState = true, popId = '';
  // The trade being put together on the Trade tab.
  let tb = { to: '', give: [], get: [], cg: 0, cr: 0, re: '' };
  const $ = s => document.getElementById(s);
  app.innerHTML = `${localNote()}<div class="ph"><div class="pstick"><header class="phead"><div class="who"><i id="pcolor" style="background:#888"></i><span id="pname">${esc(name)}</span></div><div class="ph-time" id="ptime"></div><div class="ph-phase" id="pphase">Connecting to game ${esc(code)}…</div></header>
    <div id="pmoney"></div><div id="palerts"></div></div><div class="pnews" id="pnews" hidden></div><div class="pbody" id="pbody"><div class="wait"><p class="note">Looking for game</p><p class="huge">${esc(code)}</p><p class="note" id="waitmsg">Make sure the big screen is showing this code.</p></div></div></div>
    <div id="ptrade"></div><div class="readybar" id="ready" hidden></div><nav class="tabs" id="tabs" hidden></nav>`;
  setTimeout(() => { if (!S && $('waitmsg')) $('waitmsg').innerHTML = `Still looking. Check the code on the big screen. <br><br><button onclick="location.href=location.pathname">Enter a different code</button>` }, 7000);

  const me = () => S && S.players.find(p => p.id === id);
  const who = p => S.players.find(x => x.id === p);
  const priv = () => (S && S.priv && S.priv[id]) || { known: [], trades: [], lost: [], notes: [] };
  const send = a => net && net.send({ t: 'act', id, a });
  const live = () => S.phase === 'market' && !S.paused;
  const bidding = o => S.phase === 'market' && S.deals.some(d => d.opp === o.id);
  const full = m => m.opps.length >= slotsOf(S);
  const sale = o => value(S, o) * RULES.SELL;
  const nameTag = x => `${EMO[x.s] || ''} ${BY[x.s].n}`;
  const canTrade = () => TRADE_PHASES.includes(S.phase) && !S.paused;

  function clock() { if (hostGone) return '⏸'; if (S && S.paused && S.phase !== 'lobby' && S.phase !== 'over') return '⏸'; if (!S || !['tips', 'market', 'review'].includes(S.phase)) return ''; const l = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); return `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` }
  function paintClock() { const t = $('ptime'); t.textContent = clock(); t.classList.toggle('hot', S && S.phase === 'market' && (deadline - Date.now()) < 10500) }

  // ---------- outbid alerts ----------
  // Every business someone took from me this year, until I win it back or close the alert.
  function lostNow() { return (priv().lost || []).filter(x => !dismissed.has(x.id)).map(x => ({ ...x, d: S.deals.find(d => d.id === x.deal) })).filter(x => x.d && x.d.owner !== id) }
  function alertsHTML(m) { if (!['market', 'year', 'review'].includes(S.phase)) return ''; const L = lostNow().reverse(); if (!L.length) return '';
    const row = x => { const d = x.d, nb = d.price + RULES.BID, holder = d.owner && who(d.owner), can = live() && !full(m) && m.cash >= nb, wait = pending[d.id] === (d.owner || '') + '|' + d.price;
      return `<div class="lost"><div class="lt"><b>⚠️ ${esc(x.by)} outbid you on the ${esc(d.n)}</b><span>${live() ? `${holder ? esc(holder.name) + ' holds it at ' : 'Now '}${money(d.price)}` : `${holder ? esc(holder.name) : 'Someone'} won it for ${money(d.price)}`}</span></div>
        ${live() ? (wait ? '<button class="buy" disabled>Bidding…</button>' : can ? `<button class="buy bid" data-a="bid" data-id="${d.id}" data-at="${d.price}">Bid ${money(nb)}</button>` : `<span class="lno">${full(m) ? 'Slots full' : `Need ${money(nb)}`}</span>`) : ''}<button class="x" data-a="dismiss" data-id="${x.id}" aria-label="Close this alert">✕</button></div>` };
    return `<div class="lostbox">${L.slice(0, 2).map(row).join('')}${L.length > 2 ? `<button class="lmore" data-a="tab" data-t="market">+${L.length - 2} more outbid alert${L.length - 2 === 1 ? '' : 's'} on the Market tab</button>` : ''}</div>` }

  // ---------- market ----------
  // The business a Trade up sells: the one the player picked, or their weakest earner that isn't still being bid on.
  function tradeOut(m) { const ok = m.opps.filter(o => !bidding(o)); return ok.find(o => o.id === outPick) || [...ok].sort((a, b) => econ(S, a).profit - econ(S, b).profit)[0] || null }
  function dealCard(d, m, tu) { const e = econ(S, d, 1), y = Math.round(4 * e.profit / d.price * 100), n = count(S, d.s), c = cap(S, d.s);
    const warn = BY[d.s].cap < 99 && n + 1 > c ? `Crowded if you buy: ${n + 1} businesses, room for ${c}. Everyone there earns less.` : '';
    const tag = d.price < d.P0 * .93 ? ['Bargain', 'var(--up)'] : d.price > d.P0 * 1.1 ? ['Hot price', 'var(--down)'] : null;
    const own = d.owner && who(d.owner), mk = S.phase === 'market', isFull = full(m), lostIt = lostNow().some(x => x.deal === d.id);
    const need = own ? d.price + RULES.BID : d.price, allIn = own && !isFull && m.cash < need && m.cash > d.price, wait = pending[d.id] === (d.owner || '') + '|' + d.price;
    const up = isFull && tu && m.cash + sale(tu) >= need;
    let btn;
    if (wait) btn = `<button class="buy" disabled>${own ? 'Bidding…' : 'Buying…'}</button>`;
    else if (!mk) btn = `<button class="buy" disabled>Market opens soon</button>`;
    else if (S.paused) btn = `<button class="buy" disabled>Paused</button>`;
    else if (isFull) btn = up ? `<button class="buy ${own ? 'bid' : ''}" data-a="bid" data-id="${d.id}" data-at="${d.price}" data-swap="${tu.id}">Trade up: sell ${esc(tu.n)}, ${own ? 'outbid' : 'buy'} for ${money(need)}</button>` : `<button class="buy" disabled>${tu ? 'Slots full. Not enough even after selling' : 'Slots full'}</button>`;
    else if (own) btn = `<button class="buy bid" data-a="bid" data-id="${d.id}" data-at="${d.price}" ${allIn ? 'data-all="1"' : ''} ${m.cash < need && !allIn ? 'disabled' : ''}>${m.cash < need && !allIn ? 'Not enough cash to bid' : allIn ? `Bid all your cash: ${money(Math.floor(m.cash))}` : `Outbid: ${money(need)}`}</button>`;
    else btn = `<button class="buy" data-a="bid" data-id="${d.id}" data-at="${d.price}" ${m.cash < d.price ? 'disabled' : ''}>${m.cash < d.price ? 'Not enough cash' : 'Buy for ' + money(d.price)}</button>`;
    const holder = own ? `<div class="bidrow"><span><i class="dot" style="background:${own.color}"></i> ${esc(own.name)} holds it at <b>${money(d.price)}</b></span></div>` : '';
    return `<div class="deal ${lostIt ? 'lostit' : ''}" style="--c:${BY[d.s].c}${d.flash && !own ? ';box-shadow:0 0 0 4px var(--sun)' : ''}">${lostIt ? '<b class="lbadge">You were outbid</b>' : ''}${d.flash ? '<b style="font:800 13px Sora;color:#c77700">⚡ FLASH SALE</b>' : ''}${d.big ? '<b style="font:800 13px Sora;color:#7950f2">🏙️ BIG BUSINESS</b>' : ''}<span class="k" style="color:${BY[d.s].c}">${nameTag(d)} · ${heat(S, d.s)[0]} <span class="mut" style="font-weight:500">· ${BY[d.s].d}</span></span><h3>${esc(d.n)}</h3><div class="row"><span>${d.bids ? 'Top bid' : 'Price'}${tag ? ` <b style="font:700 12px Inter;color:${tag[1]}">${tag[0]}</b>` : ''}</span><b>${money(d.price)}</b></div>${d.bids ? `<div class="math">Listed at ${money(d.list)} · ${d.bids} outbid${d.bids === 1 ? '' : 's'} so far</div>` : ''}<div class="row pl ${e.profit < 0 ? 'neg' : ''}"><span>Profit each quarter now</span><b>${e.profit >= 0 ? '+' : ''}${money(e.profit)}</b></div><div class="math">${d.s === 'BOND' ? 'Fixed interest. Never changes.' : `${money(e.rev)} sales minus ${money(e.cost)} costs · ${y}% back a year`}</div>${warn ? `<div class="warn">${warn}</div>` : ''}${holder}${btn}</div>` }
  // One line for a business you can't act on right now. Outside the market you can ask the owner to sell it.
  function miniRow(d, m, mine) { const own = d.owner && who(d.owner), e = econ(S, d);
    const askable = !mine && own && S.phase !== 'market' && canTrade() && d.opp && own.opps.some(o => o.id === d.opp);
    const act = mine ? `<span class="tagok">${S.phase === 'market' ? 'Yours for now' : 'Yours'}</span>` : askable ? `<button data-a="ask" data-id="${own.id}" data-o="${d.opp}">Ask to buy</button>` : '';
    return `<div class="mini" style="--c:${BY[d.s].c}"><div><b>${esc(d.n)}</b><span>${EMO[d.s] || ''} ${BY[d.s].n} · ${e.profit >= 0 ? '+' : ''}${money(e.profit)}/qtr${own && !mine ? ` · <i class="dot" style="background:${own.color}"></i>${esc(own.name)}` : ''}</span></div><b class="pr">${money(d.price)}</b>${act}</div>` }
  const sorters = { best: (a, b) => econ(S, b, 1).profit / b.price - econ(S, a, 1).profit / a.price, cheap: (a, b) => a.price - b.price, profit: (a, b) => econ(S, b, 1).profit - econ(S, a, 1).profit };
  function tabMarket(m) { const mk = S.phase === 'market', lv = live(), isFull = full(m), tu = isFull && lv ? tradeOut(m) : null, reach = m.cash + (tu ? sale(tu) : 0);
    const lostIds = new Set(lostNow().map(x => x.deal)), inF = d => !filter || d.s === filter, flashFirst = (a, b) => (b.flash && !b.owner) - (a.flash && !a.owner) || sorters[sort](a, b);
    const all = S.deals.filter(inF), canOut = d => lv && (isFull ? !!tu && reach >= d.price + RULES.BID : m.cash > d.price);
    const lostG = mk ? all.filter(d => lostIds.has(d.id)) : [], mine = all.filter(d => d.owner === id), open = all.filter(d => !d.owner).sort(flashFirst);
    const openOk = afford ? open.filter(d => d.price <= reach || d.flash) : open, hidden = open.length - openOk.length;
    const taken = all.filter(d => d.owner && d.owner !== id && !lostG.includes(d)), bid = taken.filter(canOut).sort(sorters[sort]), rest = taken.filter(d => !bid.includes(d)).sort(sorters[sort]);
    const openN = s => S.deals.filter(d => d.s === s && !d.owner).length;
    const sec = (t, n, body) => `<h3 class="sec">${t} <span>${n}</span></h3>${body}`;
    const cards = l => `<div class="deals">${l.map(d => dealCard(d, m, tu)).join('')}</div>`;
    return `<h2>Deal market</h2><p class="note">${mk ? `${S.deals.filter(d => !d.owner).length} of ${S.deals.length} still for sale. Anyone can outbid the holder by ${money(RULES.BID)} until the clock runs out.` : S.phase === 'tips' ? `${S.deals.length} businesses listed. The market opens after tips. Plan your buys now.` : 'The market is closed until next year.'}</p>
      <div class="filters"><button class="${!filter ? 'on' : ''}" data-a="filter" data-s="">All</button>${IND.filter(x => S.deals.some(d => d.s === x.s)).map(x => `<button class="${filter === x.s ? 'on' : ''}" data-a="filter" data-s="${x.s}">${EMO[x.s]} ${x.n} (${openN(x.s)})</button>`).join('')}</div>
      <div class="filters tools"><button class="${afford ? 'on' : ''}" data-a="afford">${afford ? '✓ ' : ''}What I can afford</button>${[['best', 'Best return'], ['cheap', 'Cheapest'], ['profit', 'Most profit']].map(([k, l]) => `<button class="${sort === k ? 'on' : ''}" data-a="sort" data-s="${k}">${l}</button>`).join('')}</div>
      ${tu ? `<div class="tuline">Your slots are full. <b>Trade up</b> sells your <b>${esc(tu.n)}</b> to the bank for ${money(sale(tu))} and buys in one tap.${m.opps.filter(o => !bidding(o)).length > 1 ? ' <button data-a="cycleOut">Sell a different one</button>' : ''}</div>` : isFull && mk ? '<div class="tuline">Your slots are full, and everything you own is still being bid on.</div>' : ''}
      ${lostG.length ? sec('⚠️ Outbid: take it back', lostG.length, cards(lostG)) : ''}
      ${mine.length ? sec(mk ? 'Your top bids' : 'You bought', mine.length, `<div class="minis">${mine.map(d => miniRow(d, m, true)).join('')}</div>`) : ''}
      ${sec('For sale', openOk.length, openOk.length ? cards(openOk) : `<div class="empty">${open.length ? 'Nothing here fits your cash right now.' : 'Nothing left for sale here.'}</div>`)}
      ${hidden ? `<button class="morebtn" data-a="afford">${hidden} more you can't afford yet. Show them</button>` : ''}
      ${bid.length ? sec('Taken: you can still outbid', bid.length, cards(bid)) : ''}
      ${rest.length ? `<button class="morebtn" data-a="showOut">${showOut ? '▾' : '▸'} Owned by others (${rest.length})</button>${showOut ? `<div class="minis">${rest.map(d => miniRow(d, m)).join('')}</div>` : ''}` : ''}` }

  // ---------- my businesses ----------
  function oppCard(o, canSell, age) { const e = econ(S, o), v = value(S, o), put = o.paid + (o.spent || 0), ch = (v / put - 1) * 100, pr = S.pops && S.pops[o.id], lv = o.lv || 1;
    const pop = pr != null && age < 2.2 ? `<span class="earn ${pr >= 0 ? 'up' : 'down'}" style="animation-delay:-${age.toFixed(2)}s">${pr >= 0 ? '+' : ''}${money(pr)}</span>` : '';
    const xc = expandCost(o), m = me(), canX = ['tips', 'market', 'review'].includes(S.phase) && !S.paused && !bidding(o);
    const gain = xc ? econ(S, { ...o, lv: lv + 1 }).profit - e.profit : 0;
    const xb = xc ? `<button class="go" data-a="expand" data-id="${o.id}" ${canX && m.cash >= xc ? '' : 'disabled'}>${S.phase === 'market' && bidding(o) ? 'Expand after bidding closes' : !canX ? 'Expand after the year plays out' : m.cash < xc ? `Expand: need ${money(xc)}` : `Expand for ${money(xc)}: ${gain >= 0 ? '+' : ''}${money(gain)}/qtr`}</button>` : '';
    return `<div class="deal mine" style="--c:${BY[o.s].c}"><span class="k" style="color:${BY[o.s].c}">${nameTag(o)} · ${heat(S, o.s)[0]} · ${crowdLabel(S, o.s)}</span><h3>${esc(o.n)}${lv > 1 ? ` <span class="lvl">Level ${lv}</span>` : ''}${o.bonus ? ' <span class="lvl" style="background:#3ddc84">2× next quarter</span>' : ''}${o.skip ? ' <span class="lvl" style="background:#ff8a80">Closed next quarter</span>' : ''}</h3><div class="row pl ${e.profit < 0 ? 'neg' : ''}"><span>Profit each quarter</span><b>${e.profit >= 0 ? '+' : ''}${money(e.profit)}</b></div><div class="math">${o.s === 'BOND' ? 'Fixed interest' : `${money(e.rev)} sales minus ${money(e.cost)} costs${lv > 1 ? ` · sales +${Math.round((lvMul(o) - 1) * 100)}% from expanding` : ''}`}</div><div class="row"><span>Worth now</span><b>${money(v)} <span class="${ch >= 0 ? 'up' : 'down'}" style="font-size:12px">${pc(ch)}</span></b></div><div class="math">Paid ${money(o.paid)}${o.spent ? ` + ${money(o.spent)} to expand` : ''} · made you ${money(o.earned)} so far</div>
      ${xb}<div class="two">${canSell ? `<button data-a="sell" data-id="${o.id}" ${bidding(o) ? 'disabled' : ''}>Sell to bank: ${money(sale(o))}</button>` : ''}${canTrade() ? `<button data-a="tradeGive" data-id="${o.id}">Offer to a player</button>` : ''}</div>${pop}</div>` }
  function recap(m) { const h = m.hist || [], gain = h.length > 1 && h.at(-1) != null && h.at(-2) != null ? h.at(-1) - h.at(-2) : null;
    const made = `<div>Your businesses made<b class="${m.yearIncome >= 0 ? 'up' : 'down'}">${m.yearIncome >= 0 ? '+' : ''}${money(m.yearIncome)}</b></div><div>Cash now<b>${money(m.cash)}</b></div>`;
    if (S.phase === 'review') return `<div class="recap"><b>Year ${S.year} results</b><div class="rgrid">${made}${gain != null ? `<div>Net worth this year<b class="${gain >= 0 ? 'up' : 'down'}">${gain >= 0 ? '+' : ''}${money(gain)}</b></div>` : ''}${S.year < S.years ? `<div>Savings next year<b>+${money(S.save)}</b></div>` : ''}</div>${S.year < S.years ? '<p class="note" style="margin:6px 0 0">Spare cash? Expand a business below or make a trade before next year starts.</p>' : ''}</div>`;
    if (S.phase === 'year') return `<div class="recap"><b>Year ${S.year} so far</b><div class="rgrid">${made}</div></div>`;
    return '' }
  function tabMine(m) { const can = ['tips', 'market', 'review'].includes(S.phase), age = S.popK ? (Date.now() - (popSeen[S.popK] || 0)) / 1000 : 9;
    const slots = slotsOf(S) - m.opps.length;
    return `${recap(m)}<h2>Your businesses</h2>${m.opps.length ? `<div class="deals">${m.opps.map(o => oppCard(o, can, age)).join('')}</div>` : '<div class="empty">You do not own anything yet. Buy in the deal market.</div>'}<p class="note">${slots} empty slot${slots === 1 ? '' : 's'} of ${slotsOf(S)}. Expanding adds ${Math.round(EXPAND.up * 100)}% to sales, up to level ${EXPAND.max}, without using a slot. Selling to the bank pays ${Math.round(RULES.SELL * 100)}% of what a business is worth today.</p>` }
  function tabTips() { const done = S.phase === 'review' || S.phase === 'over', k = priv().known || [];
    return `<h2>Your secret tips</h2><p class="note">Tips are usually right. Not always. Keep them to yourself or use them to bargain.</p><div class="stack">${k.map(t => `<div class="tip ${done && t.right != null ? (t.right ? 'right' : 'wrong') : ''}">${esc(t.text)}<small>${t.from ? `Bought from ${esc(t.from)} · ` : ''}${done && t.right != null ? (t.right ? 'This tip was right' : 'This tip was wrong') : 'Usually right'}</small></div>`).join('') || '<div class="empty">No tips yet.</div>'}</div>` }

  // ---------- trading ----------
  // A trade from this phone's point of view: who it's with, what I give and what I get.
  function sides(t) { const a = who(t.from), b = who(t.to), list = (pl, ids) => ids.map(i => pl && pl.opps.find(o => o.id === i)).filter(Boolean);
    return t.from === id ? { other: b, give: list(a, t.give), giveCash: t.cg, get: list(b, t.get), getCash: t.cr } : { other: a, give: list(b, t.get), giveCash: t.cr, get: list(a, t.give), getCash: t.cg } }
  const worth = (os, c) => os.reduce((s, o) => s + value(S, o), 0) + (c || 0);
  const short = (os, c) => os.map(o => o.n).concat(c ? [money(c)] : []).join(' + ') || 'nothing';
  const oppLine = o => `<div class="tline" style="--c:${BY[o.s].c}"><b>${esc(o.n)}${(o.lv || 1) > 1 ? ` · Level ${o.lv}` : ''}</b><span>${EMO[o.s] || ''} ${BY[o.s].n} · ${money(econ(S, o).profit)}/qtr · worth ${money(value(S, o))}</span></div>`;
  const sideHTML = (os, c) => os.map(oppLine).join('') + (c ? `<div class="tline cash"><b>💵 ${money(c)} cash</b></div>` : '') || '<div class="tline"><span>Nothing</span></div>';
  function tradeSummary(x) { const g = worth(x.give, x.giveCash), r = worth(x.get, x.getCash), d = r - g;
    return `<p class="tsum">You give about <b>${money(g)}</b> · you get about <b>${money(r)}</b><br><span class="${d >= 0 ? 'up' : 'down'}">${Math.abs(d) < 500 ? 'About even' : d > 0 ? `You come out ${money(d)} ahead` : `You give ${money(-d)} more than you get`}</span> <span class="mut">by today's values</span></p>` }
  // A new offer pops up over whatever tab the player is on, so they can review it right away.
  function popHTML() { if (!TRADE_PHASES.includes(S.phase)) return ''; const ins = (priv().trades || []).filter(t => t.to === id);
    const t = ins.find(x => x.id === popId) || ins.find(x => !seenPop.has(x.id)); if (!t) return ''; const x = sides(t), why = tradeIssue(S, t);
    return `<div class="tpop" role="dialog" aria-label="Trade offer"><div class="tcard"><p class="note" style="margin:0">Trade offer</p><h2><i class="dot" style="background:${x.other ? x.other.color : '#888'}"></i>${esc(x.other ? x.other.name : 'Someone')} wants to trade</h2>
      <div class="tside"><h4>You give</h4>${sideHTML(x.give, x.giveCash)}</div><div class="tside get"><h4>You get</h4>${sideHTML(x.get, x.getCash)}</div>${tradeSummary(x)}
      ${why ? `<div class="warn">${esc(why)}</div>` : ''}<div class="tbtns"><button class="go" data-a="tAccept" data-id="${t.id}" ${why ? 'disabled' : ''}>Accept</button><button data-a="tCounter" data-id="${t.id}">Counter</button><button data-a="tDecline" data-id="${t.id}">Decline</button></div>
      <button class="linky" data-a="tLater" data-id="${t.id}">Decide later. It waits on the Trade tab</button></div></div>` }
  function chip(o, on, side) { const b = bidding(o); return `<button class="ochip ${on ? 'on' : ''}" style="--c:${BY[o.s].c}" data-a="tToggle" data-side="${side}" data-id="${o.id}" ${b ? 'disabled' : ''}><b>${on ? '✓ ' : ''}${esc(o.n)}${(o.lv || 1) > 1 ? ` · L${o.lv}` : ''}</b><span>${money(econ(S, o).profit)}/qtr · worth ${money(value(S, o))}${b ? ' · still in bidding' : ''}</span></button>` }
  function cashRow(k, max) { const v = tb[k] || 0; return `<div class="cashrow"><label>💵 Cash <input type="number" inputmode="numeric" min="0" step="500" placeholder="0" data-k="${k}" value="${v || ''}"></label><div class="qc">${[[1000, '+$1k'], [5000, '+$5k'], [10000, '+$10k']].map(([n, l]) => `<button data-a="tCash" data-k="${k}" data-v="${n}">${l}</button>`).join('')}${v ? `<button data-a="tCash" data-k="${k}" data-v="0">Clear</button>` : ''}</div>${v > max ? `<p class="warn" style="margin:4px 0 0">Only ${money(max)} in cash</p>` : ''}</div>` }
  function tabTrade(m) { const ts = priv().trades || [], ins = ts.filter(t => t.to === id), outs = ts.filter(t => t.from === id), others = S.players.filter(p => p.id !== id);
    const to = others.find(p => p.id === tb.to); if (to) tb.get = tb.get.filter(i => to.opps.some(o => o.id === i)); tb.give = tb.give.filter(i => m.opps.some(o => o.id === i));
    const draft = to && { from: id, to: to.id, give: tb.give, get: tb.get, cg: tb.cg || 0, cr: tb.cr || 0 }, why = draft ? (!tb.give.length && !tb.get.length ? 'Pick at least one business.' : tradeIssue(S, draft)) : '';
    return `${ins.length ? `<h2>Offers for you</h2><div class="stack">${ins.map(t => { const x = sides(t); return `<div class="offer"><b>${esc(x.other ? x.other.name : 'Someone')}</b> offers ${esc(short(x.get, x.getCash))} for your ${esc(short(x.give, x.giveCash))}.<div class="btns"><button class="go" data-a="tReview" data-id="${t.id}">Review</button><button data-a="tDecline" data-id="${t.id}">Decline</button></div></div>` }).join('')}</div>` : ''}
      ${outs.length ? `<h2>Waiting for an answer</h2><div class="stack">${outs.map(t => { const x = sides(t); return `<div class="who2"><div class="hd"><span>To <b style="color:${x.other ? x.other.color : 'inherit'}">${esc(x.other ? x.other.name : '?')}</b>: your ${esc(short(x.give, x.giveCash))} for ${esc(short(x.get, x.getCash))}</span><button data-a="tCancel" data-id="${t.id}">Cancel</button></div></div>` }).join('')}</div>` : ''}
      <h2>${tb.re ? 'Your counter-offer' : 'Make an offer'}</h2><p class="note">Trade businesses, cash or both. They see exactly what you're offering before they say yes.</p>
      <div class="pchips">${others.map(p => `<button class="${tb.to === p.id ? 'on' : ''}" data-a="tTo" data-id="${p.id}"><i class="dot" style="background:${p.color}"></i>${esc(p.name)}${p.bot ? ' 🤖' : ''}</button>`).join('')}</div>
      ${!to ? '<div class="empty">Pick who to trade with.</div>' : `<div class="tside"><h4>You give</h4>${m.opps.length ? `<div class="ochips">${m.opps.map(o => chip(o, tb.give.includes(o.id), 'give')).join('')}</div>` : '<p class="note">You have no businesses to offer.</p>'}${cashRow('cg', m.cash)}</div>
        <div class="tside get"><h4>You get from ${esc(to.name)}</h4>${to.opps.length ? `<div class="ochips">${to.opps.map(o => chip(o, tb.get.includes(o.id), 'get')).join('')}</div>` : `<p class="note">${esc(to.name)} has no businesses yet.</p>`}${cashRow('cr', to.cash)}</div>
        ${tradeSummary({ give: m.opps.filter(o => tb.give.includes(o.id)), giveCash: tb.cg, get: to.opps.filter(o => tb.get.includes(o.id)), getCash: tb.cr })}
        ${why ? `<p class="warn">${esc(why)}</p>` : ''}<div class="btns"><button class="go big" data-a="tSend" ${canTrade() && !why ? '' : 'disabled'}>${!canTrade() ? 'Trading is closed right now' : `Send to ${esc(to.name)}`}</button><button data-a="tClear">Start over</button></div>`}
      <h2 style="margin-top:18px">Buy a tip</h2><p class="note">Computer players sell one of their secret tips once a year.</p><div class="stack">${others.filter(p => p.bot).map(p => `<div class="who2"><div class="hd"><b style="color:${p.color}">${esc(p.name)}</b><span class="note">${esc(p.tag)}</span></div><button data-a="tip" data-id="${p.id}" ${(S.phase === 'tips' || S.phase === 'market') && !p.soldTip && m.cash >= p.ask ? '' : 'disabled'}>${p.soldTip ? 'Tip already sold' : `Buy a tip for ${money(p.ask)}`}</button></div>`).join('') || '<p class="note">No computer players in this game.</p>'}</div>` }
  function openTrade(t) { tb = { to: '', give: [], get: [], cg: 0, cr: 0, re: '', ...t }; tab = 'trade'; window.scrollTo(0, 0); render() }

  function tabCity() { return `<h2>Neo Harbor today: ${cityMood(S)}</h2><div class="mapwrap"><div class="mapscroll"><svg viewBox="0 0 1000 600" style="min-width:620px" role="img" aria-label="Map of Neo Harbor">${mapSVG(S, { me: id, filter })}</svg></div></div><p class="note">Swipe the map. Tap a district to filter the deal market.</p>
      <div class="dlist">${IND.map(x => { const h = heat(S, x.s); return `<div style="--c:${x.c}"><b>${EMO[x.s]} ${x.n} <span class="mut" style="font-weight:500;font-size:12px">${x.d}</span></b><span style="color:${h[1] === '#cfd8dc' ? 'inherit' : h[1]};font-weight:700">${h[0]}</span><span class="mut">${x.cap >= 99 ? 'no limit' : `${count(S, x.s)} businesses, room for ${cap(S, x.s)}`}</span><span class="mut">${S.frozen && S.frozen[x.s] ? 'Frozen by City Hall' : S.double === x.s ? '2× payday next quarter' : crowdLabel(S, x.s)}</span></div>` }).join('')}</div>
      <h2 style="margin-top:16px">Leaderboard</h2><div class="dlist">${ranked(S).map((p, i) => `<div style="--c:${p.color}"><b>${i + 1}. ${esc(p.name)}${p.id === id ? ' (you)' : ''}</b><b>${money(val(S, p))}</b><span class="mut">${p.opps.length} business${p.opps.length === 1 ? '' : 'es'}${p.bot ? ' · computer' : ''}</span><span class="${p.yearIncome >= 0 ? 'up' : 'down'}">${p.yearIncome >= 0 ? '+' : ''}${money(p.yearIncome)} this year</span>${p.id !== id && canTrade() ? `<button class="lbtrade" data-a="tTo" data-id="${p.id}" data-go="1">🤝 Trade with ${esc(p.name)}</button>` : ''}</div>`).join('')}</div>` }

  function render() { const m = me(); if (!S) return;
    if (!m) { morph($('pbody'), `<div class="wait"><p class="huge">${esc(code)}</p><p>Joining…</p></div>`); return }
    $('pcolor').style.background = m.color; $('pname').textContent = m.name;
    const ph = { lobby: 'In the lobby', tips: `Year ${S.year} · Tips and trades`, market: `Year ${S.year} · Market open`, year: `Year ${S.year} · Q${Math.max(1, S.q)}`, review: `Year ${S.year} · Results`, over: 'Game over' }[S.phase];
    $('pphase').textContent = S.paused ? 'Paused by the host' : ph; paintClock();
    const pn = $('pnews'); pn.hidden = S.phase === 'lobby'; pn.textContent = (S.newsTag && S.newsTag !== 'NEWS' ? S.newsTag + ': ' : '') + S.news; pn.classList.toggle('swan', !!S.swan);
    const qp = qProfit(S, m), free = slotsOf(S) - m.opps.length, inGame = S.phase !== 'lobby' && S.phase !== 'over';
    morph($('pmoney'), S.phase === 'lobby' ? '' : `<div class="pmoney"><div class="cash">Cash<b>${money(m.cash)}</b></div><div>Slots<b class="${free ? '' : 'down'}">${free ? free + ' free' : 'Full'}</b></div><div>Per quarter<b class="${qp >= 0 ? 'up' : 'down'}">${qp >= 0 ? '+' : ''}${money(qp)}</b></div><div>Net worth<b>${money(val(S, m))}</b></div></div>`);
    morph($('palerts'), inGame ? alertsHTML(m) : '');
    morph($('ptrade'), inGame ? popHTML() : '');
    document.body.classList.toggle('tpopen', !!$('ptrade').firstElementChild);
    $('tabs').hidden = !inGame;
    // Let the Game Master see who has actually looked at their tips and the market this year.
    if (inGame && !document.hidden) { const lk = tab + S.year + S.phase; if (lk !== lastLook) { lastLook = lk; send({ t: 'look', tab }) } }
    const rb = $('ready'), canReady = S.phase === 'tips' || S.phase === 'market'; rb.hidden = !canReady;
    if (canReady) morph(rb, `<button class="big ${m.ready ? 'on' : 'sun'}" data-a="ready">${m.ready ? '✓ Done. Waiting for the others (tap to undo)' : S.phase === 'tips' ? "I'm done. Open the market" : "I'm done buying"}</button>`);
    if (S.phase === 'lobby') { const hs = S.players.filter(p => !p.bot);
      morph($('pbody'), `<div class="wait"><p class="note">You're in!</p><p class="huge" style="color:${m.color}">${esc(m.name)}</p><p>Watch the big screen. The game starts when the host is ready.</p></div><p class="note" style="font-weight:600">${hs.length} player${hs.length === 1 ? '' : 's'} in the lobby</p><div class="dlist">${hs.map(p => `<div style="--c:${p.color}"><b>${esc(p.name)}${p.id === id ? ' (you)' : ''}</b><span></span></div>`).join('')}</div>
        <details style="margin-top:14px"><summary style="font-weight:600;cursor:pointer">How to play</summary><ol style="padding-left:20px">${howTo(S).map(t => `<li>${t}</li>`).join('')}</ol></details>`); return }
    if (S.phase === 'over') { const rk = S.final.ranking.indexOf(id) + 1;
      morph($('pbody'), `<div class="wait"><p class="note">You finished</p><p class="huge">${ord(rk)}</p><p>${money(val(S, m))} net worth · ${money(m.income)} in profit</p></div><div class="awards">${S.final.awards.map(a => `<div><b>${esc(a[0])}</b>${esc(a[1])}</div>`).join('')}</div><p class="note" style="text-align:center">Stay on this screen. If the host starts another game, you'll join it automatically.</p><div class="btns" style="justify-content:center"><button data-a="leave">Join a different game</button></div>`);
      if (!overDone) { overDone = true; if (rk === 1) confetti() } return }
    overDone = false;
    const nLost = S.phase === 'market' ? lostNow().length : 0, nIn = (priv().trades || []).filter(t => t.to === id).length;
    morph($('tabs'), [['market', '🏪', 'Market', nLost ? '⚠️' + nLost : S.phase === 'market' ? S.deals.filter(d => !d.owner).length : 0, !nLost], ['mine', '💼', 'Mine', 0], ['tips', '🤫', 'Tips', 0], ['trade', '🤝', 'Trade', nIn], ['city', '🌆', 'City', 0]].map(([k, ic, l, b, calm]) => `<button class="${tab === k ? 'on' : ''}" data-a="tab" data-t="${k}"><b>${ic}</b>${l}${b ? `<span class="badge ${calm ? 'calm' : ''}">${b}</span>` : ''}</button>`).join(''));
    const body = $('pbody'); if (body.contains(document.activeElement) && ['SELECT', 'INPUT'].includes(document.activeElement.tagName)) return;
    morph(body, tab === 'market' ? tabMarket(m) : tab === 'mine' ? tabMine(m) : tab === 'tips' ? tabTips() : tab === 'trade' ? tabTrade(m) : tabCity());
    body.querySelectorAll('input[data-k]').forEach(i => { const v = tb[i.dataset.k] || 0; if ((+i.value || 0) !== v) i.value = v || '' }) }

  // Only listen to the newest host screen (highest lease). Within one screen, ignore out-of-order states.
  function onState(st) { if (st.code !== code) return; if (S && (st.lease || 0) < (S.lease || 0)) return; if (S && st.hid === S.hid && st.seq < S.seq && st.seq > 3) return;
    heard = Date.now(); if (hostGone) { hostGone = false; paintGone() }
    // The host moved everyone to a new game code. Follow it, keeping this player's name and id.
    if (st.next) { if (!moved) { moved = true; toast('Joining the new game ' + st.next + '…'); const u = new URLSearchParams(location.search), p = { play: st.next }; for (const k of ['pid', 'name']) if (u.get(k)) p[k] = u.get(k); setTimeout(() => go(p), 600) } return }
    S = st; deadline = Date.now() + st.left * 1000;
    if (S.popK && !popSeen[S.popK]) popSeen = { [S.popK]: Date.now() };
    const m = me();
    if (m) { for (const k in pending) { const d = S.deals.find(x => x.id === k); if (!d || pending[k] !== (d.owner || '') + '|' + d.price) delete pending[k] } }
    if (S.phase !== lastPhase || S.year !== lastYear) { if (S.phase === 'tips') { tab = 'tips'; filter = null; dismissed.clear() } if (S.phase === 'market') tab = 'market'; if (S.phase === 'year') tab = 'mine'; lastPhase = S.phase; lastYear = S.year; window.scrollTo(0, 0) }
    // Show each message once. Right after joining, skip the old ones.
    const quiet = firstState && Date.now() - start < 2500; for (const n of priv().notes || []) if (!seenNotes.has(n.k)) { seenNotes.add(n.k); if (!quiet) toast(n.t) }
    // Buzz (on phones that can) when someone outbids me.
    let buzz = false; for (const x of priv().lost || []) if (!seenLost.has(x.id)) { seenLost.add(x.id); if (!quiet) buzz = true }
    if (buzz && navigator.vibrate) try { navigator.vibrate([160, 80, 160]) } catch { }
    if (popId && !(priv().trades || []).some(t => t.id === popId)) popId = '';
    firstState = false; render() }
  const start = Date.now();

  app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || !S) return; if (hostGone && !['tab', 'filter', 'leave', 'afford', 'sort', 'showOut', 'dismiss', 'tLater'].includes(b.dataset.a)) { toast('Waiting for the big screen. Try again in a moment.'); return } const a = b.dataset.a, m = me(), bid = b.dataset.id;
    if (a === 'leave') { go({}); return } if (!m) return;
    if (a === 'tab') { tab = b.dataset.t; window.scrollTo(0, 0); render(); return }
    if (a === 'filter' || a === 'dist') { filter = b.dataset.s || null; if (a === 'dist') tab = 'market'; render(); return }
    if (a === 'afford') { afford = !afford; render(); return }
    if (a === 'sort') { sort = b.dataset.s; render(); return }
    if (a === 'showOut') { showOut = !showOut; render(); return }
    if (a === 'dismiss') { dismissed.add(bid); render(); return }
    if (a === 'cycleOut') { const ok = m.opps.filter(o => !bidding(o)).sort((x, y) => econ(S, x).profit - econ(S, y).profit), i = ok.indexOf(tradeOut(m)); if (ok.length) outPick = ok[(i + 1) % ok.length].id; render(); return }
    if (a === 'bid') { const d = S.deals.find(x => x.id === bid); if (!d) return; const tag = (d.owner || '') + '|' + d.price; pending[bid] = tag; send({ t: 'bid', deal: bid, at: +b.dataset.at, all: !!b.dataset.all, swap: b.dataset.swap || undefined }); if (b.dataset.swap) outPick = ''; render(); setTimeout(() => { if (pending[bid] === tag) { delete pending[bid]; render() } }, 4000); return }
    if (a === 'sell') { b.disabled = true; send({ t: 'sell', opp: bid }); return }
    if (a === 'expand') { b.disabled = true; send({ t: 'expand', opp: bid }); return }
    if (a === 'ready') { send({ t: 'ready', on: !m.ready }); m.ready = !m.ready; render(); return }
    if (a === 'tip') { b.disabled = true; send({ t: 'tip', from: bid }); return }
    // Trades
    if (a === 'tTo') { if (tb.to !== bid) tb = { to: bid, give: tb.give, get: [], cg: tb.cg, cr: 0, re: '' }; if (b.dataset.go) { tab = 'trade'; window.scrollTo(0, 0) } render(); return }
    if (a === 'ask') { openTrade({ to: bid, get: [b.dataset.o] }); return }
    if (a === 'tradeGive') { openTrade({ to: tb.to, give: [bid] }); return }
    if (a === 'tToggle') { const k = b.dataset.side, l = tb[k]; tb[k] = l.includes(bid) ? l.filter(x => x !== bid) : [...l, bid]; render(); return }
    if (a === 'tCash') { const k = b.dataset.k, v = +b.dataset.v; tb[k] = v ? (tb[k] || 0) + v : 0; render(); return }
    if (a === 'tClear') { tb = { to: tb.to, give: [], get: [], cg: 0, cr: 0, re: '' }; render(); return }
    if (a === 'tSend') { if (!tb.to) return; send({ t: 'offer', to: tb.to, give: tb.give, get: tb.get, cg: tb.cg || 0, cr: tb.cr || 0, re: tb.re || undefined }); if (tb.re) seenPop.add(tb.re); tb = { to: tb.to, give: [], get: [], cg: 0, cr: 0, re: '' }; toast('Offer sent'); render(); return }
    if (a === 'tAccept' || a === 'tDecline') { seenPop.add(bid); popId = ''; send({ t: 'tradeReply', id: bid, ok: a === 'tAccept' }); b.disabled = true; render(); return }
    if (a === 'tLater') { seenPop.add(bid); popId = ''; render(); return }
    if (a === 'tReview') { popId = bid; render(); return }
    if (a === 'tCounter') { const t = (priv().trades || []).find(x => x.id === bid); seenPop.add(bid); popId = ''; if (t) openTrade({ to: t.from, give: [...t.get], get: [...t.give], cg: t.cr, cr: t.cg, re: t.id }); return }
    if (a === 'tCancel') { send({ t: 'tradeCancel', id: bid }); b.disabled = true; return } });
  // Cash amounts in the trade builder. Typing doesn't redraw the screen; leaving the box does.
  app.addEventListener('input', e => { const i = e.target.closest('input[data-k]'); if (i) tb[i.dataset.k] = Math.max(0, Math.round(+i.value || 0)) });
  app.addEventListener('keydown', e => { const i = e.target.closest('input[data-k]'); if (i && e.key === 'Enter') { e.preventDefault(); i.blur() } });
  app.addEventListener('focusout', e => { if (e.target.closest('input[data-k]')) setTimeout(render, 0) });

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
