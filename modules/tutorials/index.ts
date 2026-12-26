// Lessons that are learned by doing: a small panel says what to try and notices when it was done. The rules are in rules.ts, the content in game/lessons.ts.
import type { Game, Module } from '../../src/api';
import { icon, paper, prompt, rect, text, width, wrap, CREAM, DIM, GOOD, HAIR, INK, SOFT } from '../../src/pix';
import { menu, Row } from '../../src/menu';
import { clamp, ease, hyp } from '../../src/util';
import { check, Teacher } from './rules';
import type { Lesson } from './types';
export type { Lesson, Step } from './types'; export { check };

const W = 178, WORD = { done: 'learned', known: 'you knew', left: 'skipped' };
export function tutorials(lessons: Lesson[]) {
  let G: any, T = new Teacher(lessons, null as any), waiting: any = null, show = 0, flash = 0, last: { title: string; t: number } | null = null, slow = 0;
  const busy = () => { const p = G.player; return !!G.hot || p.grab > 0 || G.t - p.hurtT < 3 || G.foes.some((d: any) => !d.dead && d.st === 'chase' && hyp(d.x - p.x, d.y - p.y) < 14); };
  /** kept with the settings, so it holds for every game */ const off = () => G.settings.hints === 0;
  const spot = () => { const a = T.step?.at; return typeof a === 'function' ? a(G) : a; };
  function list() {
    const rows = (): Row[] => [{ label: off() ? 'Hints are off' : 'Hints are on', note: 'New things are explained when they come up', icon: 'light', go: () => { G.settings.hints = off() ? 1 : 0; (window as any).api?.settings(); if (off()) { T.S.now = null; T.S.step = 0; T.asked = false; } } }, ...lessons.map((l): Row => ({ label: l.title, right: T.S.now === l.id ? 'now' : T.S.over[l.id] ? WORD[T.S.over[l.id]] : '', icon: 'star', go: () => { G.ui.closeAll(); T.begin(l, true); } }))];
    G.ui.open(menu(G, { id: 'lessons', title: 'How to play', ok: 'Try it', rows, aside: (c, x, y, w, _h, n) => { const l = lessons[n - 1]; if (!l) return; const L = l.steps.map((s) => wrap(s.text, w - 24)), h = 34 + L.reduce((a, q) => a + q.length * 13 + 15, 0); rect(c, x, y, w, h, 'rgba(20,22,32,.94)'); text(c, l.title, x + 10, y + 8, { font: 'head', c: CREAM }); let Y = y + 30; l.steps.forEach((s, i) => { L[i].forEach((q, j) => text(c, q, x + 10, Y + j * 13, { c: CREAM })); Y += L[i].length * 13; let X = x + 10; for (const k of s.keys || []) X += prompt(c, k, X, Y + 1, G.input) + 6; Y += 15; }); } }));
  }
  const mod: Module = {
    id: 'tutorials',
    init(g) {
      G = g; T = new Teacher(lessons, g, (what, l) => { if (what === 'done') { last = { title: l.title, t: 0 }; G.sound.play('levelup', { vol: 0.5 }); G.bus.emit('lesson.done', { id: l.id }); } else { flash = what === 'step' && T.S.step ? 1 : 0; if (flash) G.sound.play('ui.ok'); } }); T.load(waiting); show = flash = slow = 0; last = null; // the same number of steps, but none of the old progress
      for (const e of T.events) g.bus.on(e, (d) => { if (!G.cut) T.event(e, d || {}); }); G.menuRows.push(() => [['How to play', T.lesson ? T.lesson.title : 'Try things out', list]]);
    },
    update(g, dt) { if (g.cut) return; slow += dt; flash = Math.max(0, flash - dt * 2); if (last && (last.t += dt) > 2.2) last = null; const b = busy(), on = !!last || !!T.lesson && !(b && !T.lesson.fight); show = clamp(show + (on ? dt : -dt) * 4); if (slow < 0.2) return; T.off = off(); if (!last) T.update(slow, b, (g.day * 24 + g.hour) * 75); slow = 0; },
    hud(c, SW, SH, g) {
      if (show <= 0) return; const l = T.lesson, s = T.step, x = Math.round(8 - (1 - ease(show)) * (W + 12)), y = (g.ui as any).hudTop + 6;
      if (last) { paper(c, x, y, W, 21, { seed: 4 }); icon(c, 'star', x + 7, y + 5, GOOD); text(c, last.title, x + 21, y + 4, { c: INK }); return; } if (!l || !s) return;
      const L = wrap(s.text, W - 18), keys = s.keys || [], h = 17 + L.length * 13 + (keys.length ? 16 : 0) + 9; paper(c, x, y, W, h, { seed: 4 }); if (flash > 0) rect(c, x, y, 3, h, GOOD); text(c, l.title, x + 9, y + 5, { font: 'tiny', c: SOFT }); if (l.steps.length > 1) text(c, `${T.S.step + 1} of ${l.steps.length}`, x + W - 9, y + 5, { font: 'tiny', align: 'right', c: SOFT });
      let Y = y + 14; for (const q of L) { text(c, q, x + 9, Y, { c: INK }); Y += 13; } if (keys.length) { let X = x + 9; for (const k of keys) X += prompt(c, k, X, Y + 2, g.input) + 6; Y += 16; } rect(c, x + 9, Y + 3, W - 18, 2, HAIR); rect(c, x + 9, Y + 3, (W - 18) * T.progress(), 2, GOOD);
      const a = spot(); if (a) { const [ax, ay] = (g.ui as any).scr(a.x, a.y, 2.5), X = clamp(ax, 14, SW - 14), Q = clamp(ay, 30, SH - 74) + Math.sin(g.t * 5) * 2, d = Math.round(hyp(a.x - g.player.x, a.y - g.player.y)); for (let i = 0; i < 6; i++) rect(c, X - 6 + i, Q - 17 + i * 2, 13 - i * 2, 3, '#0c0e14'); for (let i = 0; i < 5; i++) rect(c, X - 4 + i, Q - 16 + i * 2, 9 - i * 2, 2, GOOD); if (d > 9) text(c, d + ' m', X - width(d + ' m', 'tiny') / 2, Q - 3, { font: 'tiny', c: DIM, shadow: '#0c0e14' }); }
    },
    save: () => ({ ...T.S, ...(T.asked ? { now: null, step: 0 } : {}) }),
    load(d) { waiting = d || null; },
  };
  return { ...mod, /** the teacher, for tests and other modules */ get now() { return T; }, list, /** Shows a lesson now, from its first step. */ teach(id: string) { const l = T.find(id); if (!l) throw new Error('No lesson called ' + id); T.begin(l, true); } };
}
