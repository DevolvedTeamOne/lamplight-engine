// Powers as skill cards: they stand in the four slots, recover, are found, pinned and saved like every other card of modules/skills.
import type { CardDef } from '../../game/skills';
import { done, tr } from '../../src/lang';
import { describe } from './core';
import type { Powers } from './index';

/** a card for each power, or for some. Powers that only follow others (no time to rest) get none */
export function cardsOf(M: Powers, ids = Object.keys(M.book.powers)): Record<string, CardDef> {
  const out: Record<string, CardDef> = {};
  for (const id of ids) { const d = M.book.powers[id], E = M.book.elements[d.element]; if (!d.time.rest) continue;
    out[id] = { name: d.name, school: E.school, icon: d.icon || E.school, cd: d.time.rest, pin: d.pin || {}, /* each sentence is looked up by itself, because tr() does not take a text apart */ text: (k) => done(describe(M.book, d, k).map((s) => tr(s)).join(' ')), play: (_g, k) => M.cast(id, { k }) }; }
  return out;
}
