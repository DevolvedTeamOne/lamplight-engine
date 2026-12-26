// The rules that belong to this game alone: braziers, gates and levers, the bell that keeps ringing, the keeper's fight and the end.
// A module is one object. The engine calls its functions, and everything else happens over g.bus.
import type { Game, Module } from '../../src/api';
import { menu } from '../../src/menu';
import * as pix from '../../src/pix';
import { all, at } from './map';

const GATES = { crypt: at('gate.crypt'), cells: at('gate.cells') }, KEEPER = 'The Bell Keeper', NIGHT = 23;
/** seconds between two strokes of the bell */ const STROKE = 48;

export function dungeon(tale: { now: { fx(effect: string): void } | null }): Module {
  let G: Game, next = 20, calls = 0; const f = () => G.flags;
  const near = (q: { x: number; y: number; lv: number }, r: number) => q.lv === G.world.level && Math.hypot(q.x - G.player.x, q.y - G.player.y) < r;

  /** The gates are things on the map. breakProp() takes one away for good, and the save remembers it. */
  function open(id: keyof typeof GATES) {
    const q = GATES[id]; f()['dungeon.' + id] = 1; const bars = G.world.findProp('portcullis', q.x, q.y, 2); if (bars) (G.world as any).breakProp(bars);
    G.sound.play('door.bash', q); G.fx.shake(0.3); G.fx.burst('dust', q.x, q.y, 0.2, 40, { sp: 3 }); G.ui.toast('The gate is open', 'lock'); G.bus.emit('dungeon.gate', { id });
  }
  /** Rest, spend points, look after weapons. The brazier is also where the player wakes up after a fall. */
  function rest(q: { x: number; y: number }) {
    const p = G.player, ui = G.ui as any, lv = G.world.level, foot = G.world.slide(q.x, q.y + 1.2, 0.35);
    if (G.foes.some((d) => !d.dead && (d as any).st === 'chase' && Math.hypot(d.x - p.x, d.y - p.y) < 20)) { ui.toast('Not while they are after you'); return; }
    f().homeAt = { x: foot.x, y: foot.y, lv }; G.heal(999); G.sound.play('fire.burst', q); G.bus.emit('dungeon.rest', { x: q.x, y: q.y, lv }); G.save(); ui.toast('The fire will remember you. Saved', 'fire');
    ui.open(menu(G, { id: 'brazier', title: 'The brazier', text: () => 'It is warm here, and nothing follows you into the light.', back: 'Go on', rows: () => [
      { label: 'The web', note: 'Spend points, or take them back', icon: 'star', right: p.points ? String(p.points) : '', go: () => ui.skills() },
      { label: 'Weapons and bags', note: 'What you carry, and what you left at a fire', icon: 'blade', go: () => ui.bagOpen(true) },
      { label: 'Work on a weapon', note: 'Costs silver', icon: 'power', go: () => ui.bench() },
    ] }));
  }
  function stroke(loud: boolean) {
    const b = at('bell'), deep = -G.world.level; G.sound.play('bell.church', { vol: 0.35 + deep * 0.2, pitch: 0.62 }); G.fx.shake(0.12 + deep * 0.08);
    G.bus.emit('dungeon.bell'); if (loud || deep) G.noise(G.player.x, G.player.y, loud ? 40 : 7 + deep * 2, 'world'); if (near(b, 30)) G.fx.burst('dust', b.x, b.y, 2.5, 30, { sp: 4 });
  }
  const keeper = () => G.foes.find((d) => d.name === KEEPER && !d.dead);
  /** When he is hurt he rings, and the brothers come out of the walls. Twice. */
  function fight() {
    const d = keeper(); if (!d || d.hp > d.hpMax * (calls ? 0.33 : 0.66) || calls > 1) return;
    calls++; stroke(true); G.ui.toast('He calls them by their names', 'bell'); all('rise').forEach((q, i) => { if ((i + calls) % 2) return; const s = G.spawnFoe(q.x, q.y, { rank: 'common', affix: calls > 1 && i < 2 ? ['quick'] : [], keep: true } as any) as any; s.st = 'chase'; s.aware = 1; s.lastX = G.player.x; s.lastY = G.player.y; s.lastT = G.t; G.fx.burst('smoke', q.x, q.y, 0.3, 24, { up: 2 }); G.sound.play('foe.rise', q); });
  }
  /** The last card: what was done, and how long it took. */
  function finale(which: string) {
    const g = G, mins = Math.round(g.t / 60), falls = g.flags['dungeon.falls'] || 0, rows = [`${(g as any).kills} of the dead laid to rest`, falls ? (falls === 1 ? 'You fell once' : `You fell ${falls} times`) : 'You never fell', mins === 1 ? 'One minute under the ground' : `${mins} minutes under the ground`, `Level ${g.player.level}`];
    g.ui.open({ id: 'finale', big: true, draw(c, W, H, t) {
      pix.rect(c, 0, 0, W, H, 'rgba(10,8,16,.82)'); pix.text(c, which === 'rung' ? 'Every name' : 'Silence', W / 2, H / 2 - 92, { font: 'big', align: 'center', c: '#f4ecd8' });
      pix.wrap(which === 'rung' ? 'They were called one last time, and nobody was left out. In the morning there is only a bell.' : 'Whatever they were waiting for will not come. In the morning there is only grass, and a hole in it.', 330).forEach((l, i) => pix.text(c, l, W / 2, H / 2 - 52 + i * 14, { align: 'center', c: '#cfc7ae' }));
      rows.forEach((l, i) => { if (t > 0.6 + i * 0.4) pix.text(c, l, W / 2, H / 2 + 2 + i * 15, { align: 'center', c: '#f2a94a' }); }); if (t > 2.6) pix.text(c, 'Press to go on', W / 2, H / 2 + 80, { align: 'center', c: '#8f8796' });
    }, update(inp) { if (inp.ok || inp.back || inp.click) g.ui.close(); } });
  }

  return {
    id: 'dungeon',
    save: () => ({ next, calls }), load(d) { next = d?.next ?? 20; calls = d?.calls ?? 0; },
    init(g) {
      G = g; g.flags.freezeClock = g.flags.noFoes = g.flags.noHorde = true; (g as any).deep = [0.1, 0.095, 0.15]; if (!g.flags['dungeon.end']) g.hour = NIGHT;
      g.bus.on('wake', () => { g.flags['dungeon.falls'] = (g.flags['dungeon.falls'] || 0) + 1; g.hour = NIGHT; g.day = 0; calls = 0; g.ui.toast('You wake up by the fire', 'fire'); });
      g.bus.on('kill', ({ d }) => { if (d.name !== KEEPER) return; g.flags['dungeon.keeper'] = 1; for (const o of g.foes) if (!o.dead && o !== d) g.hurt(o, 9999, { kind: 'skill' }); g.fx.slow(0.3, 1.2); g.bus.emit('dungeon.boss'); });
      g.bus.on('dungeon.end', ({ which }) => { g.flags['dungeon.end'] = which; g.hour = 6.5; g.flags.homeAt = { ...at('dawn') }; (g as any).scenes.play(which); });
      g.bus.on('scene.end', (e) => { if (e.id === 'broken' || e.id === 'rung') { const q = at('dawn'); if (g.world.level !== q.lv) g.goLevel(q.lv, q.x, q.y); finale(e.id); g.save(); } });
    },
    update(g, dt) {
      if (g.flags['dungeon.end'] || (g as any).cut) return;
      if (!g.flags['dungeon.keeper'] && (next -= dt) <= 0) { next = STROKE; stroke(false); }
      if (g.world.level === -3) fight();
    },
    draw(g) {
      // the ghost gives light, and the bell shimmers once the keeper is gone
      const a = g.person('aldous'); if (a && (a as any).lv === g.world.level) g.fx.light({ x: a.x, y: a.y, z: 1.2, r: 6, c: [0.5, 0.8, 1], i: 1.1 + Math.sin(g.t * 2) * 0.2 } as any);
      const b = at('bell'); if (b.lv === g.world.level && g.flags['dungeon.keeper'] && !g.flags['dungeon.end']) g.fx.light({ x: b.x, y: b.y + 1, z: 2, r: 9, c: [1, 0.8, 0.4], i: 1.6 + Math.sin(g.t * 3) * 0.4 } as any);
    },
    interact(g) {
      const out: ReturnType<NonNullable<Module['interact']>> = [], p = g.player, q = g.world.findProp('brazier', p.x, p.y, 1.8), l = g.world.findProp('lever', p.x, p.y, 1.7);
      if (q) out.push({ x: q.x, y: q.y, r: 1.8, label: 'Rest at the brazier', go: () => rest(q) });
      if (l) out.push({ x: l.x, y: l.y, r: 1.7, label: 'Pull the lever', go: () => { const w = g.world as any, n = (f()['dungeon.levers'] = (f()['dungeon.levers'] || 0) + 1); w.breakProp(l); g.sound.play('door.locked', l); g.fx.shake(0.2); if (n >= 2) open('cells'); else g.ui.toast('One lever down. Something moved, far away', 'lock'); } });
      if (near(GATES.crypt, 2.6) && !f()['dungeon.crypt']) out.push({ ...GATES.crypt, r: 2.6, label: 'Unlock the gate', go: () => { if (g.has('ironkey') > 0) { g.give('ironkey', -1); open('crypt'); } else { g.ui.toast('It is locked. There is a bell on the keyhole', 'lock'); g.sound.play('door.locked'); } } });
      if (near(at('bell'), 3.4) && f()['dungeon.keeper'] && !f()['dungeon.end']) out.push({ ...at('bell'), r: 3.4, label: 'Touch the bell', go: () => tale.now?.fx('run bell.choice') });
      return out;
    },
  };
}
