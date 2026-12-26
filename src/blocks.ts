// Building blocks for screens. All of them follow the look in use (style.ts), the language, large text and the last device used.
// The shortest way to a screen is menu() in menu.ts. For a layout of your own: these, and Spots from spots.ts for everything that can be pressed.
import type { Game, Input, Screen } from './api';
import * as pix from './pix';
import { Spots } from './spots';
import { look, type Mood } from './style';
import { clamp, ease } from './util';
type G2 = CanvasRenderingContext2D; const { rect, text, width, wrap } = pix;

/** calm: the player asked for less movement, so nothing glides or pops */ export const motion = { calm: false };
/** the dark panel lists stand on */ export const board = (g: G2, x: number, y: number, w: number, h: number, seed = 0) => pix.paper(g, x, y, w, h, { kind: 'board', seed });
/** the light one, for reading */ export const sheet = (g: G2, x: number, y: number, w: number, h: number, seed = 0) => pix.paper(g, x, y, w, h, { seed });

/** The title of a screen. Returns its width. */
export function head(g: G2, s: string, x: number, y: number, t = 0): number { if (look.now?.head) return look.now.head(g, s, x, y, t); text(g, s, x, y, { font: 'head', c: pix.CREAM }); rect(g, x, y + pix.LH.head + 2, 22, 2, pix.LAMP); return width(s, 'head'); }
/** The ground of a row in a list. The words go on top: rowInk() is their colour. */
export function row(g: G2, x: number, y: number, w: number, h: number, m: Mood) { if (look.now?.row) return look.now.row(g, x, y, w, h, m); rect(g, x, y, w, h, m.on ? pix.PICK : pix.WELL); rect(g, x, y, m.on ? 3 : 2, h, m.on ? pix.LAMP : pix.DIM); }
export const rowInk = (m: { on?: boolean; off?: boolean }) => (m.off ? pix.DIM : m.on ? pix.PICKED : pix.CREAM);
/** the same on a slot */ export const slotInk = (m: { on?: boolean }) => (m.on ? look.now?.slotInk || pix.PICKED : pix.CREAM);
export function tab(g: G2, s: string, x: number, y: number, w: number, h: number, m: Mood) { if (look.now?.tab) look.now.tab(g, x, y, w, h, m); else rect(g, x, y, w, h, m.on ? pix.LAMP : pix.WELL); text(g, s, x + w / 2, y + Math.floor((h - pix.LH.body) / 2), { align: 'center', c: m.on ? tabInk() : pix.CREAM }); }
/** dark words on a light tab, light ones on a dark tab */ const tabInk = () => (pix.darkPaper() ? pix.NIGHT : pix.INK);
/** A row of page names. When they do not all fit, the ones around the chosen one are shown. Returns a box for each. */
export function tabs(g: G2, names: string[], at: number, x: number, y: number, room: number, t = 0): number[][] {
  const ks = names.map((n) => width(n) + 14), H = pix.LH.body + 3, all = ks.reduce((a, b) => a + b + 2, 0); let a = 0; if (all > room) { while (a < at && ks.slice(a, at + 1).reduce((q, k) => q + k + 2, 0) > room - 16) a++; if (a && a === at && a < names.length - 1 && ks[a] + ks[a + 1] + 18 <= room) { /* the next one shows by itself */ } }
  let X = x; const out = names.map((n, i) => { const k = ks[i]; if (i < a || X + k > x + room) return [-99, -99, 0, 0]; const b = [X, y, k, H]; tab(g, n, X, y, k, H, { on: i === at, t }); X += k + 2; return b; });
  if (a > 0) text(g, '<', x - 7, y + 3, { font: 'tiny', c: pix.LAMP }); if (out[out.length - 1][0] < 0) text(g, '>', X + 2, y + 3, { font: 'tiny', c: pix.LAMP }); return out;
}
/** A place for one thing: a weapon, a card, an item. Draw the thing on top. */
export function slot(g: G2, x: number, y: number, w: number, h: number, m: Mood) { if (look.now?.slot) return look.now.slot(g, x, y, w, h, m); rect(g, x, y, w, h, m.on ? pix.PICK : pix.WELL); if (m.on) corners(g, x, y, w, h, pix.LAMP); }
/** four corners around something chosen */
export function corners(g: G2, x: number, y: number, w: number, h: number, c: string, n = 5) { for (const [X, Y, sx, sy] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]]) { rect(g, sx > 0 ? X : X - n, sy > 0 ? Y : Y - 1, n, 1, c); rect(g, sx > 0 ? X : X - 1, sy > 0 ? Y : Y - n, 1, n, c); } }
/** a level from 0 to 1 */
export function meter(g: G2, x: number, y: number, w: number, h: number, k: number, c = pix.LAMP) { k = clamp(k); if (look.now?.meter) return look.now.meter(g, x, y, w, h, k, c); rect(g, x, y, w, h, pix.NIGHT); rect(g, x, y, Math.round(w * k), h, c); }
/** Where a long list stands. Nothing when all of it fits. */
export function scrollbar(g: G2, x: number, y: number, h: number, top: number, fit: number, all: number) { if (all <= fit) return; rect(g, x, y, 3, h, pix.WELL); const k = Math.max(8, Math.round((h * fit) / all)); rect(g, x, y + Math.round(((h - k) * top) / Math.max(1, all - fit)), 3, k, pix.LAMP); }
/** Words beside something, kept inside the picture. `lines`: the first one is the name. Returns the height. */
export function tip(g: G2, x: number, y: number, lines: string[], W: number, H: number, max = 170) { const L = lines.filter(Boolean).map((s, i) => wrap(s, max, i ? 'body' : 'head')), w = Math.max(...L.flatMap((q, i) => q.map((s) => width(s, i ? 'body' : 'head')))) + 16, h = L.reduce((n, q, i) => n + q.length * pix.LH[i ? 'body' : 'head'] + 2, 9), X = clamp(Math.round(x), 4, Math.max(4, W - w - 4)), Y = clamp(Math.round(y), 4, Math.max(4, H - h - 4)); sheet(g, X, Y, w, h, 3); let q = Y + 4; L.forEach((ls, i) => { for (const s of ls) { text(g, s, X + 8, q, { font: i ? 'body' : 'head', c: i ? pix.SOFT : pix.INK }); q += pix.LH[i ? 'body' : 'head']; } q += 2; }); return h; }
/** The buttons along the bottom, for the device in use: [['ok', 'Take'], ['back', 'Close']]. With `spots` they can be clicked as well. */
export function foot(g: G2, list: [string, string][], x: number, y: number, inp: Input, o: { spots?: Spots; c?: string; align?: 'left' | 'right' | 'center'; max?: number } = {}) {
  const quiet = pix.heard.list; pix.heard.list = null; meas ||= pix.mk(1, 1).getContext('2d')!; const wide = ([a, l]: [string, string]) => pix.prompt(meas!, a, 0, 0, inp, l); let ws = list.map(wide); if (o.max) for (let n = 0; n < 12 && ws.reduce((p, q) => p + q + 5, -5) > o.max; n++) { const k = ws.indexOf(Math.max(...ws)); list = list.map((q, i) => (i === k ? [q[0], pix.cut(q[1].replace(/\.\.\.$/, ''), width(q[1]) - 9)] : q)); ws = list.map(wide); } const gap = Math.max(5, Math.min(12, o.max ? (o.max - ws.reduce((p, q) => p + q, 0)) / Math.max(1, list.length - 1) : 12)), all = ws.reduce((p, q) => p + q + gap, -gap); let X = Math.round(o.align === 'right' ? x - all : o.align === 'center' ? x - all / 2 : x);
  list.forEach(([a, l], n) => { pix.prompt(g, a, X, y, inp, l, o.c || pix.CREAM); o.spots?.key(a, X - 3, y - 4, ws[n] + 6, 19); X += ws[n] + gap; }); pix.heard.list = quiet; return all;
}
let meas: G2 | null = null;

