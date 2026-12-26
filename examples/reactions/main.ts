// A yard to mix everything in: choose something on the right, hold the mouse button on the ground, see what it does with the rest.
//   node build.cjs examples/reactions     makes dist/reactions.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { reactions } from '../../modules/reactions/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import { boot } from '../../src/boot';
import type { Module } from '../../src/api';
import { hash } from '../../src/util';
import { ANIMALS } from '../../game/data';
import { land, spot } from './map';

const react = reactions(), w = window as any;
/** litres a second under the mouse */ const FLOW: Record<string, number> = { water: 14, fuel: 6, oil: 7, acid: 5, gas: 10, coolant: 9, foam: 9, ice: 10 };
const LOOKS = { skin: ['#e8b98f', '#a8704a', '#6d452e', '#f0c8a4'], hair: ['#2a1c16', '#6a3c1e', '#c9a05a', '#8d8d95'], top: ['#b5473a', '#3f7a6a', '#d0a030', '#4a5f9a'] };
let tool = 'fuel', down = false, timer = 0, count = 0, was: { x: number; y: number } | null = null;

const world = (): any => w.g;
function person(x: number, y: number) { const n = count++, pick = (l: string[], k: number) => l[Math.floor(hash(n, k, 7) * l.length)]; const o = world().spawnPerson({ pid: 'guest.' + n, look: { skin: pick(LOOKS.skin, 1), hair: pick(LOOKS.hair, 2), hairStyle: n % 2 ? 'long' : 'short', top: pick(LOOKS.top, 3), topKind: n % 3 ? 'tee' : 'jacket', legs: '#3a4256', shoes: '#241f22' }, x, y, hp: 90, hpMax: 90 }); o.mode = 'stand'; o.noLook = true; return o; }
/** one press of a tool, or a moment of holding it */
function use(k: string, x: number, y: number, dt: number, first: boolean) {
  const g = world(); if (FLOW[k]) { const n = FLOW[k] * dt; if (was) { const m = Math.ceil(Math.hypot(x - was.x, y - was.y) / 0.4); for (let i = 1; i <= m; i++) react.pour(k, was.x + ((x - was.x) * i) / m, was.y + ((y - was.y) * i) / m, Math.max(n / m, k === 'gas' ? 0.05 : 0.12), { by: 'player' }); if (!m) react.pour(k, x, y, n, { by: 'player' }); } else react.pour(k, x, y, n, { by: 'player' }); was = { x, y }; return; }
  if (k === 'fire') { if (!react.ignite(x, y, 'player') && first) g.fx.fire(x, y, 0.45, 5, 1, 'world'); return; } if (!first) return;
  if (k === 'wire') { const old = [...react.wires.values()].find((q) => Math.hypot(q.x - x, q.y - y) < 1); if (old) react.wire(old.id, 0, 0, { on: false }); else react.wire('mine.' + count++, x, y); }
  else if (k === 'bolt') { g.bus.emit('lightning', { x, y, dist: 0, near: true }); g.fx.flash(0.5); g.fx.shake(0.5); g.fx.fire(x, y, 0.6, 3, 1, 'world'); g.sound.play('blast', { x, y }); }
  else if (k === 'blast') g.blast(x, y, 3, 60, { kind: 'fire', status: { burn: 3 } }); else if (k === 'foe') { const d = g.spawnFoe(x, y); d.a = hash(count++, 1) * 6; } else if (k === 'person') person(x, y); else if (k === 'animal') g.spawnAnimal(['deer', 'dog', 'boar'].find((q) => ANIMALS[q]) || Object.keys(ANIMALS)[0], x, y);
}
const clean = () => { const g = world(); react.clear(); g.foes = []; g.animals = []; for (const o of [...g.people]) if (o.pid.startsWith('guest.')) g.removePerson(o.pid); g.fx.fires.length = 0; g.fx.clouds.length = 0; atmos.f?.smoke?.fill?.(0); };
/** the player gets a good seat */ const sit = (x: number, y: number) => { const p = world().player; p.x = x; p.y = y; p.vx = p.vy = 0; };
/** ready-made accidents */
const SCENES: [string, string, () => void][] = [
  ['Fuse', 'A trail of fuel to the drums', () => { const a = spot('trail'), b = spot('drums'); sit(a.x + 6, a.y + 3.5); for (let i = 0; i <= 40; i++) react.pour('fuel', a.x + ((b.x - a.x) * i) / 40, a.y + ((b.y - a.y) * i) / 40 + Math.sin(i * 0.5) * 0.8, 0.35); for (let i = 0; i < 5; i++) world().spawnFoe(b.x - 2 + i, b.y + 2); setTimeout(() => react.ignite(a.x, a.y), 900); }],
  ['Live pond', 'A wire falls into the water', () => { const p = spot('pond'); sit(p.x + 1, p.y - 7.5); for (let i = 0; i < 6; i++) { const a = i * 1.05; world().spawnFoe(p.x + Math.cos(a) * 6.6, p.y + Math.sin(a) * 5.6); } react.pour('water', p.x + 6, p.y - 2, 60); setTimeout(() => react.wire('pond', p.x + 5, p.y), 900); }],
  ['Gas leak', 'The hut fills up, then a spark', () => { const p = spot('hut'); sit(p.x + 9, p.y + 4); let n = 0; const t = setInterval(() => { react.pour('gas', p.x, p.y, 1.4); if (++n > 40) { clearInterval(t); react.wire('spark', p.x + 1, p.y + 1, { secs: 0.5 }); } }, 100); }],
  ['Grease fire', 'Water on burning oil', () => { const p = spot('start'); sit(p.x, p.y); react.pour('oil', p.x + 5, p.y - 3, 14); setTimeout(() => react.ignite(p.x + 5, p.y - 3), 1200); setTimeout(() => react.pour('water', p.x + 5, p.y - 3, 14), 4200); }],
  ['Ice rink', 'Foes run at you over ice', () => { const p = spot('start'); sit(p.x, p.y); react.pour('ice', p.x + 6, p.y, 60); for (let i = 0; i < 5; i++) { const d = world().spawnFoe(p.x + 11, p.y - 2 + i); d.st = 'chase'; d.aware = 1; d.lastT = world().t; } hunt(true); }],
  ['House fire', 'Wood, carpet and a match', () => { const p = spot('house'); sit(p.x - 1.4, p.y - 1.5); for (let i = 0; i < 3; i++) person(p.x - 3 + i * 3, p.y - 2.5 + i); react.pour('fuel', p.x - 3, p.y + 1, 4); setTimeout(() => react.ignite(p.x - 3, p.y + 1), 900); }],
];
let hunted = false; const hunt = (on: boolean) => { hunted = on; world().flags.safe = !on; box.querySelector<HTMLInputElement>('#hunt')!.checked = on; };

