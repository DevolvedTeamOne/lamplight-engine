// The settings: what there is, what each one does, and the screens to change them. boot.ts loads and saves the values as g.settings.
// A module adds its own with one line: OPTIONS.push({ page: 'Comfort', key: 'mine.thing', name: 'My thing', note: 'What it does.', choices: ['Off', 'On'], start: 1 }).
import type { Game } from './game';
import { BINDS, keyName, padLabel, type Binds } from './binds';
import { SIGHTS, helpColours, voice } from './comfort';
import { guessLang, lang, setLang } from './lang';
import { menu, type Row } from './menu';
import * as pix from './pix';

export interface Option {
  page: string; key: string; name: string; note: string; /** the value before anybody changed it */ start: any;
  /** names of the values 0, 1, 2 ... */ choices?: string[];
  /** or a number from, to, in steps; shown in percent unless show() says otherwise */ range?: [number, number, number];
  show?(v: any, g: Game & any): string;
  /** what else has to know. Also called once when the game starts */ set?(v: any, g: Game & any): void;
  /** a picture under the note of what it does */ draw?(c: any, x: number, y: number, w: number, h: number, g: Game & any): void;
  /** leave it out when this says no */ when?(g: Game & any): boolean;
}
export const PAGES = ['Sound', 'Picture', 'Buttons', 'Subtitles', 'Comfort', 'Language'];
const vol = (key: string, name: string, note: string, top = 1): Option => ({ page: 'Sound', key, name, note, start: 1, range: [0, top, 0.1], set: (v, g) => g.sound.volume?.(key, v) });
const ONOFF = ['Off', 'On'];
export const OPTIONS: Option[] = [
  vol('master', 'Master volume', 'Everything you hear.'), vol('music', 'Music', 'Only the music.'), vol('sfx', 'Effects', 'Steps, weapons, weather, voices.'), vol('bass', 'Deep bass', 'How hard engines and blasts push.', 1.5),
  { page: 'Sound', key: 'mono', name: 'Same sound in both ears', note: 'For one ear or one speaker. Turn on sound captions to see where a sound comes from.', start: 0, choices: ONOFF, set: (v, g) => g.sound.mono?.(!!v) },

  { page: 'Picture', key: 'text', name: 'Text size', note: 'Large makes the display, conversations and most menus a third bigger. A few wide screens keep their size.', start: 0, choices: ['Normal', 'Large'], set: (v, g) => { g.gfx.uiWant = v ? 4 / 3 : 1; } },
  { page: 'Picture', key: 'sight', name: 'Colors', note: 'Moves colors apart that look the same to you.', start: 0, choices: ['As painted', 'Red is weak', 'Green is weak', 'Blue is weak'], set: (_v, g) => colours(g) },
  { page: 'Picture', key: 'sightK', name: 'How strongly', note: 'How far the colors move. Lower keeps more of the painted look.', start: 1, range: [0.2, 1, 0.2], set: (_v, g) => colours(g), when: (g) => g.settings.sight > 0 },
  { page: 'Picture', key: 'bright', name: 'Brightness', note: 'Turn it up if nights are too dark to play.', start: 1, range: [0.7, 1.6, 0.1], set: (v, g) => { g.gfx.bright = v; } },
  { page: 'Picture', key: 'mark', name: 'Highlight', note: 'Calms the picture down and marks what matters: a square ring for enemies, a dotted ring for friends, a yellow point on things you can use.', start: 0, choices: ONOFF },
  { page: 'Picture', key: 'lines', name: 'Outlines', note: 'A black line around people, animals, vehicles and things, so that they stand out from what is behind them.', start: 2, choices: ['Off', 'Soft', 'Strong'], set: (v, g) => { g.gfx.ink = [0, 0.5, 1][v] ?? 1; } },
  { page: 'Picture', key: 'zoom', name: 'Camera', note: 'How close the camera is.', start: 0, choices: ['Normal', 'Wide', 'Near'] },
  { page: 'Picture', key: 'light', name: 'Light and shadow', note: 'Soft shadows, lamps that throw them, and light that bounces. Low is the plain light, and the fastest.', start: 0, choices: ['Auto', 'Low', 'Medium', 'High', 'Full'], show: (v, g) => ['Low', 'Medium', 'High', 'Full'][v - 1] || 'Auto: ' + ['Low', 'Medium', 'High', 'Full'][g.gfx.level - 1], set: (v, g) => { g.gfx.want = v; g.gfx.autoOf = () => (g.atmos?.auto ?? 2) + 1; } },
  { page: 'Picture', key: 'water', name: 'Water', note: 'Water you can see into, with waves and mirrors. Plain is flat, and the fastest.', start: 0, choices: ['Auto', 'Plain', 'Medium', 'High', 'Full'], show: (v, g) => ['Plain', 'Medium', 'High', 'Full'][v - 1] || 'Auto: ' + ['Plain', 'Medium', 'High', 'Full'][g.gfx.water.level - 1], set: (v, g) => { g.gfx.water.want = v; }, when: (g) => !!(g.sea || g.waters) },
  { page: 'Picture', key: 'fx', name: 'Fog, fire and rain', note: 'Lower is faster. Auto finds what your computer can do.', start: 0, choices: ['Auto', 'Low', 'Medium', 'High', 'Full'], show: (v, g) => (v ? ['', 'Low', 'Medium', 'High', 'Full'][v] : 'Auto' + (g.atmos?.level ? ': ' + g.atmos.level : '')) },

  { page: 'Buttons', key: 'holdAim', name: 'Aim', note: 'Hold the button, or press it once to start and once to stop.', start: 1, choices: ['Press once', 'Hold'], set: (v, g) => { g.input.holdAim = !!v; } },
  { page: 'Buttons', key: 'holdRun', name: 'Sprint', note: 'Hold the button, or press it once and run until you stop.', start: 1, choices: ['Press once', 'Hold'], set: (v, g) => { g.input.holdRun = !!v; } },
  { page: 'Buttons', key: 'aimHelp', name: 'Help with aiming', note: 'Pulls your aim to the nearest enemy. Normal helps on a controller only. Strong helps with the mouse too.', start: 1, choices: ['Off', 'Normal', 'Strong'] },
  { page: 'Buttons', key: 'sticks', name: 'Sticks', note: 'Which stick walks.', start: 0, choices: ['Left walks', 'Right walks'], set: (v, g) => { g.input.swapSticks = !!v; } },
  { page: 'Buttons', key: 'dead', name: 'Stick dead zone', note: 'How far a stick has to move before it counts. Turn it up if you walk without touching it.', start: 0.2, range: [0.05, 0.6, 0.05], set: (v, g) => { g.input.dead = v; } },
  { page: 'Buttons', key: 'okB', name: 'Yes and no in menus', note: 'Which button of the pad says yes in menus.', start: 0, choices: ['Lower button says yes', 'Right button says yes'], set: (v, g) => { g.input.swapOk = !!v; } },
  { page: 'Buttons', key: 'look', name: 'Button pictures', note: 'Auto looks at the controller you use.', start: 0, choices: ['Auto', 'Xbox', 'PlayStation', 'Nintendo'], set: (v, g) => { g.input.look = ['', 'xbox', 'sony', 'nintendo'][v] || ''; } },
  { page: 'Buttons', key: 'rumble', name: 'Vibration', note: 'The controller shakes with hits and blasts.', start: 1, choices: ONOFF, set: (v, g) => { g.input.rumbleOn = !!v; } },

  { page: 'Subtitles', key: 'subs', name: 'Subtitles', note: 'What people say from far away or over a radio, as text. Conversations are always written.', start: 1, choices: ONOFF },
  { page: 'Subtitles', key: 'capSize', name: 'Size', note: 'How big subtitles and captions are.', start: 0, choices: ['Normal', 'Large', 'Largest'] },
  { page: 'Subtitles', key: 'capBack', name: 'Background', note: 'How dark the box behind the words is.', start: 0.8, range: [0, 1, 0.1] },

  { page: 'Comfort', key: 'flash', name: 'Flashes', note: 'Lightning, muzzle fire and blasts. Soft takes most of the light out, Off leaves none of it.', start: 2, choices: ['Off', 'Soft', 'Full'] },
  { page: 'Comfort', key: 'shake', name: 'Screen shake', note: 'How much hits, blasts and engines shake the picture.', start: 1, range: [0, 1.5, 0.25] },
  { page: 'Comfort', key: 'motion', name: 'Camera movement', note: 'Calm keeps the camera on you, without swinging ahead or jolting to a stop on hits.', start: 1, choices: ['Calm', 'Full'] },
  { page: 'Comfort', key: 'feel', name: 'Movement and hits', note: 'With weight: bodies lean, give way to blows and fall the way they were hit, guns kick, and a press just before a move ends still counts. Plain is how it was before.', start: 1, choices: ['Plain', 'With weight'] },
  { page: 'Comfort', key: 'stop', name: 'Pause on hits', note: 'How long the picture holds when a blow lands.', start: 1, range: [0, 1.5, 0.25], set: (v, g) => { g.fx.stopK = v; } },
  { page: 'Comfort', key: 'warn', name: 'Lines before enemy shots', note: 'Shows who aims at you. When the line turns white, step aside.', start: 1, choices: ONOFF, when: (g) => g.warnShots },
  { page: 'Comfort', key: 'pace', name: 'Game speed', note: 'Slows the whole game down, so there is more time to react.', start: 1, range: [0.5, 1, 0.1] },
  { page: 'Comfort', key: 'speak', name: 'Read menus aloud', note: 'A voice reads the chosen row and the subtitles. It uses the voices of your system.', start: 0, choices: ONOFF, set: (v) => { voice.on = !!v; if (!v) voice.last = ''; } },
  { page: 'Comfort', key: 'permadeath', name: 'Death', note: 'For good erases the save when you die.', start: 0, choices: ['Wake up at home', 'For good'] },
];
const colours = (g: Game & any) => { g.gfx.colours = helpColours(SIGHTS[g.settings.sight] || '', g.settings.sightK ?? 1); };

