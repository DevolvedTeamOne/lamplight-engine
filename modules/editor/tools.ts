// The tools on the left. Each gets the mouse in world metres, changes the map through the store, and draws its own help lines on the glass.
import { Edge, type Land } from '../../src/api';
import { SOLID } from '../../src/flora/trees';
import { curve, nearest } from '../towns/geo';
import type { BuildingDoc, PatchDoc, PropDoc, Side, SpotDoc, StairDoc, Street, WallDoc } from '../towns/types';
import * as cat from './catalog';
import { button, check, choice, clear, el, nice, pick, range, section, tag } from '../../src/kit';
import { GROUNDS } from '../towns/grounds';
import { STYLES } from '../towns/styles';
import { LOOKS, SIDES, TOWN_NAMES, building, copy, facingAt, fitDoor, kinds, merge, place, reach, sizeOf, streetNear, tintOf, town, turned, turnedWith, withFamily, type XY } from './make';
import { Stroke, boxOf, family, listOf, moved, patchOf, type Any, type List, type Ref } from './state';
import { dig } from './rooms';
import type { Editor } from './index';
import * as pic from './thumbs';
import { sizeOfProp } from './view';

export interface Mouse { /** CSS pixels */ sx: number; sy: number; /** world metres */ x: number; y: number; shift: boolean; ctrl: boolean; alt: boolean }
export interface Tool {
  id: string; label: string; icon: string; /** the letter that picks it */ key: string;
  /** what the mouse and the keys do right now: [key, what] */ hints(): [string, string][];
  panel(): Node[];
  down?(m: Mouse): void; drag?(m: Mouse): void; up?(m: Mouse): void; move?(m: Mouse): void; double?(m: Mouse): void;
  /** returns true when it has used the key */ press?(code: string, e: KeyboardEvent): boolean;
  draw?(c: CanvasRenderingContext2D, m: Mouse | null): void; /** the tool is put away */ leave?(): void;
  /** open the roof under the mouse while this tool is in the hand */ peek?: boolean; /** it works on upper floors and in cellars as well */ floors?: boolean;
}
const GO = '#ffc163', NO = '#ff6a6a';
/** things that may be dragged about; ground, roads and water stay put, so nobody moves a lawn by accident */ const LOOSE: List[] = ['buildings', 'walls', 'stairs', 'props', 'trees', 'spots', 'paint'];
/** which way a flight climbs, as a step along x and y */ const WAY: Record<Side, XY> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
/** these stand on whole tiles */ const TILED: List[] = ['buildings', 'walls', 'stairs', 'patches'];
const snap = (v: number, n: number) => Math.round(v / n) * n;
/** Things stand on quarter metres, or anywhere with Alt. */
const put = (m: Mouse): XY => (m.alt ? [Math.round(m.x * 100) / 100, Math.round(m.y * 100) / 100] : [snap(m.x, 0.25), snap(m.y, 0.25)]);

/** A drawer of pictures to choose from, with a search field. */
function shelf(drawers: cat.Drawer[], value: () => string, set: (k: string) => void, picture: (k: string) => HTMLElement, name = nice, cls = '') {
  const box = el('div'), fill = (find = '') => { const f = find.trim().toLowerCase(); clear(box, ...drawers.map(([title, names]) => { const l = f ? names.filter((n) => (name(n) + ' ' + n + ' ' + title).toLowerCase().includes(f)) : names; return l.length ? section(title, el('div.grid' + cls as 'div.x', {}, l.map((n) => { const b = button(null, () => { set(n); for (const q of box.querySelectorAll('.on')) q.classList.remove('on'); b.classList.add('on'); }, { title: name(n) }); b.append(picture(n), name(n)); if (value() === n) b.classList.add('on'); return b; }))) : null; })); if (!box.children.length) box.append(el('p', {}, 'Nothing by that name.')); };
  fill(); return [drawers.flatMap((d) => d[1]).length > 14 ? el('input', { type: 'search', placeholder: 'Find', style: 'margin-bottom:12px', oninput: (e: Event) => fill((e.target as HTMLInputElement).value) }) : null, box].filter(Boolean) as HTMLElement[];
}

