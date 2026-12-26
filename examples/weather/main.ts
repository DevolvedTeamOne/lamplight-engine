// The demo town with the sky under your thumb: npm run build -- examples/weather makes dist/weather.html.
import '../../game/main';
import { atmos } from '../../modules/atmosphere/index';

const NAMES: Record<string, string> = { clear: 'clear', haze: 'haze', grey: 'grey clouds', drizzle: 'drizzle', rain: 'rain', storm: 'a storm', fog: 'fog', dust: 'a dust storm', blizzard: 'a blizzard' };
const w = window as any, box = document.createElement('div'), line = document.createElement('p');
const css = document.createElement('style');
css.textContent = `#wx{position:fixed;right:14px;top:70px;width:204px;padding:12px;background:#0f131ddd;color:#e6e2d6;font:13px/1.35 ui-monospace,monospace;border:2px solid #46506a;cursor:default}
#wx p{margin:0 0 10px;min-height:2.7em}#wx button{display:block;width:100%;margin:0 0 6px;padding:7px 9px;text-align:left;font:inherit;color:inherit;background:#232b3d;border:1px solid #46506a;cursor:pointer}#wx button:hover,#wx button:focus-visible{background:#3a4663}
#wx label{display:block;margin-top:8px}#wx input{width:100%;margin:4px 0 0;accent-color:#f0a83c}#wx small{display:block;margin-top:10px;color:#a9b0c0}`;
box.id = 'wx'; box.append(line);
const button = (label: string, go: () => void) => { const b = document.createElement('button'); b.textContent = label; b.addEventListener('click', () => { atmos.snowRush = 1; go(); b.blur(); }); box.append(b); };
/** cold 0 is summer, .7 deep winter */
const cold = (c: number) => { atmos.climate = { cold: [c, c] }; };
const thaw = () => { if ((atmos.climate.cold?.[0] || 0) > 0.4) cold(0.1); };
button('Storm on its way', () => { thaw(); atmos.approach('storm', 24, 120); });
button('Rain now', () => { thaw(); atmos.front('rain', 120); });
button('Fog bank rolls in', () => atmos.front('fog', 150));
button('Winter, and snow', () => { cold(0.7); atmos.front('rain', 200); });
button('Blizzard', () => { cold(0.8); atmos.front('blizzard', 150); });
button('Bury it: snow, 30 times faster', () => { cold(0.7); atmos.front('rain', 600); atmos.snowRush = 30; });
button('Thaw', () => { cold(0.1); atmos.front('clear', 120); atmos.snowRush = 12; });
button('Dust storm', () => { cold(0); atmos.approach('dust', 10, 100); });
button('Clear up', () => atmos.front('clear', 150));
const label = document.createElement('label'), hour = document.createElement('input'); label.textContent = 'Time of day'; hour.type = 'range'; hour.min = '0'; hour.max = '23.9'; hour.step = '0.1'; hour.addEventListener('input', () => { w.g.hour = +hour.value; }); hour.addEventListener('change', () => hour.blur()); label.append(hour); box.append(label);
const note = document.createElement('small'); note.textContent = 'WASD to walk, Shift to run, E at the car to drive. B hides this box.'; box.append(note);
for (const e of ['pointerdown', 'mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(e, (q) => q.stopPropagation());
addEventListener('keydown', (e) => { if (e.code === 'KeyB') box.hidden = !box.hidden; });

const begin = () => {
  if (!w.ready) { setTimeout(begin, 50); return; } document.head.append(css); document.body.append(box); w.skipScenes = true; w.api.newGame(); const g = w.g; g.flags.noFoes = g.flags.safe = true; g.hour = 15.5; atmos.approach('storm', 40, 120);
  // something to bury, and to drive away in
  if (g.veh) { const p = g.player, s = g.world.slide(p.x + 6.5, p.y + 2.5, 1.3); g.veh.spawn('wagon', s.x, s.y, 0.9, true); }
  setInterval(() => { const n = atmos.forecast()[0], c = (atmos.climate.cold?.[0] || 0) > 0.5, say = (k: string) => (c && /rain|storm|drizzle/.test(k) ? 'snow' : NAMES[k] || k); if (document.activeElement !== hour) hour.value = String(w.g.hour); const cm = Math.round(atmos.snowDepth() * 100); line.textContent = `Now: ${say(atmos.w.k)}.` + (cm ? ` Snow: ${cm} cm.` : '') + (n ? ` Next: ${say(n.k)} in ${n.secs} s.` : ''); }, 300);
};
begin();
