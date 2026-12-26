// Fishing, as a module of this game: press the key at the water, wait, strike when it bites, then reel. The rules are in fish.ts.
import type { Game, Module } from '../../src/api';
import { menu } from '../../src/menu';
import * as pix from '../../src/pix';
import { Rng, yawFrame } from '../../src/util';
import { RODS } from './data';
import { BOOT, FISH, Fight, biting, pick, size, type Water } from './fish';
import './icons';
import { AT, waterAt } from './map';

interface Line { phase: 'wait' | 'bite' | 'fight'; at: Water; x: number; y: number; from: { x: number; y: number }; a: number; t: number; fish: string; fight?: Fight; tick: number }
/** what is saved: how many of each kind, and the longest */ type Log = Record<string, { n: number; cm: number }>;
let G: Game, R = new Rng(.5), line: Line | null = null, log: Log = {}, waiting = 0;

const rod = (g: Game) => RODS.find(([k]) => g.has(k)), lit = (g: Game) => g.stage > 0;
const sea = (g: Game) => ({ hour: g.hour, rain: g.weather.rain > .15, lit: lit(g), good: g.has('cutbait') > 0 });
/** the nearest water in front of the player, or beside them */
function aim(g: Game) {
  const p = g.player; if (g.world.level || g.world.indoor(p.x, p.y)) return null;
  for (const turn of [0, .5, -.5, 1, -1, 1.6, -1.6, 2.4, -2.4, 3.1]) { const a = p.a + turn, cx = Math.cos(a), cy = Math.sin(a); for (const d of [1, 1.6, 2.2]) if (waterAt(p.x + cx * d, p.y + cy * d)) { const far = d + 2.2, k = waterAt(p.x + cx * far, p.y + cy * far) ? far : d + .5, x = p.x + cx * k, y = p.y + cy * k, at = waterAt(x, y); if (at) return { x, y, at, a }; } }
  return null;
}
const splash = (x: number, y: number, n = 8) => { G.fx.burst('frost', x, y, .1, n, { up: 1.6, sp: 1.2, c: '#dff0f4', life: .5 }); G.sound.play('step.water', { x, y, pitch: .8 + Math.random() * .4 }); };

function cast(g: Game, w: NonNullable<ReturnType<typeof aim>>) {
  if (!g.has('worm') && !g.has('cutbait')) { g.ui.toast('No bait. Osk has a bucket of worms on the quay', 'worm'); g.sound.play('ui.back'); return; }
  line = { ...w, phase: 'wait', from: { x: g.player.x, y: g.player.y }, t: (3 + R.f() * 6) / (1 + g.stat('bite') / 100), fish: '', tick: 0 };
  g.player.anim = { k: 'fish', t: 0, d: 1e9 }; // any name the engine does not know keeps the hands busy until we say so
  g.sound.play('swing.light'); splash(w.x, w.y, 5); g.bus.emit('fish.cast', { at: w.at });
}
function stop(g: Game) { line = null; if (g.player.anim.k === 'fish') g.player.anim = { k: 'none', t: 0, d: 1 }; }
/** the hook is in: use up a bait and find out what it is */
function strike(g: Game, l: Line) {
  const s = sea(g), bait = s.good ? 'cutbait' : 'worm'; l.fish = pick(R, l.at, s); g.give(bait, -1); splash(l.x, l.y, 14); g.fx.rumble(.3, .6, 160);
  if (l.fish === BOOT) { stop(g); g.give(BOOT, 1); g.ui.toast('Something heavy, and it does not fight', 'boot'); g.bus.emit('fish.boot', {}); return; }
  l.phase = 'fight'; l.fight = new Fight(R, FISH[l.fish].pull, rod(g)![1] * (1 + g.stat('line') / 100)); g.bus.emit('fish.hooked', { id: l.fish });
}
function land(g: Game, id: string) {
  const cm = size(R, id), old = log[id], first = !old, best = !old || cm > old.cm; log[id] = { n: (old?.n || 0) + 1, cm: Math.max(cm, old?.cm || 0) };
  g.give(id, 1); g.sound.play(first ? 'card.found' : 'goal.done'); g.ui.card(card(id, cm, first ? 'New in your fish book' : best ? 'Your longest so far' : ''));
  g.bus.emit('fish.caught', { id, cm, first, kinds: Object.keys(log).length }); g.saveSoon();
}

