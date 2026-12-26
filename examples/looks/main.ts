// A square full of people nobody has seen twice. Make a character, change the wardrobe and the weather, get dirty and wash.
//   node build.cjs examples/looks     makes dist/looks.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { looks } from '../../modules/looks/index';
import { WARDROBES } from '../../modules/looks/wardrobe';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { CELL as C, type Cell, type District, type Land, type Module } from '../../src/api';
import { boot } from '../../src/boot';
import { detail } from '../../src/figure';
import * as pix from '../../src/pix';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 8, MID = 4, X = MID * C + 32, Y = MID * C + 32, FENCE = 6;
const districts: District[] = [{ id: 'square', name: 'The square', region: 'home', ci: MID, cj: MID, r: N, landmark: 'square' }];
const land: Land = {
  N, districts, districtAt: () => districts[0], landmarks: [{ tag: 'home', name: 'The square', x: X, y: Y, district: 'square' }], start: { x: X, y: Y }, home: { x: X, y: Y + 3 },
  genCell(ci, cj) {
    const c: Cell = { ci, cj, district: 'square', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
    if (ci !== MID || cj !== MID) { for (let i = 0; i < 40; i++) c.trees.push({ k: (['oak', 'pine', 'birch', 'bush'] as const)[i % 4], x: hash(ci, cj, i) * C, y: hash(ci, cj, i + 99) * C, s: 0.9 + hash(ci, i) * 0.4 }); return c; }
    for (let j = 12; j < 52; j++) for (let i = 10; i < 54; i++) c.mat[j * C + i] = (i - 32) ** 2 + (j - 32) ** 2 < 210 ? T.concrete : i < 20 ? T.dirt ?? T.grass : T.grass;
    for (let i = 10; i < 54; i++) { c.wn[12 * C + i] = FENCE; c.wn[52 * C + i] = FENCE; } for (let j = 12; j < 52; j++) { c.ww[j * C + 10] = FENCE; c.ww[j * C + 54] = FENCE; }
    for (const [x, y] of [[22, 22], [42, 22], [22, 42], [42, 42]]) c.props.push({ k: 'streetlamp', x, y, rot: 0 }); for (const [x, y, rot] of [[32, 20, 0], [44, 32, 1], [32, 44, 2], [20, 32, 3]]) c.props.push({ k: 'bench', x, y, rot });
    for (const [x, y] of [[13, 16], [50, 15], [51, 48], [14, 49], [32, 14]]) c.trees.push({ k: 'oak', x, y, s: 1.1 }); return c;
  },
  paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#8d9b7a'; g.fillRect(0, 0, w, h); },
};

const NAMES: Record<string, string> = { town: 'Today', keep: 'Swords', neon: 'Neon' }, KINDS = Object.keys(WARDROBES), SIZES = [12, 24, 40, 60, 90], AIR = ['Dry', 'Rain', 'Cold', 'Cold rain'];
let kind = 0, size = 2, air = 0, round = 1, mine = false;
const people = looks({ wardrobe: WARDROBES.town, carry: true });
const spot = () => { const a = Math.random() * 6.28, r = Math.sqrt(Math.random()) * 13.5; return { x: X + Math.cos(a) * r, y: Y + Math.sin(a) * r }; };
function crowd(g: any) { for (const o of [...g.people]) g.removePerson(o.pid); for (let i = 0; i < SIZES[size]; i++) { const pid = `${KINDS[kind]}.${round}.${i}`, p = spot(); g.spawnPerson({ pid, look: people.someone(pid, {}), ...p, a: Math.random() * 6, calm: true, immortal: true, rest: Math.random() * 6 }); } }
function dress(g: any, n: number) { kind = n; const W = WARDROBES[KINDS[n]]; people.use(W); crowd(g); if (!mine) g.player.look = W.stars![round % W.stars!.length].look; }
const sky = (g: any) => { g.weather.rain = air & 1 ? 0.75 : 0; g.weather.wet = air & 1 ? Math.max(g.weather.wet, 0.5) : g.weather.wet * 0.5; g.weather.cold = air & 2 ? 0.9 : 0.2; };
const square: Module = {
  id: 'square',
  init(g: any) { g.flags.noHorde = g.flags.freezeClock = g.flags.noFoes = true; g.hour = 15.4; g.player.stam = 100; dress(g, kind); const w = (window as any).makeWeapon?.((window as any).rng, { base: 'rifle' }); if (w) { g.player.weps = [null, w]; g.weaponDirty(); } },
  update(g: any, dt) {
    const i = g.input, say = () => g.sound.play('ui.ok'); if (i.hit('KeyC') || i.hit('up')) { mine = true; people.create({ title: 'Your character' }); }
    if (i.hit('KeyB') || i.hit('left')) { dress(g, (kind + 1) % KINDS.length); say(); } if (i.hit('KeyN') || i.hit('down')) { round++; dress(g, kind); say(); } if (i.hit('KeyT') || i.hit('right')) { air = (air + 1) % 4; say(); } if (i.hit('KeyK')) { size = (size + 1) % SIZES.length; crowd(g); say(); }
    if (i.hit('KeyL')) { for (const o of [g.player, ...g.people]) { const s = people.soil(o); Object.assign(s, { mud: Math.random() * 0.9, blood: Math.random() * 0.7, soot: Math.random() > 0.7 ? 0.5 : 0 }); } say(); } if (i.hit('KeyU')) { people.wash(); for (const o of g.people) people.wash(o.pid); say(); }
    sky(g); g.player.hp = Math.max(g.player.hp, 40); g.player.stam = Math.max(g.player.stam, 30);
    for (const o of g.people) { if (o.mode === 'walk') { if (Math.hypot(o.x - o.tx, o.y - o.ty) < 0.8 || (o.rest -= dt) < -14) { o.mode = 'stand'; o.rest = 1 + Math.random() * 7; } } else if ((o.rest -= dt) < 0) { const p = spot(); o.tx = p.x; o.ty = p.y; o.mode = 'walk'; o.rest = 0; } }
  },
  hud(c, W, H, g: any) {
    const x = W - 206, y = H - 112, L: [string, string][] = [['C', 'Make your character'], ['B', `Wardrobe: ${NAMES[KINDS[kind]]}`], ['N', 'New people'], ['K', `People: ${SIZES[size]}`], ['T', `Weather: ${AIR[air]}`], ['L', 'Everybody gets dirty'], ['U', 'Everybody washes']], pad: Record<string, string> = { C: '^', B: '<', N: 'v', T: '>' };
    pix.rect(c, x, y, 198, 106, 'rgba(12,14,20,.78)'); L.forEach(([k, t], n) => { pix.text(c, g.input.pad ? pad[k] || '' : k, x + 8, y + 5 + n * 14, { c: pix.LAMP, raw: true }); pix.text(c, t, x + 24, y + 5 + n * 14, { c: '#e8e2d0' }); });
  },
};
Object.assign(window as any, { people, detail, square: { dress, crowd: (n: number) => { size = n; crowd((window as any).g); }, air: (n: number) => (air = n), get size() { return SIZES[size]; } } });
boot({ land, sound, atmosphere: atmos, mods: [people, square, atmosphere, soundModule], saveKey: false, soundOff: () => mix.ctx?.state !== 'running', begin: (api) => api.newGame() });
