// The terrace: a small fight in turns made with modules/tactics. Three steps and one shove a turn, and nothing to hold on to at the edge.
//   npm run build -- examples/tactics     makes dist/tactics.html
import { Board, History, Marks, Reel, same, type Tile } from '../../modules/tactics/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { CELL as C, type Cell, type District, type Input, type Land, type Module, type Screen } from '../../src/api';
import { boot } from '../../src/boot';
import * as pix from '../../src/pix';
import { yawFrame } from '../../src/util';
import { T } from '../../src/tex';
import { HOLE } from '../../src/world';
import { H, STONES, W, act, alive, first, reach, targets, you, type Action, type Event, type State } from './rules';

// ---------- a place with nothing around it: every tile is a hole, so there is no ground and nothing grows ----------
const MID = 2, X = MID * C + 24, Y = MID * C + 24, districts: District[] = [{ id: 'sky', name: 'The terrace', region: 'home', ci: MID, cj: MID, r: 4, landmark: 'home' }];
const land: Land = {
  N: 4, districts, districtAt: () => districts[0], landmarks: [{ tag: 'home', name: 'The terrace', x: X + 4, y: Y + 3, district: 'sky' }], start: { x: X + 4, y: Y + 3.5 }, home: { x: X + 4, y: Y + 3.5 },
  genCell: (ci, cj): Cell => ({ ci, cj, district: 'sky', kind: 'dark', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C).fill(HOLE), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 }),
  paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#20283c'; g.fillRect(0, 0, w, h); },
};

