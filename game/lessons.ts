// What the demo teaches, one thing at a time and only when it comes up. See modules/tutorials/README.md. Replace everything here for a new game.
import type { Game } from '../src/api';
import type { Lesson } from '../modules/tutorials/index';
import { YARD_AT } from './map';

const far = (g: Game, x: number, y: number) => Math.hypot(g.player.x - x, g.player.y - y), robin = (g: Game) => g.person('robin');
export const lessons: Lesson[] = [
  { id: 'move', title: 'Getting around', steps: [{ text: 'Take a few steps', keys: ['move'], meter: (g) => (g.player as any).dist || 0, n: 6 }, { text: 'Hold to run', keys: ['sprint'], on: 'step', if: (e) => e.run, n: 5 }] },
  { id: 'fight', title: 'Fighting', fight: true, when: (g) => g.foes.some((d) => !d.dead && far(g, d.x, d.y) < 9), steps: [{ text: 'Swing at them', keys: ['attack'], on: 'swing', n: 2 }, { text: 'Hold it for a heavy hit', keys: ['attack'], on: 'swing', if: (e) => e.heavy }, { text: 'Push them away when they get close', keys: ['shove'], on: 'shove' }, { text: 'Roll out of the way', keys: ['dodge'], on: 'dodge' }] },
  { id: 'heal', title: 'Patching up', fight: true, first: true, when: (g) => g.player.hp < g.player.hpMax * 0.6 && g.has('bandage') > 0, steps: [{ text: 'You are hurt. Use a bandage', keys: ['heal'], on: 'bandage' }] },
  { id: 'talk', title: 'People', after: ['move'], when: (g) => !!robin(g), steps: [{ text: 'Somebody with a light over them has something to say', keys: ['use'], on: 'story.open', at: robin }] },
  { id: 'quiet', title: 'Going unnoticed', when: (g) => !g.camps.get('yard')?.clear && far(g, YARD_AT.x + 32, YARD_AT.y + 32) < 34, steps: [{ text: 'Crouch, and you are harder to see and hear', keys: ['crouch'], test: (g) => g.player.crouch }, { text: 'Mark everybody you can see', keys: ['scan'], on: 'tagged' }] },
  { id: 'skills', title: 'Skills', after: ['talk'], when: (g) => g.player.points > 0, steps: [{ text: 'You have points to spend. Buy one skill', keys: ['skills'], on: 'nodeBought' }] },
  { id: 'cards', title: 'Skill cards', after: ['skills'], when: (g) => !!(g as any).skills?.slots?.some(Boolean), steps: [{ text: 'Play the card at the lower right', keys: ['cards'], on: 'cardPlayed' }] },
  { id: 'loot', title: 'Finding things', after: ['talk'], steps: [{ text: 'Search a cupboard, a shelf or a fridge', keys: ['use'], on: 'loot' }] },
  { id: 'drive', title: 'Driving', when: (g) => !!(g as any).veh?.fleet?.().some((v: any) => far(g, v.x, v.y) < 5), steps: [{ text: 'Get in, it still runs', keys: ['use'], on: 'vehicleIn' }, { text: 'Drive a little', keys: ['gas', 'brake'], test: (g) => !!g.player.vehicle && Math.abs(g.player.vehicle.speed) > 5 }] },
  { id: 'map', title: 'The map', after: ['loot'], steps: [{ text: 'See where you are', keys: ['map'], on: 'screen', if: (e) => e.id === 'map' }] },
];
