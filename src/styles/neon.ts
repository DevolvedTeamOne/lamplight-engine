// Neon city: dark glass, two tubes of light, everything cut at an angle.
import * as pix from '../pix';
import type { Style } from '../style';
import chakra from '../../fonts/looks/chakra-petch-latin-600-normal.woff2';
import oxanium from '../../fonts/looks/oxanium-latin-700-normal.woff2';
import { G2, chamfer, cutCorners, dither, dot, keep, menuSounds } from './brush';

const PINK = '#ff3ea5', CYAN = '#2de2e6', DEEP = '#0b0a22';
/** a box that leans to the right */ const lean = (g: G2, x: number, y: number, w: number, h: number, c: string) => { g.fillStyle = c; for (let j = 0; j < h; j++) g.fillRect(x + ((h - 1 - j) >> 1), y + j, w, 1); };
const scan = (g: G2, W: number, H: number) => g.drawImage(keep('neon.scan', W, H, (q) => { for (let y = 0; y < H; y += 3) dot(q, 0, y, W, 1, 'rgba(4,2,20,.28)'); dither(q, 0, 0, W, 46, 'rgba(255,62,165,.30)', (_x, y) => (1 - y / 46) * .7); dither(q, 0, H - 46, W, 46, 'rgba(45,226,230,.24)', (_x, y) => (y / 46) * .7); }), 0, 0);

