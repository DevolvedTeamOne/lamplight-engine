// What players can build in this game, where, and who comes for it. modules/building/README.md explains every option.
import type { Options } from '../modules/building/types';
import { T } from '../src/tex';

export const building: Options = {
  // not in the middle of the street: cars need it
  can: (_p, x, y, lv, g) => (lv === 0 && g.world.mat[g.world.idx(x, y)] === T.asphalt ? 'Not on the road' : true),
  // the bigger the base, the more they notice it. Nothing in the first nights
  night: (size, g) => (size > 30 && g.day > 1 && g.stage > 0 && Math.random() < 0.35 ? { n: Math.min(16, 4 + Math.floor(size / 25) + g.stage * 2) } : null),
};
