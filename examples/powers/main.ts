// The powers workshop: choose a power, or change one, and try it on whoever stands in the yard. Every pair of ails has a button that shows what comes of it.
//   node build.cjs examples/powers     makes dist/powers.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { powers, POWERS } from '../../modules/powers/index';
import { reactions } from '../../modules/reactions/index';
import skills, * as web from '../../modules/skills/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import vehicles from '../../modules/vehicles/index';
import { ANIMALS } from '../../game/data';
import { CARDS } from '../../game/skills';
import type { Look, Module } from '../../src/api';
import { boot } from '../../src/boot';
import * as pix from '../../src/pix';
import { hash } from '../../src/util';
import { Turns } from './board';
import { land, spot } from './map';
import { drawPanel, Panel } from './panel';

const w = window as any, react = reactions(), M = powers({ powers: POWERS }); Object.assign(CARDS, M.cards);
const world = (): any => w.g; let hand = 'spark', count = 0, shown = -1, tour = 0, hands = false, rain = false, frost = false, danger = false, panel: Panel, board: Turns | null = null, title = '', titleT = 0, plan: [number, () => void][] = [], clock = 0;

// ---------- who stands in the yard ----------
const LOOKS = { skin: ['#f0c8a4', '#e8b98f', '#d9a57c', '#c99a72'], hair: ['#2a1c16', '#6a3c1e', '#c9a05a', '#8d8d95', '#a8502a'], top: ['#b5473a', '#3f7a6a', '#d0a030', '#4a5f9a', '#7a4f8a'] };
const one = (l: string[], n: number, k: number) => l[Math.floor(hash(n, k, 7) * l.length)], look = (n: number, o: Partial<Look> = {}): Look => ({ skin: one(LOOKS.skin, n, 1), hair: one(LOOKS.hair, n, 2), hairStyle: n % 2 ? 'long' : 'short', top: one(LOOKS.top, n, 3), topKind: n % 3 ? 'tee' : 'jacket', legs: '#3a4256', shoes: '#241f22', ...o } as Look);
function person(x: number, y: number) { const n = count++, o = world().spawnPerson({ pid: 'guest.' + n, look: look(n), x, y, hp: 90, hpMax: 90 }); o.mode = 'stand'; o.noLook = true; return o; }
/** a foe that stands and waits, unless Danger is on */ function foe(x: number, y: number, hp = 0) { const g = world(), d = g.spawnFoe(x, y, { affix: [], rank: 'common' }); d.a = Math.atan2(g.player.y - y, g.player.x - x); if (hp) d.hp = d.hpMax = hp; d.wait = 0; return d; }
const clean = () => { const g = world(); M.clear(); react.clear(); g.foes = []; g.animals = []; g.bodies.length = 0; g.fx.decals?.splice?.(0); for (const o of [...g.people]) if (o.pid.startsWith('guest.')) g.removePerson(o.pid); g.fx.fires.length = 0; g.fx.clouds.length = 0; plan = []; const p = g.player; p.burn = p.chill = p.poison = 0; p.hp = p.hpMax; p.stam = p.stamMax; for (const s of web.slots) if (s) s.cd = 0; };
/** the player at a place, looking at the others, and the others in a loose crowd in front */
const AWAY = -2.03;
function stand(n: number, far = 4.4, wide = 1.5, hp = 0): any[] { const g = world(), s = spot('start'), p = g.player; p.x = s.x; p.y = s.y; p.vx = p.vy = 0; p.a = AWAY; const out: any[] = []; for (let i = 0; i < n; i++) { const row = i >> 2, k = (i % 4) - Math.min(3, n - 1 - row * 4) / 2 + (row & 1) * 0.35, x = s.x + Math.cos(AWAY) * (far + row * 1.25) - Math.sin(AWAY) * k * wide, y = s.y + Math.sin(AWAY) * (far + row * 1.25) + Math.cos(AWAY) * k * wide; out.push(foe(x + (hash(i, 3) - 0.5) * 0.5, y + (hash(i, 4) - 0.5) * 0.5, hp)); } return out; }
const mid = (L: any[]) => ({ x: L.reduce((a, d) => a + d.x, 0) / L.length, y: L.reduce((a, d) => a + d.y, 0) / L.length });
/** water on them and under them */ const soak = (L: any[]) => { for (const d of L) { react.pour('water', d.x, d.y, 5, { by: 'player' }); } }, wetAll = (what: string) => { const g = world(); for (const d of [...g.foes, ...g.people, ...g.animals]) if (!d.dead) for (let i = 0; i < 3; i++) react.pour(what, d.x + (hash(i, d.id) - 0.5) * 0.9, d.y + (hash(i, d.id, 2) - 0.5) * 0.9, 3, { by: 'player' }); };
const at = (secs: number, f: () => void) => plan.push([clock + secs, f]), cast = (id: string, to: { x: number; y: number }) => { const p = world().player; p.a = Math.atan2(to.y - p.y, to.x - p.x); p.stam = p.stamMax; M.cast(id, { at: to, free: true }); }, near = (L: any[]) => L.filter((d) => !d.dead).sort((a, b) => Math.hypot(a.x - world().player.x, a.y - world().player.y) - Math.hypot(b.x - world().player.x, b.y - world().player.y))[0] || L[0];

