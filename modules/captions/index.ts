// Captions for sounds: what was heard and where it came from, for players who play without sound or hear little of it.
// It knows nothing about the mixer. Whoever plays the sounds tells it: mix.onPlay = captions.hear.
import { hyp } from '../../src/util';
import type { Game, Module } from '../../src/api';
import { OPTIONS } from '../../src/options';
import * as pix from '../../src/pix';
import { WORDS, type Word } from './words';
export { WORDS, type Word } from './words';

export interface Line { text: string; /** where it came from, if from anywhere */ x?: number; y?: number; /** seconds left */ t: number; age: number }
/** the word for a sound: its own, or that of the longest start of its name */
export function wordFor(words: Record<string, Word>, name: string): Word { for (let k = name; k; k = k.slice(0, Math.max(0, k.lastIndexOf('.')))) if (k in words) return words[k]; return ''; }
/** which of eight ways on screen a place is, 0 is right, then clockwise. -1 is too close to point at. The camera looks along the diagonal, so x runs down right and y down left */
export function way(dx: number, dy: number, near = 3) { return hyp(dx, dy) < near ? -1 : (Math.round(Math.atan2((dx + dy) / 2, dx - dy) / (Math.PI / 4)) + 8) % 8; }

const STAY = 2.6, FONT = ['body', 'head', 'big'] as const;
/** an arrow of 7 pixels. Straight ones and slanted ones, turned into place */
const ARROW = ['...#...|...##..|######.|#######|######.|...##..|...#...', '#......|.#.....|..#...#|...#..#|....#.#|.....##|..#####'];
function arrow(c: any, x: number, y: number, d: number, col: string) {
  ARROW[d % 2].split('|').forEach((r, j) => [...r].forEach((q, i) => { if (q !== '#') return; let [a, b] = [i, j]; for (let n = 0; n < d >> 1; n++) [a, b] = [6 - b, a]; pix.rect(c, x + a, y + b, 1, 1, col); }));
}

export interface Captions extends Module { /** a sound was played. Hand this to the mixer */ hear(name: string, at?: { x?: number; y?: number }): void; lines: Line[] }
/** words: names for a game's own sounds, or other names for these */
export function captions(opts: { words?: Record<string, Word> } = {}): Captions {
  const words = { ...WORDS, ...opts.words }; let G: Game | null = null; const lines: Line[] = [];
  function draw(c: any, mid: number, bottom: number, L: Line[], size: number, back: number, from?: { x: number; y: number }) {
    const font = FONT[size] || 'body', h = pix.LH[font] + 1; let y = bottom - L.length * h;
    for (const l of L) {
      const d = l.x === undefined || !from ? -1 : way(l.x - from.x, l.y! - from.y), w = pix.width(l.text, font) + 12 + (d < 0 ? 0 : 12), x = Math.round(mid - w / 2), k = Math.min(1, l.t * 3); const old = c.globalAlpha;
      c.globalAlpha = k * back; pix.rect(c, x, y, w, h - 1, '#0e1018'); c.globalAlpha = k; if (d >= 0) arrow(c, x + w - 13, y + ((h - 8) >> 1), d, pix.LAMP); pix.text(c, l.text, x + 6, y + (size ? 1 : 0), { font, c: l.age < 0.25 ? pix.LAMP : pix.CREAM, shadow: back < 0.5 ? '#0c0e14' : undefined }); c.globalAlpha = old; y += h;
    }
  }
  if (!OPTIONS.some((o) => o.key === 'sounds')) OPTIONS.splice(OPTIONS.findIndex((o) => o.key === 'subs') + 1, 0, {
    page: 'Subtitles', key: 'sounds', name: 'Sound captions', note: 'Names what can be heard, with an arrow to where it came from. Important shows danger only.', start: 0, choices: ['Off', 'Important', 'All'],
    draw(c, x, y, _w, _h, g) { const w = Math.max(...['Glass breaks', 'Groaning'].map((s) => pix.width(s, FONT[g.settings.capSize || 0]))) + 30; draw(c, x + w / 2, y + 48, [{ text: 'Glass breaks', x: 9, y: -9, t: 1, age: 1 }, { text: 'Groaning', x: -9, y: 0, t: 1, age: 1 }], g.settings.capSize || 0, g.settings.capBack ?? 0.8, { x: 0, y: 0 }); },
  });
  return {
    id: 'captions', lines,
    init(g) { G = g; lines.length = 0; },
    hear(name, at) {
      const want = (G as any)?.settings.sounds | 0; if (!want || !G) return; const w = wordFor(words, name); if (!w || w[1] < (want === 1 ? 2 : 1)) return;
      const p = G.player, x = at?.x, y = at?.y, far = (l: Line) => (l.x === undefined ? 0 : hyp(l.x - p.x, l.y! - p.y));
      const old = lines.find((l) => l.text === w[0]); if (old) { if (x === undefined || old.x === undefined || old.t < STAY - 0.8 || hyp(x - p.x, y! - p.y) <= far(old)) { old.x = x; old.y = y; } old.t = STAY; return; }
      lines.push({ text: w[0], x, y, t: STAY, age: 0 }); if (lines.length > 4) lines.splice(lines.indexOf(lines.reduce((a, l) => (l.t < a.t ? l : a))), 1);
    },
    update(_g, dt) { for (let i = lines.length - 1; i >= 0; i--) { const l = lines[i]; l.t -= dt; l.age += dt; if (l.t <= 0) lines.splice(i, 1); } },
    hud(c, W, H, g: any) { if (!lines.length || !g.settings.sounds) return; const S = g.settings, size = S.capSize || 0; draw(c, W / 2 - 18, H - 12, lines.slice(-Math.floor(64 / (pix.LH[FONT[size]] + 1))), size, S.capBack ?? 0.8, g.player); }, // between the weapon and the cards, under the subtitles
  };
}
