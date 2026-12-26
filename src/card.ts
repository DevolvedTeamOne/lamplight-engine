// Cards: anything a player can own, find or compare, drawn from plain data. A full card, a small one for grids, the back, turning over, light and foil by rarity.
// A module turns its things into Card objects. How a card looks for the whole game is FACE below: replace a function there and every card follows.
import * as pix from './pix';
import { clamp, hash } from './util';
type G2 = CanvasRenderingContext2D;

export interface Card {
  /** the same key means the same picture. Change it when anything on the card changes */ key: string;
  name: string; /** a name from pix.RAR */ rarity: string;
  /** small words under the name, such as "Gold, hands" */ kind?: string; /** another small line, such as the plain name behind a proper one */ sub?: string;
  icon: string; /** paints the picture, once: into w x h pixels at 0, 0 of its own canvas. Left out: the icon, large */ art?(c: G2, w: number, h: number): void;
  /** a school, for the light behind the picture. Left out: the colour of the rarity */ school?: string;
  /** what it does. roll is how good a number is among what it could have been, 0 to 1, drawn as a thin line under it */ lines: { text: string; roll?: number; bad?: boolean }[];
  /** what changes how it plays, in a box of its own */ power?: { name: string; text: string; school: string };
  /** the set it is from, and what the set gives */ set?: { name: string; have: number; of: number; parts: { text: string; on: boolean }[] };
  /** the last word, in small letters */ say?: string;
  /** steps already taken, and how many there are */ pips?: [number, number]; /** the player has not looked at it yet */ fresh?: boolean;
}
/** width of a full card, and the size of a small one. A full card is as high as it has to be, see cardHeight() */
export const CARD_W = 142, SMALL_W = 44, SMALL_H = 58;
/** higher than this no card gets if it can help it: then its words get smaller, and after that its picture */ const HIGH = 246;
const B4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], PAD = 8, IN = CARD_W - PAD * 2, ART = 54, dark = (c: string, k: number) => { const n = [1, 3, 5].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * k)); return '#' + n.map((v) => clamp(v, 0, 255).toString(16).padStart(2, '0')).join(''); };
const metal = (r: string) => pix.RAR[r] || pix.RAR.steel, light = (q: Card) => pix.REGION[q.school || '']?.c || metal(q.rarity)[0];
/** rarities that shine, and how strongly */
export const SHINE: Record<string, number> = { silver: 0.45, gold: 0.8, cursed: 0.5, holo: 1 };

/** How cards look. A game can put its own functions here. Everything is painted once and kept. */
export const FACE = {
  /** the body of the card, under everything else */
  body(c: G2, w: number, h: number, q: Card) { pix.rect(c, 0, 0, w, h, '#161a24'); const [, d] = metal(q.rarity); for (let y = 3; y < h - 3; y += 2) for (let x = 3 + (y & 2); x < w - 3; x += 4) if (hash(x, y, 7) > 0.35 + (y / h) * 0.6) pix.rect(c, x, y, 1, 1, dark(d, 0.55)); },
  /** what lies behind the picture: beams of light, in dots */
  ground(c: G2, w: number, h: number, q: Card) {
    const l = light(q), cx = w / 2, cy = h * 0.62, far = Math.hypot(cx, cy); pix.rect(c, 0, 0, w, h, dark(l, 0.16));
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = x - cx, dy = (y - cy) * 1.2, d = Math.hypot(dx, dy) / far, beam = Math.sin(Math.atan2(dy, dx) * 9 + 0.4) > 0 ? 0.24 : 0, k = 0.85 - d * 1.05 + beam, B = (((x & 1) * 2) ^ ((y & 1) * 3)) / 4 + 0.12; if (k > B) pix.rect(c, x, y, 1, 1, dark(l, k > 0.72 + B * 0.3 ? 0.62 : k > 0.4 + B * 0.3 ? 0.44 : 0.29)); }
  },
  /** the edge. It is drawn again every frame, because it shines */ edge(c: G2, x: number, y: number, w: number, h: number, q: Card, t: number) { pix.frame(c, x, y, w, h, q.rarity, t); const [m, d, l] = metal(q.rarity); for (const [a, b] of [[0, 0], [w - 5, 0], [0, h - 5], [w - 5, h - 5]]) { pix.rect(c, x + a, y + b, 5, 5, d); pix.rect(c, x + a + 1, y + b + 1, 3, 3, m); pix.rect(c, x + a + 1, y + b + 1, 2, 1, l); } },
  /** the other side */
  back(c: G2, w: number, h: number, rarity: string) {
    const [m, d, l] = metal(rarity); pix.rect(c, 0, 0, w, h, '#12151e'); pix.rect(c, 5, 5, w - 10, h - 10, dark(d, 0.5)); const X = (w >> 1) - 0.5, Y = (h >> 1) - 0.5;
    for (let y = 7; y < h - 7; y++) for (let x = 7; x < w - 7; x++) { const a = Math.abs(x - X), b = Math.abs(y - Y), k = (a + b) % 12; if (k < 1) pix.rect(c, x, y, 1, 1, dark(d, 0.85)); else if (k < 2 && (x + y) & 1) pix.rect(c, x, y, 1, 1, dark(d, 0.68)); }
    for (let r = 26; r > 0; r--) for (let i = -r; i <= r; i++) { const j = r - Math.abs(i), col = r > 24 ? l : r > 21 ? m : r > 19 ? '#12151e' : dark(d, 0.75); pix.rect(c, X + i + 1, Y - j + 1, 1, 1, col); pix.rect(c, X + i + 1, Y + j + 1, 1, 1, col); }
    pix.icon(c, 'star', Math.round(X) - 13, Math.round(Y) - 13, l, 3);
  },
};

