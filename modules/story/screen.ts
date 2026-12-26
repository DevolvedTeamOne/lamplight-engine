// The conversation at the bottom of the picture, and the journal.
import type { Game, Input, Screen } from '../../src/api';
import { clamp } from '../../src/util';
import { cut, dim, paper, prompts, rect, text, width, wrap, BITE, G2, HAIR, INK, SOFT } from '../../src/pix';
import * as pix from '../../src/pix';
import { board, row, rowInk } from '../../src/blocks';
import { look } from '../../src/style';
import type { Story } from './engine';

const inside = (i: Input, b: number[]) => i.mx >= b[0] && i.mx < b[0] + b[2] && i.my >= b[1] && i.my < b[1] + b[3];
/** up, down, mouse: the chosen row, and whether it was pressed */
function choose(i: Input, at: number, rows: number[][], g: Game): [number, boolean] {
  let n = at; if (rows.length && i.nav.y) n = (at + i.nav.y + rows.length) % rows.length; let hit = i.ok;
  if (!i.pad && (i.mvx || i.mvy || i.click)) { const k = rows.findIndex((b) => inside(i, b)); if (k >= 0) { n = k; hit ||= i.click; } } if (n !== at) g.sound.play('ui.move'); return [n, hit && n < rows.length];
}

/** What somebody says, and what the player can answer. It cannot be walked away from, so nothing in it is ever missed. */
export class TalkScreen implements Screen {
  id = 'talk'; big = true; private at = 0; private shown: unknown = null; private rows: number[][] = [];
  constructor(private g: Game, private s: Story) {}
  draw(c: G2, W: number, H: number, t = 0) {
    const l = this.s.current(); if (!l) return; if (look.now) { this.fresh(c, W, H, t); return; } const w = Math.min(460, W - 24), x = Math.round((W - w) / 2), body = wrap(l.text, w - 28), picks = l.choices.map((q) => wrap(q.text, w - 50));
    const h = (l.name ? 22 : 8) + body.length * 13 + (picks.length ? 8 + picks.reduce((n, p) => n + p.length * 13 + 5, 0) : 18) + 6, y = H - h - 14; let Y = y + 6;
    rect(c, 0, y - 26, W, H, 'rgba(8,9,14,.35)'); paper(c, x, y, w, h, { seed: 5 }); if (l.name) { text(c, l.name, x + 14, Y, { font: 'head', c: INK }); if (l.call) text(c, 'On the line', x + w - 14, Y + 5, { font: 'tiny', align: 'right', c: SOFT }); Y += 18; }
    for (const s of body) { text(c, s, x + 14, Y, { c: l.name ? INK : SOFT }); Y += 13; } this.rows = [];
    if (!picks.length) { prompts(c, [['ok', 'Go on']], x + w - 14, Y + 3, this.g.input, INK, 'right'); return; }
    Y += 3; rect(c, x + 12, Y, w - 24, 1, HAIR); Y += 5;
    picks.forEach((p, n) => { const rh = p.length * 13 + 3, on = n === this.at; this.rows.push([x + 8, Y - 1, w - 16, rh]); if (on) { this.g.ui.focus?.(x + 8, Y - 1, w - 16, rh); rect(c, x + 8, Y - 1, w - 16, rh, 'rgba(179,38,46,.14)'); rect(c, x + 8, Y - 1, 3, rh, BITE); } text(c, `${n + 1}`, x + 18, Y, { c: on ? BITE : SOFT }); p.forEach((s, k) => text(c, s, x + 32, Y + k * 13, { c: INK })); const tag = l.choices[n].tag; if (tag) text(c, tag, x + w - 16 - width(tag, 'tiny'), Y + 3, { font: 'tiny', c: SOFT }); Y += rh + 2; });
  }
  /** the same in the look the game has chosen */
  private fresh(c: G2, W: number, H: number, t: number) {
    const l = this.s.current()!, LB = pix.LH.body, w = Math.min(480, W - 20), x = Math.round((W - w) / 2), said = wrap(l.text, w - 32), picks = l.choices.map((q) => wrap(q.text, w - 62 - (q.tag ? width(q.tag, 'tiny') + 6 : 0))), h1 = said.length * LB + (picks.length ? 16 : LB + 18), h2 = picks.length ? picks.reduce((n, p) => n + p.length * LB + 7, 12) : 0, y = H - 10 - h1 - h2;
    rect(c, 0, y - 30, W, H, 'rgba(8,9,14,.35)'); if (h2) board(c, x + 6, y + h1 - 3, w - 12, h2 + 3, 2); paper(c, x, y, w, h1, { seed: 5 }); if (l.name) { const n = width(l.name, 'head') + 22; board(c, x + 10, y - pix.LH.head + 2, n, pix.LH.head + 4, 1); text(c, l.name, x + 21, y - pix.LH.head + 4, { font: 'head', c: pix.LAMP }); if (l.call) text(c, 'On the line', x + n + 18, y - 11, { font: 'tiny', c: pix.CREAM, shadow: pix.EDGE }); }
    said.forEach((s, n) => text(c, s, x + 16, y + 9 + n * LB, { c: l.name ? pix.INK : pix.SOFT })); this.rows = []; if (!picks.length) { prompts(c, [['ok', 'Go on']], x + w - 14, y + h1 - LB - 4, this.g.input, pix.INK, 'right'); return; }
    let Y = y + h1 + 5; picks.forEach((p, n) => { const rh = p.length * LB + 5, on = n === this.at, ink = rowInk({ on }); this.rows.push([x + 12, Y, w - 24, rh]); if (on) this.g.ui.focus?.(x + 12, Y, w - 24, rh); row(c, x + 12, Y, w - 24, rh, { on, t }); text(c, `${n + 1}`, x + 24, Y + 2, { c: on ? ink : pix.LAMP }); p.forEach((s, k) => text(c, s, x + 38, Y + 2 + k * LB, { c: ink })); const tag = l.choices[n].tag; if (tag) text(c, tag, x + w - 20, Y + 5, { font: 'tiny', align: 'right', c: on ? ink : pix.DIM }); Y += rh + 2; });
  }
  update(i: Input) {
    const s = this.s, g = this.g, l = s.current(); if (!l) { g.ui.close(); return; } if (this.shown !== l) { this.shown = l; this.at = 0; this.rows = []; }
    if (!l.choices.length) { if (i.ok || i.click || i.back) { g.sound.play('ui.ok'); s.next(); this.after(); } return; }
    let [n, hit] = choose(i, this.at, this.rows.length ? this.rows : l.choices.map(() => [0, 0, 0, 0]), g); l.choices.forEach((_, k) => { if (k < 9 && i.hit('Digit' + (k + 1))) { n = k; hit = true; } }); this.at = n;
    if (hit) { g.sound.play('ui.ok'); s.pick(l.choices[n].i); this.after(); }
  }
  /** an effect may have opened another screen on top of this one: then this one closes when it comes back */
  private after() { if (!this.s.current() && this.g.ui.screen === (this as Screen)) this.g.ui.close(); }
}

