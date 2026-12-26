// Every sound the engine makes in code, on one page: a small place to walk through, and a button for each sound.
//   node build.cjs examples/sounds     makes dist/sounds.html
// It runs the real sound module on a made-up world, so what you hear here is what a game sounds like.
import soundModule, { mix, sound } from '../../modules/sound/index';
import { MOTORS } from '../../modules/sound/src/engines';
import { SPACES } from '../../modules/sound/src/mixer';
import { WORDS, wordFor } from '../../modules/captions/index';
import { Edge } from '../../src/api';
import { T } from '../../src/tex';
import jersey from '../../fonts/jersey-20-latin-400-normal.woff2';
import slab from '../../fonts/zilla-slab-latin-600-normal.woff2';
import { H, W, doors, edge, indoor, room, solid, zoneOf, floorAt, trees, STAIRS } from './place';

// ---------- a world just big enough for the sound module
const p: any = { x: 18.5, y: 9.5, hp: 100, hpMax: 100, stam: 100, stamMax: 100, vehicle: null, weapon: { base: 'fists' } }, on: Record<string, ((e: any) => void)[]> = {};
const cars: any[] = [], KIND: Record<string, any> = { wagon: { kind: 'car', top: 13 }, muscle: { kind: 'car', top: 18 }, pickup: { kind: 'car', top: 12 }, bus: { kind: 'car', top: 10 }, cruiser: { kind: 'moto', top: 17 }, dirtbike: { kind: 'moto', top: 14 } };
const weather: any = { rain: 0, wet: 0, fog: 0, wind: 0.7, cold: 0.25, storm: 0, snow: 0 };
const world: any = {
  trees, land: { districtAt: () => null }, get level() { return zoneOf(p.x, p.y) === 'cellar' ? -1 : 0; }, edge, indoor,
  // what is far away counts as more of the place you stand in: the map here is much smaller than a real one
  material(x: number, y: number) { if (Math.hypot(x - p.x, y - p.y) < 11 && x >= 0 && y >= 0 && x < W && y < H) return T[floorAt(x, y)]; const z = zoneOf(p.x, p.y); return T[z === 'pond' && Math.floor(x + y) & 1 ? 'water' : z === 'woods' || z === 'field' || z === 'pond' ? 'grass' : 'asphalt']; },
  building(x: number, y: number) { const r = room(x, y); return r?.type ? { type: r.type, region: 'here' } : null; },
  ray(x: number, y: number, tx: number, ty: number) { if (zoneOf(p.x, p.y) === 'field') return true; const n = Math.ceil(Math.hypot(tx - x, ty - y) * 5) || 1; let i = Math.floor(x), j = Math.floor(y); const shut = (e: number) => e === Edge.Wall || e === Edge.Door || e === Edge.Garage; for (let k = 1; k <= n; k++) { const a = Math.floor(x + ((tx - x) * k) / n), b = Math.floor(y + ((ty - y) * k) / n); if (a !== i && shut(edge(Math.max(a, i), j, 'w'))) return false; if (b !== j && shut(edge(a, Math.max(b, j), 'n'))) return false; i = a; j = b; } return true; },
};
const g: any = { t: 0, hour: 6.2, night: 0, stage: 1, power: true, weather, player: p, foes: [], people: [], animals: [], fx: { fires: [] }, flags: {}, settings: {}, world, atmos: { lying: { snow: 0 } }, bus: { on: (e: string, f: any) => (on[e] ||= []).push(f), emit: (e: string, q?: any) => on[e]?.forEach((f) => f(q)) }, veh: { fleet: () => cars, live: (v: any) => v.s, VEHICLES: KIND } };
soundModule.init!(g);