// ---------- painting ----------
const kept = new Map<string, HTMLCanvasElement>();
function keep(key: string, make: () => HTMLCanvasElement) { key += '|' + pix.era; let cv = kept.get(key); if (cv) { kept.delete(key); kept.set(key, cv); return cv; } cv = make(); kept.set(key, cv); if (kept.size > 160) kept.delete(kept.keys().next().value!); return cv; } // the longest unused goes first
/** forgets all painted cards, after FACE was changed while the game runs */ export const repaint = () => kept.clear();

function picture(q: Card, w: number, h: number) {
  const cv = pix.mk(w, h), c = cv.getContext('2d')!; FACE.ground(c, w, h, q); if (q.art) { const a = pix.mk(w, h); q.art(a.getContext('2d')!, w, h); c.drawImage(a, 0, 0); return cv; }
  const s = h > 40 ? 4 : 2, x = Math.round(w / 2 - 4.5 * s), y = Math.round(h / 2 - 4.5 * s); pix.icon(c, q.icon, x + s / 2, y + s / 2, 'rgba(0,0,0,.45)', s); pix.icon(c, q.icon, x, y, metal(q.rarity)[2], s); return cv;
}
/** where everything stands. Measured with the words and the letters in use, so long languages make longer cards */
function layout(q: Card, max: number, small = 0) {
  const art = small > 5 ? 0 : small > 3 ? 26 : small > 2 ? 40 : ART;  const big = !!q.sub || !!q.set, font = big ? 'head' : 'body', name = pix.wrap(q.name, IN, font), lh = pix.LH[font], tiny = pix.LH.tiny; let y = 6; const nameY = y; y += name.length * lh; const sub = q.sub ? pix.wrap(q.sub, IN, 'tiny') : [], subY = y + 1; y += sub.length * tiny; const kindY = y + 1; y += tiny + 4; const artY = y; y += art ? art + 6 : 2;
  const fl = small > 1 ? 'tiny' : 'body', fp = small > 0 ? 'tiny' : 'body', lines = q.lines.map((l) => { const L = pix.wrap(l.text, IN, fl), at = y; y += L.length * pix.LH[fl] + (l.roll === undefined ? 0 : 3); return { ...l, L, at }; }); if (lines.length) y += 3;
  const power = q.power && { ...q.power, head: pix.wrap(q.power.name, IN - 20), L: pix.wrap(q.power.text, IN - 10, fp), at: y, h: 0 }; if (power) { power.h = power.head.length * pix.LH.body + power.L.length * pix.LH[fp] + 7; y += power.h + 4; }
  const set = q.set && { ...q.set, at: y, L: q.set.parts.map((p) => ({ on: p.on, L: pix.wrap(p.text, IN - 8, 'tiny') })) }; if (set) y += pix.LH.body + 1 + set.L.reduce((s, p) => s + p.L.length * tiny + 1, 0) + 4;
  const say = q.say && small < 5 ? pix.wrap(q.say, IN, 'tiny') : [], sayY = y + 1; y += say.length * tiny; if (y + 7 > max && small < 6) return layout(q, max, small + 1); return { small, art, fl, fp, font, name, nameY, lh, sub, subY, kindY, artY, lines, power, set, say, sayY, h: Math.max(Math.min(150, max), y + 7) };
}
type Lay = ReturnType<typeof layout>; const lays = new Map<string, Lay>(); const lay = (q: Card, max = HIGH) => { max = Math.min(HIGH, max); const k = q.key + '|' + max + '|' + pix.era; let l = lays.get(k); if (!l) { if (lays.size > 200) lays.clear(); lays.set(k, (l = layout(q, max))); } return l; };
/** how high it gets. max: the room there is */ export const cardHeight = (q: Card, max?: number) => lay(q, max).h;

