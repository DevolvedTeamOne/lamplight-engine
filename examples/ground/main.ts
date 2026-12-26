// Ground that remembers: feet, paws and tires in grass, sand, mud and snow, and what others make of them.
//   node build.cjs examples/ground     makes dist/ground.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { creatures } from '../../modules/creatures/index';
import { ground } from '../../modules/ground/index';
import { nature } from '../../modules/nature/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import { content as wildlife } from '../../game/wild';
import type { Look, Module } from '../../src/api';
import { boot } from '../../src/boot';
import { yawFrame } from '../../src/util';
import { SPOT, land } from './map';

const earth = ground(), beasts = creatures({ ...wildlife, homes: 0, most: 12 }), green = nature();
/** eight neighbours, picked by hand */
const SKIN = ['#e8b894', '#f0c8a8', '#d9a57c', '#e2b08a'], HAIR = ['#5a3a22', '#c49a5a', '#2a1c16', '#8a4a2a', '#3a2a20'], TOPS = ['#b4503c', '#3f6f8a', '#c79a3a', '#5a7a4a', '#7a5a8a', '#c8c2b0', '#2f4a6a', '#a0665a'];
const person = (i: number): Look => ({ skin: SKIN[i % 4], hair: HAIR[i % 5], hairStyle: (['short', 'pony', 'curly', 'long', 'thin', 'bun'] as const)[i % 6], beard: i % 4 === 2 ? HAIR[i % 5] : undefined, top: TOPS[i % 8], topKind: i % 3 ? 'jacket' : 'tee', legs: ['#3a4256', '#5a4a3a', '#2f3440'][i % 3], shoes: '#3a2a20' } as any);
let G: any, circle: any = null, turn = 0, tracked = false, guard: any = null, walkers = false, day0 = 0, said = '', saidT = 0;
const say = (s: string) => { said = s; saidT = 7; };

// ---------- what the buttons do
const DO: [string, () => void][] = [
  ['Before / after', () => { earth.on = !earth.on; say(earth.on ? 'After: the ground remembers.' : 'Before: the flat marks of the old ground.'); }],
  ['Rain', () => { const on = atmos.w.k === 'rain' || atmos.w.k === 'storm'; atmos.front(on ? 'clear' : 'rain', 900); if (!on) G.weather.rain = .8; say(on ? 'The rain stops. Puddles stay in the ruts for a while.' : 'Rain fills the ruts and holes, and washes prints out of the grass.'); }],
  ['Snow', () => { const on = (G.weather.cover || 0) > .3; atmos.w.lay = on ? 0 : .85; atmos.climate = { cold: on ? [.1, .1] : [.9, .9] }; atmos.front(on ? 'clear' : 'snow', on ? 900 : 25); say(on ? 'It thaws.' : 'Fresh snow. Walk away and come back: your trail is still there.'); }],
  ['A day later', () => { G.day++; say('A day later: sand and grass are nearly clean, the mud still knows.'); }],
  ['A car in circles', () => { if (circle) { circle = null; return; } circle = G.veh.fleet().find((v: any) => v.model === 'pickup' || v.closed) || null; turn = 0; say('A car drives circles through mud and meadow.'); }],
  ['Blast', () => { const p = G.player, a = p.a; G.blast(p.x + Math.cos(a) * 6, p.y + Math.sin(a) * 6, 3.4, 10); say('A blast leaves a bowl with a rim. Rain fills it.'); }],
  ['Deer cross', () => { const p = G.player; for (let i = 0; i < 4; i++) { const d = G.spawnAnimal(i ? 'deer' : 'buck', p.x - 15 - i * 2, p.y - 6 + i * 1.6, { keep: true }); d.flee = 7; d.fx = d.x - 9; d.fy = d.y - 1; } say('Press focus to see their tracks glow.'); }],
  ['Neighbours walk home', () => { walkers = !walkers; people(walkers); say(walkers ? 'Where many walk, a bare path appears.' : 'They have gone.'); }],
  ['Somebody bleeds', () => { const p = G.player, o = G.spawnPerson({ pid: 'hurt' + G.nid, x: p.x + 4, y: p.y - 3, look: person(G.nid), mode: 'walk', tx: SPOT.bridge.x, ty: SPOT.bridge.y - 8, hp: 20 }); o.hpMax = 90; say('Follow the drops.'); }],
  ['Hide and be tracked', () => { if (guard) { G.removePerson(guard.pid); guard = null; tracked = false; return; } hunt(); say('He lost you, and follows your prints. Walk over the road or through the stream to shake him off.'); }],
  ['Wolves', () => { beasts.wild.hunt('wolf', 3, G.player.a + 2.5, 26); say('They follow your scent. It ends at the water.'); }],
];
function people(on: boolean) { for (let i = 0; i < 8; i++) if (on) { const x = SPOT.meadow.x - 4 + (i % 4) * 1.4, y = SPOT.meadow.y - 5 - i * 1.6; G.spawnPerson({ pid: 'walk' + i, name: 'A neighbour', x, y, look: person(i), mode: 'walk', tx: SPOT.door.x, ty: SPOT.door.y, home: 0 }); } else G.removePerson('walk' + i); }
function hunt() { const p = G.player; tracked = true; p.unseen = 999; const i = earth.trails.newest(p.x, p.y, 30, 0, (q) => earth.trails.crowd(q) === 0 && earth.trails.left(q) > .3 && Math.hypot(earth.trails.x[q] - p.x, earth.trails.y[q] - p.y) > 9), t = earth.trails, x = i < 0 ? p.x - 9 : t.x[i], y = i < 0 ? p.y : t.y[i]; guard = G.spawnFighter({ pid: 'guard' + G.nid, side: 'range', hostile: true, kit: 'club', x: x - .5, y: y - 1, look: { ...person(3), topKind: 'uniform', top: '#4a5a40', hat: 'cap', hatCol: '#3a4632' }, a: 0 }); guard.m = 'search'; guard.mT = G.t + 40; guard.hx = x; guard.hy = y; }

