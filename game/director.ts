// What the director of the demo may do: the events that come with the engine, and one that only makes sense here. Rewrite this file for a new game.
// What an event is made of is in modules/director/README.md. `npm test -- director` finds mistakes.
import type { Content, DramaEvent } from '../modules/director/index';
import { stock } from '../modules/director/events';

const mine: DramaEvent[] = [
  // whoever took the yard has made enemies. `yard` is a fact of this game, see below
  { id: 'yard.revenge', name: 'The yard wants its yard back', tone: 'danger', heat: 0.6, once: true, weight: 2, when: { yard: true, day: [1, 99], inside: false, home: false }, at: { from: 30, to: 46 }, omen: [{ do: 'sound', name: 'car.door', within: 12 }], lead: 4,
    stage: [{ do: 'gang', as: 'men', n: [3, 4], side: 'yard', hostile: true, kits: ['pistol', 'club', 'shotgun'], to: 'player', pace: 2, wear: { top: '#7a3040', band: '#e8895a' } }, { do: 'say', who: '$men', text: 'The yard was ours!', wait: 7 }],
    ends: { won: { if: 'gone', of: 'men', xp: 120, then: [{ do: 'toast', text: 'Nobody else will come for the yard', icon: 'star' }] }, left: { if: 'left', of: 'men', r: 80 } }, lasts: 220 },
];

export const drama: Content = {
  events: [...stock, ...mine],
  /** 'kind', 'fair', 'cruel', or anything from 0 to 1. With `choice` the player can change it in the settings */ mood: 'fair', choice: true,
  /** minutes until the first one */ first: 2.5,
  facts: (g) => ({ yard: g.flags['street.goal'] === 2 }),
};
