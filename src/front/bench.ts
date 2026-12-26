// The workbench for weapons: which one on the left, what it is in the middle, what can be done to it on the right. The rules are ui.workbench in src/screens.ts.
import { board, foot, head, row, rowInk, scrollbar } from '../blocks';
import type { Game } from '../game';
import * as pix from '../pix';
import { Spots } from '../spots';
import { tag, weaponArt, type Ui } from '../ui';
import { clamp, ease } from '../util';
import * as D from '../../game/data';
import { BASES, PRE, SUF, wStats, type Weapon } from '../../game/data';
import { statText } from '../../game/stats';
import { TRAIT_SCHOOL } from '../../game/theme';
import type { G2 } from './parts';

export function benches(ui: Ui, g: Game) {
  ui.bench = () => {
    const S = new Spots(g); let cur: Weapon | null = null, top = 0, since = 0, glad = 0;
    const B = (ui as any).workbench((what: string) => { if (what === 'parts') { since = 0; S.at = 'part.0'; } else { S.at = what === 'broken' ? '' : 'act.0'; if (what === 'better') glad = 1; } });
    const names = (w: Weapon) => [w.pre && PRE[w.pre].name, w.suf && SUF[w.suf].name.replace('of the ', '').replace('of ', '')].filter(Boolean).join(', ') || 'No parts';
    ui.open({ id: 'bench', big: true, spots: S,
      draw(c: G2, W: number, H: number, t: number) {
        const LB = pix.LH.body, LT = pix.LH.tiny, E: Weapon[] = B.all(), pick = B.pick, small = W < 560; pix.dim(c, W, H, .84); head(c, 'Workbench', 16, 9, t); S.begin();
        const scrap = g.has('scrap') + ' scrap', sw = pix.width(scrap); pix.text(c, scrap, W - 16, 12, { align: 'right', c: pix.LAMP }); pix.icon(c, 'scrap', W - 16 - sw - 13, 12 + ((LB - 9) >> 1), pix.LAMP); if (B.parts.length) pix.text(c, B.parts.length + (B.parts.length > 1 ? ' spare parts' : ' spare part'), W - 16 - sw - 24, 12, { align: 'right', c: pix.DIM });
        const y = 16 + pix.LH.head, bottom = H - 27, w1 = small ? 124 : 176, h = LB + LT + 5, fit = Math.max(1, Math.floor((bottom - y - 12) / (h + 1))); board(c, 12, y, w1, bottom - y, 1);
        const at = E.findIndex((w) => S.at === 'w.' + w.uid); if (at >= 0) { cur = E[at]; top = clamp(top, at - fit + 1, at); } top = clamp(top, 0, Math.max(0, E.length - fit)); if (!cur || !E.includes(cur)) cur = E[0] || null;
        if (!E.length) pix.wrap('Bring a weapon.', w1 - 18).forEach((l, n) => pix.text(c, l, 21, y + 8 + n * LB, { c: pix.DIM }));
        E.forEach((w, n) => { const id = 'w.' + w.uid, seen = n >= top && n < top + fit, Y = seen ? y + 6 + (n - top) * (h + 1) : n < top ? y - (top - n) : bottom + n, rw = w1 - (E.length > fit ? 18 : 12); if (!pick) S.add({ id, x: 18, y: Y, w: rw, h: seen ? h : 1, go: () => { cur = w; S.at = 'act.0'; } }); if (!seen) return;
          const on = !pick && S.at === id, ink = rowInk({ on }), aw = small ? 0 : 50; row(c, 18, Y, rw, h, { on, hit: S.hit(id), t }); if (w === cur && !on) pix.rect(c, 18, Y, 2, h, pix.LAMP); if (aw) c.drawImage(weaponArt(w, aw, h - 5, ''), 24, Y + 2); const X = 24 + (aw ? aw + 5 : 2); pix.text(c, pix.cut(BASES[w.base].name, rw - (X - 18) - 5), X, Y + 2, { c: ink }); pix.text(c, pix.cut(names(w), rw - (X - 18) - 5, 'tiny'), X, Y + 2 + LB, { font: 'tiny', c: on ? ink : pix.DIM }); });
        scrollbar(c, 12 + w1 - 7, y + 6, fit * (h + 1), top, fit, E.length);
        const x2 = 12 + w1 + 8, x3 = x2 + 164 + 6, w3 = W - 12 - x3; if (cur) { tag(c, x2 + 2 + (glad > 0 ? Math.round(Math.sin(glad * 30) * 2) : 0), y, cur, t, { room: bottom - y + 4 }); if (glad > 0) { c.globalAlpha = glad * .5; pix.rect(c, x2 + 2, y, 160, 60, pix.LAMP); c.globalAlpha = 1; } }
        if (cur) board(c, x3, y, w3, bottom - y, 3);
        if (cur && !pick) {
          const A = B.acts(cur), money = g.has('scrap'); let Y = y + 6;
          A.forEach((a: any, n: number) => { const id = 'act.' + n, can = a.ok && money >= a.cost, price = a.cost && a.ok ? '' + a.cost : '', room = w3 - 26 - (price ? pix.width(price) + 18 : 0), L = pix.wrap(a.l, room), hh = L.length * LB + (a.s ? LT : 0) + 7, on = S.add({ id, x: x3 + 6, y: Y, w: w3 - 12, h: hh, go: a.go, off: can ? undefined : a.ok ? 'Not enough scrap' : 'Not with this one' }), ink = rowInk({ on, off: !can }); row(c, x3 + 6, Y, w3 - 12, hh, { on, off: !can, hit: S.hit(id), t });
            L.forEach((l, k) => pix.text(c, l, x3 + 14, Y + 3 + k * LB, { c: ink })); if (a.s) pix.text(c, pix.cut(a.s, room, 'tiny'), x3 + 14, Y + 3 + L.length * LB, { font: 'tiny', c: on ? ink : pix.DIM }); if (price) { pix.text(c, price, x3 + w3 - 13, Y + 3, { align: 'right', c: ink }); pix.icon(c, 'scrap', x3 + w3 - 13 - pix.width(price) - 12, Y + 3 + ((LB - 9) >> 1), can ? on ? ink : pix.LAMP : ink); } Y += hh + 3; });
        }
        if (cur && pick) {
          const T: any = pick.k === 'pre' ? PRE : SUF, n = pick.opts.length, O = pick.opts.map((o: any) => { const st = D.traitOn(T[o.id], pick.w.base), v = wStats({ ...pick.w, pre: undefined, suf: undefined, [pick.k]: o.id, [pick.k === 'pre' ? 'pr' : 'sr']: o.r }) as any; return { o, name: T[o.id].name + (o.own ? ' (spare)' : ''), lines: Object.keys(st).flatMap((s) => pix.wrap(statText(s, v[s]), w3 - 34)) }; }), font = !small && n < 5 ? 'head' : 'body', LN = pix.LH[font as 'head'];
          const need = O.reduce((s: number, q: any) => s + LN + q.lines.length * LB + 9, 0), tight = need > bottom - y - 10, X = x3 + 6, R = w3 - 12; let Y = y + 6; // too many to show in full: only the chosen one says what it does
          O.forEach((q: any, k: number) => { const id = 'part.' + k, on0 = S.at === id, open = !tight || on0, hh = LN + (open ? q.lines.length * LB : 0) + 7, slide = Math.round((1 - ease(clamp(since * 4 - k * .5))) * 60), on = S.add({ id, x: X, y: Y, w: R, h: hh, go: () => B.fit(q.o) }), ink = rowInk({ on }), r = pix.REGION[TRAIT_SCHOOL[q.o.id]]; if (Y + hh > bottom) return;
            row(c, X + slide, Y, R - slide, hh, { on, hit: S.hit(id), t }); if (r) { const ic = Object.keys(pix.REGION).find((z) => pix.REGION[z] === r)!; pix.rect(c, X + slide + 7, Y + 4 + ((LN - 13) >> 1), 13, 13, r.d); pix.icon(c, ic, X + slide + 9, Y + 6 + ((LN - 13) >> 1), '#ffffff'); }
            pix.text(c, pix.cut(q.name, R - slide - 34, font as 'head'), X + slide + 25, Y + 3, { font: font as 'head', c: ink }); if (open) q.lines.forEach((l: string, m: number) => pix.text(c, l, X + slide + 9, Y + 3 + LN + m * LB, { c: ink, max: 400 })); Y += hh + 2; });
        }
        const first = pick ? 'part.0' : cur ? 'w.' + cur.uid : undefined; S.end(first); const deep = S.at.startsWith('act.');
        foot(c, pick ? [['ok', 'Fit this part'], ['back', 'Keep the old one']] : deep ? [['ok', 'Do it'], ['back', 'Weapons']] : E.length ? [['ok', 'Work on it'], ['back', 'Close']] : [['back', 'Close']], 16, H - 19, g.input, { spots: S, max: W - 32 });
      },
      update(i: any, dt: number) {
        glad = Math.max(0, glad - dt * 2); since += dt; if (B.pick && since < .3) { i.ok = i.click = false; } if (S.update(i, dt)) return;
        if (!i.back) return; if (B.pick) { B.keep(); S.at = 'act.0'; } else if (S.at.startsWith('act.') && cur) S.at = 'w.' + cur.uid; else ui.close();
      } });
  };
}
