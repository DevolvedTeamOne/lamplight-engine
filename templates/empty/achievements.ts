// Achievements, counted from events and numbers of the game. The ways to count are in modules/achievements/README.md.
import type { Achievement } from '../modules/achievements/index';

export const feats: Achievement[] = [
  { id: 'hello', name: 'Neighbours', text: 'Talk to Sam.', icon: 'people', on: 'story.open' },
  { id: 'days', name: 'Still here', text: 'See the third day.', icon: 'sun', n: 2, value: (g) => g.day },
];
