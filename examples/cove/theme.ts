// Name, colours and the start of a new game. What is not here stays as in the demo's theme.
import type { START as Start } from '../../game/theme';
export * from '../../game/theme';

export const TITLE = ['Pebble', 'Cove'], SUBTITLE = 'A small game about fish';
export const SAVE_KEY = 'pebble-cove';

export const INK = '#1c2f3a', SOFT = '#5a7078', PAPER = '#efe6d0', PAPER2 = '#d6c8a8', NIGHT = '#12222e', LAMP = '#f2b45a', BITE = '#d8574a', BONE = '#d8d0bc', CREAM = '#fbf6e8', DIM = '#8fa4a8';
export const TICKET = '#e0d4b8', GOOD = '#2a7a5a', BAD = '#b04a3a', HAIR = 'rgba(28,47,58,.25)';
export const PANEL: 'plate' | 'paper' = 'paper';

export const START: typeof Start = {
  hour: 8.5, items: { coin: 5 }, weapons: [],
  look: { skin: '#d8a07a', hair: '#5a3524', hairStyle: 'short', top: '#d9a53a', top2: '#f0e8d4', topKind: 'coat', legs: '#3a5068', shoes: '#3f5a4a' },
};
export const CREDITS = ['A sample game that comes with the engine. Copy it, change it, make it yours.', 'Typefaces: Zilla Slab by Typotheque for Mozilla, Jersey 20 by Sarah Cadigan-Fried, Tiny5 by Stefan Schmidt, Fusion Pixel by TakWolf. All SIL Open Font License.'];
