// Interface for making games, not for playing them: elements, form rows, pixel icons, a style sheet, and a sheet of glass over the game to draw on. The map editor and the developer tools use it.
import { BITE, CREAM, DIM, LAMP, NIGHT } from '../game/theme';

type Kid = Node | string | number | false | null | undefined;
/** el('button.on', { onclick }, 'Play') */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K | `${K}.${string}`, props: Record<string, any> = {}, ...kids: (Kid | Kid[])[]): HTMLElementTagNameMap[K] {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name) as any; if (cls.length) e.className = cls.join(' ');
  for (const k in props) { const v = props[k]; if (v === undefined || v === false) continue; if (k === 'style') e.style.cssText = v; else if (k in e) e[k] = v; else e.setAttribute(k, v === true ? '' : v); }
  e.append(...kids.flat().filter((k) => k !== false && k !== null && k !== undefined).map((k) => (k instanceof Node ? k : String(k)))); return e;
}
export const clear = (e: HTMLElement, ...kids: Kid[]) => { e.replaceChildren(...kids.filter((k): k is Node | string => k instanceof Node || typeof k === 'string')); return e; };

// ---------- form rows ----------
export const row = (label: string, ...kids: Kid[]) => el('label.row', {}, el('span', {}, label), ...kids);
export const section = (title: string, ...kids: (Kid | Kid[])[]) => el('section', {}, title ? el('h3', {}, title) : null, ...kids);
export function text(label: string, value: string, set: (v: string) => void, o: { hint?: string; lines?: number } = {}) { const i = o.lines ? el('textarea', { value, rows: o.lines, placeholder: o.hint || '', onchange: () => set(i.value) }) : el('input', { value, placeholder: o.hint || '', onchange: () => set((i as HTMLInputElement).value) }); return row(label, i); }
export function num(label: string, value: number, set: (v: number) => void, o: { min?: number; max?: number; step?: number } = {}) { const i = el('input', { type: 'number', value: String(Math.round(value * 100) / 100), step: String(o.step ?? 1), min: o.min === undefined ? '' : String(o.min), max: o.max === undefined ? '' : String(o.max), onchange: () => { let v = +i.value; if (!Number.isFinite(v)) return; if (o.min !== undefined) v = Math.max(o.min, v); if (o.max !== undefined) v = Math.min(o.max, v); set(v); } }); return row(label, i); }
export function range(label: string, value: number, set: (v: number) => void, o: { min: number; max: number; step?: number; show?: (v: number) => string }) { const show = o.show || String, out = el('output', {}, show(value)), i = el('input', { type: 'range', min: String(o.min), max: String(o.max), step: String(o.step ?? 1), value: String(value), oninput: () => { out.textContent = show(+i.value); set(+i.value); } }); return row(label, i, out); }
export function pick(label: string, value: string, options: (string | [string, string])[], set: (v: string) => void) { const s = el('select', { onchange: () => set(s.value) }, options.map((o) => { const [v, t] = typeof o === 'string' ? [o, nice(o)] : o; return el('option', { value: v, selected: v === value }, t); })); return row(label, s); }
export function check(label: string, value: boolean, set: (v: boolean) => void) { const i = el('input', { type: 'checkbox', checked: value, onchange: () => set(i.checked) }); return el('label.row.check', {}, i, el('span', {}, label)); }
export function colour(label: string, value: string, set: (v: string) => void) { const i = el('input', { type: 'color', value, onchange: () => set(i.value) }); return row(label, i); }
export const button = (label: Kid, onclick: () => void, o: Record<string, any> = {}) => el('button', { type: 'button', onclick, ...o }, label);
/** a few buttons of which one is on */
export function choice<V extends string | number>(value: V, options: [V, string][], set: (v: V) => void) { const box = el('div.choice'); for (const [v, t] of options) { const b = button(t, () => { for (const q of box.children) q.classList.remove('on'); b.classList.add('on'); set(v); }); if (v === value) b.classList.add('on'); box.append(b); } return box; }
/** 'winterCoat' and 'winter_coat' become 'Winter coat' */
/** names that read badly when taken from the code as they are */
const NAMES: Record<string, string> = Object.fromEntries('oldtown:Old town,rowhouse:Row house,leaflitter:Fallen leaves,plow:Plowed field,asphalt2:Worn asphalt,brick2:Light brick,labtile:Lab tiles,hexfloor:Hexagons,steelpanel:Steel,chainlink:Chain link,fallen:Loose leaves,char:Burnt,needles:Pine needles,streetlamp:Street lamp,phone:Pay phone,newsrack:News rack,vending:Vending machine,adsign:Lit sign,neonbar:Neon bars,trashbags:Trash bags,powerbox:Power box,acunit:AC unit,utility:Utility pole,cafetable:Cafe table,tv:TV,floorlamp:Floor lamp,nightlamp:Night lamp,ceil:Ceiling lamp,mapwall:Wall map,dbed:Double bed,bath:Bathtub,register:Cash register,serverrack:Server rack,tubelight:Tube light,genset:Generator,spool:Cable spool,medcab:Medicine cabinet,milcrate:Army crate,firebarrel:Fire barrel,alarmbell:Alarm bell,gatetower:Gate tower,stall2:Blue stall,stall3:Red stall,parked:Parked car,dead:Dead tree'.split(',').map((e) => e.split(':')));
export const nice = (s: string) => { if (NAMES[s]) return NAMES[s]; const t = s.replace(/[_.-]+/g, ' ').replace(/([a-z])([A-Z0-9])/g, '$1 $2').toLowerCase().trim(); return t.charAt(0).toUpperCase() + t.slice(1); };