// ---------- the page
document.title = 'Sound board'; document.getElementById('c')?.remove(); document.getElementById('s')?.remove();
for (const [n, u] of [['Jersey', jersey], ['Slab', slab]]) new FontFace(n, `url(${u})`).load().then((f) => document.fonts.add(f), () => {});
const css = document.createElement('style'); css.textContent = `
:root{color-scheme:dark;--bg:#2a1d2e;--deep:#1f1523;--ink:#f4e8d2;--dim:#c6b3b8;--key:#4a3350;--hot:#ff7657;--leaf:#5fae93}
*{box-sizing:border-box;min-width:0}html,body{height:auto;overflow:visible;background:var(--bg)}body{color:var(--ink);font:17px/1.45 Slab,Georgia,serif;overflow-x:clip}
header,main{max-width:1240px;margin:auto;padding:0 max(16px,3vw)}header{padding-top:22px;display:flex;flex-wrap:wrap;gap:8px 28px;align-items:end;justify-content:space-between}
h1,h2,button,label,output{font-family:Jersey,ui-monospace,monospace;font-weight:400}h1{font-size:46px;line-height:1;margin:0}h2{font-size:28px;line-height:1.1;margin:0 0 4px}p{margin:0 0 12px;max-width:66ch;color:var(--dim)}
button{font-size:20px;line-height:1.1;min-height:44px;padding:8px 14px;border:0;border-bottom:4px solid var(--deep);background:var(--key);color:var(--ink);cursor:pointer;touch-action:manipulation}button:hover{background:#5d4264}button:active{border-bottom-width:1px;margin-top:3px;min-height:41px}button:focus-visible,input:focus-visible,canvas:focus-visible{outline:3px solid var(--leaf);outline-offset:2px}button[aria-pressed=true]{background:var(--hot);color:#2a0f08}
.row{display:flex;flex-wrap:wrap;gap:8px}canvas#map{display:block;width:100%;height:auto;margin:14px 0 10px;cursor:crosshair;image-rendering:auto;touch-action:manipulation}
.dials{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px 22px;margin:14px 0}label{font-size:20px;display:block}input[type=range]{width:100%;height:28px;accent-color:var(--hot);margin:0;display:block}
#now{min-height:27px;color:var(--leaf);font-size:20px;font-family:Jersey,monospace}section{padding:22px 0 4px}#rev{min-width:200px;touch-action:none;user-select:none;-webkit-user-select:none}summary{cursor:pointer;font:28px/1.4 Jersey,monospace}footer{height:50px}`; document.head.append(css);
const app = document.createElement('div'); document.body.append(app); app.innerHTML = `
<header><h1>Sound board</h1><button id="go">Turn the sound on</button></header>
<main><canvas id="map" tabindex="0" aria-label="A small map to walk through. Arrow keys or W A S D walk, a click walks there."></canvas><div id="now" aria-live="off">Headphones or big speakers show the bass best.</div>
<div class="row" id="tools"></div>
<div class="dials"><label>Time <output id="hourOut"></output><input id="hour" type="range" min="0" max="24" step="0.1"></label><label>Rain<input id="rain" type="range" min="0" max="1" step="0.01"></label><label>Wind<input id="wind" type="range" min="0" max="2.5" step="0.01"></label><label>Snow<input id="snow" type="range" min="0" max="1" step="0.01"></label><label>Volume<input id="vol" type="range" min="0" max="1" step="0.01" value="0.85"></label><label>Bass<input id="bass" type="range" min="0" max="2" step="0.01" value="1"></label></div>
<section><h2>Engines</h2><p>Hold the pedal, let go, hold it again. Big motors spit when you lift off.</p><div class="row" id="motors"></div><div class="row" style="margin-top:8px"><button id="rev">Hold the pedal</button><button id="pass">Let it drive past</button></div></section><div id="groups"></div>
<details><summary>Everything else</summary><div class="row" id="rest"></div></details><footer></footer></main>`;
const $ = <E extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as E, title = (s: string) => s[0].toUpperCase() + s.slice(1);

