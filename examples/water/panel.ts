// The panel of the example: which water, what time, what weather, and old against new.
import { LOOKS } from '../../src/water/looks';
import { PLACES } from './map';

const STYLE = `
#wp{position:fixed;left:16px;bottom:16px;width:326px;max-height:calc(100vh - 32px);overflow:auto;box-sizing:border-box;padding:14px 16px 16px;background:#12161df0;color:#efe8d6;font:14px/1.4 system-ui,sans-serif;border:1px solid #3b4454;border-radius:4px;z-index:50;user-select:none}
#wp h1{font-size:17px;margin:0 0 2px}#wp p{margin:0 0 10px;color:#a7b0be}#wp .g{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;margin:0 0 12px}
#wp button{font:inherit;color:inherit;background:#222a36;border:1px solid #3b4454;border-radius:3px;padding:7px 4px;cursor:pointer;min-height:36px}#wp button:hover{background:#2d3747}#wp button.on{background:#e7b65a;color:#17120a;border-color:#e7b65a}
#wp button:focus-visible,#wp input:focus-visible{outline:2px solid #8fd6ea;outline-offset:2px}#wp .two{grid-template-columns:1fr 1fr}#wp .two button{min-height:42px;font-weight:600}
#wp label{display:flex;justify-content:space-between;margin:8px 0 2px}#wp output{color:#e7b65a;font-variant-numeric:tabular-nums}#wp input[type=range]{width:100%;accent-color:#e7b65a;margin:0 0 4px}
#wp .play{display:flex;gap:6px;margin:4px 0 6px}#wp .play button{flex:1}#wp .ms{margin:10px 0 0;font-variant-numeric:tabular-nums}#wp.shut>:not(.top){display:none}#wp .top{display:flex;justify-content:space-between;align-items:start;gap:8px}#wp .top button{min-width:64px}`;
const make = (tag: string, text = '', cls = '') => { const e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e as any; };
const clock = (h: number) => `${String(Math.floor(h) % 24).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;

export function panel() {
  if (document.getElementById('wp')) return; const w = window as any, g = () => w.g, css = make('style', STYLE), box = make('div'); box.id = 'wp'; document.head.append(css);
  for (const e of ['mousedown', 'mouseup', 'click', 'wheel', 'pointerdown', 'keydown']) box.addEventListener(e, (ev: Event) => ev.stopPropagation());
  const S = { rain: 0, wind: 0.45, fog: 0, cover: 0.15, ice: 0 }; let run = false, kind = 'lake';
  const weather = () => { g().flags.weather = { ...S, storm: 0 }; };
  const top = make('div', '', 'top'), head = make('div'), shut = make('button', 'Hide'); head.append(make('h1', 'Water, old and new'), make('p', 'Walk with W A S D. Walk in to swim, E gets into a boat.')); shut.onclick = () => { shut.textContent = box.classList.toggle('shut') ? 'Show' : 'Hide'; }; top.append(head, shut);
  // old and new
  const two = make('div', '', 'g two'), old = make('button', 'Old water'), neu = make('button', 'New water'), show = (o: boolean) => { w.gfx.water.force = o ? 1 : 0; if (!o && w.gfx.water.level < 2) w.gfx.water.force = 2; old.classList.toggle('on', o); neu.classList.toggle('on', !o); }; old.onclick = () => show(true); neu.onclick = () => show(false); two.append(old, neu);
  // places
  const grid = make('div', '', 'g'), btns: Record<string, any> = {}, hour = make('input'), hourOut = make('output'); const setHour = (h: number) => { g().hour = h; hour.value = String(h); hourOut.textContent = clock(h); };
  const go = (id: string) => { const q = PLACES[id], G = g(), p = G.player; kind = id; w.lake.leave(); p.vehicle = null; if (G.world.level !== (q.level || 0)) G.floors.go(q.level || 0, q.x, q.y); p.x = q.x; p.y = q.y; p.vx = p.vy = 0; G.cam.x = q.x; G.cam.y = q.y; G.world.focus(q.x, q.y, true); setHour(q.hour); for (const k in btns) btns[k].classList.toggle('on', k === id); };
  for (const id in PLACES) { const b = (btns[id] = make('button', PLACES[id].name)); b.onclick = () => go(id); grid.append(b); }
  // time and weather
  const slide = (name: string, min: number, max: number, step: number, val: number, say: (v: number) => string, set: (v: number) => void, i = make('input'), out = make('output')) => { const l = make('label'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = String(val); i.setAttribute('aria-label', name); out.textContent = say(val); i.oninput = () => { out.textContent = say(+i.value); set(+i.value); }; l.append(make('span', name), out); return [l, i]; };
  const pct = (v: number) => (v ? Math.round(v * 100) + '%' : 'none'), play = make('div', '', 'play'), pb = make('button', 'Let the day run'), sp = make('button', 'Throw a stone');
  pb.onclick = () => { run = !run; pb.classList.toggle('on', run); }; sp.onclick = () => { const G = g(), p = G.player, a = Math.atan2(G.aimY - p.y, G.aimX - p.x) || 0; for (let d = 2; d < 9; d += 0.5) { const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d, f = G.waters; if (f) { const o = ((Math.floor(y) - f.y0) * f.n + Math.floor(x) - f.x0) * 4; if (f.field[o + 1] > 0.1) return G.bus.emit('splash', { x, y, z: f.field[o], k: 0.7, kind: kind === 'canal' ? 'river' : kind }); } } }; play.append(pb, sp);
  const ms = make('p', '', 'ms');
  box.append(top, two, grid, ...slide('Time of day', 0, 23.95, 0.05, 12, clock, setHour, hour, hourOut), play, ...slide('Rain', 0, 1, 0.05, S.rain, pct, (v) => { S.rain = v; S.cover = Math.max(0.15, v); weather(); }), ...slide('Wind', 0, 1.6, 0.05, S.wind, pct, (v) => { S.wind = v; weather(); }), ...slide('Ice', 0, 1, 0.05, 0, pct, (v) => { S.ice = v; weather(); }), ms); document.body.append(box);
  const U = w.ui, all = U.draw; U.draw = (c: any, W: number, H: number, t: number) => { c.clearRect(0, 0, W, H); if (U.screen) all.call(U, c, W, H, t); }; // nothing over the picture but menus
  w.gfx.timing = true; g().flags.freezeClock = true; weather(); show(false); go('lake');
  let was = performance.now(), told = 0; const tick = (t: number) => { const dt = Math.min(0.1, (t - was) / 1000); was = t; if (run) setHour((g().hour + dt * 0.8) % 24); if (t - told > 500) { told = t; const m = w.gfx.ms, l = w.gfx.water.level; ms.textContent = `${LOOKS[kind === 'canal' ? 'river' : kind === 'street' ? 'flood' : kind]?.name || ''}, drawn at ${['Plain', 'Medium', 'High', 'Full'][l - 1]}` + (m.water && l > 1 ? `, ${m.water.toFixed(2)} ms on your graphics card` : ''); } requestAnimationFrame(tick); }; requestAnimationFrame(tick);
  Object.assign(w, { wgo: go, wshow: show, WS: S, wweather: weather });
}
