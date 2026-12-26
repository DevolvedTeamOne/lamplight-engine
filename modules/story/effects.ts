// Effects a script can use besides the ones in engine.ts. A game adds its own in Content.effects.
import type { EffectDef } from './types';

const pose = (g: any, who: string) => g.people.find((q: any) => q.pid === who);
export const EFFECTS: Record<string, EffectDef> = {
  /** give scrap 5, take scrap 5 */
  give: { words: 1, run: (g, [item, n]) => g.give(item, n === undefined ? 1 : +n) },
  take: { words: 1, run: (g, [item, n]) => g.give(item, -(n === undefined ? 1 : +n)) },
  xp: { words: 1, run: (g, [n]) => g.giveXp(+n) },
  /** heal 20 */
  heal: { words: 1, run: (g, [n]) => g.heal(+n) },
  /** flag yard.open 1 writes g.flags, where the rest of the game can read it */
  flag: { words: 1, run: (g, [name, v]) => { g.flags[name] = v === undefined ? 1 : +v; } },
  toast: { words: 1, run: (g, w) => g.ui.toast(w.join(' ')) },
  sound: { words: 1, run: (g, [name]) => g.sound.play(name) },
  /** mode robin follow: stand, walk, follow, wait, flee, sit or work, for people who are there now */
  mode: { words: 2, run: (g, [who, mode]) => { const o = pose(g, who); if (o) o.mode = mode as any; } },
};
