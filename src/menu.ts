// A ready-made screen: a list on the left, details of the chosen row on the right. Works with controller, keys and mouse.
// Modules use it so that every list in a game behaves the same. Rows are asked for again every frame, so they may change at any time.
import type { Game, Input, Screen } from './api';
import { Glide, board, foot, head, meter, motion, row, rowInk, scrollbar, tabs as tabRow } from './blocks';
import * as pix from './pix';
import { Spots } from './spots';
import { look } from './style';
import { clamp } from './util';

export interface Row {
  label: string;
  /** small text under the label */ note?: string;
  /** text at the right end, such as a price */ right?: string;
  /** a name from pix.ICON or a school */ icon?: string;
  /** a rarity from pix.RAR: colours the edge of the row */ rarity?: string;
  /** why it cannot be chosen now. The row is greyed out and the reason is shown when it is pressed */ off?: string;
  go(): void;
  /** the second button, X on both devices */ alt?(): void;
  /** left and right on this row, d is -1 or 1 */ side?(d: number): void; /** a level from 0 to 1, drawn as a bar */ bar?: number; /** show the label as it is, in no other language */ plain?: boolean;
}
export interface MenuDef {
  id: string;
  title: string | (() => string);
  rows(): Row[];
  /** a paragraph above the rows */ text?(): string;
  /** short text at the top right, such as the money you have */ purse?(): string;
  /** draws the right half for the chosen row; x, y, w, h is the free space */ aside?(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, row: number, t: number): void;
  /** page names. Turn them with LB and RB, or Z and V */ tabs?: string[];
  onTab?(n: number): void;
  ok?: string; alt?: string; back?: string;
  /** the standard key that opens this screen, such as 'KeyP'. Pressed again it closes it */ key?: string;
  /** shown when there are no rows */ empty?: string;
  closed?(): void;
}
const ROW = 26, TOP = 40;