export const neon: Style = {
  id: 'neon', name: 'Neon city',
  colors: { INK: '#e8f8ff', SOFT: '#93a4dc', PAPER: '#15143a', PAPER2: '#211f52', NIGHT: '#070714', LAMP: CYAN, BITE: '#ff4d74', BONE: '#a9b4e6', CREAM: '#ecf6ff', DIM: '#7c84bd', TICKET: '#1a1946', GOOD: '#52ffb8', BAD: '#ff7a95', HAIR: 'rgba(45,226,230,.32)', BOARD: DEEP, WELL: 'rgba(58,50,130,.42)', PICK: PINK, PICKED: '#ffffff', EDGE: '#070714' },
  fonts: { body: ['look-chakra', 13, 11, chakra], head: ['look-oxanium', 17, 14, oxanium], big: ['look-oxanium', 30, 23, oxanium], logo: ['look-oxanium', 54, 42, oxanium] }, line: { body: 14, head: 18 },
  enter: { secs: .13, by: 'slide' },
  sounds: menuSounds('neon'),
  map: { ramp: ['#070414', '#1b1240', '#3a1f6e', '#1f6d8f', '#58e6ee'], k: 0.9 },
  panel(q, w, h, c, kind, seed) {
    const n = Math.min(kind === 'ticket' ? 4 : 7, h >> 2); q.globalAlpha = kind === 'board' ? .92 : .97; dot(q, 0, 0, w, h, c); q.globalAlpha = 1; for (let y = 1; y < h; y += 3) dot(q, 0, y, w, 1, 'rgba(140,120,255,.05)');
    dither(q, 0, 0, w, Math.min(h, 26), 'rgba(45,226,230,.20)', (x, y) => (1 - y / 26) * (1 - x / w)); dither(q, 0, Math.max(0, h - 26), w, Math.min(h, 26), 'rgba(255,62,165,.20)', (x, y) => (y / 26) * (x / w)); cutCorners(q, w, h, n, 0); chamfer(q, 0, 0, w, h, n, 0, CYAN, PINK);
    if (kind !== 'ticket' && w > 60) { dot(q, w - 24, 0, 16, 2, CYAN); dot(q, 8, h - 2, 16, 2, PINK); if (h > 60) for (let i = 0; i < 3; i++) dot(q, w - 6, 8 + i * 4 + (seed & 1), 2, 2, i === (seed % 3) ? PINK : 'rgba(45,226,230,.6)'); }
  },
  dim(g, W, H, a) { dot(g, 0, 0, W, H, `rgba(9,6,30,${Math.min(.94, a * 1.02)})`); if (a > .3) scan(g, W, H); },
  head(g, s, x, y, t) { const j = t % 7 < .06 ? 2 : 1; pix.text(g, s, x - j, y, { font: 'head', c: PINK }); pix.text(g, s, x + j, y, { font: 'head', c: CYAN }); pix.text(g, s, x, y, { font: 'head', c: '#ffffff' }); const w = pix.width(s, 'head'); for (let i = 0; i < 4; i++) lean(g, x + i * 7, y + pix.LH.head + 1, 4, 3, i ? 'rgba(45,226,230,.55)' : PINK); return w; },
  row(g, x, y, w, h, m) {
    if (!m.on) { dot(g, x, y, w, h, pix.WELL); dot(g, x, y, 1, h, 'rgba(45,226,230,.5)'); return; } const c = m.off ? '#5a5488' : m.hit ? '#ff8cc8' : PINK; g.drawImage(keep('neon.row' + c, w, h, (q) => { dot(q, 0, 0, w, h, 'rgba(255,62,165,.34)'); dither(q, 0, 0, w, h, c, (X) => 1.35 - X / w); dot(q, 0, 0, w, 1, 'rgba(255,255,255,.35)'); const low = Math.min(h, 34); for (let i = 0; i < low; i++) q.clearRect(w - ((i * .5) | 0), low - 1 - i, (i * .5) | 0, 1); /* a tall row is only cut at its corner */ }), x, y); dot(g, x, y, 3, h, '#ffffff');
    const k = Math.floor(m.t * 8) % 3; if (!m.off && w > 90) for (let i = 0; i < 3; i++) dot(g, x + w - 22 + i * 4, y + h - 4, 2, 2, i === k ? '#ffffff' : 'rgba(255,255,255,.3)');
  },
  tab(g, x, y, w, h, m) { lean(g, x, y, w - 6, h, m.on ? PINK : 'rgba(58,50,130,.75)'); if (m.on) dot(g, x, y + h, w - 6, 1, '#ffffff'); },
  slot(g, x, y, w, h, m) { dot(g, x, y, w, h, m.on ? 'rgba(255,62,165,.30)' : pix.WELL); chamfer(g, x, y, w, h, 4, 0, m.on ? '#ffffff' : 'rgba(45,226,230,.45)', m.on ? PINK : 'rgba(255,62,165,.4)'); if (m.hit) dot(g, x + 1, y + 1, w - 2, h - 2, 'rgba(255,255,255,.35)'); },
  meter(g, x, y, w, h, k, c) { const n = Math.max(4, Math.round(w / 6)), s = w / n; for (let i = 0; i < n; i++) { const X = Math.round(x + i * s), W = Math.max(1, Math.round(s) - 1); dot(g, X, y, W, h, i + .5 < k * n ? c : 'rgba(90,80,170,.45)'); if (i + .5 < k * n) dot(g, X, y, W, 1, 'rgba(255,255,255,.5)'); } },
  vital(g, x, y, what, k, o) {
    const hp = what === 'health', w = hp ? 128 : 104, h = hp ? 9 : 5, n = hp ? 16 : 13, c = hp ? (o.low ? '#ff2a4d' : PINK) : CYAN, s = w / n; pix.icon(g, hp ? 'heart' : 'bolt', x + 2, y + 1 - (hp ? 0 : 1), pix.EDGE); pix.icon(g, hp ? 'heart' : 'bolt', x + 1, y - (hp ? 0 : 1), c); lean(g, x + 12, y - 1, w + 2, h + 2, pix.EDGE);
    for (let i = 0; i < n; i++) { const X = Math.round(x + 13 + i * s), W = Math.round(s) - 2, f = i + .4 < k * n; lean(g, X, y, W, h, f ? c : i + .4 < o.ghost * n ? '#ffe3f2' : '#2a2760'); if (f) lean(g, X + 1, y, W - 1, 2, 'rgba(255,255,255,.45)'); } return h + 5;
  },
  cursor(g, x, y, press, t) { const o = press ? 1 : 0; void t; for (const [d, c] of [[2, PINK], [1, pix.EDGE], [0, '#ffffff']] as [number, string][]) for (let i = 0; i < 9; i++) dot(g, x + d + o, y + i + d + o, Math.max(1, i < 7 ? i + 1 : 3), 1, c); dot(g, x + 1 + o, y + 3 + o, 1, 3, CYAN); },
  logo(g, T, x, y, t, al) {
    const lh = pix.LH.logo; T.forEach((s, n) => { const o = { font: 'logo' as const, raw: true, align: al }, Y = y + n * lh, off = (t * 1.3 + n * 3) % 9 < .12 || (t * 1.3 + n * 3) % 9 > 8.9, c = n % 2 ? CYAN : PINK, d = n % 2 ? '#0d4a66' : '#5c1050'; for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, 2], [-2, 2], [2, -2]]) pix.text(g, s, x + a, Y + b, { ...o, c: d, a: off ? .3 : .8 }); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pix.text(g, s, x + a, Y + b, { ...o, c: off ? d : c }); pix.text(g, s, x, Y, { ...o, c: off ? '#4a3a6a' : '#fff4fb' }); });
    const w = Math.max(...T.map((s) => pix.width(s, 'logo', true))), X = al === 'center' ? x - w / 2 : x; for (let i = 0; i < 9; i++) lean(g, X + i * 9, y + T.length * lh + 14, 5, 4, i === Math.floor(t * 9) % 14 ? '#ffffff' : i & 1 ? CYAN : PINK);
  },
  scene(g, W, H) { g.drawImage(keep('neon.title', W, H, (q) => { dither(q, 0, 0, W, H, '#0b0726', (x) => 1.5 - (x / W) * 2.4); for (let y = 0; y < H; y += 3) dot(q, 0, y, W, 1, 'rgba(4,2,20,.3)'); for (let i = 0; i < 9; i++) { const y = H - 40 + ((i * i * .55) | 0); dot(q, 0, y, W, 1, `rgba(255,62,165,${.16 + i * .05})`); } for (let i = -14; i <= 14; i++) pix.line(q, W / 2 + i * 16, H - 40, W / 2 + i * 70, H, 'rgba(255,62,165,.28)'); dither(q, 0, H - 62, W, 22, 'rgba(255,62,165,.5)', (_x, y) => (y / 22) * .6); }), 0, 0); },
};
