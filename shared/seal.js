// Private messages between the big screen and each phone.
// Everything travels on one shared realtime channel, so anyone with the room code can listen.
// The host and each phone agree on a key with ECDH (the key itself never goes over the wire),
// then seal secret views (your role, your cards) and actions (your vote) with AES-GCM.
// A curious player with dev tools sees only their own secrets.
const EC = { name: 'ECDH', namedCurve: 'P-256' };

export async function newKeys() {
  const k = await crypto.subtle.generateKey(EC, true, ['deriveKey']);
  return { pub: await crypto.subtle.exportKey('jwk', k.publicKey), priv: await crypto.subtle.exportKey('jwk', k.privateKey) };
}
export async function sharedKey(privJwk, pubJwk) {
  const priv = await crypto.subtle.importKey('jwk', privJwk, EC, false, ['deriveKey']);
  const pub = await crypto.subtle.importKey('jwk', pubJwk, EC, false, []);
  return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, priv, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s) };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export async function seal(key, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(obj)));
  return { iv: b64(iv), ct: b64(new Uint8Array(ct)) };
}
export async function unseal(key, box) {
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(box.iv) }, key, unb64(box.ct));
  return JSON.parse(new TextDecoder().decode(pt));
}
export const sameKey = (a, b) => !!a && !!b && a.x === b.x && a.y === b.y;