function paint(q: Card, L: Lay) {
  const cv = pix.mk(CARD_W, L.h), c = cv.getContext('2d')!, [m, d, l] = metal(q.rarity); FACE.body(c, CARD_W, L.h, q); if (L.art) { pix.rect(c, PAD - 1, L.artY - 1, IN + 2, L.art + 2, d); c.drawImage(picture(q, IN, L.art), PAD, L.artY); }
  for (const o of L.lines) if (o.roll !== undefined) { const y = o.at + o.L.length * pix.LH[L.fl], w = Math.round(IN * clamp(0.06 + o.roll * 0.94)); pix.rect(c, PAD, y, IN, 1, '#2c3242'); pix.rect(c, PAD, y, w, 1, o.bad ? '#c25040' : o.roll >= 0.995 ? l : m); if (o.roll >= 0.995 && !o.bad) for (const [a, b, s] of [[-1, 0, 3], [0, -1, 1], [0, 1, 1]]) pix.rect(c, PAD + IN - 2 + a, y + b, s, 1, '#ffffff'); }
  if (L.power) { const s = pix.REGION[L.power.school] || { c: '#ffffff', d: '#444a58' }, P = L.power, d = s.d === s.c ? dark(s.c, 0.53) : s.d; /* a look with dark panels has no dark shade of its own */ pix.rect(c, PAD - 2, P.at, IN + 4, P.h, dark(d, 0.42)); pix.rect(c, PAD - 2, P.at, IN + 4, 1, s.c); pix.rect(c, PAD - 2, P.at + P.h - 1, IN + 4, 1, dark(d, 0.8)); pix.rect(c, PAD - 2, P.at, 2, P.h, s.c); pix.icon(c, L.power.school, PAD + 4, P.at + 4, s.c); }
  if (L.set) { pix.rect(c, PAD, L.set.at, IN, 1, '#2c3242'); for (let i = 0; i < L.set.of; i++) pix.rect(c, PAD + IN - (L.set.of - i) * 6, L.set.at + 6, 4, 4, i < L.set.have ? '#7fd8a0' : '#39404f'); }
  for (let i = 0; i < (q.pips?.[1] || 0); i++) { const x = PAD + IN - (q.pips![1] - i) * 7 + 1, on = i < q.pips![0]; pix.rect(c, x, L.kindY + 1, 5, 5, on ? d : '#262c3a'); pix.rect(c, x + 1, L.kindY + 2, 3, 3, on ? l : '#39404f'); } return cv;
}
/** The words go on every frame, so that they can be read aloud and stay sharp. */
function words(c: G2, x: number, y: number, q: Card, L: Lay) {
  const [, , l] = metal(q.rarity), cx = x + PAD; L.name.forEach((s, i) => pix.text(c, s, cx, y + L.nameY + i * L.lh, { font: L.font as any, c: q.rarity === 'cursed' ? '#ff8a7a' : l })); L.sub.forEach((s, i) => pix.text(c, s, cx, y + L.subY + i * pix.LH.tiny, { font: 'tiny', c: '#b9c2cf' })); if (q.kind) pix.text(c, q.kind, cx, y + L.kindY, { font: 'tiny', c: pix.DIM });
  for (const o of L.lines) o.L.forEach((s, i) => pix.text(c, s, cx, y + o.at + i * pix.LH[L.fl], { font: L.fl as any, c: o.bad ? '#ff8a7a' : pix.CREAM })); if (L.power) { const P = L.power, s = pix.REGION[P.school]; P.head.forEach((o, i) => pix.text(c, o, cx + 17, y + P.at + 2 + i * pix.LH.body, { c: s?.c || '#ffffff' })); P.L.forEach((o, i) => pix.text(c, o, cx + 4, y + P.at + 4 + P.head.length * pix.LH.body + i * pix.LH[L.fp], { font: L.fp as any, c: pix.CREAM })); }
  if (L.set) { pix.text(c, L.set.name, cx, y + L.set.at + 2, { c: '#7fd8a0' }); let Y = y + L.set.at + pix.LH.body + 3; for (const p of L.set.L) { pix.rect(c, cx, Y + 3, 3, 3, p.on ? '#7fd8a0' : '#39404f'); for (const s of p.L) { pix.text(c, s, cx + 8, Y, { font: 'tiny', c: p.on ? '#c8f0d4' : '#6d7688' }); Y += pix.LH.tiny; } Y++; } }
  L.say.forEach((s, i) => pix.text(c, s, cx, y + L.sayY + i * pix.LH.tiny, { font: 'tiny', c: pix.DIM }));
}
/** light that wanders over foil */
function foil(c: G2, x: number, y: number, w: number, h: number, rarity: string, t: number) {
  const k = SHINE[rarity]; if (!k) return; const run = w + h * 0.5 + 150, at = (t * 85) % run; if (rarity === 'holo') for (let i = 0; i < h; i += 3) { c.fillStyle = `hsla(${Math.round((i * 3.4 + t * 50) % 360)},85%,65%,.1)`; c.fillRect(x, y + i, w, 2); }
  c.fillStyle = rarity === 'cursed' ? `rgba(255,70,60,${0.16 * k})` : `rgba(255,255,255,${0.17 * k})`; for (let i = 0; i < h; i += 2) for (const [o, s] of [[0, 9], [14, 3]]) { const a = Math.max(0, at - i * 0.5 - o), b = Math.min(w, at - i * 0.5 - o + s); if (b > a) c.fillRect(x + Math.round(a), y + i, Math.round(b - a), 2); }
}

