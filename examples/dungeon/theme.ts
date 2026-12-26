// Name, colours, schools and the first minute of The Bell Below. What is not written here comes from the demo's theme.
import { SCHOOLS as BASE } from '../../game/theme';
import type { Look } from '../../src/api';
export * from '../../game/theme';

export const TITLE = ['The Bell', 'Below'], SUBTITLE = 'A small dungeon';
export const SAVE_KEY = 'retro-engine-dungeon';

export const INK = '#241f1c', SOFT = '#6a5c4c', PAPER = '#d9ceb4', PAPER2 = '#b7a88a', NIGHT = '#12101a', LAMP = '#f2a94a', BITE = '#b8353f', BONE = '#cfc7ae', CREAM = '#f4ecd8', DIM = '#8f8796';
export const TICKET = '#c9bc9c', HAIR = 'rgba(36,31,28,.28)';
export const PANEL: 'plate' | 'paper' = 'paper';

/** the schools keep their ids, because the engine knows them, and get names that fit a crypt */
export const SCHOOLS: typeof BASE = {
  ...BASE, home: { ...BASE.home, name: 'Grace', c: '#f0cf7a', d: '#8c6a22' }, power: { ...BASE.power, name: 'Might' }, stealth: { ...BASE.stealth, name: 'Shade' },
  gun: { ...BASE.gun, name: 'Crossbow' }, toxin: { ...BASE.toxin, name: 'Rot' },
};

export const START: { hour: number; look: Look; items: Record<string, number>; weapons: { base: string; pre?: string }[] } = {
  hour: 23, items: { bandage: 3, scrap: 10, bolts: 6 }, weapons: [{ base: 'machete' }, { base: 'crossbow' }],
  look: { skin: '#c98f68', hair: '#3a2a20', hairStyle: 'short', top: '#4a5a6a', top2: '#2a2430', topKind: 'coat', legs: '#3a3440', shoes: '#4a3426', cloth: 'leather', hat: 'brim', hatCol: '#3a2e28' } as Look,
};
export const SKILL_POINT = 'one point for the web', FOE = 'dead monk';
/** the night does not end before the bell is silent, so there is no day to count */
export const dateText = (_day: number) => 'All Souls’ Night';
export const CREDITS = ['The Bell Below is a sample game of this engine. Take it apart.', 'Typefaces: Zilla Slab by Typotheque for Mozilla, Jersey 20 by Sarah Cadigan-Fried, Tiny5 by Stefan Schmidt, Fusion Pixel by TakWolf. All SIL Open Font License.'];
