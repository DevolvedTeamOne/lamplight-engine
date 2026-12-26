// The listening yard: hear a radio come round two corners, shut a door on it, let it rain on tin and glass, and see how far a clap carries.
//   node build.cjs examples/earshot     makes dist/earshot.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { captions } from '../../modules/captions/index';
import soundModule, { mix, scene, sound } from '../../modules/sound/index';
import type { Module } from '../../src/api';
import { boot } from '../../src/boot';
import { Air, earshot, late, walls } from '../../src/earshot';
import { spawnFighter } from '../../src/humans';
import * as pix from '../../src/pix';
import { yawFrame } from '../../src/util';
import { DOORS, GUARD, PLACES, RADIO, START, land } from './map';

const w = window as any, written = captions({ words: { 'radio.song': ['Music on a radio', 1], shove: ['You clap', 1] } }); mix.onPlay = (n, at) => written.hear(n, at);
const GOLD = '#ffcf6a', FLOOR = '#ff9d1e', VIOLET = '#7a4fe8', INK = '#e8e2d0', DIM = '#9aa3b8';
let radio = true, rain = 0, place = 0, blast = 0, at = 0, panel = true, t = 0, heardT = -9;
/** what is on its way: a name, when it left and when it arrives */ let coming: { name: string; from: number; at: number }[] = [];
/** one noise, spread over the floor: every tile it reaches, how far away it seems from there, and whether it got there through the air */
interface Wave { t: number; r: number; cells: [number, number, number, boolean][] } let waves: Wave[] = [];
const eye = new Air(); let eyeAt = '';

function ripple(g: any, x: number, y: number, r: number, src: string) {
  const cells: Wave['cells'] = [], ear = g.hearing ? earshot(g, x, y, r, src) : null, R = Math.ceil(ear ? ear.r : r); for (let j = Math.floor(y) - R; j <= y + R; j++) for (let i = Math.floor(x) - R; i <= x + R; i++) { const a = i + 0.5, b = j + 0.5, s = Math.hypot(a - x, b - y), d = ear ? ear.far(a, b) : s; if (d < (ear ? ear.r : r)) cells.push([a, b, d, walls(g.world, x, y, a, b) < 0.05 || (!!ear && d < s / Math.pow(0.6, walls(g.world, x, y, a, b, g.hearing?.matter)) - 0.01)]); }
  const reach = ear ? ear.r : r; ear?.done(); waves.push({ t, r: reach, cells }); if (waves.length > 6) waves.shift();
}
const doorsOpen = (g: any) => DOORS.some(([x, y, d]) => g.world.edge(x, y, d) === 5);
function turnDoor(g: any, i: number, open: boolean) { const [x, y, d] = DOORS[i]; if ((g.world.edge(x, y, d) === 5) === open) return; g.world.setEdge(x, y, d, open ? 5 : 4); g.bus.emit('door', { x: x + (d === 'n' ? 0.5 : 0), y: y + (d === 'n' ? 0 : 0.5), open }); }
function boom(g: any, d: number) {
  const p = g.player, k = Math.SQRT1_2 * d; if (d < 40) g.blast(p.x + k, p.y - k, 3, 0, { safe: true }); else { g.sound.play('blast', { x: p.x + k, y: p.y - k }); g.fx.flash(0.35); } coming.push({ name: `Blast, ${d} m`, from: t, at: t + late(d, mix.speed) });
}
function strike(g: any, d: number) { const p = g.player, near = d < 60, x = p.x - d * 0.6, y = p.y - d * 0.8; g.bus.emit('lightning', { x, y, dist: d, near }); g.fx.flash(near ? 0.9 : 0.45); if (near) { g.fx.shake(0.4); (atmos as any).bolt?.(x, y); } coming.push({ name: `Thunder, ${d} m`, from: t, at: t + Math.max(0, d - 12) / (mix.speed || 343) }); }
function guard(g: any) { g.removePerson('guard'); const o = spawnFighter(g, { pid: 'guard', name: 'The guard', ...GUARD, post: { ...GUARD }, kit: 'club', side: 'watch', look: { skin: '#e8b98f', hair: '#6a4428', hairStyle: 'short', top: '#3f5f8a', topKind: 'jacket', legs: '#39415a', shoes: '#241f22' } }); if (o) o.a = GUARD.a; }

