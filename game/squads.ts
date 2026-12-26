// The demo's armed people as teams. What they say and how they are comes from modules/squads/content.ts; here is only what is different in this world.
import type { Content } from '../modules/squads/types';

export const content: Partial<Omit<Content, 'says'>> = {
  bribe: { pay: 'scrap', price: 20, secs: 45 },
  /** the story sends the player past the guards of the yard, so they stand where it says, on every visit */
  camps: { yard: { posts: 'keep' } },
};
