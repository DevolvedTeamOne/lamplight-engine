// How towns and open country look. Each style is plain data: change one with { ...STYLES.midtown, foes: 0 } or write a new one from scratch.
import { Edge } from '../../src/api';
import type { LandLook, Mix, RoadLook, Style } from './types';

const DASH = '#c9b36a', CITY: Mix = { nothing: 10, hydrant: 1, bench: 2, newsrack: 1, powerbox: 1, trashbags: 2, planter: 1 };
const ASPHALT: RoadLook = { half: 4, walk: 2, mat: 'asphalt', side: 'sidewalk', dash: DASH, lamps: 24, lamp: 'streetlamp', cars: 26, stuff: CITY, zebra: true };
const COBBLE: RoadLook = { half: 2.5, walk: 1, mat: 'cobble', side: 'cobble', lamps: 20, lamp: 'lantern', stuff: { nothing: 9, barrel: 2, crate: 2, cart: 1, planter: 2, bench: 1 } };
const DIRT: RoadLook = { half: 3, walk: 1.5, mat: 'dirt', side: 'gravel', lamps: 34, lamp: 'lantern', stuff: { nothing: 9, barrel: 2, trough: 1, crate: 1, hay: 1 } };

export const STYLES: Record<string, Style> = {
  /** a small town on a grid: shops on the main street, houses with gardens around it */
  midtown: { pattern: 'grid', block: [72, 58], main: { ...ASPHALT, half: 5 }, side: { ...ASPHALT, zebra: false, lamps: 34, cars: 40, stuff: { nothing: 12, hydrant: 1, mailbox: 1, trashbags: 1 } },
    mix: { main: { shop: 5, diner: 2, bar: 2, bakery: 1, office: 2, market: 1, arcade: 1, garage: 1, clinic: 0.5 }, centre: { house: 5, rowhouse: 3, shop: 1, office: 1 }, edge: { house: 7, villa: 2, garage: 0.4 } },
    walls: { ext: ['siding', 'brick', 'siding'], cols: ['#8d9b9a', '#a78c7a', '#7c8ca6', '#b0a48e', '#8a5a58'], roofs: ['#4a4a5c', '#5a4648', '#3c4c5a'] },
    gap: [1, 4], ground: 'grass', patch: 'leaflitter', trees: { oak: 1, maple: 2, birch: 1, bush: 3 }, treesPer: 0.7, clutter: { dumpster: 1, bench: 1, pallet: 1 }, clutterPer: 0.12, garden: { depth: 11, edge: Edge.Fence }, words: ['Street', 'Avenue'], foes: 9 },
  /** crooked lanes behind a wall, stone and timber, a town that grew by itself */
  oldtown: { pattern: 'lanes', block: [36, 36], main: { ...COBBLE, half: 3.5 }, side: COBBLE,
    mix: { main: { bakery: 2, inn: 2, workshop: 3, shop: 3, rowhouse: 3 }, centre: { rowhouse: 5, workshop: 1, shop: 1, cottage: 2 }, edge: { cottage: 5, rowhouse: 2, workshop: 1, barn: 0.4 } },
    walls: { ext: ['plaster', 'stone', 'plaster', 'planks'], cols: ['#cbb893', '#b8a48a', '#d2c6ac', '#a89a88', '#b98f6c'], roofs: ['#8a4a3a', '#7a4438', '#5a4a4c'], roof: 'gable' },
    gap: [1, 2], ground: 'gravel', patch: 'grass', trees: { oak: 1, bush: 2, birch: 1 }, treesPer: 0.35, clutter: { barrel: 3, crate: 3, logs: 1, cart: 1 }, clutterPer: 0.5, garden: { depth: 6, edge: Edge.Fence }, wall: true, words: ['Lane', 'Row', 'Steps', 'Gate'], foes: 8 },
  /** curved roads, dead ends, lawns and driveways */
  suburb: { pattern: 'loops', block: [78, 62], main: { ...ASPHALT, cars: 0, stuff: { nothing: 9, planter: 1, bench: 1 } }, side: { ...ASPHALT, half: 3.5, walk: 1.5, dash: undefined, zebra: false, lamps: 32, cars: 60, stuff: { nothing: 9, hydrant: 1, mailbox: 1 } },
    mix: { main: { house: 4, shop: 1, diner: 0.6, clinic: 0.3, school: 0.3 }, centre: { house: 6, villa: 2 }, edge: { house: 4, villa: 4 } },
    walls: { ext: ['siding', 'siding', 'brick'], cols: ['#c8ccc4', '#a9b8c4', '#c9b99a', '#9fae98', '#c4a294'], roofs: ['#4a4a5c', '#6a4a48', '#3c4c5a', '#54504c'], roof: 'gable' },
    gap: [4, 8], ground: 'grass', trees: { oak: 2, maple: 1, cherry: 1, apple: 1, birch: 1, bush: 4, berry: 1, fir: 1 }, treesPer: 0.9, clutter: { bench: 1 }, clutterPer: 0.05, garden: { depth: 14, edge: Edge.Hedge }, words: ['Drive', 'Close', 'Crescent', 'Way'], foes: 6 },
  /** a dense city of towers, narrow gaps and light signs */
  neon: { pattern: 'grid', block: [62, 54], main: { ...ASPHALT, half: 6, walk: 3, mat: 'asphalt2', lamps: 18, cars: 22, stuff: { nothing: 5, vending: 2, adsign: 2, kiosk: 1, trashbags: 2, barrier: 1, planter: 1, powerbox: 1 } }, side: { ...ASPHALT, half: 3.5, dash: undefined, lamps: 26, cars: 34, stuff: { nothing: 6, vending: 2, trashbags: 3, adsign: 1, spool: 1, powerbox: 1, acunit: 1 } },
    mix: { main: { tower: 4, shop: 3, arcade: 2, bar: 2, diner: 1, market: 1 }, centre: { tower: 3, flats: 3, shop: 2, bar: 1, arcade: 1 }, edge: { flats: 5, warehouse: 1, shop: 1, garage: 1 } },
    walls: { ext: ['concrete', 'steelpanel', 'resin', 'brick'], cols: ['#7c8496', '#6a7088', '#8a7a8c', '#5c6878'], roofs: ['#39404e', '#2f3646'], roof: 'flat' }, tall: 1,
    gap: [1, 2], ground: 'concrete', patch: 'grating', trees: {}, treesPer: 0, clutter: { dumpster: 3, trashbags: 4, acunit: 3, pallet: 2, spool: 1, powerbox: 1 }, clutterPer: 0.9, words: ['Avenue', 'Sector', 'Line'], foes: 14 },
  /** canals between the streets, bridges, tall narrow houses */
  canals: { pattern: 'canals', block: [66, 52], main: { ...COBBLE, half: 3.5, lamps: 16, stuff: { nothing: 7, cafetable: 2, bench: 2, planter: 2, barrel: 1 } }, side: { ...COBBLE, stuff: { nothing: 8, planter: 2, bench: 1, crate: 1 } },
    mix: { main: { rowhouse: 5, bakery: 1, inn: 1, shop: 3, bar: 1 }, centre: { rowhouse: 7, shop: 1, workshop: 1 }, edge: { rowhouse: 5, warehouse: 1, workshop: 1 } },
    walls: { ext: ['brick', 'plaster', 'brick'], cols: ['#9a5a4a', '#c9a878', '#b8705a', '#8a9aa0', '#caa0a0'], roofs: ['#8a4438', '#4a4a58'], roof: 'gable' },
    gap: [1, 1], ground: 'cobble', patch: 'grass', trees: { birch: 1, willow: 1, bush: 2 }, treesPer: 0.35, clutter: { crate: 2, barrel: 2, planter: 1 }, clutterPer: 0.3, garden: { depth: 5, edge: Edge.Fence }, words: ['Quay', 'Bridge Street', 'Canal'], foes: 8 },
  /** rings and rays around one great square: a capital, a spa, a planned city */
  rings: { pattern: 'rings', block: [48, 60], main: { ...ASPHALT, half: 4.5, walk: 3, side: 'sidewalk', lamps: 18, cars: 60, stuff: { nothing: 6, bench: 2, planter: 4 } }, side: { ...ASPHALT, half: 3.5, dash: undefined, lamps: 24, cars: 45, zebra: false, stuff: { nothing: 8, planter: 2, bench: 1 } },
    mix: { main: { office: 3, hall: 0.4, shop: 2, flats: 3, inn: 1 }, centre: { flats: 4, office: 2, villa: 1 }, edge: { villa: 5, house: 2, flats: 1 } },
    walls: { ext: ['stone', 'plaster', 'plaster'], cols: ['#cfc8b4', '#d8d0c0', '#b8b4a8', '#c4b8a0'], roofs: ['#3c5a58', '#4a4a5c'] },
    gap: [2, 5], ground: 'grass', trees: { maple: 2, birch: 2, cherry: 1, bush: 5 }, treesPer: 1, clutter: { bench: 2, statue: 0.3 }, clutterPer: 0.1, garden: { depth: 10, edge: Edge.Hedge }, words: ['Boulevard', 'Ring', 'Promenade'], foes: 7 },
  /** farms along one road */
  village: { pattern: 'ribbon', block: [46, 60], main: { ...DIRT, half: 3.5, mat: 'gravel', side: 'dirt' }, side: { ...DIRT, half: 2, walk: 1 },
    mix: { main: { cottage: 4, house: 3, bakery: 0.5, inn: 0.6, workshop: 0.7, barn: 1 }, centre: { cottage: 3, barn: 1 }, edge: { barn: 3, cottage: 3 } },
    walls: { ext: ['siding', 'planks', 'stone'], cols: ['#b8ab8f', '#9a8a70', '#c8c0ac', '#8a9488'], roofs: ['#6a4a40', '#54504c', '#7a5a40'], roof: 'gable' },
    gap: [4, 11], ground: 'grass', patch: 'dirt', trees: { oak: 2, apple: 1, poplar: 1, birch: 1, bush: 2, berry: 1, pine: 1 }, treesPer: 0.8, clutter: { hay: 3, logs: 2, trough: 1, cart: 1, barrel: 1 }, clutterPer: 0.25, garden: { depth: 13, edge: Edge.Fence }, words: ['Road', 'Lane'], foes: 5 },
  /** boardwalks, dust and one wide street */
  frontier: { pattern: 'grid', block: [84, 50], main: { ...DIRT, half: 7, walk: 2.5, mat: 'sand', side: 'planks', lamps: 22 }, side: { ...DIRT, mat: 'sand', side: 'sand', lamps: 60 },
    mix: { main: { bar: 2, inn: 2, shop: 4, workshop: 2, bakery: 0.5 }, centre: { cottage: 4, shack: 2, workshop: 1 }, edge: { shack: 4, cottage: 2, barn: 1 } },
    walls: { ext: ['planks', 'planks', 'plaster'], cols: ['#a88458', '#8f6e4a', '#c2a67c', '#9a7a60'], roofs: ['#6a5040', '#7a5c44'] },
    gap: [1, 7], ground: 'sand', patch: 'dirt', trees: { dead: 1, bush: 1 }, treesPer: 0.12, clutter: { cactus: 4, barrel: 2, crate: 2, cart: 1, trough: 1, rock: 2 }, clutterPer: 0.35, words: ['Trail', 'Street'], foes: 7 },
  /** halls, yards and wide roads for lorries */
  works: { pattern: 'grid', block: [98, 84], main: { ...ASPHALT, half: 5.5, lamps: 30, cars: 70, stuff: { nothing: 8, barrier: 2, powerbox: 1, spool: 1, pallet: 1 } }, side: { ...ASPHALT, half: 4.5, dash: undefined, zebra: false, side: 'concrete', lamps: 36, cars: 60, stuff: { nothing: 8, barrier: 2, pallet: 2, barrel: 1 } },
    mix: { main: { factory: 2, warehouse: 3, garage: 1, diner: 0.6, office: 0.8 }, centre: { warehouse: 4, factory: 3, garage: 1 }, edge: { warehouse: 4, factory: 2, flats: 0.6 } },
    walls: { ext: ['brick', 'block', 'corrugated'], cols: ['#8a5a50', '#8a8f98', '#7a8494', '#94805c'], roofs: ['#3a414e', '#4a4448'], roof: 'flat' },
    gap: [3, 9], ground: 'gravel', patch: 'concrete', trees: { dead: 1, bush: 2 }, treesPer: 0.2, clutter: { crate: 3, pallet: 4, barrel: 4, spool: 2, dumpster: 2, genset: 0.5 }, clutterPer: 0.7, garden: undefined, words: ['Road', 'Dock'], foes: 9 },
};

