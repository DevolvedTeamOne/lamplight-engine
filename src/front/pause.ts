// Pause, and going down.
import { board, corners, Count, foot, head, meter, motion, sheet, slot } from '../blocks';
import type { Game } from '../game';
import * as pix from '../pix';
import { portrait } from '../rig';
import { Spots } from '../spots';
import { look } from '../style';
import { clock, weaponArt, type Ui } from '../ui';
import { clamp, ease } from '../util';
import * as D from '../../game/data';
import { dateText, FOE } from '../../game/theme';
import type { Desk } from './index';
import { Button, Buttons, G2 } from './parts';

export function pauses(ui: Ui, g: Game, api: Desk) {
  const u = ui as any; let face: { k: string; c: HTMLCanvasElement } | null = null;
  /** the player's own face, painted again only when something about it changed */
  const mug = (w: number, h: number) => { const k = [w, h, pix.WELL, pix.NIGHT, JSON.stringify(g.player.look)].join(); if (face?.k !== k) face = { k, c: portrait(g.player.look as any, w, h, { bg: pix.NIGHT }) }; return face.c; };
  /** a game with painted faces sets ui.mug, which draws one and says true */ const mugAt = (c: G2, x: number, y: number, w: number, h: number) => { if (!u.mug?.(c, x, y, w, h)) c.drawImage(mug(w, h), x, y); };

  ui.pause = () => {
    const S = new Spots(g), L = new Buttons(S), calm = () => g.peaceful, own = () => (g.veh?.fleet?.() || []).filter((v: any) => v.owned), mods = g.menuRows.flatMap((f) => f());
    const rows = (): Button[] => { const V = own(); return [{ label: 'Resume', go: () => ui.close() }, { label: 'Bag', note: 'Weapons and supplies', gap: true, go: () => u.bagOpen(false) }, { label: 'Map', note: 'Where you are, and where to go', go: () => u.map() }, ...(g.skills ? [{ label: 'Skills', note: 'Spend points and place cards', right: g.player.points ? '+' + g.player.points : '', go: () => ui.skills() }] : []), ...(V.length ? [{ label: 'Vehicles', note: 'What you own, and its parts', go: () => g.veh.openCard(V.find((v: any) => v.uid === g.player.vehicle?.uid) || V[V.length - 1]) }] : []), ...mods.map(([label, note, go]) => ({ label, note, go })), { label: 'Settings', note: 'Sound, picture, controls and help', gap: true, go: u.settings }, { label: 'Controls', note: 'What each button does', go: u.controls }, { label: 'Save and quit', note: 'Back to the title', go: () => { g.save(); ui.closeAll(); api.quit(); } }]; };
    ui.open({ id: 'pause', big: true,
      draw(c: G2, W: number, H: number, t: number) {
        pix.dim(c, W, H, .7); const list = rows(), LB = pix.LH.body, y = 9 + pix.LH.head + 9, bottom = H - 27, w = Math.min(214, Math.floor(W * .44)), tall = Math.min(bottom - y - 14, Buttons.tall(list)); head(c, 'Paused', 16, 9, t); pix.text(c, dateText(g.day) + ', ' + clock(g.hour), W - 16, 13, { align: 'right', c: pix.LAMP }); board(c, 12, y, w, tall + 14, 1); S.begin(); L.draw(c, list, 19, y + 7, w - 14, tall, t);
        foot(c, [['ok', 'Select'], ['back', 'Resume']], 16, H - 19, g.input, { spots: S }); S.end('b0'); const note = list[+S.at.slice(1)]?.note; if (note) pix.text(c, pix.cut(note, W - w - 44), W - 16, H - 19, { align: 'right', c: pix.CREAM });
        // you
        const p = g.player as any, x = w + 20, W2 = Math.min(W - x - 12, 330), X = W - 12 - W2, fw = 62, fh = 72; board(c, X, y, W2, fh + 20, 3); slot(c, X + 10, y + 10, fw, fh, { t }); mugAt(c, X + 12, y + 12, fw - 4, fh - 4); const ax = X + fw + 20, aw = W2 - fw - 30; let Y = y + 9;
        if (!calm()) { pix.text(c, 'Level ' + p.level, ax, Y, { font: 'head', c: pix.CREAM }); Y += pix.LH.head + 1; meter(c, ax, Y, aw, 6, p.xp / D.xpFor(p.level), pix.LAMP); Y += 10; const st: [string, string, string][] = [['heart', Math.ceil(p.hp) + ' / ' + Math.round(p.hpMax), 'Health'], ['skull', g.kills + ' down', '']]; for (const [ic, v, l] of st) { pix.icon(c, ic, ax, Y + ((LB - 9) >> 1), pix.LAMP); pix.text(c, v, ax + 14, Y, { c: pix.CREAM }); pix.text(c, pix.cut(l, aw - pix.width(v) - 20), ax + 20 + pix.width(v), Y, { c: pix.DIM }); Y += LB; } }
        else { const you = p.name as string | undefined; if (you) { const big = pix.width(you, 'head', true) <= aw; pix.text(c, big ? you : pix.cut(you, aw), ax, Y, { font: big ? 'head' : 'body', c: pix.CREAM, raw: true }); Y += pix.LH.head + 2; } pix.text(c, 'Day ' + (g.day + 1), ax, Y, you ? { c: pix.LAMP } : { font: 'head', c: pix.CREAM }); Y += pix.LH.head + 4; }
        let Z = y + fh + 25; const G = ui.goalS ? pix.wrap(ui.goalS, W2 - 38) : []; if (G.length && Z + G.length * LB + 14 < bottom) { const h = G.length * LB + 11; sheet(c, X, Z, W2, h, 4); pix.icon(c, 'pin', X + 11, Z + ((h - 9) >> 1), pix.darkPaper() ? pix.LAMP : pix.BITE); G.forEach((l, n) => pix.text(c, l, X + 27, Z + 5 + n * LB, { c: pix.INK })); Z += h + 5; }
        if (!calm() && p.weapon && Z + 46 < bottom) { const w0 = p.weapon, h = Math.min(74, bottom - Z); board(c, X, Z, W2, h, 6); const n = D.wName(w0); slot(c, X + 8, Z + 7, 104, h - 14, { t }); c.drawImage(weaponArt(w0, 100, h - 18, ''), X + 10, Z + 9); corners(c, X + 8, Z + 7, 104, h - 14, pix.RAR[w0.rarity][0], 6); const N = pix.wrap(n, W2 - 130).slice(0, 2); let q = Z + 7; for (const l of N) { pix.text(c, l, X + 120, q, { c: pix.CREAM }); q += LB; } const B = D.BASES[w0.base as keyof typeof D.BASES] as any; if (q + 10 < Z + h) pix.text(c, B.mag ? w0.ammo + ' / ' + g.has(B.ammo) : [w0.pre && D.PRE[w0.pre].name, w0.suf && D.SUF[w0.suf].name].filter(Boolean).join(', '), X + 120, q + 1, { font: 'tiny', c: pix.DIM }); }
      },
      update(i: any, dt: number) { if (!S.update(i, dt) && (i.back || i.hit('menu'))) ui.close(); } });
  };

  ui.downScreen = () => {
    const S = new Spots(g), L = new Buttons(S), p = g.player as any, k = p.killer, gone = g.settings.permadeath, by = k ? (k.pid ? k.name || 'someone' : k.name || (k.kind ? 'a ' + k.kind : 'a ' + FOE)) : p.burn > 0 ? 'fire' : 'your wounds', kills = new Count(); let t0 = -1, done = false;
    const go = () => { if (done) return; done = true; if (gone) { api.erase(); ui.closeAll(); api.quit(); return; } g.downT = -99; ui.closeAll(); ui.fade(1, .01, () => { g.wake(); g.downT = 0; ui.fade(0, 1.4); }); };
    ui.open({ id: 'down', big: true,
      draw(c: G2, W: number, H: number, t: number) {
        if (t0 < 0) t0 = t; const s = t - t0, a = (from: number, secs = .35) => (motion.calm ? 1 : ease(clamp((s - from) / secs))); pix.rect(c, 0, 0, W, H, `rgba(6,6,10,${(.88 * a(0, .5)).toFixed(3)})`); const red = '#e0483e', mid = Math.round(W / 2), y = Math.round(H * .2), big = gone ? 'That was all of it' : 'You went down', font = pix.width(big, 'big') > W - 30 ? 'head' : 'big', up = Math.round((1 - a(.1)) * 14);
        c.globalAlpha = a(.1); const bw = pix.width(big, font); for (const [q, r] of [[-1, 0], [1, 0], [0, -1], [2, 2]]) pix.text(c, big, mid + q, y - up + r, { font, align: 'center', c: '#1c0608' }); pix.text(c, big, mid, y - up, { font, align: 'center', c: red }); const lw = Math.round((bw / 2 + 20) * a(.35)); pix.rect(c, mid - lw, y + pix.LH[font] + 6, lw * 2, 1, red);
        c.globalAlpha = a(.5); let Y = y + pix.LH[font] + 16; pix.text(c, 'Day ' + (g.day + 1) + ', to ' + by + '.', mid, Y, { align: 'center', c: pix.CREAM }); Y += pix.LH.body + 10; c.globalAlpha = a(.7);
        const st: [string, string][] = [['Level', '' + p.level], ['Day', '' + (g.day + 1)], ['Down', '' + (a(.7) > .2 ? kills.to(g.kills, t) : 0)]], cw = Math.min(96, (W - 40) / 3); st.forEach(([l, v], n) => { const X = Math.round(mid + (n - 1.5) * cw); board(c, X + 3, Y, cw - 6, pix.LH.head + pix.LH.tiny + 12, n); pix.text(c, v, X + cw / 2, Y + 4, { font: 'head', align: 'center', c: pix.CREAM }); pix.text(c, l, X + cw / 2, Y + 6 + pix.LH.head, { font: 'tiny', align: 'center', c: pix.DIM }); }); Y += pix.LH.head + pix.LH.tiny + 24;
        pix.text(c, gone ? 'One life was the rule. The save is erased.' : 'You wake at home the next morning.', mid, Y, { align: 'center', c: pix.CREAM, max: W - 30 }); Y += pix.LH.body * 2 + 4; c.globalAlpha = a(.9); S.begin(); const w = Math.max(140, pix.width(gone ? 'Title' : 'Wake up') + 40); if (s > .6 || motion.calm) L.draw(c, [{ label: gone ? 'Title' : 'Wake up', go }], mid - (w >> 1), Math.min(Y, H - 44), w, 22, t); foot(c, [['ok', 'Select']], mid, H - 18, g.input, { align: 'center' }); S.end('b0'); c.globalAlpha = 1; void look;
      },
      update(i: any, dt: number) { if (!S.update(i, dt) && i.ok) go(); } });
  };
}