export interface CardLook { /** the clock of the screen, for everything that moves */ t?: number; /** without the light on the foil, for many at once */ still?: boolean; /** turning over: 0 shows the back, 1 the front */ flip?: number; /** light behind the card, 0 to 1 */ glow?: number; /** the height there is for it */ max?: number }
/** Draws a full card with its top left at x, y. It is CARD_W wide and cardHeight() high. */
export function drawCard(c: G2, x: number, y: number, q: Card, o: CardLook = {}) {
  x = Math.round(x); y = Math.round(y); const L = lay(q, o.max), t = o.t || 0, front = () => keep('card' + L.small + q.key, () => paint(q, L)), flip = o.flip ?? 1; if (o.glow) glow(c, x + CARD_W / 2, y + L.h / 2, CARD_W, L.h, q.rarity, t, o.glow);
  if (flip >= 1) { c.fillStyle = 'rgba(6,8,14,.5)'; c.fillRect(x + 3, y + 4, CARD_W, L.h); c.drawImage(front(), x, y); words(c, x, y, q, L); if (!o.still) foil(c, x + 3, y + 3, CARD_W - 6, L.h - 6, q.rarity, t); FACE.edge(c, x, y, CARD_W, L.h, q, o.still ? 0 : t); return; }
  // half way through it is thin: strips of the picture, the near side higher than the far one
  const a = flip * Math.PI, k = Math.cos(a), w = Math.max(2, Math.round(CARD_W * Math.abs(k))), img = k > 0 ? back(q.rarity, L.h) : keep('whole' + L.small + q.key, () => { const cv = pix.mk(CARD_W, L.h), g = cv.getContext('2d')!, H = pix.heard.list; pix.heard.list = null; g.drawImage(front(), 0, 0); words(g, 0, 0, q, L); FACE.edge(g, 0, 0, CARD_W, L.h, q, 0); pix.heard.list = H; return cv; }), X = Math.round(x + (CARD_W - w) / 2), up = Math.sin(a) * 0.09;
  c.imageSmoothingEnabled = false; for (let i = 0; i < w; i += 2) { const u = i / w, s = 1 + up * (k > 0 ? u - 0.5 : 0.5 - u) * 2, h = Math.round(L.h * s); c.drawImage(img, Math.min(CARD_W - 1, u * CARD_W), 0, Math.max(1, (2 / w) * CARD_W), L.h, X + i, y - Math.round((h - L.h) / 2), 2, h); }
  c.fillStyle = `rgba(8,10,18,${(Math.sin(a) * 0.5).toFixed(2)})`; c.fillRect(X, y, w, L.h);
}
const back = (rarity: string, h: number) => keep('back' + rarity + h, () => { const cv = pix.mk(CARD_W, h), g = cv.getContext('2d')!; FACE.back(g, CARD_W, h, rarity); pix.frame(g, 0, 0, CARD_W, h, rarity, 0); return cv; });
/** The small card for grids: SMALL_W by SMALL_H, with nothing outside of that. on marks the chosen one, off one that cannot be chosen. */
export function drawSmall(c: G2, x: number, y: number, q: Card, o: { t?: number; on?: boolean; off?: boolean; count?: number } = {}) {
  x = Math.round(x); y = Math.round(y); const W = SMALL_W, H = SMALL_H; c.drawImage(keep('small' + q.key, () => { const cv = pix.mk(W, H), g = cv.getContext('2d')!, [m, d, l] = metal(q.rarity); pix.rect(g, 0, 0, W, H, '#161a24'); g.drawImage(picture(q, W - 6, 38), 3, 3); pix.rect(g, 3, 41, W - 6, 1, d); pix.rect(g, 3, 42, W - 6, H - 45, dark(d, 0.5)); pix.icon(g, q.icon, 6, 44, l); pix.frame(g, 0, 0, W, H, q.rarity, 0); const n = q.pips?.[0] || 0; for (let i = 0; i < n; i++) pix.rect(g, W - 9 - i * 5, 50, 3, 3, l); if (q.power) { pix.rect(g, W - 13, 4, 9, 9, 'rgba(10,12,20,.75)'); pix.icon(g, q.power.school, W - 13, 4, pix.REGION[q.power.school]?.c || m); } if (q.set) pix.rect(g, W - 9, 44, 3, 3, '#7fd8a0'); return cv; }), x, y);
  if (o.on) { foil(c, x + 3, y + 3, W - 6, 38, q.rarity, o.t || 0); pix.frame(c, x, y, W, H, q.rarity, o.t || 0); const p = Math.sin((o.t || 0) * 6) > 0 ? 1 : 0; for (const [a, b, w, h] of [[p, p, W - p * 2, 1], [p, H - 1 - p, W - p * 2, 1], [p, p, 1, H - p * 2], [W - 1 - p, p, 1, H - p * 2]]) pix.rect(c, x + a, y + b, w, h, pix.CREAM); }
  if (q.fresh) { pix.rect(c, x + 3, y + 3, 6, 6, '#12151e'); pix.rect(c, x + 4, y + 4, 4, 4, pix.LAMP); } if ((o.count || 0) > 1) { const s = '' + o.count, w = pix.width(s, 'tiny') + 4; pix.rect(c, x + W - w - 3, y + 30, w, 9, 'rgba(10,12,20,.85)'); pix.text(c, s, x + W - w - 1, y + 31, { font: 'tiny', c: pix.CREAM }); } if (o.off) { c.fillStyle = 'rgba(14,16,24,.62)'; c.fillRect(x, y, W, H); }
}
/** Light from behind: beams that turn slowly, and a halo in dots. k is how much of it. */
export function glow(c: G2, cx: number, cy: number, w: number, h: number, rarity: string, t: number, k = 1) {
  const s = SHINE[rarity] || 0.2, [m, , l] = metal(rarity), col = rarity === 'cursed' ? '#d0303a' : m, R = Math.round(Math.max(w, h) * 0.78), pic = keep('halo' + rarity + R, () => { const cv = pix.mk(R * 2, R * 2), g = cv.getContext('2d')!; g.fillStyle = col; for (let y = 0; y < R * 2; y += 2) for (let x = 0; x < R * 2; x += 2) { const d = Math.hypot(x - R, y - R) / R; if (d < 1 && (B4[((y >> 1) & 3) * 4 + ((x >> 1) & 3)] + 0.5) / 16 < (1 - d) ** 1.3 * 1.15) g.fillRect(x, y, 2, 2); } return cv; });
  c.globalAlpha = clamp(k * s * (0.42 + 0.08 * Math.sin(t * 3))); c.drawImage(pic, Math.round(cx - R), Math.round(cy - R)); const n = Math.round(5 + s * 9);
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + t * (i & 1 ? 0.16 : -0.1), far = R * (1.02 + 0.22 * Math.sin(t * 1.3 + i * 2)) * (0.6 + 0.4 * k); c.fillStyle = rarity === 'holo' ? `hsl(${Math.round((i * 47 + t * 40) % 360)},75%,72%)` : i % 3 ? col : l; for (let d = 30; d < far; d += 3) { const z = 1 + ((d / far) * 5) | 0; c.globalAlpha = clamp(k * s * 0.55 * (1 - d / far)); c.fillRect(Math.round(cx + Math.cos(a) * d - z / 2), Math.round(cy + Math.sin(a) * d - z / 2), z, z); } } c.globalAlpha = 1;
}
/** A card, and beside it the one it would replace with everything that would change. diff says it in words. */
export function drawCompare(c: G2, x: number, y: number, w: number, h: number, q: Card, other: Card | null, diff: { text: string; good: boolean }[], t: number, say: { now: string; none: string } = { now: 'Worn now', none: 'Nothing there now' }) {
  drawCard(c, x, y, q, { t, max: h }); const X = x + CARD_W + 10, side = x + w - X; if (side < 60) return; let Y = y + 2;
  if (other) { drawSmall(c, X, y, other); pix.text(c, say.now, X + SMALL_W + 7, Y, { font: 'tiny', c: pix.DIM, max: side - SMALL_W - 7 }); pix.text(c, other.name, X + SMALL_W + 7, Y + pix.LH.tiny + 2, { c: metal(other.rarity)[2], max: side - SMALL_W - 7 }); Y = y + SMALL_H + 8; } else { pix.text(c, say.none, X, Y, { font: 'tiny', c: pix.DIM }); Y += pix.LH.tiny + 4; } if (diff.length) { pix.rect(c, X, Y - 4, side, 1, '#39404f'); }
  drawDiff(c, X, Y, side, y + h - Y, diff);
}
/** What would get better and what worse, with an arrow each. Returns the height. */
export function drawDiff(c: G2, x: number, y: number, w: number, h: number, diff: { text: string; good: boolean }[]) { const f = w < 100 ? 'tiny' : 'body', lh = pix.LH[f]; let Y = y; for (const d of diff) { const L = pix.wrap(d.text, w - 12, f), C = d.good ? '#8fe0a0' : '#ff8a7a'; if (Y + L.length * lh > y + h) break; for (let i = 0; i < 4; i++) pix.rect(c, x + 3 - i, Y + (d.good ? 4 + i : 8 - i) - (f === 'tiny' ? 2 : 0), 1 + i * 2, 1, C); L.forEach((s, i) => pix.text(c, s, x + 11, Y + i * lh, { c: C, font: f })); Y += L.length * lh + (f === 'tiny' ? 3 : 1); } return Y - y; }
