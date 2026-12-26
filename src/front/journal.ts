// The journal: every job the player has heard of, in the words it was told. The jobs come from modules/story, over g.tale.
import { board, foot, Glide, row, rowInk, scrollbar, sheet } from '../blocks';
import type { Game } from '../game';
import * as pix from '../pix';
import { Spots } from '../spots';
import type { Ui } from '../ui';
import { clamp } from '../util';
import { G2, pages } from './parts';

/** what a story module offers */
export interface Tale { calls(): { node: string; name: string }[]; journal(): { title: string; open: boolean; lines: string[]; job: string }[]; answer(node: string): void }

export function journals(ui: Ui, g: Game) {
  const top = pages(ui, g);
  (ui as any).journal = () => {
    const S = new Spots(g), glide = new Glide(), T = (g as any).tale as Tale; let from = 0, page = 0, all = 0, fit = 1, was = '';
    const list = () => { const J = T.journal(); return [...T.calls().map((q) => ({ id: 'call.' + q.node, title: q.name, open: true, call: q.node, lines: ['Waiting on the line.'] })), ...J.filter((j) => j.open).map((j) => ({ ...j, id: 'job.' + j.job, call: '' })), ...J.filter((j) => !j.open).map((j) => ({ ...j, id: 'job.' + j.job, call: '' }))]; };
    ui.open({ id: 'journal', big: true,
      draw(c: G2, W: number, H: number, t: number) {
        const LB = pix.LH.body, LT = pix.LH.tiny; pix.dim(c, W, H, .82); S.begin(); const y = top.draw(c, S, 'journal', 16, 9, W - 32, t), bottom = H - 27, w = Math.round(clamp(W * .36, 160, 230)), L = list(), rh = LB + 8, x = 12; board(c, x, y, w, bottom - y, 1); const at = Math.max(0, L.findIndex((j) => j.id === S.at));
        // rows and the small headings between them, from the first one that still shows the chosen one
        const heads = (n: number) => (L[n].call ? 'Calls' : L[n].open ? 'Open jobs' : 'Finished jobs'), high = (n: number, first: boolean) => rh + (first || heads(n) !== heads(n - 1) ? LT + 5 : 0), room = bottom - y - 12; from = Math.min(from, at); for (;;) { let q = 0; for (let n = from; n <= at && n < L.length; n++) q += high(n, n === from); if (q <= room || from >= at) break; from++; }
        let Y = y + 6, last = from, chosen: number[] | null = null; const put: [number, number][] = []; for (let n = from; n < L.length; n++) { const hd = high(n, n === from); if (Y + hd > bottom - 5) break; if (hd > rh) { pix.text(c, heads(n), x + 10, Y + 2, { font: 'tiny', c: pix.LAMP }); Y += LT + 5; } put.push([n, Y]); if (L[n].id === S.at) chosen = [x + 7, Y, w - 20, rh - 2]; else row(c, x + 7, Y, w - 20, rh - 2, { off: !L[n].open, t }); Y += rh; last = n + 1; }
        if (chosen) row(c, ...glide.to(chosen[0], chosen[1], chosen[2], chosen[3], t), { on: true, hit: S.hit(S.at), t }); for (const [n, Q] of put) { const j = L[n], on = S.add({ id: j.id, x: x + 7, y: Q, w: w - 20, h: rh - 2, go: j.call ? () => { ui.closeAll(); T.answer(j.call); } : undefined }); pix.text(c, pix.cut(j.title, w - 50), x + 18, Q + ((rh - 2 - LB) >> 1), { c: rowInk({ on, off: !on && !j.open }) }); if (j.call) pix.icon(c, 'speaker', x + w - 26, Q + ((rh - 11) >> 1), on ? pix.PICKED : pix.LAMP); else if (!j.open) pix.icon(c, 'star', x + w - 26, Q + ((rh - 11) >> 1), pix.DIM); }
        if (last < L.length) S.add({ id: L[last].id, x: x + 7, y: bottom - 2, w: w - 20, h: 1 }); if (from > 0) S.add({ id: L[from - 1].id, x: x + 7, y: y + 1, w: w - 20, h: 1 }); scrollbar(c, x + w - 8, y + 7, bottom - y - 14, from, last - from, L.length);
        S.end(L[0]?.id); if (S.at !== was) { was = S.at; page = 0; }
        // what was told, newest at the top of the page
        const X = x + w + 6, w2 = W - 12 - X, j = L.find((q) => q.id === S.at); sheet(c, X, y, w2, bottom - y, 7); if (!j) pix.text(c, 'Nothing yet. Talk to people.', X + 16, y + 14, { c: pix.SOFT, max: w2 - 32 });
        else { let Q = y + 11; for (const l of pix.wrap(j.title, w2 - 32, 'head')) { pix.text(c, l, X + 15, Q, { font: 'head', c: pix.INK }); Q += pix.LH.head; } pix.rect(c, X + 15, Q + 2, w2 - 30, 1, pix.HAIR); Q += 9; const out: { s: string; now: boolean; dot: boolean }[] = []; [...j.lines].reverse().forEach((s, n) => { pix.wrap(s, w2 - 48).forEach((l, k) => out.push({ s: l, now: n === 0 && j.open, dot: k === 0 })); out.push({ s: '', now: false, dot: false }); });
          all = out.length - 1; fit = Math.max(1, Math.floor((bottom - 10 - Q) / (LB + 1))); page = clamp(page, 0, Math.max(0, all - fit)); out.slice(Math.round(page), Math.round(page) + fit).forEach((o, n) => { const q = Q + n * (LB + 1); if (o.dot) { if (o.now) pix.icon(c, 'pin', X + 14, q + ((LB - 9) >> 1), pix.BITE); else pix.rect(c, X + 17, q + (LB >> 1) - 1, 3, 3, pix.SOFT); } pix.text(c, o.s, X + 29, q, { c: o.now ? pix.INK : pix.SOFT }); }); scrollbar(c, X + w2 - 9, Q, fit * (LB + 1), Math.round(page), fit, all); }
        foot(c, [...(j?.call ? [['ok', 'Answer'] as [string, string]] : []), ['back', 'Close']], 16, H - 19, g.input, { spots: S });
      },
      update(i: any, dt: number) { if (top.update(i, 'journal')) return; if (i.wheel) page += Math.sign(i.wheel) * 2; if (Math.abs(i.ry) > .3) page += i.ry * dt * 18; if (i.nav.x && all > fit) page += i.nav.x * Math.max(1, fit - 2); if (S.update(i, dt) && !i.nav.x) return; if (i.back || i.hit('KeyJ')) ui.close(); } });
  };
}
