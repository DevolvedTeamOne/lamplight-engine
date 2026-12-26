// Two rows of the same five people do the same thing: on the left as the engine always drew them, on the right with modules/motion.
//   node build.cjs examples/people     makes dist/people.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { looks } from '../../modules/looks/index';
import { motion } from '../../modules/motion/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { CELL as C, Edge, type Cell, type District, type Land, type Look, type Module } from '../../src/api';
import { boot } from '../../src/boot';
import * as pix from '../../src/pix';
import { T } from '../../src/tex';
import { hash, hyp, turn, yawFrame } from '../../src/util';

const N = 8, MID = 4, X = MID * C + 32, Y = MID * C + 32, RAIL = 36; // the fence stands at x = RAIL in the cell
const districts: District[] = [{ id: 'yard', name: 'The yard', region: 'home', ci: MID, cj: MID, r: N, landmark: 'yard' }];
const land: Land = {
  N, districts, districtAt: () => districts[0], landmarks: [{ tag: 'home', name: 'The yard', x: X, y: Y, district: 'yard' }], start: { x: X, y: Y }, home: { x: X, y: Y + 3 },
  genCell(ci, cj) {
    const c: Cell = { ci, cj, district: 'yard', kind: 'fields', mat: new Uint8Array(C * C).fill(T.grass), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 };
    if (ci !== MID || cj !== MID) { for (let i = 0; i < 40; i++) c.trees.push({ k: (['oak', 'birch', 'maple', 'bush'] as const)[i % 4], x: hash(ci, cj, i) * C, y: hash(ci, cj, i + 99) * C, s: 0.9 + hash(ci, i) * 0.4 }); return c; }
    for (let j = 20; j < 45; j++) for (let i = 18; i < 47; i++) c.mat[j * C + i] = T.concrete; for (let j = 31; j < 34; j++) for (let i = 18; i < 47; i++) c.mat[j * C + i] = T.grass;
    for (let j = 22; j < 43; j++) if (j < 31 || j > 33) c.ww[j * C + RAIL] = Edge.Fence;
    c.props.push({ k: 'streetlamp', x: 19, y: 32, rot: 0 }, { k: 'streetlamp', x: 46, y: 32, rot: 0 }, { k: 'bench', x: 32, y: 21, rot: 0 }, { k: 'bench', x: 32, y: 44, rot: 2 });
    for (const [x, y] of [[13, 15], [50, 16], [52, 48], [13, 50], [32, 12], [30, 52]]) c.trees.push({ k: 'oak', x, y, s: 1.1 }); return c;
  },
  paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#8d9b7a'; g.fillRect(0, 0, w, h); },
};

const L = (o: Partial<Look>): Look => ({ skin: '#e0ae88', hair: '#3c2a20', hairStyle: 'short', top: '#40506e', topKind: 'jacket', legs: '#34435a', shoes: '#2a2320', ...o }) as Look;
const CAST: Look[] = [
  L({ skin: '#ecc2a0', hair: '#94602e', hairStyle: 'long', top: '#8c3f36', under: '#ece4d2', topKind: 'duster', legs: '#3a3642', shoes: '#4a3024', shoeKind: 'boot', neck: 'scarf', neckCol: '#d8b23a', fig: { cut: 'long', hip: 1.05, sho: .95, bust: .45, age: 29, lips: '#b8605a', eye: '#4a7aa8' } }),
  L({ skin: '#d29a72', hair: '#17131a', beard: '#17131a', top: '#4a6a4a', topKind: 'jacket', legs: '#5a5048', legKind: 'cargo', shoes: '#3a2a22', shoeKind: 'boot', pack: '#c2843a', packKind: 'rucksack', fig: { cut: 'side', shave: 'stubble', mus: .6, sho: 1.06, age: 34 } }),
  L({ skin: '#f3d3b8', hair: '#c9a262', hairStyle: 'pony', top: '#2f8a92', top2: '#ece4d2', topKind: 'hoodie', legs: '#2c3444', legKind: 'leggings', shoes: '#ece4d2', shoeKind: 'hightop', bag: '#8a5030', build: .95, fig: { cut: 'highpony', hip: 1.06, sho: .93, bust: .4, age: 24, lips: '#b8605a' } }),
  L({ skin: '#c99068', hair: '#2a1d18', hairStyle: 'long', top: '#e8dcc4', topKind: 'dress', legs: '#2c3444', shoes: '#7a2f2a', build: .95, fig: { cut: 'wavy', hip: 1.08, sho: .92, bust: .5, age: 31, lips: '#a8403a' } }),
  L({ skin: '#e0ae88', hair: '#6e6a6c', beard: '#8e8c90', hairStyle: 'short', top: '#3a4668', topKind: 'coat', legs: '#34343c', shoes: '#2a2320', shoeKind: 'boot', cape: '#5a2f4a', fig: { cut: 'slick', shave: 'full', gut: .3, age: 55, sho: 1.08 } }),
];
const HERO = L({ skin: '#d6a078', hair: '#2a1d18', top: '#c2843a', under: '#ece4d2', topKind: 'jacket', legs: '#34435a', shoes: '#4a3024', shoeKind: 'boot', pack: '#4a5a6a', packKind: 'school', fig: { cut: 'side', shave: 'stubble', mus: .55, age: 38 } });

