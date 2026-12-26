// The map editor: paints a town and plays it. It is a page of its own (page.ts), made from the same game, so what you see is what the game shows.
import { SAVE_KEY, TITLE } from '../../game/theme';
import type { Land, Module } from '../../src/api';
import type { Setup } from '../../src/boot';
import { checkMap, landOf, layMap, LANDS, STYLES, type MapDoc, type TownMap } from '../towns/index';
import { carried, download, fileName, keep, kept, playable, pretty, saveName } from './files';
import { floorName, form } from './forms';
import { Glass, button, clear, el, icon, nice, num, pick, range, root, row, text } from '../../src/kit';
import { life } from './life';
import { lots } from './make';
import { isInside, rooms, takeApart } from './rooms';
import { LISTS, Store, blank, joined, listOf, mend, type Box } from './state';
import { actions, tools, type Mouse, type Tool } from './tools';
import { View } from './view';
import { worldDialog } from './world';

export type EditDoc = MapDoc & { /** the name of the map */ title?: string };
/** what puts rooms into the houses, here and on a page that plays the map */ const HOOKS = { inside: rooms() };
const INPUT = /^(INPUT|TEXTAREA|SELECT)$/;
/** spots that can be seen on the map. The others are markers and get a flag */ const KNOWN = /^(person|guard|foe|animal|note|car\..*)$/;

export class Editor {
  store: Store; map: TownMap; view = new View(() => this.g); act = actions(this as Editor); lotStyle = 'suburb'; life = life(() => this.store.doc);
  /** what the engine holds on to: it always answers for the newest version of the map */ land: Land;
  playing = false; tool!: Tool; private tools!: Tool[]; private api: any; private ui: any; private inp: any; private glass = new Glass(); private mouse: Mouse | null = null; private keys = new Set<string>(); private held: '' | 'tool' | 'pan' = ''; private saved = 0; private saveT = 0; private stale = true; private miniT = 0; private noteT = 0;
  private box!: HTMLElement; private bar!: HTMLElement; private side!: HTMLElement; private props!: HTMLElement; private hints!: HTMLElement; private says!: HTMLElement; private where = el('span.where'); private stage = el('b', {}, 'Ground'); private state!: HTMLElement; private mini!: HTMLCanvasElement; private name!: HTMLInputElement; private buttons: Record<string, HTMLButtonElement> = {};
  /** a game with a map of its own has a slot of its own in the browser */ constructor(doc: EditDoc, private slot = '') {
    this.store = new Store(doc); this.map = landOf(doc, HOOKS); const me = this; this.store.onChange = (w) => this.changed(w); this.act = actions(this);
    this.land = { get N() { return me.map.land.N; }, get districts() { return me.map.land.districts; }, get landmarks() { return me.map.land.landmarks; }, get start() { return me.map.land.start; }, get home() { return me.map.land.home; }, genCell: (i, j) => me.map.land.genCell(i, j), districtAt: (x, y) => me.map.land.districtAt(x, y), paintMap: (...a) => me.map.land.paintMap(...a), land: (x, y) => me.map.land.land?.(x, y) || {} } as Land;
  }
  get g(): any { return (window as any).g; } get doc() { return this.store.doc as EditDoc; } get title() { return this.doc.title || 'My town'; } get level() { return this.view.level; }

