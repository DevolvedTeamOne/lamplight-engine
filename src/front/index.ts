// The finished front of a game: title, pause, bag, map, journal, going down and the display, in a look the game picks and the player may change.
// Use it with one line: boot({ ..., menus: menus([neon]) }). Without that line a game keeps the screens of src/screens.ts.
import type { Game } from '../game';
import { motion } from '../blocks';
import { OPTIONS } from '../options';
import * as pix from '../pix';
import { look, type Style } from '../style';
import type { Ui } from '../ui';
import { clamp } from '../util';
import { bags } from './bag';
import { benches } from './bench';
import { hud, toasts } from './hud';
import { journals } from './journal';
import { maps } from './map';
import { pauses } from './pause';
import { titles } from './title';

type G2 = CanvasRenderingContext2D;
/** what boot() hands to the screens */
export interface Desk { newGame(): void; load(): boolean; hasSave(): any; quit(): void; erase(): void; settings(): void; older(): any; loadOlder(): boolean; toFile(): void; fromFile(): Promise<string>; /** games that a new one took the place of */ past(): { d: any; go(): boolean }[]; /** one line about a save */ line(d: any): string }
export interface Menus { load(): Promise<unknown>; wire(ui: Ui, g: Game, api: Desk): void }

/** The new screens in these looks. The first is the one the game starts with. With more than one, the player can choose in the settings. */
export function menus(styles: Style[]): Menus {
  let done = false; const pick = (g: Game) => { const s = styles[g.settings.style ?? 0] || styles[0]; if (look.now !== s) pix.setStyle(s); };
  if (styles.length > 1) OPTIONS.splice(OPTIONS.findIndex((o) => o.page === 'Picture'), 0, { page: 'Picture', key: 'style', name: 'Look of the menus', note: 'Colors, letters, frames and sounds of the menus and the display.', start: 0, choices: styles.map((s) => s.name), set: (_v, g) => pick(g) });
  if (!OPTIONS.some((o) => o.key === 'hud')) OPTIONS.splice(OPTIONS.findIndex((o) => o.key === 'zoom'), 0, { page: 'Picture', key: 'hud', name: 'Display', note: 'Health, clock, goal, weapon and cards. When needed shows them when something changes, in a fight, and while you hold Focus.', start: 1, choices: ['Always', 'When needed', 'Off'] });
  return {
    load: () => Promise.all(styles.map(pix.loadFaces)),
    wire(ui, g, api) {
      pick(g); titles(ui, g, api); pauses(ui, g, api); bags(ui, g); benches(ui, g); maps(ui, g); journals(ui, g); if (!done) { done = true; dress(ui); voice(g); ui.front = hud(ui); ui.drawToasts = toasts(ui); }
    },
  };
}

/** what holds for every screen, also the ones of modules: how it comes in, and the pointer */
function dress(ui: Ui) {
  const u = ui as any, plainCursor = u.cursor, draw = u.drawScreen, t0 = { screen: null as any, t: 0 };
  u.cursor = (c: G2) => { const i = u.g.input, f = look.now?.cursor; if (f) f(c, i.mx | 0, i.my | 0, i.down('Mouse0'), u.t); else plainCursor.call(u, c); };
  u.drawScreen = (c: G2, W: number, H: number, t: number) => {
    motion.calm = (u.g.settings.motion ?? 1) < 1; const s = u.screen, e = look.now?.enter; if (s !== t0.screen) { t0.screen = s; t0.t = t; } const secs = motion.calm ? .1 : e?.secs || 0, k = secs ? clamp((t - t0.t + 1 / 60) / secs) : 1;
    if (!e || k >= 1 || s.film || s.live) { draw.call(u, c, W, H, t); return; } const q = 1 - (1 - k) ** 3, by = motion.calm ? 'fade' : e.by; c.save();
    if (by === 'flicker') { c.globalAlpha = k < .25 ? .35 : k < .45 ? .9 : k < .6 ? .5 : 1; draw.call(u, c, W, H, t); }
    else if (by === 'unfold') { const h = Math.round(H * (.35 + .65 * q)); c.beginPath(); c.rect(0, (H - h) >> 1, W, h); c.clip(); c.translate(0, Math.round((1 - q) * 6)); draw.call(u, c, W, H, t); }
    else { c.globalAlpha = Math.min(1, .25 + q); c.translate(by === 'slide' ? Math.round((1 - q) * -26) : 0, by === 'rise' ? Math.round((1 - q) * 12) : by === 'drop' ? Math.round((1 - q) * -14) : 0); draw.call(u, c, W, H, t); }
    c.restore();
  };
}

/** the sounds of the menus in the look. One that the game's sound does not have is played as the house plays it */
function voice(g: Game) {
  const s = g.sound as any, play = s.play.bind(s); s.play = (name: string, o: any = {}) => { const r = name.startsWith('ui.') ? look.now?.sounds?.[name] : undefined; if (r && s.has?.(r.play)) play(r.play, { ...o, vol: (o.vol ?? 1) * (r.vol ?? 1), pitch: (o.pitch ?? 1) * (r.pitch ?? 1) }); else play(name, o); };
}
