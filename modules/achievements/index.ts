// Achievements: a card when one is earned, and a list in the pause menu. The rules are in rules.ts, the content in game/achievements.ts.
import type { Module } from '../../src/api';
import { bar, frame, icon, rect, text, wrap, CREAM, DIM, LAMP, RAR } from '../../src/pix';
import { menu, Row } from '../../src/menu';
import { SAVE_KEY } from '../../game/theme';
import { Cabinet, check, Shelf } from './rules';
import type { Achievement } from './types';
export type { Achievement } from './types'; export { check };

const KEY = SAVE_KEY + '.achievements';
const shelf: Shelf = { read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }, write(d) { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* private window: then they last as long as the save */ } } };

export function achievements(list: Achievement[]) {
  let G: any, slow = 0; const cabinet = new Cabinet(list, shelf, won), color = (a: Achievement) => RAR[a.rank || 'bronze'];
  function won(a: Achievement) {
    const L = wrap(a.text, 142), name = wrap(a.name, 110), w = 160, h = 24 + Math.max(24, name.length * 13) + L.length * 12; G.bus.emit('achievement', { id: a.id, name: a.name }); G.sound.play('levelup');
    G.ui.card({ kind: 'achievement', w, h, life: 5.5, draw(c: CanvasRenderingContext2D, x: number, y: number, t: number) { rect(c, x, y, w, h, '#161a24'); frame(c, x, y, w, h, a.rank || 'bronze', t); text(c, 'Achievement', x + 9, y + 6, { font: 'tiny', c: DIM }); rect(c, x + 9, y + 17, 24, 24, '#262c3a'); icon(c, a.icon, x + 12, y + 20, color(a)[2], 2); name.forEach((s, i) => text(c, s, x + 40, y + 16 + i * 13, { c: color(a)[2] })); L.forEach((s, i) => text(c, s, x + 9, y + 20 + Math.max(24, name.length * 13) + i * 12, { c: CREAM })); } });
  }
  const hidden = (a: Achievement) => !!a.secret && !cabinet.has(a.id), count = () => list.filter((a) => cabinet.has(a.id)).length;
  function open() {
    // what is close comes first, what is done last
    const share = (a: Achievement) => { const [k, n] = cabinet.progress(a); return cabinet.has(a.id) ? -2 : hidden(a) ? -1 : k / n; }, L = [...list].sort((a, b) => share(b) - share(a));
    G.ui.open(menu(G, { id: 'achievements', title: 'Achievements', purse: () => `${count()} of ${list.length}`, ok: 'Look', rows: () => L.map((a): Row => { const [k, n] = cabinet.progress(a), got = cabinet.has(a.id); return hidden(a) ? { label: 'Something secret', icon: 'lock', go() {} } : { label: a.name, note: a.text, right: got ? 'done' : n > 1 ? k + ' of ' + n : '', icon: a.icon, rarity: got ? a.rank || 'bronze' : undefined, go() {} }; }),
      aside: (c, x, y, w, _h, r, t) => { const a = L[r]; if (!a) return; const s = hidden(a), got = cabinet.has(a.id), [k, n] = cabinet.progress(a), T = wrap(s ? 'Nobody will tell you what this one is. Look around.' : a.text, w - 24), h = 66 + T.length * 13 + 26; rect(c, x, y, w, h, 'rgba(20,22,32,.94)'); if (got) frame(c, x, y, w, h, a.rank || 'bronze', t); icon(c, s ? 'lock' : a.icon, x + 12, y + 12, got ? color(a)[2] : DIM, 4); text(c, s ? 'Something secret' : a.name, x + 58, y + 14, { font: 'head', c: got ? color(a)[2] : CREAM, max: w - 66 }); T.forEach((q, i) => text(c, q, x + 12, y + 58 + i * 13, { c: CREAM })); const Y = y + 64 + T.length * 13; if (got) text(c, 'Done on ' + new Date(cabinet.got[a.id]).toLocaleDateString(), x + 12, Y, { c: DIM }); else if (!s && n > 1) { bar(c, x + 13, Y + 5, w - 80, 4, k / n, LAMP); text(c, `${k} of ${n}`, x + w - 12, Y, { align: 'right', c: CREAM }); } } }));
  }
  const mod: Module = {
    id: 'achievements',
    init(g) { G = g; slow = 0; for (const e of cabinet.events) g.bus.on(e, (d) => cabinet.event(e, d || {}, g)); G.menuRows.push(() => [['Achievements', `${count()} of ${list.length}`, open]]); },
    update(g, dt) { if ((slow += dt) < 1) return; slow = 0; cabinet.update(g); },
    save: () => cabinet.S, load(d) { cabinet.load(d); },
  };
  return { ...mod, cabinet, open, give: (id: string) => cabinet.give(id), has: (id: string) => cabinet.has(id) };
}