  // ---------- starting ----------
  begin(api: any) {
    this.api = api; const w = window as any; this.ui = w.ui; this.inp = w.inp; this.tools = tools(this); this.tool = this.tools[0]; this.build(); const cross = this.ui.cursor; this.ui.cursor = (c: any) => { if (!this.box.isConnected || this.playing) cross.call(this.ui, c); };
    this.edit(this.doc.start[0], this.doc.start[1]); document.getElementById('c')!.style.pointerEvents = 'auto'; Object.assign(w, { editor: this });
    void kept(this.slot + 'now').then((d) => { if (!d || this.store.rev) return; const m = mend(d); if ('doc' in m) { this.open(m.doc as EditDoc); this.note('Welcome back. This is your last map.'); } });
  }
  private build() {
    const T = (id: string, label: string, go: () => void, o: any = {}) => (this.buttons[id] = button(label, go, o)), B = this.box = root('editor'); document.title = 'Map editor';
    this.name = el('input.name' as 'input', { value: this.title, title: 'The name of this map', onchange: () => { this.store.edit('Rename map', (d) => ((d.doc as EditDoc).title = this.name.value.trim() || 'My town'), true); } });
    const undo = T('undo', '', () => this.step('undo'), { title: 'Undo (Ctrl Z)' }), redo = T('redo', '', () => this.step('redo'), { title: 'Redo (Ctrl Y)' }), play = T('play', '', () => this.play(), { title: 'Play from the start (F5). With Shift: from here', className: 'go' }); undo.append(icon('undo', 16)); redo.append(icon('redo', 16)); play.append(icon('play', 13), 'Play');
    this.state = el('span.state'); this.bar = el('nav.panel.tools.edit', {}, this.tools.map((t) => { const b = button(icon(t.icon), () => this.use(t.id), { title: `${t.label} (${t.key})` }); b.append(t.label); b.dataset.tool = t.id; return b; }));
    this.side = el('div.panel.side.edit'); this.props = el('div.panel.props.edit', { hidden: true }); this.hints = el('div.panel.hint.edit'); this.says = el('div.panel.note', { role: 'status' }); this.mini = el('canvas', { width: 352, height: 352, title: 'Click to go there' });
    this.mini.onpointerdown = this.mini.onpointermove = (e) => { if (!(e.buttons & 1)) return; const r = this.mini.getBoundingClientRect(), N = this.doc.cells * 64; this.view.x = (e.clientX - r.left) / r.width * N; this.view.y = (e.clientY - r.top) / r.height * N; };
    const day = el('input', { type: 'range', min: '0', max: '23.5', step: '0.5', value: '13', title: 'Time of day', style: 'width:110px', oninput: () => (this.view.hour = +day.value) });
    const stop = button(icon('stop', 13), () => this.stop(), { title: 'Back to the editor (F2)', className: 'go' }); stop.append('Back to editing'); const again = button('Start over', () => this.play());
    B.append(this.glass.cv, el('header.panel.top.edit', {}, icon('town', 22, '#f0a83c'), this.name, this.state, undo, redo, el('span.floors', { title: 'The floor you work on (Page up, Page down)' }, button('▼', () => this.floor(this.level - 1), { title: 'One floor down (Page down)' }), this.stage, button('▲', () => this.floor(this.level + 1), { title: 'One floor up (Page up)' })), el('span.gap'), el('label.row', { style: 'margin:0 8px;grid-template-columns:auto auto' }, el('span', {}, 'Time'), day), T('new', 'New', () => this.newDialog()), T('world', 'World', () => worldDialog(this), { title: 'A whole country from a few numbers' }), T('open', 'Open', () => this.openDialog()), T('check', 'Check', () => this.checkDialog(), { title: 'Look for places nobody can reach and names nobody knows' }), T('save', 'Save and share', () => this.shareDialog()), T('help', '?', () => this.helpDialog(), { title: 'Help' }), play), this.bar, this.side, this.props, el('div.panel.mini.edit', {}, this.mini), this.hints, this.says, el('div.panel.during', {}, stop, again));
    const G = this.glass.cv; G.onpointerdown = (e) => this.down(e); G.onpointermove = (e) => this.move(e); G.onpointerup = (e) => this.up(e); G.onpointercancel = (e) => this.up(e); G.onpointerleave = () => { if (!this.held) this.mouse = null; }; G.ondblclick = () => this.tool.double?.(this.mouse!); G.oncontextmenu = (e) => e.preventDefault(); G.addEventListener('wheel', (e) => { e.preventDefault(); this.view.zoomBy(e.deltaY < 0 ? 1 : -1, e.clientX, e.clientY); }, { passive: false });
    addEventListener('keydown', (e) => this.press(e), true); addEventListener('keyup', (e) => { this.keys.delete(e.code); if (!this.playing) e.stopPropagation(); }, true); addEventListener('blur', () => this.keys.clear());
    addEventListener('beforeunload', () => { if (this.store.rev !== this.saved) void keep(this.slot + 'now', this.doc); });
    B.addEventListener('dragover', (e) => e.preventDefault()); B.addEventListener('drop', (e) => { e.preventDefault(); const f = e.dataTransfer?.files[0]; if (f) void f.text().then((t) => this.read(t)); });
  }

