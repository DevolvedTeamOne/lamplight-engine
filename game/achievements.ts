// The demo's achievements: one of each kind, to copy from. See modules/achievements/README.md. Replace everything here for a new game.
import type { Achievement } from '../modules/achievements/index';
import { SHOP_AT } from './map';

export const feats: Achievement[] = [
  { id: 'yard', name: 'Under new management', text: 'Take the yard.', icon: 'house', on: 'campClear', if: (e) => e.camp === 'yard' },
  { id: 'ghost', name: 'Nobody heard a thing', text: 'Take the yard without one alarm.', icon: 'stealth', rank: 'gold', on: 'campClear', if: (e) => e.camp === 'yard' && e.quiet },
  { id: 'share', name: 'Good neighbour', text: 'Share the tools with Robin.', icon: 'heart', on: 'story.done', if: (e) => e.job === 'yard' && e.out === 'shared' },
  { id: 'crowd', name: 'Crowd control', text: 'Put down fifty of them.', icon: 'skull', rank: 'silver', on: 'kill', n: 50 },
  { id: 'doors', name: 'Is anybody home?', text: 'Go into eight different buildings.', icon: 'pin', n: 8, on: 'enterBuilding', each: (e) => e.b?.id },
  { id: 'garage', name: 'Test driver', text: 'Drive four different vehicles.', icon: 'car', rank: 'silver', n: 4, on: 'vehicleIn', each: (e) => e.v?.model },
  { id: 'roof', name: 'Top of the town', text: 'Stand on the roof of an office block.', icon: 'star', on: 'level', if: (e) => e.to >= 3 },
  { id: 'under', name: 'The long way round', text: 'Find the passage under the shop.', icon: 'moon', secret: true, on: 'level', if: (e, g) => e.to < 0 && g.player.x >= SHOP_AT.x },
  { id: 'friend', name: 'Better together', text: 'Ask somebody to come along.', icon: 'people', on: 'companionJoined' },
  { id: 'dressed', name: 'Dressed for it', text: 'Wear four pieces of clothing at once.', icon: 'coat', n: 4, value: (g) => Object.keys((g as any).goods?.goods.S.worn || {}).length },
  { id: 'web', name: 'Self taught', text: 'Own ten skills.', icon: 'power', rank: 'silver', n: 10, value: (g) => ((g as any).skills?.owned.size || 1) - 1 },
  { id: 'pupil', name: 'Quick learner', text: 'Finish six lessons.', icon: 'light', n: 6, on: 'lesson.done', each: (e) => e.id },
  { id: 'days', name: 'Still here', text: 'See the fourth day.', icon: 'sun', n: 3, value: (g) => g.day },
];
