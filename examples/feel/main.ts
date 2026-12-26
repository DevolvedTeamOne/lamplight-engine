// A yard to feel the engine in: run, punch, swing and shoot, and switch between "With weight" and "Plain" while you do.
//   node build.cjs examples/feel     makes dist/feel.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { CELL as C, type Cell, type District, type Land, type Module } from '../../src/api';
import { boot } from '../../src/boot';
import * as pix from '../../src/pix';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 8, MID = 4, X = MID * C + 32, Y = MID * C + 32, FENCE = 6, WALL = 13;
const districts: District[] = [{ id: 'yard', name: 'The practice yard', region: 'home', ci: MID, cj: MID, r: N, landmark: 'yard' }];
const land: Land = {
  N, districts, districtAt: () => districts[0], landmarks: [{ tag: 'home', name: 'The yard', x: X, y: Y, district: 'yard' }], start: { x: X, y: Y }, home: { x: X, y: Y + 3 },
  genCell(ci, cj) {
    const c: Cell = { ci, cj, district: 'yard', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
    if (ci !== MID || cj !== MID) { for (let i = 0; i < 40; i++) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x: hash(ci, cj, i) * C, y: hash(ci, cj, i + 99) * C, s: 0.9 + hash(ci, i) * 0.4 }); return c; }
    for (let j = 14; j < 50; j++) for (let i = 12; i < 52; i++) c.mat[j * C + i] = T.concrete;
    for (let i = 12; i < 52; i++) { c.wn[14 * C + i] = WALL; c.wn[50 * C + i] = FENCE; } for (let j = 14; j < 50; j++) { c.ww[j * C + 12] = WALL; c.ww[j * C + 52] = FENCE; }
    for (let i = 20; i < 26; i++) c.wn[38 * C + i] = FENCE; // something to climb over
    c.decals.push({ x: 16, y: 22, w: 32, h: 0.14, c: '#c9b36a' }, { x: 16, y: 42, w: 32, h: 0.14, c: '#c9b36a' });
    c.props.push({ k: 'streetlamp', x: 20, y: 18, rot: 0 }, { k: 'streetlamp', x: 44, y: 18, rot: 0 }, { k: 'streetlamp', x: 20, y: 46, rot: 0 }, { k: 'streetlamp', x: 44, y: 46, rot: 0 }, { k: 'crate', x: 42, y: 34, rot: 0 }, { k: 'crate', x: 43.2, y: 34.4, rot: 1 }, { k: 'crate', x: 42.6, y: 36, rot: 0 });
    return c;
  },
  paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#8d9b7a'; g.fillRect(0, 0, w, h); },
};

/** the number keys, in this order */
const ARMS = ['fists', 'bat', 'machete', 'sledge', 'spear', 'pistol', 'shotgun', 'rifle'], NAMES = ['Fists', 'Bat', 'Machete', 'Sledge', 'Spear', 'Pistol', 'Shotgun', 'Rifle'];
const SPOTS = [[3.5, -4], [7, -2], [5, 2], [9.5, 1.5], [-5, -5], [-8, 0]];
let now = 1, angry = false, slow = false; const back: number[] = [];
const yard: Module = {
  id: 'yard',
  init(g: any) { g.flags.noHorde = g.flags.freezeClock = true; g.hour = 16.4; g.player.stam = 100; back.length = 0; arm(g, now); },
  update(g: any, dt) {
    const i = g.input; ARMS.forEach((_a, n) => { if (i.hit('Digit' + (n + 1))) arm(g, n); }); if (i.hit('up') || i.wheel) arm(g, (now + (i.wheel < 0 ? ARMS.length - 1 : 1)) % ARMS.length);
    if (i.hit('KeyT') || i.hit('down')) { g.settings.feel = g.settings.feel ? 0 : 1; g.sound.play('ui.ok'); } if (i.hit('KeyB')) angry = !angry; if (i.hit('KeyN')) { slow = !slow; g.settings.pace = slow ? 0.25 : 1; }
    g.player.hp = Math.max(g.player.hp, 40); g.player.stam = Math.max(g.player.stam, 30); const w = g.player.weapon; if (w?.ammo !== undefined) { g.items.rounds = g.items.shells = 99; }
    SPOTS.forEach(([x, y], n) => { // six who come back a moment after they fall
      const d = g.foes.find((q: any) => q.spotN === n && !q.dead); if (!d) { back[n] = (back[n] ?? 0) - dt; if (back[n] <= 0) { back[n] = 2.2; g.spawnFoe(X + x, Y + y, { rank: 'common', affix: [], hp: 95, spotN: n, keep: true, a: Math.atan2(-y, -x), lvl: 1 }); } return; }
      if (!angry) { d.st = 'idle'; d.aware = 0; d.hold = false; d.atk = 0; d.wk = 0; d.wT = 9; }
    });
  },
  hud(c, W, H, g: any) {
    const on = g.settings.feel > 0, x = W - 214, y = H - 82, line = (t: string, n: number) => pix.text(c, t, x + 8, y + 22 + n * 13, { c: '#e8e2d0' });
    pix.rect(c, x, y, 206, 76, 'rgba(12,14,20,.78)'); pix.text(c, on ? 'With weight' : 'Plain, as it was', x + 8, y + 6, { c: on ? '#ffd45a' : '#aab3bd', font: 'head' }); line('T: switch the feel', 0); line(`N: slow motion${slow ? ' is on' : ''}`, 1); line(`B: they ${angry ? 'fight back' : 'stand still'}`, 2); line(`1 to 8: ${NAMES[now]}`, 3);
  },
};
function arm(g: any, n: number) { const p = g.player; if (p.anim.k !== 'none' && g.t) return; now = n; const made = n ? (window as any).makeWeapon((window as any).rng, { base: ARMS[n] }) : null; if (made) Object.assign(made, { pre: undefined, suf: undefined, rarity: 'steel' }); p.weps = [made, null]; p.slot = 0; g.items.rounds = g.items.shells = 99; g.weaponDirty(); }

boot({ land, sound, atmosphere: atmos, mods: [yard, atmosphere, soundModule], saveKey: false, soundOff: () => mix.ctx?.state !== 'running', begin: (api) => api.newGame() });
