// A yard for playing with fire. Nine fuels burn side by side, each blows up in its own way, and smoke finds its way out of a house.
//   node build.cjs examples/fire     makes dist/fire.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { boot } from '../../src/boot';
import type { Module } from '../../src/api';
import type { Game } from '../../src/game';
import { CREAM, KEYS, LAMP, keyFor, prompt, rect, text, width } from '../../src/pix';
import { EDGE, land, spot } from './map';

const w = window as any;
/** the fuels in the order they burn, with a name and the size of a blast */
const NAMES: [string, string, number][] = [['wood', 'Wood', 3.2], ['petrol', 'Petrol', 4.4], ['oil', 'Oil', 3.8], ['gas', 'Gas', 4], ['grass', 'Dry grass', 2.8], ['cloth', 'Cloth', 2.8], ['plastic', 'Plastic', 3.4], ['chemical', 'Chemicals', 4], ['power', 'Electricity', 3]];
const LEVELS = ['Auto', 'Low', 'Medium', 'High', 'Full'], WIND = [0.6, 1.6, 3.2], AIR = ['calm', 'fresh', 'strong'], DUSK = 20.2, NOON = 13;
let G: Game, fuel = 1, box = true, rain = false, wind = 1, show = 0, room = 0, /** seconds until the opening show is over; any key ends it */ opening = true;

/** something of this fuel goes up */
function blow(x: number, y: number, k = NAMES[fuel][0]) { const n = NAMES.find((q) => q[0] === k)!; G.blast(x, y, n[2], 40, { fuel: k, safe: true } as any); if (n[2] > 3 && k !== 'gas' && k !== 'power') { const f: any = G.fx.fire(x, y, 0.8, 5, 1, 'world'); if (f) f.fuel = k; } }
const set = (e: { x: number; y: number; d: 'n' | 'w' }, code: number) => G.world.setEdge(e.x, e.y, e.d, code), shut = () => G.world.edge(EDGE.door.x, EDGE.door.y, 'w') !== 5;
function door() { const c = shut() ? 5 : 4; set(EDGE.door, c); set(EDGE.inner, c); G.sound.play('door.open', EDGE.door); }
function lightRoom() { room = room > 0 ? 0 : 60; }
/** two gunmen who cannot stand each other, and smoke between them. They cannot die here */
function guards() {
  const old = G.people.filter((q: any) => q.pid?.startsWith('guard.')); if (old.length) { for (const q of old) G.removePerson(q.pid); return; }
  const a = spot('left'), b = spot('right'), base = { hostile: false, kit: 'pistol', tough: 3, hair: 0 }; G.setFeud('red', 'blue');
  G.spawnFighter({ ...base, pid: 'guard.a', side: 'red', x: a.x, y: a.y, a: -0.8, post: { ...a, a: -0.8 }, look: { skin: '#edc39c', hair: '#8a5a2e', hairStyle: 'short', top: '#8a3630', top2: '#2a1c1c', topKind: 'vest', legs: '#3a4256', shoes: '#241f22' } });
  G.spawnFighter({ ...base, pid: 'guard.b', side: 'blue', x: b.x, y: b.y, a: 2.35, post: { ...b, a: 2.35 }, look: { skin: '#c99a6c', hair: '#2a2024', hairStyle: 'short', top: '#34558a', top2: '#1c2233', topKind: 'vest', legs: '#3a3f4a', shoes: '#241f22' } });
}
const screen = () => { const a = spot('left'), b = spot('right'); G.fx.cloud('smoke', (a.x + b.x) / 2, (a.y + b.y) / 2, 2.6, 9); };
const KEYLIST: { pad: string; key: string; label: () => string; go: () => void }[] = [
  { pad: 'A', key: '1', label: () => 'Next fuel: ' + NAMES[(fuel + 1) % NAMES.length][1], go: () => { fuel = (fuel + 1) % NAMES.length; } },
  { pad: 'X', key: '2', label: () => (room > 0 ? 'Put out the house' : 'Set the house on fire'), go: lightRoom },
  { pad: 'Y', key: '3', label: () => (shut() ? 'Open the doors' : 'Shut the doors'), go: door },
  { pad: 'B', key: '4', label: () => (G.people.some((q: any) => q.pid?.startsWith('guard.')) ? 'Send the gunmen away' : 'Two gunmen fight'), go: guards },
  { pad: 'RB', key: '5', label: () => 'Smoke between them', go: screen },
  { pad: '↑', key: '6', label: () => (rain ? 'Stop the rain' : 'Make it rain'), go: () => { rain = !rain; } },
  { pad: '→', key: '7', label: () => 'Wind: ' + AIR[wind], go: () => { wind = (wind + 1) % 3; } },
  { pad: '←', key: '8', label: () => (G.hour === NOON ? 'Make it dusk' : 'Make it day'), go: () => { G.hour = G.hour === NOON ? DUSK : NOON; } },
  { pad: 'RT', key: '9', label: () => 'Picture: ' + LEVELS[G.settings.fx ?? 0], go: () => { G.settings.fx = ((G.settings.fx ?? 0) + 1) % 5; } },
  { pad: '↓', key: '0', label: () => (atmos.fires.plain ? 'Now BEFORE. Show after' : 'Now AFTER. Show before'), go: () => { atmos.fires = { plain: !atmos.fires.plain }; } },
];
const PADS: Record<string, string> = { '↑': 'up', '↓': 'down', '←': 'left', '→': 'right' }; KEYLIST.forEach((q) => { KEYS['fire.' + q.key] = [q.pad, q.key]; }); KEYS['fire.box'] = ['View', 'B']; KEYS['fire.boom'] = ['RT', 'Click'];
/** what happens by itself at the start: seconds, fuel, and where from the meadow */
const SHOW: [number, string, number, number][] = [[1.2, 'petrol', 0, 0], [4.6, 'gas', -1.5, 2.5], [6.6, 'wood', 1.5, -1.5]];

