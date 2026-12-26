// The display: health, breath, clock, goal, weapon, cards. Each part slides in when it matters and out when it does not.
import { motion, meter } from '../blocks';
import type { Game } from '../game';
import * as pix from '../pix';
import { clock, tag, type Ui } from '../ui';
import { clamp, ease, hyp } from '../util';
import { era, icon, prompt, rect, text, width, wrap, LH, REGION } from '../pix';
import { look } from '../style';
import { dither, keep } from '../styles/brush';
import { visit } from './map';
import { dateText } from '../../game/theme';
import * as D from '../../game/data';
type G2 = CanvasRenderingContext2D;

/** out quickly, a little too far, and back */ const land = (k: number) => { k = clamp(k); const q = k - 1; return 1 + 2.2 * q * q * q + 1.2 * q * q; };
/** One part of the display. show() keeps it there for some seconds. */
class Part {
  private left = 0; private v = 0; constructor(readonly dx: number, readonly dy: number) {}
  show(secs = 5) { this.left = Math.max(this.left, secs); }
  /** 0 away to 1 there */ step(dt: number, always: boolean, never: boolean) { this.left -= dt; const want = !never && (always || this.left > 0); this.v = clamp(this.v + (want ? dt * 5.5 : -dt * 3)); return this.v; }
  get k() { return this.v; } get there() { return this.v > .001; }
  /** moves the pen to where the part is now, and calls f */ at(c: G2, f: () => void) { if (!this.there) return; const k = motion.calm ? 1 : land(this.v), a = motion.calm ? this.v : 1; c.save(); c.globalAlpha = a; c.translate(Math.round((1 - k) * this.dx), Math.round((1 - k) * this.dy)); f(); c.restore(); }
}