/** the groups of buttons: a heading, a line about it, and [label, what it plays]. A trailing * is a loop that stays on until it is pressed again */
const GROUPS: [string, string, [string, string][]][] = [
  ['Breaking walls', 'What a blow, a shot and a fall sound like, by material.', [['Wood, a blow', 'wreck.wood.hit'], ['Wood breaks', 'wreck.wood.break'], ['Plaster breaks', 'wreck.plaster.break'], ['Shot into brick', 'wreck.brick.shot'], ['Brick breaks', 'wreck.brick.break'], ['Concrete breaks', 'wreck.concrete.break'], ['Metal, a blow', 'wreck.metal.hit'], ['Metal tears', 'wreck.metal.break'], ['Timber creaks', 'wreck.creak.wood'], ['Masonry groans', 'wreck.creak.stone'], ['A roof falls', 'wreck.fall.small'], ['A house falls', 'wreck.fall'], ['Rubble settles', 'wreck.settle']]],
  ['Explosions', 'The place answers: set one off in the street, then again in the cellar.', [['Small', 'blast.small'], ['Blast', 'blast'], ['Car', 'blast.car'], ['Huge', 'blast.huge'], ['Far away', 'blast.far'], ['Only the bass', 'blast.chest'], ['Falling debris', 'blast.debris'], ['Fire bursts out', 'fire.burst'], ['Crash', 'car.crash'], ['Thunder', 'thunder'], ['Lightning strikes', 'thunder.strike'], ['Thunder far away', 'thunder.roll'], ['A window rattles', 'rattle.window'], ['In a tunnel', 'tail.tunnel']]],
  ['Guns', '', [['Pistol', 'pistol'], ['Shotgun', 'shotgun'], ['Rifle', 'rifle'], ['Shots far away', 'gun.far'], ['Reload', 'reload']]],
  ['Footsteps', 'Six steps on each kind of ground.', ['road', 'stone', 'wood', 'tile', 'carpet', 'metal', 'grate', 'grass', 'dirt', 'brush', 'leaves', 'gravel', 'sand', 'snow', 'ice', 'mud', 'water', 'glass'].map((k) => [title(k), 'step.' + k])],
  ['Birds', '', [['Robin', 'bird.robin'], ['Blackbird', 'bird.blackbird'], ['Wren', 'bird.wren'], ['Tit', 'bird.tit'], ['Finch', 'bird.finch'], ['Sparrows', 'bird.sparrow'], ['Nightingale', 'bird.nightingale'], ['Dove', 'bird.dove'], ['Cuckoo', 'bird.cuckoo'], ['Woodpecker', 'bird.woodpecker'], ['Hawk', 'bird.hawk'], ['Raven', 'bird.raven'], ['Crow', 'animal.crow'], ['Gulls', 'bird.gull'], ['Duck', 'bird.duck'], ['Geese overhead', 'bird.geese'], ['Rooster', 'bird.rooster'], ['Tawny owl', 'bird.owl'], ['Barn owl', 'bird.owl.barn'], ['Flock takes off', 'bird.flush'], ['Dawn chorus', 'dawn*']]],
  ['Animals', '', [['Howls far away', 'animal.howl'], ['Wolf', 'animal.wolf'], ['Bear', 'animal.bear'], ['Fox', 'animal.fox'], ['Boar', 'animal.boar'], ['Deer', 'animal.deer'], ['Dog', 'dog.bark'], ['Dogs far away', 'far.dogs'], ['Cat', 'animal.cat'], ['Cow', 'animal.cow'], ['Sheep', 'animal.sheep'], ['Horse', 'animal.horse'], ['Squirrel', 'animal.squirrel'], ['Rat', 'animal.rat'], ['Bat', 'bat'], ['Frog', 'frog'], ['Fly', 'fly'], ['Frogs at night', 'frogs*'], ['Insects', 'insects*'], ['Crickets', 'crickets*']]],
  ['Weather and water', '', [['Rain', 'rain*'], ['Rain on leaves', 'rain.leaves*'], ['Rain on a roof', 'rain.roof*'], ['Rain on tin', 'rain.tin*'], ['Rain on glass', 'rain.glass*'], ['Rain on a pond', 'rain.water*'], ['After the rain', 'drips*'], ['Wind', 'wind*'], ['Leaves', 'leaves*'], ['A gust', 'gust'], ['A branch', 'branch'], ['River', 'river*'], ['Small waves', 'shore*'], ['A fish jumps', 'fish']]],
  ['Rooms and cellars', '', [['House creaks', 'house.creak'], ['Pipes', 'house.pipe'], ['Clock', 'house.clock'], ['Fridge', 'hum.fridge*'], ['Draft', 'draft*'], ['Cellar air', 'bed.cellar*'], ['Drop of water', 'drop'], ['The ground groans', 'deep.groan'], ['Door opens', 'door.open'], ['Door breaks', 'door.bash'], ['Glass', 'glass']]],
  ['Far away', '', [['Siren', 'far.siren'], ['Helicopter', 'far.helicopter'], ['Train', 'far.train'], ['Plane', 'far.plane'], ['Traffic', 'far.traffic']]],
];
const playing = new Set<string>(), shown = new Set(GROUPS.flatMap((q) => q[2].map((r) => r[1].replace('*', ''))));
function press(name: string, b?: HTMLElement) {
  mix.start(); if (name.endsWith('*')) { const n = name.slice(0, -1), start = !playing.has(n); start ? playing.add(n) : playing.delete(n); mix.loop('board.' + n, n, start ? { vol: 1 } : null); b?.setAttribute('aria-pressed', String(start)); return; }
  if (name.startsWith('step.')) for (let i = 0; i < 6; i++) setTimeout(() => { mix.play(name, { vol: 1.3 }); mix.play('step.gear', { vol: 0.8, part: true }); }, i * 440); else sound.play(name);
}
const button = (label: string, name: string) => { const b = document.createElement('button'); b.textContent = label; if (name.endsWith('*')) b.setAttribute('aria-pressed', 'false'); b.onclick = () => press(name, b); return b; };
for (const [head, note, list] of GROUPS) { const s = document.createElement('section'), h = document.createElement('h2'), r = document.createElement('div'); h.textContent = head; r.className = 'row'; r.append(...list.map(([l, n]) => button(l, n))); s.append(h); if (note) { const q = document.createElement('p'); q.textContent = note; s.append(q); } s.append(r); $('groups').append(s); }
$('rest').append(...sound.names().filter((n) => !shown.has(n) && !/^(engine|tail|ui|bed)\./.test(n)).sort().map((n) => button(title(n.replace(/\./g, ' ')), n + (mix.def(n)?.loop ? '*' : ''))));

