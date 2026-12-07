import { mode, dbOn, gameExists } from './net.js';
import { esc } from './engine.js';

const q = new URLSearchParams(location.search);
const app = document.getElementById('app');
export const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export function toast(t) { const el = document.createElement('div'); el.textContent = t; const box = document.getElementById('toasts'); box.prepend(el); while (box.children.length > 3) box.lastChild.remove(); setTimeout(() => el.remove(), 4200) }
export function confetti() { const cols = ['#ffc93c', '#1fa35b', '#3b6cf6', '#e64980', '#20c997', '#f08c00']; document.getElementById('conf').innerHTML = Array.from({ length: 80 }, () => `<i style="left:${Math.random() * 100}%;background:${cols[Math.floor(Math.random() * 6)]};animation-delay:${Math.random() * .8}s"></i>`).join(''); setTimeout(() => document.getElementById('conf').innerHTML = '', 3600) }
export const localNote = () => mode() === 'local' ? `<div class="banner">Local test mode: this only connects tabs in this browser. Add your Supabase keys in config.js to play across phones.</div>` : '';
export function pid() { if (q.get('pid')) return q.get('pid'); let id = localStorage.getItem('nh-pid'); if (!id) { id = 'p' + Math.random().toString(36).slice(2, 10); localStorage.setItem('nh-pid', id) } return id }
export function go(params) { const u = new URL(location.href); u.search = ''; for (const k in params) u.searchParams.set(k, params[k]); if (mode() === 'local' && q.has('local')) u.searchParams.set('local', ''); location.href = u.toString().replace(/=(&|$)/g, '$1') }

function landing() {
  const code = (q.get('join') || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
  const name = localStorage.getItem('nh-name') || '';
  app.innerHTML = `${localNote()}<main class="land">
    <section class="hero"><p class="mut" style="color:#9fc6ce;margin:0;font-weight:600">Team Games</p><h1>Investment <span>Life</span></h1><p style="font-size:18px;max-width:60ch">Buy businesses in the future city of Neo Harbor. Read the city, avoid the crowd and grow the most money in five years. One big screen, everyone plays on their phone.</p></section>
    <div class="two">
      <form class="panel" id="joinForm"><h2>Join a game</h2><p class="note">Use the 4 letter code on the big screen.</p>
        <label class="field">Game code<input class="codein" id="code" maxlength="4" autocomplete="off" autocapitalize="characters" value="${esc(code)}" required></label>
        <label class="field">Your name<input id="name" maxlength="14" autocomplete="nickname" value="${esc(name)}" required></label>
        <div class="btns"><button class="go big" style="width:100%">Join</button></div></form>
      ${code ? '' : `<section class="panel"><h2>Host on the big screen</h2><p class="note">Open this on the laptop connected to the TV and share that screen in Zoom. Players join with the code it shows.</p><div class="btns"><button class="sun big" id="hostBtn" type="button">Host a new game</button></div>${resumeHTML()}${dbOn() ? `<details class="note" style="margin-top:12px"><summary>Resume a game from another computer</summary><form id="moveForm"><p>Enter the game code and its host PIN. The PIN is in Host controls on the screen that was running it.</p><div class="opts"><label class="field">Game code<input class="codein" id="mvcode" maxlength="4" autocomplete="off" autocapitalize="characters" required></label><label class="field">Host PIN<input class="codein" id="mvpin" maxlength="4" inputmode="numeric" autocomplete="off" required></label></div><div class="btns"><button class="go" style="width:100%">Resume here</button></div></form></details>` : ''}</section>`}
    </div>${code ? '' : `<form class="panel" id="gmForm" style="margin-top:16px"><h2>Host controls</h2><p class="note">For the host. Start the game, pause it and pull the levers: the central bank, City Hall, breaking news and flash sales. Easiest: press <b>Host controls</b> on the big screen. To use your phone, scan the QR code in that window, or enter the code and PIN shown there.</p><div class="opts"><label class="field">Game code<input class="codein" id="gmcode" maxlength="4" autocomplete="off" autocapitalize="characters" required></label><label class="field">PIN<input class="codein" id="gmpin" maxlength="4" inputmode="numeric" autocomplete="off" required></label></div><div class="btns"><button class="go big" style="width:100%">Open the remote</button></div></form>`}</main>`;
  document.getElementById(code ? 'name' : 'code').focus();
  document.getElementById('joinForm').addEventListener('submit', e => { e.preventDefault(); const c = document.getElementById('code').value.toUpperCase().replace(/[^A-Z]/g, ''), n = document.getElementById('name').value.trim(); if (c.length !== 4 || !n) return; localStorage.setItem('nh-name', n); go({ play: c }) });
  const gf = document.getElementById('gmForm'); if (gf) gf.addEventListener('submit', e => { e.preventDefault(); const c = document.getElementById('gmcode').value.toUpperCase().replace(/[^A-Z]/g, ''), pn = document.getElementById('gmpin').value.trim(); if (c.length !== 4 || !pn) return; sessionStorage.setItem('nh-gm-pin', pn); go({ gm: c }) });
  // Skip codes that a recent saved game is still using.
  const hb = document.getElementById('hostBtn'); if (hb) hb.addEventListener('click', async () => { hb.disabled = true; let c = newCode(); for (let i = 0; i < 5 && dbOn(); i++) { if (!await gameExists(c, 2500).catch(() => false)) break; c = newCode() } go({ host: c }) });
  const mf = document.getElementById('moveForm'); if (mf) mf.addEventListener('submit', e => { e.preventDefault(); const c = document.getElementById('mvcode').value.toUpperCase().replace(/[^A-Z]/g, ''), pn = document.getElementById('mvpin').value.trim(); if (c.length !== 4 || !pn) return; sessionStorage.setItem('nh-host-pin-' + c, pn); go({ host: c }) });
  const rb = document.getElementById('resumeBtn'); if (rb) rb.addEventListener('click', () => go({ host: rb.dataset.code }));
}
// The host controls PIN, in order: a phone QR link (#pin=...), this browser hosting the game, a PIN typed in, the URL.
function gmPin(code) {
  const h = new URLSearchParams(location.hash.slice(1)).get('pin');
  if (h) { sessionStorage.setItem('nh-gm-pin', h); history.replaceState(null, '', location.pathname + location.search); return h }
  try { const s = JSON.parse(localStorage.getItem('nh-host') || 'null'); if (s && s.G && s.G.code === code && s.G.gmPin) return s.G.gmPin } catch (e) { }
  return sessionStorage.getItem('nh-gm-pin') || q.get('pin') || '';
}
function resumeHTML() { try { const s = JSON.parse(localStorage.getItem('nh-host') || 'null'); if (s && s.G && s.G.phase !== 'over' && Date.now() - s.at < 6 * 3600e3) return `<p class="note" style="margin-top:12px">You have a game in progress.</p><button id="resumeBtn" data-code="${esc(s.G.code)}" type="button">Resume game ${esc(s.G.code)}</button>` } catch (e) { } return '' }

if (q.get('host')) import('./host.js').then(m => m.runHost(app, q.get('host').toUpperCase()));
else if (q.get('gm')) import('./gm.js').then(m => m.runGM(app, q.get('gm').toUpperCase(), gmPin(q.get('gm').toUpperCase())));
else if (q.get('play')) import('./player.js').then(m => m.runPlayer(app, q.get('play').toUpperCase(), q.get('name') || localStorage.getItem('nh-name') || ''));
else landing();
