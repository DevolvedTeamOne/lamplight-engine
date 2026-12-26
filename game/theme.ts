// What makes this game look and read like itself: name, palette, typefaces, schools, the first look of the player, dates, credits.
// The engine reads everything here, so a new game starts by rewriting this file, then art.ts, data.ts, stats.ts, skills.ts and map.ts.
import type { Look } from '../src/api';
import body from '../fonts/zilla-slab-latin-600-normal.woff2';
import head from '../fonts/zilla-slab-latin-700-normal.woff2';
import tiny from '../fonts/tiny5-latin-400-normal.woff2';
import big from '../fonts/jersey-20-latin-400-normal.woff2';

/** Shown in big letters on the title screen, one entry per line. */
export const TITLE = ['Lamplight', 'Engine'], SUBTITLE = 'Demo street';
/** Saves are kept under this name. Pick one per game and never change it again, or old saves stop loading. */
export const SAVE_KEY = 'retro-engine-demo';

// ---------- interface colours ----------
/** INK is text on a panel, SOFT is quieter text on a panel, PAPER is the panel itself. CREAM and DIM are text straight over the picture. */
export const INK = '#1b212b', SOFT = '#566274', PAPER = '#d3dae2', PAPER2 = '#aeb8c4', NIGHT = '#141a24', LAMP = '#f0a83c', BITE = '#c23240', BONE = '#c3cbd4', CREAM = '#f0f3f6', DIM = '#8590a0';
/** The name tag behind a weapon, a stat that is better and one that is worse, and thin lines on panels. */
export const TICKET = '#c3ccd6', GOOD = '#216a3c', BAD = '#a02834', HAIR = 'rgba(27,33,43,.28)';
/** 'plate' draws clean panels with cut corners. 'paper' draws worn paper with torn edges, tape and string. */
export const PANEL: 'plate' | 'paper' = 'plate';

// ---------- typefaces ----------
/** Each one: css name, size in base pixels, where the letters stand, the file. Pixel sharp at 1x, so test a new font at its own size. */
export const FONTS: Record<string, [string, number, number, string]> = { body: ['body6', 14, 11, body], head: ['head7', 18, 14, head], tiny: ['tiny5', 8, 7, tiny], big: ['jersey', 30, 22, big], logo: ['jersey', 60, 44, big] };
export const LINE: Record<string, number> = { body: 13, head: 17, tiny: 8, big: 28, logo: 44 };

// ---------- schools ----------
/** Damage types, foe traits, cards, districts and skill branches all belong to a school. Colour always comes with an icon: nine rows of nine, a hash is a pixel. */
export const SCHOOLS: Record<string, { c: string; d: string; name: string; icon: string }> = {
  fire: { c: '#ff6a2b', d: '#a63c14', name: 'Fire', icon: '....#....|...##....|...###...|..####.#.|.######.#|.###.###.|.##...##.|.##...##.|..#####..' },
  frost: { c: '#a9d6e0', d: '#3c7c90', name: 'Frost', icon: '....#....|.#..#..#.|..#.#.#..|...###...|#########|...###...|..#.#.#..|.#..#..#.|....#....' },
  toxin: { c: '#9fbf3a', d: '#56701a', name: 'Toxin', icon: '....#....|....#....|...###...|..#####..|.#######.|.###.###.|.##.####.|.#######.|..#####..' },
  power: { c: '#d08a4e', d: '#8a4d26', name: 'Power', icon: '.........|.##.##.#.|.##.##.##|.##.##.##|.########|#.#######|##.#####.|.#######.|..#####..' },
  blade: { c: '#dde2e6', d: '#5d6974', name: 'Blade', icon: '.......##|......###|.....###.|....###..|...###...|#.###....|.###.....|..##.....|.#..#....' },
  gun: { c: '#e3c24b', d: '#86690f', name: 'Guns', icon: '...###...|..#####..|..#####..|..#####..|..#####..|..#####..|..#####..|.........|..#####..' },
  stealth: { c: '#8f7ad8', d: '#53438c', name: 'Stealth', icon: '#.......#|##.....##|###.#.###|####.####|.#######.|..##.##..|.##.#.##.|.#..#..#.|....#....' },
  home: { c: '#e59aa4', d: '#9c4c58', name: 'Support', icon: '....#....|...###...|..#####..|.#######.|#########|.##...##.|.##.#.##.|.##.#.##.|.##.#.##.' },
  wild: { c: '#46b09a', d: '#246857', name: 'Wild', icon: '..#...#..|.##...##.|.##...##.|#..###..#|##.###.##|#.#####.#|.#######.|.#######.|..##.##..' },
};
/** used where a place has no school of its own */
export const HOME_SCHOOL = 'home';
/** which school's icon a weapon trait wears (ids from PRE and SUF in data.ts) */
export const TRAIT_SCHOOL: Record<string, string> = { nailed: 'blade', weighted: 'power', frosted: 'frost', charred: 'fire', fouled: 'toxin', sawtooth: 'blade', chained: 'power', wired: 'gun', spiked: 'power', taped: 'home', heat: 'fire', night: 'stealth', mending: 'home', beasts: 'wild', cold: 'frost', breaking: 'power', blood: 'blade', guarding: 'gun', road: 'home', crowds: 'stealth' };

// ---------- the start of a new game ----------
export const START: { hour: number; look: Look; items: Record<string, number>; weapons: { base: string; pre?: string }[] } = {
  hour: 16.5, items: { bandage: 2, scrap: 12, food: 1, rounds: 24, shells: 8 }, weapons: [{ base: 'bat' }, { base: 'pistol' }],
  look: { skin: '#c98f68', hair: '#241c22', hairStyle: 'short', top: '#2f6f8a', top2: '#1c2430', topKind: 'jacket', legs: '#2c3444', shoes: '#c9c4b8', cloth: 'leather', watch: true },
};
/** the message a level up shows after "Level 3: " */
export const SKILL_POINT = 'one skill point';
export const FOE = 'foe'; // what a nameless enemy is called in messages
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
/** the small line under the clock */
export const dateText = (day: number) => DAYS[day % 7] + ', day ' + (day + 1);
export const CREDITS = ['Built with Claude on the Lamplight Engine.', 'Typefaces: Zilla Slab by Typotheque for Mozilla, Jersey 20 by Sarah Cadigan-Fried, Tiny5 by Stefan Schmidt, Fusion Pixel by TakWolf. All SIL Open Font License.'];
/** the school armed people belong to, for their card drops and icons */ export const FIGHTER_SCHOOL = 'gun';
/** Floating markers over people worth talking to, as light and dark. Add a pid to game.marks with one of these names. */
export const MARKERS: Record<string, [string, string]> = { plain: ['#e8e2cf', '#a8b0b8'], gold: ['#ffcf5a', '#b07ae8'], gang: ['#e8895a', '#c8503a'] };
