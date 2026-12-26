// What players can build with the B key, where, and what it costs. As it is, everything in modules/building/stock.ts can be built from scrap.
// modules/building/README.md explains every option: pieces and materials of your own, places where nothing can be built, attacks at night.
// No building in your game? Take `base` out of the list `mods` in main.ts.
import type { Options } from '../modules/building/types';

export const building: Options = {};
