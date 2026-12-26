// What the playground adds: before and after on one key, years and rain on others, and a lantern that circles past the walls to show their relief.
import type { Building, Game as Api, Module } from '../../src/api';
import type { Game } from '../../src/game';
import { CREAM, INK, KEYS, LAMP, keyFor, paper, prompt, rect, text, width, wrap } from '../../src/pix';
import { textRuns } from '../../src/mesh';
import { clamp, hyp, yawFrame } from '../../src/util';
import { BOARDS, GROUPS, STANDS } from './map';

const DRY = { rain: 0, fog: 0.02, wind: 1 }, WET = { rain: 0.75, fog: 0.08, wind: 1.6 };
const HOURS: [number, string][] = [[12.5, 'noon'], [17.6, 'evening'], [22.5, 'night']], YEARS = ['as built', 'all new', 'all lived in', 'all forgotten'], ALL = [undefined, 0, 0.42, 1];
let G: Game, box = true, group = 0, when = 0, years = 0, lamp = true, wet = false, turn = 0, told = 0;
/** the houses have an age each in map.ts; one key makes all of them equally old. Undefined leaves it to the house */
export const ageOf = (_b: Building | null) => ALL[years];

const LIST: { pad: string; key: string; label: () => string; go: (g: Game) => void }[] = [
  { pad: 'A', key: '1', label: () => (G.aged.show ? 'Show it as before' : 'Show it worn'), go: (g) => { g.aged.show = !g.aged.show; told = 2.4; } },
  { pad: 'B', key: '2', label: () => 'On to the next houses', go: (g) => g.ui.fade(1, 0.2, () => { stand(g, (group + 1) % GROUPS.length); g.ui.fade(0, 0.35); }) },
  { pad: 'X', key: '3', label: () => 'Years: ' + YEARS[years], go: (g) => { years = (years + 1) % ALL.length; g.patina = { ...g.patina }; } },
  { pad: 'Y', key: '4', label: () => (wet ? 'Stop the rain' : 'Make it rain'), go: (g) => { wet = !wet; g.flags.weather = { ...(wet ? WET : DRY), wet: g.weather.wet }; } },
  { pad: '↑', key: '5', label: () => 'Time: ' + HOURS[when][1], go: (g) => { when = (when + 1) % HOURS.length; g.ui.fade(1, 0.2, () => { g.hour = HOURS[when][0]; g.ui.fade(0, 0.4); }); } },
  { pad: '←', key: '6', label: () => (lamp ? 'Put the lantern out' : 'Light the lantern'), go: () => { lamp = !lamp; } },
  { pad: '→', key: '7', label: () => 'Play of light: ' + ['plain', 'medium', 'high', 'full'][G.gfx.level - 1], go: (g) => { g.gfx.want = (g.gfx.level % 4) + 1; } },
  { pad: '↓', key: '8', label: () => 'Hide this box', go: () => { box = !box; } },
];
const PADS: Record<string, string> = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' };
LIST.forEach((q) => { KEYS['row.' + q.key] = [q.pad, q.key]; });
export function stand(g: Game, i: number) { group = i; const p = g.player; if (g.world.level) g.goLevel(0); p.x = STANDS[i].x; p.y = STANDS[i].y; p.vx = p.vy = 0; p.a = -Math.PI / 2; g.cam.x = p.x; g.cam.y = p.y; g.world.focus(p.x, p.y, true); while (g.world.queue.length) g.world.pump(4); }

