// Hacking: cameras, lights, doors, alarms and whatever a game adds. rules.ts holds the rules, this file the devices in the world and the screens. README.md says how to use it.
import type { Game, Module, Screen } from '../../src/api';
import { BINDS } from '../../src/binds';
import * as pix from '../../src/pix';
import { angDiff, clamp, hyp, Rng, yawFrame } from '../../src/util';
import { type Breach, breach, CAUGHT, Hacks, LOOP, walk, watchersNear } from './rules';
import type { Act, Content, Device, Net, Options } from './types';
export type * from './types';

const KEY = 'KeyT', PAD = 'ls', BLUE = '#7fd4e8', GREY = '#30343d', /** devices of a network the player is in answer from this far, seen or not */ WIDE = 45, NEAR = 70;
if (!BINDS.some((b) => b.id === 'hack')) BINDS.push({ id: 'hack', name: 'Hack', key: KEY, pad: PAD });
pix.KEYS.hack = ['LS', 'T'];

export type Hacking = Module & {
  /** the rules and the state */ hacks: Hacks; /** what can be reached from here, nearest first */ reach(): Device[];
  /** does it at once, without cost or trace: for a story */ run(device: string, act: string): void; /** opens the view, if there is something to hack */ open(): boolean;
  /** what the player is doing right now */ job(): { device: Device; act: Act; k: number } | null; /** how sure a camera is, 0 to 1 */ eye(id: string): number;
};

