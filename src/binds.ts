// Which key or button does what, and what it is called on screen.
// The whole engine asks for the standard key of an action: down('KeyE'), hit('a'). When a player moves "use" to F, input.ts reports the
// press of F as KeyE. So modules never have to know about it, and prompts find the right name through keyLabel().
import type { Btn } from './api';

export interface Bind { id: string; /** what the player reads */ name: string; /** the standard key, as KeyboardEvent.code or Mouse0 to Mouse4 */ key?: string; /** the standard button of an Xbox pad */ pad?: Btn; /** another text for the list of pad buttons, when one button does two things */ padName?: string }
/** Everything a player can move somewhere else. A module with a key of its own adds a line: BINDS.push({ id, name, key }). */
export const BINDS: Bind[] = [
  { id: 'up', name: 'Walk up', key: 'KeyW' }, { id: 'left', name: 'Walk left', key: 'KeyA' }, { id: 'down', name: 'Walk down', key: 'KeyS' }, { id: 'right', name: 'Walk right', key: 'KeyD' },
  { id: 'use', name: 'Use, open, take', key: 'KeyE', pad: 'a' }, { id: 'attack', name: 'Attack', key: 'Mouse0', pad: 'rt', padName: 'Attack, drive' }, { id: 'ready', name: 'Aim', key: 'Mouse2', pad: 'lt', padName: 'Aim, brake' },
  { id: 'dodge', name: 'Dodge, handbrake', key: 'Space', pad: 'rb', padName: 'Dodge, sprint, handbrake' }, { id: 'sprint', name: 'Sprint', key: 'ShiftLeft' }, { id: 'shove', name: 'Shove', key: 'KeyQ', pad: 'x', padName: 'Shove, reload' }, { id: 'reload', name: 'Reload', key: 'KeyR' },
  { id: 'crouch', name: 'Crouch', key: 'ControlLeft', pad: 'b', padName: 'Crouch, vehicle card' }, { id: 'swap', name: 'Swap weapon, vehicle card', key: 'KeyC', pad: 'y', padName: 'Swap weapon, car lights' }, { id: 'heal', name: 'Bandage, horn', key: 'KeyH', pad: 'up', padName: 'Bandage' },
  { id: 'torch', name: 'Flashlight, car lights', key: 'KeyF', pad: 'left', padName: 'Flashlight' }, { id: 'throw', name: 'Throw a bottle', key: 'KeyG', pad: 'right' }, { id: 'scan', name: 'Focus: mark and sense', key: 'AltLeft', pad: 'rs', padName: 'Focus, horn' },
  { id: 'cards', name: 'Hold for skill cards', pad: 'lb' }, { id: 'card1', name: 'Skill card 1', key: 'Digit1' }, { id: 'card2', name: 'Skill card 2', key: 'Digit2' }, { id: 'card3', name: 'Skill card 3', key: 'Digit3' }, { id: 'card4', name: 'Skill card 4', key: 'Digit4' },
  { id: 'skills', name: 'Skills', key: 'Tab', pad: 'view', padName: 'Skills, hold for the map' }, { id: 'map', name: 'Map', key: 'KeyM' }, { id: 'bag', name: 'Bag', key: 'KeyI', pad: 'menu', padName: 'Menu' }, { id: 'journal', name: 'Journal', key: 'KeyJ' }, { id: 'people', name: 'People', key: 'KeyP' },
];
/** In a menu these always mean themselves, so nobody can lock themselves out of the settings. */
const MENU = new Set(['Enter', 'Escape', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyX', 'KeyY', 'KeyZ', 'KeyV', 'Mouse0', 'Equal', 'Minus', ...Array.from({ length: 10 }, (_, i) => 'Digit' + i)]);
/** Escape opens the menu and leaves it, always */ export const FIXED = new Set(['Escape', 'MetaLeft', 'MetaRight']);

/** The player's own choice: standard key or button to the one they press. Only what differs is kept. */
export type Moved = Record<string, string>;
export class Binds {
  keys: Moved = {}; pads: Moved = {}; private kin = new Map<string, string>(); private pin = new Map<string, string>(); private std = new Set<string>();
  /** the letters on the player's own keyboard, where the browser tells: AZERTY has a Z where W is */ layout: Map<string, string> | null = null;
  constructor() { (navigator as any)?.keyboard?.getLayoutMap?.().then((m: Map<string, string>) => { this.layout = m; }, () => { /* not told */ }); }
  /** Takes a saved choice, and drops one that makes no sense. A new action of a newer version may want a key that the player gave to something else: then it gets the key which that left behind. */
  set(keys: Moved = {}, pads: Moved = {}) {
    const clean = (m: Moved, all: string[]) => {
      const o: Moved = {}, by = new Map<string, string>(); for (const k of all) if (typeof m?.[k] === 'string' && m[k] !== k) { if (by.has(m[k])) return {}; by.set(m[k], k); o[k] = m[k]; }
      for (const k of all) if (!o[k]) { let v = k; while (by.has(v)) v = by.get(v)!; if (v !== k) o[k] = v; } return o;
    };
    const K = BINDS.map((b) => b.key!).filter(Boolean), P = BINDS.map((b) => b.pad as string).filter(Boolean); this.keys = clean(keys, K); this.pads = clean(pads, P);
    this.std = new Set(K); this.kin = new Map(K.map((k) => [this.keys[k] || k, k])); this.pin = new Map(P.map((k) => [this.pads[k] || k, k]));
  }
  /** what a pressed key stands for; '' when it has lost its job to another key */
  key(code: string, menu: boolean): string { if (menu && MENU.has(code)) return code; return this.kin.get(code) ?? (this.std.has(code) ? '' : code); }
  pad(b: string): string { return this.pin.get(b) ?? (Object.hasOwn(this.pads, b) ? '' : b); }
  /** the key or button that does the job of a standard one */ keyFor(std: string) { return this.keys[std] || std; } padFor(std: string) { return this.pads[std] || std; }
  /** Gives an action another key. If that key had a job, the two change places. */
  move(kind: 'keys' | 'pads', std: string, to: string) { const m = { ...this[kind] }, all = BINDS.map((b) => (kind === 'keys' ? b.key : b.pad)).filter(Boolean) as string[], from = m[std] || std, other = all.find((k) => (m[k] || k) === to); if (other) m[other] = from; m[std] = to; if (kind === 'keys') this.set(m, this.pads); else this.set(this.keys, m); }
}

// ---------- names on screen ----------
const NAMES: Record<string, string> = { Space: 'Space', Enter: 'Enter', Escape: 'Esc', ShiftLeft: 'Shift', ShiftRight: 'R Shift', ControlLeft: 'Ctrl', ControlRight: 'R Ctrl', AltLeft: 'Alt', AltRight: 'R Alt', Tab: 'Tab', CapsLock: 'Caps', Backspace: 'Bksp', Delete: 'Del', Insert: 'Ins', PageUp: 'PgUp', PageDown: 'PgDn', Home: 'Home', End: 'End', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Mouse0: 'LMB', Mouse1: 'MMB', Mouse2: 'RMB', Mouse3: 'M4', Mouse4: 'M5', Equal: '+', Minus: '-', Backquote: '`', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'", BracketLeft: '[', BracketRight: ']', Backslash: '\\' };
const PADS: Record<string, string> = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', lt: 'LT', rt: 'RT', view: 'View', menu: 'Menu', ls: 'LS', rs: 'RS', up: '↑', down: '↓', left: '←', right: '→' };
const FROM = new Map([...Object.entries(NAMES), ...Array.from({ length: 26 }, (_, i) => { const c = String.fromCharCode(65 + i); return ['Key' + c, c]; }), ...Array.from({ length: 10 }, (_, i) => ['Digit' + i, '' + i])].map(([k, v]) => [v, k])), PADFROM = new Map(Object.entries(PADS).map(([k, v]) => [v, k]));
export function keyName(code: string, layout: Map<string, string> | null = null) { const l = /^(Key|Digit|Bra|Semi|Quote|Comma|Period|Slash|Back(slash|quote)|Intl)/.test(code) && layout?.get(code); return (l && l.trim() && l.toUpperCase()) || NAMES[code] || code.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Num '); }
/** the look of the pad in the player's hands. The buttons are named after their place on an Xbox pad */
const FAMILY: Record<string, Record<string, string>> = { sony: { LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', LS: 'L3', RS: 'R3', View: 'Share', Menu: 'Opt' }, nintendo: { A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', View: '-', Menu: '+' } };
export const padLabel = (b: string, family = 'xbox') => { const s = PADS[b] || b; return FAMILY[family]?.[s] || s; };
/** what the menus call yes, no and the pages: these stay where they are */ const STAY = new Set(['ok', 'back', 'alt', 'alt2', 'pageL', 'pageR', 'zoomIn', 'zoomOut']);
/** Turns the standard name of a key in KEYS of pix.ts into the name of the one the player uses. */
export function label(action: string, name: string, pad: boolean, inp: any): string {
  const b: Binds | undefined = inp?.binds; if (!b) return name;
  if (pad) { let k = PADFROM.get(name); if (!k) return name; k = STAY.has(action) ? (inp.swapOk && (k === 'a' || k === 'b') ? (k === 'a' ? 'b' : 'a') : k) : action === 'move' ? k : b.padFor(k); return padLabel(k, inp.family); }
  if (action === 'move') { const l = ['KeyW', 'KeyA', 'KeyS', 'KeyD'].map((k) => keyName(b.keyFor(k), b.layout)); return l.every((s) => s.length === 1) ? l.join('') : l.join(' '); }
  if (action === 'cards') { const l = [1, 2, 3, 4].map((n) => keyName(b.keyFor('Digit' + n))); return l.join('') === '1234' ? '1-4' : l.join(' '); }
  const k = FROM.get(name); return k ? keyName(STAY.has(action) ? k : b.keyFor(k), b.layout) : name;
}
