// "In turns": the power that is chosen in the workshop, in a small fight on tiles. The rules are modules/powers/turns.ts, the board and the strip are modules/tactics.
import { Board, History, Marks, Reel, same, type Tile } from '../../modules/tactics/index';
import * as T from '../../modules/powers/turns';
import type { Powers } from '../../modules/powers/index';
import type { Input, Screen } from '../../src/api';
import { drawPanel } from './panel';
import * as pix from '../../src/pix';
import { clamp, yawFrame } from '../../src/util';
import { BH, BW, spot } from './map';

const at = spot('board'), X = Math.round(at.x - BW / 2), Y = Math.round(at.y - BH / 2);
/** what is drawn of a piece, which is behind the state while a move plays */ interface Body { x: number; y: number; hp: number; fall: number; ails: Record<string, { t: number }>; o: any }
const GROUND: Record<string, string> = { water: '#5aa9e8', oil: '#4a3a52', fire: '#ff9a3a', rot: '#a6d13a', frost: '#cdefff', smoke: '#9aa0ac' };

export class Turns implements Screen {
  id = 'turns'; live = true; moves: History<T.State>; reel = new Reel(); board = new Board(X, Y, BW, BH); marks = new Marks(this.board, 0.1); bodies: Record<string, Body> = {}; aim: Tile | null = null; keys = false; said = ''; private pops: { x: number; y: number; s: string; c: string; t: number }[] = [];
  constructor(private g: any, private M: Powers, private power: () => string, private folk: (n: number, x: number, y: number) => any, private leave: () => void) { this.moves = new History(this.first()); this.settle(); }
  get s() { return this.moves.now; }
  private first() { const them = [[4, 2], [5, 2], [5, 3], [6, 4], [4, 5], [7, 2]]; return T.begin([{ id: 'me', x: 1, y: 3, hp: 60, side: 'us' }, ...them.map(([x, y], i) => ({ id: 'f' + i, x, y, hp: 34, side: 'them' }))], { w: BW, h: BH, walls: [{ x: 3, y: 5 }, { x: 6, y: 1 }], ground: Object.fromEntries([[4, 2], [5, 2], [5, 3], [6, 3], [6, 4]].map(([x, y]) => [`${x},${y}`, { water: 99 }])), seed: 4 }); }
  settle() { this.s.all.forEach((p, i) => { const [x, y] = this.board.mid(p.x, p.y), old = this.bodies[p.id]; this.bodies[p.id] = { x, y, hp: p.hp, fall: p.dead ? 1 : 0, ails: Object.fromEntries(Object.entries(p.ails).map(([k, t]) => [k, { t }])), o: old?.o || (p.id === 'me' ? this.g.player : this.folk(i, x, y)) }; }); this.place(); }
  /** the people of the yard stand where the board says */
  private place() { for (const id in this.bodies) { const b = this.bodies[id], o = b.o; o.x = b.x; o.y = b.y; o.vx = o.vy = 0; const k = Math.max(b.fall, b.ails.sleep ? 1 : 0); if (id !== 'me') o.pose = k > 0 ? { fall: k } : undefined; } }
  end() { for (const id in this.bodies) if (id !== 'me') this.g.removePerson(this.bodies[id].o.pid); this.leave(); }
  again() { this.reel.clear(); this.moves.clear(this.first()); this.settle(); this.said = ''; }
  undo() { if (this.reel.playing) this.reel.skip(); if (this.moves.undo()) { this.settle(); this.g.sound.play('ui.back'); } }
  private play(ev: T.Event[], then?: () => void) { ev.forEach((e) => this.show(e)); this.reel.done(() => { this.settle(); then?.(); }); }
  use(t: Tile) { const id = this.power(); if (!T.can(this.M.book, this.s, 'me', id)) { this.said = 'It has to rest. End the turn first.'; return; } const r = T.use(this.M.book, this.s, { who: 'me', power: id, at: t }); this.moves.push(r.state); this.said = ''; this.play(r.events); }
  /** everybody has their turn: whoever is able comes a step closer */
  next() { let s = this.s; const ev: T.Event[] = []; for (const q of s.all) { const r = T.tick(this.M.book, s, q.id); s = r.state; ev.push(...r.events); const p = T.find(s, q.id)!, me = T.find(s, 'me')!; if (r.skip || p.id === 'me' || p.dead) continue; const d = Math.hypot(me.x - p.x, me.y - p.y); if (d > 1.5) { const go = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => ({ x: p.x + x, y: p.y + y })).filter((t) => T.free(s, t.x, t.y) && Math.hypot(me.x - t.x, me.y - t.y) < d).sort((a, b) => Math.hypot(me.x - a.x, me.y - a.y) - Math.hypot(me.x - b.x, me.y - b.y))[0]; if (go) { ev.push({ t: 'move', who: p.id, path: [{ x: p.x, y: p.y }, go], why: 'push' }); p.x = go.x; p.y = go.y; } } } this.moves.push(s, true); this.said = ''; this.play(ev); }
  private pop(x: number, y: number, s: string, c: string) { this.pops.push({ x, y, s, c, t: 0 }); }
  /** one event becomes one beat of the strip */
  private show(e: T.Event) {
    const g = this.g, L = this.M.look, B = this.board, R = this.reel, mid = (t: { x: number; y: number }) => { const [x, y] = B.mid(t.x, t.y); return { x, y }; }, hue = (k: string) => this.M.book.elements[k]?.c || '#ffffff';
    switch (e.t) {
      case 'cast': { const d = this.M.book.powers[e.power], from = mid(e.from), to = mid(e); R.add(0.24, null, { start: () => { const p = g.player; p.a = Math.atan2(to.y - p.y, to.x - p.x); p.cast = g.t; g.sound.play(this.M.book.elements[d.element].sound); if (d.shape === 'bolt') L.zap(from.x, from.y, mid(e.end).x, mid(e.end).y, d.element); L.goes(g, d, from, to, { who: [], spots: e.spots.map(mid), end: mid(e.end), links: e.links.map(mid) as any }); } }); break; }
      case 'zap': R.add(0.12, null, { start: () => { const a = mid(e), b = mid({ x: e.fx, y: e.fy }); L.zap(b.x, b.y, a.x, a.y, e.el); g.sound.play('react.arc'); } }); break; case 'ring': R.add(0.1, null, { start: () => { const a = mid(e); L.ring(a.x, a.y, e.r, e.el); }, along: true }); break;
      case 'hit': R.add(0.13, null, { along: true, gap: 0.03, start: () => { const b = this.bodies[e.who]; b.hp = Math.max(0, b.hp - e.n); this.pop(b.x, b.y, '-' + e.n, hue(e.el)); L.struck(g, b.o, e.el); g.sound.play('foe.hit'); } }); break; case 'heal': R.add(0.2, null, { start: () => { const b = this.bodies[e.who]; b.hp += e.n; this.pop(b.x, b.y, '+' + e.n, '#7fe08a'); } }); break;
      case 'ail': R.add(0.03, null, { start: () => { const b = this.bodies[e.who]; b.ails[e.ail] = { t: e.secs }; } }); break; case 'ends': R.add(0.03, null, { start: () => { delete this.bodies[e.who].ails[e.ail]; } }); break;
      case 'combo': R.add(0.34, null, { start: () => { const b = this.bodies[e.who], c = this.M.book.combos.find((q) => q.id === e.id)!, el = (this.M.book.ails[c.b] || this.M.book.ails[c.a]).element; L.word(b.o, c.name, el); L.meet(g, b.o, c, el); } }); break;
      case 'move': { const way = e.path.map(mid), n = way.length - 1; R.add(0.13 * n + 0.08, (q) => { const k = q * n, i = Math.min(n - 1, Math.floor(k)), f = k - i, b = this.bodies[e.who]; b.x = way[i].x + (way[i + 1].x - way[i].x) * f; b.y = way[i].y + (way[i + 1].y - way[i].y) * f; b.o.a = Math.atan2(way[i + 1].y - way[i].y, way[i + 1].x - way[i].x); }); break; }
      case 'gone': R.add(0.25, (q) => { this.bodies[e.who].fall = q; }, { start: () => g.sound.play('foe.die') }); break;
    }
  }
  update(inp: Input, dt: number) {
    this.reel.speed = inp.down('Space') ? 3 : 1; this.reel.update(dt); this.place(); this.pops = this.pops.filter((p) => (p.t += dt) < 0.9); if (inp.mvx || inp.mvy) this.keys = false; if (inp.back) { this.end(); return; } if (inp.hit('KeyZ') || inp.hit('x')) return this.undo(); if (this.reel.playing) return; if (inp.hit('KeyR') || inp.hit('view')) return this.again();
    const me = T.find(this.s, 'me')!, list = T.aims(this.M.book, this.s, 'me', this.power()), n = inp.nav; if (n.x || n.y) { this.keys = true; this.aim = this.board.toward(this.aim || me, n.x, n.y, list) || this.aim; } if (!this.keys) this.aim = this.board.pick(this.g); if (this.keys && !this.aim) this.aim = list.find((t) => this.s.all.some((p) => !p.dead && p.side === 'them' && same(p, t))) || list[0] || null;
    if (inp.hit('KeyE') || inp.hit('y')) { this.next(); return; } if ((inp.click || inp.hit('a') || inp.hit('Enter')) && this.aim) { const only = list.length === 1 ? list[0] : list.find((t) => same(t, this.aim)); if (only) this.use(only); else if (this.board.has(this.aim)) { this.said = 'That is out of reach.'; this.g.sound.play('ui.back'); } }
  }
  /** tiles, what lies on them, and what the chosen power would do */
  world() {
    const P = this.g.fx.parts, B = this.board, M = this.marks, s = this.s, id = this.power(), d = this.M.book.powers[id]; P.reset(); for (let y = 0; y < BH; y++) for (let x = 0; x < BW; x++) { const [a, b] = B.mid(x, y), G = s.ground[x + ',' + y], c = G && Object.keys(GROUND).find((k) => G[k] > 0); P.shadow = 0; P.box(yawFrame(a, b, 0.045, 0), 0, 0, 0, 0.94, 0.94, 0.05, c ? GROUND[c] : (x + y) & 1 ? '#5c6680' : '#6d7894', c === 'fire' ? 0.8 : c ? 0.16 : 0.04); } P.shadow = 1; for (const w of s.walls) { const [a, b] = B.mid(w.x, w.y); P.box(yawFrame(a, b, 0.5, 0), 0, 0, 0, 0.92, 0.92, 1, '#8b8398', 0); P.box(yawFrame(a, b, 1.04, 0), 0, 0, 0, 0.98, 0.98, 0.1, '#aaa2b8', 0); }
    if (this.reel.playing || !d) { P.reset(); return; } const E = this.M.book.elements[d.element], c = E.c || pix.REGION[E.school].c, list = T.aims(this.M.book, s, 'me', id), one = list.length === 1 ? list[0] : this.aim && list.find((t) => same(t, this.aim)); for (const t of list) M.dot(P, t.x, t.y, '#dfe6f4', 0.08, 0.4);
    if (one) { const m = { who: 'me', power: id, at: one }; for (const t of T.tiles(this.M.book, s, m)) M.danger(P, t.x, t.y, c, this.g.t); M.corners(P, one.x, one.y, '#ffffff', 1 + Math.sin(this.g.t * 6) * 0.3); if (T.can(this.M.book, s, 'me', id)) { const L = T.use(this.M.book, s, m).events; for (const e of L) if (e.t === 'move') M.path(P, e.path, '#ffe08a', { small: true }); } } P.reset();
  }
  draw(c: CanvasRenderingContext2D, w: number, h: number) {
    const g = this.g, s = this.s, inp = g.input, id = this.power(), d = this.M.book.powers[id], can = T.can(this.M.book, s, 'me', id), list = T.aims(this.M.book, s, 'me', id), one = list.length === 1 ? list[0] : this.aim && list.find((t) => same(t, this.aim)), will: Record<string, number> = {}; void w;
    if (!this.reel.playing && one && can) for (const e of T.use(this.M.book, s, { who: 'me', power: id, at: one }).events) if (e.t === 'hit') will[e.who] = (will[e.who] || 0) + e.n;
    for (const p of s.all) { const b = this.bodies[p.id]; if (b.fall >= 1) continue; const [x, y] = g.ui.scr(b.x, b.y, 2.02), W = 26, k = clamp(b.hp / p.hpMax), v = Math.min(b.hp, will[p.id] || 0) / p.hpMax, X0 = Math.round(x - W / 2), Y0 = Math.round(y); pix.rect(c, X0 - 1, Y0 - 1, W + 2, 5, '#0c0e14'); pix.rect(c, X0, Y0, Math.round(W * k), 3, p.side === 'us' ? '#7fd08a' : '#e0584a'); if (v) pix.rect(c, X0 + Math.round(W * (k - v)), Y0, Math.ceil(W * v), 3, Math.sin(g.t * 9) > 0 ? '#fff2c0' : '#f0a83c'); if (v) pix.text(c, '-' + will[p.id], X0 + W + 4, Y0 - 6, { c: '#fff2c0', shadow: '#0c0e14' }); }
    this.M.look.heads(g, c, s.all.map((p) => ({ u: this.bodies[p.id].o, st: this.bodies[p.id].ails })).filter((q) => Object.keys(q.st).length)); this.M.look.words(g, c); for (const p of this.pops) { const [x, y] = g.ui.scr(p.x, p.y, 1.7 + p.t); pix.text(c, p.s, x - 6, y - 8, { font: 'head', c: p.c, shadow: '#0c0e14' }); }
    drawPanel(c, 12, 12, 236, 42); pix.text(c, 'In turns: ' + d.name, 22, 15, { font: 'head', c: '#ffe08a', shadow: '#0c0e14' }); pix.text(c, this.said || (can ? 'The numbers show what it will do.' : 'It has to rest. End the turn.'), 22, 34, { c: '#e8ecf4' });
    const keys = inp.pad ? 'Stick: aim    A: cast    Y: end the turn    X: take back    B: leave' : 'Click: cast    E: end the turn   Z: take back   R: again   Escape: leave'; drawPanel(c, 12, h - 28, pix.width(keys) + 20, 19); pix.text(c, keys, 22, h - 26, { c: '#dfe6f4' });
  }
}
