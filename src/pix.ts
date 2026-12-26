// UI kit: pixel fonts, panels, icons, button prompts, card frames. Everything snaps to base pixels. Colours, typefaces and schools come from game/theme.ts.
import { hash } from './util';
import { label as keyLabel } from './binds'; import { done, lang, onLang, pieces, tr } from './lang'; import type { Input } from './api'; import * as T from '../game/theme'; import { SCHOOLS, TITLE } from '../game/theme'; import { look, type Colors, type Face, type Style } from './style';
export type G2 = CanvasRenderingContext2D;
/** The colours of the look in use. They change when the look does, so read them while you draw and do not keep them. */
export let INK: string = T.INK, SOFT: string = T.SOFT, PAPER: string = T.PAPER, PAPER2: string = T.PAPER2, NIGHT: string = T.NIGHT, LAMP: string = T.LAMP, BITE: string = T.BITE, BONE: string = T.BONE, CREAM: string = T.CREAM, DIM: string = T.DIM, TICKET: string = T.TICKET, GOOD: string = T.GOOD, BAD: string = T.BAD, HAIR: string = T.HAIR;
/** behind a list, a row in it, the chosen row and its words, and the outline of words over the picture */
export let BOARD = 'rgba(12,14,22,.86)', WELL = 'rgba(24,26,38,.85)', PICK = 'rgba(240,168,60,.22)', PICKED = '#fff3cf', EDGE = '#0c0e14';
const HOUSE: Colors = { INK, SOFT, PAPER, PAPER2, NIGHT, LAMP, BITE, BONE, CREAM, DIM, TICKET, GOOD, BAD, HAIR, BOARD, WELL, PICK, PICKED, EDGE };
let FONTS: Record<string, Face> = T.FONTS, PANEL: string = T.PANEL; const DARK = Object.fromEntries(Object.entries(SCHOOLS).map(([k, v]) => [k, v.d])), DRAWN: Record<string, string> = {};
const bright = (c: string) => parseInt(c.slice(1, 3), 16) * .3 + parseInt(c.slice(3, 5), 16) * .59 + parseInt(c.slice(5, 7), 16) * .11;
/** true when panels are dark and carry light words */ export const darkPaper = () => bright(PAPER) < bright(INK);
/** Changes the look of everything, now. null is the look of game/theme.ts. Its typefaces have to be there: loadFaces(style) first. */
export function setStyle(s: Style | null) {
  look.now = s; const c = { ...HOUSE, ...s?.colors }; ({ INK, SOFT, PAPER, PAPER2, NIGHT, LAMP, BITE, BONE, CREAM, DIM, TICKET, GOOD, BAD, HAIR, BOARD, WELL, PICK, PICKED, EDGE } = c);
  FONTS = { ...T.FONTS, ...s?.fonts }; Object.assign(LH, T.LINE, s?.line); PANEL = s?.panel ? 'plate' : T.PANEL; lacks = new Set(s?.lacks || '');
  for (const k in SCHOOLS) SCHOOLS[k].d = darkPaper() ? SCHOOLS[k].c : DARK[k]; // the dark shade is for light panels
  for (const k in DRAWN) ICON[k] = DRAWN[k]; for (const k in s?.icons) { if (ICON[k]) DRAWN[k] ??= ICON[k]; ICON[k] = s!.icons![k]; } pc.clear(); tc.clear(); fresh();
}
/** the schools of game/theme.ts under the name the engine uses for them */
export const REGION = SCHOOLS;
export const ICON: Record<string, string> = {
  cloth: '.........|.#####...|.######..|.#######.|.#######.|.##.####.|.#..####.|....###..|.........', hat: '.........|...###...|..#####..|.#######.|.#######.|#########|.........|.........|.........', coat: '..##.##..|.#######.|####.####|##.#.#.##|##.#.#.##|...#.#...|..##.##..|..##.##..|.........', glove: '..#.#.#..|..#.#.#..|..#####..|#.#####..|#######..|.######..|..####...|..####...|.........', boot: '..###....|..###....|..###....|..###....|..#####..|..######.|..######.|..#.##.#.|.........', charm: '...###...|..#...#..|..#...#..|...###...|....#....|...###...|..#####..|...###...|.........', coin: '..#####..|.##...##.|##..#..##|##.##..##|##..#..##|##.###.##|.##...##.|..#####..|.........',
  heart: '.........|.##...##.|####.####|#########|#########|.#######.|..#####..|...###...|....#....', bolt: '.....##..|....##...|...##....|..#####..|....##...|...##....|..##.....|.##......|.........',
  scrap: '...##....|.######..|.##..##..|##....##.|##....##.|.##..###.|.####.###|...##..##|.........', fuel: '..####...|.#....#.#|.#....###|.######.#|.######.#|.######.#|.######..|.######..|.........', bandage: '.........|...##....|...##....|.######..|.######..|...##....|...##....|.........|.........',
  food: '..#...#..|...#.#...|.#######.|.#######.|.#######.|.#######.|..#####..|.........|.........', shells: '.##..##..|.##..##..|.##..##..|.##..##..|.##..##..|.........|.##..##..|.........|.........', battery: '..#...#..|#########|#.......#|#.#...#.#|####.####|#.#.....#|#.......#|#########|.........',
  flag: '.##......|.######..|.#######.|.######..|.#####...|.##......|.##......|.##......|####.....',
  door: '.#######.|.#.....#.|.#.....#.|.#.....#.|.#...#.#.|.#.....#.|.#.....#.|.#.....#.|#########', bell: '....#....|..#####..|..#####..|..#####..|..#####..|.#######.|#########|.........|...###...', speaker: '...##....|..###..#.|#####...#|#####.#.#|#####.#.#|#####.#.#|#####...#|..###..#.|...##....', screen: '#########|#.......#|#.##....#|#.......#|#.####..#|#.......#|#########|...###...|.#######.',
  eye: '.........|..#####..|.#.###.#.|#.##.##.#|#.#####.#|.#.###.#.|..#####..|.........|.........', skull: '..#####..|.#######.|#..###..#|#..###..#|####.####|.#######.|..#.#.#..|..#.#.#..|.........', star: '....#....|....#....|...###...|#########|.#######.|..#####..|..##.##..|.##...##.|.#.....#.', pin: '...###...|..#####..|..#####..|..#####..|...###...|....#....|....#....|....#....|....#....',
  car: '.........|..#####..|.#.#.#.#.|#########|#########|##.###.##|.#.....#.|.........|.........', moon: '...####..|..##.....|.##......|.##......|.##......|.##.....#|..##...##|...####..|.........', sun: '....#....|.#.....#.|...###...|..#####..|#.#####.#|..#####..|...###...|.#.....#.|....#....', people: '..##.##..|..##.##..|.........|.###.###.|####.####|####.####|.##...##.|.##...##.|.........', light: '...###...|..#####..|..#####..|..#####..|...###...|.........|...###...|...###...|....#....', dog: '.##......|####.....|#####...#|.########|.#######.|.#######.|.##...##.|.##...##.|.........', house: '....#....|...###...|..#####..|.#######.|#########|.##...##.|.##.#.##.|.##.#.##.|.##.#.##.', badge: '.........|#..###..#|#########|#########|.#######.|.#######.|..#####..|...###...|....#....', phone: '..##.....|.###.....|.###.....|.##......|.##......|..##..##.|...######|....####.|.........', lock: '..###....|.#...#...|.#...#...|#######..|###.###..|###.###..|#######..|.........|.........',
};
const had = new Set<string>();
/** fetches the typefaces of a look */ export const loadFaces = (s: Style) => load(Object.values(s.fonts || {}));
export async function load(faces: Face[] = Object.values(T.FONTS)) { await Promise.all(faces.map(async ([n, , , u]) => { if (had.has(n)) return; had.add(n); const f = new FontFace(n, `url(${u})`, { featureSettings: '"lnum" 1' } as any); await f.load(); (document as any).fonts.add(f); })); }
export const mk = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, w | 0); c.height = Math.max(1, h | 0); return c; };
/** Tiny5's 9 reads as a 3 from the couch, so it gets its own pixels. */
export function fillText(g: CanvasRenderingContext2D, s: string, x: number, y: number, tinyFont: boolean, body = false) {
  if (!(tinyFont && s.includes('9')) && !(body && s.includes('+'))) { g.fillText(s, x, y); return; }
  const put = (rows: string[], X: number, top: number) => rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') g.fillRect(X + i, top + j, 1, 1); });
  if (body) { const L = s.split('+'); let i = 0; L.forEach((q, n) => { if (n) { put(['..#..', '..#..', '#####', '..#..', '..#..'], Math.round(x + g.measureText(s.slice(0, i)).width) + 1, y - 7); i++; } g.fillText(q, x + g.measureText(s.slice(0, i)).width, y); i += q.length; }); return; }
  for (const ch of s) { const w = Math.round(g.measureText(ch).width); if (ch === '9') put(['.##.', '#..#', '.###', '...#', '.##.'], x, y - 5); else g.fillText(ch, x, y); x += w; }
}
let meas: G2 | null = null; const wc = new Map<string, number>(), sc = new Map<string, HTMLCanvasElement>();
export interface TO { font?: 'body' | 'head' | 'tiny' | 'big' | 'logo'; c?: string; max?: number; align?: 'left' | 'center' | 'right'; shadow?: string; a?: number; lh?: number; /** a name or the label of a key: the same in every language */ raw?: boolean }
/** A letter that the game's typeface lacks is drawn with the one its language brings along. The line is cut where one ends and the other begins. */
let odd: Set<string> | null = null; /** signs only the typefaces of theme.ts have */ let lacks = new Set<string>(); /** which file a sign comes from: the look, the language, theme.ts */ const enum From { Look, Lang, House }
const faceOf = (font: string, from: From): Face | [string, number, number] => { const a = from === From.Lang ? lang.pack.letters?.files[font] : null; return a ? [`more-${lang.id}-${font}`, a[1], a[2]] : (from === From.House ? T.FONTS : FONTS)[font]; }, fontOf = (font: string, from: From) => { const f = faceOf(font, from); return `${f[1]}px ${f[0]}, sans-serif`; };
function runs(s: string): [string, From][] { if (!odd && !lacks.size) return [[s, From.Look]]; const out: [string, From][] = [], signs = [...s]; signs.forEach((c, i) => { const own = odd?.has(c) || (c === ' ' && (odd?.has(signs[i - 1]) || odd?.has(signs[i + 1]))) ? From.Lang : lacks.has(c) ? From.House : From.Look, l = out[out.length - 1]; if (l && l[1] === own) l[0] += c; else out.push([c, own]); }); return out; }
const span = (g: G2, s: string, font: string) => runs(s).reduce((x, [q, own]) => { g.font = fontOf(font, own); return x + g.measureText(q).width; }, 0);
/** counts up when words or letters change. Put it in the key of a picture you keep that has text on it */
export let era = 0; const fresh = () => { era++; wc.clear(); sc.clear(); };
/** fetches the letters of the language in use, if it needs more than the game has */
onLang((p) => { const l = p.letters; odd = null; fresh(); if (l && typeof FontFace !== 'undefined') Promise.all(Object.entries(l.files).map(async ([k, [u]]) => { const f = new FontFace(`more-${p.id}-${k}`, `url(${u})`); await f.load(); (document as any).fonts.add(f); })).then(() => { if (lang.pack === p) { odd = new Set(l.chars); fresh(); } }, () => { /* the system's own letters stay */ }); });
/** How wide a text will be, in the language of the player. */
export function width(s: string, font = 'body', /** a name: the same in every language */ raw = false) { return wide(raw ? s : tr(s), font); }
function wide(s: string, font: string) { const k = font + s; let w = wc.get(k); if (w === undefined) { meas ||= mk(1, 1).getContext('2d')!; w = Math.ceil(span(meas, s, font)); if (wc.size > 6000) wc.clear(); wc.set(k, w); } return w; }
function glyphs(s: string, font: string, c: string) {
  const k = font + c + s; let cv = sc.get(k); if (cv) return cv; const f = FONTS[font], w = wide(s, font) + 2; cv = mk(w, Math.ceil(f[1] * 1.3)); const g = cv.getContext('2d', { willReadFrequently: true })!; g.fillStyle = c; g.textBaseline = 'alphabetic';
  let X = 0; for (const [q, from] of runs(s)) { g.font = fontOf(font, from); const base = faceOf(font, from)[2]; if (from !== From.Lang) { const house = FONTS[font] === T.FONTS[font] || from === From.House; fillText(g, q, Math.round(X), base, font === 'tiny' && house, font === 'body' && house); } else { g.fillText(q, Math.round(X), base); if (lang.pack.letters!.bold?.includes(font)) g.fillText(q, Math.round(X) + 1, base); } X += g.measureText(q).width; }
  const im = g.getImageData(0, 0, cv.width, cv.height), d = im.data, r = parseInt(c.slice(1, 3), 16), gg = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16), bite = look.now?.bite?.[font as 'body'] ?? (font === 'body' ? 96 : 110); for (let i = 0; i < d.length; i += 4) { const on = d[i + 3] > bite; d[i] = r; d[i + 1] = gg; d[i + 2] = b; d[i + 3] = on ? 255 : 0; } g.putImageData(im, 0, 0);
  if (sc.size > 900) { const it = sc.keys(); for (let i = 0; i < 300; i++) sc.delete(it.next().value!); } sc.set(k, cv); return cv;
}
/** Cuts a text into lines, in the language of the player. */
export function wrap(s: string, max: number, font = 'body') {
  const out: string[] = []; for (const para of tr(String(s)).split('\n')) { let l = ''; for (let [w, gap] of pieces(para)) { const t = l && gap ? l + ' ' + w : l + w; if (l && wide(t, font) > max) { out.push(done(l)); l = w; } else l = t;
    while (lang.id !== 'en' && wide(l, font) > max && l.length > 3) { let n = l.length - 1; while (n > 2 && wide(l.slice(0, n) + '-', font) > max) n--; out.push(done(l.slice(0, n) + '-')); l = l.slice(n); } } out.push(done(l)); } return out; // some languages have words longer than a column
}
/** Shortens a text to a width in pixels. */
export function cut(s: string, max: number, font = 'body'): string { s = tr(s); if (wide(s, font) <= max) return done(s); while (s.length > 1 && wide(s + '...', font) > max) s = s.slice(0, -1); return done(s.trimEnd() + '...'); }
export const LH: Record<string, number> = { ...T.LINE };
export { done, tr } from './lang';
/** while a screen is drawn for somebody who hears it, every text goes in here: [text, x, y] */ export const heard: { list: [string, number, number][] | null } = { list: null };
/** Draws text with its top left at x,y. Wraps when max is given. Returns the height used. */
export function text(g: G2, s: string, x: number, y: number, o: TO = {}) {
  const font = o.font || 'body', c = o.c || INK, lh = o.lh || LH[font], lines = o.max ? wrap(s, o.max, font) : [o.raw ? s : tr(String(s))]; if (o.a !== undefined) g.globalAlpha = o.a;
  lines.forEach((l, i) => { if (!l) return; const w = wide(l, font), X = Math.round(o.align === 'center' ? x - w / 2 : o.align === 'right' ? x - w : x), Y = Math.round(y + i * lh); if (heard.list) heard.list.push([l, X, Y]); if (o.shadow) { const s2 = glyphs(l, font, o.shadow); g.drawImage(s2, X + 1, Y + 1); } g.drawImage(glyphs(l, font, c), X, Y); });
  if (o.a !== undefined) g.globalAlpha = 1; return lines.length * lh;
}
/** icons that were drawn before, by shape, colour and size */ const ic = new Map<string, HTMLCanvasElement>();
export function icon(g: G2, k: string, x: number, y: number, c: string, s = 1) { const p = REGION[k]?.icon || ICON[k]; if (!p) return; const n = p + c + s; let cv = ic.get(n);
  if (!cv) { const R = p.split('|'); cv = mk(Math.max(1, ...R.map((r) => r.length)) * s, R.length * s); const q = cv.getContext('2d')!; q.fillStyle = c; R.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '#') q.fillRect(i * s, j * s, s, s); }); if (ic.size > 500) ic.clear(); ic.set(n, cv); } g.drawImage(cv, x | 0, y | 0); }