const yard: Module = {
  id: 'fireyard',
  init(api) { G = api as unknown as Game; Object.assign(G.flags, { noFoes: 1, noHorde: 1, safe: true, freezeClock: true }); G.hour = DUSK; G.player.a = -0.7; G.player.look = { ...G.player.look, skin: '#e6b58e', hair: '#4a3020' }; show = 0; opening = true; room = 60; set(EDGE.door, 5); set(EDGE.inner, 5); },
  update(_g, dt) {
    const g = G, i = g.input, p = g.player, W = g.weather as any; g.flags.weather = { rain: rain ? 0.8 : 0, fog: 0.02, wind: WIND[wind], wet: Math.max(0.15, Math.min(1, W.wet + (rain ? 0.12 : -0.08) * dt)) }; p.hp = p.hpMax; p.stam = p.stamMax;
    // nine small fires that never go out, and one in the house
    const at = spot('row'); NAMES.forEach(([k], n) => { const f: any = g.fx.fire(at.x + (n - 4) * 1.25, at.y - (n - 4) * 1.25, 0.5, 6, 1, 'row' + n); if (f) { f.fuel = k; f.dps = 0; } }); if (room > 0) { room -= dt; const h = spot('room'), f: any = g.fx.fire(h.x, h.y, 1.1, 4, 1, 'house'); if (f) f.fuel = 'cloth'; }
    for (const q of g.people as any[]) if (q.pid?.startsWith('guard.')) q.hp = q.hpMax;
    if (g.ui.screen) return; const held = i.pad && i.down('lb'); let any = false; for (const q of KEYLIST) if (i.hit('Digit' + q.key) || (held && i.hit(PADS[q.pad] || q.pad.toLowerCase()))) { q.go(); g.sound.play('ui.ok'); any = true; }
    if (i.hit('KeyB') || i.hit('view')) box = !box; if (!held && (i.hit('Mouse0') || i.hit('rt'))) { const d = Math.max(3, Math.hypot(g.aimX - p.x, g.aimY - p.y)), a = Math.atan2(g.aimY - p.y, g.aimX - p.x); blow(p.x + Math.cos(a) * (i.pad ? 6 : d), p.y + Math.sin(a) * (i.pad ? 6 : d)); any = true; }
    if (any) opening = false; if (opening) { const was = show; show += dt; const m = spot('meadow'); for (const [t, k, x, y] of SHOW) if (was < t && show >= t) blow(m.x + x, m.y + y, k); if (show > 8) opening = false; }
  },
  hud(c, W, H) {
    const g = G; if (g.player.down) return; if (!box) { prompt(c, 'fire.box', W - 20 - width('Keys'), H - 22, g.input, 'Keys'); return; }
    const pad = g.input.pad, rows: [string, string][] = [['fire.boom', 'Blow up here: ' + NAMES[fuel][1]], ...KEYLIST.map((q) => ['fire.' + q.key, q.label()] as [string, string]), ['fire.box', 'Hide this box']], wide = 178, h = rows.length * 13 + (pad ? 27 : 14), x = W - wide - 8; let y = H - h - 10;
    rect(c, x, y, wide, h, 'rgba(14,16,24,.74)'); rect(c, x, y, 2, h, LAMP); y += 5;
    rows.forEach(([k, l], n) => { if (n === 1) { rect(c, x + 8, y + 1, wide - 14, 1, 'rgba(240,243,246,.2)'); y += 4; if (pad) { text(c, 'Hold LB and press', x + 8, y - 1, { c: LAMP }); y += 13; } } prompt(c, k, x + 8, y + 1, g.input, l, CREAM); y += 13; });
    let near = -1, nd = 2.2; const at = spot('row'); NAMES.forEach((_q, n) => { const d = Math.hypot(at.x + (n - 4) * 1.25 - g.player.x, at.y - (n - 4) * 1.25 - g.player.y); if (d < nd) { nd = d; near = n; } }); if (near >= 0) text(c, NAMES[near][1], W >> 1, H - 40, { c: CREAM, align: 'center' });
  },
};
void keyFor;
boot({ land, sound, atmosphere: atmos, saveKey: 'retro-engine-fire', mods: [yard, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running', backdrop: { ...spot('start'), hour: DUSK } });
Object.assign(w, { atmos, spot, EDGE, blow, door, lightRoom, guards, screen, NAMES, calm: () => { opening = false; room = 0; } });
const begin = () => { if (!w.ready) { setTimeout(begin, 50); return; } w.skipScenes = true; w.api.newGame(); }; begin();