/** Builds the screen. Open it with g.ui.open(menu(g, def)). */
export function menu(g: Game, def: MenuDef): Screen & { row: number; tab: number; rows(): Row[] } {
  let hot: number[][] = [], tabs: number[][] = [], bars: number[][] = [], top = 0, hitT = 9, slide = 0; const pick = new Glide(), keys = new Spots(g);
  const rowsHigh = (H: number, y: number) => Math.max(1, Math.floor((H - y - 34) / ROW));
  const s = {
    id: def.id, big: true, row: 0, tab: 0, /** the rows as they are now, for tests */ rows: def.rows,
    draw(c: CanvasRenderingContext2D, W: number, H: number, t: number) {
      if (look.now) { fresh(c, W, H, t); return; }
      const rows = def.rows(), wide = !!def.aside, w = wide ? Math.round(W * 0.5) - 20 : Math.min(360, W - 40), x = wide ? 16 : Math.round((W - w) / 2);
      pix.dim(c, W, H, 0.82); pix.text(c, typeof def.title === 'string' ? def.title : def.title(), x, 10, { font: 'head', c: pix.CREAM });
      if (def.purse) pix.text(c, def.purse(), W - 16, 12, { align: 'right', c: pix.LAMP });
      let y = TOP - 6;
      if (def.tabs) { const ks = def.tabs.map((n) => pix.width(n) + 12), end = W - 16; let a = 0; while (a < s.tab && ks.slice(a, s.tab + 1).reduce((q, k) => q + k + 3, x) > end) a++; let X = x; tabs = []; def.tabs.forEach((n, i) => { const k = ks[i]; if (i < a || X + k > W) { tabs.push([-9, -9, 0, 0]); return; } tabs.push([X, y, k, 15]); pix.rect(c, X, y, k, 15, i === s.tab ? pix.LAMP : 'rgba(40,46,60,.9)'); pix.text(c, n, X + 6, y + 1, { c: i === s.tab ? pix.INK : pix.CREAM }); X += k + 3; }); y += 21; }
      const say = def.text?.(); if (say) y += pix.text(c, say, x, y, { max: w, c: pix.CREAM }) + 6;
      const fit = rowsHigh(H, y); s.row = clamp(s.row, 0, Math.max(0, rows.length - 1)); top = clamp(top, Math.max(0, s.row - fit + 1), s.row); top = clamp(top, 0, Math.max(0, rows.length - fit)); hot = [];
      if (!rows.length) pix.text(c, def.empty || 'Nothing here.', x, y + 4, { c: pix.DIM, max: w });
      rows.forEach((r, n) => { const note = (n === s.row && r.off) || r.note;
        if (n < top || n >= top + fit) { hot.push([-9, -9, 0, 0]); return; }
        const Y = y + (n - top) * ROW, on = n === s.row, ink = r.off ? pix.DIM : on ? '#fff3cf' : pix.CREAM; hot.push([x, Y, w, ROW - 2]);
        pix.rect(c, x, Y, w, ROW - 2, on ? 'rgba(240,168,60,.22)' : 'rgba(24,26,38,.85)'); pix.rect(c, x, Y, on ? 3 : 2, ROW - 2, r.rarity ? pix.RAR[r.rarity][0] : on ? pix.LAMP : '#3a4050');
        let X = x + 8; if (r.icon) { pix.icon(c, r.icon, X, Y + 7, r.off ? pix.DIM : pix.LAMP); X += 15; }
        const room = w - (X - x) - (r.right ? pix.width(r.right) + 14 : 6) - (r.bar === undefined ? 0 : 58); pix.text(c, r.plain ? pix.done(r.label) : cut(r.label, room, 'body'), X, note ? Y + 1 : Y + 5, { c: ink }); if (on) g.ui.focus?.(x, Y, w, ROW - 2);
        if (r.bar !== undefined) { pix.rect(c, x + w - 98, Y + 10, 54, 4, '#3a4050'); pix.rect(c, x + w - 98, Y + 10, 54 * clamp(r.bar, 0, 1), 4, on ? pix.LAMP : pix.CREAM); }
        if (note) pix.text(c, cut(note, room, 'tiny'), X, Y + 15, { font: 'tiny', c: pix.DIM }); if (r.right) pix.text(c, r.right, x + w - 6, Y + 5, { align: 'right', c: ink });
      });
      if (top > 0) pix.text(c, '^', x + w + 3, y, { font: 'tiny', c: pix.DIM }); if (top + fit < rows.length) pix.text(c, 'v', x + w + 3, y + fit * ROW - 12, { font: 'tiny', c: pix.DIM });
      if (def.aside) def.aside(c, x + w + 14, TOP - 6, W - x - w - 30, H - TOP - 28, s.row, t);
      const P: [string, string][] = []; if (rows.length) P.push(['ok', def.ok || 'Choose']); if (rows[s.row]?.alt) P.push(['alt', def.alt || 'More']); if (def.tabs) P.push(['pageR', 'Next page']); P.push(['back', def.back || 'Close']); pix.prompts(c, P, x, H - 22, g.input);
    },
    update(i: Input, dt = 0) {
      const rows = def.rows(), n = rows.length; let go = false; if (look.now) { hitT += dt; slide *= Math.exp(-dt * 22); const was = s.tab; mouse(i, rows); if (s.tab !== was) return; }
      if (def.tabs && (i.pageL || i.pageR)) { slide = i.pageR ? 1 : -1; s.tab = (s.tab + (i.pageR ? 1 : -1) + def.tabs.length) % def.tabs.length; s.row = top = 0; g.sound.play('ui.move'); def.onTab?.(s.tab); return; }
      if (def.tabs && i.click) { const k = tabs.findIndex((b) => i.mx >= b[0] && i.mx < b[0] + b[2] && i.my >= b[1] && i.my < b[1] + b[3]); if (k >= 0 && k !== s.tab) { s.tab = k; s.row = top = 0; g.sound.play('ui.move'); def.onTab?.(k); return; } }
      if (i.nav.x && rows[s.row]?.side) { rows[s.row].side!(i.nav.x); g.sound.play('ui.move'); return; }
      if (n && i.nav.y) { s.row = (s.row + i.nav.y + n) % n; g.sound.play('ui.move'); }
      if (i.wheel && n) s.row = clamp(s.row + Math.sign(i.wheel), 0, n - 1);
      if (!i.pad && (i.mvx || i.mvy || i.click)) { const k = hot.findIndex((b) => i.mx >= b[0] && i.mx < b[0] + b[2] && i.my >= b[1] && i.my < b[1] + b[3]); if (k >= 0 && k < n) { s.row = k; go = i.click; } }
      s.row = clamp(s.row, 0, Math.max(0, n - 1)); const r = rows[s.row];
      if ((i.ok || go) && r) { hitT = 0; if (r.off) { g.sound.play('ui.back'); g.ui.toast(r.off); } else { g.sound.play('ui.ok'); r.go(); } }
      else if (i.alt && r?.alt) { if (r.off) g.ui.toast(r.off); else { g.sound.play('ui.ok'); r.alt(); } } else if (i.back || (def.key && i.hit(def.key))) g.ui.close();
    },
    close() { def.closed?.(); },
  };
  /** the same list in the look the game has chosen: on boards, with a mark that glides, and prompts and bars that can be clicked */
  function fresh(c: CanvasRenderingContext2D, W: number, H: number, t: number) {
    const rows = def.rows(), LB = pix.LH.body, LT = pix.LH.tiny, wide = !!def.aside, w = wide ? Math.round(W * 0.5) - 18 : Math.min(380, W - 24), x = wide ? 12 : Math.round((W - w) / 2), end = wide ? W - 12 : x + w, h1 = pix.LH.head; keys.begin();
    pix.dim(c, W, H, 0.78); head(c, typeof def.title === 'string' ? def.title : def.title(), x + 4, 9, t); if (def.purse) pix.text(c, def.purse(), end - 4, 12, { align: 'right', c: pix.LAMP });
    let y = 9 + h1 + 9; if (def.tabs) { tabs = tabRow(c, def.tabs, s.tab, x + 4, y, end - x - 8, t); y += LB + 6; }
    const bottom = H - 27, say = def.text?.(), said = say ? pix.wrap(say, w - 20) : []; board(c, x, y, w, bottom - y, 1); let Y0 = y + 7; for (const l of said) { pix.text(c, l, x + 10, Y0, { c: pix.CREAM }); Y0 += LB; } if (said.length) Y0 += 5;
    const tall = rows.some((r) => r.note || r.off), RH = tall ? Math.max(26, LB + LT + 6) : LB + 8, fit = Math.max(1, Math.floor((bottom - Y0 - 4) / RH)), X0 = x + 7, w0 = w - 14 - (rows.length > fit ? 6 : 0);
    s.row = clamp(s.row, 0, Math.max(0, rows.length - 1)); top = clamp(top, Math.max(0, s.row - fit + 1), s.row); top = clamp(top, 0, Math.max(0, rows.length - fit)); hot = []; bars = [];
    if (!rows.length) pix.text(c, def.empty || 'Nothing here.', x + 10, Y0 + 2, { c: pix.DIM, max: w - 20 });
    const off = motion.calm ? 0 : Math.round(slide * 14), box = (n: number): [number, number, number, number] => [X0, Y0 + (n - top) * RH, w0, RH - 2];
    rows.forEach((r, n) => { if (n >= top && n < top + fit) row(c, ...box(n), { off: !!r.off, t }); }); if (rows.length) row(c, ...pick.to(...box(s.row), t), { on: true, off: !!rows[s.row].off, hit: clamp(1 - hitT * 6), t });
    rows.forEach((r, n) => { hot.push([-9, -9, 0, 0]); bars.push([-9, -9, 0, 0]); if (n < top || n >= top + fit) return; const [bx, Y, bw, bh] = box(n), on = n === s.row, note = (on && r.off) || r.note, ink = rowInk({ on, off: !!r.off }); hot[n] = [bx, Y, bw, bh]; if (on) g.ui.focus?.(bx, Y, bw, bh);
      if (r.rarity) { const m = pix.RAR[r.rarity] || pix.RAR.steel; pix.rect(c, bx, Y, 2, bh, m[0]); pix.rect(c, bx, Y, 2, 2, m[2]); } let X = bx + 9 + off; if (r.icon) { pix.icon(c, r.icon, X, Y + ((bh - 9) >> 1), r.off ? pix.DIM : on ? pix.PICKED : pix.LAMP); X += 15; }
      const right = r.right ? pix.width(r.right) + 14 : 6, room = bx + bw - X - right - (r.bar === undefined ? 0 : 64), base = note ? Y + Math.max(0, Math.floor((bh - LB - LT) / 2)) : Y + Math.floor((bh - LB) / 2); pix.text(c, r.plain ? pix.done(r.label) : cut(r.label, room, 'body'), X, base, { c: ink });
      if (r.bar !== undefined) { const b = [bx + bw - 102, Y + ((bh - 6) >> 1), 56, 6]; bars[n] = b; meter(c, b[0], b[1], b[2], b[3], r.bar, on ? pix.LAMP : pix.DIM); } if (note) pix.text(c, cut(note, room, 'tiny'), X, base + LB + 1, { font: 'tiny', c: on ? pix.PICKED : pix.DIM });
      if (r.right) { const rw = pix.width(r.right); pix.text(c, r.right, bx + bw - 7, Y + Math.floor((bh - LB) / 2), { align: 'right', c: ink }); if (on && r.side && r.bar === undefined) { pix.text(c, '<', bx + bw - 14 - rw, Y + ((bh - 7) >> 1), { font: 'tiny', c: pix.LAMP }); pix.text(c, '>', bx + bw - 5, Y + ((bh - 7) >> 1), { font: 'tiny', c: pix.LAMP }); } } });
    scrollbar(c, x + w - 9, Y0, fit * RH - 2, top, fit, rows.length); if (def.aside) { const ax = x + w + 6, aw = W - 12 - ax; board(c, ax, y, aw, bottom - y, 2); def.aside(c, ax + 10, y + 8, aw - 20, bottom - y - 16, s.row, t); }
    const P: [string, string][] = []; if (rows.length) P.push(['ok', def.ok || 'Choose']); if (rows[s.row]?.alt) P.push(['alt', def.alt || 'More']); if (def.tabs) P.push(['pageR', 'Next page']); P.push(['back', def.back || 'Close']); foot(c, P, x + 4, H - 19, g.input, { spots: keys, max: end - x - 8 });
  }
  /** what only the mouse can do: press a prompt, set a bar where it is clicked, and step back with the other button */
  function mouse(i: Input, rows: Row[]) {
    keys.update(i, 0); if (i.pad) return; const r = rows[s.row], b = bars[s.row], over = hot[s.row] && i.mx >= hot[s.row][0] && i.mx < hot[s.row][0] + hot[s.row][2] && i.my >= hot[s.row][1] && i.my < hot[s.row][1] + hot[s.row][3];
    if (r?.side && over && i.hit('Mouse2')) { r.side(-1); g.sound.play('ui.move'); }
    if (r?.side && r.bar !== undefined && b && over && i.down('Mouse0') && i.mx >= b[0] - 3 && i.mx <= b[0] + b[2] + 3) { i.click = false; const want = clamp((i.mx - b[0]) / b[2]); let q: Row | undefined = r, moved = false; for (let n = 0; n < 40 && q?.bar !== undefined; n++) { const d = Math.sign(want - q.bar), was: number = q.bar; q.side!(d); const now: Row = def.rows()[s.row]; if (now?.bar === undefined || Math.abs(now.bar - want) >= Math.abs(was - want) - 1e-6) { if (now?.bar !== undefined && now.bar !== was) now.side!(-d); break; } q = now; moved = true; } if (moved) g.sound.play('ui.move'); }
  }
  return s;
}
/** shortens a text to a width in pixels */ export const cut = pix.cut;
