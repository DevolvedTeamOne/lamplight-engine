// What the player learns by doing. More kinds of steps are in modules/tutorials/README.md.
import type { Lesson } from '../../modules/tutorials/index';
import type { Game } from '../../src/api';
import { PROPS } from '../../src/props';

const near = (g: Game, x: number, y: number, r: number) => Math.hypot(g.player.x - x, g.player.y - y) < r, maud = (g: Game) => g.person('maud');
export const lessons: Lesson[] = [
  { id: 'move', title: 'Getting around', steps: [{ text: 'Take a few steps', keys: ['move'], meter: (g) => (g.player as any).dist || 0, n: 6 }] },
  { id: 'talk', title: 'People', after: ['move'], when: (g) => !!maud(g), steps: [{ text: 'Talk to the woman with the cart', keys: ['use'], on: 'story.open', at: maud }] },
  { id: 'fight', title: 'Fighting', fight: true, when: (g) => g.foes.some((d) => !d.dead && near(g, d.x, d.y, 9)), steps: [{ text: 'Swing at them', keys: ['attack'], on: 'swing', n: 2 }, { text: 'Hold it for a heavy hit', keys: ['attack'], on: 'swing', if: (e) => e.heavy }, { text: 'Get out of the way', keys: ['dodge'], on: 'dodge' }] },
  { id: 'heal', title: 'Patching up', fight: true, first: true, when: (g) => g.player.hp < g.player.hpMax * 0.55 && g.has('bandage') > 0, steps: [{ text: 'You are hurt. Use a bandage', keys: ['heal'], on: 'bandage' }] },
  { id: 'fire', title: 'Braziers', when: (g) => !!g.world.findProp('brazier', g.player.x, g.player.y, 7), steps: [{ text: 'Light the brazier. You wake up here if you fall', keys: ['use'], on: 'dungeon.rest' }] },
  { id: 'loot', title: 'Finding things', when: (g) => g.world.level < 0 && (g.world as any).props.some((q: any) => PROPS[q.k]?.cont && near(g, q.x, q.y, 5)), steps: [{ text: 'Search a coffin or a niche in the wall', keys: ['use'], on: 'loot' }] },
  { id: 'skills', title: 'The web', when: (g) => g.player.points > 0, steps: [{ text: 'You have a point to spend. Buy one skill', keys: ['skills'], on: 'nodeBought' }] },
  { id: 'cards', title: 'Cards', after: ['skills'], when: (g) => !!(g as any).skills?.slots?.some(Boolean), steps: [{ text: 'Play the card at the lower right', keys: ['cards'], on: 'cardPlayed' }] },
];