// ---------- what two things make of each other ----------
const SHOWS: [string, string, string, () => void][] = ([
  ['conduct', 'Wet and shock', 'Soak them, then one spark. It runs from one wet body to the next.', () => { const L = stand(8, 4.6, 1.5, 60); soak(L); at(0.9, () => cast('spark', near(L))); }],
  ['icebound', 'Wet and cold', 'A cold ring freezes whoever is wet.', () => { const L = stand(7, 2.3, 1.35, 90); soak(L); at(0.7, () => cast('coldring', world().player)); }],
  ['shatter', 'Frozen and shock', 'What is frozen breaks at a shock, and hits the others with splinters.', () => { const L = stand(6, 2.5, 1.25, 90); soak(L); at(0.4, () => cast('coldring', world().player)); at(1.9, () => cast('spark', near(L))); }],
  ['panic', 'Burning and fear', 'Whoever burns and is afraid runs into the others, and they burn as well.', () => { const L = stand(8, 3.4, 1.3, 110); at(0.4, () => cast('lance', near(L))); at(1.5, () => cast('dread', mid(L))); }],
  ['nightmare', 'Sleep and fear', 'A bad dream: they start up, and everybody around them runs.', () => { const L = stand(8, 4.4, 1.2, 90); at(0.4, () => cast('lullaby', mid(L))); at(2.8, () => cast('dread', mid(L))); }],
  ['stiff', 'Cold and fear', 'Cold hands and a fright: they cannot move.', () => { const L = stand(6, 2.6, 1.3, 90); at(0.4, () => cast('coldring', world().player)); at(1.7, () => cast('dread', mid(L))); }],
  ['chorus', 'Bound and shock', 'What one of the bound feels, all of them feel.', () => { const L = stand(6, 4.4, 1.9, 90); at(0.4, () => cast('bind', mid(L))); at(1.9, () => cast('spark', near(L))); }],
  ['twitch', 'Poison and shock', 'Poisoned limbs twitch, and they lose their footing.', () => { const L = stand(6, 3.6, 1.5, 90); at(0.4, () => cast('venom', near(L))); at(1.6, () => cast('spark', near(L))); }],
] as [string, string, string, () => void][]).map(([k, t, about, go]) => [k, t, about, () => { clean(); title = t + '. ' + about; titleT = 6; go(); }]);
const YARD: [string, string, () => void][] = [
  ['Soak them', 'Water on everybody', () => wetAll('water')], ['Oil them', 'Oil on everybody', () => wetAll('oil')], ['Six foes', 'Let foes in', () => { stand(6); }], ['Two people', 'They run when they are frightened', () => { const s = spot('start'); person(s.x - 4, s.y - 3); person(s.x - 2.5, s.y - 4.5); }],
  ['A deer', 'Animals feel it as well', () => { const s = spot('start'); world().spawnAnimal(['deer', 'dog', 'boar'].find((q) => ANIMALS[q]) || Object.keys(ANIMALS)[0], s.x - 1, s.y - 5); }], ['Clear the yard', 'Everybody out', () => clean()],
];
const TICKS: [string, string, boolean, (on: boolean) => void][] = [['combine', 'Ails combine', true, (on) => { M.book.combos = on ? ALL : []; }], ['rain', 'Rain: sparks reach further', false, (on) => (rain = on)], ['frost', 'Frost: everything is cold', false, (on) => (frost = on)], ['night', 'Night', false, (on) => (world().hour = on ? 22.5 : 16.5)], ['danger', 'Danger: they fight back', false, (on) => { danger = on; world().flags.safe = !on; }], ['hands', 'Bare hands: click strikes', false, (on) => (hands = on)]];
const ALL = M.book.combos; (land as any).land = () => ({ cold: frost ? 0.8 : 0, ash: 0, misty: 0 });