// ---------- icons, eleven rows of eleven ----------
const ICONS: Record<string, string> = {
  select: '.#.........|.##........|.###.......|.####......|.#####.....|.######....|.#######...|.#####.....|.##.##.....|.....##....|.....##....',
  ground: '........##.|.......####|......####.|.....####..|....####...|..#####....|.#####.....|.#####.....|######.....|####.......|...........',
  road: '....#.#....|....#.#....|...#...#...|...#.#.#...|...#.#.#...|..#.....#..|..#..#..#..|..#..#..#..|.#...#...#.|.#.......#.|.#...#...#.',
  building: '.....#.....|....###....|...#####...|..#######..|.#########.|#.........#|..#######..|..##...##..|..##...##..|..##...##..|..##...##..',
  wall: '###########|#...#...#..|#...#...#..|###########|..#...#...#|..#...#...#|###########|#...#...#..|#...#...#..|###########|...........',
  stairs: '...........|........###|........#.#|......###.#|......#...#|....###...#|....#.....#|..###.....#|..#.......#|.##.......#|.##########',
  things: '...........|..#.....#..|..#.....#..|..#.....#..|..#######..|..#.....#..|..#######..|..#.....#..|..#.....#..|..#.....#..|...........',
  tree: '....###....|..#######..|.#########.|.#########.|###########|.#########.|..#######..|.....#.....|.....#.....|.....#.....|....###....',
  life: '....###....|...#####...|...#####...|....###....|...........|..#######..|.#########.|.#########.|.#.#####.#.|...##.##...|...##.##...',
  erase: '.......##..|......####.|.....######|....####.##|...####.##.|..#.##.##..|.#...###...|#.....#....|##...#.....|.###.......|...........',
  place: '...#####...|..#######..|.###...###.|.##.....##.|.##.....##.|.###...###.|..#######..|...#####...|....###....|....###....|.....#.....',
  play: '..#........|..###......|..#####....|..#######..|..#########|..#########|..#########|..#######..|..#####....|..###......|..#........',
  stop: '...........|.#########.|.#########.|.#########.|.#########.|.#########.|.#########.|.#########.|.#########.|.#########.|...........',
  undo: '...........|...#.......|..##.......|.########..|..##....##.|...#.....##|.........##|.........##|........##.|...#####...|...........',
  redo: '...........|.......#...|.......##..|..########.|.##....##..|##.....#...|##.........|##.........|.##........|...#####...|...........',
  look: '....###....|..##...##..|.#.......#.|.#.......#.|#.........#|.#.......#.|.#.......#.|..##...###.|....###.###|.........##|...........',
  town: '...#.......|..###...#..|.#####.###.|#.....#####|.#####.....|.#.#.#.###.|.#####.#.#.|...........|###########|..#..#..#..|###########',
};
export function icon(name: string, size = 22, colour = 'currentColor') {
  const rows = (ICONS[name] || ICONS.select).split('|'); let d = ''; rows.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === '#') { let n = 1; while (r[x + n] === '#') n++; d += `M${x} ${y}h${n}v1h-${n}z`; x += n; } });
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 11 11'); s.setAttribute('width', String(size)); s.setAttribute('height', String(size)); s.setAttribute('shape-rendering', 'crispEdges'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); p.setAttribute('d', d); p.setAttribute('fill', colour); s.append(p); return s;
}

