// Every plant of the engine to walk among: npm run build -- examples/forest makes dist/forest.html.
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { boot } from '../../src/boot';
import { plant, plants, type PlantLook, type Tree } from '../../src/flora';
import { MB } from '../../src/mesh';
import { GROUND, T } from '../../src/tex';
import { hash, col, mix3 } from '../../src/util';
import { land, SPOTS, behind, KIND_ROW, ROW } from './map';

boot({ land, sound, skills: web, atmosphere: atmos, saveKey: 'retro-engine-forest', mods: [skills, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running', backdrop: { x: SPOTS.wood[1], y: SPOTS.wood[2], hour: 17.5 } });

const w = window as any; let old = false; plants.plain = (x, y) => old || behind(x, y);
// the four seasons in a few lines; modules/nature does this properly, day by day
const SEASONS: Record<string, { cold: number; look: (t: Tree) => PlantLook | undefined; ground?: object; /** what the grass between the tufts turns towards */ soil?: string; litter?: { k: number; cols: string[] | null } }> = {
  Spring: { cold: .15, look: (t) => ({ leaf: .85, tint: ['#9cc45a', .35], bloom: t.k === 'cherry' || t.k === 'apple' ? 1 : 0 }), soil: '#547a3a', ground: { bloom: .9, tint: ['#7fae4a', .3] } },
  Summer: { cold: 0, look: (t) => (t.k === 'cherry' ? { bloom: 0, fruit: ['#c8303a', .7] } : t.k === 'apple' ? { fruit: ['#d8482e', .7] } : undefined) },
  Autumn: { cold: .2, look: (t) => { if (/pine|fir|scots|palm|dead|reed|corn/.test(t.k)) return undefined; const h = hash(Math.round(t.x * 8), Math.round(t.y * 8), 5), c = ({ oak: ['#b8702c', '#a85a2a', '#c08a34'], maple: ['#d0432a', '#e0702c', '#d8952e'], birch: ['#e0b23a', '#d8a030', '#e6c04a'] } as any)[t.k] || ['#c98a34', '#b8782e', '#cfa240']; return { leaf: .62 + h * .3, tint: [c[Math.floor(h * 2.99)], .85], bloom: 0 }; }, soil: '#71683a', ground: { bloom: .05, tint: ['#a08a4a', .35] }, litter: { k: 4, cols: ['#c0702c', '#d09a38', '#a84a2a', '#8a5a34'] } },
  Winter: { cold: .8, look: (t) => (/pine|fir|scots|palm|dead/.test(t.k) ? undefined : { leaf: t.k === 'berry' ? .3 : 0, bloom: 0 }), soil: '#6d6650', ground: { h: .3, bloom: 0, tint: ['#8f8a6c', .5] }, litter: { k: 1, cols: ['#6a5444', '#5a4a42'] } },
};
const css = document.createElement('style'), box = document.createElement('div');
css.textContent = `#fl{position:fixed;right:14px;top:14px;width:212px;padding:12px;background:#10161cee;color:#e6e2d6;font:13px/1.35 ui-monospace,monospace;border:2px solid #4a6046;cursor:default;max-height:calc(100vh - 56px);overflow:auto}
#fl b{display:block;margin:10px 0 5px;color:#b8cf92;font-weight:600}#fl b:first-child{margin-top:0}#fl button{display:block;width:100%;margin:0 0 5px;padding:6px 9px;text-align:left;font:inherit;color:inherit;background:#26332a;border:1px solid #4a6046;cursor:pointer}#fl .g{display:grid;grid-template-columns:1fr 1fr;gap:5px}#fl .g button{margin:0}
#fl button:hover,#fl button:focus-visible{background:#3a4f3c}#fl button[aria-pressed=true]{background:#6c8a3f;color:#fff}#fl input{width:100%;accent-color:#d8a83c}#fl small{display:block;margin-top:9px;color:#a9b0a0}`;
box.id = 'fl'; const head = (t: string) => { const b = document.createElement('b'); b.textContent = t; box.append(b); return b; }, button = (label: string, to: HTMLElement, go: (b: HTMLButtonElement) => void) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { go(b); b.blur(); }); to.append(b); return b; };
const pick = (list: HTMLButtonElement[], b: HTMLButtonElement) => list.forEach((q) => q.setAttribute('aria-pressed', String(q === b))), again = () => w.g.world.fill(true);
const go = (k: string) => { const [, x, y] = SPOTS[k], g = w.g; g.player.x = x; g.player.y = y; g.cam.x = x; g.cam.y = y; g.world.center?.(x, y, true); };
const season = (k: string) => { const s = SEASONS[k], W = w.g.world; W.plantLook = s.look; W.groundLook = s.ground ? () => s.ground : undefined; W.litter = s.litter; const lawn = mix3(col(GROUND.grass), col(s.soil || '#000000'), s.soil ? .6 : 0); w.g.gfx.groundCol.set(lawn, T.grass * 3); atmos.climate = { cold: [s.cold, s.cold] }; if (k === 'Winter') atmos.front('blizzard', 40); else atmos.front('clear', 600); again(); };
const clock = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(h % 1 * 60)).padStart(2, '0')}`;
const tHead = head('Time of day'), hour = document.createElement('input'); hour.type = 'range'; hour.min = '0'; hour.max = '23.9'; hour.step = '0.1'; hour.setAttribute('aria-label', 'Time of day'); hour.addEventListener('input', () => { w.g.hour = +hour.value; }); hour.addEventListener('change', () => hour.blur()); box.append(hour);
head('Plants'); const g1 = document.createElement('div'); g1.className = 'g'; box.append(g1); const looks: HTMLButtonElement[] = []; for (const [t, v] of [['New', false], ['Old', true]] as const) looks.push(button(t, g1, (b) => { old = v; pick(looks, b); again(); }));
head('Season'); const g2 = document.createElement('div'); g2.className = 'g'; box.append(g2); const seasons: HTMLButtonElement[] = []; for (const k in SEASONS) seasons.push(button(k, g2, (b) => { pick(seasons, b); season(k); }));
head('Go to'); for (const k in SPOTS) button(SPOTS[k][0], box, () => go(k));
const note = document.createElement('small'); note.textContent = 'WASD or arrows to walk, Shift to run. B hides this box.'; box.append(note);
for (const e of ['pointerdown', 'mousedown', 'mouseup', 'click', 'wheel']) box.addEventListener(e, (q) => q.stopPropagation()); addEventListener('keydown', (e) => { if (e.code === 'KeyB') box.hidden = !box.hidden; });
const begin = () => { if (!w.ready) { setTimeout(begin, 50); return; } document.head.append(css); document.body.append(box); w.skipScenes = true; w.api.newGame(); const g = w.g; g.flags.noFoes = g.flags.safe = true; g.hour = 16.2; pick(looks, looks[0]); pick(seasons, seasons[1]); season('Summer'); go('wood'); w.ui.hidden = true; setInterval(() => { if (document.activeElement !== hour) hour.value = String(w.g.hour); tHead.textContent = 'Time of day ' + clock(w.g.hour); }, 250); };
/** one plant by itself, in numbers, for the test */
const draw = (k: string, look: PlantLook, s = 1) => { const m = new MB(); plant(m, 0, 0, { k, x: 5.3, y: 7.1, s }, look); let low = 9, sum = 0; for (let i = 0; i < m.q * 4; i++) { low = Math.min(low, m.f[i * 7 + 2]); sum += m.f[i * 7] * 3 + m.f[i * 7 + 1] * 5 + m.f[i * 7 + 2] * 7 + m.f[i * 7 + 6]; } return { quads: m.q, low: m.q ? low : 0, sum }; };
begin(); Object.assign(w, { forest: { draw, go, season, old: (v: boolean) => { old = v; again(); }, SPOTS, KIND_ROW, ROW, plants } });
