// A walled depot and six guards who work together. Watch them, provoke them, and switch the teamwork off to see the same people without it.
//   node build.cjs examples/squads     makes dist/squads.html
import atmosphere, { atmos } from '../../modules/atmosphere/index';
import { creatures } from '../../modules/creatures/index';
import soundModule, { mix, sound } from '../../modules/sound/index';
import { squads } from '../../modules/squads/index';
import { content as wild } from '../../game/wild';
import type { Module } from '../../src/api';
import { boot } from '../../src/boot';
import { camp, ringBell, spawnFighter } from '../../src/humans';
import { hyp } from '../../src/util';
import { CAMP, X0, Y0, land } from './map';

const crew = squads(), beasts = creatures(wild); let G: any, box: HTMLElement, note: HTMLElement, buttons: HTMLButtonElement[] = [], at = 0, show = false;
/** who is here: name, where, how they fight, clothes */
const LOOKS = [['#e8bd9c', '#6b3f22', 'short', '#5d6b46', '#2c3226'], ['#d9a47e', '#2a1d18', 'curly', '#a8542f', '#3a2a22'], ['#f0cbb0', '#c9a14e', 'pony', '#48657c', '#23303a'], ['#cf9b74', '#1f1714', 'bun', '#7b5a86', '#2c2433'], ['#e3b18c', '#8a3f22', 'mullet', '#8c7a3c', '#38301e'], ['#edc6a6', '#4a4038', 'thin', '#5a5f6c', '#24272e']] as const;
const MEN: [string, number, number, any?][] = [['rifle', 28.4, 23.6], ['pistol', 22.6, 24], ['shotgun', 33, 22.6], ['pistol', 19.8, 31.6, { route: [[19.8, 31.6], [15.5, 27], [21.5, 26], [24, 32]] }], ['blade', 38.4, 26], ['pistol', 34.6, 18.4, { route: [[34.6, 18.4], [31.8, 27.6], [42, 28.6], [35.6, 21.8]] }]];
const men = () => G.people.filter((o: any) => o.camp?.id === 'depot' && !o.dead && !o.yield && !o.quit), team = () => crew.squads.find((q) => q.camp?.id === 'depot');
const put = (x: number, y: number, look: { x: number; y: number }, crouch = true) => { const p = G.player, s = G.world.slide(X0 + x, Y0 + y, 0.3); p.x = s.x; p.y = s.y; p.vx = p.vy = 0; p.a = Math.atan2(look.y - s.y, look.x - s.x); p.crouch = crouch; p.hp = p.hpMax; p.down = false; G.world.focus(p.x, p.y, true); };
/** the depot as it is on that visit, with nobody who knows of the player yet */
function visit(n: number, x = 36.6, y = 36.9) {
  const g = G; g.people = []; g.foes = []; g.animals = []; g.bodies = []; g.drops = []; g.thrown = []; g.fx.fires = []; g.camps.delete('depot'); g.camps.delete('road'); for (const k of ['fcamp', 'fgone']) if (g.flags[k]) for (const q in g.flags[k]) if (q.startsWith('depot') || q.startsWith('road')) delete g.flags[k][q]; beasts.cages.remove('bear'); const keep = crew.on; crew.on = false; crew.on = keep; crew.visit('depot', n); put(33, 90, CAMP);
  camp(g, { id: 'depot', side: 'depot', name: 'The depot', x: CAMP.x, y: CAMP.y, r: CAMP.r, lvl: 1, alarms: [{ x: X0 + 25.4, y: Y0 + 21.4 }], power: { x: X0 + 34.6, y: Y0 + 15 } });
  MEN.forEach(([kit, mx, my, o], i) => { const [skin, hair, hairStyle, top, top2] = LOOKS[i]; spawnFighter(g, { pid: `depot.${i}`, side: 'depot', camp: 'depot', hostile: true, kit, x: X0 + mx, y: Y0 + my, a: 1.2, route: o?.route?.map(([a, b]: number[]) => ({ x: X0 + a, y: Y0 + b })), job: o?.route ? 'patrol' : undefined, look: { skin, hair, hairStyle, top, top2, topKind: 'vest', legs: ['#3a4250', '#4a4236', '#2f3a44'][i % 3], shoes: '#2a201c', harness: '#3a2c22', ...(i === 0 ? { hat: 'cap', hatCol: '#a8542f' } : i === 4 ? { beard: '#8a3f22' } : i === 5 ? { hat: 'beanie', hatCol: '#7a4a3a' } : {}) } }); });
  beasts.cages.add({ id: 'bear', x: X0 + 15.5, y: Y0 + 43, holds: 'bear', gate: 'n' }); crew.update(g, 1); put(x, y, CAMP);
}
/** four more of them at a road block, out of sight of the depot */
function post() {
  const g = G, c = { x: X0 - 12, y: Y0 + 57 }; camp(g, { id: 'road', side: 'depot', name: 'The road block', x: c.x, y: c.y, r: 9, lvl: 1 }); (['pistol', 'rifle', 'club', 'pistol'] as const).forEach((kit, i) => { const [skin, hair, hairStyle, , top2] = LOOKS[(i + 2) % 6]; spawnFighter(g, { pid: `road.${i}`, side: 'depot', camp: 'road', hostile: true, kit, x: c.x + [0, 2.4, -2.2, 0.6][i], y: c.y + [-2, 1, 1.4, 2.6][i], a: 0, look: { skin, hair, hairStyle, top: '#4f6a5e', top2, topKind: 'vest', legs: '#3a4250', shoes: '#2a201c', harness: '#3a2c22' } }); }); crew.update(g, 1);
}
const fresh = (x?: number, y?: number) => visit(visitN, x, y); let visitN = 2;
/** they have seen somebody at the crates */
const alarm = () => { const p = G.player; p.crouch = false; p.unseen = 0; const o = men().sort((a: any, b: any) => hyp(a.x - p.x, a.y - p.y) - hyp(b.x - p.x, b.y - p.y)).find((m: any) => G.world.ray(m.x, m.y, p.x, p.y)) || men()[0]; o.a = Math.atan2(p.y - o.y, p.x - o.x); o.sus = 1; };
const fight = (then: () => void) => { if (men().length < 5 || !men().some((o: any) => o.m === 'fight')) { fresh(); alarm(); soon(1.4, then); } else then(); }; const later: { t: number; f: () => void }[] = []; const soon = (t: number, f: () => void) => later.push({ t: G.t + t, f });
const shoot = (o: any, dmg: number) => { if (!o) return; const p = G.player; G.tracers.push({ x0: p.x, y0: p.y, x1: o.x, y1: o.y, t: 0.06 }); G.sound.play('rifle', { x: p.x, y: p.y }); G.hitPerson(o, dmg, { kind: 'gun', from: p, crit: false }); };
const TRY: [string, string, () => void][] = [
  ['Attack', 'One shouts a side and comes from there. Another keeps you busy', () => { fresh(); alarm(); }],
  ['Teamwork', 'The same people on the same day, each for themselves', () => { crew.on = !crew.on; fresh(); alarm(); }],
  ['Wound one', 'A friend drags them behind cover. Let them, or use it', () => fight(() => { const o = men().filter((m: any) => m !== team()?.lead && !m.wound && m.kit !== 'blade').sort((a: any, b: any) => hyp(a.x - G.player.x, a.y - G.player.y) - hyp(b.x - G.player.x, b.y - G.player.y))[0]; if (o) { o.hp = 2; o.cr = 0; shoot(o, 6); } })],
  ['Shoot the leader', 'The one with the golden mark. No orders for five seconds', () => fight(() => { const o = team()?.lead || men()[0]; o.hp = 1; o.cr = 0; shoot(o, 400); })],
  ['Break them', 'Beaten, they fall back half by half', () => fight(() => { const q = team(); if (q) q.morale = 0.3; })],
  ['Let them lose you', 'They split up the places to look', () => fight(() => { const p = G.player; for (const o of men()) { o.lastX = p.x; o.lastY = p.y; o.lastVX = 3; o.lastVY = -1; } const q = team(); if (q) { q.known = { x: p.x, y: p.y, vx: 3, vy: -1, t: G.t - 6 }; } put(43.4, 41.6, { x: X0 + 36, y: Y0 + 36 }); p.unseen = 30; soon(26, () => { p.unseen = 0; }); })],
  ['A noise', 'One or two go to look, the rest watch the other side', () => { if (men().some((o: any) => o.m !== 'idle') || men().length < 6) fresh(32, 45); G.player.crouch = true; soon(0.6, () => { const x = X0 + 28.6, y = Y0 + 36.4; G.sound.play('hit.metal', { x, y }); G.fx.burst('spark', x, y, 0.8, 10); G.noise(x, y, 30, 'lure'); }); }],
  ['A fire', 'Two put it out. Behind their backs the way is free', () => { fresh(32, 45); soon(0.6, () => { const f = G.fx.fire(X0 + 26.4, Y0 + 37.4, 1.4, 40, 0.4, 'world'); f.light = undefined; G.sound.play('fire.ignite', { x: X0 + 26.4, y: Y0 + 37.4 }); }); }],
  ['Free the bear', 'All of them have something better to do', () => { fresh(25.5, 42.5); soon(0.4, () => beasts.cages.open('bear', 'player')); }],
  ['Money', 'A greedy one wants 20 scrap to look away. Press Use to pay', () => { fresh(33.6, 45); const o = men()[4], m = crew.of(o); if (!m) return; m.trait = 'greedy'; G.items.scrap = Math.max(G.items.scrap || 0, 40); o.x = X0 + 32.4; o.y = Y0 + 41.4; o.post = { x: o.x, y: o.y, a: 1.8 }; o.a = Math.atan2(G.player.y - o.y, G.player.x - o.x); G.player.ready = 0; G.player.crouch = false; o.sus = 0.9; }],
  ['Call for help', 'The bell rings. Half of the post on the road comes running', () => { fresh(); post(); alarm(); soon(1.6, () => { const c = G.camps.get('depot'); if (c && c.mood !== 'alarm') ringBell(G, c, c.alarms[0].x, c.alarms[0].y); }); }],
  ['Next visit', 'Another leader, another plan, other posts', () => { visitN++; fresh(); alarm(); }],
  ['Thoughts', 'Roles, plans and ways, drawn over them', () => { show = !show; crew.signs = show; }],
  ['Day or night', '', () => { G.hour = G.hour > 7 && G.hour < 20 ? 22 : 18.4; }],
];
const press = (i: number) => { at = i; TRY[i][2](); paint(); };
function paint() { buttons.forEach((b, i) => { const [t] = TRY[i], word = t === 'Teamwork' ? `Teamwork: ${crew.on ? 'on' : 'off'}` : t === 'Next visit' ? `Next visit (this is ${visitN})` : t === 'Thoughts' ? `Thoughts: ${show ? 'shown' : 'hidden'}` : t; b.textContent = `${i < 9 ? i + 1 : i === 9 ? 0 : '-=TN'[i - 10]}  ${word}`; b.style.background = i === at ? '#5a4a2c' : t === 'Teamwork' && !crew.on ? '#4a2622' : '#2a2d38'; b.style.borderColor = i === at ? '#ffcf5a' : '#5a5140'; }); note.textContent = TRY[at][1]; }
const CODES = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'KeyT', 'KeyN'];
const panel: Module = {
  id: 'panel',
  init(g: any) {
    G = g; g.flags.noHorde = g.flags.noFoes = g.flags.freezeClock = true; g.warnShots = true; later.length = 0; visitN = 2; g.settings.zoom = 1; box?.remove(); box = document.createElement('div'); box.style.cssText = 'position:fixed;right:10px;top:10px;width:212px;font:12px/1.25 monospace;color:#e8e2d0;background:#14161eea;border:2px solid #5a5140;padding:8px;z-index:9;user-select:none';
    for (const e of ['mousedown', 'mouseup', 'click', 'pointerdown', 'wheel']) box.addEventListener(e, (q) => q.stopPropagation()); buttons = TRY.map((_, i) => { const b = document.createElement('button'); b.style.cssText = 'display:block;width:100%;margin:0 0 3px;padding:4px 7px;font:inherit;color:inherit;border:1px solid #5a5140;text-align:left;cursor:pointer'; b.onclick = () => { press(i); b.blur(); }; box.append(b); return b; });
    note = document.createElement('div'); note.style.cssText = 'min-height:32px;color:#ffe2a0;padding:4px 2px 6px'; const help = document.createElement('div'); help.style.cssText = 'color:#b9b09a;border-top:1px solid #5a5140;padding:6px 2px 0;font-size:11px;white-space:pre-line'; help.textContent = 'Keyboard and mouse\nWASD walk, right mouse aim, left mouse shoot, Ctrl crouch, Space dodge, Q shove, R reload, E use\nController\nLeft stick walk, LT aim, RT shoot, B crouch, RB dodge, X shove, reload, A use. D-pad down picks a button of this list, LS presses it'; box.append(note, help); document.body.append(box); paint();
  },
  update(g: any) {
    for (let i = 0; i < later.length; i++) if (later[i].t <= g.t) later.splice(i--, 1)[0].f(); g.player.hp = Math.max(g.player.hp, 40); if (g.player.down) g.player.down = false; g.items.rounds = g.items.shells = 99; if (g.ui.screen) return; const I = g.input; CODES.forEach((k, i) => { if (I.hit(k)) press(i); }); if (I.hit('down')) { at = (at + 1) % TRY.length; paint(); } if (I.hit('ls')) press(at);
  },
};
boot({ land, sound, atmosphere: atmos, mods: [panel, beasts, crew, atmosphere, soundModule], saveKey: false, soundOff: () => mix.ctx?.state !== 'running', prepare: (g) => { g.warnShots = true; }, begin: (api) => { if ((window as any).manual) return; api.newGame(); press(0); } });
Object.assign(window as any, { crew, beasts, TRY, press, fresh, visit, men, team, put, alarm, CAMP, X0, Y0, ringBell, spawnFighter, later });