const place: Module = {
  id: 'place',
  init(g: any) {
    G = g; g.flags.noFoes = g.flags.noHorde = 1; g.flags.freezeClock = false; g.hour = 16.2; g.items = {}; circle = guard = null; tracked = walkers = false; atmos.front('clear', 900); g.weather.wet = .3; day0 = g.day;
    if (!g.veh.fleet().some((v: any) => v.home0)) { const v = g.veh.spawn('pickup', SPOT.road.x + 14, SPOT.road.y - .8, 0, true); v.home0 = 1; const b = g.veh.spawn('dirtbike', SPOT.start.x + 5, SPOT.start.y + 9, 2.4, true); b.home0 = 1; }
    if (!earth.trails.pages.size) past(); say('Walk, run or drive. Everything you do stays in the ground.');
  },
  update(g: any, dt) {
    const i = g.input; saidT -= dt; DO.forEach(([, go], n) => { if (i.hit(KEYS[n])) go(); }); if (i.pad) { if (i.hit('up')) pick = (pick + DO.length - 1) % DO.length; if (i.hit('down')) pick = (pick + 1) % DO.length; if (i.hit('right')) DO[pick][1](); }
    g.player.hp = g.player.hpMax; if (tracked) g.player.unseen = 999; else if (g.player.unseen > 99) g.player.unseen = 0;
    if (circle && g.player.vehicle !== circle) { turn += dt * .62; const a = turn - 1.4, x = SPOT.start.x - 3 + Math.cos(a) * 9.5, y = SPOT.start.y + 3 + Math.sin(a) * 7; g.veh.nudge(circle, x, y, Math.atan2(Math.cos(a) * 7, -Math.sin(a) * 9.5)); }
    for (const o of g.people) if (o.pid?.startsWith('walk') && Math.hypot(o.x - o.tx, o.y - o.ty) < 1.6) { o.home = 1 - (o.home || 0); const n = +o.pid.slice(4); if (o.home) { o.tx = SPOT.meadow.x - 4 + (n % 4) * 1.2; o.ty = SPOT.meadow.y - 6 - n; } else { o.tx = SPOT.door.x; o.ty = SPOT.door.y; } o.mode = 'walk'; }
  },
  draw(g: any) { // what the guard goes after
    if (!guard || guard.dead || guard.m !== 'search') return; const P = g.fx.parts, d = Math.hypot(guard.hx - guard.x, guard.hy - guard.y); P.reset(); P.shadow = 0; for (let u = .5; u < d; u += .5) { const k = u / d; P.box(yawFrame(guard.x + (guard.hx - guard.x) * k, guard.y + (guard.hy - guard.y) * k, .05, Math.atan2(guard.hy - guard.y, guard.hx - guard.x)), 0, 0, 0, .2, .06, .02, '#ff7a5a', .9); } P.reset();
  },
};
/** a morning that went before: deer, a car that came off the road, a hole, and the way everybody takes to the bridge */
function past() {
  const t = earth.trails, way = (c: number, kind: number, size: number, pts: number[][], stride: number, soil: number, k: number, ago: number) => { let link = -1; const now = t.wear; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], [bx, by] = pts[i], n = Math.max(1, Math.round(Math.hypot(bx - ax, by - ay) / stride)); for (let j = 0; j < n; j++) { const x = SPOT.start.x + ax + (bx - ax) * j / n + Math.sin((i * 7 + j) * .8) * .1, y = SPOT.start.y + ay + (by - ay) * j / n + Math.cos((i * 5 + j) * .7) * .1; link = t.lay(c, x, y, 0, kind, soil, k, 1 + c, size, link, 0, false, now - ago); } } };
  const curve = (f: (u: number) => number[], n: number) => Array.from({ length: n + 1 }, (_, i) => f(i / n)); t.wear = 40; t.fall = 0;
  for (let i = 0; i < 3; i++) way(2, 3, .95, curve((u) => [-14 + u * 30, -9 + i * .8 + Math.sin(u * 5 + i) * 1.5], 12), .8, 2, .75, .4); way(2, 2, 1, curve((u) => [-10 + u * 17, 1 + Math.sin(u * 4) * 2.4], 9), .8, 2, .7, 2.2);
  way(4, 4, .8, curve((u) => [-13 + u * 13, 11.6 - Math.sin(u * 2.6) * 8.2], 14), 1.5, 5, .8, 1); way(1, 0, .95, curve((u) => [4 + u * 12, 3 - u * 7], 6), .7, 3, .85, 1);
  for (let n = 0; n < 60; n++) for (let u = 0; u <= 1; u += .024) t.tread(SPOT.start.x + 7 + (SPOT.bridge.x - SPOT.start.x - 7) * u + Math.sin(u * 5) * 1.7 + (n % 5 - 2) * .12, SPOT.start.y + 12 + (SPOT.bridge.y + 5 - SPOT.start.y - 12) * u, 3.2); t.bowl(SPOT.start.x - 6.5, SPOT.start.y - 3.2, 1.5, t.wear - 60);
  earth.sheet.cx = earth.sheet.cy = 1e9;
}

