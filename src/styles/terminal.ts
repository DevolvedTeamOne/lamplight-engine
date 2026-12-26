// Terminal: one green phosphor, double lines and a block that blinks. For space stations, bunkers and hackers.
import * as pix from '../pix';
import type { Style } from '../style';
import vt323 from '../../fonts/vt323-latin-400-normal.woff2';
import { G2, dither, dot, keep, sign, menuSounds } from './brush';

const G = '#7dffa0', MID = '#3fae66', LOW = '#1b5a34', INKY = '#03120a';
const twice = (q: G2, x: number, y: number, w: number, h: number, c: string) => { for (const d of [0, 2]) { dot(q, x + d, y + d, w - d * 2, 1, c); dot(q, x + d, y + h - 1 - d, w - d * 2, 1, c); dot(q, x + d, y + d, 1, h - d * 2, c); dot(q, x + w - 1 - d, y + d, 1, h - d * 2, c); } };

export const terminal: Style = {
  id: 'terminal', name: 'Terminal',
  colors: { INK: '#a5ffbe', SOFT: '#55b87a', PAPER: '#062012', PAPER2: '#0d3320', NIGHT: '#020a05', LAMP: '#ffc247', BITE: '#ff6a4a', BONE: '#7dd99a', CREAM: '#96ffb4', DIM: '#4a9e69', TICKET: '#08281a', GOOD: '#d6ffe0', BAD: '#ffb04a', HAIR: 'rgba(125,255,160,.30)', BOARD: '#04160c', WELL: 'rgba(70,200,120,.07)', PICK: G, PICKED: INKY, EDGE: '#020a05' },
  fonts: { body: ['look-vt323', 16, 11, vt323], head: ['look-vt323', 16, 13, vt323], big: ['look-vt323', 32, 24, vt323], logo: ['look-vt323', 64, 46, vt323] }, line: { body: 13, head: 17, big: 28, logo: 42 }, bite: { body: 100, head: 100 },
  enter: { secs: .16, by: 'flicker' },
  sounds: menuSounds('term'),
  map: { ramp: ['#010a05', '#04200f', '#0a3d20', '#1c7a43'], k: 0.95 },
  panel(q, w, h, c, kind) { q.globalAlpha = kind === 'board' ? .94 : 1; dot(q, 0, 0, w, h, c); q.globalAlpha = 1; for (let y = 0; y < h; y += 2) dot(q, 0, y, w, 1, 'rgba(0,0,0,.24)'); dither(q, 0, 0, w, h, 'rgba(125,255,160,.05)', (x, y) => .7 - Math.hypot((x - w / 2) / w, (y - h / 2) / h) * 1.5); if (w > 30 && h > 20) twice(q, 0, 0, w, h, kind === 'board' ? MID : G); else { dot(q, 0, 0, w, 1, MID); dot(q, 0, h - 1, w, 1, MID); dot(q, 0, 0, 1, h, MID); dot(q, w - 1, 0, 1, h, MID); } },
  dim(g, W, H, a, t) { dot(g, 0, 0, W, H, `rgba(1,9,4,${Math.min(.95, a * 1.05)})`); if (a <= .3) return; g.drawImage(keep('term.scan', W, H, (q) => { for (let y = 0; y < H; y += 2) dot(q, 0, y, W, 1, 'rgba(0,0,0,.35)'); dither(q, 0, 0, W, H, 'rgba(60,200,110,.12)', (x, y) => .62 - Math.hypot((x - W / 2) / W, (y - H / 2) / H)); }), 0, 0); dot(g, 0, (Math.round(t * 38) % (H + 80)) - 40, W, 26, 'rgba(125,255,160,.035)'); },
  head(g, s, x, y, t) { const w = pix.width(s, 'head'); dot(g, x, y + 1, w + 12, 16, MID); pix.text(g, s, x + 6, y, { font: 'head', c: INKY }); if (t % 1 < .55) dot(g, x + w + 16, y + 2, 7, 13, G); return w + 24; },
  row(g, x, y, w, h, m) { if (!m.on) { dot(g, x, y, w, h, pix.WELL); return; } dot(g, x, y, w, h, m.off ? '#2f6b46' : m.hit ? '#e6ffec' : G); for (let j = 1; j < h; j += 2) dot(g, x, y + j, w, 1, 'rgba(3,18,10,.12)'); if (!m.off && m.t % .9 < .5) dot(g, x + 3, y + (h >> 1) - 3, 3, 7, INKY); },
  tab(g, x, y, w, h, m) { dot(g, x, y, w, h, m.on ? G : LOW); if (!m.on) dot(g, x + 1, y + 1, w - 2, h - 2, '#04160c'); },
  slotInk: '#e6ffee',
  slot(g, x, y, w, h, m) { dot(g, x, y, w, h, m.on ? LOW : 'rgba(4,22,12,.9)'); const c = m.on ? G : LOW; for (let i = 0; i < w; i += m.on ? 1 : 3) { dot(g, x + i, y, 1, 1, c); dot(g, x + i, y + h - 1, 1, 1, c); } for (let i = 0; i < h; i += m.on ? 1 : 3) { dot(g, x, y + i, 1, 1, c); dot(g, x + w - 1, y + i, 1, 1, c); } if (m.hit) dot(g, x + 1, y + 1, w - 2, h - 2, 'rgba(200,255,214,.4)'); },
  meter(g, x, y, w, h, k, c) { const n = Math.max(3, Math.floor(w / 5)); for (let i = 0; i < n; i++) dot(g, x + i * 5, y, 4, h, i + .5 < k * n ? c : LOW); },
  vital(g, x, y, what, k, o) {
    const hp = what === 'health', n = 14, s = (hp ? 'HP ' : 'AIR').padEnd(3), c = hp ? (o.low ? '#ff6a4a' : G) : '#5fd6ff', Y = y - 1; dot(g, x - 1, Y - 1, 136, 12, 'rgba(1,9,4,.78)'); pix.text(g, s, x + 1, Y - 2, { c, raw: true }); pix.text(g, '[', x + 24, Y - 2, { c: MID, raw: true }); for (let i = 0; i < n; i++) { const f = i + .5 < k * n, gh = i + .5 < o.ghost * n; if (f) dot(g, x + 31 + i * 5, Y + 1, 4, 7, c); else if (gh) dot(g, x + 31 + i * 5, Y + 1, 4, 7, '#ffc247'); else dot(g, x + 32 + i * 5, Y + 4, 2, 2, LOW); } pix.text(g, ']', x + 102, Y - 2, { c: MID, raw: true }); pix.text(g, String(Math.ceil(k * o.max)).padStart(3), x + 132, Y - 2, { c, align: 'right', raw: true }); return 13;
  },
  cursor(g, x, y, press, t) { void t; sign(g, 'k........|kk.......|kgk......|kggk.....|kgggk....|kggggk...|kgggggk..|kggkkkkk.|kgk......|kk.......|k........', x, y, { k: INKY, g: press ? '#ffffff' : G }); },
  logo(g, T, x, y, t, al) { const lh = pix.LH.logo; T.forEach((s, n) => { const o = { font: 'logo' as const, raw: true, align: al }, Y = y + n * lh; for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2], [3, 0], [-3, 0]]) pix.text(g, s, x + a, Y + b, { ...o, c: '#0c3a20' }); pix.text(g, s, x + 1, Y, { ...o, c: MID }); pix.text(g, s, x, Y, { ...o, c: '#c8ffd6' }); }); const w = Math.max(...T.map((s) => pix.width(s, 'logo', true))), X = al === 'center' ? x - w / 2 : x, last = pix.width(T[T.length - 1], 'logo'); if (t % 1.1 < .6) dot(g, X + last + 8, y + (T.length - 1) * lh + 16, 18, 32, G); for (let j = 0; j < T.length * lh + 16; j += 3) dot(g, X - 4, y + j, w + 34, 1, 'rgba(1,9,4,.35)'); },
  scene(g, W, H, t) { g.drawImage(keep('term.title', W, H, (q) => { dot(q, 0, 0, W, H, 'rgba(1,14,6,.5)'); dither(q, 0, 0, W, H, '#020a05', (x) => 1.4 - (x / W) * 2.1); for (let y = 0; y < H; y += 2) dot(q, 0, y, W, 1, 'rgba(0,0,0,.3)'); }), 0, 0); dot(g, 0, (Math.round(t * 38) % (H + 80)) - 40, W, 26, 'rgba(125,255,160,.04)'); },
};