// ---------- engines
let motor = 'muscle', pedal = false, revs = 0, idle = 0; const MODEL: Record<string, string> = { wagon: 'wagon', muscle: 'muscle', truck: 'pickup', bus: 'bus', cruiser: 'cruiser', dirt: 'dirtbike' }, NAMES: Record<string, string> = { wagon: 'Family car', muscle: 'Muscle car', truck: 'Truck', cruiser: 'Cruiser', dirt: 'Dirt bike', bus: 'Bus', electric: 'Electric' };
$('motors').append(...Object.keys(MOTORS).map((m) => { const b = document.createElement('button'); b.textContent = NAMES[m] || m; b.dataset.m = m; b.setAttribute('aria-pressed', String(m === motor)); b.onclick = () => { motor = m; idle = 4; for (const c of $('motors').children) c.setAttribute('aria-pressed', String((c as HTMLElement).dataset.m === m)); $<HTMLButtonElement>('pass').disabled = !MODEL[m]; }; return b; }));
const push = (v: boolean) => (e: Event) => { if ((e as KeyboardEvent).key && !/^( |Enter)$/.test((e as KeyboardEvent).key)) return; if (v) e.preventDefault(); pedal = v; mix.start(); }; for (const e of ['pointerdown', 'keydown']) $('rev').addEventListener(e, push(true)); for (const e of ['pointerup', 'pointercancel', 'pointerleave', 'keyup', 'blur']) $('rev').addEventListener(e, push(false));
let cn = 0; const send = (m: string) => { const up = Math.random() < 0.5; cars.push({ uid: m + '-' + cn++, model: m, x: up ? 23 : 21, y: up ? H + 45 : -45, a: up ? -1 : 1, s: { u: KIND[m].top, throttle: 0.6, rpm: 0.5 } }); }; $('pass').onclick = () => { mix.start(); go(22, 9, true); send(MODEL[motor] || 'wagon'); };

