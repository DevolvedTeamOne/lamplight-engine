// A year in the woods, with an axe: npm run build -- examples/nature makes dist/nature.html. The map is the one of examples/forest.
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { nature } from '../../modules/nature/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { water } from '../../modules/water/index';
import { boot } from '../../src/boot';
import { SPOTS, land } from '../forest/map';

const DAYS = 24, green = nature({ regrow: 6, wild: (x, y) => (Math.hypot(x - SPOTS.village[1] - 26, y - SPOTS.village[2]) < 22 ? 0.9 : 0) });
atmos.climate = { year: DAYS, start: 0.5, cold: [-0.8, 0.8] };
boot({ land, sound, skills: web, atmosphere: atmos, prepare: (g) => { g.breaking = {}; }, saveKey: 'retro-engine-nature', mods: [skills, water(), green, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running', backdrop: { x: SPOTS.wood[1], y: SPOTS.wood[2], hour: 17.5 } });

const w = window as any, css = document.createElement('style'), box = document.createElement('div');
css.textContent = `#nat{position:fixed;right:14px;top:14px;width:224px;padding:12px;background:#10161cee;color:#e6e2d6;font:13px/1.35 ui-monospace,monospace;border:2px solid #4a6046;cursor:default;max-height:calc(100vh - 56px);overflow:auto}
#nat b{display:flex;justify-content:space-between;margin:10px 0 5px;color:#b8cf92;font-weight:600}#nat b:first-child{margin-top:0}#nat b span{color:#e6e2d6;font-weight:400}#nat button{display:block;width:100%;margin:0 0 5px;padding:6px 9px;text-align:left;font:inherit;color:inherit;background:#26332a;border:1px solid #4a6046;cursor:pointer}#nat .g{display:grid;grid-template-columns:1fr 1fr;gap:5px;margin-bottom:5px}#nat .g button{margin:0}
#nat button:hover,#nat button:focus-visible{background:#3a4f3c}#nat button[aria-pressed=true]{background:#6c8a3f;color:#fff}#nat input{width:100%;accent-color:#d8a83c}#nat small{display:block;margin-top:9px;color:#a9b0a0}`;
box.id = 'nat';
const head = (t: string) => { const b = document.createElement('b'), s = document.createElement('span'); b.append(t, s); box.append(b); return s; }, grid = () => { const d = document.createElement('div'); d.className = 'g'; box.append(d); return d; };
const button = (label: string, to: HTMLElement, go: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { go(b); b.blur(); }); to.append(b); return b; };
const range = (label: string, max: number, step: number, set: (v: number) => void) => { const i = document.createElement('input'); i.type = 'range'; i.min = '0'; i.max = String(max); i.step = String(step); i.setAttribute('aria-label', label); i.addEventListener('input', () => set(+i.value)); i.addEventListener('change', () => i.blur()); box.append(i); return i; };

/** moves the calendar, so weather, leaves, crops and animals all go along */
const month = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
let running = false; const turn = (s: number) => { const g = w.g, now = atmos.season; atmos.climate.start = (atmos.climate.start! + s - now + 2) % 1; if (Math.abs(((s - now + 1.5) % 1) - 0.5) > 0.06) atmos.w.lay = s < 0.1 || s > 0.94 ? 0.75 : 0; };
const when = head('Time of year'), slider = range('Time of year', 0.999, 0.002, turn), g1 = grid();
for (const [t, s] of [['Spring', 0.225], ['Summer', 0.5], ['Autumn', 0.765], ['Winter', 0.98]] as [string, number][]) button(t, g1, () => { turn(s); atmos.front(t === 'Winter' ? 'rain' : 'clear', t === 'Winter' ? 150 : 600); });
const run = button('Let the year run by', box, () => { running = !running; run.setAttribute('aria-pressed', String(running)); });
const clock = head('Time of day'), hour = range('Time of day', 23.9, 0.1, (v) => { w.g.hour = v; });
head('Try'); const near = () => { const g = w.g, p = g.player; return { g, p, x: p.x + Math.cos(p.a) * 3, y: p.y + Math.sin(p.a) * 3 }; };
button('Fell the nearest tree', box, () => { const { g, p } = near(), t = green.axe.standing(g, p.x, p.y, 14).sort((a: any, b: any) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (t) green.axe.fell(g, t, Math.atan2(t.y - p.y, t.x - p.x) + 0.25, 'player'); });
button('Zombies, please', box, () => { const { g, p } = near(); g.flags.noFoes = false; for (let i = 0; i < 4; i++) { const a = p.a + (i - 1.5) * 0.35; g.spawnFoe(p.x + Math.cos(a) * 11, p.y + Math.sin(a) * 11); } });
button('Set the grass on fire', box, () => { const { g, x, y } = near(); if (g.weather.rain > 0.2) atmos.front('clear', 300); g.weather.wet = Math.min(g.weather.wet, 0.2); g.fx.fire(x, y, 1.6, 12, 0.6, 'world'); });
button('A tree right here', box, () => { const { p } = near(); for (let r = 1.6; r < 5; r += 0.5) if (green.sow('maple', p.x + Math.cos(p.a) * r, p.y + Math.sin(p.a) * r)) break; });
button('Two days later', box, () => { w.g.day += 2; atmos.climate.start = (atmos.climate.start! - 2 / DAYS + 1) % 1; });
head('Go to'); const g2 = grid(), names: Record<string, string> = { wood: 'Forest', firs: 'Fir wood', meadow: 'Meadow', lake: 'Lake', village: 'Village', row: 'Every kind' };
const go = (k: string) => { let [, x, y] = SPOTS[k]; const g = w.g; g.world.focus(x, y, true); for (let i = 0; i < 40 && (g.world.indoor(x, y) || g.world.blocked(x, y, 0.4)); i++) y += 1; g.player.x = x; g.player.y = y; g.cam.x = x; g.cam.y = y; }; for (const k in names) button(names[k], g2, () => go(k));
const note = document.createElement('small'); note.textContent = 'WASD to walk, left click to swing the axe, hold it for a heavy blow. A lying trunk can be cut into wood. E picks fruit. B hides this box.'; box.append(note);
for (const e of ['pointerdown', 'mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(e, (q) => q.stopPropagation()); addEventListener('keydown', (e) => { if (e.code === 'KeyB') box.hidden = !box.hidden; });

const begin = () => {
  if (!w.ready) { setTimeout(begin, 50); return; } if (!w.manual) { document.head.append(css); document.body.append(box); } w.skipScenes = true; w.api.newGame(); const g = w.g; g.flags.noFoes = g.flags.safe = true; g.hour = 15.5; g.player.weps[0] = g.player.weapon = w.makeWeapon(w.rng, { base: 'axe', mk: 1 }); go('wood'); turn(0.76); atmos.front('clear', 600);
  let last = performance.now(); setInterval(() => { const g = w.g, t = performance.now(), dt = Math.min(0.5, (t - last) / 1000); last = t; if (running && !g.ui.screen) atmos.climate.start = (atmos.climate.start! + dt / 60) % 1; const s = atmos.season; if (document.activeElement !== slider) slider.value = String(s); when.textContent = month[Math.floor(((s + 0.97) % 1) * 12)]; if (document.activeElement !== hour) hour.value = String(g.hour); clock.textContent = `${String(Math.floor(g.hour)).padStart(2, '0')}:${String(Math.floor((g.hour % 1) * 60)).padStart(2, '0')}`; }, 100);
};
begin(); Object.assign(w, { green, atmos, wood: { go, turn, SPOTS } });