boot({ land, sound, vehicles, atmosphere: atmos, saveKey: 'retro-engine-ground', mods: [vehicles, place, beasts, earth, green, atmosphere, soundModule], prepare: (g) => { g.warnShots = true; }, soundOff: () => mix.ctx?.state !== 'running', backdrop: { ...SPOT.start, hour: 17 }, begin: (api: any) => { api.newGame(); if (!(window as any).manual) panel(); } });

// ---------- the panel: mouse, number keys, or the D-pad
let pick = 0; const KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus'];
function panel() {
  const css = document.createElement('style'), box = document.createElement('div'); box.id = 'gnd';
  css.textContent = `#gnd{position:fixed;right:14px;top:14px;width:238px;padding:12px;background:#17130fee;color:#efe6d4;font:13px/1.35 ui-monospace,monospace;border:2px solid #7a5a3a;max-height:calc(100vh - 56px);overflow:auto;cursor:default}#gnd b{display:block;margin:0 0 8px;color:#e8b45a}
#gnd button{display:flex;gap:9px;width:100%;margin:0 0 4px;padding:5px 8px;text-align:left;font:inherit;color:inherit;background:#33271c;border:1px solid #6a4e34;cursor:pointer}#gnd button i{font-style:normal;color:#e8b45a;width:1em}#gnd button:hover,#gnd button.at{background:#5a4128;border-color:#e8b45a}#gnd p{margin:8px 0 0;min-height:4em;color:#ffe2ac}#gnd small{display:block;margin-top:8px;color:#b9a98c}`;
  const head = document.createElement('b'), line = document.createElement('p'), help = document.createElement('small'); box.append(head); const B = DO.map(([name, go], n) => { const b = document.createElement('button'), k = document.createElement('i'); b.type = 'button'; k.textContent = '1234567890-'[n]; b.append(k, name); b.addEventListener('click', () => { go(); b.blur(); }); box.append(b); return b; }); box.append(line, help);
  for (const e of ['pointerdown', 'mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(e, (q) => q.stopPropagation()); addEventListener('keydown', (e) => { if (e.code === 'KeyB') box.hidden = !box.hidden; }); document.head.append(css); document.body.append(box);
  setInterval(() => { if (!G) return; const pad = G.input.pad; head.textContent = earth.on ? 'After: ground that remembers' : 'Before: flat marks'; head.style.color = earth.on ? '#e8b45a' : '#9fb0c0'; line.textContent = saidT > 0 ? said : `${G.day - day0} days on, ${String(Math.floor(G.hour)).padStart(2, '0')}:${String(Math.floor(G.hour % 1 * 60)).padStart(2, '0')}. Underfoot: ${Math.round(earth.depth(G.player.x, G.player.y) * 100)} % deep, ${Math.round(earth.worn(G.player.x, G.player.y) * 100)} % bare.`; B.forEach((b, i) => b.classList.toggle('at', pad && i === pick));
    help.textContent = pad ? 'Left stick: walk. RB: run. A: get into the car. RT and LT: drive and brake. Right stick, pressed: focus, tracks glow. D-pad up and down: choose, right: do it.' : 'WASD: walk. Shift: run. E: get into the car. Left Alt: focus, tracks glow. 1 to 0 and -: the buttons. B: hide this box.'; }, 100);
}
Object.assign(window as any, { earth, beasts, green, atmos, SPOT, DO: Object.fromEntries(DO), person });