  // ---------- between editing and playing ----------
  private screen() { const me = this; return { id: 'editor', opaque: false, draw() { me.paint(); }, update(_i: any, dt: number) { me.tick(dt); } }; }
  /** Freezes the world and shows the tools. */
  edit(x?: number, y?: number, level = 0) { if (x !== undefined) { this.view.x = x; this.view.y = y!; } this.playing = false; this.box.classList.remove('playing'); this.life.still = true; this.view.level = 0; this.stage.textContent = floorName(0); this.api.newGame(); this.g.flags.noFoes = this.g.flags.freezeClock = true; this.g.people = []; this.g.foes = []; this.g.animals = []; this.ui.fadeV = 0; this.ui.fade(0, 0.01); this.ui.toasts = []; this.ui.cards = []; this.ui.goal('', null); this.ui.open(this.screen()); this.g.world.focus(this.view.x, this.view.y, true); this.panels(); this.selected(); this.hint(); if (level) this.floor(level); }
  /** Starts the game on this map: at the start, or right here. */
  play(here = false) { const level = here ? this.level : 0;
    this.tool.leave?.(); this.store.end(); (document.activeElement as HTMLElement | null)?.blur?.(); this.keys.clear(); this.playing = true; this.box.classList.add('playing'); this.life.still = false; this.life.load!({}); this.api.newGame(); const g = this.g; g.hour = this.view.hour;
    if (level) g.goLevel(level, this.view.x, this.view.y); let [x, y] = here ? [this.view.x, this.view.y] : this.doc.start; const s = g.world.slide(x, y, 0.4); x = s.x; y = s.y; if (here) { g.player.x = x; g.player.y = y; g.cam.x = x; g.cam.y = y; g.world.focus(x, y, true); } this.glass.fresh(); this.ui.toast?.('Press F2 to go back to editing'); (document.getElementById('c') as HTMLElement).focus();
  }
  stop() { if (!this.playing) return; const p = this.g.player; this.edit(p.x, p.y, this.g.world.level); }