// ---------- pictures ----------
/** a fish in pixels, w wide, looking left */
function drawFish(c: CanvasRenderingContext2D, id: string, x: number, y: number, w: number, known = true) {
  const f = FISH[id], thin = id === 'eel' ? .13 : id === 'flounder' ? .5 : id === 'squid' ? .26 : id === 'carp' || id === 'tench' ? .4 : .32, h = w * thin, body = w * .8, [top, low] = known ? f.c : ['#26323c', '#26323c'];
  for (let i = 0; i < body; i++) { const k = Math.sin(Math.PI * ((i + 1) / (body + 2)) ** .75) * h / 2; pix.rect(c, x + i, y - k, 1, Math.ceil(k * 1.2), top); pix.rect(c, x + i, y + k * .2, 1, Math.ceil(k * .8), low); if (known && id === 'mackerel' && i % 5 === 1 && i > body * .25) pix.rect(c, x + i, y - k, 1, k * .8, '#184a50'); }
  for (let i = 0; i < w * .22; i++) { const k = 1 + i * (thin + .25) * .7; pix.rect(c, x + body - 2 + i, y - k, 1, k * 2, top); }
  if (!known) return; pix.rect(c, x + body * .14, y - h * .16, 2, 2, '#12181e'); if (id === 'perch') pix.rect(c, x + body * .5, y + h * .4, w * .12, 2, '#d8503a'); if (id === 'moonfin') for (let i = 0; i < 6; i++) pix.rect(c, x + body * (.3 + i * .1), y - h * .1 + (i % 2) * 3, 1, 1, '#ffffff');
}
/** what slides in at the edge of the screen */
const card = (id: string, cm: number, note: string) => { const w = 132, h = 92; return { w, h, life: 4, draw(c: CanvasRenderingContext2D, x: number, y: number, t: number) { const f = FISH[id]; pix.rect(c, x, y, w, h, '#1c3a48'); for (let i = 0; i < 7; i++) pix.rect(c, x + 8 + ((i * 37 + t * 6) % 112), y + 32 + (i * 13) % 30, 9, 1, '#2f5a6a'); pix.frame(c, x, y, w, h, f.value > 90 ? 'gold' : f.value > 24 ? 'silver' : f.value > 12 ? 'bronze' : 'steel', t); pix.text(c, f.name, x + 8, y + 6, { c: pix.CREAM }); pix.text(c, cm + ' cm', x + w - 8, y + 6, { align: 'right', c: pix.LAMP }); drawFish(c, id, x + 24, y + 46 + Math.sin(t * 3) * 2, 84); if (note) pix.text(c, note, x + 8, y + h - 14, { font: 'tiny', c: pix.LAMP }); } }; };
function book(g: Game) {
  const ids = Object.keys(FISH), WHERE: Record<Water, string> = { shore: 'from the beach', pier: 'from the end of the pier', pond: 'in the pond in the woods', point: 'below the lighthouse' };
  g.ui.open(menu(g, { id: 'fishbook', title: 'Fish book', purse: () => `${Object.keys(log).length} of ${ids.length}`, ok: 'Look', rows: () => ids.map((id) => ({ label: log[id] ? FISH[id].name : 'Not caught yet', icon: 'fish', right: log[id] ? log[id].n + '' : '', go() {} })),
    aside(c, x, y, w, _h, n) { const id = ids[n], f = FISH[id], l = log[id]; pix.rect(c, x, y, w, 76, '#1c3a48'); drawFish(c, id, x + w / 2 - 55, y + 38, 110, !!l); let Y = y + 84; const say = (s: string) => { Y += pix.text(c, s, x, Y, { max: w, c: pix.CREAM }) + 2; }; if (l) { say(f.info); say(`Longest: ${l.cm} cm`); } say('Bites ' + f.at.map((a) => WHERE[a]).join(' and ')); if (f.hours) say(`Between ${f.hours[0]}:00 and ${f.hours[1]}:00`); if (f.rain) say('Only in the rain'); if (f.lit) say('Only while the lighthouse shines'); } }));
}

