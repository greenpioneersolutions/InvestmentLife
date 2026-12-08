// The hub: one place to join any game by its code, and the shelf of games to host.
import { GAMES } from '../games/registry.js';
import { connect, mode } from '../shared/net.js';
import { esc, cleanCode } from '../shared/util.js';

const q = new URLSearchParams(location.search);
const local = mode() === 'local' && q.has('local');
const L = local ? '?local' : '';
const $ = id => document.getElementById(id);
const F = { hybrid: 'Hybrid', remote: 'Remote', room: 'In the room' };

$('app').innerHTML = `${mode() === 'local' ? '<div class="kbanner">Local test mode: only tabs in this browser can join.</div>' : ''}
<section class="hb-hero">
  <div><h1>Team Games</h1><p class="hb-lead">Party games for the team. One screen everyone can see, and everyone plays on their phone. Works in the room, on Zoom, or both.</p>
    <ol class="hb-how"><li><b>Host:</b> pick a game below on the laptop you're sharing, and press <b>Host a new game</b>.</li><li><b>Everyone else:</b> scan the QR code, or type the 4 letter code here.</li></ol></div>
  <form class="hb-join" id="joinForm"><h2>Join a game</h2>
    <label class="kfield">Game code<input class="kcode" id="code" maxlength="4" autocomplete="off" autocapitalize="characters" required></label>
    <label class="kfield">Your name<input id="name" maxlength="16" autocomplete="nickname" required></label>
    <button class="go big wide" id="joinBtn">Join</button><p class="note" id="joinMsg" aria-live="polite"></p></form>
</section>
<div class="hb-plans"><div class="hb-plan"><b>Hybrid team?</b><span>Defuse the Deploy as a 10 minute warm-up, then Runway as the main event.</span></div><div class="hb-plan"><b>Fully remote?</b><span>Two rounds of Insider Threat, then a best of three of Merge Conflict.</span></div><div class="hb-plan"><b>Got 30 minutes?</b><span>Investment Life. Everyone plays at once and nobody waits for a turn.</span></div></div>
<div class="hb-filters" role="group" aria-label="Filter by format"><button class="on" data-f="all">All games</button><button data-f="hybrid">Hybrid</button><button data-f="remote">Fully remote</button><button data-f="room">Everyone in the room</button></div>
<div class="hb-shelf" id="shelf">${GAMES.map(g => `<article class="hb-box" data-fmt="${g.fmt.join(' ')}" style="--c:${g.c};--a:${g.a};--bi:${g.ink || '#fff'}">
  <a class="hb-art" href="games/${g.id}/${L}"><h2>${esc(g.n)}</h2><p>${esc(g.t)}</p><div class="hb-chips">${g.fmt.map(f => `<span>${F[f]}</span>`).join('')}<span>${esc(g.who)} players</span><span>${esc(g.time)}</span></div></a>
  <div class="hb-info"><p>${esc(g.why)}</p><p class="note">${g.ins === 'Custom' ? 'Original game made for this team' : 'Our take on classic ' + esc(g.ins)}</p>
    <div class="hb-acts"><a class="hb-go" href="games/${g.id}/${L}">Play</a>${g.demo === false ? '' : `<a class="hb-demo" href="games/${g.id}/demo.html">Solo demo</a>`}</div></div></article>`).join('')}</div>
<div class="hb-plank" aria-hidden="true"></div>
<p class="hb-foot">Every game runs on the same kit: the big screen runs the game, phones only see their own secrets, and a host can refresh or move computers mid-game. <a href="https://github.com/greenpioneersolutions/InvestmentLife/blob/main/docs/game-kit.md">Add a game</a>.</p>`;

document.querySelectorAll('[data-f]').forEach(b => b.addEventListener('click', () => { const f = b.dataset.f; document.querySelectorAll('[data-f]').forEach(x => x.classList.toggle('on', x === b)); document.querySelectorAll('.hb-box').forEach(x => x.hidden = f !== 'all' && !x.dataset.fmt.split(' ').includes(f)) }));

// ---- Join by code: ask the room which game it is, then go there.
$('name').value = localStorage.getItem('nh-name') || '';
const pre = cleanCode(q.get('code')); if (pre) $('code').value = pre;
$('joinForm').addEventListener('submit', async e => {
  e.preventDefault();
  const code = cleanCode($('code').value), name = $('name').value.trim();
  if (code.length !== 4) { $('joinMsg').textContent = 'The code is 4 letters.'; return }
  if (!name) return;
  localStorage.setItem('nh-name', name);
  $('joinBtn').disabled = true; $('joinMsg').textContent = `Looking for game ${code}…`;
  const found = await findGame(code);
  if (found) { location.href = `games/${found}/?play=${code}${local ? '&local' : ''}`; return }
  $('joinBtn').disabled = false;
  $('joinMsg').textContent = `No game is running with code ${code} right now. Check the code on the big screen, and make sure the host has the game open.`;
});
async function findGame(code) {
  const nets = [];
  const result = await new Promise(async res => {
    const t = setTimeout(() => res(null), 7000);
    const done = g => { clearTimeout(t); res(g) };
    // Kit games answer on tg-CODE; Investment Life broadcasts its state on neoharbor-CODE several times a second.
    const kit = await connect('tg-' + code, m => { if (m && m.t === 's' && m.code === code && m.g) done(m.g) }).catch(() => null);
    if (kit) { nets.push(kit); kit.send({ t: 'who' }); setTimeout(() => kit.send({ t: 'who' }), 2000) }
    const il = await connect('neoharbor-' + code, m => { if (m && (m.t === 'state' || m.t === 'gm') && (!m.code || m.code === code)) done('investment-life') }).catch(() => null);
    if (il) nets.push(il);
  });
  nets.forEach(n => { try { n.close() } catch (e) { } });
  return result;
}
$(pre ? 'name' : 'code').focus();
