// What the player can be proud of. The ways to count are in modules/achievements/README.md.
import type { Achievement } from '../../modules/achievements/index';

export const feats: Achievement[] = [
  { id: 'down', name: 'Down we go', text: 'Set foot in the crypt.', icon: 'moon', on: 'level', if: (e) => e.to === -1 },
  { id: 'warden', name: 'Thaw', text: 'Put the warden of the cells to rest.', icon: 'frost', rank: 'silver', on: 'kill', if: (e) => e.d.name === 'The Warden' },
  { id: 'broken', name: 'Silence', text: 'Break the bell.', icon: 'bell', rank: 'gold', secret: true, on: 'dungeon.end', if: (e) => e.which === 'broken' },
  { id: 'rung', name: 'Every name', text: 'Ring the bell one last time.', icon: 'bell', rank: 'gold', secret: true, on: 'dungeon.end', if: (e) => e.which === 'rung' },
  { id: 'chests', name: 'Nothing left behind', text: 'Open all three chests.', icon: 'lock', rank: 'silver', n: 3, on: 'chestOpened', each: (e) => e.id },
  { id: 'web', name: 'Well read', text: 'Own eight skills.', icon: 'star', n: 8, value: (g) => ((g as any).skills?.owned.size || 1) - 1 },
  { id: 'deathless', name: 'Not my name', text: 'Finish without falling once.', icon: 'heart', rank: 'gold', secret: true, on: 'dungeon.end', if: (_e, g) => !g.flags['dungeon.falls'] },
];