// ---------- the panel ----------
const box = document.createElement('div'), css = document.createElement('style'); box.id = 'mix';
css.textContent = `#mix{position:fixed;right:12px;top:52px;width:216px;max-height:calc(100vh - 64px);overflow:auto;padding:8px;background:#0f131dee;color:#e6e2d6;font:12px/1.3 ui-monospace,monospace;border:2px solid #46506a;cursor:default;user-select:none}
#mix[hidden]{display:none}#mix h2{margin:6px 0 3px;font:inherit;color:#a9b0c0}#mix h2:first-child{margin-top:0}#mix .g{display:grid;grid-template-columns:1fr 1fr;gap:3px}
#mix button{padding:4px 6px;text-align:left;font:inherit;color:inherit;background:#232b3d;border:1px solid #46506a;cursor:pointer}#mix button:hover,#mix button:focus-visible{background:#3a4663}#mix button.on{background:#f0a83c;color:#17130c;border-color:#ffd58a}
#mix i{display:inline-block;width:8px;height:8px;margin-right:6px;border:1px solid #0008}#mix label{display:block;margin-top:2px;cursor:pointer}#mix input{accent-color:#f0a83c;margin:0 6px 0 0}#mix p{margin:6px 0 0;color:#a9b0c0}`;
const head = (t: string) => { const h = document.createElement('h2'); h.textContent = t; box.append(h); const d = document.createElement('div'); d.className = 'g'; box.append(d); return d; }, tools = new Map<string, HTMLButtonElement>();
const button = (to: HTMLElement, text: string, go: () => void, col?: string, title = '') => { const b = document.createElement('button'); if (col) { const i = document.createElement('i'); i.style.background = col; b.append(i); } b.append(text); b.title = title; b.addEventListener('click', () => { go(); b.blur(); }); to.append(b); return b; };
const pick = (k: string) => { tool = k; for (const [n, b] of tools) b.classList.toggle('on', n === k); }, add = (to: HTMLElement, k: string, text: string, col?: string) => tools.set(k, button(to, text, () => pick(k), col));
let G = head('Hold the mouse button to pour'); for (const [k, t] of [['fuel', 'Fuel'], ['water', 'Water'], ['oil', 'Oil'], ['gas', 'Gas'], ['acid', 'Acid'], ['coolant', 'Coolant'], ['ice', 'Ice'], ['foam', 'Foam']]) add(G, k, t, react.book.list[react.book.at[k]].look.col[1]);
G = head('Click to set off'); add(G, 'fire', 'Fire', '#ff7a22'); add(G, 'wire', 'Live wire', '#8fdcff'); add(G, 'bolt', 'Lightning', '#f2fdff'); add(G, 'blast', 'Explosion', '#ffc04a');
G = head('Click to let in'); add(G, 'foe', 'Foe', '#7d9a5a'); add(G, 'person', 'Person', '#e8b98f'); add(G, 'animal', 'Animal', '#8a6238'); add(G, 'hands', 'Bare hands', '#46506a');
G = head('Accidents'); for (const [t, about, go] of SCENES) button(G, t, () => { clean(); go(); }, undefined, about);
G = head('The day'); const check = (id: string, t: string, go: (on: boolean) => void) => { const l = document.createElement('label'), i = document.createElement('input'); i.type = 'checkbox'; i.id = id; i.addEventListener('change', () => { go(i.checked); i.blur(); }); l.append(i, t); G.append(l); };
let rain = false, frost = false; (land as any).land = () => ({ cold: frost ? 0.8 : 0, ash: 0, misty: 0 }); check('rain', 'Rain', (on) => (rain = on)); check('frost', 'Frost', (on) => (frost = on)); check('night', 'Night', (on) => (world().hour = on ? 22.5 : 14)); check('hunt', 'Danger', (on) => hunt(on));
button(box, 'Put everything back', () => { w.api.newGame(); }).style.cssText = 'width:100%;margin-top:6px'; const note = document.createElement('p'); note.textContent = 'E lights fuel at your feet, O pours from a can. Danger: foes hunt you, and you can get hurt. B hides this box.'; box.append(note);
for (const e of ['pointerdown', 'mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(e, (q) => q.stopPropagation()); addEventListener('keydown', (e) => { if (e.code === 'KeyB') box.hidden = !box.hidden; });
// with a tool in hand the mouse button belongs to it, not to the bat
addEventListener('mousedown', (e) => { if (e.button || tool === 'hands' || !document.body.contains(box) || world()?.ui?.screen || (e.target as HTMLElement).tagName !== 'CANVAS') return; e.stopPropagation(); e.preventDefault(); (e.target as HTMLElement).focus(); down = true; was = null; timer = 0; const a = world().aim(); use(tool, a.x, a.y, 1 / 60, true); }, true);
addEventListener('mouseup', () => { down = false; was = null; }); addEventListener('blur', () => { down = false; });

const yard: Module = {
  id: 'proving',
  init(g) { g.flags.noFoes = g.flags.noHorde = 1; g.flags.freezeClock = true; g.hour = 14; g.flags.safe = !hunted; g.has('fuel') || g.give('fuel', 5); },
  update(g, dt) { const W = g.weather as any; W.wet = Math.max(0, Math.min(1, W.wet + (rain ? 0.12 : -0.08) * dt)); g.flags.weather = { rain: rain ? 0.8 : 0, fog: 0, wet: W.wet }; if (!hunted) g.player.hp = g.player.hpMax; if (down && !g.ui.screen) { timer += dt; const a = g.aim(); use(tool, a.x, a.y, dt, false); } },
};
boot({ land, sound, skills: web, vehicles, atmosphere: atmos, saveKey: 'retro-engine-reactions', prepare: (g) => { (g as any).breaking = {}; }, mods: [skills, react, vehicles, yard, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running', backdrop: { ...spot('start'), hour: 14 } });
Object.assign(w, { react, spot, scenes: Object.fromEntries(SCENES.map(([k, , f]) => [k, f])), use, person, clean });
const begin = () => { if (!w.ready) { setTimeout(begin, 50); return; } document.head.append(css); document.body.append(box); pick('fuel'); w.skipScenes = true; w.api.newGame(); }; begin();
