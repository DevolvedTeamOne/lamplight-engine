// Something falls into water, or steps through it: a crown of drops, a column in the middle when it was heavy, and rings.
//   g.bus.emit('splash', { x, y, z: 0, k: 0.5, kind: 'swamp' })     k from 0 (a step) to 1 (a car), kind from looks.ts, both may be left out
import type { Game } from '../game';
import { TAU, clamp } from '../util';

const DROPS: Record<string, string> = { swamp: '#a9b98a', flood: '#c2ae8c', toxic: '#a8f05a', cellar: '#b7c4c0' };
export function splash(g: Game, e: { x: number; y: number; z?: number; k?: number; kind?: string }) {
  const k = clamp(e.k ?? 0.4), z = (e.z || 0) + 0.06, c = DROPS[e.kind || ''] || '#e4f0f4', r = 0.06 + k * 0.45, n = 5 + Math.round(k * 9);
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU; g.fx.burst('glass', e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, z, 1 + Math.round(k * 2), { c, a, sp: 0.6 + k * 2, up: 1.1 + k * 3.4, life: 0.35 + k * 0.45, s: 0.03 + k * 0.025 }); }
  if (k > 0.35) g.fx.burst('glass', e.x, e.y, z, Math.round(k * 22), { c, sp: 0.35 + k * 0.5, up: 2 + k * 5, life: 0.5 + k * 0.5, s: 0.04 + k * 0.03 });
  g.sea?.ring(e.x, e.y, 0.2 + k * 0.7, 1.2 + k); if (k > 0.5) g.sea?.ring(e.x, e.y, k * 0.6, 0.8);
}
