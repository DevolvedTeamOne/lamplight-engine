// A meadow to watch the creatures in, and to provoke them: herds, packs, hordes, and a house to hide in.
//   node build.cjs examples/creatures     makes dist/creatures.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { creatures } from '../../modules/creatures/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { content } from '../../game/wild';
import { CELL as C, Edge, type Building, type Cell, type District, type Land, type Module } from '../../src/api';
import { boot } from '../../src/boot';
import { camp, spawnFighter } from '../../src/humans';
import { T } from '../../src/tex';
import { hash } from '../../src/util';

const N = 8, MID = 4, X = MID * C + 32, Y = MID * C + 32, HX = 20, HY = 18, HW = 11, HH = 8;
const districts: District[] = [{ id: 'meadow', name: 'The meadow', region: 'wild', ci: MID, cj: MID, r: N, landmark: 'home' }];
const house: Building = { id: 7, type: 'house', name: 'The lonely house', x: MID * C + HX, y: MID * C + HY, w: HW, h: HH, H: 3, roof: 'gable', ext: 'clapboard', extCol: '#b9b09a', roofCol: '#5b4038', inCol: '#c8b48e', region: 'home', district: 'meadow' };
const wet = (x: number, y: number) => ((x - X + 34) / 15) ** 2 + ((y - Y - 20) / 10) ** 2 + hash(x >> 1, y >> 1, 3) * .12 < 1;
const land: Land = {
  N, districts, districtAt: () => districts[0], landmarks: [{ tag: 'home', name: 'The house', x: X - 6, y: Y - 9, district: 'meadow' }], start: { x: X, y: Y }, home: { x: X - 6, y: Y - 9 },
  genCell(ci, cj) {
    const c: Cell = { ci, cj, district: 'meadow', kind: 'fields', mat: new Uint8Array(C * C), fl: new Uint8Array(C * C), bid: new Uint16Array(C * C), wn: new Uint8Array(C * C), ww: new Uint8Array(C * C), buildings: [], props: [], trees: [], decals: [], spots: [], foes: 0 }, x0 = ci * C, y0 = cj * C, mid = ci === MID && cj === MID;
    for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = x0 + i, y = y0 + j; c.mat[j * C + i] = wet(x, y) ? T.water : wet(x + 2, y) || wet(x - 2, y) || wet(x, y + 2) || wet(x, y - 2) ? T.dirt : hash(x >> 2, y >> 2, 8) > .93 ? T.dirt : T.grass; }
    for (let i = 0; i < (mid ? 26 : 46); i++) { const x = hash(ci, cj * 7, i) * C, y = hash(ci * 5, cj, i + 99) * C, X0 = x0 + x, Y0 = y0 + y; if (wet(X0, Y0) || wet(X0 + 2, Y0) || wet(X0, Y0 + 2) || mid && x > 10 && x < 58 && y > 10 && y < 58 && (hash(i, 4) > .3 || x > HX - 3 && x < HX + HW + 3 && y > HY - 3 && y < HY + HH + 3)) continue; c.trees.push({ k: (['oak', 'pine', 'birch', 'bush', 'bush'] as const)[i % 5], x, y, s: .85 + hash(ci, i) * .5 }); }
    if (!mid) return c; c.buildings.push(house);
    for (let j = HY; j < HY + HH; j++) for (let i = HX; i < HX + HW; i++) { const k = j * C + i; c.mat[k] = T.planks; c.fl[k] = 1 | 1 << 1; c.bid[k] = 1; }
    for (let i = 0; i < HW; i++) { c.wn[HY * C + HX + i] = i === 2 || i === 7 ? Edge.Window : Edge.Wall; c.wn[(HY + HH) * C + HX + i] = i === 5 ? Edge.Door : i === 2 || i === 8 ? Edge.Window : Edge.Wall; } for (let j = 0; j < HH; j++) { c.ww[(HY + j) * C + HX] = j === 3 ? Edge.Window : Edge.Wall; c.ww[(HY + j) * C + HX + HW] = j === 5 ? Edge.Window : Edge.Wall; }
    for (let j = 0; j < 5; j++) c.ww[(HY + j) * C + HX + 6] = j === 3 ? Edge.Arch : Edge.Wall; // a room at the back
    c.props.push({ k: 'bed', x: HX + 8.5, y: HY + 1.6, rot: 0 }, { k: 'table', x: HX + 3, y: HY + 3, rot: 0 }, { k: 'streetlamp', x: HX + 8, y: HY + HH + 2, rot: 0 }, { k: 'streetlamp', x: 46, y: 44, rot: 0 });
    for (let i = 42; i < 54; i++) { c.wn[24 * C + i] = Edge.Chain; c.wn[34 * C + i] = Edge.Chain; } for (let j = 24; j < 34; j++) { c.ww[j * C + 42] = Edge.Chain; c.ww[j * C + 54] = Edge.Chain; } // a pen without a gate: hordes get in over each other's backs
    return c;
  },
  paintMap(g, _a, _b, _c, _d, w, h) { g.fillStyle = '#7f8f64'; g.fillRect(0, 0, w, h); },
};

