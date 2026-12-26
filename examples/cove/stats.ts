// Two numbers of our own, for clothes. A name in STATS is all it takes: menus and cards show the text, g.stat('bite') reads the sum.
import { STATS } from '../../game/stats';
export * from '../../game/stats';
Object.assign(STATS, { bite: 'Fish bite {v}% sooner', line: 'The line holds {v}% more' });
