// Towns and whole maps from a few lines. See README.md.
import { landOf } from './land';
import { layMap } from './plan';
import type { LandHooks, MapSpec, TownMap } from './types';

/** From a spec straight to a playable map: hand `.land` to boot(). `notes` says what did not work out. */
export function townMap(spec: MapSpec, hooks: LandHooks = {}): TownMap & { notes: string[] } { const notes: string[] = [], doc = layMap(spec, notes), m = landOf(doc, { ...hooks, kinds: { ...spec.kinds, ...hooks.kinds } }); return Object.assign(m, { notes }); }
export { checkMap } from './check';
export { layMap } from './plan';
export { paintMap, relief } from './paint';
export { landOf, furniture, frame, doorOf, shell, plain } from './land';
export { lieOf, currents, waterLook, pack, unpack, Lie } from './lie';
export { GROUNDS, fence } from './grounds';
export { KINDS, NAMES, STREETS } from './kinds';
export { LANDS, ROADS, STYLES } from './styles';
export { Pen } from './pen';
export { Sheet } from './sheet';
export type * from './types';
export type { XY } from './geo';