const fishing: Module & { line(): Line | null; log(): Log; book(): void; biting(): [string, number][] } = {
  id: 'fishing', /** for tests and the console */ line: () => line, log: () => log, book: () => book(G), biting: () => { const w = aim(G); return w ? biting(w.at, sea(G)) : []; },
  init(g) { G = g; R = new Rng(Math.random()); line = null; g.menuRows.push(() => [['Fish book', `${Object.keys(log).length} of ${Object.keys(FISH).length}`, () => book(g)]]); },
  interact(g) {
    if (line || !rod(g)) return []; const w = aim(g), b = AT.bucket, L: any[] = [];
    if (!g.has('worm') && !g.has('cutbait') && Math.hypot(b.x - g.player.x, b.y - g.player.y) < 1.8) L.push({ ...b, r: 1.8, label: 'Take some worms', go: () => g.give('worm', 5) }); // so nobody is ever stuck without bait
    if (w) L.push({ x: g.player.x + Math.cos(w.a) * .9, y: g.player.y + Math.sin(w.a) * .9, r: 2, pr: 2.8, label: 'Cast a line', go: () => cast(g, w) }); // pr pushes it behind people and doors that are just as near
    return L;
  },
  update(g, dt) {
    const l = line, p = g.player; if (!l) return; if (p.anim.k !== 'fish' || Math.hypot(p.x - l.from.x, p.y - l.from.y) > .7) { if (l.phase === 'fight') g.ui.toast('You walked off, and it swam off', 'fish'); stop(g); return; }
    p.a = l.a; const press = g.input.ah('use') || g.input.ah('attack'), held = g.input.a('use') || g.input.a('attack'); l.tick += dt;
    if (l.phase === 'wait') { l.t -= dt; if (press && l.tick > .4) { stop(g); return; } if (l.t <= 0) { l.phase = 'bite'; l.t = 1.3; splash(l.x, l.y); g.fx.text(l.x, l.y, 1, '!', pix.LAMP); g.fx.rumble(.5, .8, 220); g.bus.emit('fish.bite', {}); } } else if (l.phase === 'bite') { l.t -= dt; if (press) strike(g, l); else if (l.t <= 0) { l.phase = 'wait'; l.t = 2.5 + R.f() * 4; } } else {
      const was = l.fight!.dart > 0, end = l.fight!.tick(dt, held); if (l.fight!.dart > 0 && !was) splash(l.x, l.y, 10); waiting -= dt; if (held && waiting <= 0) { waiting = .11; g.sound.play('ui.move', { vol: .25, pitch: 1.5 + l.fight!.strain }); }
      if (end) { const id = l.fish; stop(g); splash(l.x, l.y, 16); if (end === 'won') land(g, id); else { g.ui.toast(end === 'snapped' ? 'The line snapped. Let go when it darts' : 'It got away', 'fish'); g.sound.play('ui.back'); g.bus.emit('fish.lost', { id, how: end }); } }
    }
  },
  draw(g) {
    const l = line, p = g.player, P = g.fx.parts;
    if (lit(g) && g.night > .3) { const a = g.t * .5; for (const d of [10, 17, 25]) g.fx.light({ x: AT.tower.x + Math.cos(a) * d, y: AT.tower.y + Math.sin(a) * d, z: 3, r: 5 + d * .3, c: [1, .9, .62], i: g.night * 1.5 }); }
    if (!l) return; const F = yawFrame(p.x, p.y, 0, l.a), f = l.fight, bend = f ? f.strain : 0, far = Math.hypot(l.x - p.x, l.y - p.y), k = f ? 1 - f.got * .55 : 1, side = f ? Math.sin(l.tick * (f.dart > 0 ? 9 : 2.2)) * (f.dart > 0 ? .7 : .3) : 0;
    const dip = l.phase === 'bite' ? -.1 : Math.sin(g.t * 2.4) * .03, mid = [1.15, -.12, 1.75 - bend * .1], tip = [1.75 + bend * .15, -.05, 2.25 - bend * .75], end = [far * k, side, .08 + dip];
    P.reset(); P.limb(F, [.3, -.22, 1], mid, .045, .045, '#6a4630'); P.limb(F, mid, tip, .03, .03, '#a87a4a'); P.ball(F, .42, -.24, .98, .13, .1, .13, '#39424c');
    const sag = f ? 0 : .35, half = [(tip[0] + end[0]) / 2, (tip[1] + end[1]) / 2, (tip[2] + end[2]) / 2 - sag]; P.limb(F, tip, half, .014, .014, '#f4f4ec'); P.limb(F, half, end, .014, .014, '#f4f4ec');
    if (!f) { P.ball(F, end[0], end[1], end[2], .17, .17, .17, '#e04a3a'); P.ball(F, end[0], end[1], end[2] + .07, .1, .1, .1, '#fbf6e8'); } else if (g.t % .3 < .05) g.fx.burst('frost', p.x + Math.cos(l.a) * end[0] - Math.sin(l.a) * side, p.y + Math.sin(l.a) * end[0] + Math.cos(l.a) * side, .05, 2, { up: .8, c: '#dff0f4', life: .35 }); P.reset();
  },
  hud(c, W, H, g) {
    let x = 10; for (const k of ['coin', 'worm', 'cutbait']) { const n = g.has(k); if (!n && k === 'cutbait') continue; pix.rect(c, x - 4, 6, 20 + pix.width(n + ''), 14, 'rgba(18,34,46,.62)'); pix.icon(c, k === 'coin' ? k : 'worm', x, 9, k === 'coin' ? pix.LAMP : k === 'worm' ? '#e89a8a' : '#d8574a'); pix.text(c, n + '', x + 13, 7, { c: pix.CREAM }); x += 26 + pix.width(n + ''); }
    const l = line; if (!l) return; const X = W / 2 - 80, Y = H - 62;
    if (l.phase === 'bite') { pix.prompt(c, 'use', W / 2 - 22, Y + 14, g.input, 'Strike!', pix.LAMP); return; } if (l.phase === 'wait') { pix.prompt(c, 'use', W / 2 - 24, Y + 26, g.input, 'Reel in', pix.DIM); return; }
    const f = l.fight!, wild = f.dart > 0; pix.rect(c, X - 10, Y - 6, 180, 54, 'rgba(18,34,46,.8)'); pix.text(c, 'Line', X, Y - 3, { font: 'tiny', c: pix.CREAM }); pix.bar(c, X, Y + 6, 160, 6, f.strain, f.strain > .75 ? '#e04a3a' : f.strain > .5 ? '#f2b45a' : '#6ac08a'); pix.text(c, 'Fish', X, Y + 14, { font: 'tiny', c: pix.CREAM }); pix.bar(c, X, Y + 23, 160, 6, f.got, '#8fd0e8');
    if (wild) pix.text(c, 'It darts! Let go', W / 2, Y + 32, { align: 'center', c: '#ffb08a' }); else pix.prompt(c, 'use', X + 36, Y + 34, g.input, 'Hold to reel');
  },
  save() { return { log }; }, load(d) { log = d?.log || {}; line = null; },
};
export default fishing;