// ---------- walking
let way: [number, number][] = [], ph = 0, tool = 'walk', nextCar = 6; const keys = new Set<string>();
const TOOLS: [string, string][] = [['walk', 'Walk'], ['blast', 'Blast'], ['pistol', 'Shot'], ['dog.bark', 'Dog'], ['glass', 'Glass'], ['door', 'Open and close doors']];
$('tools').append(...TOOLS.map(([k, l]) => { const b = document.createElement('button'); b.textContent = l; b.setAttribute('aria-pressed', String(k === tool)); b.onclick = () => { tool = k; [...$('tools').children].forEach((c, i) => c.setAttribute('aria-pressed', String(TOOLS[i][0] === k))); }; return b; }));
const shutEdge = (e: number) => e === Edge.Wall || e === Edge.Window;
function go(tx: number, ty: number, jump = false) {
  tx = Math.floor(tx); ty = Math.floor(ty); if (solid(tx, ty)) return; if (jump) { if (zoneOf(p.x, p.y) !== zoneOf(tx, ty)) { p.x = tx + 0.5; p.y = ty + 0.5; } way = []; return; }
  const from = new Map<number, number>(), k = (x: number, y: number) => y * W + x, s = k(Math.floor(p.x), Math.floor(p.y)), q = [s], end = k(tx, ty); from.set(s, -1);
  for (let h = 0; h < q.length && !from.has(end); h++) { const c = q[h], x = c % W, y = (c / W) | 0; for (const [a, b, e] of [[x + 1, y, edge(x + 1, y, 'w')], [x - 1, y, edge(x, y, 'w')], [x, y + 1, edge(x, y + 1, 'n')], [x, y - 1, edge(x, y, 'n')]]) if (a >= 0 && b >= 0 && a < W && b < H && !shutEdge(e) && !solid(a, b) && !from.has(k(a, b))) { from.set(k(a, b), c); q.push(k(a, b)); } for (let i = 0; i < 2; i++) if (c === k(...STAIRS[i])) { const o = k(...STAIRS[1 - i]); if (!from.has(o)) { from.set(o, c); q.push(o); } } }
  if (!from.has(end)) return; way = []; for (let c = end; c !== s && c >= 0; c = from.get(c)!) way.unshift([(c % W) + 0.5, ((c / W) | 0) + 0.5]);
}
const swing = (d: any, open = !d.open) => { if (d.open === open) return; d.open = open; g.bus.emit('door', { x: d.x + (d.d === 'n' ? 0.5 : 0), y: d.y + (d.d === 'w' ? 0.5 : 0), open }); };
function move(dt: number) {
  const dx = +(keys.has('ArrowRight') || keys.has('KeyD')) - +(keys.has('ArrowLeft') || keys.has('KeyA')), dy = +(keys.has('ArrowDown') || keys.has('KeyS')) - +(keys.has('ArrowUp') || keys.has('KeyW')); if ((dx || dy) && !way.length) { const x = Math.floor(p.x) + dx, y = Math.floor(p.y) + (dx ? 0 : dy); go(x, y); if (way.length > 1) way = []; }
  if (!way.length) return; const [x, y] = way[0], d = Math.hypot(x - p.x, y - p.y), run = way.length > 14, sp = (run ? 5.2 : 3) * dt;
  if (d > 1.5) { p.x = x; p.y = y; way.shift(); return; } for (const o of doors) if (Math.hypot(o.x + (o.d === 'n' ? 0.5 : 0) - x, o.y + (o.d === 'w' ? 0.5 : 0) - y) < 0.7 && !o.open) swing(o, true);
  if (d <= sp) { p.x = x; p.y = y; way.shift(); } else { p.x += ((x - p.x) / d) * sp; p.y += ((y - p.y) / d) * sp; } if ((ph += sp) > (run ? 1.5 : 1.15)) { ph = 0; g.bus.emit('step', { mat: floorAt(p.x, p.y), x: p.x, y: p.y, run }); }
}
addEventListener('keydown', (e) => { if (/^(Arrow|Key[WASD]$)/.test(e.code) && !(e.target as HTMLElement).matches('input')) { keys.add(e.code); e.preventDefault(); } }); addEventListener('keyup', (e) => keys.delete(e.code)); addEventListener('blur', () => keys.clear());