// ---------- the sheet of glass ----------
export class Glass {
  cv = el('canvas.glass'); c = this.cv.getContext('2d')!; w = 0; h = 0;
  /** wipes it and fits it to the window; one unit is one CSS pixel */
  fresh() { const k = devicePixelRatio || 1, w = innerWidth, h = innerHeight; if (this.cv.width !== Math.round(w * k) || this.cv.height !== Math.round(h * k)) { this.cv.width = Math.round(w * k); this.cv.height = Math.round(h * k); } this.w = w; this.h = h; this.c.setTransform(k, 0, 0, k, 0, 0); this.c.clearRect(0, 0, w, h); return this.c; }
}
/** A line of text on a dark plate, so it can be read over any picture. */
export function tag(c: CanvasRenderingContext2D, s: string, x: number, y: number, col = CREAM) { c.font = '600 12px system-ui, sans-serif'; const w = c.measureText(s).width; c.fillStyle = 'rgba(14,18,27,.86)'; c.fillRect(Math.round(x - w / 2 - 6), Math.round(y - 9), Math.round(w + 12), 18); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x, y + 0.5); }

export const CSS = `
.ed{--bg:${NIGHT};--panel:#1b2331;--line:#2f3b50;--ink:${CREAM};--dim:#9aa6b8;--lamp:${LAMP};--bad:${BITE};--quiet:${DIM};position:fixed;inset:0;z-index:5;pointer-events:none;color:var(--ink);font:500 13px/1.4 system-ui,"Segoe UI",sans-serif;user-select:none;-webkit-user-select:none}
.ed *{box-sizing:border-box}
.ed canvas{width:auto;height:auto;cursor:inherit}
.ed canvas.glass{position:absolute;inset:0;width:100%;height:100%;pointer-events:auto;cursor:crosshair;image-rendering:auto;touch-action:none}
.ed.playing .glass{pointer-events:none}
.ed .panel{position:absolute;background:var(--panel);border:1px solid var(--line);pointer-events:auto;box-shadow:0 6px 18px rgba(0,0,0,.35)}
.ed button{font:inherit;color:var(--ink);background:#263145;border:1px solid var(--line);padding:5px 10px;cursor:pointer;display:inline-flex;gap:7px;align-items:center;justify-content:center;border-radius:3px;min-height:28px}
.ed button:hover:not(:disabled){background:#33415a}.ed button:disabled{opacity:.4;cursor:default}
.ed button:focus-visible,.ed input:focus-visible,.ed select:focus-visible,.ed textarea:focus-visible{outline:2px solid var(--lamp);outline-offset:1px}
.ed button.on,.ed button.on:hover:not(:disabled){background:var(--lamp);color:#1b1710;border-color:var(--lamp)}
.ed button.go{background:var(--lamp);color:#1b1710;border-color:var(--lamp);font-weight:700;padding:5px 16px}.ed button.go:hover{background:#ffc163}
.ed button.bad:hover{background:var(--bad)}
.ed h2{font:400 23px/1 jersey,system-ui;margin:0;letter-spacing:.4px}.ed h3{font:400 19px/1 jersey,system-ui;margin:0 0 8px;color:var(--lamp);letter-spacing:.3px}
.ed p{margin:0 0 8px;color:var(--dim)}
.ed .top{left:0;right:0;top:0;height:46px;display:flex;align-items:center;gap:6px;padding:0 10px;border-width:0 0 1px}
.ed .top .gap{flex:1}.ed .top button{white-space:nowrap}.ed .top input.name{width:190px!important;flex:none;background:transparent;border-color:transparent;font:400 23px/1 jersey,system-ui;color:var(--ink);padding:2px 6px}.ed .top input.name:hover{border-color:var(--line)}
.ed .top .floors{display:flex;align-items:center;gap:4px;margin-left:10px}.ed .top .floors b{min-width:62px;text-align:center;color:var(--lamp)}.ed .top .floors button{padding:5px 8px}
.ed .top .state{color:var(--dim);min-width:52px;font-size:12px}
.ed .tools{left:0;top:46px;bottom:0;width:64px;display:flex;flex-direction:column;gap:2px;padding:6px 5px;border-width:0 1px 0 0;overflow-y:auto}
.ed .tools button{flex-direction:column;gap:3px;padding:6px 0 4px;font-size:11px;background:transparent;border-color:transparent;min-height:50px;width:100%}.ed .tools button:hover{background:#263145}.ed .tools button.on{background:var(--lamp)}
.ed .side{left:64px;top:46px;bottom:0;width:256px;padding:12px;overflow-y:auto;border-width:0 1px 0 0;scrollbar-width:thin;scrollbar-color:#3c4a62 transparent}
.ed .props{right:0;top:46px;width:252px;max-height:calc(100% - 46px - 210px);padding:12px;overflow-y:auto;border-width:0 0 1px 1px;scrollbar-width:thin;scrollbar-color:#3c4a62 transparent}
.ed .mini{right:10px;bottom:10px;padding:5px;line-height:0}.ed .mini canvas{width:176px;height:176px;cursor:pointer;image-rendering:auto}
.ed .hint{left:330px;bottom:10px;padding:6px 10px;display:flex;gap:14px;max-width:calc(100% - 330px - 220px);color:var(--dim)}.ed .hint .where{font-variant-numeric:tabular-nums;opacity:.75;white-space:nowrap}.ed .hint .where:empty{display:none}.ed .hint b{color:var(--ink);font-weight:600}
.ed section{margin-bottom:16px}
.ed .row{display:grid;grid-template-columns:82px 1fr auto;gap:8px;align-items:center;margin:0 0 6px}.ed .row>span{color:var(--dim)}.ed .row.check{grid-template-columns:auto 1fr;justify-content:start}.ed .row.check>span{color:var(--ink)}
.ed input:not([type=range]):not([type=checkbox]):not([type=color]),.ed select,.ed textarea{font:inherit;color:var(--ink);background:var(--bg);border:1px solid var(--line);padding:4px 7px;width:100%;min-width:0;border-radius:3px;user-select:text;-webkit-user-select:text}.ed textarea{resize:vertical}
.ed input[type=color]{width:100%;height:26px;padding:1px;background:var(--bg);border:1px solid var(--line);cursor:pointer}.ed input[type=range],.ed input[type=checkbox]{accent-color:var(--lamp);width:100%;margin:0}.ed input[type=checkbox]{width:16px;height:16px}.ed output{min-width:30px;text-align:right;font-variant-numeric:tabular-nums}
.ed .choice{display:flex;flex-wrap:wrap;gap:4px;margin-bottom:8px}.ed .choice button{flex:1 1 auto;padding:4px 8px}
.ed .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-bottom:12px}.ed .grid button{flex-direction:column;justify-content:flex-end;gap:2px;padding:4px 2px;font-size:11px;line-height:1.15;min-height:76px;overflow:hidden;background:#222c3d}.ed .grid button:hover{background:#2e3b52}.ed .grid button.on{background:#3b3324;color:var(--ink);border-color:var(--lamp);box-shadow:inset 0 0 0 1px var(--lamp)}
.ed .grid canvas{display:block;image-rendering:pixelated;max-width:100%}
.ed .grid.swatches button{min-height:62px}
.ed .btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.ed .btns button{flex:1 1 auto}
.ed dialog{pointer-events:auto;color:var(--ink);background:var(--panel);border:1px solid var(--line);padding:20px;width:min(620px,92vw);max-height:88vh;overflow:auto}.ed dialog::backdrop{background:rgba(8,10,16,.66)}.ed dialog .btns{justify-content:flex-end}.ed dialog .btns button{flex:0 0 auto}
.ed .note{left:50%;bottom:64px;transform:translateX(-50%);padding:8px 14px;opacity:0;transition:opacity .2s;pointer-events:none}.ed .note.show{opacity:1}
.ed .during{left:50%;top:10px;transform:translateX(-50%);display:none;gap:6px;padding:6px}.ed.playing .during{display:flex}
.ed.playing .edit,.ed.playing .note{display:none}
.ed kbd{font:600 11px/1 system-ui;border:1px solid var(--line);background:var(--bg);padding:2px 5px;border-radius:3px;color:var(--ink)}
.ed table{border-collapse:collapse;width:100%}.ed td{padding:2px 4px;vertical-align:top;border-top:1px solid #253045}.ed td:first-child{color:var(--dim);white-space:nowrap}
@media (prefers-reduced-motion:reduce){.ed *{transition:none!important}}
`;
let styled = false;
export function root(cls: string) { if (!styled) { styled = true; document.head.append(el('style', {}, CSS)); } const r = el(`div.ed`); r.classList.add(cls); document.body.append(r); return r; }
