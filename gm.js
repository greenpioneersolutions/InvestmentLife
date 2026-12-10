import { IND, BY, EVENTS, SWANS, STANCES, SCENARIOS, DIALS, RULES, TIMER_LIMITS, MONEY, slotsOf, clock as fmt, val, money, esc, ranked, heat, cityMood, crowdLabel, count, cap, econ, qProfit, GM_WHY, GM_POW, EXPAND } from './engine.js';
import { connect, mode } from './net.js';
import { toast, localNote, go } from './app.js';
import { morph } from './dom.js';
import qrcode from './vendor/qrcode.mjs';

export async function runGM(app, code, pin) {
  const id = 'gm-' + Math.random().toString(36).slice(2, 8);
  let S = null, V = null, vAt = 0, sel = 'TECH', ev = '0', flashS = 'any', deadline = 0, net, bad = false;
  // One-player controls: who is picked, a cash move waiting for Confirm, the reason, and whether the big screen announces it. pow is district tax strength.
  let cu = null, who = null, pend = null, why = { take: 'tax', give: 'aunt' }, pub = true, pow = 2;
  const $ = s => document.getElementById(s);
  app.innerHTML = `${localNote()}<div class="gm"><header class="gmhead"><div><h1>Game <span>Master</span> · ${esc(code)}</h1><div class="sub" id="gsub">Connecting…</div></div><div style="display:flex;gap:8px;align-items:center"><div class="ph-time" id="gtime" style="font:800 24px Sora"></div><button id="gpause" data-g="pause" hidden>⏸ Pause</button></div></header><div id="gbody"><p class="note" style="padding:20px">Looking for game ${esc(code)}. Keep the host screen open.</p></div></div>`;
  const act = a => net.send({ t: 'gmAct', id, pin, a });
  const clock = () => { if (S && S.paused && S.phase !== 'lobby' && S.phase !== 'over') return '⏸'; if (!S || !['tips', 'market', 'review'].includes(S.phase)) return ''; const l = Math.max(0, Math.ceil((deadline - Date.now()) / 1000)); return `${Math.floor(l / 60)}:${String(l % 60).padStart(2, '0')}` };
  const biz = IND.filter(x => x.cap < 99);
  // A QR code that opens these same controls on a phone, already signed in. This page is never on the shared screen.
  const phoneURL = (() => { const u = new URL(location.href); u.search = '?gm=' + code + (mode() === 'local' && new URLSearchParams(location.search).has('local') ? '&local' : ''); u.hash = 'pin=' + pin; return u.toString() })();
  const phoneQR = (() => { const q = qrcode(0, 'M'); q.addData(phoneURL); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }) })();
  const PACE_N = { quick: 'Quick · 20 min', normal: 'Normal · 30 min', relaxed: 'Relaxed · 40 min' };
  const opt = (k, v, label) => `<button class="${String(S[k]) === String(v) ? 'on' : ''}" data-g="opt" data-k="${k}" data-v="${v}">${label}</button>`;
  // Game length. During the game it can't go below the current year. At Game over, bonus years bring everyone back.
  function yearsHTML() { const lo = S.phase === 'lobby' ? RULES.MIN_YEARS : Math.max(RULES.MIN_YEARS, S.year), hi = RULES.MAX_YEARS, y = S.years;
    return `<div class="seg ystep"><button data-g="opt" data-k="years" data-v="${y - 1}" ${y <= lo ? 'disabled' : ''} aria-label="One year less">−</button><b>${y} year${y === 1 ? '' : 's'}</b><button data-g="opt" data-k="years" data-v="${y + 1}" ${y >= hi ? 'disabled' : ''} aria-label="One year more">+</button></div>` }
  // Round lengths. Each one is the most a round can take: it still ends early once everyone taps I'm done.
  function timersHTML() { const T = S.times || {}, row = (k, label) => { const [lo, hi, st] = TIMER_LIMITS[k], v = T[k] || 0;
      return `<div class="trow"><span>${label}</span><div class="seg ystep"><button data-g="timer" data-k="${k}" data-v="${v - st}" ${v - st < lo ? 'disabled' : ''} aria-label="Shorter">−</button><b>${fmt(v)}</b><button data-g="timer" data-k="${k}" data-v="${v + st}" ${v + st > hi ? 'disabled' : ''} aria-label="Longer">+</button></div></div>` };
    return `<p class="note" style="margin:12px 0 0;font-weight:600">Round timers${S.custom ? ' · custom' : ''}</p>${row('tips', 'Tips and trades')}${row('market', 'Deal market')}${row('review', 'Results')}
      <p class="note" style="margin:4px 0 0">The most each round can take. A round still ends early once everyone taps "I'm done".${S.phase !== 'lobby' ? ' Changes start with the next round.' : ''} Picking a pace resets these.</p>` }
  function flowExtras() { const lastYr = S.year >= S.years;
    return `<p class="note" style="margin:14px 0 0;font-weight:600">Game length · year ${S.year} of ${S.years}</p>${yearsHTML()}<p class="note" style="margin:4px 0 0">${lastYr ? (S.phase === 'review' ? 'The game ends after these results. Press + to keep going.' : 'This is the final year. Press + to keep going.') : `${S.years - S.year} more year${S.years - S.year === 1 ? '' : 's'} after this one. Up to ${RULES.MAX_YEARS} in all.`}</p>
      <p class="note" style="margin:12px 0 0;font-weight:600">Pace</p><div class="seg">${['quick', 'normal', 'relaxed'].map(k => opt('pace', k, PACE_N[k].split(' · ')[0])).join('')}</div><p class="note" style="margin:4px 0 0">A new pace starts with the next timer.</p>${timersHTML()}` }
  function overHTML() { const more = n => `<button data-g="more" data-v="${n}" ${S.years + n > RULES.MAX_YEARS ? 'disabled' : ''}>+${n} year${n > 1 ? 's' : ''}</button>`;
    return `<p class="note">Game over. Start another round and everyone on their phones comes along on their own.</p><div class="seg"><button class="sun" data-g="again">Play again with the same players</button><button data-g="newcode">New game code</button></div><p class="note" style="margin-top:6px">Same players keeps this code. New game code moves the big screen, these controls and every phone to a fresh code.</p>
      <p class="note" style="margin:14px 0 0;font-weight:600">Or keep this game going</p><p class="note" style="margin:2px 0 0">Everyone keeps their money and businesses and plays on from year ${S.year + 1}.</p><div class="seg">${more(1)}${more(2)}${more(3)}</div>` }
  function setupHTML() { const hs = S.players.filter(p => !p.bot), fill = Math.min(5, Math.max(0, 6 - hs.length)), nb = S.bots === 'fill' ? fill : +S.bots;
    return `<p class="note">${hs.length ? `${hs.length} player${hs.length === 1 ? '' : 's'} in the lobby: ${hs.map(p => `<b style="color:${p.color}">${esc(p.name)}</b>`).join(', ')}` : 'Waiting for the first player to join.'}</p>
      <p class="note" style="margin:10px 0 0;font-weight:600">Pace</p><div class="seg">${['quick', 'normal', 'relaxed'].map(k => opt('pace', k, PACE_N[k])).join('')}</div>${timersHTML()}
      <p class="note" style="margin:10px 0 0;font-weight:600">Computer players</p><div class="seg">${[0, 1, 2, 3, 4, 5].map(n => opt('bots', n, n ? n : 'None')).join('')}${opt('bots', 'fill', 'Fill to 6')}</div>
      <p class="note" style="margin:4px 0 0">${nb ? `${nb} computer player${nb > 1 ? 's' : ''} will join when you start.` : 'No computer players.'}</p>
      <p class="note" style="margin:10px 0 0;font-weight:600">Years</p>${yearsHTML()}<p class="note" style="margin:4px 0 0">You can add or remove years during the game too.</p>
      <div class="seg" style="margin-top:12px"><button class="sun" data-g="start" ${hs.length ? '' : 'disabled'}>Start the game</button></div>` }

  // Starting cash (lobby), stimulus checks (during the game), yearly savings, business slots and market size.
  function moneyHTML() { if (S.phase === 'over') return ''; const lobby = S.phase === 'lobby', k$ = v => v >= 1000 ? '$' + (v / 1000) + 'k' : money(v), slots = S.slots || RULES.SLOTS;
    const head = t => `<p class="note" style="margin:12px 0 0;font-weight:600">${t}</p>`, tip = t => `<p class="note" style="margin:4px 0 0">${t}</p>`;
    const row = (k, vals, f, g = 'money') => `<div class="seg">${vals.map(v => `<button class="${g === 'money' && +S[k] === v ? 'on' : ''}" data-g="${g}" data-k="${k}" data-v="${v}">${f(v)}</button>`).join('')}</div>`;
    const custom = (k, ph, g = 'money') => `<div class="gmrow"><input type="number" inputmode="numeric" min="0" step="500" id="in-${k}" placeholder="${ph}" style="flex:1 1 160px"><button data-g="${g}" data-k="${k}" data-in="in-${k}">${g === 'stimulus' ? 'Send' : 'Set'}</button></div>`;
    return `<section class="gmsec" style="--c:#2f9e44"><h2>Money and market</h2>
      ${lobby ? `${head(`Starting cash · ${money(S.startCash)}`)}${row('startCash', MONEY.startCash.o, k$)}${custom('startCash', 'Any amount, like 75000')}${tip('Everyone in the lobby gets this now. Late joiners get it plus the savings they missed.')}`
        : `${head('Stimulus check')}${tip(`Everyone started with ${money(S.startCash)}. Give every player more cash right now.`)}${row('stimulus', MONEY.stimulus.o, v => '+' + k$(v), 'stimulus')}${custom('stimulus', 'Any amount', 'stimulus')}`}
      ${head(`Yearly savings · ${money(S.raise)}`)}${row('raise', MONEY.raise.o, k$)}${custom('raise', 'Any amount')}${tip(`Everyone gets this at the start of each new year${lobby ? '' : ', from the next one'}.`)}
      ${head('Savings growth')}<div class="seg">${MONEY.raiseUp.o.map(([v, l]) => `<button class="${(S.raiseUp || 0) === v ? 'on' : ''}" data-g="money" data-k="raiseUp" data-v="${v}">${l}</button>`).join('')}</div>${tip('Yearly savings rise every year, so late-game players have more cash to spend.')}
      ${head(`Business slots · ${slots}`)}${row('slots', MONEY.slots.o, v => v)}${tip('The most businesses one player can own. Districts make room for more when you raise it.')}
      ${head('Market size')}<div class="seg">${MONEY.mkt.o.map(([v, l]) => `<button class="${(S.mkt || 1) === v ? 'on' : ''}" data-g="money" data-k="mkt" data-v="${v}">${l}</button>`).join('')}</div>${tip('The market already grows with the number of players and how much cash they hold. Big and Huge list even more, starting with the next listings.')}</section>` }

  // ---- Who's playing and how. Activity comes from the host as "seconds since", so phone and laptop clocks never need to agree. ----
  const ago = s => s == null ? 'no taps yet' : s < 10 ? 'just now' : s < 60 ? s + 's ago' : Math.floor(s / 60) + 'm ago';
  const stat = id => { const st = V && V.stats && V.stats[id]; if (!st) return null; return { ...st, idle: st.idle == null ? null : st.idle + Math.round((Date.now() - vAt) / 1000) } };
  const later = () => ['year', 'review'].includes(S.phase) || (S.phase === 'tips' && S.year > 1);
  function needs(p) { if (p.bot || S.phase === 'lobby' || S.phase === 'over') return []; const st = stat(p.id) || {}, out = [], nw = val(S, p), choosing = S.phase === 'tips' || S.phase === 'market';
    if (!p.online) out.push(['Offline', 'Their phone is locked or the game page is closed. Ask them to reopen the link.']);
    else if (choosing && !p.ready && st.idle != null && st.idle > 90) out.push(['Quiet', `No taps for ${ago(st.idle).replace(' ago', '')}. Check they know what to do next.`]);
    if (p.online && S.phase === 'tips' && st.sawTips === false) out.push(["Hasn't read tips", 'Point them to the Tips tab. Their two secret tips are there.']);
    if (p.online && S.phase === 'market' && st.sawMarket === false) out.push(["Hasn't opened the market", 'The Market tab is where they buy.']);
    if (later() && !p.opps.length) out.push(['Owns nothing', 'Help them pick a first business they can afford.']);
    else if (later() && nw > 0 && p.cash / nw > .7) out.push(['Mostly cash', `${Math.round(p.cash / nw * 100)}% of their money is cash, which earns nothing.`]);
    return out }
  function playersHTML() { const r = ranked(S), hs = S.players.filter(p => !p.bot), choosing = S.phase === 'tips' || S.phase === 'market';
    const done = hs.filter(p => p.ready).length, off = hs.filter(p => !p.online).length, help = hs.filter(p => needs(p).length).length;
    const sum = [`${hs.length} player${hs.length === 1 ? '' : 's'}`, choosing ? `<b>${done} of ${hs.length} done</b>` : '', off ? `<b class="down">${off} offline</b>` : '', help ? `<b class="down">${help} may need a hand</b> (see Analytics)` : ''].filter(Boolean).join(' · ');
    const chip = (c, t) => `<span class="gchip ${c}">${t}</span>`;
    return `<section class="gmsec" style="--c:#141a22"><h2>Players</h2><p class="note" style="margin-top:0">${sum}</p>${r.map((p, i) => { const st = p.bot ? null : stat(p.id), n = needs(p);
      const chips = p.bot ? chip('mut', 'computer') : [!p.online ? chip('bad', '○ offline') : '', choosing ? (p.ready ? chip('ok', '✓ done') : chip('wait', 'deciding…')) : '', S.phase === 'tips' && st ? (st.sawTips ? chip('ok', 'read tips') : chip('bad', 'tips not opened')) : '', S.phase === 'market' && st && !st.sawMarket ? chip('bad', 'market not opened') : '', n.some(x => x[0] === 'Quiet') ? chip('bad', 'quiet') : ''].join('');
      return `<div class="prow ${p.bot ? 'bot' : ''}" style="--c:${p.color};cursor:pointer" data-g="who" data-p="${p.id}" data-jump="1" title="Open ${esc(p.name)} in One player"><span class="rk">${i + 1}</span><div class="pn"><b>${esc(p.name)}</b> ${chips}</div><div class="pv"><b>${money(val(S, p))}</b><small class="${p.yearIncome >= 0 ? 'up' : 'down'}">${p.yearIncome >= 0 ? '+' : ''}${money(p.yearIncome)} this year</small></div><div class="pm">${money(p.cash)} cash · ${p.opps.length} business${p.opps.length === 1 ? '' : 'es'}${p.opps.length ? ` (${[...new Set(p.opps.map(o => BY[o.s].d))].join(', ')})` : ''}${st ? ` · last tap ${ago(st.idle)}` : ''}</div></div>` }).join('')}</section>` }
  // ---- One player: take or give cash with a preview first, nudge one business, and undo anything. ----
  const k$ = v => Math.abs(v) >= 1000 ? (v < 0 ? '−' : '') + '$' + (Math.round(Math.abs(v) / 100) / 10).toString().replace(/\.0$/, '') + 'k' : money(v);
  const r500 = v => Math.max(500, Math.round(v / 500) * 500);
  function after(p, d) { const r = ranked(S), nv = q => val(S, q) + (q.id === p.id ? d : 0), r2 = [...r].sort((a, b) => nv(b) - nv(a)), i = r.indexOf(p), j = r2.indexOf(p), up = r2[j - 1], dn = r2[j + 1];
    const where = j === i ? `Still #${j + 1}` : j > i ? `Drops to #${j + 1}` : `Moves up to #${j + 1}`;
    return `${where}${up ? `, ${money(nv(up) - nv(p))} behind ${esc(up.name)}` : ''}${dn ? `, ${money(nv(p) - nv(dn))} ahead of ${esc(dn.name)}` : ''}.` }
  function logHTML() { const L = V && V.gmLog || []; if (!L.length) return '';
    return `<h3 class="gh">Your recent moves</h3>${L.map(e => `<div class="glog ${e.undone ? 'off' : ''}"><span>${e.at ? `Y${e.at} · ` : ''}${esc(e.t)}${e.pub === false ? ' <small>quiet</small>' : ''}</span>${e.undone ? '<small>undone</small>' : e.gone ? `<small>${e.gone}</small>` : `<button data-g="undo" data-k="${e.k}">Undo</button>`}</div>`).join('')}` }
  function ctlHTML() { if (!['tips', 'market', 'year', 'review'].includes(S.phase)) return ''; const r = ranked(S); let p = r.find(x => x.id === who) || r[0]; if (!p) return ''; who = p.id;
    const i = r.indexOf(p), nw = val(S, p), up = r[i - 1], dn = r[i + 1], gap = q => Math.abs(val(S, q) - nw);
    const chips = `<div class="dchips">${r.map((q, j) => `<button style="--c:${q.color}" class="${q.id === p.id ? 'on' : ''}" data-g="who" data-p="${q.id}">#${j + 1} ${esc(q.name)} · ${k$(val(S, q))}</button>`).join('')}</div>`;
    const stand = `<p class="note" style="margin-top:8px"><b style="color:${p.color}">${esc(p.name)}</b> is <b>#${i + 1} of ${r.length}</b> · net worth <b>${money(nw)}</b> · ${money(p.cash)} cash · ${money(qProfit(S, p))} profit a quarter${up ? ` · <b class="down">${money(gap(up))} behind ${esc(up.name)}</b>` : ''}${dn ? ` · <b class="up">${money(gap(dn))} ahead of ${esc(dn.name)}</b>` : ''}</p>`;
    const pick = (v, l) => `<button class="${pend && pend.v === v ? 'on' : ''}" data-g="pick" data-v="${v}" data-l="${esc(l)}">${l}</button>`;
    const takes = [[.05, '5%'], [.1, '10%'], [.2, '20%']].map(([f, l]) => [-r500(nw * f), `${l} · ${k$(r500(nw * f))}`]); if (i === 0 && dn && gap(dn) >= 1000) takes.push([-r500(gap(dn) / 2), `Half their lead · ${k$(r500(gap(dn) / 2))}`]);
    const gives = [2000, 5000, 10000, 25000].map(v => [v, '+' + k$(v)]); if (up && gap(up) >= 1000) gives.push([r500(gap(up) / 2), `Half the gap to #${i} · ${k$(r500(gap(up) / 2))}`]);
    const reasons = side => `<div class="seg sm">${Object.entries(GM_WHY[side]).map(([k, [l]]) => `<button class="${why[side] === k ? 'on' : ''}" data-g="why" data-k="${side}" data-v="${k}">${l}</button>`).join('')}</div>`;
    const custom = side => `<div class="gmrow"><input type="number" inputmode="numeric" min="0" step="500" id="in-${side}" placeholder="Any amount"><button data-g="pick" data-side="${side}" data-in="in-${side}">Preview</button></div>`;
    let prev = ''; if (pend) { const take = pend.v < 0, real = take ? -Math.min(-pend.v, Math.floor(p.cash / 100) * 100) : pend.v, [label] = GM_WHY[take ? 'take' : 'give'][why[take ? 'take' : 'give']];
      prev = `<div class="gprev ${take ? 'take' : 'give'}">${real ? `<b>${esc(p.name)} ${take ? 'pays' : 'gets'} ${money(Math.abs(real))}</b> (${label.toLowerCase()}${pub ? ', announced on the big screen' : ', only they are told'}).<br>Net worth ${money(nw)} → <b>${money(nw + real)}</b>. ${after(p, real)}${take && real !== pend.v ? `<br><small>They only have ${money(p.cash)} in cash, so that is the most you can take.</small>` : ''}` : `<b>${esc(p.name)} has no cash to take.</b> Try a business below instead.`}
        <div class="seg">${real ? `<button class="${take ? 'danger' : 'sun'}" data-g="pcash">Confirm</button>` : ''}<button data-g="pcancel">Cancel</button></div></div>` }
    const biz = p.opps.map(o => { const lv = o.lv || 1, pr = econ(S, o).profit, fixed = o.s === 'BOND' || o.s === 'GOLD', at = l => econ(S, { ...o, lv: l }).profit - pr, sgn = v => (v >= 0 ? '+' : '−') + money(Math.abs(v));
      const flag = o.bonus ? '<span class="gchip ok">2× next quarter</span>' : o.skip ? '<span class="gchip bad">closed next quarter</span>' : '';
      return `<div class="gbiz" style="--c:${BY[o.s].c}"><div><b>${esc(o.n)}</b> <small>${BY[o.s].d}${fixed ? '' : ` · level ${lv}`}</small> ${flag}<div class="note" style="margin:0">${pr >= 0 ? '+' : ''}${money(pr)} a quarter · worth ${money(Math.round(val(S, { cash: 0, opps: [o] })))}</div></div>
        <div class="seg sm">${fixed ? '' : `<button data-g="pbiz" data-o="${o.id}" data-m="up" ${lv >= EXPAND.max ? 'disabled' : ''}>Level up${lv < EXPAND.max ? ` (${sgn(at(lv + 1))}/qtr)` : ''}</button><button data-g="pbiz" data-o="${o.id}" data-m="down" ${lv <= 1 ? 'disabled' : ''}>Level down${lv > 1 ? ` (${sgn(at(lv - 1))}/qtr)` : ''}</button>`}<button data-g="pbiz" data-o="${o.id}" data-m="bonus" ${o.bonus || o.skip ? 'disabled' : ''}>2× next quarter</button><button class="danger" data-g="pbiz" data-o="${o.id}" data-m="skip" ${o.bonus || o.skip ? 'disabled' : ''}>No profit next quarter</button></div></div>` }).join('');
    return `<section class="gmsec" id="pctl" style="--c:#d6336c"><h2>One player</h2><p class="note" style="margin-top:0">Aim at one person instead of a whole district. Cash moves show you the result first, and anything here can be undone.</p>${chips}${stand}
      <p class="note" style="margin:10px 0 0;font-weight:600">Who hears about it</p><div class="seg"><button class="${pub ? 'on' : ''}" data-g="pub" data-v="1">Announce on the big screen</button><button class="${pub ? '' : 'on'}" data-g="pub" data-v="0">Only tell ${esc(p.name)}</button></div>
      <p class="note" style="margin:12px 0 0;font-weight:600">Take cash</p>${reasons('take')}<div class="seg">${takes.map(([v, l]) => pick(v, l)).join('')}</div>${custom('take')}
      <p class="note" style="margin:12px 0 0;font-weight:600">Give cash</p>${reasons('give')}<div class="seg">${gives.map(([v, l]) => pick(v, l)).join('')}</div>${custom('give')}
      ${prev}
      <p class="note" style="margin:12px 0 0;font-weight:600">${esc(p.name)}'s businesses</p>${biz || '<p class="note">Owns nothing yet.</p>'}<p class="note" style="margin:4px 0 0">Level changes last. "2×" and "No profit" hit only the next quarter's payout. Percentages are of net worth.</p>
      ${logHTML()}</section>` }
  // Catch-up tax: the leader pays part of their lead over second place, so they always stay first and nobody else pays.
  function catchHTML() { const head = '<p class="note" style="margin:14px 0 0;font-weight:600">Catch-up tax</p>', r = ranked(S), p = r[0], q = r[1];
    if (!['tips', 'market', 'year', 'review'].includes(S.phase) || !q) return `${head}<p class="note" style="margin:4px 0 0">During the game, the leader pays part of their lead over second place.</p>`;
    const lead = val(S, p) - val(S, q); if (lead < 1000) return `${head}<p class="note" style="margin:4px 0 0">${esc(p.name)} and ${esc(q.name)} are nearly tied, so there is no lead to tax.</p>`;
    const cash = Math.floor(p.cash / 100) * 100, want = f => Math.round(lead * f / 100 / 100) * 100, amt = f => Math.min(want(f), cash);
    let prev = ''; if (cu) { const a = amt(cu); prev = `<div class="gprev take">${a ? `<b>${esc(p.name)} pays ${money(a)}</b>, announced on the big screen.<br>Lead over ${esc(q.name)}: ${money(lead)} → <b>${money(lead - a)}</b>. Still #1.${a < want(cu) ? `<br><small>They only have ${money(p.cash)} in cash, so that is the most they can pay.</small>` : ''}` : `<b>${esc(p.name)} has no cash to pay it.</b> Try their businesses under One player.`}
      <div class="seg">${a ? '<button class="danger" data-g="catchup">Confirm</button>' : ''}<button data-g="cucancel">Cancel</button></div></div>` }
    return `${head}<p class="note" style="margin:4px 0 0"><b style="color:${p.color}">${esc(p.name)}</b> leads ${esc(q.name)} by <b>${money(lead)}</b>. This takes part of that lead from their cash. Nobody else pays, and they stay in first place.</p>
      <div class="seg">${[25, 50, 75].map(f => `<button class="${cu === f ? 'on' : ''}" data-g="cu" data-v="${f}">${f}% of the lead · ${k$(amt(f))}</button>`).join('')}</div>${prev}` }
  function godHTML() { return `<section class="gmsec" style="--c:#141a22"><h2>God view</h2><p class="note">Only you see this.</p>
      <h3 class="gh">Coming up this year</h3>${V && V.upcoming.length ? `<div class="tl">${V.upcoming.map(u => { const swan = u.t.startsWith('BLACK SWAN'); return `<div class="tli ${swan ? 'swan' : ''}"><span class="q">Q${u.q}</span><div><b>${esc(u.t.replace('BLACK SWAN: ', swan ? '🦢 ' : ''))}</b><div class="fx">${Object.entries(u.e).map(([k, v]) => `<span class="${v > 0 ? 'up' : 'down'}" style="--c:${BY[k].c}">${BY[k].d} ${v > 0 ? '▲' : '▼'}${Math.abs(v)}%</span>`).join('') || '<span class="mut">No big moves</span>'}</div></div></div>` }).join('')}</div>` : '<p class="note">Nothing scheduled right now. Events show here during tips and the market.</p>'}
      <h3 class="gh">Everyone's secret tips</h3><div class="tipgrid">${V ? V.tips.map(p => `<div class="tipc" style="--c:${p.color}"><b>${esc(p.name)}</b>${p.known.map(t => `<div>${esc(t)}</div>`).join('') || '<div class="mut">No tips yet</div>'}</div>`).join('') : ''}</div></section>` }
  function analyticsHTML() { const hs = S.players.filter(p => !p.bot), flagged = hs.map(p => [p, needs(p)]).filter(x => x[1].length), T = k => hs.reduce((n, p) => n + ((stat(p.id) || {})[k] || 0), 0);
    const max = Math.max(1, ...S.players.map(p => val(S, p))), wars = S.deals.filter(d => d.bids).length, busy = biz.map(x => [x, count(S, x.s), cap(S, x.s)]).filter(x => x[1]).sort((a, b) => b[1] / b[2] - a[1] / a[2]).slice(0, 4);
    const tile = (n, l) => `<div class="tile"><b>${n}</b><span>${l}</span></div>`;
    return `<section class="gmsec" style="--c:#3b6cf6"><h2>Analytics</h2>
      <h3 class="gh">Who might need a hand</h3>${flagged.length ? flagged.map(([p, n]) => `<div class="help" style="--c:${p.color}"><b>${esc(p.name)}</b>${n.map(([t, why]) => `<div><span class="gchip bad">${t}</span> ${why}</div>`).join('')}</div>`).join('') : '<p class="note">Everyone looks engaged right now.</p>'}
      <h3 class="gh">How the room is playing</h3><div class="tiles">${tile(T('buys'), 'businesses bought')}${tile(T('bids'), 'winning outbids')}${tile(T('sells'), 'sold to the bank')}${tile(T('tips'), 'tips bought')}${tile(T('trades'), 'trades made')}${tile(wars, 'bidding wars this year')}</div>
      <h3 class="gh">Activity by player</h3><div style="overflow-x:auto"><table class="atab"><tr><th>Player</th><th>Taps<br><small>this yr / all</small></th><th>Bought</th><th>Outbid others</th><th>Got outbid</th><th>Sold</th><th>Tips</th><th>Trades</th><th>Last tap</th></tr>${hs.map(p => { const st = stat(p.id) || {}; return `<tr><td><i class="dot" style="background:${p.color}"></i>${esc(p.name)}</td><td>${st.ya || 0} / ${st.acts || 0}</td><td>${st.buys || 0}</td><td>${st.bids || 0}</td><td>${st.lost || 0}</td><td>${st.sells || 0}</td><td>${st.tips || 0}</td><td>${st.trades || 0}</td><td>${ago(st.idle)}</td></tr>` }).join('')}</table></div>
      <h3 class="gh">Net worth</h3>${ranked(S).map(p => `<div class="nwbar"><span>${esc(p.name)}${p.bot ? ' <small>cpu</small>' : ''}</span><div><i style="width:${Math.max(2, val(S, p) / max * 100)}%;background:${p.color}"></i></div><b>${money(val(S, p))}</b></div>`).join('')}
      ${busy.length ? `<h3 class="gh">Most crowded districts</h3>${busy.map(([x, n, c]) => `<div class="nwbar"><span>${x.d}</span><div><i style="width:${Math.min(100, n / c * 100)}%;background:${x.c}"></i></div><b>${n} / ${c}</b></div>`).join('')}` : ''}</section>` }

  function render() { if (!S) return; const body = $('gbody'); if (body.contains(document.activeElement) && ['SELECT', 'INPUT'].includes(document.activeElement.tagName)) return;
    const live = S.phase !== 'lobby' && S.phase !== 'over', mk = S.phase === 'market', r = ranked(S), lead = r[0], last = r.at(-1);
    const gp = $('gpause'); gp.hidden = !live; gp.textContent = S.paused ? '▶ Resume' : '⏸ Pause'; gp.className = S.paused ? 'sun' : '';
    $('gsub').textContent = `${S.paused ? 'PAUSED · ' : ''}${{ lobby: 'Lobby', tips: `Year ${S.year} · Tips and trades`, market: `Year ${S.year} · Market open`, year: `Year ${S.year} · Q${Math.max(1, S.q)}`, review: `Year ${S.year} · Results`, over: 'Game over' }[S.phase]} · City ${cityMood(S)}`;
    const nextLabel = { tips: 'Open the market', market: 'Close the market', year: 'Skip to results', review: S.year >= S.years ? 'Show final results' : 'Start next year' }[S.phase];
    const dis = live ? '' : 'disabled';
    const x = BY[sel];
    morph(body, `${S.phase !== 'lobby' ? playersHTML() : ''}${ctlHTML()}
    <section class="gmsec" style="--c:#3b6cf6"><h2>${S.phase === 'lobby' ? 'Game setup' : 'Game flow'}</h2>${S.phase === 'lobby' ? setupHTML() : S.phase === 'over' ? overHTML() : `<div class="seg"><button class="${S.paused ? 'sun' : ''}" data-g="pause">${S.paused ? 'Resume' : 'Pause'}</button><button data-g="next">${nextLabel}</button></div><div class="seg">${[[15, '+15s'], [30, '+30s'], [60, '+1 min']].map(([v, l]) => `<button data-g="time" data-v="${v}" ${['tips', 'market', 'review'].includes(S.phase) ? '' : 'disabled'}>${l}</button>`).join('')}</div>${flowExtras()}`}</section>

    ${moneyHTML()}

    <section class="gmsec" style="--c:#1fa35b"><h2>Central Bank</h2><p class="note">Easy money lifts prices and growth, real estate and tech most. Tight money raises running costs and cools the city.</p><div class="seg">${[-2, -1, 0, 1, 2].map(v => `<button class="${S.rate === v ? 'on' : ''}" data-g="rate" data-v="${v}">${STANCES[v].replace(' money', '')}</button>`).join('')}</div></section>

    <section class="gmsec" style="--c:#e64980"><h2>Scenarios</h2><p class="note">One tap reshapes the whole city.</p><div class="seg">${Object.entries(SCENARIOS).map(([k, sc]) => `<button data-g="scenario" data-k="${k}" ${dis}>${sc.n}</button>`).join('')}</div></section>

    <section class="gmsec" style="--c:#ffc93c"><h2>City Hall</h2><p class="note">Pick a district, then act on it. This hits everyone who owns there. To aim at one player, use One player above.</p><div class="dchips">${IND.filter(x => x.s !== 'BOND').map(x => `<button style="--c:${x.c}" class="${sel === x.s ? 'on' : ''}" data-g="sel" data-s="${x.s}">${x.d}${S.frozen && S.frozen[x.s] ? ' ❄' : ''}</button>`).join('')}</div>
      ${live ? `<p class="note" style="margin-top:8px"><b style="color:${x.c}">${x.d}</b>: ${heat(S, sel)[0]} (${Math.round(S.H[sel])}) · ${x.cap >= 99 ? 'no limit' : `${count(S, sel)} businesses, room for ${cap(S, sel)} · ${crowdLabel(S, sel)}`}</p>` : ''}
      <div class="seg">${x.cap < 99 ? `<button data-g="permits" ${dis}>Open new permits</button><button data-g="freeze" ${dis}>${S.frozen && S.frozen[sel] ? 'Lift the freeze' : 'Freeze building'}</button>` : ''}<button data-g="subsidy" ${dis}>Subsidy (+${GM_POW.subsidy[pow]}%)</button><button data-g="tax" ${dis}>Tax (−${GM_POW.tax[pow]}%)</button><button data-g="double" ${dis}>2× payday next quarter</button><button data-g="rumor" data-up="1" ${dis}>Rumor: boom coming</button><button data-g="rumor" data-up="0" ${dis}>Rumor: trouble coming</button></div><p class="note" style="margin:8px 0 0;font-weight:600">Subsidy and tax strength</p><div class="seg sm">${[[1, 'Small'], [2, 'Normal'], [3, 'Big']].map(([v, l]) => `<button class="${pow === v ? 'on' : ''}" data-g="pow" data-v="${v}">${l} · ${GM_POW.tax[v]}–${GM_POW.subsidy[v]}%</button>`).join('')}</div>${V && V.gmLog && V.gmLog.some(e => e.kind === 'district' && !e.undone) ? '<p class="note" style="margin:4px 0 0">Undo a subsidy or tax under One player → Your recent moves.</p>' : ''}</section>

    <section class="gmsec" style="--c:#ff7a45"><h2>Breaking news</h2><p class="note">Fires right now. The map moves and everyone sees it.</p><div class="gmrow"><select data-sel="ev">${EVENTS.map((e, i) => `<option value="${i}" ${ev === String(i) ? 'selected' : ''}>${esc(e.t)}</option>`).join('')}</select><button class="go" data-g="event" ${dis}>Fire</button></div>
      <p class="note" style="margin-top:12px"><b>Black Swan.</b> ${!V ? '' : V.swanYear && V.swanYear >= S.year ? `The game already has one planned in year ${V.swanYear}. ` : V.swanYear ? 'The planned one already hit. ' : 'No Black Swan is planned. '}Fire ${V && V.swanYear && V.swanYear >= S.year ? 'another' : 'one'} if the room gets cocky.</p><div class="seg">${SWANS.map((s, i) => `<button class="danger" data-g="swan" data-i="${i}" ${dis}>${esc(s.t.replace('BLACK SWAN: ', ''))}</button>`).join('')}</div></section>

    <section class="gmsec" style="--c:#c77700"><h2>Flash sale</h2><p class="note">Drops one business at 40% off with a big popup on the shared screen. First tap wins. Computer players react in a few seconds. If the market is closed, queue it and it drops 5 seconds after the market opens.</p><div class="gmrow"><select data-sel="flash"><option value="any">Any district</option>${biz.map(x => `<option value="${x.s}" ${flashS === x.s ? 'selected' : ''}>${x.d}</option>`).join('')}</select><button class="sun" data-g="flash" ${mk || (live && !(V && V.flashQ)) ? '' : 'disabled'}>${mk ? 'Drop it now' : V && V.flashQ ? '✓ Queued for the market' : live ? 'Queue for the next market' : 'During the game'}</button></div></section>

    <section class="gmsec" style="--c:#7950f2"><h2>Twists</h2><div class="seg"><button data-g="audit" ${dis}>Audit the leader${live && lead ? ` (${esc(lead.name)})` : ''}</button><button data-g="windfall" ${dis}>Windfall to last place${live && last ? ` (${esc(last.name)})` : ''}</button></div>${catchHTML()}</section>

    <section class="gmsec" style="--c:#868e96"><h2>Difficulty dials</h2>${Object.entries(DIALS).map(([k, d]) => `<p class="note" style="margin:10px 0 0;font-weight:600">${d.n}</p><div class="seg">${d.o.map(([v, l]) => `<button class="${S[k] === v ? 'on' : ''}" data-g="dial" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`).join('')}</section>

    ${godHTML()}

    <section class="gmsec" style="--c:#20c997"><details><summary style="font:700 16px Sora,sans-serif;cursor:pointer">Use these controls on your phone</summary><p class="note">Scan this with your phone camera. It opens these controls already signed in. Keep this window off the shared screen.</p><div class="qr" style="max-width:220px;background:#fff;padding:8px;border-radius:12px">${phoneQR}</div><p class="note">Or on your phone: open the site, go to Host controls, and enter game <b>${esc(code)}</b> with PIN <b>${esc(pin)}</b>.</p></details></section>
    ${S.phase !== 'lobby' ? analyticsHTML() : ''}`) }

  app.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; const g = b.dataset.g;
    if (g === 'sel') { sel = b.dataset.s; render(); return }
    if (g === 'who') { if (who !== b.dataset.p) pend = null; who = b.dataset.p; render(); if (b.dataset.jump) $('pctl')?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return }
    if (g === 'why') { why[b.dataset.k] = b.dataset.v; render(); return }
    if (g === 'pub') { pub = b.dataset.v === '1'; render(); return }
    if (g === 'pow') { pow = +b.dataset.v; render(); return }
    if (g === 'pcancel') { pend = null; render(); return }
    if (g === 'cu') { cu = +b.dataset.v; render(); return }
    if (g === 'cucancel') { cu = null; render(); return }
    if (g === 'catchup') { if (!cu) return; act({ t: 'catchup', v: cu }); cu = null; render(); return }
    if (g === 'pick') { let v = +b.dataset.v; if (b.dataset.in) { const inp = $(b.dataset.in), n = Math.round(+(inp && inp.value.trim()) / 100) * 100; if (!(n > 0)) { toast('Type an amount first'); return } v = b.dataset.side === 'take' ? -n : n; inp.value = ''; inp.blur() } pend = { v }; render(); return }
    if (g === 'pcash') { if (!pend || !who) return; act({ t: 'pcash', p: who, v: pend.v, why: why[pend.v < 0 ? 'take' : 'give'], pub }); pend = null; render(); return }
    if (g === 'pbiz') { act({ t: 'pbiz', p: who, o: b.dataset.o, m: b.dataset.m, pub }); return }
    if (g === 'undo') { act({ t: 'undo', k: b.dataset.k }); return }
    const a = { t: g }; if (b.dataset.v != null) a.v = b.dataset.v;
    if (b.dataset.in) { const inp = $(b.dataset.in), v = inp && inp.value.trim(); if (!v || !(+v >= 0)) { toast('Type an amount first'); return } a.v = v; inp.value = ''; inp.blur() } if (b.dataset.k) a.k = b.dataset.k; if (b.dataset.i) a.i = b.dataset.i;
    if (['permits', 'freeze', 'subsidy', 'tax', 'double', 'rumor'].includes(g)) a.s = sel; if (g === 'rumor') a.up = b.dataset.up === '1';
    if (g === 'subsidy' || g === 'tax') a.v = pow; if (g === 'event') a.i = ev; if (g === 'flash') a.s = flashS;
    act(a) });
  app.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('.gmrow input')) { e.preventDefault(); e.target.nextElementSibling.click() } });
  app.addEventListener('change', e => { const s = e.target.closest('[data-sel]'); if (!s) return; if (s.dataset.sel === 'ev') ev = s.value; else flashS = s.value; s.blur() });
  setInterval(() => { const t = $('gtime'); if (t) t.textContent = clock() }, 250);
  if (!pin) { bad = true; askPin(''); return }
  net = await connect(code, m => { if (!m || bad) return;
    if (m.t === 'state' && m.code === code) { if (m.next) { if (!bad) { bad = true; sessionStorage.setItem('nh-gm-pin', pin); toast('Moving to game ' + m.next + '…'); setTimeout(() => go({ gm: m.next }), 600) } return } if (S && (m.lease || 0) < (S.lease || 0)) return; S = m; deadline = Date.now() + m.left * 1000; render() }
    else if (m.t === 'gm' && m.code === code) { if (V && (m.lease || 0) < (V.lease || 0)) return; V = m; vAt = Date.now(); render() }
    else if (m.t === 'gmAck' && m.to === id) { if (m.bad) { bad = true; askPin(pin ? 'That PIN is not right for this game.' : ''); return } toast((m.ok ? '✓ ' : '✕ ') + m.t2) } });
  function askPin(msg) {
    $('gsub').textContent = 'Enter the PIN';
    $('gbody').innerHTML = `<form class="panel" id="pinForm" style="margin:16px"><h2>Host controls PIN</h2>${msg ? `<p class="note down">${esc(msg)}</p>` : ''}<p class="note">On the laptop running the big screen, press <b>Host controls</b>. The PIN is at the bottom of that window, under "Use these controls on your phone".</p><label class="field">PIN<input class="codein" id="pinIn" maxlength="4" inputmode="numeric" autocomplete="off" required></label><div class="btns"><button class="go big" style="width:100%">Open the controls</button></div></form>`;
    $('pinIn').focus();
    $('pinForm').addEventListener('submit', e => { e.preventDefault(); const v = $('pinIn').value.trim(); if (!v) return; sessionStorage.setItem('nh-gm-pin', v); location.hash = ''; location.reload() }) }
  const hello = () => net.send({ t: 'gmHello', id, pin });
  hello(); setInterval(hello, 4000);
}