// ---------- the picture
const cv = $<HTMLCanvasElement>('map'), S = 24, c = cv.getContext('2d')!; cv.width = W * S; cv.height = H * S;
const COL: Record<string, string> = { grass: '#5d7a4a', leaflitter: '#4d6340', water: '#3f7f94', gravel: '#a0988a', asphalt: '#4c4858', sidewalk: '#8a8494', carpet: '#8c4f5c', planks: '#a87d52', tile: '#cfd3cc', concrete: '#77727c', stone: '#5a5262', '': '#1f1523' };
cv.addEventListener('pointerdown', (e) => { const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H; mix.start(); if (tool === 'walk') go(x, y); else if (tool === 'door') { const near = (d: any) => Math.hypot(d.x + (d.d === 'n' ? 0.5 : 0) - x, d.y + (d.d === 'w' ? 0.5 : 0) - y), d = [...doors].sort((a, b) => near(a) - near(b))[0]; if (near(d) < 2) swing(d); } else { sound.play(tool, { x, y }); pops.push({ x, y, t: 0, r: tool === 'blast' ? 5 : 1.6 }); } });
let pops: { x: number; y: number; t: number; r: number }[] = [];
function paint() {
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const m = floorAt(x + 0.5, y + 0.5); c.fillStyle = COL[m] || '#777'; c.fillRect(x * S, y * S, S, S); if (m && (x * 7 + y * 13) % 5 === 0) { c.fillStyle = 'rgba(0,0,0,.07)'; c.fillRect(x * S + 4, y * S + 6, 12, 5); } }
  c.fillStyle = '#d8c78a'; for (let y = 0; y < H; y += 2) c.fillRect(22 * S - 2, y * S + 6, 4, S);
  for (const t of trees) { c.fillStyle = '#2f4a35'; c.beginPath(); c.arc(t.x * S, t.y * S, S * 0.72, 0, 7); c.fill(); c.fillStyle = '#45694a'; c.beginPath(); c.arc(t.x * S - 4, t.y * S - 5, S * 0.42, 0, 7); c.fill(); }
  for (const r of ROOMS_SOUND) { c.fillStyle = '#2a1d2e'; c.fillRect(r.x * S - 9, r.y * S - 7, 18, 14); c.fillStyle = '#ff7657'; c.fillRect(r.x * S - 5, r.y * S - 3, 5, 6); }
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) for (const d of ['n', 'w'] as const) { const e = edge(x, y, d); if (!e || e === Edge.DoorOpen) continue; c.fillStyle = e === Edge.Wall ? '#f4e8d2' : e === Edge.Window ? '#8fd0dc' : '#ff7657'; if (d === 'n') c.fillRect(x * S - 2, y * S - 2, S + 4, 5); else c.fillRect(x * S - 2, y * S - 2, 5, S + 4); }
  for (const d of doors) if (d.open) { c.fillStyle = '#ff7657'; if (d.d === 'n') c.fillRect(d.x * S - 2, d.y * S, 5, S); else c.fillRect(d.x * S, d.y * S - 2, S, 5); }
  c.fillStyle = '#2a1d2e'; for (const [x, y] of STAIRS) for (let i = 0; i < 4; i++) c.fillRect(x * S + 3, y * S + 3 + i * 5, S - 6, 2);
  for (const v of cars) { c.fillStyle = v.model === 'bus' ? '#d9a441' : v.model === 'muscle' ? '#c9412f' : '#7fa3b8'; const l = KIND[v.model].kind === 'moto' ? 2 : v.model === 'bus' ? 7 : 4, w = l < 3 ? 0.6 : 1.5; c.fillRect((v.x - w / 2) * S, (v.y - l / 2) * S, w * S, l * S); c.fillStyle = 'rgba(31,21,35,.55)'; c.fillRect((v.x - w / 2 + 0.2) * S, (v.y - l / 4) * S, (w - 0.4) * S, (l / 2) * S); }
  const n = g.night * 0.5 + weather.rain * 0.12; if (n > 0.01) { c.fillStyle = `rgba(24,14,48,${n})`; c.fillRect(0, 0, W * S, H * S); }
  const small = cv.clientWidth < 700, px = small ? Math.round((12.5 * W * S) / Math.max(300, cv.clientWidth)) : 26; c.font = px + 'px Jersey, monospace'; c.textAlign = 'center'; for (const [s, x, y] of [['Woods', 7, 1.4], ['Field', 13.6, 14.2], ['Pond', 6.5, 19.6], ['Street', 22, 1.4], ['Living room', 30, 2.8], ['Bathroom', 37.6, 2.8], [small ? '' : 'Closet', 39.4, 7.2], [small ? '' : 'Radio', 28.5, 6], [small ? '' : 'Generator', 45, 21.5], ['Hallway', 32, 11.8], ['Warehouse', 33.5, 16.8], ['Cellar', 46, 2.8]] as const) { c.lineWidth = 6; c.strokeStyle = 'rgba(31,21,35,.8)'; c.strokeText(s, x * S, y * S); c.fillStyle = '#f4e8d2'; c.fillText(s, x * S, y * S); }
  for (const o of pops) { c.strokeStyle = `rgba(255,118,87,${1 - o.t})`; c.lineWidth = 5; c.beginPath(); c.arc(o.x * S, o.y * S, o.r * S * Math.sqrt(o.t), 0, 7); c.stroke(); }
  c.fillStyle = 'rgba(31,21,35,.45)'; c.beginPath(); c.ellipse(p.x * S, p.y * S + 9, 11, 5, 0, 0, 7); c.fill(); c.fillStyle = '#ff7657'; c.fillRect(p.x * S - 7, p.y * S - 10, 14, 18); c.fillStyle = '#f4e8d2'; c.fillRect(p.x * S - 6, p.y * S - 23, 12, 12);
}
const ROOMS_SOUND = [{ x: 28.5, y: 4.5, name: 'radio.voice' }, { x: 45, y: 20, name: 'generator' }];

