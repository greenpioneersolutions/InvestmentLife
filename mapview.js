import { IND, count, cap, heat, pc, clamp } from './engine.js';

function seeded(n) { let s = n * 9301 + 49297; return () => { s = (s * 9301 + 49297) % 233280; return s / 233280 } }
const sky = IND.map((x, i) => { const r = seeded(i + 3), out = []; let px = x.x + 10; const base = x.y + x.h - 8;
  while (px < x.x + x.w - 18) { const w = 12 + r() * 20, h = 18 + r() * (x.h * .42); out.push(`<rect x="${px.toFixed(1)}" y="${(base - h).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" rx="2" fill="${x.c}" opacity="${(.16 + r() * .18).toFixed(2)}"/>`);
    for (let wy = base - h + 6; wy < base - 6; wy += 9) for (let wx = px + 3; wx < px + w - 3; wx += 6) if (r() < .45) out.push(`<rect x="${wx.toFixed(1)}" y="${wy.toFixed(1)}" width="2.5" height="3" fill="${x.c}" opacity=".55"/>`); px += w + 4 } return out.join('') });

// Returns the inside of an <svg viewBox="0 0 1000 600">.
export function mapSVG(G, opt = {}) {
  const live = G && G.players && G.phase !== 'lobby';
  const saleOn = live && (G.phase === 'tips' || G.phase === 'market');
  let g = `<defs>${IND.map(x => `<radialGradient id="g-${x.s}" cx="50%" cy="40%" r="70%"><stop offset="0" stop-color="${live ? heat(G, x.s)[1] : '#cfd8dc'}" stop-opacity="${live ? clamp(Math.abs(G.H[x.s] - 100) / 90 + .08, .08, .55) : .06}"/><stop offset="1" stop-color="#0a1d22" stop-opacity="0"/></radialGradient>`).join('')}</defs>`;
  g += `<path d="M780 200 C 820 260, 760 330, 800 400 S 860 520, 840 600 L 1000 600 L 1000 200 Z" fill="#0f3a44"/><path d="M780 200 C 820 260, 760 330, 800 400 S 860 520, 840 600" fill="none" stroke="#1c6b7a" stroke-width="3"/><text x="900" y="300" text-anchor="middle" font-family="Sora,sans-serif" font-size="20" fill="#4fb3c6" letter-spacing="3">THE HARBOR</text>`;
  g += `<g stroke="#1c4650" stroke-width="6" fill="none"><path d="M10 197 H 990"/><path d="M10 392 H 770"/><path d="M257 10 V 590"/><path d="M512 10 V 590"/></g><path d="M770 392 L 860 392" stroke="#3a7c8a" stroke-width="6"/><text x="815" y="384" text-anchor="middle" font-family="Inter,sans-serif" font-size="14" fill="#6fb3c2">bridge</text>`;
  IND.forEach((x, i) => {
    const sel = opt.filter === x.s, hl = live ? heat(G, x.s) : ['', ''], n = live ? count(G, x.s) : 0, c = live ? cap(G, x.s) : x.cap;
    const meP = live && opt.me ? G.players.find(p => p.id === opt.me) : null, mine = meP ? meP.opps.filter(o => o.s === x.s).length : 0;
    const forSale = saleOn ? G.deals.filter(d => d.s === x.s && !d.owner).length : 0;
    const owners = live ? G.players.flatMap(p => p.opps.filter(o => o.s === x.s).map(() => p.color)) : [];
    let dots = '';
    if (x.cap < 99) { const tot = Math.max(c, n), sp = Math.min(24, (x.w - 90) / Math.max(1, tot)), r = Math.min(9, sp * .4);
      for (let k = 0; k < tot; k++) { const cx = x.x + 22 + k * sp, cy = x.y + 82; dots += k < n ? `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${owners[k]}" stroke="#fff" stroke-width="2"/>` : `<circle cx="${cx}" cy="${cy}" r="${r - 1}" fill="none" stroke="${x.c}" stroke-width="2.5" opacity=".85"/>` }
      if (n > c) dots += `<rect x="${x.x + 12}" y="${x.y + 98}" width="104" height="24" rx="6" fill="#e5483b"/><text x="${x.x + 64}" y="${x.y + 115}" text-anchor="middle" font-family="Inter,sans-serif" font-size="14" font-weight="800" fill="#fff">CROWDED</text>` }
    else { const sp = Math.min(24, (x.w - 90) / Math.max(1, owners.length)); dots = owners.map((col, k) => `<circle cx="${x.x + 22 + k * sp}" cy="${x.y + 82}" r="${Math.min(9, sp * .4)}" fill="${col}" stroke="#fff" stroke-width="2"/>`).join('') }
    const mv = G && G.popH ? G.popH[x.s] : 0;
    const age = opt.popAge || 0;
    const pop = G && G.popH && Math.abs(mv) >= 2 && age < 2.2 ? `<text x="${x.x + x.w - 12}" y="${x.y + x.h - 14}" text-anchor="end" font-family="Sora,sans-serif" font-weight="800" font-size="30" fill="${mv >= 0 ? '#3ddc84' : '#ff6b6b'}" class="mpop" style="animation-delay:-${age.toFixed(2)}s">${pc(mv)}</text>` : '';
    g += `<g class="dist" data-a="dist" data-s="${x.s}" tabindex="0" role="button" aria-label="${x.d}, ${x.n} district">
      <rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" rx="16" fill="#0e262c" stroke="${sel ? '#ffc93c' : x.c}" stroke-width="${sel ? 4 : 1.5}" stroke-opacity="${sel ? 1 : .55}"/>
      <rect x="${x.x}" y="${x.y}" width="${x.w}" height="${x.h}" rx="16" fill="url(#g-${x.s})"/>${sky[i]}
      <text x="${x.x + 14}" y="${x.y + 32}" font-family="Sora,sans-serif" font-weight="700" font-size="24" fill="#fff">${x.d}</text>
      <text x="${x.x + 14}" y="${x.y + 56}" font-family="Inter,sans-serif" font-weight="600" font-size="17" fill="${x.c}">${x.n}${live ? ` · <tspan fill="${hl[1]}">${hl[0]}</tspan>` : ''}</text>
      ${dots}${forSale ? `<g><rect x="${x.x + x.w - 58}" y="${x.y + 66}" width="46" height="30" rx="15" fill="#ffc93c"/><text x="${x.x + x.w - 35}" y="${x.y + 87}" text-anchor="middle" font-family="Sora,sans-serif" font-weight="800" font-size="17" fill="#2b2200">${forSale}</text></g>` : ''}
      ${G && G.frozen && G.frozen[x.s] ? `<g><rect x="${x.x + x.w - 104}" y="${x.y + 106}" width="92" height="24" rx="6" fill="#74c0fc"/><text x="${x.x + x.w - 58}" y="${x.y + 123}" text-anchor="middle" font-family="Inter,sans-serif" font-size="13" font-weight="800" fill="#0a1d22">FROZEN</text></g>` : ''}${G && G.double === x.s ? `<g><rect x="${x.x + x.w - 104}" y="${x.y + 106}" width="92" height="24" rx="6" fill="#ffc93c"/><text x="${x.x + x.w - 58}" y="${x.y + 123}" text-anchor="middle" font-family="Inter,sans-serif" font-size="13" font-weight="800" fill="#2b2200">2× PAYDAY</text></g>` : ''}
      ${mine ? `<text x="${x.x + 14}" y="${x.y + x.h - 12}" font-family="Inter,sans-serif" font-weight="800" font-size="17" fill="#ffc93c">You own ${mine}</text>` : ''}${pop}</g>`;
  });
  return g;
}
