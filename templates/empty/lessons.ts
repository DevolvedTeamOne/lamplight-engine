// What the game teaches, one thing at a time and only when it comes up. More kinds of steps are in modules/tutorials/README.md.
import type { Lesson } from '../modules/tutorials/index';

export const lessons: Lesson[] = [
  { id: 'move', title: 'Getting around', steps: [{ text: 'Take a few steps', keys: ['move'], meter: (g) => (g.player as any).dist || 0, n: 6 }] },
  { id: 'talk', title: 'People', after: ['move'], when: (g) => !!g.person('sam'), steps: [{ text: 'Say hello to Sam', keys: ['use'], on: 'story.open', at: (g) => g.person('sam') }] },
];
