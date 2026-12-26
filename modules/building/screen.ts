// Build mode: the game goes on while the bar is open. Press, drag, let go. The preview shows what will stand there and why not.
import { ITEM } from '../../game/data';
import type { Input, Screen } from '../../src/api';
import { LH } from '../../src/api';
import * as pix from '../../src/pix';
import { clamp, hyp, yawFrame } from '../../src/util';
import { isoDir } from '../../src/game';
import type { Builder, Target } from './index';
import { ghost, grid, picture } from './look';
import { wire } from './power';
import { type Op, type At } from './rules';
import { TABS } from './stock';
import type { Costs, Piece, Tab, Thing } from './types';

Object.assign(pix.KEYS, { 'build.place': ['A', 'LMB'], 'build.off': ['X', 'RMB'], 'build.turn': ['LT', 'R'], 'build.stuff': ['Y', 'Q'], 'build.piece': ['RB', 'Wheel'], 'build.tab': ['→', '1-7'] });
/** what was in hand when build mode was last open */ const last = { tab: 'walls' as Tab, piece: {} as Record<string, string>, stuff: '', rot: 0 };
const OK = '#8fe08a', NO = '#ff8a78';

export function buildScreen(b: Builder, start?: string): Screen & { world(): void } {
  const g = b.g as any, base = b.base, know = (p: Piece) => !b.opt.knows || b.opt.knows(p, g), tabs = TABS.filter(([t]) => base.list.some((p) => p.tab === t && know(p))), reach = b.opt.reach ?? 11;
  if (start) { const p = base.pieces.get(start); if (p) { last.tab = p.tab; last.piece[p.tab] = p.id; } } if (!tabs.some(([t]) => t === last.tab)) last.tab = tabs[0][0];
  const L = () => base.list.filter((p) => p.tab === last.tab && know(p)), cur = (): Piece => L().find((p) => p.id === last.piece[last.tab]) || L()[0], stuff = () => { const m = base.madeOf(cur()); return m.find((q) => q.id === last.stuff) || m[0]; };
  let at: At = [g.player.x + Math.cos(g.player.a) * 2, g.player.y + Math.sin(g.player.a) * 2], from: At | null = null, ops: Op[] = [], aim: Target | null = null, line = '', bad = false, far = false, dirty = 0, over = -1, t0 = 0, tie: Thing | null = null, told = 0, done: At | null = null, hold = 0; const boxes: { x: number; y: number; w: number; h: number; go: () => void }[] = [];
  const say = (s: string) => { if (g.t - told > 0.6) { told = g.t; g.ui.toast(s, 'star'); } g.sound.play('ui.back'); }, floors = () => ['floor', 'roof', 'gable', 'stairs'].includes(cur().how), drags = () => ['edge', 'floor', 'roof', 'gable', 'room', 'boards', 'plates'].includes(cur().how);
  const pick = (id: string) => { last.piece[last.tab] = id; from = null; tie = null; done = null; dirty = 0; g.sound.play('ui.move'); }, tab = (t: Tab) => { last.tab = t; done = null; from = null; tie = null; dirty = 0; g.sound.play('ui.move'); };
  const nextPiece = (n: number) => { const l = L(), i = l.indexOf(cur()); pick(l[(i + n + l.length) % l.length].id); }, nextTab = (n: number) => tab(tabs[(tabs.findIndex(([t]) => t === last.tab) + n + tabs.length) % tabs.length][0]), nextStuff = () => { const m = base.madeOf(cur()); if (m.length < 2) return; last.stuff = m[(m.indexOf(stuff()!) + 1) % m.length].id; dirty = 0; g.sound.play('ui.move'); };
  const money = (c: Costs) => Object.entries(c).filter(([, n]) => n);

  function plan() {
    const p = cur(), m = stuff(); ops = []; aim = null; line = ''; bad = false; far = hyp(at[0] - g.player.x, at[1] - g.player.y) > reach + 0.5; const a = from || at;
    if (p.how === 'remove' || p.how === 'mend') { aim = b.target(at[0], at[1]); if (p.how === 'mend' && (!aim || b.wear(aim) < 0.02)) { const t = b.target(at[0], at[1], true); if (t && b.wear(t) > 0.02) aim = t; } if (p.how === 'mend' && aim && b.wear(aim) < 0.02) line = 'Nothing is broken here'; else line = aim ? (p.how === 'mend' ? 'Mend' : 'Take down') : p.how === 'mend' ? 'Point at something that is damaged' : 'Point at something you built, or at furniture'; bad = !aim; return; }
    if (p.how === 'wire') { const t = b.target(at[0], at[1]); aim = t?.is === 'thing' && b.doings.electric(t.t) ? t : null; line = !aim ? 'Point at something electric' : tie ? 'Join the two, or cut the wire between them' : 'Start the wire here'; bad = !aim; return; }
    if (done && !from) { if (hyp(at[0] - done[0], at[1] - done[1]) < 0.35) return; done = null; } // what was just built is not in its own way
    ops = base.plan(p, m?.id || '', a, at, last.rot, g.world.level, b.site); const good = ops.filter((o) => !o.bad); bad = !good.length; line = ops.find((o) => o.bad)?.bad && bad ? ops.find((o) => o.bad)!.bad! : ''; if (!ops.length) line = 'It stands there already';
    if (!bad && !b.has(base.bill(good))) { bad = true; line = 'You have too little for that'; for (const o of ops) o.bad ||= line; } if (far) { line = 'Too far away'; bad = true; for (const o of ops) o.bad ||= line; }
  }
  function place() {
    const p = cur(); plan(); if (far) { say('Too far away'); return; }
    if (p.how === 'remove') { if (aim) take(aim); return; }
    if (p.how === 'mend') { if (!aim) return; const e = b.mend(aim); if (e) say(e); return; }
    if (p.how === 'wire') { if (aim?.is !== 'thing') { tie = null; return; } if (!tie) { tie = aim.t; g.sound.play('ui.move'); return; } if (tie !== aim.t) { if (hyp(tie.x - aim.t.x, tie.y - aim.t.y) > 24) say('The wire is too short'); else { const on = wire(base.S.wires, tie.id, aim.t.id); g.sound.play(on ? 'ui.ok' : 'wire.cut', aim.t); } } tie = aim.t; return; }
    if (bad) { if (line) say(line); return; } b.build(ops); dirty = 0; done = [...at];
  }
  function take(t: Target) { if (hyp(t.x - g.player.x, t.y - g.player.y) > reach + 3) { say('Too far away'); return; } const e = b.remove(t); if (e) say(e); dirty = 0; }

  return {
    id: 'build', live: true, big: true,
    open() { g.handsFull = true; t0 = g.t; g.act = null; }, close() { g.handsFull = false; from = null; },
    update(inp: Input, dt: number) {
      g.handsFull = true; g.act = null; const p = g.player, w = g.world; if (p.down || p.vehicle || g.cut) { g.ui.close(); return; }
      if (g.t - t0 > 0.05 && (inp.hit('Escape') || inp.hit('b') || inp.hit('KeyB') || inp.hit('menu'))) { if (from) { from = null;  return; } if (tie) { tie = null; return; } g.ui.close(); return; }
      // the cursor: the mouse, or the right stick
      const org = { org: { x: w.wx, y: w.wy }, ht: g.ht }; if (inp.pad) { const [sx, sy] = isoDir(inp.rx, inp.ry * 1.6); at = [at[0] + sx * dt * 8 + p.vx * dt, at[1] + sy * dt * 8 + p.vy * dt]; const d = hyp(at[0] - p.x, at[1] - p.y); if (d > reach) at = [p.x + ((at[0] - p.x) / d) * reach, p.y + ((at[1] - p.y) / d) * reach]; }
      else { const q = g.gfx.toWorld(inp.mx / g.gfx.k, inp.my / g.gfx.k, 0, org); at = [q[0], q[1]]; }
      over = inp.pad ? -1 : boxes.findIndex((q) => inp.mx >= q.x && inp.my >= q.y && inp.mx < q.x + q.w && inp.my < q.y + q.h);
      for (let n = 1; n <= tabs.length; n++) if (inp.hit('Digit' + n)) tab(tabs[n - 1][0]); if (inp.pad) { if (inp.hit('right')) nextTab(1); if (inp.hit('left')) nextTab(-1); if (inp.hit('up') || inp.hit('rb')) nextPiece(1); if (inp.hit('down') || inp.hit('lb')) nextPiece(-1); }
      if (inp.wheel) nextPiece(inp.wheel > 0 ? 1 : -1); if (inp.hit('KeyQ') || inp.hit('y')) nextStuff(); if (inp.hit('KeyR') || inp.hit('lt')) { last.rot = (last.rot + 1) % 4; g.sound.play('ui.move'); dirty = 0; } if (inp.hit('Mouse1')) copy();
      const press = inp.hit('Mouse0') || inp.hit('a') || inp.hit('Enter'), held = inp.down('Mouse0') || inp.down('a') || inp.down('Enter'); if (press && over >= 0) { boxes[over].go(); return; }
      if (press && drags()) from = [...at]; else if (press) { place(); hold = 0.45; } else if (held && !from && ['remove', 'mend'].includes(cur().how) && (hold -= dt) <= 0) { hold = 0.12; plan(); if (aim) place(); }
      if (from && !held) { place(); from = null; }
      if (inp.hit('Mouse2') || inp.hit('x') || inp.hit('KeyX')) { if (from) from = null; else { const t = b.target(at[0], at[1], floors()); if (t) take(t); hold = 0.45; } } else if ((inp.down('Mouse2') || inp.down('x')) && !from && (hold -= dt) <= 0) { hold = 0.14; const t = b.target(at[0], at[1], floors()); if (t && t.is !== 'prop') take(t); }
      if ((dirty -= dt) <= 0) { dirty = 0.06; plan(); }
    },
    /** the preview, drawn into the world by the module */
    world() {
      const P = g.fx.parts, m = stuff(), n = ops.length; g.fx.light({ x: at[0], y: at[1], z: 2.2, r: 6, c: [1, 0.95, 0.82], i: 0.75 * g.night, sh: 0 }); grid(P, at[0], at[1], 0);
      for (const o of n > 420 ? ops.slice(0, 420) : ops) ghost(P, o, o.do === 'thing' ? b.piece(o.p) : undefined, 'm' in o && o.m ? base.mat(o.m) : m, (o.do === 'tile' ? o.lv - g.world.level : 0) * LH, g.t);
      if (n && ops[0].do === 'thing' && ['flood', 'solar', 'bed'].includes(cur().does || '')) P.box(yawFrame(ops[0].x, ops[0].y, 0.04, (ops[0].rot * Math.PI) / 2), 0, 1, 0, 0.14, 0.7, 0.03, '#ffe08a', 1);
      const mark = (x: number, y: number, r: number, c: string) => { P.shadow = 0; for (let i = 0; i < 4; i++) { const F = yawFrame(x, y, 0.05, (i * Math.PI) / 2 + g.t * 0.6); P.box(F, r, 0, 0, 0.08, r * 0.7, 0.04, c, 1); } P.reset(); }; if (aim) mark(aim.x, aim.y, 0.75, cur().how === 'remove' ? NO : OK); if (tie) mark(tie.x, tie.y, 0.7, '#ffd24a');
      // what is broken, and what stood here before it was torn down
      if (cur().tab === 'tools' || cur().how === 'edge') for (const t of b.damaged(at[0], at[1], 9)) if (t.is === 'edge' && t.e.down) ghost(P, { do: 'edge', x: t.ex, y: t.ey, d: t.d, lv: 0, p: t.e.p, m: t.e.m, code: t.e.code, pays: {} } as Op, undefined, base.mat(t.e.m), 0, g.t); else if (cur().how === 'mend') { P.shadow = 0; P.box(yawFrame(t.x, t.y, 2.6 + Math.sin(g.t * 4) * 0.08, g.t * 2), 0, 0, 0, 0.16, 0.16, 0.16, NO, 1); P.reset(); }
      if (tie && aim?.is === 'thing' && aim.t !== tie) { P.shadow = 0; P.limb([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0], [tie.x, tie.y, 0.8], [aim.x, aim.y, 0.8], 0.04, 0.04, '#ffd24a', 0, 1); P.reset(); }
    },
    draw(c, W, H) {
      boxes.length = 0; const inp = g.input, p = cur(), l = L(), m = stuff(), S = 38, n = l.length, bw = Math.max(n * (S + 3) + 11, 250), x = Math.round((W - bw) / 2), y = H - S - 34;
      pix.rect(c, x - 2, y - 16, bw + 4, S + 32, 'rgba(14,16,24,.82)'); pix.rect(c, x - 2, y - 16, bw + 4, 1, 'rgba(255,240,200,.35)');
      let X = x + 4; tabs.forEach(([t, name]) => { const w = pix.width(name, 'tiny') + 9, on = t === last.tab; if (on) pix.rect(c, X, y - 14, w, 11, '#e3b341'); pix.text(c, name, X + 5, y - 13, { font: 'tiny', c: on ? '#1c1d21' : '#c9c2ae' }); boxes.push({ x: X, y: y - 15, w, h: 13, go: () => tab(t) }); X += w + 2; });
      X = Math.round((W - n * (S + 3)) / 2); l.forEach((q) => { const on = q === p, qm = base.madeOf(q); pix.rect(c, X, y, S, S - 6, on ? '#59503a' : '#262a36'); if (on) { pix.rect(c, X, y, S, 1, '#ffd98a'); pix.rect(c, X, y + S - 7, S, 1, '#ffd98a'); pix.rect(c, X, y, 1, S - 6, '#ffd98a'); pix.rect(c, X + S - 1, y, 1, S - 6, '#ffd98a'); } c.drawImage(picture(q, qm.find((o) => o.id === last.stuff) || qm[0], S - 6, S - 10), X + 3, y + 2); boxes.push({ x: X, y, w: S, h: S - 6, go: () => pick(q.id) }); X += S + 3; });
      // the piece in hand: what it is, what it is made of, what it costs
      const Y = y + S - 4; pix.text(c, p.name, x + 6, Y, { c: pix.CREAM }); let u = x + 12 + pix.width(p.name); if (m && base.madeOf(p).length > 1) { pix.rect(c, u, Y + 2, 7, 7, m.col); pix.text(c, m.name, u + 10, Y, { c: '#d8c99a' }); u += 18 + pix.width(m.name); }
      const bill = ops.length ? base.bill(ops.filter((o) => !o.bad)) : base.price(p, m?.id || ''); let r = x + bw - 6; if (!base.free && !['mend', 'remove', 'wire'].includes(p.how)) for (const [k, v] of money(Object.keys(bill).length ? bill : base.price(p, m?.id || ''))) { const h = g.has(k), s = `${Math.round(v * 10) / 10} / ${h}`; r -= pix.width(s); pix.text(c, s, r, Y, { c: h >= v ? OK : NO }); r -= 12; pix.icon(c, ITEM[k]?.icon || 'scrap', r, Y + 1, '#ffd98a'); r -= 8; }
      if (p.info) { pix.text(c, p.info, x + 6, Y + 12, { font: 'tiny', c: '#a9a493' }); }
      // the sentence at the cursor
      const t = aim, tail = t?.is === 'thing' ? b.doings.about(t.t) : '', [sx, sy] = g.ui.scr(at[0], at[1], 0), lines: [string, string][] = []; if (t) lines.push([t.name, '#f4ecd6']); if (tail) lines.push([tail, '#d8c99a']); if (line && over < 0) lines.push([line, bad && ops.length ? NO : '#c9c2ae']);
      lines.forEach(([s, k], q) => pix.text(c, s, clamp(sx, pix.width(s) / 2 + 4, W - pix.width(s) / 2 - 4), clamp(sy + 12, 10, y - 62) + q * 11, { align: 'center', c: k, shadow: '#0c0e14' }));
      const keys: [string, string][] = [['build.place', drags() ? 'Drag to build' : p.how === 'remove' ? 'Take down' : p.how === 'mend' ? 'Mend' : p.how === 'wire' ? 'Wire' : 'Build it']]; if (p.how !== 'remove') keys.push(['build.off', 'Take down']); if (p.how === 'thing' || p.how === 'stairs') keys.push(['build.turn', 'Turn']); if (base.madeOf(p).length > 1) keys.push(['build.stuff', 'Material']); keys.push(['build.piece', 'Piece'], ['back', 'Done']); pix.prompts(c, keys, x + 2, y - 30, inp);
    },
  };
  /** the piece and material of what is under the cursor */
  function copy() { const t = b.target(at[0], at[1]); const id = t?.is === 'thing' ? t.t.p : t?.is === 'edge' ? t.e.p : t?.is === 'tile' ? 'floor' : ''; const p = base.pieces.get(id); if (!p) return; last.tab = p.tab; if (t?.is === 'edge') last.stuff = t.e.m; pick(p.id); }
}