/** A box that moves to where the chosen thing is, instead of jumping. One per list. */
export class Glide {
  private b: number[] | null = null; private t = 0;
  to(x: number, y: number, w: number, h: number, t: number) { const n = [x, y, w, h], dt = t - this.t; this.t = t; if (!this.b || motion.calm || dt > .2 || dt < 0) this.b = n; else { const k = 1 - Math.exp(-dt * 34); this.b = this.b.map((v, i) => v + (n[i] - v) * k); } return this.b.map(Math.round) as [number, number, number, number]; }
}
/** A number that runs to its new value, for money and points. One per number. */
export class Count { private v: number | null = null; private t = 0; to(n: number, t: number) { const dt = t - this.t; this.t = t; if (this.v === null || motion.calm || dt > .3 || dt < 0) this.v = n; else this.v += (n - this.v) * (1 - Math.exp(-dt * 12)); return Math.abs(n - this.v) < .6 ? n : Math.round(this.v); } }

/** Asks before something that cannot be taken back. No is chosen first. Opens on top of the screen that is there. */
export function ask(G: Game, o: { title: string; text?: string; yes: string; no?: string; go(): void }): Screen {
  const S = new Spots(G), old = G.ui.screen; let t0 = -1, done = false;
  const s: Screen = {
    id: 'ask', big: old ? old.big : true,
    draw(g, W, H, t) {
      old?.draw(g, W, H, t); if (t0 < 0) t0 = t; pix.dim(g, W, H, .5); const w = Math.min(W - 40, Math.max(220, width(o.title, 'head') + 36)), body = o.text ? wrap(o.text, w - 28) : [], ttl = wrap(o.title, w - 28, 'head'), bw = Math.max(width(o.yes), width(o.no || 'No')) + 28, side = bw * 2 + 8 <= w - 28, h = 12 + ttl.length * pix.LH.head + body.length * pix.LH.body + 14 + (side ? 22 : 46) + 8, x = Math.round((W - w) / 2), y = Math.round((H - h) / 2 - (motion.calm ? 0 : (1 - ease(clamp((t - t0) * 9))) * 8));
      if (pix.heard.list) pix.heard.list.length = 0; board(g, x, y, w, h, 4); let Y = y + 9; for (const l of ttl) { text(g, l, W / 2, Y, { font: 'head', align: 'center', c: pix.CREAM }); Y += pix.LH.head; } Y += 3; for (const l of body) { text(g, l, W / 2, Y, { align: 'center', c: pix.CREAM }); Y += pix.LH.body; } Y += 7;
      S.begin(); const btn = (id: string, label: string, X: number, Y1: number, go: () => void) => { const on = S.add({ id, x: X, y: Y1, w: bw, h: 20, go }); row(g, X, Y1, bw, 20, { on, hit: S.hit(id), t }); text(g, label, X + bw / 2, Y1 + Math.floor((20 - pix.LH.body) / 2), { align: 'center', c: rowInk({ on }) }); }, mid = Math.round(W / 2);
      btn('no', o.no || 'No', side ? mid - bw - 4 : mid - (bw >> 1), Y, () => { done = true; G.ui.close(); }); btn('yes', o.yes, side ? mid + 4 : mid - (bw >> 1), side ? Y : Y + 23, () => { if (done) return; done = true; G.ui.close(); o.go(); }); S.end('no');
    },
    update(i, dt) { if (!S.update(i, dt) && i.back) { G.sound.play('ui.back'); G.ui.close(); } },
  };
  G.ui.open(s); return s;
}