/** the rows of the panel: a name, what it is now, what it does */
const ROWS: [name: string, now: (g: any) => string, go: (g: any) => void][] = [
  ['Doors', (g) => (doorsOpen(g) ? 'open' : 'shut'), (g) => { const on = !doorsOpen(g); DOORS.forEach((_, i) => turnDoor(g, i, on)); }],
  ['Radio', () => (radio ? 'on' : 'off'), (g) => { radio = !radio; g.sound.play('radio.on', RADIO); }],
  ['Clap', () => 'see how far', (g) => { const p = g.player; g.sound.play('shove', { x: p.x, y: p.y, pitch: 1.5 }); g.noise(p.x, p.y, 14, 'player'); }],
  ['Rain', () => (rain ? 'on' : 'off'), () => { rain = rain ? 0 : 0.85; }],
  ['Lightning', () => 'beside you', (g) => strike(g, 24)],
  ['Thunder', () => 'a mile off', (g) => strike(g, 1600)],
  ['Blast', () => `${[20, 100, 300][blast]} m`, (g) => { boom(g, [20, 100, 300][blast]); blast = (blast + 1) % 3; }],
  ['Next place', () => PLACES[(place + 1) % PLACES.length].name.replace(/^The /, ''), (g) => { place = (place + 1) % PLACES.length; const q = PLACES[place], p = g.player; p.x = q.x; p.y = q.y; p.vx = p.vy = 0; g.ui.toast(q.name); }],
  ['Sound', () => (mix.paths ? 'now' : 'as before'), (g) => { mix.paths = !mix.paths; mix.speed = mix.paths ? 343 : 0; g.hearing = mix.paths ? {} : null; mix.reset(); }],
];
const box = { x: 0, y: 0, w: 178, row: 15 };
const yard: Module = {
  id: 'yard',
  init(g: any) { Object.assign(g.flags, { noFoes: true, noHorde: true, freezeClock: true, safe: true }); g.hour = 19.3; g.settings.sounds = 2; scene.score.by = () => ''; /* the radio is the music here */ g.handsFull = true; waves = []; coming = []; rain = 0; place = 0; guard(g); g.player.weps = [null, null]; g.weaponDirty?.(); if (!g.bus.yardWired) { g.bus.yardWired = 1; g.bus.on('noise', (e: any) => { if (e.src === 'step' || e.src === 'player') ripple(g, e.x, e.y, e.r, e.src); }); g.bus.on('suspicious', (e: any) => { if (e.o?.pid === 'guard') heardT = t; }); } },
  update(g: any, dt) {
    t += dt; const i = g.input, p = g.player, W = g.weather; g.handsFull = true; W.wet = Math.max(0, Math.min(1, (W.wet || 0) + (rain ? 0.1 : -0.06) * dt)); g.flags.weather = { rain, fog: 0, wet: W.wet, wind: rain ? 0.9 : 0.4 }; p.hp = p.hpMax; p.stam = p.stamMax;
    g.sound.loop('yard.radio', 'radio.song', radio ? { ...RADIO, vol: 1 } : null);
    if (i.hit('KeyH') || i.hit('view')) panel = !panel; let go = -1; ROWS.forEach((_, n) => { if (i.hit('Digit' + (n + 1))) go = n; });
    if (i.hit('up')) at = (at + ROWS.length - 1) % ROWS.length; if (i.hit('down')) at = (at + 1) % ROWS.length; if (i.hit('right') || i.hit('x')) go = at;
    if (panel && !i.pad && i.mx > box.x && i.mx < box.x + box.w) { const n = Math.floor((i.my - box.y) / box.row); if (n >= 0 && n < ROWS.length) { if (i.mvx || i.mvy) at = n; if (i.hit('Mouse0')) go = n; } }
    if (go >= 0) { at = go; ROWS[go][2](g); }
    if (i.hit('KeyE') || i.hit('a')) { let b = -1, bd = 1.9; DOORS.forEach(([x, y, d], n) => { const q = Math.hypot(x + (d === 'n' ? 0.5 : 0) - p.x, y + (d === 'n' ? 0 : 0.5) - p.y); if (q < bd) { bd = q; b = n; } }); if (b >= 0) turnDoor(g, b, g.world.edge(...DOORS[b]) !== 5); }
    waves = waves.filter((q) => t - q.t < q.r / 11 + 0.4); coming = coming.filter((q) => t < q.at + 1.2);
  },
  draw(g: any) {
    const P = g.fx.parts, F = (x: number, y: number, z = 0.04, a = 0) => yawFrame(x, y, z, a), p = g.player;
    for (const q of waves) { const f = (t - q.t) * 11; for (const [x, y, d, open] of q.cells) { const b = f - d, k = b < 0 || b > 3.2 ? 0 : b < 0.5 ? b * 2 : 1 - (b - 0.5) / 2.7; if (k <= 0.05) continue; const s = 0.86 * Math.sqrt(k) * (1 - (d / q.r) * 0.45); P.box(F(x, y), 0, 0, 0, s, s, 0.02, open ? FLOOR : VIOLET, 0.28 + 0.14 * k); } }
    if (!radio) return; const key = `${Math.floor(p.x)},${Math.floor(p.y)},${g.world.version}`; if (key !== eyeAt) { eyeAt = key; eye.flood(g.world, p.x, p.y, 40); }
    const L = line(g), n = Math.min(60, Math.floor(L.d / 0.7)), open = L.open; for (let i = 0; i < n; i++) { const u = ((i + (t * 2.4) % 1) / n) * L.d; let r = u, k = 0; while (k < L.pts.length - 2 && r > L.seg[k]) r -= L.seg[k++]; const a = L.pts[k], b = L.pts[k + 1], f = r / (L.seg[k] || 1), big = 0.13 + 0.05 * Math.sin(t * 5 - i * 0.7); P.box(F(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, 0.05, Math.atan2(b[1] - a[1], b[0] - a[0])), 0, 0, 0, open ? 0.36 : 0.2, big, 0.03, open ? FLOOR : VIOLET, 0.45); }
    const beat = Math.max(0, Math.sin(t * 14.96 / 2)); for (let i = 0; i < 3; i++) { const u = (t * 0.6 + i / 3) % 1; P.box(F(RADIO.x + Math.sin(t * 2 + i * 2) * 0.25, RADIO.y - 0.9, 1 + u * 0.8, 0.78), 0, 0, 0, 0.1 * (1 - u) + 0.03, 0.1 * (1 - u) + 0.03, 0.14 * (1 - u) + 0.04, i % 2 ? GOLD : '#ff8f6a', 0.7 + beat * 0.3); }
  },
  hud(c, W, H, g: any) {
    if (g.ui.screen) return; const p = g.player, off = (r: { x: number; y: number }) => Math.hypot(r.x - p.x, r.y - p.y), q = PLACES.reduce((a, b) => (off(b) < off(a) ? b : a)), away = off(q) > 14, pad = g.input.pad, text = (s: string, x: number, y: number, col = INK, font: any = 'body') => pix.text(c, s, x, y, { c: col, font, shadow: '#0c0e14' });
    // over the guard: does he hear you?
    const o = g.person('guard'); if (o) { const [x, y] = g.ui.scr(o.x, o.y, 2.25), on = o.m !== 'idle' || t - heardT < 2, s = on ? 'Heard you' : 'Hears nothing', l = pix.width(s, 'body'); if (x > (y < 78 ? 130 + l / 2 : -40) && x < W + 40 && g.world.building(o.x, o.y) === g.world.building(p.x, p.y)) { pix.rect(c, x - l / 2 - 4, y - 5, l + 8, 12, on ? '#ff8f3a' : 'rgba(12,14,20,.72)'); pix.text(c, s, x - l / 2, y - 3, { c: on ? '#1b120a' : DIM }); } }
    for (const [i, e] of coming.entries()) { const left = e.at - t, x = W / 2 - 80, y = 50 + i * 20; pix.rect(c, x, y, 160, 16, 'rgba(12,14,20,.8)'); pix.rect(c, x, y + 14, Math.round(160 * Math.min(1, (t - e.from) / Math.max(0.01, e.at - e.from))), 2, GOLD); text(left > 0 ? `${e.name}: ${left.toFixed(1)} s` : `${e.name}: now`, x + 6, y + 3, left > 0 ? INK : GOLD); }
    if (!panel) { text(pad ? 'View: panel' : 'H: panel', W - 70, H - 16, DIM); return; }
    box.x = W - box.w - 8; box.y = 58; const bh = ROWS.length * box.row; pix.rect(c, box.x - 2, box.y - 20, box.w + 4, bh + 53, 'rgba(12,14,20,.84)'); text('The listening yard', box.x + 6, box.y - 17, GOLD, 'head');
    ROWS.forEach(([name, now], n) => { const y = box.y + n * box.row, on = n === at; if (on) pix.rect(c, box.x, y, box.w, box.row - 1, '#f0a83c'); const k = on ? '#17130c' : INK, s = now(g); pix.text(c, pad ? name : `${n + 1}  ${name}`, box.x + 6, y + 1, { c: k }); pix.text(c, s, box.x + box.w - 6 - pix.width(s, 'body'), y + 1, { c: on ? '#17130c' : DIM }); });
    (pad ? ['D-pad: choose    X: do it', 'A: a door    View: hide this'] : ['Click, or press a number', 'E: a door    H: hide this']).forEach((q, n) => text(q, box.x + 6, box.y + bh + 3 + n * 13, DIM));
    // what reaches the ear: the way, the level and the treble of the radio
    const y = H - 84; pix.rect(c, 8, y, 196, 82, '#0c0e14'); text(away ? 'Out and about' : q.name, 14, y + 3, GOLD, 'head'); text(`Echo: ${NAMES[scene.space] || scene.space || 'street'}`, 14, y + 19, DIM);
    if (!radio) { text('The radio is off', 14, y + 32); return; } const L = line(g), h = mix.place(RADIO.x, RADIO.y, 44 * mix.carry), bends = L.bends;
    text(L.d > 44 ? 'The radio is too far away' : L.open ? `Radio: ${L.d.toFixed(0)} m${bends > 0 ? ` round ${bends} ${bends > 1 ? 'corners' : 'corner'}` : ', nothing in between'}` : `Radio: ${L.d.toFixed(0)} m through ${L.k < 1.2 ? 'a wall' : 'the walls'}`, 14, y + 32, L.open ? INK : '#b9a8ff');
    [['Level', Math.min(1, Math.sqrt(h.g) * 1.25)], ['Treble', Math.min(1, Math.max(0, Math.log2(h.f / 160) / 7))]].forEach(([s, v], i) => { const Y = y + 45 + i * 14; text(s as string, 14, Y, DIM); for (let n = 0; n < 12; n++) pix.rect(c, 62 + n * 11, Y + 3, 9, 8, n < Math.round((v as number) * 12) ? (L.open ? GOLD : VIOLET) : '#2b3142'); });
  },
};
const NAMES: Record<string, string> = { open: 'open land', forest: 'woods', corridor: 'corridor', tunnel: 'tunnel', tiled: 'bare, hard walls', soft: 'carpet', big: 'a big room', room: 'a room', closet: 'a closet', street: 'the yard', alley: 'between walls' };
/** the way the radio takes to the ear: round the corners when that is easier than through the walls */
function line(g: any) {
  const p = g.player, d = Math.hypot(RADIO.x - p.x, RADIO.y - p.y), k = walls(g.world, p.x, p.y, RADIO.x, RADIO.y), way = k < 0.05 ? null : eye.to(RADIO.x, RADIO.y, p.x, p.y), round = !!way && (mix.paths || way.bends < 2) && way.d < d / Math.pow(0.6, k) * 1.4, pts: [number, number][] = [[RADIO.x, RADIO.y], ...(round ? [...way!.via].reverse() : []), [p.x, p.y]], seg = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]));
  return { pts, seg, bends: round ? way!.bends : 0, d: seg.reduce((a, b) => a + b, 0), open: k < 0.05 || round, k };
}
boot({ land, sound, atmosphere: atmos, mods: [yard, written, atmosphere, soundModule], saveKey: false, soundOff: () => mix.ctx?.state !== 'running', prepare: (g: any) => { g.hearing = {}; }, begin: (api) => api.newGame() });
Object.assign(w, { mix, scene, sound, rows: ROWS, yardLine: line, DOORS, PLACES, RADIO, GUARD, START, waves: () => waves });