interface Act { name: string; tip: string; pace?: number; climb?: boolean; each?: (g: any, o: any) => void; go?: (g: any, o: any) => void }
const ACTS: Act[] = [
  { name: 'Run', tip: 'They lean into the turns. Coats, hair and packs come after them.', pace: 4.6 },
  { name: 'Climb', tip: 'Over the fence, hand by hand, instead of through it.', pace: 2.6, climb: true },
  { name: 'Frighten', tip: 'They look back while they run, and cower when they cannot.', pace: 4, each: (_g, o) => { if (o.slot === 3 || o.slot === 1) { o.mode = 'stand'; o.crouch = .8; o.noLook = true; } else o.mode = o.tx === undefined ? 'stand' : 'flee'; } },
  { name: 'Suspicious', tip: 'A craned neck, and a hand over the eyes.', each: (g, o) => { motion_.mood(o, 'doubt', .3); const w = .8 + Math.sin(g.t * .8 + o.slot) * 1.1; o.hx = o.x + Math.cos(w) * 5; o.hy = o.y + Math.sin(w) * 5; o.a = turn(o.a, w, .02); } },
  { name: 'Hurt', tip: 'A bad leg, and a hand on the wound.', pace: 1.5, each: (_g, o) => { o.hp = o.hpMax * .12; } },
  { name: 'Carry', tip: 'Knees bent, short steps, leaning back.', pace: 1.35, each: (_g, o) => { o.pose = { hr: [.42, -.24, 1.02], hl: [.42, .24, 1.02], lean: -.06 }; o.load = 1; } },
  { name: 'Trip', tip: 'A foot thrown forward, arms out, and on they go.', pace: 3.6, each: (g, o) => { if ((o.tripT = (o.tripT ?? o.slot * .45) - g.dt) < 0) { o.tripT = 2.3; motion_.stumble(o); } } },
  { name: 'Talk', tip: 'Hands that say something, and small habits while they wait.', each: (g, o) => { if (o.slot % 2 === 0) o.say ||= { text: ['Over there, I swear.', '', 'And then it just left!', '', 'Nobody believes me.'][o.slot], t: 3 }; o.a = turn(o.a, o.slot % 2 ? 1.3 : .5, .05); } },
  { name: 'Walk', tip: 'One pose flows into the next.', pace: 1.7 },
];
let act = 0, auto = true, shown = 0, wind = 0; const AIR = ['Calm', 'Breezy', 'Storm'];
const wear = looks({ carry: true, weather: false, dirt: false }), motion_ = motion({ skip: (o) => o.row === 0 });
/** where the lane of somebody runs. The row on the left of the picture is the old one */ const lane = (o: any) => Y + (o.row ? -1.9 - o.slot * 1.4 : 2 + o.slot * 1.4);
function begin(g: any, n: number) {
  act = (n + ACTS.length) % ACTS.length; shown = 0; const A = ACTS[act]; for (const o of g.people) if (o.slot !== undefined) { const still = !A.pace; Object.assign(o, { x: X - (still ? 1 : A.climb ? -1.2 : 5) + (o.slot % 2 ? .9 : 0), y: lane(o), mode: 'stand', pose: undefined, load: 0, crouch: 0, noLook: false, hp: o.hpMax, say: undefined, hx: undefined, tx: undefined, tripT: undefined, way: 1, a: still ? .8 : 0, wait: o.slot * .12 }); }
}
const yard: Module = {
  id: 'yard',
  init(g: any) {
    g.flags.noHorde = g.flags.freezeClock = g.flags.noFoes = true; g.hour = 15.6; g.player.look = HERO; g.player.x = X - 1; g.player.y = Y; const w = (window as any).makeWeapon?.((window as any).rng, { base: 'rifle' }); if (w) { Object.assign(w, { pre: undefined, suf: undefined }); g.player.weps = [null, w]; g.weaponDirty(); }
    for (const row of [0, 1]) CAST.forEach((look, slot) => { const o = g.spawnPerson({ pid: `row${row}.${slot}`, look, x: X, y: Y, a: 0, calm: true, immortal: true, hp: 100, hpMax: 100 }); o.row = row; o.slot = slot; if (slot === 4) o.spare = w; }); begin(g, 0);
  },
  update(g: any, dt) {
    const i = g.input, p = g.player, pick = (n: number) => { auto = false; begin(g, n); g.sound.play('ui.ok'); }; for (let n = 0; n < ACTS.length; n++) if (i.hit('Digit' + (n + 1))) pick(n); if (i.hit('right')) pick(act + 1); if (i.hit('left')) pick(act - 1);
    if (i.hit('KeyT') || i.hit('down')) { g.settings.lively = g.settings.lively ? 0 : 2; g.sound.play('ui.ok'); } if (i.hit('KeyZ') || i.hit('up')) g.settings.zoom = g.settings.zoom ? 0 : 2; if (i.hit('KeyB') || i.hit('view')) wind = (wind + 1) % 3;
    if (i.hit('KeyH')) { p.hp = p.hp > 40 ? 18 : 100; } if (i.hit('KeyN')) motion_.stumble(p); if (i.hit('KeyV')) motion_.gesture(p, 'wave', 2.5); p.hp = Math.max(p.hp, 12); p.stam = Math.max(p.stam, 40); g.weather.wind = [.3, 1.6, 3.4][wind]; const air = g.atmos?.w; if (air) { const k = [.3, 2, 4][wind]; air.windX = -.8 * k; air.windY = .35 * k; }
    if ((shown += dt) > 5.5 && auto) begin(g, act + 1); const A = ACTS[act], x0 = X - 6.5, x1 = A.climb ? X + 8 : X + 2.6, rail = MID * C + RAIL;
    for (const o of g.people) { if (o.slot === undefined || (o.wait -= dt) > 0) continue;
      if (A.pace) { const y = lane(o) + (A.climb ? 0 : o.way * .35), tx = o.way > 0 ? x1 : x0; let gx = tx; if (A.climb && (o.x < rail) !== (tx < rail)) { gx = rail - o.way * .45; if (Math.abs(o.x - gx) < .12 + o.vs * .03) { o.x = rail + o.way * .5; g.sound.play('vault', { x: o.x, y: o.y, vol: .4 }); gx = tx; } } // the engine moves whoever climbs in one step, as here
        if (Math.abs(o.x - tx) < .7) o.way = -o.way; o.mode = 'walk'; o.tx = gx + (gx === tx ? 0 : o.way * .01); o.ty = y; o.pace = A.pace; if (hyp(o.x - o.tx, o.y - o.ty) < .55) o.tx += o.way * .6; }
      A.each?.(g, o); o.run = A.pace && A.pace > 3 && o.mode !== 'stand' ? 1 : 0; }
  },
  draw(g: any) { const P = g.fx.parts; for (const o of g.people) if (o.slot !== undefined && o.load) { const F = yawFrame(o.x, o.y, 0, o.a); P.box(F, .5, 0, 1.02, .42, .5, .4, '#a87a4a', 0, T.planks); P.box(F, .5, 0, 1.02, .44, .52, .05, '#6e4c2c'); } },
  hud(c, W, H, g: any) {
    const on = g.settings.lively > 0, pad = !!g.input.pad, x = 8, h = 134, y = 8, line = (k: string, t: string, n: number, col = '#e8e2d0') => { pix.text(c, k, x + 8, y + 50 + n * 13, { c: pix.LAMP, raw: true }); pix.text(c, t, x + 62, y + 50 + n * 13, { c: col }); };
    pix.rect(c, x, y, 236, h, 'rgba(12,14,20,.8)'); pix.text(c, `${act + 1}. ${ACTS[act].name}`, x + 8, y + 5, { c: '#ffd45a', font: 'head' }); pix.text(c, ACTS[act].tip, x + 8, y + 21, { c: '#c9c2b0', max: 222 });
    line(pad ? '< >' : '1 to 9', 'What they do', 0); line(pad ? 'v' : 'T', `Lively bodies: ${on ? 'on' : 'off'}`, 1, on ? '#ffd45a' : '#aab3bd'); line(pad ? '^' : 'Z', 'Camera', 2); line(pad ? 'View' : 'B', `Wind: ${AIR[wind]}`, 3); line(pad ? 'RB, B, A' : 'Shift, E', 'Run and climb yourself', 4); if (!pad) line('H N V', 'You: hurt, trip, wave', 5);
    /** the old row is at the lower left of the picture, the new one at the upper right */ const tag = (t: string, right: boolean, col: string) => { const w = pix.width(t, 'head') + 14, q = right ? W - w - 8 : 8, z = right ? 40 : H - 40; pix.rect(c, q, z, w, 24, 'rgba(12,14,20,.8)'); pix.text(c, t, q + 7, z + 5, { c: col, font: 'head' }); };
    tag('Before', false, '#aab3bd'); tag(on ? 'Now' : 'Now: off', true, on ? '#ffd45a' : '#aab3bd');
  },
};
Object.assign(window as any, { wear, motion: motion_, yard: { ACTS, begin: (n: number) => { auto = false; begin((window as any).g, n); }, wind: (n: number) => { wind = n; } } });
boot({ land, sound, atmosphere: atmos, mods: [wear, motion_, yard, atmosphere, soundModule], peaceful: true, saveKey: false, soundOff: () => mix.ctx?.state !== 'running', begin: (api) => api.newGame() });
