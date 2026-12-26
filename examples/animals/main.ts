// A paddock with a family of every kind, to look at up close: before and after, ages, seasons, dirt, gaits, a herd of a hundred.
//   node build.cjs examples/animals     makes dist/animals.html
import { animals } from '../../modules/animals/index';
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { looks } from '../../modules/looks/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { ANIMALS } from '../../game/data';
import { go, mkAnimal } from '../../src/actors';
import { CELL as C, type Cell, type District, type Land, type Module } from '../../src/api';
import { boot } from '../../src/boot';
import * as pix from '../../src/pix';
import { BEASTS } from '../../src/rig';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

// two kinds the engine does not have: wool and scales. A game adds its own the same way
BEASTS.sheep = { len: .72, ht: .66, w: .4, c: '#e9e2d0', neck: .2, na: .8, head: .17, snout: .13, leg: .055, tail: .1, ears: .1 };
BEASTS.gator = { len: 1.3, ht: .34, w: .5, c: '#5c6b3a', c2: '#c8c08a', neck: .1, na: 0, head: .34, snout: .5, leg: .11, tail: 1.5, low: true };
Object.assign(ANIMALS, { sheep: { hp: 30, walk: .9, run: 5, shy: 6, herd: 5, r: .35, xp: 4 }, gator: { hp: 90, walk: .7, run: 3.6, shy: 0, r: .5, xp: 20 } });

const KINDS: [string, string][] = [['deer', 'Deer'], ['fox', 'Foxes'], ['wolf', 'Wolves'], ['horse', 'Horses'], ['cow', 'Cattle'], ['bear', 'Bears'], ['buck', 'Bucks'], ['dog', 'Dogs'], ['cat', 'Cats'], ['raccoon', 'Raccoons'], ['goat', 'Goats'], ['sheep', 'Sheep'], ['coyote', 'Coyotes'], ['rooster', 'Roosters'], ['crow', 'Crows'], ['owl', 'Owls'], ['rat', 'Rats'], ['gator', 'Alligators']];
const N = 8, MID = 4, X = MID * C + 32, Y = MID * C + 32, COLS = 6, STEP = 13, at = (i: number) => ({ x: X + ((i % COLS) - 2.5) * STEP, y: Y + (Math.floor(i / COLS) - 1) * STEP });
const districts: District[] = [{ id: 'paddock', name: 'The paddock', region: 'wild', ci: MID, cj: MID, r: N, landmark: 'home' }];
const inside = (x: number, y: number, m = 0) => Math.abs(x - X) < COLS * STEP / 2 + 3 + m && Math.abs(y - Y) < STEP * 1.5 + 4 + m;
const land: Land = {
  N, districts, districtAt: () => districts[0], landmarks: [{ tag: 'home', name: 'The paddock', x: X, y: Y, district: 'paddock' }], start: { x: X, y: Y + STEP / 2 }, home: { x: X, y: Y },
  genCell(ci, cj) {
    const c: Cell = { ci, cj, district: 'paddock', kind: 'fields', mat: new Uint8Array(C * C), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 }, x0 = ci * C, y0 = cj * C;
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = x0 + i, y = y0 + j, path = Math.abs(y - Y - STEP / 2) < 1.2 && Math.abs(x - X) < 60 || Math.abs(y - Y + STEP / 2) < 1.2 && Math.abs(x - X) < 60; c.mat[j * C + i] = path || hash(x >> 2, y >> 2, 8) > .95 ? T.dirt : T.grass; }
    for (let i = 0; i < 46; i++) { const x = hash(ci, cj * 7, i) * C, y = hash(ci * 5, cj, i + 99) * C; if (!inside(x0 + x, y0 + y, 5)) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush', 'bush'] as const)[i % 5], x, y, s: .85 + hash(ci, i) * .5 }); }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 2; j++) { const x = X + (i - 2.5) * STEP - x0 + 6.5, y = Y + (j - .5) * STEP - y0 + 1.8; if (x >= 0 && x < C && y >= 0 && y < C) c.props.push({ k: 'streetlamp', x, y, rot: 0 }); }
    return c;
  },
  paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#7f8f64'; g.fillRect(0, 0, w, h); },
};