/** The settings of a player: what was saved, and the start value for the rest. What the system says about movement counts the first time. */
export function startValues(saved: any): any {
  const S: any = {}; for (const o of OPTIONS) S[o.key] = o.start; if (!saved && typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches) { S.motion = 0; S.shake = 0; S.flash = 1; }
  return Object.assign(S, { lang: '', keys: {}, buttons: {} }, saved || {});
}
/** tells everybody the values. Runs for every new game object, because a module may have been made anew */
export function applyOptions(g: Game & any) { const S = g.settings; for (const o of OPTIONS) o.set?.(S[o.key] ?? o.start, g); g.input.binds.set(S.keys, S.buttons); setLang(S.lang || guessLang()); voice.lang = lang.id; }

// ---------- the screens ----------
const lerpBar = (o: Option, v: number) => (v - o.range![0]) / (o.range![1] - o.range![0]);
export function valueText(o: Option, v: any, g: Game & any): string { return o.show ? o.show(v, g) : o.choices ? o.choices[v] ?? '' : Math.round(v * 100) + '%'; }
/** one row of a settings page: A turns it on, left and right turn it both ways */
export function optionRow(o: Option, g: Game & any, save: () => void): Row {
  const S = g.settings, v = S[o.key] ?? o.start, put = (n: any) => { S[o.key] = n; o.set?.(n, g); save(); };
  const step = (d: number, round = false) => { if (o.choices) { const n = o.choices.length; put((((v + d) % n) + n) % n); } else { const [a, b, s] = o.range!; let n = Math.round((v + d * s) * 100) / 100; if (round && n > b + 1e-6) n = a; put(Math.min(b, Math.max(a, n))); } };
  return { label: o.name, right: valueText(o, v, g), bar: o.range && lerpBar(o, v), side: (d) => step(d), go: () => step(1, true) };
}
export function settingsScreen(g: Game & any, save: () => void, page = 0) {
  const pages = () => PAGES.concat([...new Set(OPTIONS.map((o) => o.page))].filter((p) => !PAGES.includes(p))), shown = () => OPTIONS.filter((o) => o.page === pages()[s.tab] && (!o.when || o.when(g)));
  const link = (label: string, go: () => void): Row => ({ label, right: '>', go }), extra = () => (pages()[s.tab] === 'Buttons' ? 3 : 0);
  const s = menu(g as any, {
    id: 'settings', title: 'Settings', tabs: pages(), ok: 'Change', back: 'Back',
    rows() {
      const P = pages()[s?.tab ?? page]; if (P === 'Language') return lang.all.map(([id, name]) => ({ label: name, plain: true, right: id === lang.id ? 'In use' : '', go: () => { g.settings.lang = id; setLang(id); voice.lang = id; save(); } }));
      const L = OPTIONS.filter((o) => o.page === P && (!o.when || o.when(g))).map((o) => optionRow(o, g, save)); if (P !== 'Buttons') return L;
      return [link('Keyboard and mouse', () => g.ui.open(bindScreen(g, 'keys', save))), link('Controller', () => g.ui.open(bindScreen(g, 'pads', save))), { label: 'Put all buttons back', go: () => { g.settings.keys = {}; g.settings.buttons = {}; g.input.binds.set(); save(); g.ui.toast('All buttons are where they were'); } }, ...L];
    },
    aside(c, x, y, w, h, row) {
      const P = pages()[s.tab], o = P === 'Language' ? null : shown()[row - extra()]; const say = P === 'Language' ? 'The language of menus and texts. What has no translation yet stays in English.' : o ? o.note : P === 'Buttons' ? ['Give any action another key or mouse button.', 'Give any action another button.', 'For when nothing is where you expect it.'][row] : ''; let Y = y + 26; if (say) Y += pix.text(c, say, x, Y, { max: w, c: pix.CREAM }) + 10;
      if (o?.key === 'sight' || o?.key === 'sightK' || o?.key === 'bright') { let X = x; for (const k in pix.REGION) { if (X > x + w - 26) { X = x; Y += 28; } pix.rect(c, X, Y, 24, 24, pix.REGION[k].c); pix.icon(c, k, X + 8, Y + 8, '#0c0e14'); X += 27; } Y += 30; X = x; for (const k of pix.RARITIES) { pix.rect(c, X, Y, 24, 24, '#1a1a22'); pix.frame(c, X, Y, 24, 24, k); X += 27; } }
      if (o?.draw) o.draw(c, x, Y, w, h, g); else if (P === 'Subtitles') (g.ui as any).drawCap(c, x * 2 + w, Math.min(y + h + 40, Y + 130), { who: 'Radio', text: 'This is how it looks.' });
    },
  }); s.tab = page; return s;
}
/** every action with the key or button that does it */
export function bindScreen(g: Game & any, kind: 'keys' | 'pads', save: () => void) {
  const B: Binds = g.input.binds, pad = kind === 'pads', list = BINDS.filter((b) => (pad ? b.pad : b.key)); let wait = -1;
  const name = (b: (typeof BINDS)[number]) => { const std = (pad ? b.pad : b.key)!; return pad ? words(B.padFor(std), g.input.family) : keyName(B.keyFor(std), B.layout); };
  const rows = (): Row[] => list.map((b, n) => ({ label: (pad && b.padName) || b.name, right: wait === n ? '...' : name(b), go: () => { wait = n; g.input.listen(pad, (code: string) => { wait = -1; if (!code) { g.sound.play('ui.back'); return; } B.move(kind, (pad ? b.pad : b.key)!, code); g.settings.keys = B.keys; g.settings.buttons = B.pads; save(); g.sound.play('ui.ok'); }); } }));
  return menu(g as any, { id: 'binds', title: pad ? 'Controller' : 'Keyboard and mouse', rows, ok: 'Change', back: 'Back', text: () => (wait >= 0 ? (pad ? 'Press the new button on the controller. Esc on the keyboard keeps the old one.' : 'Press the new key or mouse button. Esc keeps the old one.') : 'If something else has that button, the two change places. Menus always work with the arrows, Enter and Esc.'), closed: () => { if (g.input.listening) g.input.stopListening(); } });
}
const WORDS: Record<string, string> = { up: 'D-pad up', down: 'D-pad down', left: 'D-pad left', right: 'D-pad right', ls: 'Left stick press', rs: 'Right stick press' };
const words = (b: string, family: string) => WORDS[b] || (family === 'sony' && ({ a: 'Cross', b: 'Circle', x: 'Square', y: 'Triangle' } as Record<string, string>)[b]) || padLabel(b, family);
