// The skill web on screen: pan, zoom, buy, give back, pin cards and arrange the four slots. Also the picture of a card and the slots on the HUD.
import type { Game, Input, Screen } from '../../src/api';
import { label as keyLabel } from '../../src/binds';
import * as pix from '../../src/pix';
import { CREAM, DIM, INK, LAMP, NIGHT, PAPER, PAPER2, RAR, REGION, SOFT, cut, era, frame, icon, line, mk, paper, prompt, prompts, rect, text, width } from '../../src/pix';
import { look } from '../../src/style';
import { clamp, damp } from '../../src/util';
import { CARDS, CURSE, LINKS, NODES, NodeDef } from '../../game/skills';
import { statText } from '../../game/stats';
import * as web from './index';
import type { Card } from './index';

type G2 = CanvasRenderingContext2D;
const KIND: Record<string, string> = { core: 'Start', minor: 'Small step', notable: 'Notable', key: 'Keystone', bridge: 'Bridge', socket: 'Card socket' };
const RADIUS: Record<string, number> = { core: 13, minor: 6, notable: 10, key: 13, bridge: 8, socket: 11 };

// ---------- cards ----------
const art = new Map<string, HTMLCanvasElement>();
/** The face of a card, any size. Under 100 pixels tall only the picture and the finish are drawn. Cached, so do not draw on it. */
export function cardArt(c: Card, w: number, h: number): HTMLCanvasElement {
  const key = [c.id, c.rarity, w, h, era].join(); let cv = art.get(key); if (cv) return cv;
  cv = mk(w, h); const g = cv.getContext('2d')!, d = CARDS[c.id], s = REGION[d.school], small = h < 100, picH = small ? h - 6 : Math.round(h * 0.4);
  rect(g, 0, 0, w, h, PAPER); rect(g, 3, 3, w - 6, picH, s.d);
  // bands of light behind the emblem, brighter toward the middle
  for (let i = 0; i < 5; i++) { const q = Math.round((picH / 2) * (1 - i / 5)); g.globalAlpha = 0.16; rect(g, 3, 3 + picH / 2 - q, w - 6, q * 2, s.c); } g.globalAlpha = 1;
  const k = Math.max(1, Math.floor((Math.min(w, picH) - 8) / 9)), x = Math.round(w / 2 - 4.5 * k), y = Math.round(3 + picH / 2 - 4.5 * k); icon(g, d.icon, x + k, y + k, 'rgba(10,12,20,.45)', k); icon(g, d.icon, x, y, s.c, k); icon(g, d.icon, x, y - 1, 'rgba(255,255,255,.22)', k);
  if (!small) {
    const long = width(d.name) > w - 12; text(g, d.name, 7, picH + (long ? 8 : 5), { c: INK, max: w - 12, font: long ? 'tiny' : 'body' }); rect(g, 7, picH + 20, w - 14, 1, PAPER2);
    // what is too long for the card, as in some languages, is written small
    const said = d.text(web.powerOf(c)), room = h - (h > 170 ? 19 : 4) - picH - 22; let font: 'body' | 'tiny' = 'body', high = 12, L = pix.wrap(said, w - 13); if (L.length * high > room) { font = 'tiny'; high = pix.LH.tiny; L = pix.wrap(said, w - 13, font); } L.slice(0, Math.floor(room / high)).forEach((l, i) => text(g, l, 7, picH + 22 + i * high, { c: SOFT, font }));
    if (h > 170) text(g, d.cd + ' s to recover', 7, h - 18, { font: 'tiny', c: SOFT });
  }
  frame(g, 0, 0, w, h, c.rarity, 0); if (art.size > 200) art.clear(); art.set(key, cv); return cv;
}
/** The four slots at the bottom right of the HUD. (right, bottom) is their corner; choosing is -2 while the player holds the card button. */
export function drawSlots(g: G2, slots: (Card | null)[], right: number, bottom: number, inp: { pad: boolean }, t: number, choosing: number) {
  const PAD = ['A', 'B', 'X', 'Y'], W = 32, H = 42;
  slots.forEach((c, i) => {
    const x = right - (4 - i) * (W + 4) + 4, y = bottom - H - (choosing === -2 ? 6 : 0);
    if (!c) { g.globalAlpha = 0.5; rect(g, x, y, W, H, 'rgba(12,14,22,.7)'); rect(g, x, y, W, 1, '#3a4252'); g.globalAlpha = 1; } else {
      g.drawImage(cardArt(c, W, H), x, y); const k = c.cd ? c.cd / (c.cdMax || c.cd) : 0;
      if (k > 0) { rect(g, x + 2, y + 2, W - 4, Math.ceil((H - 4) * k), 'rgba(10,12,20,.74)'); text(g, String(Math.ceil(c.cd!)), x + W / 2, y + H / 2 - 7, { align: 'center', c: CREAM, shadow: '#0c0e14' }); }
    }
    text(g, keyLabel('slot', inp.pad ? PAD[i] : String(i + 1), inp.pad, inp), x + W / 2, y + H - 9, { font: 'tiny', align: 'center', c: '#ffffff', shadow: '#0c0e14' });
  });
  void t;
}