const coats = animals({ season: null as any, coats: {
  sheep: { morphs: [{ w: 4, base: '#cdc4ae', second: '#cdc4ae', pattern: 'wool', legs: '#3a3230', face: '#3a3230', ears: '#3a3230' }, { w: 3, base: '#d8d0bc', second: '#d8d0bc', pattern: 'wool', legs: '#e2d6c0', face: '#e8dcc6' }, { w: 1, base: '#5a4a40', second: '#5a4a40', pattern: 'wool', legs: '#2c2422', face: '#2c2422' }], feet: 'hoof', lies: true, ruff: .45, young: {} },
  gator: { skin: 'scale', feet: 'claw', lies: true, morphs: [{ base: '#66763e', second: '#d2c890', legs: '#4f5d33' }, { base: '#4d5a3c', second: '#b9b184', legs: '#3b4631' }, { base: '#7a7a48', second: '#ddd09c', legs: '#5f6038' }] },
} });
const pelts = coats.pelts;

// ---------- the panel ----------
let G: any, pick = 0, row = 0, batch = 0, close = true, cx = at(0).x, cy = at(0).y, auto = 0, touched = false; const opt = { look: 0, view: 0, pace: 0, dirt: 0, season: 0, age: 0, hour: 0, herd: 0 };
const ROWS: [keyof typeof opt, string, string[]][] = [['look', 'Look', ['After', 'Before']], ['view', 'Camera', ['Close', 'Nearer', 'As in a game']], ['pace', 'Pace', ['As they like', 'Walk', 'Trot', 'Gallop', 'Lie or sit']], ['dirt', 'Coat', ['Clean', 'Soaked', 'Muddy', 'Snowed on', 'Wounded']], ['season', 'Season', ['Summer', 'Winter']], ['age', 'Age', ['Mixed', 'Young', 'Grown', 'Old']], ['hour', 'Hour', ['Morning', 'Noon', 'Dusk', 'Night']], ['herd', 'Herd of 100 deer', ['No', 'Yes']]];
const VIEW = [64, 38, 22], HOUR = [8.2, 12.5, 18.4, 22.5], SOIL: any[] = [null, { wet: 1 }, { mud: .85, wet: .3 }, { snow: .85 }, { blood: .5 }], AGE: any[] = [undefined, 'young', 'grown', 'old'];
function fill() {
  G.animals = []; batch++; KINDS.forEach(([k], i) => { const p = at(i), n = ['bear', 'gator', 'horse', 'cow'].includes(k) ? 3 : 4; for (let j = 0; j < n; j++) { const q = j / n * 6.283 + 2.2, r = (BEASTS[k].len + .35) * (n === 3 ? .95 : 1.05), x = p.x + Math.cos(q) * r, y = p.y + Math.sin(q) * r, a = mkAnimal(G, k, x, y, { spot: { x, y }, hx: p.x + batch * 7, hy: p.y, keep: true, nth: j, home: p, a: [.35, 1.3, -.5, 2.1][j] }); note(a); } });
  if (opt.herd) for (let i = 0; i < 100; i++) { const a = mkAnimal(G, i % 9 ? 'deer' : 'buck', X + (i % 14 - 6.5) * 2.3 + hash(i, 1) * 1.4, Y - STEP * 2.6 - Math.floor(i / 14) * 2.4 + hash(i, 2) * 1.4, { hx: X + (i >> 3) * 5 + batch, hy: Y - 90, keep: true, herd: i, spot: null, home: { x: X, y: Y - STEP * 3 }, a: hash(i, 3) * 6.28 }); note(a); }
}
const note = (a: any) => { const n = AGE[opt.age] || (a.nth === 0 ? 'grown' : a.nth === 1 ? 'young' : a.nth === 2 ? 'old' : undefined); a.coat = { age: n }; const s = SOIL[opt.dirt]; a.soil = s ? { ...s, seed: 3 + (a.nth || 0) } : undefined; };
function change(r: number, by: number) {
  const [k, , L] = ROWS[r]; opt[k] = (opt[k] + by + L.length) % L.length; touched = true; if (k === 'look') pelts.on = !opt.look; if (k === 'hour') G.hour = HOUR[opt.hour]; if (k === 'season') pelts.year(opt.season ? 0 : .5); if (k === 'age' || k === 'dirt') for (const a of G.animals) note(a); if (k === 'herd') { fill(); if (opt.herd) { opt.view = 2; close = true; pick = -1; } else pick = 0; } if (k === 'view') close = true; G.sound.play('ui.move');
}
const next = (by: number) => { pick = (Math.max(0, pick) + by + KINDS.length) % KINDS.length; close = true; touched = true; G.sound.play('ui.move'); };
const box = { x: 8, y: 0, w: 176, h: 12 };
const paddock: Module = {
  id: 'paddock',
  init(g: any) {
    G = g; Object.assign(g.flags, { noHorde: true, noFoes: true, safe: true, freezeClock: true }); g.hour = HOUR[opt.hour]; pelts.year(.5); fill();
    g.minds = { animal(a: any, dt: number) {
      const p = a.home, b = BEASTS[a.kind], K = (ANIMALS as any)[a.kind], h = b.ht; a.flee = a.mad = 0; a.sit = opt.pace === 4 ? 1 : 0; const t = a.spot, off = t && opt.pace % 4 === 0 ? Math.hypot(t.x - a.x, t.y - a.y) : 0; if (off > .5) { a.sit = 0; go(g, a, t.x, t.y, Math.min(K.run, .8 + off), dt, 6); return { run: 0, graze: 0 }; } if (opt.pace === 4 || !p) return { run: 0, graze: 0 };
      if (!opt.pace) { a.wT2 = (a.wT2 ?? 2 + hash(a.id, 4) * 6) - dt; if (a.wT2 < 0) { a.wT2 = 5 + hash(a.id, a.id + Math.floor(g.t)) * 7; a.eat = hash(a.id, Math.floor(g.t), 3) < .45; a.gaze = hash(a.id, Math.floor(g.t), 4) * 1.6 - .8; } a.look += ((a.eat ? 0 : a.gaze || 0) - a.look) * Math.min(1, dt * 3); return { run: 0, graze: a.eat && !b.low && b.bird !== 'crow' ? 1 : 0 }; }
      a.look *= .9; const v = a.herd === undefined ? [0, Math.min(K.walk, 1.1), Math.sqrt(9.8 * h * 1.25), Math.min(8.5, Math.sqrt(9.8 * h * 4.4))][opt.pace] : [0, 1.1, 3.4, 8][opt.pace], r = a.herd === undefined ? 1.5 + (a.nth & 1) * 1.3 + h * 1.4 : 9 + (a.herd % 7) * 1.5, q = Math.atan2(a.y - p.y, a.x - p.x) + Math.min(1.2, .6 + v * .12 / r), run = opt.pace === 3 ? 1 : 0; go(g, a, p.x + Math.cos(q) * r, p.y + Math.sin(q) * r, v, dt, 9); return { run, graze: 0 };
    } };
  },
  update(g: any, dt) {
    const i = g.input, p = g.player; p.hp = p.hpMax; if (i.hit('KeyB') || i.hit('y')) change(0, 1); if (i.hit('KeyN') || i.hit('x')) { fill(); g.sound.play('ui.ok'); } if (i.hit('KeyQ') || i.hit('lb')) next(-1); if (i.hit('KeyE') || i.hit('rb')) next(1);
    if (i.hit('ArrowUp') || i.hit('up')) { row = (row + ROWS.length - 1) % ROWS.length; g.sound.play('ui.move'); } if (i.hit('ArrowDown') || i.hit('down')) { row = (row + 1) % ROWS.length; g.sound.play('ui.move'); } if (i.hit('ArrowRight') || i.hit('right') || i.hit('Enter')) change(row, 1); if (i.hit('ArrowLeft') || i.hit('left')) change(row, -1);
    if (i.hit('Mouse0') && i.mx >= box.x && i.mx < box.x + box.w && i.my >= box.y && i.my < box.y + ROWS.length * box.h) { row = Math.floor((i.my - box.y) / box.h); change(row, i.mx < box.x + 88 ? -1 : 1); } if (Math.abs(i.lx) + Math.abs(i.ly) > .5) { if (close) { const f = g.cut; if (f) { p.x = f.x + 2; p.y = f.y + 2; } } close = false; touched = true; } if (i.wheel) { opt.view = Math.max(0, Math.min(2, opt.view + Math.sign(i.wheel))); close = true; }
    // until somebody touches something, the camera goes from one family to the next by itself
    if (!touched && (auto += dt) > 4.5) { auto = 0; pick = (pick + 1) % KINDS.length; }
    if (close) { const lead = opt.pace % 4 && pick >= 0 && !opt.view ? g.animals.find((a: any) => a.kind === KINDS[pick][0] && !a.nth && a.herd === undefined) : null, q = lead || (pick < 0 ? { x: X, y: Y - STEP * 3 } : at(pick)), k = 1 - Math.exp(-(lead ? 9 : 5) * dt); cx += (q.x - cx) * k; cy += (q.y - cy) * k; const small = pick >= 0 && BEASTS[KINDS[pick][0]].len < .6 && !opt.pace ? 1.35 : 1; g.cut = { x: cx, y: cy, ht: opt.view ? VIEW[opt.view] : Math.round(VIEW[0] * small) }; p.x = cx + 5.5; p.y = cy + 6; } else g.cut = null;
  },
  hud(c, W, H, g: any) {
    const pad = g.input.pad, y0 = (box.y = 30); pix.rect(c, box.x - 4, 6, box.w + 8, 24 + ROWS.length * box.h + 4, 'rgba(12,14,20,.8)'); pix.text(c, pick < 0 ? 'A herd of 100' : KINDS[pick][1], box.x + 2, 11, { c: '#ffd45a', font: 'head' });
    ROWS.forEach(([k, name, L], i) => { const y = y0 + i * box.h; if (i === row) pix.rect(c, box.x, y, box.w, box.h - 1, 'rgba(240,168,60,.25)'); pix.text(c, name, box.x + 4, y + 2, { font: 'tiny', c: '#8f8a78' }); pix.text(c, (i === row ? '< ' : '') + L[opt[k]] + (i === row ? ' >' : ''), box.x + 92, y + 2, { font: 'tiny', c: opt[k] ? '#d99a3a' : '#b9b09a' }); });
    const say = pad ? ['LB RB: the next kind', 'D-pad: choose and change', 'Y: before and after', 'X: other animals', 'Left stick: walk among them'] : ['Q E: the next kind', 'Arrows or mouse: choose and change', 'B: before and after', 'N: other animals', 'W A S D: walk among them']; pix.rect(c, 4, H - 10 - say.length * 10, 184, say.length * 10 + 6, 'rgba(12,14,20,.7)'); say.forEach((t, i) => pix.text(c, t, 10, H - 7 - (say.length - i) * 10, { font: 'tiny', c: '#b9b09a' })); void W;
  },
};
boot({ land, sound, atmosphere: atmos, peaceful: true, mods: [paddock, coats, looks({ everyone: true }), atmosphere, soundModule], saveKey: false, soundOff: () => mix.ctx?.state !== 'running', begin: (api) => { api.newGame(); (window as any).g.player.look = { skin: '#e6b48e', hair: '#4a3224', hairStyle: 'short', top: '#7a3b34', topKind: 'jacket', cloth: 'plaid', legs: '#3b4a63', shoes: '#4a3426' }; } });
Object.assign(window as any, { coats, KINDS, at, set: (o: Partial<typeof opt>, who?: number) => { touched = true; for (const k in o) { const r = ROWS.findIndex((v) => v[0] === k); while ((opt as any)[k] !== (o as any)[k]) change(r, 1); } if (who !== undefined) pick = who; const q = pick < 0 ? null : at(pick); if (q) { cx = q.x; cy = q.y; } } });
