import { IND, BY, EVENTS, SWANS, STANCES, SCENARIOS, DIALS, val, money, esc, ranked, heat, cityMood, crowdLabel, count, cap } from './engine.js';
import { connect, mode } from './net.js';
import { toast, localNote, go } from './app.js';
import { morph } from './dom.js';
import qrcode from './vendor/qrcode.mjs';

export async function runGM(app, code, pin) {
  const id = 'gm-' + Math.random().toString(36).slice(2, 8);
  let S = null, V = null, sel = 'TECH', ev = '0', flashS = 'any', deadline = 0, net, bad = false;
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
  function setupHTML() { const hs = S.players.filter(p => !p.bot), fill = Math.min(5, Math.max(0, 6 - hs.length)), nb = S.bots === 'fill' ? fill : +S.bots;
    return `<p class="note">${hs.length ? `${hs.length} player${hs.length === 1 ? '' : 's'} in the lobby: ${hs.map(p => `<b style="color:${p.color}">${esc(p.name)}</b>`).join(', ')}` : 'Waiting for the first player to join.'}</p>
      <p class="note" style="margin:10px 0 0;font-weight:600">Pace</p><div class="seg">${['quick', 'normal', 'relaxed'].map(k => opt('pace', k, PACE_N[k])).join('')}</div>
      <p class="note" style="margin:10px 0 0;font-weight:600">Computer players</p><div class="seg">${[0, 1, 2, 3, 4, 5].map(n => opt('bots', n, n ? n : 'None')).join('')}${opt('bots', 'fill', 'Fill to 6')}</div>
      <p class="note" style="margin:4px 0 0">${nb ? `${nb} computer player${nb > 1 ? 's' : ''} will join when you start.` : 'No computer players.'}</p>
      <p class="note" style="margin:10px 0 0;font-weight:600">Years</p><div class="seg">${[3, 4, 5].map(n => opt('years', n, n)).join('')}</div>
      <div class="seg" style="margin-top:12px"><button class="sun" data-g="start" ${hs.length ? '' : 'disabled'}>Start the game</button></div>` }

  function render() { if (!S) return; const body = $('gbody'); if (body.contains(document.activeElement) && document.activeElement.tagName === 'SELECT') return;
    const live = S.phase !== 'lobby' && S.phase !== 'over', mk = S.phase === 'market', r = ranked(S), lead = r[0], last = r.at(-1);
    const gp = $('gpause'); gp.hidden = !live; gp.textContent = S.paused ? '▶ Resume' : '⏸ Pause'; gp.className = S.paused ? 'sun' : '';
    $('gsub').textContent = `${S.paused ? 'PAUSED · ' : ''}${{ lobby: 'Lobby', tips: `Year ${S.year} · Tips and trades`, market: `Year ${S.year} · Market open`, year: `Year ${S.year} · Q${Math.max(1, S.q)}`, review: `Year ${S.year} · Results`, over: 'Game over' }[S.phase]} · City ${cityMood(S)}`;
    const nextLabel = { tips: 'Open the market', market: 'Close the market', year: 'Skip to results', review: 'Start next year' }[S.phase];
    const dis = live ? '' : 'disabled';
    const x = BY[sel];
    morph(body, `
    <section class="gmsec" style="--c:#3b6cf6"><h2>${S.phase === 'lobby' ? 'Game setup' : 'Game flow'}</h2>${S.phase === 'lobby' ? setupHTML() : S.phase === 'over' ? '<p class="note">Game over. Start another round and everyone on their phones comes along on their own.</p><div class="seg"><button class="sun" data-g="again">Play again with the same players</button><button data-g="newcode">New game code</button></div><p class="note" style="margin-top:6px">Same players keeps this code. New game code moves the big screen, these controls and every phone to a fresh code.</p>' : `<div class="seg"><button class="${S.paused ? 'sun' : ''}" data-g="pause">${S.paused ? 'Resume' : 'Pause'}</button><button data-g="next">${nextLabel}</button><button data-g="time" ${['tips', 'market', 'review'].includes(S.phase) ? '' : 'disabled'}>+15 seconds</button></div>`}</section>

    <section class="gmsec" style="--c:#1fa35b"><h2>Central Bank</h2><p class="note">Easy money lifts prices and growth, real estate and tech most. Tight money raises running costs and cools the city.</p><div class="seg">${[-2, -1, 0, 1, 2].map(v => `<button class="${S.rate === v ? 'on' : ''}" data-g="rate" data-v="${v}">${STANCES[v].replace(' money', '')}</button>`).join('')}</div></section>

    <section class="gmsec" style="--c:#e64980"><h2>Scenarios</h2><p class="note">One tap reshapes the whole city.</p><div class="seg">${Object.entries(SCENARIOS).map(([k, sc]) => `<button data-g="scenario" data-k="${k}" ${dis}>${sc.n}</button>`).join('')}</div></section>

    <section class="gmsec" style="--c:#ffc93c"><h2>City Hall</h2><p class="note">Pick a district, then act on it.</p><div class="dchips">${IND.filter(x => x.s !== 'BOND').map(x => `<button style="--c:${x.c}" class="${sel === x.s ? 'on' : ''}" data-g="sel" data-s="${x.s}">${x.d}${S.frozen && S.frozen[x.s] ? ' ❄' : ''}</button>`).join('')}</div>
      ${live ? `<p class="note" style="margin-top:8px"><b style="color:${x.c}">${x.d}</b>: ${heat(S, sel)[0]} (${Math.round(S.H[sel])}) · ${x.cap >= 99 ? 'no limit' : `${count(S, sel)} businesses, room for ${cap(S, sel)} · ${crowdLabel(S, sel)}`}</p>` : ''}
      <div class="seg">${x.cap < 99 ? `<button data-g="permits" ${dis}>Open new permits</button><button data-g="freeze" ${dis}>${S.frozen && S.frozen[sel] ? 'Lift the freeze' : 'Freeze building'}</button>` : ''}<button data-g="subsidy" ${dis}>Subsidy (boost)</button><button data-g="tax" ${dis}>New tax (hit)</button><button data-g="double" ${dis}>2× payday next quarter</button><button data-g="rumor" data-up="1" ${dis}>Rumor: boom coming</button><button data-g="rumor" data-up="0" ${dis}>Rumor: trouble coming</button></div></section>

    <section class="gmsec" style="--c:#ff7a45"><h2>Breaking news</h2><p class="note">Fires right now. The map moves and everyone sees it.</p><div class="gmrow"><select data-sel="ev">${EVENTS.map((e, i) => `<option value="${i}" ${ev === String(i) ? 'selected' : ''}>${esc(e.t)}</option>`).join('')}</select><button class="go" data-g="event" ${dis}>Fire</button></div>
      <p class="note" style="margin-top:12px"><b>Black Swan.</b> The game already has one planned in year ${V ? V.swanYear : '?'}. Fire another if the room gets cocky.</p><div class="seg">${SWANS.map((s, i) => `<button class="danger" data-g="swan" data-i="${i}" ${dis}>${esc(s.t.replace('BLACK SWAN: ', ''))}</button>`).join('')}</div></section>

    <section class="gmsec" style="--c:#c77700"><h2>Flash sale</h2><p class="note">Drops one business at 40% off while the market is open. First tap wins. Computer players react in a few seconds.</p><div class="gmrow"><select data-sel="flash"><option value="any">Any district</option>${biz.map(x => `<option value="${x.s}" ${flashS === x.s ? 'selected' : ''}>${x.d}</option>`).join('')}</select><button class="sun" data-g="flash" ${mk ? '' : 'disabled'}>${mk ? 'Drop it' : 'Market is closed'}</button></div></section>

    <section class="gmsec" style="--c:#7950f2"><h2>Twists</h2><div class="seg"><button data-g="audit" ${dis}>Audit the leader${live && lead ? ` (${esc(lead.name)})` : ''}</button><button data-g="windfall" ${dis}>Windfall to last place${live && last ? ` (${esc(last.name)})` : ''}</button></div></section>

    <section class="gmsec" style="--c:#868e96"><h2>Difficulty dials</h2>${Object.entries(DIALS).map(([k, d]) => `<p class="note" style="margin:10px 0 0;font-weight:600">${d.n}</p><div class="seg">${d.o.map(([v, l]) => `<button class="${S[k] === v ? 'on' : ''}" data-g="dial" data-k="${k}" data-v="${v}">${l}</button>`).join('')}</div>`).join('')}</section>

    <section class="gmsec" style="--c:#141a22"><h2>God view</h2><p class="note">Only you see this.</p>
      <p style="font-weight:600;margin:10px 0 0">Coming up this year</p><div class="god">${V && V.upcoming.length ? V.upcoming.map(u => `<div><b>Q${u.q}:</b> ${esc(u.t)}<br><small>${Object.entries(u.e).map(([k, v]) => `${BY[k].d} ${v > 0 ? '+' : ''}${v}%`).join(' · ') || 'No big moves'}</small></div>`).join('') : '<div class="note">Nothing scheduled right now.</div>'}</div>
      <p style="font-weight:600;margin:12px 0 0">Everyone's secret tips</p><div class="god">${V ? V.tips.map(p => `<div><b style="color:${p.color}">${esc(p.name)}</b><br><small>${p.known.map(esc).join('<br>') || 'No tips yet'}</small></div>`).join('') : ''}</div>
      <p style="font-weight:600;margin:12px 0 0">Standings</p><div class="god">${r.map((p, i) => `<div><b>${i + 1}. ${esc(p.name)}</b>${p.bot ? ' <small>cpu</small>' : ''} · ${money(val(S, p))} <small>· cash ${money(p.cash)} · ${p.opps.map(o => BY[o.s].d).join(', ') || 'owns nothing'}</small></div>`).join('')}</div></section>

    <section class="gmsec" style="--c:#20c997"><details><summary style="font:700 16px Sora,sans-serif;cursor:pointer">Use these controls on your phone</summary><p class="note">Scan this with your phone camera. It opens these controls already signed in. Keep this window off the shared screen.</p><div class="qr" style="max-width:220px;background:#fff;padding:8px;border-radius:12px">${phoneQR}</div><p class="note">Or on your phone: open the site, go to Host controls, and enter game <b>${esc(code)}</b> with PIN <b>${esc(pin)}</b>.</p></details></section>`) }

  app.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b || b.disabled) return; const g = b.dataset.g;
    if (g === 'sel') { sel = b.dataset.s; render(); return }
    const a = { t: g }; if (b.dataset.v != null) a.v = b.dataset.v; if (b.dataset.k) a.k = b.dataset.k; if (b.dataset.i) a.i = b.dataset.i;
    if (['permits', 'freeze', 'subsidy', 'tax', 'double', 'rumor'].includes(g)) a.s = sel; if (g === 'rumor') a.up = b.dataset.up === '1';
    if (g === 'event') a.i = ev; if (g === 'flash') a.s = flashS;
    act(a) });
  app.addEventListener('change', e => { const s = e.target.closest('[data-sel]'); if (!s) return; if (s.dataset.sel === 'ev') ev = s.value; else flashS = s.value; s.blur() });
  setInterval(() => { const t = $('gtime'); if (t) t.textContent = clock() }, 250);
  if (!pin) { bad = true; askPin(''); return }
  net = await connect(code, m => { if (!m || bad) return;
    if (m.t === 'state' && m.code === code) { if (m.next) { if (!bad) { bad = true; sessionStorage.setItem('nh-gm-pin', pin); toast('Moving to game ' + m.next + '…'); setTimeout(() => go({ gm: m.next }), 600) } return } S = m; deadline = Date.now() + m.left * 1000; render() }
    else if (m.t === 'gm' && m.code === code) { V = m; render() }
    else if (m.t === 'gmAck' && m.to === id) { if (m.bad) { bad = true; askPin(pin ? 'That PIN is not right for this game.' : ''); return } toast((m.ok ? '✓ ' : '✕ ') + m.t2) } });
  function askPin(msg) {
    $('gsub').textContent = 'Enter the PIN';
    $('gbody').innerHTML = `<form class="panel" id="pinForm" style="margin:16px"><h2>Host controls PIN</h2>${msg ? `<p class="note down">${esc(msg)}</p>` : ''}<p class="note">On the laptop running the big screen, press <b>Host controls</b>. The PIN is at the bottom of that window, under "Use these controls on your phone".</p><label class="field">PIN<input class="codein" id="pinIn" maxlength="4" inputmode="numeric" autocomplete="off" required></label><div class="btns"><button class="go big" style="width:100%">Open the controls</button></div></form>`;
    $('pinIn').focus();
    $('pinForm').addEventListener('submit', e => { e.preventDefault(); const v = $('pinIn').value.trim(); if (!v) return; sessionStorage.setItem('nh-gm-pin', v); location.hash = ''; location.reload() }) }
  const hello = () => net.send({ t: 'gmHello', id, pin });
  hello(); setInterval(hello, 4000);
}