// ---------- the table ----------
const COAT: Record<string, string> = { you: '#e8b04a', red: '#c2503e', tan: '#a08a68', blue: '#4f7fb8' };
/** what is drawn of somebody, which is behind the state while a move plays */ interface Body { x: number; y: number; z: number; hot: number; size: number }
class Table implements Screen {
  id = 'tactics'; live = true; moves = new History<State>(first()); reel = new Reel(); board = new Board(X, Y, W, H); marks = new Marks(this.board); bodies: Record<string, Body> = {}; aim: Tile | null = null; keys = false;
  constructor(private g: any) { this.settle(); }
  get s() { return this.moves.now; }
  /** puts everybody where the state says */
  settle() { for (const p of this.s.all) { const [x, y] = this.board.mid(p.x, p.y); this.bodies[p.id] = { x, y, z: 0, hot: 0, size: p.hp > 0 ? 1 : 0 }; } }
  /** the action a tile stands for, or null */
  what(t: Tile | null): Action | null { if (!t || this.s.over) return null; const foe = targets(this.s).find((p) => same(p, t)); return foe ? { t: 'shove', who: foe.id } : reach(this.s, you(this.s), this.s.steps).some((w) => same(w[w.length - 1], t)) ? { t: 'walk', to: t } : null; }
  go(a: Action) { const r = act(this.s, a); this.moves.push(r.state, a.t === 'end'); r.events.forEach((e) => this.show(e)); this.reel.done(() => this.settle()); }
  undo() { if (this.reel.playing) this.reel.skip(); if (this.moves.undo()) { this.settle(); this.g.sound.play('ui.back'); } }
  again() { this.reel.clear(); this.moves.clear(first()); this.settle(); }
  /** one event becomes one beat of the strip */
  show(e: Event) {
    const g = this.g, b = this.bodies[e.who], play = (n: string) => g.sound.play(n, { x: b.x, y: b.y });
    if (e.t === 'gone') { this.reel.add(0.25, (q) => { b.size = Math.min(b.size, 1 - q); }, { start: () => g.fx.burst(b.x, b.y, 0.6, 16, { c: COAT[e.who], v: 3 }) }); return; }
    if (e.t === 'hit') { const a = this.bodies[e.by]; this.reel.add(0.3, (q) => { b.hot = 1 - q; a.z = q < 1 ? Math.sin(q * 3.14) * 0.15 : 0; }, { start: () => { play('hit.blunt'); g.fx.shake(0.3); this.reel.stop(0.06); } }); return; }
    const way = e.path.map((t) => this.board.mid(t.x, t.y)), n = way.length - 1;
    this.reel.add(e.t === 'walk' ? 0.16 * n : 0.09 * n + 0.1, (q) => { const k = (e.t === 'walk' ? q : 1 - (1 - q) ** 2) * n, i = Math.min(n - 1, Math.floor(k)), f = k - i; b.x = way[i][0] + (way[i + 1][0] - way[i][0]) * f; b.y = way[i][1] + (way[i + 1][1] - way[i][1]) * f; b.z = e.t === 'walk' ? Math.abs(Math.sin(k * 3.14)) * 0.12 : 0; }, { start: () => play(e.t === 'walk' ? 'step.stone' : 'melee.swing') });
    if (e.t === 'fall') this.reel.add(0.45, (q) => { b.z = -7 * q * q; }, { end: () => { b.size = 0; } });
  }
  update(inp: Input, dt: number) {
    this.reel.speed = inp.down('Space') || inp.down('a') ? 3 : 1; this.reel.update(dt); if (inp.mvx || inp.mvy) this.keys = false;
    if (inp.hit('KeyZ') || inp.hit('x')) return this.undo(); if (this.reel.playing) return; if (this.s.over) { if (inp.ok || inp.click) this.again(); return; }
    // the mouse points at a tile, keys and pad step from one that can be chosen to the next
    const list = [...targets(this.s), ...reach(this.s, you(this.s), this.s.steps).map((w) => w[w.length - 1])], n = inp.nav; if (n.x || n.y) { this.keys = true; this.aim = this.board.toward(this.aim || you(this.s), n.x, n.y, list) || this.aim; } if (!this.keys) this.aim = this.board.pick(this.g);
    const a = this.what(this.aim); if (inp.hit('KeyE') || inp.hit('y')) { this.go({ t: 'end' }); this.aim = null; } else if (a && (inp.click || inp.ok)) { this.go(a); this.aim = null; }
  }
  /** the board, its pieces and what the tiles say */
  world() {
    const P = this.g.fx.parts, B = this.board, M = this.marks, s = this.s;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const [a, b] = B.mid(x, y); P.box(yawFrame(a, b, -0.2, 0), 0, 0, 0, 0.97, 0.97, 0.4, (x + y) % 2 ? '#7d8694' : '#99a2ac'); } for (const t of STONES) { const [a, b] = B.mid(t.x, t.y); P.cyl(yawFrame(a, b, 0, 0), 0, 0, 0.5, 0.66, 1, '#6c6478'); P.box(yawFrame(a, b, 0, 0), 0, 0, 1.08, 0.84, 0.84, 0.16, '#857c92'); }
    for (const p of s.all) { const b = this.bodies[p.id]; if (b.size <= 0) continue; const F = yawFrame(b.x, b.y, b.z, 0), k = b.size * (p.foe ? 1 : 0.92), c = b.hot > 0 ? '#ffffff' : COAT[p.id], e = b.hot * 0.8; P.cyl(F, 0, 0, 0.08 * k, 0.62 * k, 0.16 * k, c, e); P.cone(F, 0, 0, 0.52 * k, 0.5 * k, 0.8 * k, c, e); if (p.foe) P.box(F, 0, 0, 0.92 * k, 0.4 * k, 0.4 * k, 0.36 * k, c, e); else P.ball(F, 0, 0, 0.95 * k, 0.42 * k, 0.42 * k, 0.42 * k, c, e); }
    if (this.reel.playing || s.over) return; const a = this.what(this.aim), next = a ? act(s, a) : null, then = next ? next.state : s;
    for (const w of reach(s, you(s), s.steps)) { const t = w[w.length - 1]; M.dot(P, t.x, t.y, '#ffe08a'); } for (const t of targets(s)) M.corners(P, t.x, t.y, '#ffffff');
    // the same rules say how it will go: first what the move does, then what the others make of it
    if (next) for (const e of next.events) if ('path' in e) M.path(P, e.path, e.t === 'walk' ? '#ffe08a' : '#ffffff'); if (this.aim && a) M.ring(P, this.aim.x, this.aim.y, '#fff2c0');
    if (!then.over) for (const e of act(then, { t: 'end' }).events) if (e.t === 'walk') M.path(P, e.path, '#ff6a50', { dash: true, small: true }); else if (e.t === 'hit') M.danger(P, you(then).x, you(then).y, '#ff6a50', this.g.t);
  }
  draw(c: CanvasRenderingContext2D, w: number, h: number) {
    const s = this.s, inp = this.g.input, line = (t: string, y: number, k = '#e8e2d0') => pix.text(c, t, 14, y, { c: k, shadow: '#0c0e14' });
    pix.text(c, s.over === 'won' ? 'The terrace is yours' : s.over ? 'They got you' : 'The terrace', 14, 12, { font: 'head', c: '#ffd45a', shadow: '#0c0e14' }); line(s.over ? 'Click to play again' : `${s.steps} steps left${s.shoved ? '' : ' and one shove'}`, 32); for (const p of alive(s)) { const b = this.bodies[p.id], [x, y] = this.g.ui.scr(b.x, b.y, 1.35); for (let i = 0; i < p.hp; i++) pix.rect(c, x - p.hp * 3 + i * 6, y, 5, 4, COAT[p.id]); }
    line(inp.pad ? 'A: go     X: take back     Y: end the turn' : 'Click: go     Z: take back     E: end the turn', h - 22, '#aab3bd'); void w;
  }
}

let table: Table | null = null;
const terrace: Module = {
  id: 'terrace',
  init(g: any) { table = null; g.player.ghost = true; g.hour = 17; Object.assign(g.flags, { freezeClock: true, noFoes: true, noHorde: true }); g.ui.hidden = true; },
  // the screen is live, so the world goes on behind it: that is where the board is drawn
  update(g: any) { g.cut = { x: X + W / 2, y: Y + H / 2, ht: Math.max(18, Math.floor(g.gfx.H * g.gfx.k / 11)) / g.gfx.k }; if (g.started && !g.ui.screen) g.ui.open(table ||= new Table(g)); }, draw() { table?.world(); },
};
boot({ land, sound, mods: [terrace, soundModule], peaceful: true, saveKey: false, soundOff: () => mix.ctx?.state !== 'running', begin: (api) => api.newGame() });
Object.assign(window as any, { tableNow: () => table, mix });
