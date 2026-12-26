// Help for eyes and ears: colours for colour-blind players, marks over what matters, softer flashes, menus read aloud.
import type { Game } from './game';

// ---------- colours ----------
type M3 = number[]; // three rows of three
/** what somebody without red, green or blue cones sees, in linear light (Machado, Oliveira and Fernandes, 2009) */
export const SEEN: Record<string, M3> = {
  red: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998],
  green: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881],
  blue: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039],
};
/** where the lost difference goes: to blue and brightness for red and green, to red and brightness for blue */
const SHIFT: Record<string, M3> = { red: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1], green: [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1], blue: [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0] };
export const SIGHTS = ['', 'red', 'green', 'blue'];
/** The matrix that moves colours apart for one kind of sight, k from 0 (off) to 1. Rows of three, linear light. */
export function helpColours(kind: string, k = 1): M3 {
  const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], S = SEEN[kind], E = SHIFT[kind]; if (!S) return I;
  return I.map((v, n) => { const r = Math.floor(n / 3), c = n % 3; let q = 0; for (let j = 0; j < 3; j++) q += E[r * 3 + j] * (I[j * 3 + c] - S[j * 3 + c]); return v + q * k; });
}

// ---------- marks for "Highlight" ----------
/** Rings under everybody and a point over things to use, each with a shape of its own, so nobody has to tell them apart by colour. */
export function highlight(g: Game & any, c: CanvasRenderingContext2D, W: number, H: number) {
  const ring = (o: any, col: string, shape: 'foe' | 'friend' | 'me') => {
    const [x, y] = g.ui.scr(o.x, o.y, o.z || 0), k = g.gfx.k; if (x < -20 || y < -20 || x > W + 20 || y > H + 20) return; const r = (o.r || 0.3) * 2.1 * g.ht * 1.414 * k + 3, n = shape === 'foe' ? 4 : 28;
    for (const [d, q] of [[1, '#0c0e14'], [0, col]] as [number, string][]) { c.fillStyle = q; let px = 0, py = 0; for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2, X = x + Math.cos(a) * r, Y = y + Math.sin(a) * r * 0.5 + d; if (i) { const l = Math.ceil(Math.max(Math.abs(X - px), Math.abs(Y - py))); for (let j = 0; j <= l; j++) if (shape !== 'friend' || Math.floor((i * l + j) / 3) % 2 === 0) c.fillRect(Math.round(px + ((X - px) * j) / (l || 1)), Math.round(py + ((Y - py) * j) / (l || 1)), shape === 'foe' ? 2 : 1, 1); } px = X; py = Y; } }
  };
  ring(g.player, '#ffffff', 'me'); for (const d of g.foes) if (!d.dead && d.vis > 0.3) ring(d, '#ff4a3a', 'foe');
  for (const o of g.people) if (!o.dead && !o.hidden && o.vis > 0.3) ring(o, g.isFoe(o) ? '#ff4a3a' : '#5ab8ff', g.isFoe(o) ? 'foe' : 'friend');
  for (const a of g.near_ as any[]) { const [x, y] = g.ui.scr(a.x, a.y, a.h || 0.8); for (const [d, q] of [[3, '#0c0e14'], [2, '#ffe14a']] as [number, string][]) { c.fillStyle = q; for (let i = -d; i <= d; i++) c.fillRect(Math.round(x + i), Math.round(y - d + Math.abs(i)), 1, 2 * (d - Math.abs(i)) + 1); } }
}

// ---------- reading aloud ----------
/** Reads the chosen row of a menu, and captions, with the voice that the player's system brings. */
export const voice = {
  on: false, lang: 'en', last: '',
  say(s: string, now = true) { if (!this.on || !s || typeof speechSynthesis === 'undefined') { this.last = s; return; } if (now && s === this.last) return; this.last = s; try { if (now) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s); u.lang = this.lang; u.rate = 1.1; speechSynthesis.speak(u); } catch { /* no voice here */ } },
  quiet() { this.last = ''; try { if (this.on) speechSynthesis.cancel(); } catch { /* no voice here */ } },
};