  // ---------- every frame ----------
  private tick(dt: number) {
    const k = this.keys, v = this.view, n = 900 * dt * (k.has('ShiftLeft') ? 2.5 : 1), sx = +(k.has('KeyD') || k.has('ArrowRight')) - +(k.has('KeyA') || k.has('ArrowLeft')), sy = +(k.has('KeyS') || k.has('ArrowDown')) - +(k.has('KeyW') || k.has('ArrowUp')); if (sx || sy) v.pan(-sx * n, -sy * n);
    if (this.mouse) { [this.mouse.x, this.mouse.y] = v.ground(this.mouse.sx, this.mouse.sy); if (!this.held && this.tool.peek) v.cut = v.roofAt(this.doc, this.mouse.sx, this.mouse.sy); else if (!this.tool.peek) v.cut = 0; } else if (!this.tool.peek) v.cut = 0;
    const m = this.mouse, spot = m ? `x ${Math.round(m.x)}, y ${Math.round(m.y)}` : ''; if (this.where.textContent !== spot) this.where.textContent = spot; v.eye = m; v.apply(dt, true); if ((this.saveT += dt) > 2) { this.saveT = 0; if (this.store.rev !== this.saved && !this.store.busy) { const r = this.store.rev; void keep(this.slot + 'now', this.doc).then((ok) => { this.saved = r; this.state.textContent = ok ? 'Saved' : 'Not saved'; this.state.title = ok ? 'Kept in this browser. Use "Save and share" for a file.' : 'This browser does not let the page keep anything. Use "Save and share" for a file.'; }); } }
    if ((this.miniT += dt) > (this.stale ? 0.4 : 0.1)) { this.miniT = 0; this.drawMini(); }
  }
  private paint() { const c = this.glass.fresh(); if (this.playing) return; this.tool.draw?.(c, this.mouse); for (const s of this.doc.spots) if (!KNOWN.test(s.tag) && ((s as any).lv || 0) === this.level) this.flag(c, [s.x, s.y], s.tag, '#8fd0ff'); if (this.level) return; this.flag(c, this.doc.start, 'Start'); if (Math.hypot(this.doc.home[0] - this.doc.start[0], this.doc.home[1] - this.doc.start[1]) > 2) this.flag(c, this.doc.home, 'Home'); }
  private flag(c: CanvasRenderingContext2D, p: number[], s: string, colour = '#7fe0a0') { const [x, y] = this.view.at(p[0], p[1]), z = this.view.at(p[0], p[1], 2.4); if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) return; c.strokeStyle = c.fillStyle = colour; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(z[0], z[1]); c.stroke(); c.font = '600 12px system-ui, sans-serif'; const w = c.measureText(s).width; c.fillRect(z[0], z[1], w + 10, 17); c.fillStyle = '#102018'; c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillText(s, z[0] + 5, z[1] + 9); }
  private back = document.createElement('canvas');
  private drawMini() {
    const c = this.mini.getContext('2d')!, N = this.doc.cells * 64, s = this.mini.width; if (this.stale) { this.stale = false; this.back.width = this.back.height = s; this.map.land.paintMap(this.back.getContext('2d')!, 0, 0, N, N, s, s); } c.drawImage(this.back, 0, 0);
    const k = s / N, v = this.view, q = [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].map(([a, b]) => v.ground(a, b)); c.strokeStyle = '#1b2331'; c.lineWidth = 5; c.beginPath(); for (const [x, y] of q) c.lineTo(x * k, y * k); c.closePath(); c.stroke(); c.strokeStyle = '#ffc163'; c.lineWidth = 2.5; c.stroke(); c.fillStyle = '#1f8f4c'; c.fillRect(this.doc.start[0] * k - 4, this.doc.start[1] * k - 4, 8, 8);
  }
  /** the map is different now: hand it to the engine and rebuild what is in view */
  private changed(where: Box[] | null) {
    this.map = landOf(this.doc, HOOKS); this.stale = true; if (this.state) this.state.textContent = '...'; const w = this.g?.world; if (w && !this.playing) { if (!where) { w.cells.clear(); w.fill(false); w.queue = [...new Set([...w.queue, ...w.meshes.keys()])]; } else if (where.length) for (const b of groups(where)) w.refresh(b[0] - 5, b[1] - 5, b[2] + 5, b[3] + 5); }
    if (this.buttons.undo) { const s = this.store; this.buttons.undo.disabled = s.canUndo === null; this.buttons.redo.disabled = s.canRedo === null; this.buttons.undo.title = s.canUndo ? `Undo: ${s.canUndo} (Ctrl Z)` : 'Nothing to undo'; this.buttons.redo.title = s.canRedo ? `Redo: ${s.canRedo} (Ctrl Y)` : 'Nothing to redo'; }
  }

  // ---------- mouse and keys ----------
  private at(e: PointerEvent): Mouse { const [x, y] = this.view.ground(e.clientX, e.clientY); return { sx: e.clientX, sy: e.clientY, x, y, shift: e.shiftKey, ctrl: e.ctrlKey || e.metaKey, alt: e.altKey }; }
  private down(e: PointerEvent) { this.glass.cv.setPointerCapture(e.pointerId); (document.activeElement as HTMLElement | null)?.blur?.(); this.mouse = this.at(e); if (e.button === 0 && !this.keys.has('Space')) { this.held = 'tool'; this.tool.down?.(this.mouse); } else { this.held = 'pan'; this.glass.cv.style.cursor = 'grabbing'; } }
  private move(e: PointerEvent) { const was = this.mouse, m = (this.mouse = this.at(e)); if (this.held === 'pan' && was) this.view.pan(m.sx - was.sx, m.sy - was.sy); else if (this.held === 'tool') this.tool.drag?.(m); else this.tool.move?.(m); }
  private up(e: PointerEvent) { this.mouse = this.at(e); if (this.held === 'tool') this.tool.up?.(this.mouse); this.held = ''; this.glass.cv.style.cursor = ''; }
  private press(e: KeyboardEvent) {
    if (e.code === 'F2' && this.playing) { e.preventDefault(); e.stopPropagation(); this.stop(); return; } if (this.playing) return; e.stopPropagation(); if (document.querySelector('.ed dialog[open]')) return;
    const typing = INPUT.test((e.target as HTMLElement)?.tagName || '') && !/range|checkbox|color/.test((e.target as HTMLInputElement).type || ''); if (typing) { if (e.code === 'Escape' || (e.code === 'Enter' && (e.target as HTMLElement).tagName === 'INPUT')) (e.target as HTMLElement).blur(); return; }
    const mod = e.ctrlKey || e.metaKey, c = e.code, eat = () => e.preventDefault(); if (c === 'F5' && !mod) { eat(); this.play(e.shiftKey); return; }
    if (mod) { const act: Record<string, () => void> = { KeyZ: () => this.step(e.shiftKey ? 'redo' : 'undo'), KeyY: () => this.step('redo'), KeyD: () => this.act.duplicate(), KeyC: () => this.act.copy(), KeyV: () => { const m = this.mouse; this.act.paste(m ? m.x : this.view.x, m ? m.y : this.view.y); }, KeyX: () => { this.act.copy(); this.act.remove(); }, KeyA: () => this.act.all(), KeyS: () => this.shareDialog() }; if (act[c]) { eat(); act[c](); } return; }
    if (c === 'PageUp' || c === 'PageDown') { eat(); this.floor(this.level + (c === 'PageUp' ? 1 : -1)); return; }
    if (this.tool.press?.(c, e)) { eat(); return; } if (this.store.sel.length && c.startsWith('Arrow')) { eat(); const d = { ArrowLeft: [-1, 1], ArrowRight: [1, -1], ArrowUp: [-1, -1], ArrowDown: [1, 1] }[c]!, n = e.shiftKey ? 5 : this.store.sel.some((r) => r.list === 'buildings' || r.list === 'walls' || r.list === 'patches' || r.list === 'stairs') ? 1 : 0.25; if (Math.abs(d[0]) + Math.abs(d[1])) this.act.nudge(d[0] * n, d[1] * n); return; }
    if (c === 'Delete' || c === 'Backspace') { eat(); this.act.remove(); return; } if (c === 'KeyR') { this.act.turn(); return; } if (c === 'Escape') { if (this.store.sel.length) { this.store.select([]); this.selected(); } else this.use('select'); return; } if (c === 'Equal' || c === 'NumpadAdd') this.view.zoomBy(1); if (c === 'Minus' || c === 'NumpadSubtract') this.view.zoomBy(-1);
    if (c === 'Space' || c.startsWith('Arrow')) eat(); if (!e.repeat) { const t = this.tools.find((q) => 'Key' + q.key === c); if (t) this.use(t.id); } this.keys.add(c);
  }
  use(id: string) { const t = this.tools.find((q) => q.id === id); if (!t) return; if (t !== this.tool) { this.tool.leave?.(); this.tool = t; if (id !== 'select') this.store.select([]); this.side.scrollTop = 0; if (!t.floors && this.level) this.floor(0); } this.view.cut = 0; this.panels(); this.selected(); this.hint(); }
  /** Goes to another floor: 1 is upstairs, -1 the cellar. */
  floor(l: number) { l = Math.max(-3, Math.min(8, l)); if (l === this.level) return; if (this.store.busy) this.store.end(); this.view.level = l; const g = this.g; g.goLevel(l, this.view.x, this.view.y); this.stage.textContent = floorName(l); this.store.select(this.store.sel.filter((r) => this.view.here(r.list, r.it))); if (l && !this.tool.floors) this.use('select'); else { this.panels(); this.selected(); } }
  step(k: 'undo' | 'redo') { const s = this.store, l = k === 'undo' ? s.canUndo : s.canRedo; s[k](); if (l) this.note((k === 'undo' ? 'Undone: ' : 'Done again: ') + l.toLowerCase()); this.name.value = this.title; this.selected(); }

  // ---------- panels ----------
  panels() { for (const b of this.bar.children) b.classList.toggle('on', (b as HTMLElement).dataset.tool === this.tool.id); clear(this.side, ...this.tool.panel()); }
  selected() { if (!this.props) return; const f = form(this); this.props.hidden = !f.length; clear(this.props, ...f); this.hint(); }
  hint() { if (this.hints) clear(this.hints, ...this.tool.hints().filter((h) => h[0] || h[1]).map(([k, t]) => { const s = el('span', {}, k ? el('b', {}, k + ' ') : null, t); return s; }), this.where); }
  note(s: string) { this.says.textContent = s; this.says.classList.add('show'); clearTimeout(this.noteT); this.noteT = setTimeout(() => this.says.classList.remove('show'), 2600) as unknown as number; }

  // ---------- what the buttons on the right ask for ----------
  unpack(b: { id: number }) {
    const old = this.store.sel[0], it = old?.it as any; if (it?.id !== b.id) return; const all = takeApart(this.doc, it, HOOKS.inside);
    this.store.edit('Take apart', (d) => { d.sel = [d.swap(old, { ...it, bare: 'all' })]; for (const l of ['patches', 'walls', 'props', 'stairs'] as const) (d.list(l) as any[]).push(...all[l]); }); this.note(`${all.props.length} things and ${all.walls.length} pieces of wall to move around`); this.selected();
  }
  refurnish(b: { id: number }) { this.store.edit('Furnish again', (d) => { const old = this.store.sel[0], it = { ...(old.it as any) }; delete it.bare; for (const l of LISTS) if (l !== 'buildings' && listOf(d.doc, l).some((p) => isInside(it, l, p))) (d.doc as any)[l] = listOf(d.doc, l).filter((p) => !isInside(it, l, p)); d.sel = [d.swap(old, it)]; }); this.selected(); }
  fillStreet(s: any) { let n = 0; this.store.edit('Add houses', (d) => { n = lots(d, s, this.lotStyle, s.id + this.store.rev); }); this.note(n ? `${n} buildings` : 'There is no room left along this road.'); this.selected(); }

  // ---------- maps in and out ----------
  open(doc: EditDoc) { this.store.open(doc); this.name.value = this.title; const w = this.g.world; w.cells.clear(); this.edit(doc.start[0], doc.start[1]); }
  /** opens the text of a map file */
  read(t: string) { let d: any; try { d = JSON.parse(t); } catch { this.note('This file is not a map: it is not JSON.'); return false; } const m = mend(d); if ('error' in m) { this.note(m.error); return false; } this.open(m.doc as EditDoc); this.note('Opened ' + this.title); return true; }
  /** the map that is open now can be had back from the Open dialog */ keepOld() { void keep(this.slot + 'before', this.doc); }
  dialog(title: string, ...kids: any[]) { const d = el('dialog', { 'aria-label': title }, el('h2', { style: 'margin-bottom:14px' }, title), ...kids); this.box.append(d); d.addEventListener('close', () => d.remove()); d.showModal(); return d; }
  private newDialog() {
    let name = 'My town', land = 'green', cells = 16, style = '', r = 150, seed = Math.floor(Math.random() * 900) + 1; const prev = el('canvas', { width: 320, height: 320, style: 'width:260px;height:260px;background:#10151f' });
    const make = (): EditDoc => { const m = cells * 32, c = { name: 'Open country', region: this.doc.country.region }; if (!style) return { ...blank({ cells, land, seed, country: c }), title: name }; return { ...layMap({ seed, cells, land, region: c.region, country: c, towns: [{ id: 'town1', name, style, x: m, y: m, r: Math.min(r, m - 60) }], start: [m, m], home: [m, m] }), title: name }; }, show = () => { const d = make(), N = d.cells * 64; landOf(d).land.paintMap(prev.getContext('2d')!, 0, 0, N, N, 320, 320); }; show();
    const go = () => { d.close(); const doc = make(); void keep(this.slot + 'before', this.doc); this.open(doc); }, d = this.dialog('New map', el('div', { style: 'display:grid;grid-template-columns:1fr auto;gap:20px' }, el('div', {}, text('Name', name, (v) => (name = v || name)), pick('Country', land, Object.keys(LANDS), (v) => { land = v; show(); }), pick('Size', String(cells), [['8', 'Small, 0.5 km'], ['16', 'Middle, 1 km'], ['32', 'Large, 2 km'], ['64', 'Huge, 4 km']], (v) => { cells = +v; show(); }), pick('Begin with', style, [['', 'Empty land'], ...Object.keys(STYLES).map((s): [string, string] => [s, 'A town: ' + nice(s).toLowerCase()])], (v) => { style = v; show(); }), range('Town size', r, (v) => { r = v; show(); }, { min: 60, max: 320, step: 10, show: (v) => v * 2 + ' m' }), row('Version', button('Another one', () => { seed++; show(); }))), prev), el('p', { style: 'margin-top:12px' }, 'The map you have open now is replaced. Save it first if you want to keep it.'), el('div.btns', {}, button('Cancel', () => d.close()), button('Make this map', go, { className: 'go' })));
  }
  private openDialog() {
    const f = el('input', { type: 'file', accept: '.json,application/json', onchange: () => { const x = f.files?.[0]; if (x) void x.text().then((t) => { if (this.read(t)) d.close(); }); } }), d = this.dialog('Open a map', el('p', {}, 'Choose a map file (.json). You can also drop one anywhere on the editor.'), f, el('div.btns', {}, button('The map from before', () => void kept(this.slot + 'before').then((v) => { const m = mend(v); if ('doc' in m) { d.close(); this.open(m.doc as EditDoc); } else this.note('There is no map from before.'); }), { title: 'The one that was open when you last made a new map' }), button('Cancel', () => d.close())));
  }
  private shareDialog() {
    const n = fileName(this.title), done = (s: string) => { d.close(); this.note(s); }, d = this.dialog('Save and share', el('p', {}, 'Your map is kept in this browser while you work. These make a copy that lasts.'),
      el('section', {}, el('h3', {}, 'Map file'), el('p', {}, 'Open it again here, give it to somebody, or put it into your own game.'), button(`Save ${n}.json`, () => { download(n + '.json', pretty(this.doc), 'application/json'); done('Saved ' + n + '.json'); }, { className: 'go' })),
      el('section', {}, el('h3', {}, 'Playable page'), el('p', {}, 'One file that starts your map as a game. It works by double click and on any website.'), button(`Save ${n}.html`, () => { download(n + '.html', playable(this.doc, this.title), 'text/html'); done('Saved ' + n + '.html'); })), el('div.btns', {}, button('Close', () => d.close())));
  }
  private checkDialog() {
    const list = problems(this.map), d = this.dialog('Check the map', el('p', {}, list.length ? 'These places may need another look.' : 'Nothing wrong was found. Everything can be reached from the start.'), el('div', {}, list.slice(0, 60).map((p) => { const b = button(p.text, () => { if (p.x === undefined) return; d.close(); this.view.x = p.x; this.view.y = p.y!; }, { style: 'display:block;width:100%;text-align:left;margin-bottom:4px' }); b.disabled = p.x === undefined; return b; })), el('div.btns', {}, button('Close', () => d.close())));
  }
  private helpDialog() {
    const K = (k: string, t: string) => el('tr', {}, el('td', {}, el('kbd', {}, k)), el('td', {}, t)), d = this.dialog('How it works', el('p', {}, 'Pick a tool on the left, then work on the map. Press Play to walk through it, and come back whenever you like.'), el('div', { style: 'display:grid;grid-template-columns:1fr 1fr;gap:18px' }, el('table', {}, ...this.tools.map((t) => K(t.key, t.label))), el('table', {}, K('W A S D', 'move the view'), K('Wheel', 'zoom'), K('Right drag', 'move the view'), K('F5', 'play from the start'), K('Shift F5', 'play from here'), K('F2', 'back to editing'), K('Page up, down', 'another floor'), K('Ctrl Z', 'undo'), K('Ctrl Y', 'redo'), K('Ctrl C, V', 'copy, paste'), K('R', 'turn'), K('Del', 'delete'))), el('div.btns', {}, button('Close', () => d.close(), { className: 'go' })));
  }
}
/** Boxes that lie close together become one, so that a long road does not rebuild the whole town around it. */
function groups(b: Box[]): Box[] { if (b.length < 2) return b; if (b.length > 60) return [joined(b)]; const out: Box[] = []; for (const q of b) { const i = out.findIndex((o) => q[0] <= o[2] + 8 && q[2] >= o[0] - 8 && q[1] <= o[3] + 8 && q[3] >= o[1] - 8); if (i >= 0) out[i] = joined([out[i], q]); else out.push(q); } return out; }
export interface Problem { text: string; x?: number; y?: number }
function problems(m: TownMap): Problem[] { try { return checkMap(m.land).map((text) => { const at = /(\d+),(\d+)/.exec(text); return at && !text.startsWith('Cell') ? { text, x: +at[1], y: +at[2] } : { text }; }); } catch (e: any) { return [{ text: 'The check itself failed: ' + (e.message || e) }]; } }

