// One small transport: Supabase Realtime broadcast when configured, BroadcastChannel for local testing.
export function mode() {
  const c = window.NH_CONFIG || {}, q = new URLSearchParams(location.search);
  return q.has('local') || !c.SUPABASE_URL || !c.SUPABASE_ANON_KEY ? 'local' : 'supabase';
}
// opts.worker: keep the realtime heartbeat in a Web Worker, so a hidden host tab doesn't get dropped.
export async function connect(code, onMessage, onStatus = () => {}, opts = {}) {
  const room = 'neoharbor-' + code.toUpperCase();
  if (mode() === 'local') {
    const bc = new BroadcastChannel(room);
    bc.onmessage = e => onMessage(e.data);
    onStatus('live');
    return { send: m => bc.postMessage(m), close: () => bc.close(), mode: 'local' };
  }
  const c = window.NH_CONFIG;
  const sb = window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY, { realtime: { params: { eventsPerSecond: 20 }, worker: !!opts.worker } });
  let ch;
  const join = () => new Promise(res => {
    ch = sb.channel(room, { config: { broadcast: { self: false } } });
    ch.on('broadcast', { event: 'm' }, ({ payload }) => onMessage(payload));
    ch.subscribe(s => {
      if (s === 'SUBSCRIBED') { onStatus('live'); res() }
      else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') { onStatus('reconnecting') }
    });
  });
  await join();
  return { send: m => ch.send({ type: 'broadcast', event: 'm', payload: m }), close: () => sb.removeChannel(ch), mode: 'supabase' };
}

// ---- Game saves in Supabase (see supabase/migrations). Off the hot path: the game never waits on these. ----
export const dbOn = () => mode() === 'supabase';
async function rpc(fn, args, { keepalive = false, ms = 6000 } = {}) {
  const c = window.NH_CONFIG, ctl = keepalive ? null : new AbortController(), t = ctl && setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(`${c.SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: 'POST', keepalive, signal: ctl && ctl.signal, headers: { apikey: c.SUPABASE_ANON_KEY, 'Content-Type': 'application/json' }, body: JSON.stringify(args) });
    if (!r.ok) throw new Error(fn + ' ' + r.status);
    return await r.json();
  } finally { if (t) clearTimeout(t) }
}
// 'ok' | 'stale' (a newer host screen took over) | 'denied' (wrong PIN)
export const saveGame = (code, pin, G, lease, keepalive) => rpc('save_game', { p_code: code, p_pin: String(pin), p_state: G, p_lease: lease }, { keepalive });
// { state, lease, seq, age_ms } or null
export const loadGame = (code, pin, ms) => rpc('load_game', { p_code: code, p_pin: String(pin) }, { ms });
export const gameExists = (code, ms) => rpc('game_exists', { p_code: code }, { ms });