export function hud(ui: Ui): (c: G2, W: number, H: number, t: number) => void {
  const u = ui as any, vit = new Part(-150, 0), arms = new Part(0, 72), deck = new Part(0, 60), sky = new Part(70, 0), aim = new Part(0, -56), P = [vit, arms, deck, sky, aim];
  let last = 0, seek = 0, was: any = {}, of: Game | null = null, ghost = 1, xp = 0;
  /** what changed since the last frame decides what comes in */
  const watch = (g: Game, dt: number) => {
    const p = g.player as any, i = g.input as any, S = g.settings, mode = S.hud ?? 1; if (of !== g) { of = g; was = {}; ghost = p.hp / p.hpMax; xp = 0; for (const q of P) q.show(7); }
    const now: any = { hp: Math.round(p.hp), w: p.weapon?.uid, ammo: p.weapon?.ammo, slot: p.slot, lvl: p.level, xp: p.xp, pts: p.points, bag: ['bandage', 'food', 'scrap'].map((k) => g.has(k)).join(), hour: Math.floor(g.hour), place: ui.place, goal: ui.goalS, cards: ((g.skills as any)?.slots || []).map((c: any) => (c ? c.uid + (c.cd > 0 ? 'x' : '') : '')).join() }, ch = (k: string) => k in was && was[k] !== now[k];
    if (ch('hp') || ch('lvl') || ch('pts') || ch('bag')) vit.show(6); if (ch('xp')) xp = 4; xp -= dt; if (p.hp < p.hpMax * .5 || p.stam < p.stamMax * .92 || p.burn > 0 || p.poison > 0 || p.chill > 0 || p.seen > 0 || p.crouch) vit.show(3); if (ch('w') || ch('ammo') || ch('slot')) arms.show(6); if (ch('cards')) deck.show(5); if (ch('hour') || ch('place')) sky.show(6); if (ch('goal')) aim.show(9);
    if ((g as any).hot > 0 || p.ready > .3) { vit.show(5); arms.show(5); deck.show(5); } if (i.down('lb') && i.pad) deck.show(2); if (p.anim?.k === 'reload' || p.anim?.k === 'swing') arms.show(4); if (i.a('scan')) for (const q of P) q.show(4); // Focus shows everything
    was = now; for (const q of P) q.step(dt, mode === 0, mode === 2); if (mode === 2 && p.hp < p.hpMax * .35) { vit.show(1); vit.step(dt, true, false); }
  };
  return (c, W, H, t) => {
    const g = ui.g, p = g.player as any, dt = clamp(t - last, 0, .1), calm = g.peaceful; last = t; watch(g, dt); if (Math.abs(t - seek) > 1) { seek = t; visit(g); } const E = pix.EDGE;
    // hurt: the edge of the picture closes in
    const hk = p.hp / p.hpMax, low = hk < .3; if (low && !calm && !p.down) { const v = keep('hud.hurt' + pix.BITE, W, H, (q) => dither(q, 0, 0, W, H, pix.BITE, (x, y) => hyp((x - W / 2) / W, (y - H / 2) / H) * 2.1 - 1.02)); c.globalAlpha = (.3 - hk) * 2.2 * ((g.settings.flash ?? 2) < 2 || motion.calm ? .8 : .7 + Math.sin(t * 5) * .3); c.drawImage(v, 0, 0); c.globalAlpha = 1; }
    // goal and boss, top middle
    if (ui.boss) boss(c, W, ui.boss, t); else if (ui.goalS) aim.at(c, () => { const L = wrap(ui.goalS, Math.min(240, W - 320)), w = Math.max(...L.map((l) => width(l))) + 34, h = L.length * LH.body + 9, x = Math.round((W - w) / 2); pix.paper(c, x, 6, w, h, { seed: 3 }); icon(c, 'pin', x + 8, 6 + ((h - 9) >> 1), pix.darkPaper() ? pix.LAMP : pix.BITE); L.forEach((l, n) => text(c, l, W / 2 + 7, 10 + n * LH.body, { c: pix.INK, align: 'center' })); });
    if (ui.goalAt && !ui.boss && (g.settings.hud ?? 1) < 2) u.arrow(c, W, H, ui.goalAt); const way = g.flags['map.way']; if (way && (g.settings.hud ?? 1) < 2) waypoint(c, W, H, way);
    // time and place, top right
    sky.at(c, () => { const s = clock(g.hour), d = dateText(g.day), X = W - 8, night = g.night > .5; text(c, s, X, 6, { align: 'right', c: pix.CREAM, shadow: E }); icon(c, night ? 'moon' : 'sun', X - width(s) - 12, 9, E); icon(c, night ? 'moon' : 'sun', X - width(s) - 13, 8, night ? '#a9b8e0' : pix.LAMP); text(c, d, X, 7 + LH.body, { align: 'right', c: pix.CREAM, shadow: E, font: 'tiny' }); if (g.weather.rain > .15) text(c, 'Rain', X - width(d, 'tiny') - 6, 7 + LH.body, { align: 'right', c: '#9fc0d8', shadow: E, font: 'tiny' }); });
    if (ui.placeT > 0 && ui.place) { const k = clamp((4 - ui.placeT) * 3) * clamp(ui.placeT * 1.5), y = (ui.boss ? 66 : aim.k > .5 ? 40 : 26) - (motion.calm ? 0 : Math.round((1 - land((4 - ui.placeT) * 3)) * 10)), w = width(ui.place, 'head'), X = Math.round(W / 2), l = Math.round((22 + w * .2) * ease(k)); c.save(); c.globalAlpha = k; for (const [a, b] of [[-1, 0], [1, 0], [0, -1], [1, 1], [-1, 1], [0, 2]]) text(c, ui.place, X + a, y + b, { font: 'head', align: 'center', c: E }); text(c, ui.place, X, y, { font: 'head', align: 'center', c: pix.CREAM }); const Y = y + (LH.head >> 1) + 1; for (const s of [-1, 1]) { rect(c, s < 0 ? X - w / 2 - 9 - l : X + w / 2 + 9, Y + 1, l, 1, E); rect(c, s < 0 ? X - w / 2 - 9 - l : X + w / 2 + 9, Y, l, 1, pix.LAMP); } c.restore(); }
    // health, breath, level, what is in the pockets, top left
    let y1 = 9; const full = !calm; ghost = hk > ghost ? hk : Math.max(hk, ghost - dt * .35);
    if (full) vit.at(c, () => {
      const jig = g.t - p.hurtT < .25 && !motion.calm ? Math.round(Math.sin(t * 60) * 1.5) : 0, V = look.now?.vital, o = { ghost, low: low && ui.blink(8), t, max: p.hpMax }; if (V) { y1 += V(c, 8 + jig, y1, 'health', hk, o); y1 += V(c, 8, y1, 'breath', p.stam / p.stamMax, { ghost: 0, low: false, t, max: p.stamMax }); } else { pix.strip(c, 7 + jig, 7, 136, 'heart', hk, o.low ? '#ff5a4a' : '#d22c3a', { ghost, n: 10, seed: 1 }); pix.strip(c, 7, 24, 124, 'boot', p.stam / p.stamMax, p.stam < p.stamMax * .2 ? '#d8a03c' : '#5fae52', { n: 8, seed: 2 }); y1 = 42; }
      const lv = 'Level ' + p.level; text(c, lv, 9, y1, { font: 'tiny', c: pix.CREAM, shadow: E }); let X = 14 + width(lv, 'tiny'); rect(c, X - 1, y1 + 2, 42, 5, E); rect(c, X, y1 + 3, 40, 3, '#3a3a52'); rect(c, X, y1 + 3, Math.round(40 * clamp(p.xp / D.xpFor(p.level))), 3, xp > 0 && Math.sin(t * 14) > 0 ? '#ffffff' : '#b99ae8'); X += 46; if (p.points && g.skills) text(c, p.points + (p.points > 1 ? ' points to spend' : ' point to spend'), X, y1, { font: 'tiny', c: Math.sin(t * 3) > -.4 ? '#e4ccff' : '#b99ae8', shadow: E }); y1 += 12;
      let ix = 9; const put = (k: string, col: string, n?: number) => { icon(c, k, ix + 1, y1 + 1, E); icon(c, k, ix, y1, col); ix += 12; if (n !== undefined) { text(c, '' + n, ix, y1 + 4 - (LH.body >> 1), { c: pix.CREAM, shadow: E }); ix += width('' + n) + 7; } }; for (const [k, col] of [['bandage', pix.CREAM], ['food', '#e6a860'], ['scrap', '#c4ccd2']]) { const n = g.has(k); if (n) put(k, col, n); }
      if (p.burn > 0) put('fire', REGION.fire?.c || pix.LAMP); if (p.chill > 0) put('frost', REGION.frost?.c || pix.CREAM); if (p.poison > 0) put('toxin', REGION.toxin?.c || pix.GOOD); if (p.fed > 0) put('food', '#ffd08a'); if (p.flash) put('light', '#ffe9a0'); if (p.unseen > 0) put('stealth', REGION.stealth?.c || pix.DIM); if (p.seen > 0) put('eye', '#ff8a7a'); else if (p.crouch) put('eye', '#9aa6c0'); y1 += 15;
    });
    u.ghost = ghost; ui.hudTop = Math.round(8 + Math.max(0, y1 - 9) * vit.k); // y1 is where this corner ends, and that depends on the look
    // weapon, bottom left; whatever the modules draw; cards, bottom right
    if (!p.vehicle && full) arms.at(c, () => ui.weaponTag(c, W, H, t)); for (const m of g.mods) if (m.hud) try { m.hud(c, W, H, g as any); } catch (e) { g.oops(m.id + '.hud', e); } if (g.skills) deck.at(c, () => ui.slots(c, W, H, t)); ui.drawToasts(c, W, H); ui.drawCap(c, W, H); news(c, W, H, t);
    if (p.down) { const k = ease(clamp(g.downT / 1.6)); rect(c, 0, 0, W, 46 * k, '#08080e'); rect(c, 0, H - 46 * k, W, 60, '#08080e'); }
  };

  function boss(c: G2, W: number, d: any, t: number) {
    const named = d.rank === 'named', w = named ? 240 : 150, x = Math.round((W - w) / 2), y = 9 + LH[named ? 'head' : 'body']; for (const [a, b] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) text(c, d.name, W / 2 + a, 6 + b, { align: 'center', font: named ? 'head' : 'body', c: pix.EDGE }); text(c, d.name, W / 2, 6, { align: 'center', font: named ? 'head' : 'body', c: named ? '#ffdf8a' : pix.CREAM }); rect(c, x - 2, y - 1, w + 4, named ? 9 : 7, pix.EDGE); meter(c, x, y + 1, w, named ? 5 : 3, d.hp / d.hpMax, '#e0444e'); let X = x; for (const a of d.affix) { const q = (D.FAFF as any)[a]; if (!q) continue; icon(c, q.region, X, y + 12, REGION[q.region].c); text(c, q.name, X + 12, y + 12, { font: 'tiny', c: pix.CREAM, shadow: pix.EDGE }); X += width(q.name, 'tiny') + 20; } void t;
  }
  /** the place the player marked on the map */
  function waypoint(c: G2, W: number, H: number, at: any) { const g = ui.g, p = g.player, d = hyp(at.x - p.x, at.y - p.y); if (d < 6) { delete g.flags['map.way']; ui.toast('You are there', 'flag'); return; } const [x, y] = ui.scr(at.x, at.y, .4), m = 24, cx = W / 2, cy = H / 2 - 10, dx = x - cx, dy = y - cy, k = Math.min(1, (W / 2 - m) / Math.abs(dx || 1), (H / 2 - m - 34) / Math.abs(dy || 1)), X = Math.round(cx + dx * k), Y = Math.round(cy + dy * k) - (k === 1 ? 24 : 0); icon(c, at.icon || 'flag', X - 3, Y - 3, pix.EDGE); icon(c, at.icon || 'flag', X - 4, Y - 4, '#8fe0ff'); text(c, d > 999 ? (d / 1000).toFixed(1) + ' km' : Math.round(d) + ' m', X, Y + 7, { font: 'tiny', align: 'center', c: pix.CREAM, shadow: pix.EDGE }); }
  /** cards and weapons that were just found */
  function news(c: G2, W: number, H: number, t: number) {
    const o = ui.cards[0], a = ui.g.act as any; if (o) { const life = o.c.life || 4.6, k = land(o.t * 3.4) * ease(clamp((life - o.t) * 3)); if (o.era !== era) { o.era = era; o.cv = ui.cardCanvas(o.c); } const cv = o.cv, cw = cv ? cv.width : o.c.w || 120, ch = cv ? cv.height : o.c.h || 160, x = Math.round(W - (cw + 14) * k), y = Math.round(Math.max(30, H / 2 - ch / 2 - 10)); if (o.c.draw) o.c.draw(c, x, y, o.t); else if (cv) c.drawImage(cv, x, y); if (o.note) { const nw = width(o.note) + 12; pix.paper(c, Math.round(x + cw / 2 - nw / 2), y + ch + 4, nw, LH.body + 4, { kind: 'board' }); text(c, o.note, x + cw / 2, y + ch + 6, { align: 'center', c: pix.CREAM }); } }
    else if (ui.wcard && !a?.weapon) { const q = ui.wcard, k = land(q.t * 3.4) * ease(clamp((5 - q.t) * 3)); tag(c, W - 174 * k, 34, q.w, t, { cmp: q.cmp }); }
  }
}