export const row: Module = {
  id: 'row',
  init(api: Api) { const g = (G = api as unknown as Game); g.flags.freezeClock = true; g.flags.weather ||= { ...DRY }; wet = (g.flags.weather.rain || 0) > 0.2; g.bus.on('newGame', () => { when = 0; g.hour = HOURS[0][0]; stand(g, 0); }); },
  update(_g, dt) {
    const g = G, i = g.input, pad = i.pad && i.down('lb'); told = Math.max(0, told - dt); if (!g.ui.screen) for (const q of LIST) if (i.hit('Digit' + q.key) || pad && i.hit(PADS[q.pad] || q.pad.toLowerCase())) q.go(g);
    // rain soaks a wall in forty seconds and it dries in four minutes. Here nobody has to wait that long
    const F = g.flags.weather, to = wet ? 1 : 0.12; if (F) F.wet = (F.wet ?? 0.12) + clamp(to - (F.wet ?? 0.12), -dt / 14, dt / 7); g.aged.soak += clamp(to - g.aged.soak, -dt / 25, dt / 9); turn += dt * 0.42;
  },
  draw(api) {
    const g = api as unknown as Game, P = g.fx.parts; if (g.world.level) return; for (const b of BOARDS) if (hyp(b.x - g.cam.x, b.y - g.cam.y) < 34) board(P, b);
    if (!lamp) return; const c = STANDS[group], x = c.x - 1 + Math.sin(turn) * 13 - 3, y = c.y - 1.55 + Math.sin(turn * 2) * 0.35, z = 1.7 + Math.sin(turn * 3.1) * 0.35, F = yawFrame(x, y, z, turn); P.reset(); P.shadow = 0; P.box(F, 0, 0, 0, 0.16, 0.16, 0.2, '#ffd890', 1); P.box(F, 0, 0, 0.13, 0.22, 0.22, 0.05, '#2c3038'); P.box(F, 0, 0, -0.13, 0.2, 0.2, 0.04, '#2c3038'); P.reset(); g.fx.light({ x, y, z, r: 7.5, c: [1, 0.78, 0.48], i: 1.1 + g.night * 0.7 });
  },
  hud(c, W, H) {
    const g = G, b = BOARDS.reduce((m, q) => (hyp(q.x - g.player.x, q.y - g.player.y) < hyp(m.x - g.player.x, m.y - g.player.y) ? q : m)), q = GROUPS[Math.floor(BOARDS.indexOf(b) / 3)];
    if (told > 0) { const s = g.aged.show ? 'After' : 'Before', w = width(s) + 18; rect(c, (W - w) >> 1, 16, w, 17, 'rgba(14,16,24,.8)'); text(c, s, W >> 1, 20, { c: LAMP, align: 'center' }); }
    if (!box) { prompt(c, 'row.8', W - 20 - width('Keys'), H - 22, g.input, 'Keys'); return; }
    { const L = wrap(q.tip, 200), w = Math.max(width(q.word), ...L.map((l) => width(l))) + 16, h = L.length * 13 + 22; paper(c, 8, H - h - 10, w, h, { seed: 4 }); text(c, q.word, 16, H - h - 6, { c: '#8a3a2c' }); L.forEach((l, n) => text(c, l, 16, H - h + 8 + n * 13, { c: INK })); }
    const pad = g.input.pad, rows = LIST.map((r) => ['row.' + r.key, r.label()] as [string, string]), w = Math.max(...rows.map(([k, l]) => width(l) + width(keyFor(k, g.input), 'tiny'))) + 30, h = rows.length * 13 + (pad ? 24 : 11), x = W - w - 8; let y = H - h - 10;
    rect(c, x, y, w, h, 'rgba(14,16,24,.74)'); rect(c, x, y, 2, h, LAMP); y += 5; if (pad) { text(c, 'Hold LB and press', x + 8, y - 1, { c: LAMP }); y += 13; } rows.forEach(([k, l]) => { prompt(c, k, x + 8, y + 1, g.input, l, CREAM); y += 13; });
  },
  save: () => ({ box, years, lamp, group }), load(d) { box = d?.box ?? true; years = d?.years ?? 0; lamp = d?.lamp ?? true; group = d?.group ?? 0; },
};
const runs = new Map<string, ReturnType<typeof textRuns>>();
/** a small board on two posts, in the letters of the shop signs */
function board(P: Game['fx']['parts'], b: (typeof BOARDS)[number]) {
  let t = runs.get(b.word); if (!t) runs.set(b.word, (t = textRuns(b.word))); const px = 0.075, w = t.w * px + 0.4, F = yawFrame(b.x, b.y, 0, 0); P.reset(); for (const s of [-1, 1]) P.box(F, s * (w / 2 - 0.18), -0.05, 0.35, 0.07, 0.07, 0.7, '#5d412c'); P.box(F, 0, 0, 0.95, w, 0.06, 0.8, '#f0a83c'); P.box(F, 0, 0.02, 0.95, w - 0.1, 0.06, 0.7, '#1b212b');
  for (const [a, e, r] of t.runs) P.box(F, ((a + e) / 2 - t.w / 2) * px, 0.055, 0.95 + (4.5 - r) * px, (e - a) * px, 0.02, px, '#e4e2d8', 0.06); P.reset();
}