/** Changes the setup of a game into that of the editor, or of a page that plays one map. `mods` are the modules that work on any map. */
export function editor(setup: Setup, mods: Module[]) {
  const c = carried(), m = c && mend(c); void num; void TITLE;
  if (m && 'doc' in m) { const doc = m.doc as EditDoc, map = landOf(doc, HOOKS); setup.land = map.land; setup.mods = insert(mods, life(() => doc)); setup.saveKey = saveName(doc.title || 'town'); setup.backdrop = undefined; setup.begin = (api) => { if (!api.load()) api.newGame(); }; return; }
  const own = setup.doc ? mend(setup.doc) : null, ed = new Editor(own && 'doc' in own ? (own.doc as EditDoc) : first(), own ? SAVE_KEY + '.' : ''); setup.land = ed.land; setup.mods = insert(mods, ed.life); setup.saveKey = false; setup.backdrop = undefined; setup.begin = (api) => ed.begin(api);
}
/** before the atmosphere and the sound, which look at what the others did */
const insert = (l: Module[], m: Module) => { const i = l.findIndex((q) => q.id === 'atmosphere' || q.id === 'sound'); return i < 0 ? [...l, m] : [...l.slice(0, i), m, ...l.slice(i)]; };
/** what a newcomer sees: a small town to change, rather than an empty field */
function first(): EditDoc { return { ...layMap({ seed: 12, cells: 16, region: 'home', country: { name: 'Open country', region: 'home' }, land: 'green', towns: [{ id: 'town1', name: 'Firstbrook', style: 'suburb', x: 512, y: 512, r: 110, landmarks: [{ id: 'park1', name: 'Firstbrook Park', ground: 'park' }] }], start: 'park1', home: 'park1' }), title: 'Firstbrook' }; }