/** short messages: at the left edge while playing, at the top while a screen is open */
/** Messages, the newest at the bottom. One that is too wide for the picture is broken into lines, and long ones stay long enough to be read */
export function toasts(ui: Ui) { return (c: G2, W: number, H: number) => {
  const warm = pix.LAMP, L = ui.news.map((o) => ({ o, lines: width(o.s) + (o.i ? 39 : 24) > Math.min(W, 460) ? pix.wrap(o.s, Math.min(W, 460) - (o.i ? 39 : 24)) : [o.s] })), tall = (n: number) => LH.body * n + 5; let y0 = ui.screen ? ui.screen.live && (ui.goalS || ui.boss) ? 40 : 6 /* under the goal, which a live screen leaves on the display */ : H - 82 - L.reduce((a, q) => a + tall(q.lines.length) + 2, 0);
  L.forEach(({ o, lines }) => { const h = tall(lines.length), k = (motion.calm ? ease(clamp(o.t * 6)) : land(o.t * 5)) * ease(clamp(((o.life || 3.4) - o.t) * 3)), w = Math.max(...lines.map((q) => width(q))) + (o.i ? 15 : 0) + 16, x = Math.round(ui.screen ? (W - w) / 2 : 8 - (1 - k) * (w + 12)), y = Math.round(ui.screen ? y0 - (1 - k) * 20 : y0); y0 += h + 2;
    pix.paper(c, x, y, w, h, { kind: 'board', shadow: false }); rect(c, x + 3, y + 3, 2, h - 6, warm); if (o.i) icon(c, o.i, x + 9, y + ((LH.body + 5 - 9) >> 1), warm); lines.forEach((q, j) => text(c, q, x + (o.i ? 23 : 9), y + 2 + j * LH.body, { c: pix.CREAM })); }); }; }