export const ROADS: Record<'highway' | 'road' | 'track', RoadLook> = {
  highway: { half: 6, walk: 1.5, mat: 'asphalt', side: 'gravel', dash: DASH }, road: { half: 3.5, walk: 1, mat: 'asphalt', side: 'dirt', dash: DASH }, track: { half: 2, walk: 0.5, mat: 'dirt', side: 'dirt' },
};

export const LANDS: Record<string, LandLook> = {
  green: { ground: 'grass', patch: 'leaflitter', patches: 0.3, trees: { oak: 3, maple: 1, birch: 2, pine: 1, scots: 1, sapling: 1, bush: 2, berry: 1 }, treesPer: 1.7, woods: 0.45, fields: 0.3, crop: 'crop', fallow: 'plow', plant: 'corn', things: { rock: 3, logs: 1, boulder: 1 }, thingsPer: 1, foes: 4 },
  pines: { ground: 'grass', patch: 'moss', patches: 0.4, trees: { fir: 5, pine: 3, scots: 1, birch: 1, dead: 1, bush: 1 }, treesPer: 2, woods: 0.75, fields: 0.05, crop: 'plow', things: { rock: 3, boulder: 2, logs: 2 }, thingsPer: 1.5, foes: 4 },
  desert: { ground: 'sand', patch: 'dirt', patches: 0.35, trees: { dead: 2, bush: 2 }, treesPer: 0.15, woods: 0.5, fields: 0, crop: 'dirt', things: { cactus: 5, rock: 4, boulder: 2 }, thingsPer: 4, foes: 3 },
  snow: { ground: 'snow', patch: 'frost', patches: 0.35, trees: { fir: 5, pine: 2, dead: 2, birch: 1 }, treesPer: 1.5, woods: 0.55, fields: 0, crop: 'snow', things: { rock: 2, boulder: 2, logs: 1 }, thingsPer: 1.2, foes: 3, cold: 0.8 },
  waste: { ground: 'ash', patch: 'rubble', patches: 0.45, trees: { dead: 5, bush: 1 }, treesPer: 0.4, woods: 0.5, fields: 0, crop: 'ash', things: { rock: 4, barrel: 2, wreck: 1, spool: 1, pallet: 1 }, thingsPer: 3, foes: 7 },
  // the countries of a map with many of them (modules/worldgen); each can also be a whole map
  jungle: { ground: 'moss', patch: 'grass', patches: 0.42, trees: { palm: 6, willow: 1, oak: 2, bush: 6, berry: 2, sapling: 2 }, treesPer: 4.6, woods: 0.8, fields: 0, crop: 'moss', things: { rock: 2, logs: 2, boulder: 1 }, thingsPer: 1.2, foes: 4, misty: 0.25 },
  farmland: { ground: 'grass', patch: 'dirt', patches: 0.16, trees: { oak: 3, apple: 2, poplar: 2, maple: 1, bush: 3 }, treesPer: 0.5, woods: 0.3, fields: 0.92, crop: 'crop', fallow: 'plow', plant: 'corn', things: { hay: 4, rock: 1, logs: 1, trough: 1 }, thingsPer: 0.8, foes: 2 },
  marsh: { ground: 'moss', patch: 'mud', patches: 0.6, trees: { willow: 3, reed: 9, dead: 1, bush: 2 }, treesPer: 2.6, woods: 0.6, fields: 0, crop: 'mud', things: { logs: 3, rock: 1 }, thingsPer: 1, foes: 3, misty: 0.6 },
  crag: { ground: 'gravel', patch: 'moss', patches: 0.5, trees: { pine: 3, scots: 3, dead: 1, bush: 3 }, treesPer: 0.6, woods: 0.5, fields: 0, crop: 'gravel', things: { cragrock2: 2, cragstone: 7, cairn: 1 }, thingsPer: 5, foes: 3, cold: 0.25, ridges: { cragrock: 4, cragrock2: 4, cragspire: 2, cragstone: 1 } },
  snowcrag: { ground: 'snow', patch: 'gravel', patches: 0.42, trees: { fir: 4, pine: 1, dead: 2 }, treesPer: 0.5, woods: 0.45, fields: 0, crop: 'snow', things: { snowrock2: 2, snowstone: 6, cairn: 1 }, thingsPer: 4, foes: 3, cold: 0.9, ridges: { snowrock: 4, snowrock2: 4, snowspire: 2 } },
  beach: { ground: 'sand', patch: 'sand', patches: 0, trees: { palm: 3, bush: 1 }, treesPer: 0.14, woods: 0.5, fields: 0, crop: 'sand', things: { driftwood: 2, rock: 2, shells: 2 }, thingsPer: 2, foes: 1, strand: { shells: 6, starfish: 3, driftwood: 2, rock: 2 }, dunes: { dunegrass: 1 } },
  shingle: { ground: 'gravel', patch: 'sand', patches: 0.35, trees: { dead: 1, bush: 2, scots: 1 }, treesPer: 0.12, woods: 0.45, fields: 0, crop: 'gravel', things: { cragstone: 6, driftwood: 1 }, thingsPer: 3, foes: 1, strand: { cragstone: 5, driftwood: 3, shells: 3 }, dunes: { dunegrass: 5, rock: 1 } },
  meadow: { ground: 'grass', patch: 'moss', patches: 0.22, trees: { oak: 2, birch: 2, cherry: 1, bush: 4, berry: 1 }, treesPer: 0.7, woods: 0.35, fields: 0, crop: 'grass', things: { rock: 3, logs: 1 }, thingsPer: 0.7, foes: 2 },
  woods: { ground: 'leaflitter', patch: 'grass', patches: 0.5, trees: { oak: 5, maple: 2, birch: 3, scots: 1, sapling: 2, bush: 3, berry: 1 }, treesPer: 2.8, woods: 0.8, fields: 0, crop: 'grass', things: { logs: 3, rock: 2, boulder: 1 }, thingsPer: 1.4, foes: 4, misty: 0.1 },
  oasis: { ground: 'grass', patch: 'sand', patches: 0.6, trees: { palm: 6, bush: 4, reed: 2 }, treesPer: 1.3, woods: 0.7, fields: 0, crop: 'grass', things: { rock: 2, logs: 1 }, thingsPer: 0.8, foes: 2 },
  scrub: { ground: 'dirt', patch: 'grass', patches: 0.42, trees: { bush: 5, dead: 1, scots: 2 }, treesPer: 0.6, woods: 0.5, fields: 0, crop: 'dirt', things: { rock: 4, cactus: 2, boulder: 1 }, thingsPer: 2.5, foes: 3 },
};