// ---------- the four cards, and the power in hand ----------
/** the power in hand and three that go well with it stand in the slots */
function deal(id: string) { const three = ['cloudburst', 'spark', 'coldring', 'dread', 'lullaby'].filter((k) => k !== id).slice(0, 3); web.slots.forEach((_s, i) => { const k = i ? three[i - 1] : id; web.slots[i] = { uid: 9000 + count++, id: k, rarity: 'steel', cd: 0, cdMax: CARDS[k].cd } as any; }); }
function pick(id: string) { hand = id; if (M.cards[id]) CARDS[id] = M.cards[id]; deal(id); world().sound.play('ui.move'); }
const list = () => Object.keys(M.book.powers).filter((k) => M.book.powers[k].time.rest);
function show(i: number) { stop(); shown = (i + SHOWS.length) % SHOWS.length; SHOWS[shown][3](); }
/** the player took over */ const stop = () => { tour = -1; };
function tryIt() { stop(); const g = world(); if (!g.foes.some((d: any) => !d.dead)) stand(7); const L = g.foes.filter((d: any) => !d.dead), d = M.book.powers[hand]; title = ''; cast(hand, d.shape === 'ring' || d.shape === 'cone' || d.shape === 'wall' ? mid(L) : near(L)); }
function turns() { stop(); const g = world(); if (board) return; clean(); board = new Turns(g, M, () => hand, (n, x, y) => { const o = g.spawnPerson({ pid: 'guest.t' + n, look: look(n + 3, { top: '#a8433a', topKind: 'jacket' } as any), x, y, hp: 90, hpMax: 90 }); o.mode = 'stand'; o.noLook = true; o.a = Math.PI; return o; }, () => { board = null; g.cut = null; g.ui.hidden = false; g.ui.close(); clean(); stand(7); }); g.ui.open(board); }

const yard: Module = {
  id: 'workshop', draw() { board?.world(); },
  init(g: any) { board = null; g.ui.hidden = false; g.flags.noFoes = g.flags.noHorde = 1; g.flags.freezeClock = true; g.hour = 16.5; g.flags.safe = !danger; g.player.level = 12; clock = 0; plan = []; tour = 0; shown = -1; },
  update(G, dt) {
    const g = G as any, W = g.weather, inp = g.input, p = g.player; W.wet = Math.max(0, Math.min(1, W.wet + (rain ? 0.12 : -0.08) * dt)); g.flags.weather = { rain: rain ? 0.8 : 0, fog: 0, wet: W.wet }; if (!danger) p.hp = Math.max(p.hp, p.hpMax * 0.5);
    if (board) { const m = spot('board'); g.cut = { x: m.x + 0.9, y: m.y + 0.5, ht: Math.max(12, Math.min(17, Math.floor((g.gfx.H * g.gfx.k) / 11) / g.gfx.k)) }; g.ui.hidden = true; return; }
    clock += dt; titleT -= dt; if (plan.length) { const due = plan.filter((q) => q[0] <= clock); plan = plan.filter((q) => q[0] > clock); for (const q of due) q[1](); } if (!danger) for (const d of g.foes) if (!d.dead && !(d.status.fear || d.status.panic)) { d.aware = 0; d.st = 'idle'; }
    // the opening shows the best of it by itself, until somebody touches something
    if (tour >= 0) { if (g.ui.screen) return; if (Math.abs(inp.lx) + Math.abs(inp.ly) > 0.3 || inp.hit('Space')) stop(); else if (clock > tour) { shown = [0, 2, 3, 4][(shown < 0 ? 0 : [0, 2, 3, 4].indexOf(shown) + 1) % 4]; SHOWS[shown][3](); tour = clock + 5.2; } }
  },
  hud(c, wide, high, G) {
    const g = G as any; if (g.ui.screen) return; const inp = g.input, d = M.book.powers[hand], E = M.book.elements[d.element], col = E.c || pix.REGION[E.school].c; void wide;
    if (titleT > 0 && title) { const a = title.slice(0, title.indexOf('.')), b = title.slice(a.length + 2), L = pix.wrap(b, 260), W = Math.max(pix.width(a, 'head'), ...L.map((q) => pix.width(q, 'body', true))) + 22; c.globalAlpha = Math.min(1, titleT * 2); drawPanel(c, 12, 74, W, 24 + L.length * 13); pix.text(c, a, 22, 76, { font: 'head', c: '#ffe08a', shadow: '#0c0e14' }); L.forEach((q, i) => pix.text(c, q, 22, 94 + i * 13, { c: '#dfe6f4', raw: true })); c.globalAlpha = 1; }
    const lines: [string, string][] = inp.pad ? [['RT', 'cast ' + d.name], ['D-pad down', 'next power'], ['D-pad right', 'next combination'], ['LB + A B X Y', 'the four cards'], ['View', 'in turns']] : [['Click', 'cast ' + d.name], ['Wheel', 'next power'], ['1 to 4', 'the four cards'], ['N', 'next combination'], ['T', 'in turns']], y = high - 80 - lines.length * 13;
    const kw = Math.max(...lines.map((l) => pix.width(l[0]))) + 30; drawPanel(c, 12, y - 4, kw + Math.max(...lines.map((l) => pix.width(l[1]))) + 4, lines.length * 13 + 9); lines.forEach(([k, t], i) => { pix.text(c, k, 20, y - 1 + i * 13, { c: '#9fb0d8' }); pix.text(c, t, kw, y - 1 + i * 13, { c: i ? '#e8ecf4' : col }); });
  },
};
boot({ land, sound, skills: web, vehicles, atmosphere: atmos, saveKey: 'retro-engine-powers', prepare: (g) => { (g as any).breaking = {}; }, mods: [skills, react, M, vehicles, yard, atmosphere, soundModule], soundOff: () => mix.ctx?.state !== 'running', backdrop: { ...spot('start'), hour: 16.5 } });