// ---------- the screen ----------
export class WebScreen implements Screen {
  id = 'web'; opaque = true;
  private x = 0; private y = 0; private z = 0.95; private at: NodeDef = web.byId.get('core')!; private flash: Record<string, number> = {};
  /** which page is up, the cell the cursor is on, the card in hand, and the socket a card is being chosen for */
  private page: 'web' | 'cards' = 'web'; private cell = 0; private held = -1; private socket: string | null = null; private time = 0; private hot: number[][] = [];
  constructor(private g: Game) { }
  open() { this.page = 'web'; this.held = -1; this.socket = null; this.g.sound.play('web.open'); }
  close() { this.g.sound.play('web.close'); }
  private pos(n: { x: number; y: number }, W: number, H: number) { return [Math.round((W - 190) / 2 + (n.x - this.x) * this.z), Math.round(H / 2 + (n.y - this.y) * this.z)]; }

  draw(c: G2, W: number, H: number, t: number) {
    rect(c, 0, 0, W, H, NIGHT); if (this.page === 'cards') return this.drawCards(c, W, H, t);
    // a quiet grid that moves with the web
    const step = 28 * this.z, gx = ((-this.x * this.z) % step + step) % step, gy = ((-this.y * this.z) % step + step) % step; c.fillStyle = '#212a38'; for (let y = gy; y < H; y += step) for (let x = gx; x < W; x += step) c.fillRect(x | 0, y | 0, 1, 1);
    for (const [a, b] of LINKS) {
      const A = web.byId.get(a)!, B = web.byId.get(b)!, [x0, y0] = this.pos(A, W, H), [x1, y1] = this.pos(B, W, H); if (Math.max(x0, x1) < 0 || Math.min(x0, x1) > W || Math.max(y0, y1) < 0 || Math.min(y0, y1) > H) continue;
      const on = web.owned.has(a) && web.owned.has(b), near = web.owned.has(a) || web.owned.has(b); line(c, x0, y0, x1, y1, on ? REGION[B.school].c : near ? '#5b6880' : '#303b4c', on ? 2 : 1);
      if (on) { const k = (t * 0.35 + (A.x * 0.013)) % 1; rect(c, x0 + (x1 - x0) * k - 1, y0 + (y1 - y0) * k - 1, 3, 3, '#ffffff'); }
    }
    for (const n of NODES) this.drawNode(c, n, W, H, t);
    if (look.now) paper(c, 8, 6, 176, 40, { kind: 'board' }); else rect(c, 8, 6, 176, 38, 'rgba(20,26,36,.86)'); const p = this.g.player; text(c, 'Skill web', 14, 8, { font: 'head', c: CREAM, shadow: '#0c0e14' }); const level = 'Level ' + p.level; text(c, level, 14, 27, { c: DIM }); text(c, p.points === 1 ? '1 point to spend' : p.points + ' points to spend', 24 + width(level), 27, { c: p.points ? LAMP : DIM });
    this.drawInfo(c, W, H);
  }
  private drawNode(c: G2, n: NodeDef, W: number, H: number, t: number) {
    const [x, y] = this.pos(n, W, H); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return;
    const s = REGION[n.school], has = web.owned.has(n.id), can = web.canBuy(n.id), r = Math.max(2, Math.round(RADIUS[n.size] * clamp(this.z, 0.5, 1.4))), sel = n === this.at, f = this.flash[n.id] || 0;
    // steps are diamonds, sockets are card shaped, everything else is a cut square, so size and shape tell them apart without colour
    const shape = (k: number, col: string) => {
      c.fillStyle = col; if (n.size === 'socket') { c.fillRect(x - Math.round(k * 0.75), y - k, Math.round(k * 1.5) + 1, k * 2 + 1); return; }
      const cut = n.size === 'minor' || n.size === 'bridge' ? k : Math.round(k * 0.4); for (let q = -k; q <= k; q++) { const w = k - Math.max(0, Math.abs(q) - (k - cut)); c.fillRect(x - w, y + q, w * 2 + 1, 1); }
    };
    if (sel) shape(r + 4 + (Math.sin(t * 6) > 0 ? 1 : 0), CREAM); if (f > 0) { c.globalAlpha = f; shape(r + Math.round((1 - f) * 18), s.c); c.globalAlpha = 1; }
    shape(r + 1, '#0b0e15'); shape(r, has ? s.c : can ? s.d : '#3a4556'); shape(r - 2, has ? s.d : '#1b2330');
    const card = web.pins[n.id]; if (card && r > 7) { c.drawImage(cardArt(card, Math.round(r * 1.5), r * 2), x - Math.round(r * 0.75), y - r); return; }
    if (n.size === 'minor') { if (has) shape(Math.max(1, r - 3), s.c); } else if (n.size === 'socket') rect(c, x - 2, y - 2, 5, 5, has ? s.c : '#5b6880'); else if (r >= 7) icon(c, n.size === 'core' ? 'star' : n.school, x - 4, y - 4, has ? '#ffffff' : can ? s.c : '#8794a8'); if (n.size === 'key' && r > 8) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) rect(c, x + a * r - 1, y + b * r - 1, 3, 3, has ? '#ffffff' : s.c);
  }
  private drawInfo(c: G2, W: number, H: number) {
    const n = this.at, s = REGION[n.school], x = W - 184, w = 176, inp = this.g.input, lines: [string, string][] = [];
    for (const k in n.stats) lines.push([statText(k, n.stats[k]), INK]); for (const r of n.rules || []) lines.push([statText(r, 1), INK]);
    const card = web.pins[n.id]; if (card) { const q = web.pinStats(card); for (const k in q) lines.push([statText(k, q[k]), INK]); if (card.rarity === 'cursed') for (const k in CURSE) lines.push([statText(k, CURSE[k]), pix.BAD]); } else if (n.size === 'socket') lines.push(['Pin a skill card here to wear it instead of playing it.', INK]); if (n.id === 'core') lines.push(['Every path begins here.', INK]);
    const rows = lines.flatMap(([l, col]) => pix.wrap(l, w - 20).map((q) => [q, col] as const)), h = 52 + rows.length * 13;
    paper(c, x, 8, w, h, { seed: 3 }); rect(c, x + 8, 15, 15, 15, s.d); icon(c, n.size === 'core' ? 'star' : n.school, x + 11, 18, '#ffffff'); text(c, cut(n.size === 'minor' ? s.name + ' step' : card ? card.name : n.name, w - 36, 'head'), x + 29, 11, { font: 'head', c: INK }); text(c, KIND[n.size] + (n.id === 'core' ? '' : ', ' + s.name), x + 29, 28, { font: 'tiny', c: SOFT });
    rows.forEach(([l, col], i) => text(c, l, x + 10, 42 + i * 13, { c: col }));
    const say: [string, string][] = []; if (web.canBuy(n.id)) say.push(['ok', 'Take it, 1 point']); if (n.size === 'socket' && web.owned.has(n.id)) say.push(['ok', card ? 'Change card' : 'Pin a card']); if (web.canRefund(n.id)) say.push(['alt2', 'Give it back']); else if (card) say.push(['alt2', 'Unpin']);
    say.forEach(([a, l], i) => prompt(c, a, x + 4, 16 + h + i * 17, inp, l));
    const free = web.loose.length; prompts(c, [['alt', 'Cards' + (free ? ' (' + free + ')' : '')], ['zoomIn', 'Closer'], ['zoomOut', 'Wider'], ['back', 'Close']], 12, H - 18, inp);
  }

  private cells() { return web.SLOTS + web.ROOM; }
  private cardAt(i: number): Card | null { return i < web.SLOTS ? web.slots[i] : web.loose[i - web.SLOTS] || null; }
  private box(i: number) { return i < web.SLOTS ? [20 + i * 50, 48] : [20 + ((i - web.SLOTS) % 8) * 50, 132 + Math.floor((i - web.SLOTS) / 8) * 64]; }
  private drawCards(c: G2, W: number, H: number, t: number) {
    const inp = this.g.input, pick = this.socket; text(c, pick ? 'Choose a card for the socket' : 'Skill cards', 14, 8, { font: 'head', c: CREAM, shadow: '#0c0e14' }); if (!pick) text(c, 'In the four slots', 20, 32, { c: DIM }); text(c, 'Not in use, ' + web.loose.length + ' of ' + web.ROOM, 20, 116, { c: DIM }); this.hot = [];
    for (let i = 0; i < this.cells(); i++) {
      const [x, y] = this.box(i), card = this.cardAt(i), off = pick && i < web.SLOTS; this.hot.push([x, y, 44, 58]); if (off) c.globalAlpha = 0.3;
      if (this.held === i) rect(c, x, y, 44, 58, '#232c3a'); else if (card) c.drawImage(cardArt(card, 44, 58), x, y); else { rect(c, x, y, 44, 58, '#1b2330'); rect(c, x, y, 44, 1, '#303b4c'); } c.globalAlpha = 1;
      if (i === this.cell) { const q = Math.sin(t * 6) > 0 ? 3 : 2; for (const [a, b, w, h] of [[x - q, y - q, 44 + q * 2, 1], [x - q, y + 57 + q, 44 + q * 2, 1], [x - q, y - q, 1, 58 + q * 2], [x + 43 + q, y - q, 1, 58 + q * 2]]) rect(c, a, b, w, h, CREAM); if (this.held >= 0) { const h = this.cardAt(this.held); if (h) c.drawImage(cardArt(h, 44, 58), x + 6, y - 8); } }
    }
    const card = this.cardAt(this.held >= 0 ? this.held : this.cell);
    if (card) {
      const x = W - 180, d = CARDS[card.id]; c.drawImage(cardArt(card, 160, 190), x, 14); frame(c, x, 14, 160, 190, card.rarity, t); text(c, 'In a socket', x, 210, { c: DIM }); const q = web.pinStats(card); let y = 224; for (const k in q) { text(c, statText(k, q[k]), x, y, { c: CREAM }); y += 13; } if (card.rarity === 'cursed') for (const k in CURSE) { text(c, 'Cursed: ' + statText(k, CURSE[k]), x, y, { c: '#ff8a7a' }); y += 13; }
      text(c, RAR[card.rarity] ? card.rarity[0].toUpperCase() + card.rarity.slice(1) + ', ' + REGION[d.school].name : '', x, y + 2, { font: 'tiny', c: DIM });
    }
    const say: [string, string][] = pick ? [['ok', 'Pin it'], ['back', 'Never mind']] : this.held >= 0 ? [['ok', 'Put it here'], ['back', 'Let go']] : [['ok', 'Pick up'], ['alt2', 'Break into scrap'], ['alt', 'Skill web'], ['back', 'Close']]; prompts(c, say, 12, H - 18, inp);
  }

  update(i: Input, dt: number) { this.time += dt; for (const k in this.flash) if ((this.flash[k] -= dt * 2) <= 0) delete this.flash[k]; if (this.page === 'cards') this.updateCards(i); else this.updateWeb(i, dt); }
  private go(n: NodeDef) { if (n !== this.at) { this.at = n; this.g.sound.play('ui.move'); } }
  private updateWeb(i: Input, dt: number) {
    const g = this.g, gfx = (g as any).gfx, W = gfx.UW, H = gfx.UH; if (i.zoom) this.z = clamp(this.z * Math.exp(clamp(i.zoom, -3, 3) * dt * 2.2), 0.45, 1.8);
    if (i.nav.x || i.nav.y) { // the nearest node that lies in the pressed direction
      let best: NodeDef | null = null, bd = 1e9; const l = Math.hypot(i.nav.x, i.nav.y); for (const n of NODES) { const dx = n.x - this.at.x, dy = n.y - this.at.y, d = Math.hypot(dx, dy); if (!d) continue; const k = (dx * i.nav.x + dy * i.nav.y) / d / l; if (k < 0.45) continue; const q = d * (1 + (1 - k) * 2.2); if (q < bd) { bd = q; best = n; } } if (best) this.go(best);
    }
    let click = false; if (!i.pad) {
      if (i.drag) { this.x -= i.mvx / this.z; this.y -= i.mvy / this.z; } else if (i.mvx || i.mvy || i.click) { let b: NodeDef | null = null, bd = 15; for (const n of NODES) { const [x, y] = this.pos(n, W, H), d = Math.hypot(x - i.mx, y - i.my); if (d < bd) { bd = d; b = n; } } if (b) { this.go(b); click = i.click; } }
      this.x += (i.lx * 260 * dt) / this.z; this.y += (i.ly * 260 * dt) / this.z;
    } else { this.x += (i.rx * 300 * dt) / this.z; this.y += (i.ry * 300 * dt) / this.z; if (!i.rx && !i.ry) { this.x = damp(this.x, this.at.x, 7, dt); this.y = damp(this.y, this.at.y, 7, dt); } }
    if (!i.pad && (i.nav.x || i.nav.y)) { this.x = this.at.x; this.y = this.at.y; } this.x = clamp(this.x, -300, 300); this.y = clamp(this.y, -300, 300);
    const n = this.at; if (i.ok || click) {
      if (web.buy(n.id)) { this.flash[n.id] = 1; g.sound.play('levelup'); (g.fx as any).rumble?.(0.3, 0.5, 120); } else if (n.size === 'socket' && web.owned.has(n.id)) { if (web.loose.length) { this.socket = n.id; this.page = 'cards'; this.cell = web.SLOTS; g.sound.play('ui.ok'); } else { g.ui.toast('No spare cards', 'star'); g.sound.play('ui.back'); } } else if (!web.owned.has(n.id)) g.sound.play('ui.back');
    }
    if (i.alt2) { if (web.pins[n.id] ? web.unpin(n.id) : web.refund(n.id)) g.sound.play('ui.ok'); else { g.sound.play('ui.back'); if (web.owned.has(n.id) && n.id !== 'core') g.ui.toast(g.isHome() || g.atCamp() ? 'Others still depend on it' : 'Only at home or by a fire', 'house'); } }
    if (i.alt) { this.page = 'cards'; this.socket = null; this.held = -1; this.cell = 0; g.sound.play('ui.ok'); } else if (i.back || i.hit('Tab') || i.hit('view')) g.ui.close();
  }
  private updateCards(i: Input) {
    const g = this.g, first = this.socket ? web.SLOTS : 0; let go = i.ok;
    if (i.nav.x || i.nav.y) {
      let c = this.cell, row = c < web.SLOTS ? -1 : Math.floor((c - web.SLOTS) / 8), col = c < web.SLOTS ? c : (c - web.SLOTS) % 8; col = clamp(col + i.nav.x, 0, row < 0 ? web.SLOTS - 1 : 7); row = clamp(row + i.nav.y, this.socket ? 0 : -1, web.ROOM / 8 - 1); c = row < 0 ? Math.min(col, web.SLOTS - 1) : web.SLOTS + row * 8 + col;
      if (c !== this.cell) { this.cell = c; g.sound.play('ui.move'); }
    }
    if (!i.pad && (i.mvx || i.mvy || i.click)) { const k = this.hot.findIndex((b) => i.mx >= b[0] && i.mx < b[0] + b[2] && i.my >= b[1] && i.my < b[1] + b[3]); if (k >= first) { if (k !== this.cell) { this.cell = k; g.sound.play('ui.move'); } if (i.click) go = true; } }
    const card = this.cardAt(this.cell);
    if (go && this.socket) { if (card && web.pin(card, this.socket)) { this.at = web.byId.get(this.socket)!; this.flash[this.socket] = 1; this.socket = null; this.page = 'web'; g.sound.play('card.pin'); } else g.sound.play('ui.back'); return; }
    if (go) {
      if (this.held < 0) { if (card) { this.held = this.cell; g.sound.play('ui.ok'); } } else { this.move(this.held, this.cell); this.held = -1; g.sound.play('card.pin'); }
    } else if (i.alt2 && this.held < 0 && card && this.cell >= web.SLOTS) { if (web.scrapCard(card)) g.sound.play('wood.break'); }
    if (i.back) { if (this.held >= 0) this.held = -1; else if (this.socket) { this.socket = null; this.page = 'web'; } else g.ui.close(); g.sound.play('ui.back'); } else if (i.alt && !this.socket) { this.held = -1; this.page = 'web'; g.sound.play('ui.ok'); } else if (i.hit('Tab') || i.hit('view')) g.ui.close();
  }
  private move(a: number, b: number) {
    const S = web.SLOTS; if (a === b) return; if (a >= S && b < S) web.equip(web.loose[a - S], b); else if (a < S && b < S) { const q = web.slots[a]; web.slots[a] = web.slots[b]; web.slots[b] = q; }
    else if (a < S) { const other = web.loose[b - S]; if (other) web.equip(other, a); else web.unequip(a); }
  }
}
