// Cozy: a wooden sign, cream paper with a stitched edge, honey and leaves. Everything has round corners.
import * as pix from '../pix';
import type { Style } from '../style';
import { hash } from '../util';
import bitter from '../../fonts/looks/bitter-latin-600-normal.woff2';
import pixelify from '../../fonts/looks/pixelify-sans-latin-700-normal.woff2';
import { G2, dither, dot, keep, pill, round, sign, specks, menuSounds } from './brush';

const BARK = '#3d241b', HONEY = '#f9d67c', LEAF = '....gg.|..gggg.|.ggglg.|.gglgg.|ggllg..|glgg...|b......', LC = { g: '#6ea84a', l: '#a9d46c', b: '#4d7a34' };
const HEART: Record<string, string> = { k: BARK, r: '#e4574f', w: '#ffc2b4', d: '#b83a3c' }, H1 = '.kk.kk..|krrkrrk.|krwrrrk.|krrrrdk.|.krrdk..|..kdk...|...k....';
/** clears the corners of a box round */ const soften = (q: G2, w: number, h: number, r: number) => { for (let j = 0; j < r; j++) { const i = round(j, r); q.clearRect(0, j, i, 1); q.clearRect(w - i, j, i, 1); q.clearRect(0, h - 1 - j, i, 1); q.clearRect(w - i, h - 1 - j, i, 1); } };

