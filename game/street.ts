// The demo's own happenings: a guarded yard. A small example of a game module. The neighbour and the job around the yard are in story.ts.
import type { Game, Module } from '../src/api';
import { camp, spawnFighter } from '../src/humans';
import { Rng } from '../src/util';
import type { Cage } from '../modules/creatures/types';
import { YARD_AT } from './map';

/** somebody caught a bear, see `cages` in modules/creatures. Its lock can be shot from outside the fence */
export const cages: Cage[] = [{ id: 'yard.bear', x: YARD_AT.x + 19, y: YARD_AT.y + 41, holds: 'bear', gate: 's' }];
/** guards of the yard: name, where they stand, how they fight, what they do */
const GUARDS: [string, number, number, string, any][] = [
  ['gate', 32, 45, 'pistol', { post: { a: Math.PI / 2 } }], ['fire', 39, 37, 'club', { job: 'sit', post: { a: 0.6 } }], ['walk', 20, 34, 'shotgun', { job: 'patrol', route: [{ x: 20, y: 34 }, { x: 44, y: 34 }, { x: 44, y: 24 }, { x: 37, y: 24 }] }], ['boss', 26, 24, 'rifle', { tough: 2, boss: true, name: 'The foreman' }],
];

const street: Module = {
  id: 'street',
  init(g) {
    const s = g.flags; (g as any).setStage?.(Math.max(1, g.stage)); s['street.goal'] ||= 1;
    g.bus.on('newGame', () => { g.player.points = 3; const c = (g as any).skills?.rollCard('power', 1, new Rng(0.4)); if (c) g.giveCard(c); }); // something to try the web and the slots with
    g.bus.on('campClear', (e) => { if (e.camp !== 'yard' && e.id !== 'yard') return; s['street.goal'] = 2; s['street.quiet'] = +!!e.quiet; g.ui.toast('The yard is yours', 'star'); g.giveXp(150); });
  },
  update(g: Game) {
    // people of a camp are put out when the player comes close; the engine remembers who is gone
    const p = g.player, x = YARD_AT.x, y = YARD_AT.y; if (Math.hypot(p.x - x - 32, p.y - y - 32) > 75) return;
    const c = camp(g as any, { id: 'yard', side: 'yard', name: 'The yard', x: x + 32, y: y + 32, r: 24, lvl: 1, alarms: g.camps.get('yard')?.alarms || [{ x: x + 36, y: y + 29.6 }], power: { x: x + 46, y: y + 18 } }); if (c.clear) return;
    for (const [name, gx, gy, kit, o] of GUARDS) { const pid = 'yard.' + name; if (g.flags.fgone?.[pid] || g.people.some((q) => q.pid === pid)) continue; spawnFighter(g as any, { pid, side: 'yard', camp: 'yard', hostile: true, kit, x: x + gx, y: y + gy, ...o, post: o.post && { x: x + gx, y: y + gy, ...o.post }, route: o.route?.map((q: any) => ({ x: x + q.x, y: y + q.y })), look: { skin: '#b9805a', hair: '#2a2024', hairStyle: 'short', top: '#7a3040', top2: '#1c1e28', topKind: 'vest', legs: '#2c3040', shoes: '#1c1a20', band: '#e8895a' } }); }
  },
};
export default street;