// ---------- dials and the clock
const dial = (id: string, v: number, f: (v: number) => void) => { const e = $<HTMLInputElement>(id); e.value = String(v); e.oninput = () => f(+e.value); f(v); }, clock = (h: number) => `${Math.floor(h) % 24}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
dial('hour', 6.2, (v) => { g.hour = v % 24; g.night = Math.max(0, Math.min(1, Math.max(5.6 - v, v - 19.4) / 1.4 + 0.3)); $('hourOut').textContent = clock(v); });
dial('rain', 0, (v) => { weather.rain = v; if (v > 0.05) weather.storm = v > 0.8 ? 0.7 : 0; }); dial('wind', 0.6, (v) => (weather.wind = v)); dial('snow', 0, (v) => { weather.snow = v; weather.cold = 0.25 + v * 0.7; g.atmos.lying.snow = v; });
$('vol').oninput = () => mix.volume('master', +$<HTMLInputElement>('vol').value); $('bass').oninput = () => mix.volume('bass', +$<HTMLInputElement>('bass').value); mix.volume('master', 0.85);
$('go').onclick = () => { mix.start(); }; const heard: { n: string; t: number }[] = [];
mix.onPlay = (n) => { if (/^(step|bed|wind$|engine\.roll|leaves|heart)/.test(n)) return; const o = heard.find((q) => q.n === n); if (o) o.t = 0; else heard.unshift({ n, t: 0 }); if (heard.length > 5) heard.pop(); };
const SAY: Record<string, string> = { street: 'street', alley: 'between walls', forest: 'woods', open: 'open field', room: 'room', soft: 'soft room', tiled: 'tiled room', closet: 'closet', big: 'big room', cellar: 'cellar', cave: 'big cellar', metal: 'warehouse', hall: 'hall', corridor: 'corridor', tunnel: 'tunnel' };
let last = performance.now(), lightning = 9;
function tick(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now; g.t += dt; g.dt = dt; move(dt); weather.wet += ((weather.rain > 0.05 ? 1 : 0) - weather.wet) * dt * (weather.rain > 0.05 ? 0.5 : 0.02);
  if ((nextCar -= dt) < 0) { nextCar = 9 + Math.random() * 14; if (cars.length < 3) send(Object.keys(KIND)[Math.floor(Math.random() * 6)]); } for (const v of cars) v.y += v.a * v.s.u * dt; for (let i = cars.length - 1; i >= 0; i--) if (Math.abs(cars[i].y - H / 2) > H / 2 + 60) cars.splice(i, 1);
  if (weather.storm && (lightning -= dt) < 0) { lightning = 8 + Math.random() * 14; const a = Math.random() * 6.283, d = 300 + Math.random() * 1500; g.bus.emit('lightning', { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, dist: d }); }
  revs += ((pedal ? 1 : 0) - revs) * (1 - Math.exp(-dt / (pedal ? 0.75 : 0.4))); if (pedal) idle = 3; else idle -= dt; sound.loop('board.engine', 'engine.car', idle > 0 || revs > 0.04 ? { vol: 0.95, pitch: 0.55 + revs * 1.15, car: { motor } } as any : null);
  if (mix.ready) { for (const r of ROOMS_SOUND) sound.loop('at.' + r.name, r.name, world.level ? null : { x: r.x, y: r.y, vol: 1.2 }); } sound.update(dt, g); soundModule.update!(g, dt); for (const o of pops) o.t += dt * 1.6; pops = pops.filter((o) => o.t < 1); for (const h of heard) h.t += dt; while (heard.length && heard[heard.length - 1].t > 5) heard.pop();
  if (mix.ready) { $('go').textContent = mix.ctx.state === 'running' ? 'Sound is on' : 'Turn the sound on'; const e = sound.scene.space; $('now').textContent = `Echo: ${SAY[e] || (e in SPACES ? e : '')}. ${heard.length ? 'You hear: ' + [...new Set(heard.map((h) => (wordFor(WORDS, h.n) || [h.n.replace(/\./g, ' ')])[0].toLowerCase()))].join(', ') : ''}`; } paint();
}
Object.assign(window as any, { g, mix, sound, go, ready: true, step: (n: number, dt = 1 / 60) => { for (let i = 0; i < n; i++) tick(last + dt * 1000); } });
const run = (t: number) => { if (!(window as any).manual) tick(t); requestAnimationFrame(run); }; requestAnimationFrame(run); paint(); document.fonts.ready.then(paint);