export function tools(ed: Editor): Tool[] {
  const S = ed.store, V = ed.view, doc = () => S.doc;
  const poly = (c: CanvasRenderingContext2D, pts: number[][], stroke: string, fill?: string, w = 2, close = true) => { c.beginPath(); pts.forEach((p, i) => { const q = V.at(p[0], p[1], p[2] || 0); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); if (close) c.closePath(); if (fill) { c.fillStyle = fill; c.fill(); } c.strokeStyle = stroke; c.lineWidth = w; c.lineJoin = 'round'; c.stroke(); };
  const cage = (c: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, h: number, col: string, fill?: string) => { poly(c, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], col, fill); if (h > 0.05) { poly(c, [[x0, y0, h], [x1, y0, h], [x1, y1, h], [x0, y1, h]], col, undefined, 1.25); for (const [x, y] of [[x1, y0], [x1, y1], [x0, y1]]) poly(c, [[x, y], [x, y, h]], col, undefined, 1.25, false); } };
  /** what new things get, so that they land on the floor that is being worked on */ const lv = () => (ed.level ? { lv: ed.level } : {});
  /** a flight of stairs with an arrow that points up */
  const flight = (c: CanvasRenderingContext2D, s: StairDoc, col: string, fill?: string) => { const [x0, y0, x1, y1] = boxOf('stairs', s), [ux, uy] = WAY[s.up], z = (s.lv - ed.level) * 3, ends = (a: number) => (ux ? [[ux > 0 ? x0 + a : x1 - a, y0], [ux > 0 ? x0 + a : x1 - a, y1]] : [[x0, uy > 0 ? y0 + a : y1 - a], [x1, uy > 0 ? y0 + a : y1 - a]]), [a, b] = ends(0), [d, e] = ends(4); poly(c, [[...a, z], [...b, z], [...e, z + 3], [...d, z + 3]], col, fill); const m = (t: number, o = 0): number[] => [(x0 + x1) / 2 + ux * t + uy * o, (y0 + y1) / 2 + uy * t + ux * o, z + 1.5 + t * 0.75]; poly(c, [m(-1.4), m(1.4)], col, undefined, 2, false); poly(c, [m(0.7, 0.35), m(1.4), m(0.7, -0.35)], col, undefined, 2, false); };
  /** marks an entry on the glass */
  const mark = (c: CanvasRenderingContext2D, r: Ref, col: string) => {
    const it: any = r.it; if (r.list === 'props') { const [a, b, h] = sizeOfProp(it.k, it.rot, it.s); cage(c, it.x - a, it.y - b, it.x + a, it.y + b, h, col); return; } if (r.list === 'buildings') { cage(c, it.x, it.y, it.x + it.w, it.y + it.h, ed.level ? 0 : it.H, col); if (!ed.level) door(c, it, col); return; } if (r.list === 'stairs') { flight(c, it, col); return; }
    if (r.list === 'streets' || (r.list === 'water' && !it.rx)) { const w = r.list === 'streets' ? reach(it) : it.w / 2; ribbon(c, it.pts, w, col); return; } if (r.list === 'water') { ring(c, it.pts[0][0], it.pts[0][1], it.rx, it.ry, col); return; }
    if (r.list === 'walls') { const e = it.side === 'n' ? [it.x + it.len, it.y] : [it.x, it.y + it.len]; poly(c, [[it.x, it.y], e, [...e, 1.2], [it.x, it.y, 1.2]], col); return; } if (r.list === 'trees') { ring(c, it.x, it.y, 0.7 * it.s, 0.7 * it.s, col); return; } if (r.list === 'spots') { ring(c, it.x, it.y, 0.6, 0.6, col); return; }
    if (it.rows && it.rows.length < 400) { for (const [x, y, n] of it.rows) poly(c, [[x, y], [x + n, y], [x + n, y + 1], [x, y + 1]], 'transparent', col === NO ? 'rgba(255,106,106,.35)' : 'rgba(255,193,99,.28)', 0); return; } cage(c, it.x, it.y, it.x + it.w, it.y + it.h, 0, col);
  };
  const ring = (c: CanvasRenderingContext2D, x: number, y: number, a: number, b: number, col: string) => poly(c, Array.from({ length: 24 }, (_, i) => [x + Math.cos(i / 24 * 6.2832) * a, y + Math.sin(i / 24 * 6.2832) * b]), col);
  const ribbon = (c: CanvasRenderingContext2D, pts: number[][], w: number, col: string, fill?: string) => { const L: number[][] = [], R: number[][] = []; pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / l * w, ny = (b[0] - a[0]) / l * w; L.push([p[0] + nx, p[1] + ny]); R.unshift([p[0] - nx, p[1] - ny]); }); poly(c, [...L, ...R], col, fill, 1.5); };
  const door = (c: CanvasRenderingContext2D, b: { x: number; y: number; w: number; h: number; facing: string; door: number }, col: string) => { const ns = b.facing === 'n' || b.facing === 's', a = b.door + 0.5, x = ns ? b.x + a : b.facing === 'e' ? b.x + b.w : b.x, y = ns ? (b.facing === 's' ? b.y + b.h : b.y) : b.y + a, d = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[b.facing]!; poly(c, [[x + d[1] * 0.8, y + d[0] * 0.8], [x + d[0] * 1.8, y + d[1] * 1.8], [x - d[1] * 0.8, y - d[0] * 0.8]], col, col, 1); };
  const knob = (c: CanvasRenderingContext2D, x: number, y: number, on = false) => { const [a, b] = V.at(x, y); c.fillStyle = on ? GO : '#141a24'; c.strokeStyle = GO; c.lineWidth = 2; c.beginPath(); c.rect(a - 5, b - 5, 10, 10); c.fill(); c.stroke(); };
  const overKnob = (m: Mouse, x: number, y: number) => { const [a, b] = V.at(x, y); return Math.abs(a - m.sx) < 11 && Math.abs(b - m.sy) < 11; };

  // ---------- select ----------
  const select: Tool = (() => {
    let mode: '' | 'move' | 'area' | 'size' | 'point' = '', from: Mouse, hot: Ref | null = null, now: Mouse, grip = 0, group: Ref[] = [], one: Ref | null = null;
    const corners = (b: BuildingDoc): XY[] => [[b.x, b.y], [b.x + b.w, b.y], [b.x + b.w, b.y + b.h], [b.x, b.y + b.h]];
    const single = () => (S.sel.length === 1 ? S.sel[0] : null);
    const area = () => { const x0 = Math.min(from.sx, now.sx), x1 = Math.max(from.sx, now.sx), y0 = Math.min(from.sy, now.sy), y1 = Math.max(from.sy, now.sy), out: Ref[] = []; for (const l of LOOSE) for (const it of listOf(doc(), l) as Any[]) { if (!V.here(l, it)) continue; const b = boxOf(l, it), [a, e] = V.at((b[0] + b[2]) / 2, (b[1] + b[3]) / 2); if (a > x0 && a < x1 && e > y0 && e < y1) out.push({ list: l, it } as Ref); } return out; };
    return {
      id: 'select', label: 'Select', icon: 'select', key: 'V', peek: true, floors: true,
      hints: () => (S.sel.length ? [['Drag', 'move'], ['R', 'turn'], ['Ctrl D', 'duplicate'], ['Del', 'delete'], ['Esc', 'let go']] : [['Click', 'select'], ['Drag', 'select an area'], ['Shift', 'add to it'], ['Right drag', 'look around']]),
      panel: () => [section('Select', el('p', {}, 'Click anything on the map to change it. Drag across empty ground to select many things.'), el('p', {}, 'The roof under your mouse opens, so you can furnish a house.')), section('On this map', el('table', {}, ...(['buildings', 'streets', 'props', 'trees', 'spots'] as const).map((l) => el('tr', {}, el('td', {}, { buildings: 'Buildings', streets: 'Roads', props: 'Things', trees: 'Trees', spots: 'People, cars, spots' }[l]), el('td', {}, String(doc()[l].length))))))],
      down(m) {
        from = now = m; const s = single(); if (s?.list === 'buildings' && !ed.level) { grip = corners(s.it as BuildingDoc).findIndex((p) => overKnob(m, ...p)); if (grip >= 0) { mode = 'size'; one = s; S.begin('Resize building'); return; } }
        if (s && (s.list === 'streets' || s.list === 'water')) { const p = (s.it as Street).pts; grip = p.length < 60 ? p.findIndex((q) => overKnob(m, q[0], q[1])) : -1; if (grip >= 0) { mode = 'point'; one = s; S.begin('Move point'); return; } }
        const r = V.pick(doc(), m.sx, m.sy); if (!r) { if (!m.shift) S.select([]); mode = 'area'; ed.selected(); return; }
        if (m.shift) S.select(S.has(r.it) ? S.sel.filter((q) => q.it !== r.it) : [...S.sel, r]); else if (!S.has(r.it)) S.select([r]); ed.selected();
        if (LOOSE.includes(r.list)) { mode = 'move'; group = S.sel.filter((q) => LOOSE.includes(q.list)); } else mode = 'area';
      },
      drag(m) {
        now = m; const dx = m.x - from.x, dy = m.y - from.y, far = Math.hypot(m.sx - from.sx, m.sy - from.sy) > 4; if (mode === 'area') return;
        if (mode === 'move') { if (!S.busy) { if (!far) return; S.begin('Move'); } const whole = group.some((r) => TILED.includes(r.list)), n = whole ? 1 : m.alt ? 0.01 : 0.25, X = snap(dx, n), Y = snap(dy, n); S.show((d) => { const map = new Map<any, Ref>(); for (const r of d.whole(group)) map.set(r.it, d.swap(r, moved(r.list, r.it as any, X, Y))); d.sel = group.map((r) => map.get(r.it)!); }); }
        if (mode === 'size' && one) { const b = one.it as BuildingDoc; S.show((d) => { let [x0, y0, x1, y1] = [b.x, b.y, b.x + b.w, b.y + b.h]; const X = Math.round(m.x), Y = Math.round(m.y); if (grip === 0 || grip === 3) x0 = Math.min(X, x1 - 4); else x1 = Math.max(X, x0 + 4); if (grip < 2) y0 = Math.min(Y, y1 - 4); else y1 = Math.max(Y, y0 + 4); d.sel = [d.swap(one!, fitDoor({ ...b, x: x0, y: y0, w: x1 - x0, h: y1 - y0 }))]; }); }
        if (mode === 'point' && one) { const s = one.it as Street; S.show((d) => { const pts = s.pts.slice(); pts[grip] = joint(m.x, m.y, s); d.sel = [d.swap(one!, { ...s, pts } as any)]; }); }
      },
      up(m) { if (mode === 'area' && Math.hypot(m.sx - from.sx, m.sy - from.sy) > 6) { const l = area(); S.select(m.shift ? [...S.sel, ...l.filter((r) => !S.has(r.it))] : l); } S.end(); mode = ''; ed.selected(); },
      move(m) { hot = V.pick(doc(), m.sx, m.sy); },
      draw(c) {
        if (hot && !mode && !S.has(hot.it) && V.here(hot.list, hot.it) && (listOf(doc(), hot.list) as any[]).includes(hot.it)) mark(c, hot, 'rgba(240,243,246,.65)'); for (const r of S.sel.length > 300 ? S.sel.slice(0, 300) : S.sel) mark(c, r, GO);
        const s = single(); if (s?.list === 'buildings' && !ed.level) for (const p of corners(s.it as BuildingDoc)) knob(c, ...p); if (s && (s.list === 'streets' || s.list === 'water') && (s.it as Street).pts.length < 60) for (const p of (s.it as Street).pts) knob(c, p[0], p[1]);
        if (mode === 'area' && now) { c.fillStyle = 'rgba(255,193,99,.12)'; c.strokeStyle = GO; c.lineWidth = 1; c.fillRect(from.sx, from.sy, now.sx - from.sx, now.sy - from.sy); c.strokeRect(from.sx, from.sy, now.sx - from.sx, now.sy - from.sy); }
        if (mode === 'size' && s) { const b = s.it as BuildingDoc, q = V.at(b.x + b.w / 2, b.y + b.h / 2, b.H); tag(c, `${b.w} x ${b.h} m`, q[0], q[1] - 16); }
      },
      leave() { hot = null; },
    };
  })();

  // ---------- ground ----------
  const ground: Tool = (() => {
    let mat = 'grass', n = 5, round = true, stroke: Stroke | null = null, lx = 0, ly = 0, box: XY | null = null, room: BuildingDoc | null = null, was: Land = ed.map.land;
    /** a floor inside a building ends at its walls; anywhere else the ground is painted */ const kind = (): Partial<PatchDoc> => (ed.level ? { ...lv(), ...(room || ed.level < 0 ? { floor: true, tint: tintOf(mat) } : {}) } : room ? { floor: true, tint: tintOf(mat), of: 'b' + room.id } : {}), clip = (x: number, y: number, k: number): [number, number, number] | null => { if (!room) return [x, y, k]; const a = Math.max(x, room.x), b = Math.min(x + k, room.x + room.w); return y < room.y || y >= room.y + room.h || b <= a ? null : [a, y, b - a]; };
    const show = () => S.show((d) => { const rows = stroke!.rows(doc().cells * 64).map((r) => clip(...r)).filter((r) => !!r) as [number, number, number][]; if (rows.length) { d.list('patches').push({ ...patchOf(mat === '-' ? undefined : mat, rows), ...kind() }); if (ed.level < 0) d.list('walls').push(...dig(was, rows, ed.level)); } });
    return {
      id: 'ground', label: 'Ground', icon: 'ground', key: 'G', peek: true, floors: true, hints: () => [['Drag', ed.level < 0 ? 'dig' : 'paint'], ['Shift drag', 'a box'], ['[ ]', 'brush size']],
      panel: () => [section('Ground', ed.level < 0 ? el('p', {}, 'Down here painting digs. The walls make way by themselves.') : null, range('Brush', n, (v) => (n = v), { min: 1, max: 25, show: (v) => v + ' m' }), choice(round ? 1 : 0, [[1, 'Round'], [0, 'Square']], (v) => (round = !!v)), choice(mat === '-' ? 1 : 0, [[0, 'Paint'], [1, 'Clear the land']], (v) => { mat = v ? '-' : 'grass'; ed.panels(); }), mat === '-' ? el('p', {}, 'Takes away wild trees, bushes and rocks, and leaves the ground as it is.') : null as any), ...shelf([['Water', ['water']], ...cat.surfaces()], () => mat, (k) => (mat = k), pic.surface, nice, '.swatches')],
      down(m) { room = mat === '-' || ed.level < 0 ? null : doc().buildings.find((b) => m.x >= b.x && m.y >= b.y && m.x < b.x + b.w && m.y < b.y + b.h && (V.cut === b.id || ed.level > 0) && V.here('buildings', b)) || null; if (mat === '-' && ed.level) { ed.note('Wild trees only grow on the ground.'); return; } S.begin(ed.level < 0 ? 'Dig' : room ? 'Paint floor' : 'Paint ground'); was = ed.map.land; stroke = new Stroke(); lx = m.x; ly = m.y; box = m.shift ? [Math.floor(m.x), Math.floor(m.y)] : null; if (!box) { stroke.dab(m.x, m.y, n, round); show(); } },
      drag(m) { if (!stroke) return; if (box) { let x0 = Math.min(box[0], Math.floor(m.x)), x1 = Math.max(box[0], Math.floor(m.x)), y0 = Math.min(box[1], Math.floor(m.y)), y1 = Math.max(box[1], Math.floor(m.y)); if (room) { x0 = Math.max(x0, room.x); y0 = Math.max(y0, room.y); x1 = Math.min(x1, room.x + room.w - 1); y1 = Math.min(y1, room.y + room.h - 1); } S.show((d) => { d.list('patches').push({ ...(mat === '-' ? {} : { mat }), x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, ...kind() }); if (ed.level < 0) d.list('walls').push(...dig(was, Array.from({ length: y1 - y0 + 1 }, (_, i) => [x0, y0 + i, x1 - x0 + 1] as [number, number, number]), ed.level)); }); return; } const k = stroke.size; stroke.line(lx, ly, m.x, m.y, n, round); lx = m.x; ly = m.y; if (stroke.size !== k) show(); },
      up() { S.end(); S.select([]); stroke = null; box = null; },
      press(code) { if (code === 'BracketLeft' || code === 'BracketRight') { n = Math.max(1, Math.min(25, n + (code === 'BracketLeft' ? -1 : 1))); ed.panels(); return true; } return false; },
      draw(c, m) { if (!m) return; const t = new Stroke(); t.dab(m.x, m.y, n, round); const rows = t.rows(1e9); for (const [x, y, k] of rows) poly(c, [[x, y], [x + k, y], [x + k, y + 1], [x, y + 1]], 'transparent', 'rgba(255,193,99,.3)', 0); },
    };
  })();

  // ---------- roads and rivers ----------
  /** Pulls the end of a road to one that is near, so that they join. */
  const joint = (x: number, y: number, not?: any): XY => { let b: XY = [Math.round(x), Math.round(y)], d = 5; for (const s of doc().streets) { if (s === not || s.pts.length < 2) continue; for (const p of s.pts) { const q = Math.hypot(p[0] - x, p[1] - y); if (q < d) { d = q; b = [p[0], p[1]]; } } } if (d < 5) return b; for (const s of doc().streets) { if (s === not || s.pts.length < 2) continue; const q = nearest(s.pts, x, y); if (q.d < d) { d = q.d; b = [Math.round(q.x * 10) / 10, Math.round(q.y * 10) / 10]; } } return b; };
  const road: Tool = (() => {
    let look = 'midtown.main', pts: XY[] = [], soft = true, river = false, w = 12; const line = (p: XY[]) => (soft && p.length > 2 ? curve(p, 10).map((q): XY => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]) : p);
    const next = (m: Mouse): XY => { const l = pts.at(-1); let p: XY = river ? [Math.round(m.x), Math.round(m.y)] : joint(m.x, m.y); if (l && !m.alt && !river && p[0] === Math.round(m.x) && p[1] === Math.round(m.y)) { if (Math.abs(p[0] - l[0]) < Math.abs(p[1] - l[1]) * 0.12) p = [l[0], p[1]]; else if (Math.abs(p[1] - l[1]) < Math.abs(p[0] - l[0]) * 0.12) p = [p[0], l[1]]; } return p; };
    const done = () => { const p = pts; pts = []; if (p.length < 2) return; if (river) S.edit('Draw river', (d) => d.add('water', { pts: line(p), w })); else { const L = LOOKS[look]; S.edit('Draw road', (d) => d.add('streets', { id: d.nextId('streets'), name: '', cls: L.cls, look: L.look, pts: line(p) })); } ed.selected(); };
    return {
      id: 'road', label: 'Roads', icon: 'road', key: 'B', hints: () => (pts.length ? [['Click', 'next bend'], ['Enter', 'finish'], ['Backspace', 'one back'], ['Esc', 'give up']] : [['Click', 'start a road'], ['', 'roads join by themselves when they come close']]),
      panel: () => [section('Roads', choice(river ? 1 : 0, [[0, 'Road'], [1, 'River']], (v) => { river = !!v; ed.panels(); }), river ? range('Width', w, (v) => (w = v), { min: 3, max: 60, show: (v) => v + ' m' }) : pick('Look', look, Object.entries(LOOKS).map(([k, l]): [string, string] => [k, l.name]), (v) => { look = v; ed.panels(); }), check('Soft bends', soft, (v) => (soft = v))), river ? section('', el('p', {}, 'A road that crosses a river becomes a bridge.')) : section('This road', el('table', {}, el('tr', {}, el('td', {}, 'Roadway'), el('td', {}, LOOKS[look].look.half * 2 + ' m, ' + nice(LOOKS[look].look.mat).toLowerCase())), el('tr', {}, el('td', {}, 'Pavement'), el('td', {}, LOOKS[look].look.walk + ' m on each side')), el('tr', {}, el('td', {}, 'Lamps'), el('td', {}, LOOKS[look].look.lamps ? `every ${LOOKS[look].look.lamps} m` : 'none')))), el('div.btns', {}, button('Finish this road', done))],
      down(m) { const p = next(m), l = pts.at(-1); if (l && Math.hypot(l[0] - p[0], l[1] - p[1]) < 1) { done(); return; } pts.push(p); ed.hint(); },
      double() { done(); },
      press(code) { if (!pts.length) return false; if (code === 'Enter' || code === 'NumpadEnter') { done(); return true; } if (code === 'Backspace') { pts.pop(); ed.hint(); return true; } if (code === 'Escape') { pts = []; ed.hint(); return true; } return false; },
      draw(c, m) { if (!m) return; const p = next(m), all = line([...pts, p]), h = river ? w / 2 : reach(LOOKS[look]); if (pts.length) { ribbon(c, all, h, GO, river ? 'rgba(143,208,255,.25)' : 'rgba(255,193,99,.2)'); for (const q of pts) knob(c, ...q); const l = pts.at(-1)!, a = V.at(...p); tag(c, Math.round(Math.hypot(p[0] - l[0], p[1] - l[1])) + ' m', a[0], a[1] - 20); } knob(c, ...p, true); },
      leave() { done(); },
    };
  })();

  // ---------- buildings ----------
  const house: Tool = (() => {
    let kind = 'house', style = 'midtown', turn = 0, seed = 7, from: Mouse | null = null, to: Mouse | null = null; const F = ['s', 'e', 'n', 'w'] as const;
    const plan = (m: Mouse) => { if (from && to && Math.hypot(to.x - from.x, to.y - from.y) > 3) { const x0 = Math.round(Math.min(from.x, to.x)), y0 = Math.round(Math.min(from.y, to.y)), w = Math.max(5, Math.round(Math.abs(to.x - from.x))), h = Math.max(5, Math.round(Math.abs(to.y - from.y))); return { x: x0, y: y0, w, h, f: turn ? F[turn - 1] : facingAt(doc(), x0 + w / 2, y0 + h / 2) }; } const f = turn ? F[turn - 1] : facingAt(doc(), m.x, m.y), [w, h] = sizeOf(kind, f, seed); return { x: Math.round(m.x - w / 2), y: Math.round(m.y - h / 2), w, h, f }; };
    const clash = (p: { x: number; y: number; w: number; h: number }) => doc().buildings.some((b) => p.x < b.x + b.w && p.x + p.w > b.x && p.y < b.y + b.h && p.y + p.h > b.y);
    return {
      id: 'building', label: 'Buildings', icon: 'building', key: 'H', hints: () => [['Click', 'put it up'], ['Drag', 'choose the size'], ['R', turn ? 'turn it' : 'turn it yourself'], ['', turn ? '' : 'it faces the nearest road']],
      panel: () => [section('Buildings', pick('Walls like', style, ['midtown', 'suburb', 'neon', 'works', 'oldtown', 'canals', 'rings', 'village', 'frontier'], (v) => (style = v)), pick('Door', String(turn), [['0', 'To the road'], ['1', 'South'], ['2', 'East'], ['3', 'North'], ['4', 'West']], (v) => (turn = +v))), ...shelf(cat.kinds(), () => kind, (k) => (kind = k), (k) => pic.house(k, kinds[k]))],
      down(m) { from = to = m; }, drag(m) { to = m; },
      up(m) { const p = plan(m); from = to = null; if (clash(p)) { ed.note('There is a building in the way.'); return; } S.edit('Put up building', (d) => d.add('buildings', building(d.nextId('buildings'), kind, p.x, p.y, p.w, p.h, p.f, style, seed))); seed = (seed * 31 + 17) % 9973; ed.selected(); },
      press(code) { if (code === 'KeyR') { turn = turn % 4 + 1; ed.panels(); return true; } return false; },
      draw(c, m) { if (!m) return; const p = plan(m), bad = clash(p), h = (kinds[kind].storeys?.[0] || 1) * (kinds[kind].storey || 3); cage(c, p.x, p.y, p.x + p.w, p.y + p.h, h, bad ? NO : GO, bad ? 'rgba(255,106,106,.25)' : 'rgba(255,193,99,.2)'); door(c, { ...p, facing: p.f, door: Math.floor((p.f === 'n' || p.f === 's' ? p.w : p.h) / 2) }, bad ? NO : GO); const a = V.at(p.x + p.w / 2, p.y + p.h / 2, h); tag(c, bad ? 'No room here' : `${nice(kind)}, ${p.w} x ${p.h} m`, a[0], a[1] - 18); },
      leave() { from = to = null; },
    };
  })();

  // ---------- walls and fences ----------
  const wall: Tool = (() => {
    let code: number = Edge.Fence, ringed = false, a: XY | null = null, b: XY | null = null; const at = (m: Mouse): XY => [Math.round(m.x), Math.round(m.y)];
    /** the runs from corner to corner: one straight line, or all four sides */
    const runs = (): WallDoc[] => { if (!a || !b) return []; const x0 = Math.min(a[0], b[0]), x1 = Math.max(a[0], b[0]), y0 = Math.min(a[1], b[1]), y1 = Math.max(a[1], b[1]), h = (y: number): WallDoc => ({ x: x0, y, side: 'n', len: x1 - x0, code }), v = (x: number): WallDoc => ({ x, y: y0, side: 'w', len: y1 - y0, code }); return (ringed ? [h(y0), h(y1), v(x0), v(x1)] : x1 - x0 >= y1 - y0 ? [{ ...h(a[1]) }] : [{ ...v(a[0]) }]).filter((w) => w.len > 0); };
    /** one side of a tile for a click: the line nearest to the mouse */
    const side = (m: Mouse): WallDoc => { const x = Math.floor(m.x), y = Math.floor(m.y), u = m.x - x, v = m.y - y, d = [v, 1 - v, u, 1 - u], i = d.indexOf(Math.min(...d)); return i < 2 ? { x, y: y + i, side: 'n', len: 1, code } : { x: x + i - 2, y, side: 'w', len: 1, code }; };
    const show = (c: CanvasRenderingContext2D, w: WallDoc) => { const e = w.side === 'n' ? [w.x + w.len, w.y] : [w.x, w.y + w.len]; poly(c, [[w.x, w.y], e, [...e, 1.4], [w.x, w.y, 1.4]], code ? GO : NO, code ? 'rgba(255,193,99,.25)' : 'rgba(255,106,106,.25)'); };
    return {
      id: 'wall', label: 'Walls', icon: 'wall', key: 'F', peek: true, floors: true, hints: () => [['Drag', ringed ? 'a closed box' : 'a straight line'], ['Click', 'one metre'], ['', 'also changes the walls of a building']],
      panel: () => [section('Walls and fences', choice(ringed ? 1 : 0, [[0, 'Line'], [1, 'Box']], (v) => { ringed = !!v; ed.hint(); }), el('div.choice', { style: 'flex-direction:column' }, [...cat.walls, [0, 'Take away'] as [number, string]].map(([v, t]) => { const q = button(t, () => { code = v; for (const o of q.parentElement!.children) o.classList.remove('on'); q.classList.add('on'); }, { style: 'justify-content:flex-start' }); if (v === code) q.classList.add('on'); return q; }))), section('', el('p', {}, 'Put a door or window into a wall by clicking on it. "Take away" makes an opening.'))],
      down(m) { a = b = at(m); }, drag(m) { b = at(m); },
      up(m) { const l = runs(); a = b = null; const w = l.length ? l : [side(m)]; S.edit(code ? 'Build wall' : 'Take wall away', (d) => { for (const q of w) d.list('walls').push({ ...q, ...lv() }); }); },
      draw(c, m) { const l = runs(); if (l.length) { for (const w of l) show(c, w); if (m) tag(c, l.reduce((s, w) => Math.max(s, w.len), 0) + ' m', m.sx, m.sy - 22); } else if (m) show(c, side(m)); },
      leave() { a = b = null; },
    };
  })();

  // ---------- stairs ----------
  const stair: Tool = (() => {
    let down = false, turn = 0; const F: Side[] = ['e', 's', 'w', 'n'];
    /** The flight under the mouse. Going down, the arrow shows where one walks, and the stairs climb the other way. */
    const at = (m: Mouse): StairDoc => { const go = F[turn], up = down ? F[(turn + 2) % 4] : go, along = go === 'e' || go === 'w'; return { x: Math.round(m.x - (along ? 2 : 0.5)), y: Math.round(m.y - (along ? 0.5 : 2)), lv: ed.level - (down ? 1 : 0), up }; };
    /** the middle of the tile where one steps off at the far end */
    const foot = (s: StairDoc): XY => { const [x0, y0, x1, y1] = boxOf('stairs', s), [ux, uy] = WAY[s.up], k = down ? -2.5 : 2.5; return [(x0 + x1) / 2 + ux * k, (y0 + y1) / 2 + uy * k]; };
    const clash = (s: StairDoc) => { const [x0, y0, x1, y1] = boxOf('stairs', s); return listOf(doc(), 'stairs').some((q) => { if (Math.abs(q.lv - s.lv) > 0) return false; const b = boxOf('stairs', q); return x0 < b[2] && x1 > b[0] && y0 < b[3] && y1 > b[1]; }); };
    return {
      id: 'stairs', label: 'Stairs', icon: 'stairs', key: 'U', peek: true, floors: true, hints: () => [['Click', down ? 'dig stairs down' : 'build stairs up'], ['R', 'turn'], ['Page up, down', 'go to another floor']],
      panel: () => [section('Stairs', choice(down ? 1 : 0, [[0, 'Up'], [1, 'Down']], (v) => { down = !!v; ed.panels(); ed.hint(); }), el('p', {}, down ? 'Leads one floor down. Where nothing is there yet, a room is dug for it.' : 'Leads one floor up. Where nothing is there yet, a platform with a rail is built for it.'), el('p', {}, down ? 'Then go there and dig further with Ground.' : 'Then go there and make it larger with Ground and Walls.')), section('Floor', el('div.btns', {}, button('One up', () => ed.floor(ed.level + 1)), button('One down', () => ed.floor(ed.level - 1))))],
      down(m) {
        const s = at(m), to = ed.level + (down ? -1 : 1), w = ed.g.world, [fx, fy] = foot(s), there = w.at(to, () => w.solid(fx, fy)); if (to < -3) { ed.note('That is deep enough.'); return; } if (clash(s)) { ed.note('There are stairs here already.'); return; }
        S.edit(down ? 'Dig stairs' : 'Build stairs', (d) => {
          if (!there) { const L = to ? { lv: to } : {}, x0 = Math.floor(fx) - 3, y0 = Math.floor(fy) - 3, n = 7, code = down ? Edge.Wall : Edge.Rail; d.list('patches').push({ mat: down ? 'concrete' : 'planks', x: x0, y: y0, w: n, h: n, ...L, ...(down ? { floor: true, tint: tintOf('concrete') } : {}) }); for (const q of [{ x: x0, y: y0, side: 'n' }, { x: x0, y: y0 + n, side: 'n' }, { x: x0, y: y0, side: 'w' }, { x: x0 + n, y: y0, side: 'w' }] as const) d.list('walls').push({ ...q, len: n, code, ...L }); if (down) d.list('props').push({ k: 'tubelight', x: Math.floor(fx) + 0.5, y: Math.floor(fy) + 0.5, rot: 0, ...L }); }
          d.add('stairs', s);
        }); ed.selected(); ed.note(there ? 'Page up and Page down go from floor to floor.' : down ? 'A room was dug. Page down goes there.' : 'A platform was built. Page up goes there.');
      },
      press(code) { if (code === 'KeyR') { turn = (turn + 1) % 4; return true; } return false; },
      draw(c, m) { if (!m) return; const s = at(m), bad = clash(s); if (listOf(doc(), 'stairs').some((q) => q.x === s.x && q.y === s.y && q.lv === s.lv)) return; flight(c, s, bad ? NO : GO, bad ? 'rgba(255,106,106,.25)' : 'rgba(255,193,99,.2)'); const [x, y] = foot(s); tag(c, bad ? 'No room here' : down ? 'down' : 'up', ...V.at(x, y, down ? -3 : 3)); },
    };
  })();

  // ---------- things and trees ----------
  const things: Tool = (() => {
    let k = 'bench', rot = 0, last: XY | null = null; const at = (m: Mouse): PropDoc => { const [x, y] = put(m); return { k, x, y, rot, ...lv() }; };
    return {
      id: 'things', label: 'Things', icon: 'things', key: 'T', peek: true, floors: true, hints: () => [['Click', 'put it down'], ['Drag', 'a row of them'], ['R', 'turn'], ['Alt', 'place it freely']],
      panel: () => [section('Things'), ...shelf(cat.props(), () => k, (v) => (k = v), (n) => pic.prop(n))],
      down(m) { S.begin('Put down ' + nice(k).toLowerCase()); const p = at(m); last = [p.x, p.y]; const L = [p]; row = L; S.show((d) => { for (const q of L) d.add('props', q); }); },
      drag(m) { const p = at(m), [w, h] = sizeOfProp(k, rot); if (!last || (Math.abs(p.x - last[0]) < w * 2 && Math.abs(p.y - last[1]) < h * 2)) return; last = [p.x, p.y]; row = [...row, p]; const L = row; S.show((d) => { for (const q of L) d.add('props', q); }); },
      up() { S.end(); last = null; ed.selected(); }, press(code) { if (code === 'KeyR') { rot = (rot + 1) % 4; return true; } return false; },
      draw(c, m) { if (!m || last) return; const p = at(m), [a, b, h] = sizeOfProp(k, rot); cage(c, p.x - a, p.y - b, p.x + a, p.y + b, h, GO, 'rgba(255,193,99,.2)'); const f = [[0, 1], [-1, 0], [0, -1], [1, 0]][rot], r = Math.max(a, b) + 0.5; poly(c, [[p.x, p.y], [p.x + f[0] * r, p.y + f[1] * r]], GO, undefined, 2, false); },
    };
  })(); let row: PropDoc[] = [];
  const tree: Tool = (() => {
    let k = 'oak', n = 1, dense = 4, L: any[] = [], busy = false, seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const add = (m: Mouse) => { const small = !SOLID.has(k), gap = (small ? 1 : 2.2) * (6 / (dense + 2)), tries = n === 1 ? 1 : Math.ceil(n * n * dense / 30); for (let i = 0; i < tries; i++) { const a = rnd() * 6.283, r = n === 1 ? 0 : Math.sqrt(rnd()) * n / 2, x = Math.round((m.x + Math.cos(a) * r) * 100) / 100, y = Math.round((m.y + Math.sin(a) * r) * 100) / 100; if ([...L, ...doc().trees].some((t) => Math.abs(t.x - x) < gap && Math.abs(t.y - y) < gap)) continue; if (n > 1 && (doc().buildings.some((b) => x > b.x - 1 && y > b.y - 1 && x < b.x + b.w + 1 && y < b.y + b.h + 1) || streetNear(doc(), x, y, 0.5))) continue; L = [...L, { k, x, y, s: Math.round((0.85 + rnd() * 0.35) * 100) / 100 }]; } const T = L; S.show((d) => { for (const t of T) d.list('trees').push(t); }); };
    return {
      id: 'tree', label: 'Trees', icon: 'tree', key: 'Y', hints: () => [['Click', 'plant'], ['Drag', 'plant many'], ['[ ]', 'brush size']],
      panel: () => [section('Trees and plants', range('Brush', n, (v) => (n = v), { min: 1, max: 30, show: (v) => (v === 1 ? 'one' : v + ' m') }), range('Density', dense, (v) => (dense = v), { min: 1, max: 10 })), ...shelf([['', cat.trees]], () => k, (v) => (k = v), pic.tree)],
      down(m) { S.begin('Plant'); busy = true; L = []; seed = Math.floor(m.x * 131 + m.y * 7) + 1; add(m); }, drag(m) { if (busy) add(m); }, up() { busy = false; S.end(); S.select([]); L = []; },
      press(code) { if (code === 'BracketLeft' || code === 'BracketRight') { n = Math.max(1, Math.min(30, n + (code === 'BracketLeft' ? -1 : 1))); ed.panels(); return true; } return false; },
      draw(c, m) { if (m) ring(c, m.x, m.y, Math.max(0.7, n / 2), Math.max(0.7, n / 2), GO); },
    };
  })();

  // ---------- people, cars and the start ----------
  const alive: Tool = (() => {
    let what = 'person', car = 'wagon', beastKind = 'dog', a = Math.PI / 4, last: Record<string, any> = {};
    const LIFE: [string, string, string][] = [['person', 'Person', 'Somebody to talk to. You write what they say.'], ['guard', 'Guard', 'Armed, on duty, and not your friend.'], ['foe', 'Foes', 'A group that hunts the player.'], ['animal', 'Animal', 'Wild or tame.'], ['car', 'Vehicle', 'One to drive away in.'], ['note', 'Note', 'A sign or letter to read.'], ['mark', 'Marker', 'A place with a name, for the code of your game: a chest, a boss, the end.'], ['start', 'Start', 'Where the player begins.'], ['home', 'Home', 'Where the player wakes up and is safe.']];
    const fresh = (m: Mouse): SpotDoc => { const [x, y] = put(m), seed = Math.floor(Math.random() * 9999); switch (what) { case 'person': return { tag: 'person', x, y, data: { name: 'Sam', lines: ['Nice day for it.', 'Have you seen my dog?'], seed, a } }; case 'guard': return { tag: 'guard', x, y, data: { side: 'guards', kit: 'club', tough: 1, seed, a, ...last } }; case 'foe': return { tag: 'foe', x, y, data: { n: 4 } }; case 'animal': return { tag: 'animal', x, y, data: { kind: beastKind, n: 1 } }; case 'mark': return { tag: 'marker', x, y }; case 'note': return { tag: 'note', x, y, data: { text: 'Keep off the grass.' } }; default: return { tag: 'car.' + car, x, y, data: { a } }; } };
    return {
      id: 'life', label: 'People', icon: 'life', key: 'P', peek: true, floors: true, hints: () => [['Click', what === 'start' || what === 'home' ? 'put it here' : 'add one'], ['R', 'turn']],
      panel: () => [section('People, cars and places', el('div.choice', { style: 'flex-direction:column' }, LIFE.map(([v, t, say]) => { const q = button(t, () => { what = v; ed.panels(); ed.hint(); }, { title: say, style: 'justify-content:flex-start' }); if (v === what) q.classList.add('on'); return q; })), el('p', {}, LIFE.find((l) => l[0] === what)![2])), what === 'car' ? pick('Model', car, cat.cars(), (v) => (car = v)) : '', what === 'animal' ? pick('Kind', beastKind, cat.animals(), (v) => (beastKind = v)) : ''].filter(Boolean) as Node[],
      down(m) { if (ed.level && (what === 'start' || what === 'home' || what === 'car')) { ed.note('This only works on the ground.'); return; } if (what === 'start' || what === 'home') { const p: XY = [Math.round(m.x * 10) / 10, Math.round(m.y * 10) / 10]; S.edit('Move the ' + what, (d) => { d.doc[what as 'start'] = p; }, true); return; } S.edit('Add ' + (LIFE.find((l) => l[0] === what)?.[1] || what).toLowerCase(), (d) => d.add('spots', { ...fresh(m), ...lv() })); ed.selected(); },
      press(code) { if (code === 'KeyR') { a = (a + Math.PI / 4) % (Math.PI * 2); return true; } return false; },
      draw(c, m) { if (!m) return; const [x, y] = put(m); ring(c, x, y, what === 'car' ? 2 : 0.6, what === 'car' ? 2 : 0.6, GO); if (what === 'car' || what === 'person' || what === 'guard') poly(c, [[x, y], [x + Math.cos(a) * 1.6, y + Math.sin(a) * 1.6]], GO, undefined, 2, false); },
    };
  })();

  // ---------- whole towns and places ----------
  const stamp: Tool = (() => {
    let what = 'town', style = 'midtown', r = 90, ground = 'park', seed = Math.floor(Math.random() * 999) + 1; const size = (): XY => (what === 'town' ? [r * 2, r * 2] : GROUNDS[ground].size);
    const ground_ = (m: Mouse) => [Math.round(m.x), Math.round(m.y)] as XY, full = (x: number, y: number) => { const [w, h] = size(); return doc().buildings.some((b) => Math.abs(b.x + b.w / 2 - x) < (w + b.w) / 2 && Math.abs(b.y + b.h / 2 - y) < (h + b.h) / 2); };
    return {
      id: 'town', label: 'Towns', icon: 'town', key: 'N', hints: () => [['Click', what === 'town' ? 'build the whole town here' : 'put it here'], ['R', 'another version']],
      panel: () => [section('Whole places', choice(what, [['town', 'A town'], ['place', 'A place']], (v) => { what = v; ed.panels(); }), ...(what === 'town' ? [pick('Style', style, Object.keys(STYLES), (v) => { style = v; }), range('Size', r, (v) => (r = v), { min: 50, max: 320, step: 10, show: (v) => v * 2 + ' m' })] : [pick('What', ground, Object.keys(GROUNDS), (v) => { ground = v; })]), el('p', {}, what === 'town' ? 'Streets, houses, gardens, lamps and trees, all at once. Change anything afterwards, one piece at a time.' : 'A finished piece of ground. Everything on it can be moved afterwards.'))],
      down(m) { const [x, y] = ground_(m); if (full(x, y)) { ed.note('Something is already built here. Pick an empty spot.'); return; } const n = what === 'town' ? TOWN_NAMES[seed % TOWN_NAMES.length] : nice(ground); try { const part = what === 'town' ? town(doc(), x, y, r, style, n, seed) : place(doc(), x, y, ground, n, seed); S.edit(what === 'town' ? 'Build town' : 'Add ' + n.toLowerCase(), (d) => merge(d, part)); S.select([]); seed++; ed.note(what === 'town' ? `${n}: ${part.buildings.length} buildings` : n); } catch (e: any) { ed.note(e.message || 'That did not work here.'); } ed.selected(); },
      press(code) { if (code === 'KeyR') { seed++; ed.note('Another version: number ' + seed); return true; } return false; },
      draw(c, m) { if (!m) return; const [x, y] = ground_(m), [w, h] = size(), bad = full(x, y), col = bad ? NO : GO; if (what === 'town') ring(c, x, y, r, r, col); else cage(c, x - w / 2, y - h / 2, x + w / 2, y + h / 2, 0, col, bad ? 'rgba(255,106,106,.2)' : 'rgba(255,193,99,.15)'); const a = V.at(x, y); tag(c, what === 'town' ? `${nice(style)}, ${r * 2} m` : nice(ground), a[0], a[1]); },
    };
  })();

  // ---------- erase ----------
  const erase: Tool = (() => {
    type Wild = { x: number; y: number; h: number }; let hot: Ref | null = null, tuft: Wild | null = null, busy = false, gone: Ref[] = [], bare: [number, number, number][] = [];
    /** a house is not taken away from upstairs */ const loose = () => (ed.level ? LOOSE.filter((l) => l !== 'buildings') : LOOSE);
    const under = (m: Mouse, lists?: List[]) => { const r = V.pick(doc(), m.sx, m.sy, lists), w = !r || !LOOSE.includes(r.list) ? V.wild(doc(), m.sx, m.sy) : null; return { r: w ? null : r, w }; };
    const rub = (m: Mouse) => { const { r, w } = under(m, gone.length || bare.length ? loose() : ed.level ? [...loose(), 'patches'] : undefined); if (!r && !w) return; if (r) gone = [...gone, ...withFamily(doc(), [r])]; if (w) bare.push([Math.floor(w.x), Math.floor(w.y), 1]); const G = gone; S.show((d) => { for (const q of G) d.drop(q); if (bare.length) d.list('patches').push(patchOf(undefined, bare)); }); };
    return {
      id: 'erase', label: 'Erase', icon: 'erase', key: 'X', peek: true, floors: true, hints: () => [['Click', 'take away'], ['Drag', 'rub out things, trees and people']],
      panel: () => [section('Erase', el('p', {}, 'Click a thing, a road, a building or a patch of ground to take it away. A house goes together with its garden and fence.'), el('p', {}, 'To clear a wide piece of wild land, take Ground and choose "Clear the land".'), el('p', {}, 'Everything can be brought back with Undo.'))],
      down(m) { S.begin('Erase'); busy = true; gone = []; bare = []; rub(m); }, drag(m) { if (busy) rub(m); }, up() { busy = false; hot = tuft = null; S.end(); S.select([]); ed.selected(); }, move(m) { const u = under(m, ed.level ? [...loose(), 'patches'] : undefined); hot = u.r; tuft = u.w; },
      draw(c) { if (tuft) cage(c, tuft.x - 0.6, tuft.y - 0.6, tuft.x + 0.6, tuft.y + 0.6, tuft.h, NO); else if (hot && (listOf(doc(), hot.list) as any[]).includes(hot.it)) mark(c, hot, NO); }, leave() { hot = tuft = null; },
    };
  })();
  return [select, stamp, ground, road, house, wall, stair, things, tree, alive, erase];
}