/** Every job the player has heard of, in the words it was told, and who is waiting on the line. */
export class Journal implements Screen {
  id = 'journal'; big = true; private at = 0; private top = 0; private rows: number[][] = [];
  constructor(private g: Game, private s: Story) {}
  open() { this.at = this.top = 0; }
  private list() { return [...this.s.calls().map((c) => ({ call: c.node, title: c.name, open: true, lines: ['Waiting on the line.'], job: '' })), ...this.s.journal().map((j) => ({ ...j, call: '' }))]; }
  draw(c: G2, W: number, H: number) {
    dim(c, W, H, 0.8); const L = this.list(), w = Math.min(560, W - 24), h = Math.min(300, H - 24), x = Math.round((W - w) / 2), y = Math.round((H - h) / 2), mid = x + 190, fit = Math.floor((h - 64) / 19);
    paper(c, x, y, w, h, { seed: 7 }); text(c, 'Journal', x + 14, y + 8, { font: 'head', c: INK }); rect(c, mid, y + 32, 1, h - 60, HAIR); this.top = clamp(this.top, Math.max(0, this.at - fit + 1), this.at); this.rows = L.map(() => [-9, -9, 0, 0]);
    if (!L.length) text(c, 'Nothing yet. Talk to people.', x + 16, y + 36, { c: SOFT });
    L.slice(this.top, this.top + fit).forEach((j, k) => { const n = k + this.top, Y = y + 34 + k * 19, on = n === this.at; this.rows[n] = [x + 8, Y - 2, 176, 18]; if (on) { this.g.ui.focus?.(x + 8, Y - 2, 176, 18); rect(c, x + 8, Y - 2, 176, 18, 'rgba(179,38,46,.14)'); rect(c, x + 8, Y - 2, 3, 18, BITE); } text(c, cut(j.title, 150), x + 16, Y, { c: j.open ? INK : SOFT }); if (j.call) text(c, 'call', mid - 12, Y + 3, { font: 'tiny', align: 'right', c: BITE }); else if (!j.open) text(c, 'done', mid - 12, Y + 3, { font: 'tiny', align: 'right', c: SOFT }); });
    const j = L[this.at]; if (j) { const out: [string, boolean][] = []; j.lines.forEach((s, n) => { for (const q of wrap(s, x + w - mid - 28)) out.push([q, n === j.lines.length - 1]); out.push(['', false]); }); const room = Math.floor((h - 64) / 12); out.slice(-room).forEach(([s, now], n) => text(c, s, mid + 14, y + 34 + n * 12, { c: now ? INK : SOFT })); }
    prompts(c, [...(j?.call ? [['ok', 'Answer'] as [string, string]] : []), ['back', 'Back']], x + 14, y + h - 20, this.g.input, INK);
  }
  update(i: Input) {
    const L = this.list(), g = this.g; if (i.back || i.hit('KeyJ')) { g.ui.close(); return; } const [n, hit] = choose(i, clamp(this.at, 0, Math.max(0, L.length - 1)), this.rows.length === L.length ? this.rows : L.map(() => [-9, -9, 0, 0]), g); this.at = n;
    if (hit && L[n]?.call) { g.sound.play('ui.ok'); (g.ui as any).closeAll(); this.s.answer(L[n].call); }
  }
}
