// Realtime transport for every game: Supabase Realtime broadcast when configured,
// BroadcastChannel (tabs in one browser) for local testing with ?local.
export function mode() {
  const c = window.NH_CONFIG || {}, q = new URLSearchParams(location.search);
  return q.has('local') || !c.SUPABASE_URL || !c.SUPABASE_ANON_KEY || !window.supabase ? 'local' : 'supabase';
}
export const dbOn = () => mode() === 'supabase';

let client = null;
function sb(worker) {
  if (!client) { const c = window.NH_CONFIG; client = window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY, { realtime: { params: { eventsPerSecond: 20 }, worker: !!worker } }) }
  return client;
}

// opts.worker keeps the realtime heartbeat in a Web Worker so a hidden host tab isn't dropped.
export async function connect(room, onMessage, onStatus = () => { }, opts = {}) {
  if (mode() === 'local') {
    const bc = new BroadcastChannel(room);
    bc.onmessage = e => onMessage(e.data);
    onStatus('live');
    return { send: m => bc.postMessage(m), close: () => bc.close(), mode: 'local' };
  }
  const client = sb(opts.worker);
  const ch = client.channel(room, { config: { broadcast: { self: false } } });
  ch.on('broadcast', { event: 'm' }, ({ payload }) => onMessage(payload));
  await new Promise(res => {
    let done = false;
    ch.subscribe(s => {
      if (s === 'SUBSCRIBED') { onStatus('live'); if (!done) { done = true; res() } }
      else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') onStatus('reconnecting');
    });
    setTimeout(() => { if (!done) { done = true; res() } }, 8000);
  });
  return { send: m => ch.send({ type: 'broadcast', event: 'm', payload: m }), close: () => client.removeChannel(ch), mode: 'supabase' };
}

// ---- Backups in Supabase. These use the same locked table and PIN-checked functions as Investment Life
// (supabase/migrations), so room codes never clash across games. The game never waits on them. ----
async function rpc(fn, args, { keepalive = false, ms = 6000 } = {}) {
  const c = window.NH_CONFIG, ctl = keepalive ? null : new AbortController(), t = ctl && setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${c.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive, signal: ctl && ctl.signal, headers: { apikey: c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error(fn + ' ' + r.status);
    return await r.json();
  } finally { if (t) clearTimeout(t) }
}
// 'ok' | 'stale' | 'denied'
export const saveRoom = (code, pin, R, lease, keepalive) => rpc('save_game', { p_code: code, p_pin: String(pin), p_state: R, p_lease: lease }, { keepalive });
// { state, lease, seq, age_ms } or null
export const loadRoom = (code, pin, ms) => rpc('load_game', { p_code: code, p_pin: String(pin) }, { ms });
export const roomExists = (code, ms) => rpc('game_exists', { p_code: code }, { ms });
