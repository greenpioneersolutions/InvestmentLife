// One small transport: Supabase Realtime broadcast when configured, BroadcastChannel for local testing.
export function mode() {
  const c = window.NH_CONFIG || {}, q = new URLSearchParams(location.search);
  return q.has('local') || !c.SUPABASE_URL || !c.SUPABASE_ANON_KEY ? 'local' : 'supabase';
}
export async function connect(code, onMessage, onStatus = () => {}) {
  const room = 'neoharbor-' + code.toUpperCase();
  if (mode() === 'local') {
    const bc = new BroadcastChannel(room);
    bc.onmessage = e => onMessage(e.data);
    onStatus('live');
    return { send: m => bc.postMessage(m), close: () => bc.close(), mode: 'local' };
  }
  const c = window.NH_CONFIG;
  const sb = window.supabase.createClient(c.SUPABASE_URL, c.SUPABASE_ANON_KEY, { realtime: { params: { eventsPerSecond: 20 } } });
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
