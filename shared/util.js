// Small helpers with no DOM, so game rules can use them and run under Node for tests.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export function shuffle(a, rnd = Math.random) { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1));[a[i], a[j]] = [a[j], a[i]] } return a }
export const pick = (a, rnd = Math.random) => a[Math.floor(rnd() * a.length)];
export const rid = () => Math.random().toString(36).slice(2, 10);
export const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
// Player colors, picked so neighbours stay apart and white text reads on all of them.
export const COLORS = ['#e0392b', '#2369d1', '#1d8a4e', '#b8590a', '#7b3fd1', '#c2185b', '#00838f', '#6d4c41', '#3f51b5', '#7a8a00', '#d84315', '#455a64', '#8e24aa', '#00796b'];
export const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ';
export const newCode = () => Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
export const cleanCode = s => String(s || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