// The keys of this page. What it takes is taken out of the list, so a click casts and does not swing the bat as well.
function keys() {
  const inp = world().input, poll = inp.poll.bind(inp); inp.poll = (dt: number) => {
    poll(dt); const g = world(); if (!g.started || g.ui.screen || inp.mode === 'menu' || g.dead) return; const c: Set<string> = inp.cur, hit = (k: string) => inp.hit(k), eat = (...K: string[]) => K.forEach((k) => c.delete(k)); const go = !hands && (hit('Mouse0') || hit('rt')), next = hit('down') ? 1 : inp.wheel ? Math.sign(inp.wheel) : 0, combo = hit('right') || hit('KeyN'), turn = hit('view') || hit('KeyT'); if (go || next || combo || turn || hit('Digit1') || hit('Digit2') || hit('Digit3') || hit('Digit4')) stop();
    if (!hands) { if (c.has('Mouse0') || c.has('rt')) held = true; else held = false; eat('Mouse0', 'rt'); } eat('down', 'right', 'view'); inp.wheel = 0; if (go && !was) { titleT = Math.min(titleT, 1); if (M.can(hand)) M.cast(hand); else { world().player.stam = world().player.stamMax; M.cast(hand); } } was = held; if (next) { const L = list(); pick(L[(L.indexOf(hand) + next + L.length) % L.length]); panel.render(); } if (combo) show(shown + 1); if (turn) turns();
  };
}
let held = false, was = false;
addEventListener('keydown', (e) => { if (e.code === 'KeyB' && !/INPUT|TEXTAREA/.test((e.target as HTMLElement).tagName)) panel.box.hidden = !panel.box.hidden; });
Object.assign(w, { powers: M, react, spot, clean, stand, soak, show, shows: Object.fromEntries(SHOWS.map(([k, , , f], i) => [k, () => { stop(); shown = i; f(); }])), pickPower: pick, tryIt, turns, person, stopTour: stop, boardNow: () => board });
const begin = () => { if (!w.ready) { setTimeout(begin, 50); return; } panel = new Panel({ M, now: () => hand, pick, tryIt, turns, shows: SHOWS.map(([k, t, a], i) => [k, t, a, () => show(i)]), yard: YARD.map(([t, a, f]) => [t, a, () => { stop(); f(); }]), ticks: TICKS }); w.panel = panel; w.skipScenes = true; w.api.newGame(); keys(); pick('spark'); panel.recall(); }; begin();
