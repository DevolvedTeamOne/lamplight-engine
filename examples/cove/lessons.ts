// What the game teaches, one thing at a time. The first catch is taught by the bars on the screen.
import type { Lesson } from '../../modules/tutorials/index';

export const lessons: Lesson[] = [
  { id: 'move', title: 'Getting around', steps: [{ text: 'Take a few steps', keys: ['move'], meter: (g) => (g.player as any).dist || 0, n: 6 }] },
  { id: 'talk', title: 'People', after: ['move'], when: (g) => !g.has('rod'), steps: [{ text: 'Say hello to Osk on the quay', keys: ['use'], on: 'story.open', at: (g) => g.person('osk') }] },
  { id: 'fish', title: 'Fishing', when: (g) => g.has('rod') > 0, steps: [{ text: 'Go to the edge of the water and cast', keys: ['use'], on: 'fish.cast' }, { text: 'Wait for the splash, then strike', keys: ['use'], on: 'fish.hooked' }, { text: 'Hold to reel. Let go when it darts', keys: ['use'], on: 'fish.caught' }] },
  { id: 'book', title: 'The fish book', after: ['fish'], when: (g) => !g.ui.screen, steps: [{ text: 'Your fish book in the menu tells what bites where', keys: ['bag'], secs: 7 }] },
];