export function rect(g: G2, x: number, y: number, w: number, h: number, c: string) { g.fillStyle = c; g.fillRect(x | 0, y | 0, w | 0, h | 0); }
export function line(g: G2, x0: number, y0: number, x1: number, y1: number, c: string, w = 1) { g.fillStyle = c; x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1); const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1), o = w >> 1; for (let i = 0; i <= n; i++) g.fillRect(Math.round(x0 + (x1 - x0) * i / n) - o, Math.round(y0 + (y1 - y0) * i / n) - o, w, w); }
const pc = new Map<string, HTMLCanvasElement>();
/** A clean plate with cut corners, a lit top edge and a dark foot. */
function plate(w: number, h: number, c: string) { const cv = mk(w, h), q = cv.getContext('2d')!; q.fillStyle = c; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(255,255,255,.45)'; q.fillRect(0, 0, w, 1); q.fillStyle = 'rgba(255,255,255,.16)'; q.fillRect(0, 1, 1, h - 2); q.fillRect(0, 1, w, 1); q.fillStyle = 'rgba(10,14,22,.34)'; q.fillRect(0, h - 1, w, 1); q.fillRect(w - 1, 1, 1, h - 2); q.fillStyle = 'rgba(10,14,22,.1)'; q.fillRect(0, h - 2, w, 1); const n = Math.min(4, h >> 2); for (let i = 0; i < n; i++) { q.clearRect(w - n + i, i, n - i, 1); q.clearRect(0, h - 1 - i, n - i, 1); } return cv; }
/** A panel in the style theme.ts picked: a clean plate, or worn paper with a torn edge. Cached by size and seed. */
export function paper(g: G2, x: number, y: number, w: number, h: number, o: { seed?: number; c?: string; tape?: boolean; shadow?: boolean; /** board is the dark one that lists stand on */ kind?: 'paper' | 'board' | 'ticket' } = {}) {
  w |= 0; h |= 0; const c = o.c || (o.kind === 'board' ? BOARD : PAPER), k = [w, h, o.seed || 0, c, o.kind].join(); let cv = pc.get(k);
  if (!cv && look.now?.panel) { cv = mk(w, h); look.now.panel(cv.getContext('2d')!, w, h, c, o.kind || 'paper', o.seed || 0); if (pc.size > 120) pc.clear(); pc.set(k, cv); }
  if (!cv && PANEL === 'plate') { cv = plate(w, h, c); if (pc.size > 120) pc.clear(); pc.set(k, cv); }
  if (!cv) { cv = mk(w, h); const q = cv.getContext('2d')!; q.fillStyle = c; q.fillRect(0, 0, w, h); const sd = o.seed || 0;
    for (let i = 0; i < w * h / 26; i++) { const a = hash(i, 1, sd) * w | 0, b = hash(i, 2, sd) * h | 0; q.fillStyle = hash(i, 3, sd) > .5 ? 'rgba(80,50,20,.07)' : 'rgba(255,250,230,.12)'; q.fillRect(a, b, 1 + (hash(i, 4, sd) * 3 | 0), 1); }
    for (let i = 0; i < w; i++) { q.fillStyle = 'rgba(70,45,20,.18)'; q.fillRect(i, h - 1 - (hash(i >> 1, 5, sd) * 2 | 0), 1, 3); q.fillRect(i, 0, 1, hash(i >> 2, 6, sd) * 2 | 0); if (hash(i >> 1, 7, sd) > .8) q.clearRect(i, h - 1, 1, 1); if (hash(i >> 1, 8, sd) > .86) q.clearRect(i, 0, 1, 1); }
    for (let i = 0; i < h; i++) { q.fillStyle = 'rgba(70,45,20,.16)'; q.fillRect(0, i, 1 + (hash(i >> 1, 9, sd) * 2 | 0), 1); q.fillRect(w - 1 - (hash(i >> 1, 10, sd) * 2 | 0), i, 3, 1); if (hash(i >> 1, 11, sd) > .85) q.clearRect(0, i, 1, 1); if (hash(i >> 1, 12, sd) > .85) q.clearRect(w - 1, i, 1, 1); }
    if (pc.size > 120) pc.clear(); pc.set(k, cv); }
  if (o.shadow !== false) { g.fillStyle = 'rgba(8,8,16,.45)'; g.fillRect((x | 0) + 2, (y | 0) + 3, w, h); } g.drawImage(cv, x | 0, y | 0);
  if (o.tape && PANEL === 'plate') { rect(g, (x | 0) + (w >> 1) - 14, y | 0, 28, 2, LAMP); return; }
  if (o.tape) { g.fillStyle = 'rgba(214,190,120,.75)'; g.fillRect((x | 0) + (w >> 1) - 14, (y | 0) - 4, 28, 8); g.fillStyle = 'rgba(255,240,190,.4)'; g.fillRect((x | 0) + (w >> 1) - 14, (y | 0) - 4, 28, 1); }
}
export const RAR: Record<string, [string, string, string]> = { steel: ['#8b949b', '#5b646c', '#c4ccd1'], bronze: ['#b2733c', '#74431f', '#e0a56c'], silver: ['#c7d2da', '#7f8f9b', '#ffffff'], gold: ['#e3b341', '#94691a', '#fff0a8'], cursed: ['#5d1a20', '#2c0d12', '#b3262e'], holo: ['#7fd8d0', '#3a5a9a', '#f4f0ff'] };
export const RARITIES = ['steel', 'bronze', 'silver', 'gold', 'cursed', 'holo'];
/** four pixels of a rainbow edge, i pixels along the way around */
const q0 = (g: G2, x: number, y: number, w: number, h: number, i: number, t: number) => { g.fillStyle = `hsl(${Math.round((i * 1.6 + t * 70) % 360)},70%,72%)`; if (i < w) g.fillRect(x + i, y, Math.min(4, w - i), 2); else if ((i -= w) < h) g.fillRect(x + w - 2, y + i, 2, Math.min(4, h - i)); else if ((i -= h) < w) g.fillRect(x + w - Math.min(i + 4, w), y + h - 2, 4, 2); else if ((i -= w) < h) g.fillRect(x, y + h - Math.min(i + 4, h), 2, 4); };
/** A metal card edge around x,y,w,h; the glint moves with t. */
export function frame(g: G2, x: number, y: number, w: number, h: number, rarity: string, t = 0) { const [c, d, l] = RAR[rarity] || RAR.steel; x |= 0; y |= 0; w |= 0; h |= 0; rect(g, x, y, w, 2, l); rect(g, x, y, 2, h, l); rect(g, x, y + h - 2, w, 2, d); rect(g, x + w - 2, y, 2, h, d); rect(g, x + 1, y + 1, w - 2, 1, c); rect(g, x + 1, y + 1, 1, h - 2, c); if (rarity === 'gold' || rarity === 'silver') { const p = (t * 60) % (w + h + 80); if (p < w) rect(g, x + p, y, Math.min(8, w - p), 2, '#fff'); else if (p < w + h) rect(g, x + w - 2, y + p - w, 2, Math.min(8, h - p + w), '#fff'); } if (rarity === 'holo') for (let i = 0; i < w + h; i += 4) { q0(g, x, y, w, h, i, t); q0(g, x, y, w, h, i + w + h, t); } if (rarity === 'cursed') for (let i = 0; i < 6; i++) rect(g, x + hash(i, w, 1) * w, y + (i & 1 ? 0 : h - 2), 3, 2, '#120507'); }
const PADC: Record<string, string> = { A: '#6cbf4b', B: '#d8483e', X: '#4a8fd8', Y: '#e8b52e' };
export const KEYS: Record<string, [string, string]> = { // action: pad, keyboard
  ok: ['A', 'Enter'], back: ['B', 'Esc'], use: ['A', 'E'], alt: ['X', 'X'], alt2: ['Y', 'Y'], attack: ['RT', 'LMB'], ready: ['LT', 'RMB'], dodge: ['RB', 'Space'], sprint: ['RB', 'Shift'], shove: ['X', 'Q'], reload: ['X', 'R'], swap: ['Y', 'C'], crouch: ['B', 'Ctrl'], cards: ['LB', '1-4'], heal: ['↑', 'H'], torch: ['←', 'F'], throw: ['→', 'G'], skills: ['View', 'Tab'], map: ['View', 'M'], bag: ['Menu', 'I'], journal: ['Menu', 'J'], pageL: ['LB', 'Z'], pageR: ['RB', 'V'], zoomIn: ['RT', '+'], zoomOut: ['LT', '-'], move: ['LS', 'WASD'], gas: ['RT', 'W'], brake: ['LT', 'S'], horn: ['RS', 'H'], lights: ['Y', 'F'], exit: ['A', 'E'], scan: ['RS', 'Alt'] };
/** the four shapes on a PlayStation pad, by the place of the button */
const SHAPE: Record<string, [string, string]> = { A: ['#...#|.#.#.|..#..|.#.#.|#...#', '#8fb0ff'], B: ['.###.|#...#|#...#|#...#|.###.', '#ff8a8a'], X: ['#####|#...#|#...#|#...#|#####', '#f0a0d8'], Y: ['..#..|.#.#.|.#.#.|#...#|#####', '#7fe0b0'] };
/** the name of the button or key for an action, as this player has set it */
export const keyFor = (action: string, inp: { pad: boolean }) => keyLabel(action, (KEYS[action] || [action, action])[inp.pad ? 0 : 1], inp.pad, inp);
/** A button prompt that follows the last used device. Returns its width. */
export function prompt(g: G2, action: string, x: number, y: number, inp: { pad: boolean } | Input, label?: string, c = CREAM) {
  const s = keyFor(action, inp), fam = (inp as any).family; x |= 0; y |= 0; let w: number;
  if (inp.pad && PADC[s] && fam === 'sony') { w = 11; g.fillStyle = '#17181c'; g.fillRect(x + 2, y, 7, 11); g.fillRect(x, y + 2, 11, 7); g.fillRect(x + 1, y + 1, 9, 9); SHAPE[s][0].split('|').forEach((q, j) => { for (let i = 0; i < 5; i++) if (q[i] === '#') rect(g, x + 3 + i, y + 3 + j, 1, 1, SHAPE[s][1]); }); }
 
  else if (inp.pad && PADC[s]) { w = 11; g.fillStyle = '#17181c'; g.fillRect(x + 2, y, 7, 11); g.fillRect(x, y + 2, 11, 7); g.fillRect(x + 1, y + 1, 9, 9); g.fillStyle = fam === 'nintendo' ? '#5a606c' : PADC[s]; g.fillRect(x + 3, y + 1, 5, 9); g.fillRect(x + 1, y + 3, 9, 5); g.fillRect(x + 2, y + 2, 7, 7); text(g, s, x + 4, y + 2, { font: 'tiny', c: '#ffffff' }); }
  else if (s === '↑' || s === '↓' || s === '←' || s === '→') { w = 11; rect(g, x + 4, y, 3, 11, '#3a3f48'); rect(g, x, y + 4, 11, 3, '#3a3f48'); const d = s === '↑' ? [4, 0] : s === '↓' ? [4, 7] : s === '←' ? [0, 4] : [7, 4]; rect(g, x + d[0], y + d[1], d[0] % 7 ? 3 : 4, d[1] % 7 ? 3 : 4, LAMP); }
  else { w = wide(s, 'tiny') + 7; rect(g, x, y, w, 11, '#17181c'); rect(g, x + 1, y, w - 2, 9, '#d8d2c0'); rect(g, x + 1, y + 9, w - 2, 1, '#8d8674'); text(g, s, x + 4, y + 1, { font: 'tiny', c: '#1c1d21', raw: true }); }
  if (label) { text(g, label, x + w + 4, y - 1, { c, shadow: c === INK ? undefined : '#0c0e14' }); w += 4 + width(label); } return w;
}
/** A row of prompts along the bottom of a screen: [['ok','Take'],['back','Close']] */
export function prompts(g: G2, list: [string, string][], x: number, y: number, inp: { pad: boolean }, c = CREAM, align: 'left' | 'right' = 'left') { if (align === 'right') { let w = 0; for (const [a, l] of list) { const s = keyFor(a, inp); w += (inp.pad && PADC[s] || /[↑↓←→]/.test(s) ? 11 : wide(s, 'tiny') + 7) + 4 + width(l) + 12; } x -= w - 12; } for (const [a, l] of list) x += prompt(g, a, x, y, inp, l, c) + 12; }
export function bar(g: G2, x: number, y: number, w: number, h: number, k: number, c: string, back = '#1b1d25') { if (look.now?.meter && h > 3) { look.now.meter(g, x | 0, y | 0, w | 0, h | 0, Math.max(0, Math.min(1, k)), c); return; } rect(g, x - 1, y - 1, w + 2, h + 2, '#0c0e14'); rect(g, x, y, w, h, back); const f = Math.max(0, Math.min(w, Math.round(w * k))); rect(g, x, y, f, h, c); rect(g, x, y, f, 1, 'rgba(255,255,255,.28)'); }
export function dim(g: G2, W: number, H: number, a = .72) { if (look.now?.dim) { look.now.dim(g, W, H, a, performance.now() / 1000); return; } g.fillStyle = `rgba(12,12,22,${a})`; g.fillRect(0, 0, W, H); }

/** Small painted objects for the health and stamina bars: letters are colours, a dot is nothing. */
const ART: Record<string, [string, Record<string, string>]> = {
  heart: ['..kkk.kkk..|.krrrkrrrk.|krwrrrrrrrk|krrrrrrrrrk|krrrrrrrrdk|.krrrrrrdk.|..krrrrdk..|...krrdk...|....kdk....|.....k.....', { k: '#3a1218', r: '#d22c3a', w: '#ff9a94', d: '#8f1c2c' }],
  boot: ['...kkkkk...|...kbbdk...|...kbbdk...|...kbbdk...|..kkbbdk...|.kbbbbddk..|kbblbbbbdkk|kbbbbbbbbdk|kyyyyyyyyyk|.kkkkkkkkk.', { k: '#2a1a14', b: '#a4643a', l: '#e0a868', d: '#6b3c22', y: '#c99a55' }],
};
export function sprite(g: G2, k: string, x: number, y: number) { const a = ART[k]; if (!a) return; x |= 0; y |= 0; a[0].split('|').forEach((r, j) => { for (let i = 0; i < r.length; i++) { const c = a[1][r[i]]; if (c) { g.fillStyle = c; g.fillRect(x + i, y + j, 1, 1); } } }); }
/** A strip of panel with a painted icon and a bar cut into segments. */
export function strip(g: G2, x: number, y: number, w: number, art: string, k: number, c: string, o: { ghost?: number; n?: number; seed?: number } = {}) {
  paper(g, x, y, w, 15, { seed: o.seed || 1 }); sprite(g, art, x + 4, y + 2); const X = x + 20, W = w - 26, n = o.n || 10; rect(g, X - 1, y + 3, W + 2, 9, '#1a1a22'); rect(g, X, y + 4, W, 7, '#343440'); const f = Math.round(W * Math.max(0, Math.min(1, k))), q = Math.round(W * Math.max(0, Math.min(1, o.ghost || 0)));
  if (q > f) rect(g, X + f, y + 4, q - f, 7, '#e8c98a'); rect(g, X, y + 4, f, 7, c); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(X, y + 4, f, 2); g.fillStyle = 'rgba(0,0,0,.22)'; g.fillRect(X, y + 9, f, 2); g.fillStyle = '#1a1a22'; for (let i = 1; i < n; i++) g.fillRect(X + Math.round(W * i / n), y + 4, 1, 7);
}
const tc = new Map<string, HTMLCanvasElement>();
/** A name tag for a weapon. On paper it is a manila ticket with a ring and string; as a plate it is a clean label with a hole. x,y is the top left of the card itself. */
export function ticket(g: G2, x: number, y: number, w: number, h: number, seed = 1, o: { stub?: number; side?: 'l' | 't'; shadow?: boolean; c?: string } = {}) {
  w |= 0; h |= 0; x |= 0; y |= 0; const k = [w, h, seed, o.stub, o.side, o.c].join(); let cv = tc.get(k); if (!cv) { cv = mk(w, h); const q = cv.getContext('2d')!; paper(q, 0, 0, w, h, { seed: seed + 20, shadow: false, c: o.c || TICKET, kind: 'ticket' }); const cut = o.side === 't' ? 9 : Math.min(10, h >> 2); for (let i = 0; i < cut; i++) { if (o.side === 't') { q.clearRect(0, i, cut - i, 1); q.clearRect(w - cut + i, i, cut - i, 1); } else { q.clearRect(0, i, cut - i, 1); q.clearRect(0, h - 1 - i, cut - i, 1); } }
    q.fillStyle = 'rgba(110,70,30,.4)'; if (o.stub) for (let i = 3; i < h - 2; i += 4) q.fillRect(w - o.stub, i, 1, 2); const hx = o.side === 't' ? w >> 1 : 8, hy = o.side === 't' ? 8 : h >> 1; if (PANEL === 'paper') { q.fillStyle = '#8a5a2c'; q.fillRect(hx - 3, hy - 2, 7, 5); q.fillRect(hx - 2, hy - 3, 5, 7); q.fillStyle = '#d8a24a'; q.fillRect(hx - 2, hy - 2, 5, 5); } q.fillStyle = '#17181c'; q.fillRect(hx - 1, hy - 1, 3, 3); if (tc.size > 80) tc.clear(); tc.set(k, cv); }
  if (o.shadow !== false) { g.fillStyle = 'rgba(8,8,16,.45)'; g.fillRect(x + 10, y + 3, w - 8, h); } g.drawImage(cv, x, y); if (PANEL === 'plate') return; const S = '#c9ab74', S2 = '#7d6238'; if (o.side === 't') { const X = x + (w >> 1); for (const [c, d] of [[S2, 1], [S, 0]] as any) { line(g, X + d, y + 7, X + 5 + d, y - 7, c); line(g, X + d, y + 7, X - 3 + d, y - 8, c); } } else { const Y = y + (h >> 1); for (const [c, d] of [[S2, 1], [S, 0]] as any) { line(g, x + 7, Y + d, x - 4, Y + 6 + d, c); line(g, x - 4, Y + 6 + d, x - 12, Y + 4 + d, c); line(g, x + 7, Y + d, x - 3, Y - 5 + d, c); line(g, x - 3, Y - 5 + d, x - 12, Y - 2 + d, c); } }
}
/** A length of label tape: black, with punched pale letters. */
export function label(g: G2, s: string, x: number, y: number, o: { align?: 'left' | 'center'; c?: string; font?: 'body' | 'head' } = {}) { const w = width(s, o.font || 'body') + 10, X = o.align === 'center' ? Math.round(x - w / 2) : x | 0, h = o.font === 'head' ? 19 : 14; rect(g, X, y, w, h, o.c || '#1c1b22'); rect(g, X, y, w, 1, 'rgba(255,255,255,.16)'); text(g, s, X + 5, y + 0, { c: CREAM, font: o.font }); return w; }
/** The name of the game on the title screen, one line per entry of TITLE. Swap this for a drawn logo when there is one. */
export function logo(g: G2, x: number, y: number, t = 0) { if (look.now?.logo) { look.now.logo(g, TITLE, x, y, t, 'left'); return; } TITLE.forEach((s, n) => { const Y = y + n * LH.logo; for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [3, 3]]) text(g, s, x + dx, Y + dy, { font: 'logo', c: '#0c0e14', raw: true }); text(g, s, x, Y, { font: 'logo', c: CREAM, raw: true }); }); rect(g, x + 2, y + TITLE.length * LH.logo + 12, 46 + Math.sin(t * 1.4) * 6, 3, LAMP); }