export function hacking(content: Content, opt: Options = {}): Hacking {
  const H = new Hacks(content), R = new Rng(Math.random()), eyes = new Map<string, number>(); let G!: Game, extra: Device[] = [], scan = 0, near: Device[] = [], job: { d: Device; a: Act; t: number } | null = null, flash = 0;
  const most = () => opt.most?.(G) ?? 100, range = () => opt.range?.(G) ?? 20, lv = (d: Device) => d.lv || 0, net = (d: Device): Net => H.nets.get(d.net)!, all = () => [...H.devices.values(), ...extra], camp = (n?: Net): any => (n?.camp ? (G as any).camps.get(n.camp) : null);
  const name = (d: Device) => d.name || H.kinds[d.kind]?.name || d.kind, far = (d: Device) => hyp(d.x - G.player.x, d.y - G.player.y);
  /** a network without electricity is dead, and so is one whose fuse box was cut */ const dead = (d: Device) => !G.power || !!camp(net(d))?.dark;
  const reach = () => all().filter((d) => { if (!net(d) || dead(d) || lv(d) !== G.world.level) return false; const q = far(d); if (H.net(d.net).in && q < WIDE) return true; return q < range() && (q < 2.5 || G.world.ray(G.player.x, G.player.y, d.x, d.y)); }).sort((a, b) => far(a) - far(b));

  // ---------- what the acts do ----------
  function doors(d: Device, open: boolean) { const w = G.world; w.at(lv(d), () => { for (const [x, y, s] of d.edges || []) w.setEdge(x, y, s, open ? (d.open ?? 5) : (d.shut ?? 11)); }); }
  /** they know where the player is: the camp searches there, and everybody else hears of it on the bus */
  function alert(n: Net, x: number, y: number) { const c = camp(n); if (!c || c.clear) return; c.knownX = x; c.knownY = y; if (c.alarmCut) G.noise(x, y, 30, 'guard:' + c.side); else (G as any).ringBell(c.id); }
  function effect(d: Device, a: Act) {
    const s = H.dev(d.id), c = camp(net(d));
    if (a.run) a.run(G, d, s); else switch (d.kind + '.' + a.id) {
      case 'camera.loop': s.loop = G.t + LOOP; eyes.delete(d.id); break;
      case 'camera.mark': { let n = 0; for (const o of G.people as any[]) if (o.fi && !o.dead && !o.tagged && o.side !== 'player' && hyp(o.x - d.x, o.y - d.y) < (d.range ?? 13) * 1.4 && G.world.ray(d.x, d.y, o.x, o.y)) { o.tagged = 1; n++; } G.ui.toast(n === 0 ? 'Nobody there' : n === 1 ? 'One of them is marked' : n + ' of them are marked', 'eye'); break; }
      case 'camera.off': s.off = true; eyes.delete(d.id); if (c) G.noise(d.x, d.y, 16, 'lure'); break;
      case 'lamp.off': s.off = true; G.fx.burst('spark', d.x, d.y, 3.2, 8, { sp: 2 }); break;
      case 'lamp.on': s.off = false; break;
      case 'door.open': s.open = true; doors(d, true); G.sound.play('door.open', d); G.noise(d.x, d.y, 8, 'lure'); break;
      case 'door.shut': s.open = false; doors(d, false); G.sound.play('door.bash', d); break;
      case 'speaker.call': G.sound.play('radio', d); G.noise(d.x, d.y, 18, 'lure'); break;
      case 'bell.silence': if (c) { for (const b of c.alarms) b.cut = 1; c.alarmCut = true; c.bellT = 0; ((G.flags.fcamp ||= {})[c.id] ||= { side: c.side }).cut = 1; G.sound.loop('bell.' + c.id, 'alarm.bell', null); G.sound.play('wire.cut', d); } break;
      case 'power.cut': if (c) { c.power ||= { x: d.x, y: d.y }; (G as any).blackout(c.id); } break;
      case 'terminal.copy': { const v = d.gives || {}; for (const k in v.items) G.give(k, v.items[k]); if (v.flag) G.flags[v.flag] = 1; if (v.text) note(name(d), v.text); break; }
    }
    if (['silence', 'cut', 'copy'].includes(a.id)) (s.done ||= []).push(a.id); G.bus.emit('hack', { device: d.id, kind: d.kind, act: a.id, net: d.net });
  }
  function caught(n: Net) { job = null; flash = 1; const p = G.player; G.sound.play('ui.no'); G.ui.toast('They found you. You are out', 'eye'); alert(n, p.x, p.y); G.bus.emit('hack.traced', { net: n.id, x: p.x, y: p.y }); }
  const note = (title: string, text: string) => G.ui.open({ id: 'hack.note', draw(c, W, Hh) { pix.dim(c, W, Hh, 0.7); const h = pix.wrap(text, 270).length * pix.LH.body + 60, x = W / 2 - 150, y = Hh / 2 - h / 2; pix.paper(c, x, y, 300, h, { seed: 8 }); pix.text(c, title, x + 14, y + 8, { font: 'head' }); pix.text(c, text, x + 14, y + 32, { max: 270 }); pix.prompts(c, [['back', 'Back']], x + 14, y + h - 18, G.input as any, pix.INK); }, update(i) { if (i.back || i.ok || i.click) G.ui.close(); } });

  // ---------- the way in ----------
  function breakIn(n: Net) {
    const b: Breach = breach(n.level || 1, opt.skill?.(G) ?? 0, R), Z = 30; let told = '', cell: [number, number] | null = null, hot: number[] = [0, 0];
    const go = (dx: number, dy: number) => { const r = walk(b, dx, dy); if (r === 'wall') return; if (r === 'step') { G.sound.play('ui.move'); told = ''; } if (r === 'caught') { G.sound.play('ui.no'); told = 'A watcher'; if (H.add(n.id, CAUGHT, G.t)) { G.ui.close(); caught(n); } } if (r === 'in') { H.net(n.id).in = true; G.sound.play('card.pin'); G.bus.emit('hack.in', { net: n.id }); G.ui.close(); open(); } };
    const s: Screen & { b: Breach } = {
      id: 'hack.breach', big: true, b,
      draw(c, W, Hh, t) {
        pix.dim(c, W, Hh, 0.78); const x0 = Math.round(W / 2 - (b.w * Z) / 2), y0 = Math.round(Hh / 2 - (b.h * Z) / 2 + 4); hot = [x0, y0]; pix.text(c, n.name, W / 2, y0 - 44, { font: 'head', c: BLUE, align: 'center', shadow: '#0c0e14' }); pix.text(c, 'Reach the star. A number counts the watchers next to it.', W / 2, y0 - 22, { c: pix.CREAM, align: 'center', shadow: '#0c0e14' });
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) {
          const i = y * b.w + x, X = x0 + x * Z, Y = y0 + y * Z, here = x === b.x && y === b.y, goal = x === b.w - 1 && y === b.goal, known = b.seen[i], step = Math.abs(x - b.x) + Math.abs(y - b.y) === 1 && !(known && b.watch[i]);
          pix.rect(c, X + 1, Y + 1, Z - 2, Z - 2, known ? (b.watch[i] ? '#5a1f22' : '#23485a') : '#1b2030'); if (step) { const k = Math.round(120 + 60 * Math.sin(t * 5)); pix.rect(c, X + 1, Y + 1, Z - 2, Z - 2, `rgb(${k},${k + 30},${k + 50})`); pix.rect(c, X + 2, Y + 2, Z - 4, Z - 4, known ? '#23485a' : '#252c40'); }
          if (known && b.watch[i]) pix.icon(c, 'eye', X + 10, Y + 10, pix.BAD); else if (goal && !here) pix.icon(c, 'star', X + 10, Y + 10, pix.LAMP); else if (known) pix.text(c, '' + watchersNear(b, x, y), X + Z / 2, Y + 7, { align: 'center', c: here ? '#ffffff' : BLUE });
          if (here) { pix.rect(c, X + 1, Y + 1, 2, Z - 2, '#ffffff'); pix.rect(c, X + Z - 3, Y + 1, 2, Z - 2, '#ffffff'); }
        }
        const y = y0 + b.h * Z + 10; pix.text(c, told || 'Trace', x0, y - 2, { c: told ? pix.BAD : pix.CREAM, shadow: '#0c0e14' }); pix.bar(c, x0 + b.w * Z - 70, y + 3, 70, 5, H.net(n.id).trace, pix.BAD); pix.prompts(c, [['back', 'Leave']], x0, y + 20, G.input as any);
      },
      update(i) { if (i.back) { G.ui.close(); return; } if (i.click) { cell = [Math.floor((i.mx - hot[0]) / Z), Math.floor((i.my - hot[1]) / Z)]; const dx = cell[0] - b.x, dy = cell[1] - b.y; if (Math.abs(dx) + Math.abs(dy) === 1) go(dx, dy); return; } if (i.nav.x) go(i.nav.x, 0); else if (i.nav.y) go(0, i.nav.y); },
    };
    G.ui.open(s);
  }

  // ---------- the view: everything in reach, over the world ----------
  /** the first device in a direction on the screen, from another */
  const at = (d: Device) => (G.ui as any).scr(d.x, d.y, d.kind === 'camera' || d.kind === 'lamp' ? 3 : 1.1) as [number, number];
  /** the same, kept inside the picture: what is out of view waits at its edge */ let view = [640, 360];
  const spot = (d: Device): [number, number] => { const [x, y] = at(d); return [clamp(x, 14, view[0] - 14), clamp(y, 14, view[1] - 34)]; };
  function open(): boolean {
    const why = opt.can?.(G) ?? true; if (why !== true) { G.ui.toast(why, 'bolt'); return false; } const L = reach(); if (!L.length) { G.ui.toast('Nothing to hack here', 'bolt'); return false; } let pick = L[0], row = 0, hot: number[][] = [];
    const rows = (): { label: string; about: string; right: string; off?: string; go(): void }[] => {
      const n = net(pick); if (H.isShut(n.id, G.t)) return [{ label: 'Locked out', about: 'They changed the locks. Try again in a minute.', right: '', off: 'Locked out', go() {} }];
      if (!H.inside(n.id)) return [{ label: 'Break in', about: 'Opens every device on this network.', right: '', go: () => { G.ui.close(); breakIn(n); } }];
      const A = H.acts(G, pick); return A.length ? A.map((a) => ({ label: a.label, about: a.about, right: '' + a.cost, off: H.S.charge < a.cost ? 'Not enough charge' : undefined, go: () => { H.S.charge -= a.cost; job = { d: pick, a, t: 0 }; G.sound.play('ui.ok'); G.ui.close(); } })) : [{ label: 'Nothing left to do', about: '', right: '', off: 'Nothing left to do', go() {} }];
    };
    const turn = (dx: number, dy: number) => { const [x, y] = spot(pick); let best: Device | null = null, m = 1e9; for (const d of L) { if (d === pick) continue; const [i, j] = spot(d), u = (i - x) * dx + (j - y) * dy, v = Math.abs((i - x) * dy) + Math.abs((j - y) * dx); if (u > 2 && u + v * 2.2 < m) { m = u + v * 2.2; best = d; } } if (best) { pick = best; row = 0; G.sound.play('ui.move'); } };
    const s: Screen & { rows: typeof rows; pick(id?: string): string } = {
      id: 'hack', rows, pick: (id) => { const d = L.find((q) => q.id === id); if (d) { pick = d; row = 0; } return pick.id; },
      draw(c, W, Hh, t) {
        view = [W, Hh]; c.fillStyle = 'rgba(8,20,32,.42)'; c.fillRect(0, 0, W, Hh); const [px, py] = (G.ui as any).scr(G.player.x, G.player.y, 1.2);
        for (const d of [...L].sort((a, b) => +(a === pick) - +(b === pick))) { const [x, y] = spot(d), on = d === pick, inn = H.inside(d.net), col = inn ? BLUE : '#9a8f78'; if (on) { c.strokeStyle = col; c.globalAlpha = 0.7; c.setLineDash([3, 3]); c.lineDashOffset = -t * 12; c.beginPath(); c.moveTo(Math.round(px) + 0.5, Math.round(py) + 0.5); c.lineTo(Math.round(x) + 0.5, Math.round(y) + 0.5); c.stroke(); c.setLineDash([]); c.globalAlpha = 1; } const r = on ? 9 : 7; pix.rect(c, x - r, y - r, r * 2, r * 2, on ? col : '#0c141e'); pix.rect(c, x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2, '#101c28'); pix.icon(c, H.kinds[d.kind]?.icon || 'bolt', x - 4, y - 4, col); }
        const w = 210, x = spot(pick)[0] > W / 2 ? 12 : W - w - 12, y = 40, Q = rows(), n = net(pick); row = clamp(row, 0, Q.length - 1); pix.paper(c, x, y, w, 74 + Q.length * 20 + 34, { seed: 5 }); pix.text(c, name(pick), x + 12, y + 7, { font: 'head' }); pix.text(c, n.name, x + 12, y + 25, { c: pix.SOFT }); hot = [];
        Q.forEach((q, k) => { const Y = y + 46 + k * 20; hot.push([x + 6, Y - 3, w - 12, 20]); if (k === row) { pix.rect(c, x + 6, Y - 3, w - 12, 19, 'rgba(40,120,150,.22)'); (G.ui as any).focus?.(x + 6, Y - 3, w - 12, 19); } pix.text(c, pix.cut(q.label, w - 56), x + 12, Y, { c: q.off ? pix.SOFT : pix.INK }); if (q.right) pix.text(c, q.right, x + w - 12, Y, { align: 'right', c: q.off ? pix.BITE : pix.INK }); });
        const Y = y + 50 + Q.length * 20; pix.text(c, Q[row].about, x + 12, Y, { font: 'tiny', max: w - 24, c: pix.SOFT }); pix.text(c, 'Charge', x + 12, Y + 24, { font: 'tiny' }); pix.bar(c, x + 60, Y + 27, 52, 4, H.S.charge / most(), '#3a8fb0'); pix.text(c, 'Trace', x + 120, Y + 24, { font: 'tiny' }); pix.bar(c, x + 156, Y + 27, 42, 4, H.net(n.id).trace, pix.BITE); pix.prompts(c, [['ok', 'Do it'], ['alt', 'Next device'], ['back', 'Back']], 14, Hh - 20, G.input as any);
      },
      update(i) {
        if (i.back || i.hit(KEY) || i.hit(PAD)) { G.ui.close(); return; } if (i.alt) { pick = L[(L.indexOf(pick) + 1) % L.length]; row = 0; G.sound.play('ui.move'); } const Q = rows(), up = row + i.nav.y; if (i.nav.y && up >= 0 && up < Q.length) { row = up; G.sound.play('ui.move'); } else if (i.nav.y) turn(0, i.nav.y); if (i.nav.x) turn(i.nav.x, 0);
        let press = i.ok; if (i.click) { const k = hot.findIndex((b) => i.mx >= b[0] && i.mx < b[0] + b[2] && i.my >= b[1] && i.my < b[1] + b[3]); if (k >= 0) { row = k; press = true; } else { const d = L.map((q) => [q, hyp(spot(q)[0] - i.mx, spot(q)[1] - i.my)] as const).sort((a, b) => a[1] - b[1])[0]; if (d[1] < 16) { pick = d[0]; row = 0; G.sound.play('ui.move'); } } }
        if (press) { const q = rows()[row]; if (!q) return; if (q.off) { G.sound.play('ui.no'); G.ui.toast(q.off, 'bolt'); } else q.go(); }
      },
    };
    G.sound.play('web.open'); G.ui.open(s); return true;
  }

  // ---------- cameras ----------
  /** which way it looks right now */ const facing = (d: Device) => (d.a || 0) + Math.sin(G.t * 0.55 + d.x) * (d.sweep ?? 0.6), blind = (d: Device) => { const s = H.dev(d.id); return !!s.off || (s.loop || 0) > G.t || dead(d) || !!camp(net(d))?.clear; };
  function sees(d: Device): number { const p = G.player as any, q = far(d), r = d.range ?? 13; if (blind(d) || lv(d) !== G.world.level || q > r || p.down || p.unseen > 0 || p.ghost || G.flags.safe || opt.minds?.(G, d) === false) return 0; if (Math.abs(angDiff(facing(d), Math.atan2(p.y - d.y, p.x - d.x))) > (d.half ?? 0.45) || !G.world.ray(d.x, d.y, p.x, p.y)) return 0; const lit = clamp(1 - G.night * 0.6 * (1 - (G as any).litK)); return clamp(1.25 - q / r) * lit * (1 - G.weather.fog * 0.5) * (p.crouch ? 0.7 : 1); }
  function watch(dt: number) { for (const d of near) { if (d.kind !== 'camera') continue; const s = sees(d), was = eyes.get(d.id) || 0, e = s ? Math.min(1, was + s * dt * 1.1) : Math.max(0, was - dt * 0.35); eyes.set(d.id, e); if (s && !was) G.sound.play('ui.move', { x: d.x, y: d.y }); if (e >= 1 && was < 1) { const p = G.player, n = net(d); G.sound.play('foe.notice', d); G.bus.emit('camera.seen', { device: d.id, net: n.id, x: p.x, y: p.y }); alert(n, p.x, p.y); } } }

  const mod: Hacking = {
    id: 'hacking', hacks: H, reach, open, job: () => job && { device: job.d, act: job.a, k: job.t / job.a.secs }, eye: (id) => eyes.get(id) || 0,
    run(id, act) { const d = all().find((q) => q.id === id), a = d && H.kinds[d.kind]?.acts.find((q) => q.id === act); if (d && a) effect(d, a); },
    init(g) { G = g; job = null; flash = 0; eyes.clear(); extra = opt.more?.(g) || []; scan = 0; near = []; },
    update(g, dt) {
      G = g; H.tick(dt, most(), opt.regen?.(g) ?? 4); flash = Math.max(0, flash - dt); const p = g.player as any;
      if ((scan -= dt) <= 0) { scan = 0.5; extra = opt.more?.(g) || []; near = all().filter((d) => far(d) < NEAR); for (const d of near) if (d.kind === 'door' && d.edges && !H.dev(d.id).open && g.world.at(lv(d), () => g.world.edge(...d.edges![0])) === 0) doors(d, false); } // a door the map does not have yet is put in, shut
      watch(dt);
      if (job) { const d = job.d; if (p.down || dead(d) || !reach().includes(d)) { g.ui.toast('The connection is lost', 'bolt'); job = null; } else if ((job.t += dt) >= job.a.secs) { const a = job.a; job = null; effect(d, a); if (H.add(d.net, a.trace, g.t)) caught(net(d)); } }
      const i = g.input; if (!g.ui.screen && !p.down && !p.vehicle && !job && (i.hit(KEY) || i.hit(PAD))) open();
    },
    draw(g) {
      const P = g.fx.parts, was = P.lift; for (const d of near) {
        if (lv(d) !== g.world.level) continue; const s = H.dev(d.id), no = dead(d), F = (z: number, a: number) => yawFrame(d.x, d.y, z, a);
        if (d.kind === 'camera') { const a = facing(d), b = blind(d), e = eyes.get(d.id) || 0; if (d.body !== false) { P.cyl(F(0, 0), 0, 0, 1.5, 0.12, 3, GREY); P.box(F(0, a), 0.08, 0, 3.05, 0.46, 0.2, 0.2, '#c8ccd2'); P.box(F(0, a), 0.33, 0, 3.05, 0.04, 0.14, 0.14, b ? '#20242c' : e > 0.05 ? '#ff4a30' : BLUE, b ? 0 : 1); } if (!b) g.fx.light({ x: d.x, y: d.y, z: 3, r: (d.range ?? 13) + 1, c: e > 0.05 ? [1, 0.25, 0.15] : [0.35, 0.8, 1], i: 0.5 + e, dir: a, cone: d.half ?? 0.45, sh: 0 }); }
        if (d.kind === 'lamp') { const lit = !s.off && !no && g.night > 0.1; if (d.body !== false) { P.cyl(F(0, 0), 0, 0, 1.6, 0.12, 3.2, GREY); P.box(F(0, d.a || 0), 0.1, 0, 3.25, 0.4, 0.5, 0.16, '#d8d8d0', lit ? 1 : 0); } if (lit) g.fx.light({ x: d.x, y: d.y, z: 3.2, r: d.range ?? 11, c: [1, 0.92, 0.75], i: 1.6 * g.night }); }
        if (d.body !== false && ['terminal', 'speaker', 'bell', 'power'].includes(d.kind)) { const f = F(0, d.a || 0), run = !no && !s.off; if (d.kind === 'speaker') { P.cyl(f, 0, 0, 1.4, 0.1, 2.8, GREY); P.box(f, 0.1, 0, 2.7, 0.3, 0.4, 0.35, '#8a8f98'); } else { P.box(f, 0, 0, 0.6, 0.35, 0.6, 1.2, '#4a5260'); P.box(f, 0.18, 0, 0.95, 0.02, 0.44, 0.3, run ? BLUE : '#1a1e26', run ? 0.8 : 0); } }
      } P.lift = was;
    },
    hud(c, W, Hh, g) {
      if (g.ui.screen) return; if (flash > 0) { c.fillStyle = `rgba(200,40,40,${(flash * 0.25).toFixed(2)})`; c.fillRect(0, 0, W, Hh); }
      for (const d of near) { const e = eyes.get(d.id) || 0; if (e < 0.02 || lv(d) !== g.world.level) continue; const [x, y] = at(d); pix.bar(c, x - 10, y - 18, 20, 3, e, e >= 1 ? pix.BAD : pix.LAMP); }
      if (job) { const [x, y] = (g.ui as any).scr(g.player.x, g.player.y, 2.3); pix.text(c, job.a.label, x, y - 16, { align: 'center', c: BLUE, shadow: '#0c0e14' }); pix.bar(c, x - 24, y, 48, 3, job.t / job.a.secs, BLUE); return; }
      if (!g.player.vehicle && near.length && near.some((d) => far(d) < range())) { const q = reach(); if (q.length) pix.prompt(c, 'hack', 14, Hh - 92, g.input, 'Hack'); }
    },
    save: () => H.save(), load: (d) => H.load(d),
  };
  return mod;
}
export default hacking;
