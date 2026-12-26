// The screen where a character is made: people to start from, pages of things to choose, a figure that turns, a button for luck and one to undo.
// By mouse: click arrows, colours and bars, drag the figure round. By pad and keys: up and down, left and right, LB and RB.
import type { Game, Input, Look, Screen } from '../../src/api';
import * as pix from '../../src/pix';
import { fullBody, portrait } from '../../src/rig';
import { clamp, damp } from '../../src/util';
import { PAGES, fields, shuffle, turnField, type Field } from './fields';
import type { Wardrobe } from './types';

export interface CreateOpts {
  W: Wardrobe; look: Look; done(L: Look): void;
  /** "Your character" if left out */ title?: string; /** leave pages out: People, Body, Face, Hair, Clothes, Extras */ pages?: string[];
  /** what may be chosen, by the key in fields.ts */ allow?: (key: string, v: string) => boolean; /** a first number for luck; the same number gives the same people */ seed?: number;
}
type G2 = CanvasRenderingContext2D; const ROW = 17, PW = 60, PH = 65;

export function creator(g: Game, o: CreateOpts): Screen & { look: Look; page: number; row: number } {
  const F = fields(o.W, o.allow), pages = ['People', ...PAGES].filter((p) => !o.pages || o.pages.includes(p)); let luck = o.seed ?? Math.floor(Math.random() * 1e6), turn = .25, spin = .25, top = 0, hot: { x: number; y: number; w: number; h: number; go(mx: number): void; drag?: boolean; row?: number }[] = [], held = -1, was = '', wasT = -9, now = 0, cols = 4, fresh = 0;
  const past: Look[] = [], stars = (o.W.stars || []).map((s) => s.look), cast: Look[] = []; let casting = -1;
  /** the people to start from: the ones of the wardrobe, then new ones each time luck is asked */ const people = () => { if (casting !== luck) { casting = luck; cast.length = 0; for (let i = 0; i < 12; i++) cast.push(shuffle(s.look, o.W, luck * 31 + i * 7919, F)); } return [...stars, ...cast]; };
  const list = () => F.filter((f) => f.page === pages[s.page] && (!f.on || f.on(s.look))), grid = () => pages[s.page] === 'People';
  function put(L: Look, why: string) { if (why !== was || now - wasT > .7) { past.push(s.look); if (past.length > 80) past.shift(); } was = why; wasT = now; s.look = L; }
  const step = (f: Field, d: number) => { put(turnField(f, s.look, d), f.key); g.sound.play('ui.move'); }, undo = () => { const L = past.pop(); g.sound.play(L ? 'ui.back' : 'ui.move'); if (L) { s.look = L; was = ''; } };
  const lucky = () => { luck = (luck * 16807 + 11) % 2147483647; if (grid()) { put(shuffle(s.look, o.W, luck, F), 'luck' + luck); s.row = Math.min(s.row, people().length - 1); } else put(shuffle(s.look, o.W, luck, F, pages[s.page]), 'luck' + luck); fresh = 1; g.sound.play('ui.ok'); };
  const flip = (d: number) => { s.page = (s.page + d + pages.length) % pages.length; s.row = top = 0; g.sound.play('ui.move'); };
  // pictures are drawn once and kept
  const faces = new Map<string, HTMLCanvasElement>(); const face = (L: Look, w: number, h: number) => { const k = w + JSON.stringify(L); let c = faces.get(k); if (!c) { if (faces.size > 80) faces.clear(); faces.set(k, (c = portrait(L, w, h, { yaw: -1.2, bg: '#39405a' }))); } return c; };
  let body: HTMLCanvasElement | null = null, bodyK = ''; const figure = (w: number, h: number) => { const a = Math.round(turn * 24) / 24, k = [w, h, a].join() + JSON.stringify(s.look); if (k !== bodyK) { bodyK = k; body = fullBody(s.look, w, h, { turn: a, size: h / 2.24, foot: .95, pitch: .14 }); } return body!; };

  function rows(c: G2, x: number, y: number, w: number, h: number, i: Input) {
    const L = list(), dye = L[s.row]?.kind === 'dye' ? L[s.row] : null, n = dye ? dye.list.length : 0, sw = 13, per = Math.max(1, Math.floor(w / sw)), room = dye ? Math.ceil(n / per) * sw + 8 : 0, fit = Math.max(3, Math.floor((h - room) / ROW)); top = clamp(top, Math.max(0, s.row - fit + 1), s.row); top = clamp(top, 0, Math.max(0, L.length - fit));
    for (let r = top; r < Math.min(L.length, top + fit); r++) {
      const f = L[r], Y = y + (r - top) * ROW, on = r === s.row, ink = on ? '#fff3cf' : pix.CREAM, v = f.get(s.look), ex = x + w - 6, vw = Math.round(w * .42); pix.rect(c, x, Y, w, ROW - 2, on ? 'rgba(240,168,60,.22)' : 'rgba(24,26,38,.85)'); pix.rect(c, x, Y, on ? 3 : 2, ROW - 2, on ? pix.LAMP : '#3a4050'); if (on) g.ui.focus?.(x, Y, w, ROW - 2);
      hot.push({ x, y: Y, w: w - vw, h: ROW - 2, row: r, go: () => { s.row = r; } }); pix.text(c, pix.cut(f.name, w - vw - 14), x + 9, Y + 1, { c: ink });
      if (f.kind === 'slide') { const bx = ex - vw + 14, bw = vw - 24; pix.bar(c, bx, Y + 5, bw, 4, (v - f.min) / (f.max - f.min), on ? pix.LAMP : pix.CREAM); pix.rect(c, bx + clamp((v - f.min) / (f.max - f.min)) * (bw - 3), Y + 3, 3, 8, '#ffffff'); hot.push({ x: bx - 4, y: Y, w: bw + 8, h: ROW - 2, row: r, drag: true, go: (mx) => { s.row = r; const k = clamp((mx - bx) / bw), t = Math.round((f.min + k * (f.max - f.min)) * 100) / 100; if (t !== f.get(s.look)) put(f.set(s.look, t), f.key); } }); continue; }
      const at = f.list.indexOf(v), mid = ex - vw / 2; for (const d of [-1, 1]) { const ax = d < 0 ? ex - vw : ex - 11; pix.text(c, d < 0 ? '<' : '>', ax + 3, Y + 1, { c: on ? pix.LAMP : pix.DIM, raw: true }); hot.push({ x: ax - 3, y: Y, w: vw / 2, h: ROW - 2, row: r, go: () => { s.row = r; step(f, d); } }); }
      if (f.kind === 'dye' && v) { pix.rect(c, mid - 22, Y + 3, 44, 9, '#0c0e14'); pix.rect(c, mid - 21, Y + 4, 42, 7, v); } else pix.text(c, !v ? 'None' : `${at < 0 ? '-' : at + (f.list[0] ? 1 : 0)} / ${f.list.length - (f.list[0] ? 0 : 1)}`, mid, Y + 1, { align: 'center', c: v ? ink : pix.DIM, raw: !!v });
    }
    if (top > 0) pix.text(c, '^', x + w + 3, y, { font: 'tiny', c: pix.DIM, raw: true }); if (top + fit < L.length) pix.text(c, 'v', x + w + 3, y + fit * ROW - 12, { font: 'tiny', c: pix.DIM, raw: true });
    if (dye) { const Y = y + h - room + 6, v = dye.get(s.look); dye.list.forEach((q, n) => { const X = x + (n % per) * sw, Z = Y + Math.floor(n / per) * sw; pix.rect(c, X, Z, sw - 1, sw - 1, q === v ? '#ffffff' : '#0c0e14'); if (q) pix.rect(c, X + 1, Z + 1, sw - 3, sw - 3, q); else for (let e = 2; e < sw - 3; e++) pix.rect(c, X + e, Z + e, 1, 1, pix.BAD); hot.push({ x: X, y: Z, w: sw, h: sw, go: () => { put(dye.set(s.look, q), dye.key); g.sound.play('ui.move'); } }); }); }
  }
  function cards(c: G2, x: number, y: number, w: number, h: number) {
    const P = people(); cols = Math.max(2, Math.floor((w + 4) / (PW + 4))); const fit = Math.max(1, Math.floor((h + 4) / (PH + 4))), r = Math.floor(s.row / cols), all = Math.ceil(P.length / cols); top = clamp(top, Math.max(0, r - fit + 1), r); top = clamp(top, 0, Math.max(0, all - fit));
    P.forEach((L, n) => { const q = Math.floor(n / cols); if (q < top || q >= top + fit) return; const X = x + (n % cols) * (PW + 4), Y = y + (q - top) * (PH + 4), on = n === s.row; pix.rect(c, X - 1, Y - 1, PW + 2, PH + 2, on ? pix.LAMP : '#0c0e14'); c.drawImage(face(L, PW, PH), X, Y); if (on) g.ui.focus?.(X, Y, PW, PH); hot.push({ x: X, y: Y, w: PW, h: PH, row: n, go: () => { s.row = n; put(L, 'who' + n); g.sound.play('ui.ok'); } }); });
    if (top > 0) pix.text(c, '^', x + w + 3, y, { font: 'tiny', c: pix.DIM, raw: true }); if (top + fit < all) pix.text(c, 'v', x + w + 3, y + h - 12, { font: 'tiny', c: pix.DIM, raw: true });
  }

  const s = {
    id: 'creator', big: true, opaque: true, look: o.look, page: 0, row: 0,
    draw(c: G2, W: number, H: number, t: number) {
      now = t; hot = []; const x = 14, w = Math.round(Math.min(W * .47, 320)) - 14, px = x + w + 14, pw = W - px - 10, i = g.input; pix.rect(c, 0, 0, W, H, pix.NIGHT);
      // a lit wall and a floor behind the figure
      const cx = px + Math.round(pw * (pw > 270 ? .4 : .5)), fy = H - 38; for (let n = 0; n < 6; n++) { c.globalAlpha = .1; const r = 40 + n * 26; pix.rect(c, Math.max(px, cx - r), Math.max(30, 20 + n * 12), Math.min(pw, r * 2), fy - Math.max(30, 20 + n * 12), '#7a86b0'); } c.globalAlpha = 1; for (let n = 0; n < 9; n++) { const r = Math.round(74 * Math.sqrt(1 - ((n - 4) / 5) ** 2)); pix.rect(c, cx - r, fy - 13 + n * 2, r * 2, 2, n < 5 ? '#4a4e68' : '#3e4259'); }
      const fh = Math.min(fy - 28, 300), fw = Math.min(pw, 210), pop = fresh > 0 ? Math.round(fresh * 5) : 0; c.drawImage(figure(fw, fh), cx - (fw >> 1), fy - Math.round(fh * .95) - pop); hot.push({ x: cx - (fw >> 1), y: 30, w: fw, h: fy - 30, drag: true, go: () => {} });
      if (pw > 270) { const X = W - 104, Y = 34; pix.rect(c, X - 2, Y - 2, 92, 104, '#0c0e14'); c.drawImage(face(s.look, 88, 100), X, Y); pix.frame(c, X - 3, Y - 3, 94, 106, 'steel', t); }
      pix.text(c, o.title || 'Your character', x, 8, { font: 'head', c: pix.CREAM }); let X = x; const names = pages.map((p) => pix.width(p) + 10), all = names.reduce((a, b) => a + b + 2, 0), tight = all > W - 28 ? (W - 28 - all) / names.length : 0; pages.forEach((p, n) => { const k = Math.floor(names[n] + tight), on = n === s.page; pix.rect(c, X, 30, k, 15, on ? pix.LAMP : 'rgba(40,46,60,.95)'); pix.text(c, p, X + k / 2, 31, { c: on ? pix.INK : pix.CREAM, align: 'center' }); hot.push({ x: X, y: 30, w: k, h: 15, go: () => flip(n - s.page) }); X += k + 2; });
      s.row = clamp(s.row, 0, Math.max(0, (grid() ? people() : list()).length - 1)); if (grid()) cards(c, x, 52, w, H - 52 - 34); else rows(c, x, 52, w, H - 52 - 32, i);
      const P: [string, string][] = [['alt', 'Surprise me']]; if (past.length) P.push(['alt2', 'Undo']); P.push(['pageR', 'Next page'], ['back', 'Done']); if (W > 560) P.splice(P.length - 1, 0, ['zoomIn', 'Turn']); pix.prompts(c, P, x, H - 20, i);
    },
    update(i: Input, dt: number) {
      const I = i as any; fresh = Math.max(0, fresh - dt * 6); spin += ((i.down('rt') ? 1 : 0) - (i.down('lt') ? 1 : 0) + (i.pad ? i.rx || 0 : 0)) * dt * 3.2; if (!i.pad) spin += ((i.down('Equal') || i.down('NumpadAdd') ? 1 : 0) - (i.down('Minus') || i.down('NumpadSubtract') ? 1 : 0)) * dt * 3.2; turn = damp(turn, spin, 14, dt);
      if (!i.pad) { const at = hot.findIndex((b) => i.mx >= b.x && i.mx < b.x + b.w && i.my >= b.y && i.my < b.y + b.h), all = hot.filter((b) => i.mx >= b.x && i.mx < b.x + b.w && i.my >= b.y && i.my < b.y + b.h), b = all[all.length - 1]; if (i.click) { held = b?.drag ? at : -1; if (b) { b.go(i.mx); held = b.drag ? hot.indexOf(b) : -1; } } else if (held >= 0 && i.down('Mouse0')) { if (hot[held]?.row === undefined) spin += i.mvx * .016; else hot[held].go(i.mx); } else { held = -1; if ((i.mvx || i.mvy) && b?.row !== undefined) s.row = b.row; } }
      if (i.back) { g.sound.play('ui.ok'); g.ui.close(); return; } if (i.alt) return lucky(); if (i.alt2) return undo(); if (i.pageL || i.pageR) return flip(i.pageR ? 1 : -1);
      const L = list(), n = grid() ? people().length : L.length; if (!n) return;
      if (grid()) { const d = i.nav.x + i.nav.y * cols; if (d) { const r = s.row + d; if (r >= 0 && r < n) s.row = r; g.sound.play('ui.move'); } if (i.wheel) s.row = clamp(s.row + Math.sign(i.wheel) * cols, 0, n - 1); if (i.ok) { put(people()[s.row], 'who' + s.row); g.sound.play('ui.ok'); } return; }
      if (i.nav.y) { s.row = (s.row + i.nav.y + n) % n; g.sound.play('ui.move'); } if (i.wheel) s.row = clamp(s.row + Math.sign(i.wheel), 0, n - 1); if (i.nav.x || i.ok) step(L[clamp(s.row, 0, n - 1)], i.nav.x || 1); void I;
    },
    close() { o.done(s.look); },
  };
  return s;
}