/** What can be done with whatever is selected, from the keyboard and from the buttons on the right. */
export function actions(ed: Editor) {
  const S = ed.store; let clip: Ref[] = []; const middle = (l: Ref[]): XY => { const b = l.map((r) => boxOf(r.list, r.it)); return [(Math.min(...b.map((q) => q[0])) + Math.max(...b.map((q) => q[2]))) / 2, (Math.min(...b.map((q) => q[1])) + Math.max(...b.map((q) => q[3]))) / 2]; };
  return {
    remove() { if (S.sel.length) { S.edit('Delete', (d) => { for (const r of d.whole(S.sel)) d.drop(r); }); ed.selected(); } },
    turn() { if (!S.sel.length) return; S.edit('Turn', (d) => { d.sel = S.sel.map((r) => { const it: any = r.it; if (r.list === 'props') return d.swap(r as Ref<'props'>, { ...it, rot: (it.rot + 1) % 4 }); if (r.list === 'buildings') { const n = turned(it); for (const q of family(d.doc, r)) if (q.it !== it) d.swap(q, turnedWith(q.list, q.it as any, it, n)); return d.swap(r as Ref<'buildings'>, n); } if (r.list === 'stairs') { const t = SIDES[(SIDES.indexOf(it.up) + 1) % 4], a = it.up === 'e' || it.up === 'w'; return d.swap(r as Ref<'stairs'>, { ...it, up: t, x: it.x + (a ? 1 : -1), y: it.y + (a ? -1 : 1) }); } if (r.list === 'spots' && it.data && 'a' in it.data) return d.swap(r as Ref<'spots'>, { ...it, data: { ...it.data, a: (it.data.a + Math.PI / 4) % (Math.PI * 2) } }); if (r.list === 'walls') return d.swap(r as Ref<'walls'>, { ...it, side: it.side === 'n' ? 'w' : 'n' }); return r; }); }); ed.selected(); },
    nudge(dx: number, dy: number) { S.edit('Move', (d) => { const m = new Map<any, Ref>(); for (const r of d.whole(S.sel)) m.set(r.it, d.swap(r, moved(r.list, r.it as any, dx, dy))); d.sel = S.sel.map((r) => m.get(r.it)!); }); ed.selected(); },
    duplicate() { if (!S.sel.length) return; const b = S.sel.map((r) => boxOf(r.list, r.it)), w = S.sel.some((r) => r.list === 'buildings') ? Math.ceil(Math.max(...b.map((q) => q[2])) - Math.min(...b.map((q) => q[0]))) + 2 : 1; S.edit('Duplicate', (d) => { d.sel = copy(d, withFamily(S.doc, S.sel), w, 0); }); ed.selected(); },
    copy() { clip = withFamily(S.doc, S.sel); if (clip.length) ed.note(clip.length === 1 ? 'Copied' : `Copied ${clip.length} things`); },
    paste(x: number, y: number) { if (!clip.length) return; const [cx, cy] = middle(clip), loose = clip.every((r) => r.list === 'props' || r.list === 'spots' || r.list === 'walls' || (r.list === 'patches' && (r.it as any).lv)), L = loose ? clip.map((r) => { const it: any = { ...r.it, lv: ed.level }; if (!ed.level) delete it.lv; return { list: r.list, it } as Ref; }) : clip; S.edit('Paste', (d) => { d.sel = copy(d, L, Math.round(x - cx), Math.round(y - cy)); }); ed.selected(); },
    all() { S.select(LOOSE.flatMap((l) => (listOf(S.doc, l) as any[]).filter((it) => ed.view.here(l, it)).map((it) => ({ list: l, it }) as Ref))); ed.selected(); },
  };
}
