// Achievements, counted from events. The ways to count are in modules/achievements/README.md.
import type { Achievement } from '../../modules/achievements/index';
import './icons';

export const feats: Achievement[] = [
  { id: 'first', name: 'Beginner’s luck', text: 'Catch a fish.', icon: 'fish', on: 'fish.caught' },
  { id: 'boot', name: 'Left foot', text: 'Catch a boot.', icon: 'boot', on: 'fish.boot', secret: true },
  { id: 'twenty', name: 'Regular', text: 'Catch twenty fish.', icon: 'fish', rank: 'silver', on: 'fish.caught', n: 20 },
  { id: 'metre', name: 'This long', text: 'Catch a fish of more than 80 centimetres.', icon: 'star', rank: 'silver', on: 'fish.caught', if: (e) => e.cm > 80 },
  { id: 'light', name: 'Lights on', text: 'Bring back the lighthouse.', icon: 'light', rank: 'silver', on: 'stage', if: (e) => e.n > 0 },
  { id: 'all', name: 'The whole book', text: 'Catch every kind of fish.', icon: 'star', rank: 'gold', on: 'fish.caught', each: (e) => e.id, n: 10 },
];