export const cozy: Style = {
  id: 'cozy', name: 'Cozy',
  colors: { INK: '#4a2f27', SOFT: '#8a6450', PAPER: '#f8ebcf', PAPER2: '#e8d2a6', NIGHT: '#3a221c', LAMP: '#ffc04f', BITE: '#d5544f', BONE: '#e8d2a6', CREAM: '#fff5e0', DIM: '#d9b592', TICKET: '#f2dfb6', GOOD: '#4c8038', BAD: '#b8403c', HAIR: 'rgba(120,76,50,.30)', BOARD: '#754932', WELL: 'rgba(58,30,20,.36)', PICK: HONEY, PICKED: '#4a2f27', EDGE: BARK },
  fonts: { body: ['look-bitter', 13, 11, bitter], head: ['look-pixelify', 19, 15, pixelify], big: ['look-pixelify', 32, 25, pixelify], logo: ['look-pixelify', 58, 45, pixelify] }, line: { body: 14, head: 19, big: 30, logo: 46 },
  icons: { star: '...###...|..#####..|.##.#.##.|###.#.###|####.####|###.#.###|.##.#.##.|..#####..|...###...', heart: '.##...##.|####.####|#..######|#.#######|#########|.#######.|..#####..|...###...|....#....' }, enter: { secs: .22, by: 'unfold' },
  sounds: menuSounds('cozy'),
  map: { ramp: ['#7a5a44', '#c79a72', '#efd6ab', '#fff3dc'], k: 0.45 },
  panel(q, w, h, c, kind, seed) {
    const r = Math.min(kind === 'board' ? 7 : 5, h >> 2, w >> 2); if (kind === 'board') {
      pill(q, 0, 0, w, h, r, BARK); pill(q, 1, 1, w - 2, h - 2, r - 1, '#a9724a'); pill(q, 2, 3, w - 4, h - 5, r - 1, c); q.save(); for (let y = 3, n = 0; y < h - 3; y += 17, n++) { const s = hash(n, 1, seed); dot(q, 3, y, w - 6, Math.min(17, h - 3 - y), s > .6 ? 'rgba(255,214,160,.07)' : s < .3 ? 'rgba(30,10,0,.10)' : 'rgba(0,0,0,0)'); if (n) { dot(q, 2, y, w - 4, 1, 'rgba(40,18,10,.55)'); dot(q, 2, y + 1, w - 4, 1, 'rgba(255,206,150,.13)'); } for (let i = 0; i < w / 26; i++) dot(q, 6 + hash(i, n, seed + 2) * (w - 40), y + 4 + hash(i, n, seed + 3) * 10, 8 + hash(i, n, seed + 4) * 22, 1, 'rgba(48,22,12,.22)'); } q.restore(); if (w > 50 && h > 34) for (const [X, Y] of [[6, 6], [w - 9, 6], [6, h - 9], [w - 9, h - 9]]) { dot(q, X, Y, 3, 3, BARK); dot(q, X, Y, 2, 2, '#e2b070'); dot(q, X, Y, 1, 1, '#fff0c8'); } return;
    }
    pill(q, 0, 0, w, h, r, '#a87850'); pill(q, 1, 1, w - 2, h - 2, r - 1, c); specks(q, w - 4, h - 4, 70, seed, ['rgba(190,140,90,.10)', 'rgba(255,255,255,.35)']); soften(q, w, h, r); if (w > 34 && h > 26) for (let i = 7; i < w - 8; i += 5) { dot(q, i, 3, 3, 1, '#d9b27c'); dot(q, i, h - 4, 3, 1, '#d9b27c'); } if (h > 26) for (let i = 7; i < h - 8; i += 5) { dot(q, 3, i, 1, 3, '#d9b27c'); dot(q, w - 4, i, 1, 3, '#d9b27c'); }
  },
  dim(g, W, H, a) { dot(g, 0, 0, W, H, `rgba(66,36,32,${Math.min(.86, a * .9)})`); if (a > .3) g.drawImage(keep('cozy.bg', W, H, (q) => { for (let y = -8; y < H; y += 32) for (let x = (y / 32) & 1 ? -8 : 8; x < W; x += 40) sign(q, LEAF, x, y, 'rgba(255,220,170,.07)', !!((x >> 3) & 1)); dither(q, 0, 0, W, H, 'rgba(40,18,16,.5)', (x, y) => Math.hypot((x - W / 2) / W, (y - H / 2) / H) * 1.5 - .6); }), 0, 0); },
  head(g, s, x, y, t) { sign(g, LEAF, x, y + 5 + (Math.sin(t * 2) > .6 ? -1 : 0), LC); for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [0, 1], [0, 2], [1, 1], [-1, 1]]) pix.text(g, s, x + 12 + a, y + b, { font: 'head', c: BARK }); pix.text(g, s, x + 12, y, { font: 'head', c: '#fff5e0' }); return pix.width(s, 'head') + 12; },
  row(g, x, y, w, h, m) { if (!m.on) { pill(g, x, y, w, h, 4, pix.WELL); return; } const d = m.hit ? 1 : 0; pill(g, x, y + 1, w, h, 5, BARK); pill(g, x, y + d, w, h - 1, 5, m.off ? '#a98a72' : '#ffe9a8'); pill(g, x + 1, y + 1 + d, w - 2, h - 2, 4, m.off ? '#96755f' : HONEY); if (!m.off && w > 60) sign(g, LEAF, x + w - 6 + (Math.sin(m.t * 5) > 0 ? 1 : 0), y - 3, LC); },
  tab(g, x, y, w, h, m) { pill(g, x, y + (m.on ? 0 : 2), w, h + 5, 4, m.on ? '#fff0c4' : '#5a3626'); if (m.on) { pill(g, x + 1, y + 1, w - 2, h + 3, 3, HONEY); } dot(g, x, y + h, w, 5, '#754932'); dot(g, x, y + h, w, 1, BARK); },
  slot(g, x, y, w, h, m) { pill(g, x, y, w, h, 5, m.on ? '#fff3cf' : BARK); pill(g, x + 1, y + 1, w - 2, h - 2, 4, m.on ? HONEY : '#553122'); pill(g, x + 3, y + 3, w - 6, h - 6, 3, m.on ? '#fbe6ae' : '#64402d'); if (m.hit) pill(g, x + 2, y + 2, w - 4, h - 4, 4, '#fffbe8'); },
  meter(g, x, y, w, h, k, c) { pill(g, x - 1, y - 1, w + 2, h + 2, 3, BARK); pill(g, x, y, w, h, 2, '#8a5c44'); const f = Math.round(w * k); if (f > 1) { pill(g, x, y, f, h, 2, c); dot(g, x + 1, y + 1, f - 2, 1, 'rgba(255,255,255,.55)'); } },
  vital(g, x, y, what, k, o) {
    if (what === 'health') { const n = 10, on = k * n; for (let i = 0; i < n; i++) { const f = on - i, b = o.low && f > 0 ? Math.round(Math.sin(o.t * 10 + i)) : 0, X = x + 1 + i * 11, Y = y + b; sign(g, H1, X, Y + 1, '#1e100c'); sign(g, H1, X, Y, { k: BARK, r: '#7a5648', w: '#8a6656', d: '#6a4a3e' }); if (f >= .75) sign(g, H1, X, Y, HEART); else if (f > .2) sign(g, H1.split('|').map((r) => r.slice(0, 4)).join('|'), X, Y, HEART); } return 14; }
    const w = 92; pill(g, x, y - 1, w + 14, 9, 4, BARK); pill(g, x + 1, y, w + 12, 7, 3, '#5d3a2b'); sign(g, LEAF, x + 3, y, LC); const f = Math.round(w * k); if (f > 1) { pill(g, x + 12, y + 1, f, 5, 2, k < .2 ? '#e8a13c' : '#8cc152'); dot(g, x + 13, y + 2, f - 2, 1, '#d2ec9a'); } return 13;
  },
  cursor(g, x, y, press, t) { void t; sign(g, '..kk.......|.kwwk......|.kwwk......|.kwwkkk....|.kwwkwwkkk.|kkwwkwwkwwk|kwwwwwwwwwk|kwwwwwwwwwk|.kwwwwwwwk.|..kwwwwwk..|..kkkkkkk..', x - 2, y - 1 + (press ? 2 : 0), { k: BARK, w: '#fff5e0' }); },
  logo(g, T, x, y, t, al) { const lh = pix.LH.logo; T.forEach((s, n) => { const w = pix.width(s, 'logo', true); let X = al === 'center' ? Math.round(x - w / 2) : x; [...s].forEach((ch, i) => { const Y = Math.round(y + n * lh + Math.sin(t * 1.6 + i * .7 + n) * 1.6), o = { font: 'logo' as const, raw: true }; for (const [a, b] of [[-3, 0], [3, 0], [0, -3], [0, 3], [-2, -2], [2, -2], [-2, 2], [2, 2], [0, 6], [2, 5], [-2, 5]]) pix.text(g, ch, X + a, Y + b, { ...o, c: BARK }); pix.text(g, ch, X, Y + 2, { ...o, c: '#e09a3a' }); pix.text(g, ch, X, Y, { ...o, c: n % 2 ? '#ffe3a0' : '#fff5e0' }); X += pix.width(ch, 'logo'); }); }); const w = Math.max(...T.map((s) => pix.width(s, 'logo', true))), X = al === 'center' ? x + w / 2 - 4 : x + w; sign(g, LEAF, X, y - 2, LC); sign(g, LEAF, X + 7, y + 3, LC, true); },
  title: { align: 'center' },
  scene(g, W, H, t) { g.drawImage(keep('cozy.title', W, H, (q) => dither(q, 0, 0, W, H, '#4a2a26', (x, y) => Math.max(.25 + (y / H) * .5, 1.15 - Math.abs(x - W / 2) / (W * .3)) * .7)), 0, 0); for (let i = 0; i < 9; i++) { const k = (t * .05 + hash(i, 1, 1)) % 1, X = hash(i, 2, 1) * W + Math.sin(t + i * 2) * 14, Y = k * (H + 20) - 10; sign(g, LEAF, X, Y, i % 3 ? LC : { g: '#e09a3a', l: '#ffd07a', b: '#a8642a' }, Math.sin(t * 2 + i) > 0, Math.sin(t * 1.3 + i) > 0); } },
};
