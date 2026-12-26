// The bag: two hands, six places, the storage at home, and what is in the pockets. Everything can be dragged, also with keys and pad: X picks up, A puts down.
import { board, corners, foot, scrollbar, slot, slotInk, tip } from '../blocks';
import type { Game } from '../game';
import * as pix from '../pix';
import { Spots } from '../spots';
import { tag, weaponArt, type Ui } from '../ui';
import { clamp } from '../util';
import * as D from '../../game/data';
import { BASES, wName, type Weapon } from '../../game/data';
import { G2, pages } from './parts';

type At = 'hand' | 'bag' | 'stash';
const ROOM = 6, COLS = 6;
const SORTS: [string, (a: Weapon, b: Weapon) => number][] = [['Sort by rarity', (a, b) => pix.RARITIES.indexOf(b.rarity) - pix.RARITIES.indexOf(a.rarity)], ['Sort by kind', (a, b) => (a.base < b.base ? -1 : a.base > b.base ? 1 : 0)], ['Sort by damage', (a, b) => hits(b) - hits(a)]];
const hits = (w: Weapon) => { const B = BASES[w.base]; return B.dmg * (B.pellets || 1) * D.MKD[w.mk]; };

export function bags(ui: Ui, g: Game) {
  const top = pages(ui, g);
  ui.bagOpen = (stash = false) => {
    const S = new Spots(g), p = g.player as any, home = stash || g.isHome(), fight = !g.peaceful; let from = 0, sort = 0;
    const row = (at: At): (Weapon | null)[] => (at === 'hand' ? p.weps : at === 'bag' ? p.bag : g.stash), get = (at: At, i: number) => row(at)[i] || null, changed = (s = 'weapon.found') => { g.weaponDirty(); g.sound.play(s); }, spot = (id: string): [At, number] => { const [a, n] = id.split('.'); return [a as At, +n]; };
    const take = (at: At, i: number) => { if (at === 'hand') p.weps[i] = null; else row(at).splice(i, 1); };
    /** puts a weapon in another place. What is there already comes back the other way */
    const move = (id: string, at: At, i: number) => { const [a0, n] = spot(id), w = get(a0, n), other = get(at, i); if (!w) return; if (other) { row(at)[i] = w; row(a0)[n] = other; } else { take(a0, n); if (at === 'hand') p.weps[i] = w; else row(at).push(w); } changed(''); };
    const hold = (at: At, i: number) => { if (at === 'hand') { p.slot = i; changed(); return; } const w = get(at, i)!, o = p.weps[p.slot]; take(at, i); p.weps[p.slot] = w; if (o) { const f = p.weps.indexOf(null); if (f >= 0) p.weps[f] = o; else row(at).push(o); } changed(); };
    const away = (at: At, i: number) => { const w = get(at, i); if (!w) return; take(at, i); if (!home) g.dropWeapon(p.x, p.y, w); else if (at === 'stash' && p.bag.length < ROOM) p.bag.push(w); else g.stash.push(w); changed('ui.drop'); };
    const tidy = () => { const f = SORTS[sort][1]; p.bag.sort(f); if (home) g.stash.sort(f); sort = (sort + 1) % SORTS.length; };
    const use: Record<string, () => void> = { food: () => g.eat(), bandage: () => { if (p.hp >= p.hpMax - 1 && !p.poison) { ui.toast('You are fine', 'heart'); return; } ui.closeAll(); g.bandage(); } };

    ui.open({ id: 'bag', big: true, /** for tests */ spots: S,
      draw(c: G2, W: number, H: number, t: number) {
        const LB = pix.LH.body, LT = pix.LH.tiny, small = W < 560; pix.dim(c, W, H, .82); S.begin(); const y = top.draw(c, S, 'bag', 16, 9, W - 32, t), bottom = H - 27, side = fight ? 176 : 190, w = W - 24 - side - 6, x = 12, sw = Math.floor((w - 18 - (COLS - 1) * 4) / COLS); board(c, x, y, w, bottom - y, 1);
        const label = (s: string, Y: number, r = '') => { pix.text(c, s, x + 9, Y, { font: 'tiny', c: pix.LAMP }); if (r) pix.text(c, r, x + 9 + pix.width(s, 'tiny') + 6, Y, { font: 'tiny', c: pix.DIM }); };
        const have = Object.keys(D.ITEM).filter((k) => g.has(k)), iw = 40, ih = LB + 9, per = Math.max(1, Math.floor((w - 14) / (iw + 4))), lines = Math.max(1, Math.min(fight ? 2 : 5, Math.ceil(have.length / per))); let Y = y + 7;
        /** one place, with whatever is in it */
        const cell = (at: At, i: number, X: number, Y0: number, cw: number, ch: number) => {
          const id = at + '.' + i, w0 = get(at, i), held = S.held?.from === id, on = S.add({ id, x: X, y: Y0, w: cw, h: ch, mouseOnly: !w0 && !S.held, go: w0 ? () => hold(at, i) : undefined, alt: w0 ? () => void S.lift() : undefined, alt2: w0 ? () => away(at, i) : undefined, carry: w0 ? id : undefined, drop: (f: string) => move(f, at, i), takes: (f: string) => f !== id });
          slot(c, X, Y0, cw, ch, { on: on || S.can(S.now) && S.at === id, hit: S.hit(id), t }); if (!w0) { if (at === 'hand') pix.text(c, pix.cut('Empty hand', cw - 8, 'tiny'), X + cw / 2, Y0 + ((ch - LT) >> 1), { font: 'tiny', align: 'center', c: pix.DIM }); return; } c.globalAlpha = held ? .3 : 1; const aw = Math.min(cw - 6, 96), big = at === 'hand' && cw > 150; c.drawImage(weaponArt(w0, aw, ch - 6, ''), X + (big ? 4 : (cw - aw) >> 1), Y0 + 3); c.globalAlpha = 1;
          if (w0.rarity !== 'steel') { const m = pix.RAR[w0.rarity]; pix.rect(c, X + 1, Y0 + ch - 3, cw - 2, 2, m[0]); if (on) corners(c, X, Y0, cw, ch, m[0], 5); for (let q = 0; q <= pix.RARITIES.indexOf(w0.rarity) - 1; q++) pix.rect(c, X + 3 + q * 4, Y0 + 3, 2, 2, m[0]); }
          if (at === 'hand') { if (big) { pix.wrap(wName(w0), cw - aw - 14).slice(0, 2).forEach((l, n) => pix.text(c, l, X + aw + 10, Y0 + 4 + n * LB, { c: slotInk({ on }) })); } if (i === p.slot) { pix.rect(c, X, Y0, 3, ch, pix.LAMP); } }
        };
        if (fight) {
          label('In your hands', Y); Y += LT + 1; const hw = Math.floor((w - 18 - 4) / 2), hh = small ? 34 : 44; for (const i of [0, 1]) cell('hand', i, x + 9 + i * (hw + 4), Y, hw, hh); Y += hh + 6; const ch = small ? 28 : 40; label('Bag', Y, p.bag.length + ' of ' + ROOM);
          const sl = SORTS[sort][0], kw = pix.width(sl, 'tiny') + 12, sx = x + w - 9 - kw, on = S.add({ id: 'sort', x: sx, y: Y - 2, w: kw, h: LT + 3, go: tidy }); pix.rect(c, sx, Y - 2, kw, LT + 3, on ? pix.LAMP : pix.WELL); pix.text(c, sl, sx + 6, Y - 1, { font: 'tiny', c: on ? pix.NIGHT : pix.CREAM });
          Y += LT + 3; for (let i = 0; i < ROOM; i++) cell('bag', i, x + 9 + i * (sw + 4), Y, sw, ch); Y += ch + 6; const foot0 = bottom - 8 - LT - lines * (ih + 3);
          if (home) { const n = g.stash.length; label('Storage', Y, '' + n); Y += LT + 1; const fit = Math.max(1, Math.floor((foot0 - Y - 2) / (ch + 4))), all = Math.ceil((n + 1) / COLS), [a, q] = spot(S.at || 'x.0'); if (a === 'stash') from = clamp(from, Math.floor(q / COLS) - fit + 1, Math.floor(q / COLS)); from = clamp(from, 0, Math.max(0, all - fit));
            for (let r = 0; r < Math.min(all, from + fit + 1); r++) for (let k = 0; k < COLS; k++) { const i = r * COLS + k; if (i > n) break; if (r >= from && r < from + fit) cell('stash', i, x + 9 + k * (sw + 4), Y + (r - from) * (ch + 4), sw, ch); else if (i < n && (r === from - 1 || r === from + fit)) S.add({ id: 'stash.' + i, x: x + 9 + k * (sw + 4), y: r < from ? Y - 3 : Y + fit * (ch + 4), w: sw, h: 1 }); } scrollbar(c, x + w - 6, Y, fit * (ch + 4) - 4, from, fit, all); }
          Y = foot0;
        }
        if (S.held && fight && !home) { const h = lines * (ih + 3) + LT - 2, on = S.add({ id: 'floor.0', x: x + 9, y: Y, w: w - 18, h, drop: (f: string) => { const [a, i] = spot(f); away(a, i); } }); slot(c, x + 9, Y, w - 18, h, { on, t }); pix.text(c, 'Drop it on the ground', x + w / 2, Y + ((h - LB) >> 1), { align: 'center', c: slotInk({ on }) }); }
        else { label('In your pockets', Y); Y += LT + 2; if (!have.length) pix.text(c, 'Nothing in it yet.', x + 9, Y + 3, { c: pix.DIM }); have.slice(0, per * lines).forEach((k, n) => { const X = x + 9 + (n % per) * (iw + 4), Q = Y + Math.floor(n / per) * (ih + 3), id = 'item.' + k, on = S.add({ id, x: X, y: Q, w: iw, h: ih, go: use[k] }); slot(c, X, Q, iw, ih, { on, hit: S.hit(id), t }); pix.icon(c, D.ITEM[k].icon, X + 5, Q + ((ih - 9) >> 1), on ? slotInk({ on }) : pix.LAMP); const s = '' + g.has(k); pix.text(c, s, X + iw - 5, Q + ((ih - LB) >> 1), { align: 'right', c: slotInk({ on }) }); }); }
        S.end(p.weapon ? 'hand.' + p.slot : undefined);
        // what is chosen, on the right
        const id = S.held ? S.held.from : S.at, X = W - 12 - side, [a, i] = spot(id || 'x.0'), w0 = a === 'hand' || a === 'bag' || a === 'stash' ? get(a, i) : null, k = a === ('item' as any) ? id.slice(5) : ''; if (w0) tag(c, X + 6, y, w0, t, { cmp: w0 === p.weapon ? null : p.weapon, room: bottom - y + 4 }); else if (k) tip(c, X + 2, y, [D.ITEM[k].name, D.ITEM[k].info, k === 'scrap' || use[k] ? '' : ''], W, H, side - 24); else if (fight && !p.weapon && !p.bag.length) pix.text(c, 'Nothing but your hands.', X + 6, y + 6, { c: pix.DIM, max: side - 12 });
        if (S.held) { const w1 = get(...spot(S.held.from)); if (w1) { const n = S.now, X1 = S.held.mouse ? g.input.mx - 30 : (n?.x || 0) + 8, Y1 = S.held.mouse ? g.input.my - 14 : (n?.y || 0) - 10; c.drawImage(weaponArt(w1, 64, 28, ''), Math.round(X1), Math.round(Y1)); } }
        const P: [string, string][] = S.held ? [['ok', 'Put it here'], ['back', 'Keep it there']] : w0 ? [['ok', 'Hold it'], ['alt', 'Move it'], ['alt2', home ? (a === 'stash' ? 'Take along' : 'Store it') : 'Drop'], ['back', 'Close']] : k ? [...(use[k] ? [['ok', k === 'food' ? 'Eat' : 'Use'] as [string, string]] : []), ['back', 'Close']] : [['ok', 'Select'], ['back', 'Close']]; foot(c, P, 16, H - 19, g.input, { spots: S, max: W - 32 });
      },
      update(i: any, dt: number) { const held = !!S.held; if (!held && top.update(i, 'bag')) return; if (i.wheel && home) from += Math.sign(i.wheel); if (S.update(i, dt) || held) return; if (i.back || i.hit('KeyI') || i.hit('menu')) ui.close(); } });
  };
}