const beasts = creatures({ ...content, homes: .45, feuds: [['red', 'blue']] }); beasts.signs = true;
let G: any, unseen = false, box: HTMLElement; const any = () => Math.random() * 6.283, far = (d: number, a = any()) => G.world.slide(G.player.x + Math.cos(a) * d, G.player.y + Math.sin(a) * d, .3);
/** solid ground that one can walk from, so nobody starts in the lake */ const dry = (p: any) => G.flow[G.world.idx(Math.floor(p.x), Math.floor(p.y))] < 65535;
/** a direction with room on both sides */ const clear = (d: number, a: number, w = .2) => { for (let k = 0; k < 12 && ![0, w, -w].every((q) => dry(far(d, a + q))); k++) a += .5; return a; };
const mob = (n: number, d: number, a: number, o: (i: number) => any) => { const p = far(d, clear(d, a)); for (let i = 0; i < n; i++) { const r = Math.sqrt(i) * .9, s = G.world.slide(p.x + Math.cos(i * 2.4) * r, p.y + Math.sin(i * 2.4) * r, .3); G.spawnFoe(s.x, s.y, { keep: true, lvl: 1, rank: 'common', affix: [], ...o(i) }); } };
const bang = (x: number, y: number) => { G.fx.burst('ember', x, y, 1, 30, { sp: 5 }); G.fx.burst('smoke', x, y, 1, 14); G.fx.flash(.15); G.sound.play('blast', { x, y }); G.noise(x, y, 60, 'blast'); };
// ---------- an enemy camp, with things in it that hate them as much as you do ----------
const FORT = { x: X + 15, y: Y + 25, r: 13 }, CREW: [string, number, number, any?][] = [['club', -4, 1], ['pistol', 4, 2], ['club', 1, -4, { route: [[1, -7], [8, -7], [8, 5], [1, -4]] }], ['rifle', -1, 6], ['blade', 7, -1], ['shotgun', -6, 6, { route: [[-6, 6], [-9, 0], [-9, -7], [-3, -7]] }], ['club', 3, 8]]; let raids = 0;
const PROPS_AT: [string, number, number, number][] = [['tent', -3, -1, 0], ['tent', 5, 6, 1], ['campfire', 1, 1.5, 0], ['sandbags', -4, 9, 0], ['sandbags', 2, 10, 0], ['sandbags', 11, 1, 1], ['crate', 6.5, 1.6, 0], ['milcrate', 7.6, 2.1, 0], ['barrel', -1.5, 4.4, 0], ['firebarrel', 5, -5, 0], ['floodlight', -9, 8, 0]];
const gone = () => { G.people = G.people.filter((o: any) => o.camp?.id !== 'fort'); G.camps.delete('fort'); if (G.flags.fcamp) delete G.flags.fcamp.fort; for (const k of ['bear', 'wolves', 'cattle', 'dead']) beasts.cages.remove(k); G.world.overlay('fort', null); };
/** builds the camp anew and puts the player at its edge, out of sight. fight: what to have, or everything */
const fort = (at = 21, a = Math.PI) => {
  gone(); G.foes = []; G.animals = []; const F = FORT, id = ++raids, p = G.player; G.world.overlay('fort', { props: PROPS_AT.map(([k, x, y, rot]) => ({ k, x: F.x + x, y: F.y + y, rot })), hide: { x0: F.x - 21, y0: F.y - 15, x1: F.x + 14, y1: F.y + 13 } });
  camp(G, { id: 'fort', side: 'red', name: 'The camp', x: F.x, y: F.y, r: F.r, lvl: 1, alarms: [] }); CREW.forEach(([kit, x, y, o], i) => spawnFighter(G, { pid: `fort.${id}.${i}`, side: 'red', camp: 'fort', hostile: true, kit, x: F.x + x, y: F.y + y, route: o?.route?.map(([x, y]: number[]) => ({ x: F.x + x, y: F.y + y })), look: { skin: ['#c89068', '#8a5a3c', '#e0b088'][i % 3], hair: '#2a2024', hairStyle: 'short', top: '#8a3630', top2: '#2a1c1c', topKind: 'vest', legs: '#33343c', shoes: '#1c1a1a', harness: '#2c2320' } }));
  beasts.cages.add({ id: 'bear', x: F.x - 7, y: F.y - 9.5, holds: 'bear', gate: 's' }); beasts.cages.add({ id: 'wolves', x: F.x + 10, y: F.y - 9, holds: 'wolf', n: 3, size: [4, 3], gate: 's' }); beasts.cages.add({ id: 'cattle', x: F.x - 15, y: F.y + 2, holds: 'cow', n: 7, size: [7, 6], gate: 'e', look: 'rails' }); beasts.cages.add({ id: 'dead', x: F.x + 2, y: F.y - 10, holds: { foes: 8, as: { rank: 'marked', affix: [] } }, size: [4, 3], gate: 's' });
  const q = G.world.slide(F.x + Math.cos(a) * at, F.y + Math.sin(a) * at, .3); p.x = q.x; p.y = q.y; p.a = Math.atan2(F.y - q.y, F.x - q.x); p.crouch = true; G.items.meat = 9; G.world.focus(p.x, p.y, true);
};
const inFort = () => { if (!G.people.some((o: any) => o.camp?.id === 'fort' && !o.dead)) fort(); };
const set = (id: string) => () => { if (beasts.cages.isOpen(id) || !G.camps.has('fort')) fort(); beasts.cages.open(id, 'player'); };
const TRY: [string, string, () => void][] = [
  ['Enemy camp', 'Sneak in and open a cage with E, or shoot its lock from here', () => fort()],
  ['Free the bear', 'It goes for them. You have twenty seconds before it looks at you', set('bear')],
  ['Free the wolves', 'Three of them, one guard after the other', set('wolves')],
  ['Let the dead out', 'They walk for the nearest warm body', set('dead')],
  ['Stampede', 'Cattle run people over. A bang behind any herd does the same', set('cattle')],
  ['Meat into the camp', 'G throws it. Whatever is hungry comes, and is not picky', () => { inFort(); beasts.cages.bait(FORT.x + 1, FORT.y + 3); }],
  ['Deer', 'Sneak up with crouch, or run at them', () => beasts.wild.pass('deer', 7, any(), 26)],
  ['Wolves after deer', 'They close a ring, then pick the one that stands apart', () => { const a = any(); const d = beasts.wild.pass('deer', 6, a, 16); if (d) d.pass = null; beasts.wild.hunt('wolf', 4, a + 1, 34, 'deer'); }],
  ['Wolves after you', 'They circle and come from behind. A fire keeps them off', () => beasts.wild.hunt('wolf', 5, any(), 30)],
  ['A bear', 'It warns once', () => beasts.wild.hunt('bear', 1, any(), 16)],
  ['Horde of 50', 'Asleep on their feet, until something is loud', () => mob(50, 34, any(), () => ({}))],
  ['Clever ones', 'They go around you, and run for help when hurt', () => mob(7, 17, any(), (i) => ({ rank: 'marked', affix: [['quick', 'silent', 'caller'][i % 3]] }))],
  ['Two gangs', 'They hate each other more than you', () => { const a = clear(12, any(), .6) - .5; mob(14, 12, a, () => ({ clan: 'red' })); for (const f of G.foes) if (f.clan === 'red') f.look = { ...f.look, top: '#a33a32' }; mob(14, 12, a + 1, () => ({ clan: 'blue' })); for (const f of G.foes) if (f.clan === 'blue') f.look = { ...f.look, top: '#3a5fa8' }; }],
  ['Bang over there', 'Everything hears it: some come, some run', () => { const q = far(20, G.player.a); bang(q.x, q.y); }],
  ['Into the house', 'With a horde about: listen to the door', () => { G.player.x = X - 32 + HX + 8; G.player.y = Y - 32 + HY + 3; G.noise(G.player.x, G.player.y, 60, 'blast'); }],
  ['Campfire here', 'Wolves keep their distance', () => { G.fx.fire(G.player.x + 1.6, G.player.y + .5, .7, 60, 1, 'world'); }],
  ['Day or night', 'Deer sleep at night, coyotes by day', () => { G.hour = G.hour > 7 && G.hour < 19 ? 23 : 11; }],
  ['Clear everything', '', () => { gone(); G.foes = []; G.animals = []; }],
];
const panel: Module = {
  id: 'panel',
  init(g: any) {
    G = g; g.flags.noHorde = g.flags.noFoes = g.flags.freezeClock = true; g.hour = 11; box?.remove(); box = document.createElement('div'); box.style.cssText = 'position:fixed;right:10px;top:10px;width:178px;font:12px/1.25 monospace;color:#e8e2d0;background:#14161eea;border:2px solid #5a5140;padding:8px;z-index:9;user-select:none';
    for (const e of ['mousedown', 'mouseup', 'click', 'pointerdown', 'wheel']) box.addEventListener(e, (q) => q.stopPropagation()); const add = (t: () => string, tip: string, f: () => void) => { const b = document.createElement('button'); b.textContent = t(); b.title = tip; b.style.cssText = 'display:block;width:100%;margin:0 0 4px;padding:5px 7px;font:inherit;color:inherit;background:#2a2d38;border:1px solid #5a5140;text-align:left;cursor:pointer'; b.onclick = () => { f(); b.textContent = t(); b.blur(); note.textContent = tip; }; box.append(b); };
    const note = document.createElement('div'); note.style.cssText = 'min-height:46px;color:#b9b09a;padding:4px 2px 0'; for (const [t, tip, f] of TRY) add(() => t, tip, f); add(() => (unseen ? 'Nobody minds you: on' : 'Nobody minds you: off'), 'Walk among them and just watch', () => { unseen = !unseen; g.flags.safe = unseen; }); add(() => (beasts.signs ? 'Thoughts: shown' : 'Thoughts: hidden'), 'What goes on in each head', () => { beasts.signs = !beasts.signs; }); note.textContent = 'Press something, then watch what they do.'; box.append(note); document.body.append(box);
  },
  update(g: any) { g.player.hp = Math.max(g.player.hp, 45); g.items.rounds = g.items.shells = 99; if (g.player.down) g.player.down = false; },
};
boot({ land, sound, atmosphere: atmos, mods: [panel, beasts, atmosphere, soundModule], saveKey: false, soundOff: () => mix.ctx?.state !== 'running' });
Object.assign(window as any, { beasts, TRY, FORT, fort, bang, HOUSE: { x: X - 32 + HX, y: Y - 32 + HY, w: HW, h: HH } });
