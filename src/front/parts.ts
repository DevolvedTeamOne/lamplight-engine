// What the screens of the front share: a list of buttons, and the pages of the bag, the map and the journal.
import { board, foot, Glide, head, row, rowInk, scrollbar, tabs } from '../blocks';
import type { Game } from '../game';
import * as pix from '../pix';
import { Spots } from '../spots';
import type { Ui } from '../ui';
import { clamp } from '../util';

export type G2 = CanvasRenderingContext2D;
export interface Button { label: string; note?: string; go(): void; off?: string; /** starts a new group: a little room above it */ gap?: boolean; /** at the right end */ right?: string }

/** Buttons below each other, with a mark that glides. Fits its rows to the room there is, and scrolls when even small rows do not fit. */
export class Buttons {
  private glide = new Glide(); private top = 0;
  /** `key` goes in front of the names, so that two lists can stand on one screen */ constructor(private S: Spots, private key = 'b') {}
  /** Draws them and returns the height used. `notes` puts the note under each label instead of leaving it to the screen */
  draw(c: G2, list: Button[], x: number, y: number, w: number, room: number, t: number, notes = false): number {
    const S = this.S, LB = pix.LH.body, gaps = list.filter((b) => b.gap).length, small = notes ? LB + pix.LH.tiny + 4 : LB + 1, best = notes ? small + 6 : LB + 9, g = gaps && (room - gaps * 5) / list.length >= small ? 5 : 0, h = Math.floor(clamp((room - gaps * g) / list.length, small, best)), fit = Math.max(1, Math.floor((room - gaps * g) / h)), at = list.findIndex((_, n) => S.at === this.key + n);
    if (at >= 0) this.top = clamp(this.top, Math.max(0, at - fit + 1), at); this.top = clamp(this.top, 0, Math.max(0, list.length - fit)); const w0 = w - (list.length > fit ? 6 : 0); let Y = y; const box: number[][] = [];
    list.forEach((b, n) => { const id = this.key + n; if (n < this.top || n >= this.top + fit) { S.add({ id, x, y: n < this.top ? y - 1 - (this.top - n) : y + room + (n - this.top - fit), w: w0, h: 1, go: b.go, off: b.off }); box.push([]); return; } if (b.gap && n > this.top) Y += g; box.push([x, Y, w0, h - 1]); row(c, x, Y, w0, h - 1, { off: !!b.off, t }); Y += h; });
    if (at >= 0 && box[at].length) row(c, ...this.glide.to(box[at][0], box[at][1], box[at][2], box[at][3], t), { on: true, off: !!list[at].off, hit: S.hit(this.key + at), t });
    list.forEach((b, n) => { const q = box[n]; if (!q.length) return; const id = this.key + n, on = S.add({ id, x: q[0], y: q[1], w: q[2], h: q[3], go: b.go, off: b.off }), ink = rowInk({ on, off: !!b.off }), two = notes && !!b.note, base = q[1] + Math.floor((q[3] - LB - (two ? pix.LH.tiny : 0)) / 2), r = b.right ? pix.width(b.right) + 12 : 0;
      pix.text(c, pix.cut(b.label, q[2] - 18 - r), q[0] + 11, base, { c: ink }); if (two) pix.text(c, pix.cut(b.note!, q[2] - 18, 'tiny'), q[0] + 11, base + LB, { font: 'tiny', c: on ? pix.PICKED : pix.DIM }); if (r) pix.text(c, b.right!, q[0] + q[2] - 7, base, { align: 'right', c: on ? pix.PICKED : pix.DIM }); });
    scrollbar(c, x + w - 3, y, room - 2, this.top, fit, list.length); return Y - y;
  }
  /** the height they would like */ static tall(list: Button[], notes = false) { return list.length * (notes ? pix.LH.body + pix.LH.tiny + 10 : pix.LH.body + 9) + list.filter((b) => b.gap).length * 5; }
}

/** A small screen: a title, a few lines and buttons on a board in the middle. */
export function sheetOf(ui: Ui, g: Game, o: { id: string; title: string; text?(): string; rows(): Button[]; back?: string; busy?(): boolean; dim?: number }) {
  const S = new Spots(g), L = new Buttons(S);
  return { id: o.id, big: true,
    draw(c: G2, W: number, H: number, t: number) {
      pix.dim(c, W, H, o.dim ?? .8); const rows = o.rows(), w = Math.min(W - 24, Math.max(250, ...rows.map((r) => Math.max(pix.width(r.label), pix.width(r.note || '', 'tiny')) + 46))), said = o.text?.() || '', body = said ? pix.wrap(said, w - 24) : [], h0 = pix.LH.head + 20, room = Math.min(H - h0 - 44 - body.length * pix.LH.body, Buttons.tall(rows, true)), h = h0 + body.length * pix.LH.body + (body.length ? 6 : 0) + room + 8, x = Math.round((W - w) / 2), y = Math.max(6, Math.round((H - 20 - h) / 2));
      board(c, x, y, w, h, 5); head(c, o.title, x + 13, y + 9, t); let Y = y + h0; for (const l of body) { pix.text(c, l, x + 13, Y, { c: pix.CREAM }); Y += pix.LH.body; } if (body.length) Y += 6; S.begin(); L.draw(c, rows, x + 9, Y, w - 18, room, t, true); foot(c, [['ok', 'Select'], ['back', o.back || 'Back']], x + 4, y + h + 9, g.input, { spots: S }); S.end('b0');
    },
    update(i: any, dt: number) { if (o.busy?.()) return; if (!S.update(i, dt) && i.back) ui.close(); } };
}

/** The pages of what the player carries and knows. LB and RB turn them on each of these screens. */
export function pages(ui: Ui, g: Game) {
  const u = ui as any, all = () => [{ id: 'bag', name: 'Bag', open: () => u.bagOpen(false) }, { id: 'map', name: 'Map', open: () => u.map() }, ...((g as any).tale ? [{ id: 'journal', name: 'Journal', open: () => u.journal() }] : []), ...(g.skills?.openWeb ? [{ id: 'web', name: 'Skills', open: () => ui.skills() }] : [])];
  /** puts another page in the place of this one, so that Back leaves them all */ const turn = (p: { open(): void }) => { ui.screen?.close?.(); ui.screen = null; p.open(); };
  return {
    /** Draws the names. Returns where the page can begin */ draw(c: G2, S: Spots, at: string, x: number, y: number, room: number, t: number): number { const P = all(), n = P.findIndex((p) => p.id === at); tabs(c, P.map((p) => p.name), n, x, y, room, t).forEach((b, k) => { if (b[2]) S.add({ id: 'page' + k, x: b[0], y: b[1], w: b[2], h: b[3], mouseOnly: true, go: () => { if (k !== n) turn(P[k]); } }); }); return y + pix.LH.body + 6; },
    update(i: any, at: string): boolean { if (!i.pageL && !i.pageR) return false; const P = all(), n = P.findIndex((p) => p.id === at); g.sound.play('ui.move'); turn(P[(n + (i.pageR ? 1 : -1) + P.length) % P.length]); return true; },
  };
}
