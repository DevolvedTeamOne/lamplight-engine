// Things that hang on a body and come after it: coat tails, hair, packs, slung weapons. Each is a pendulum that is told where it would like to hang
// and gets there late, too far, and back. Only numbers here, so it runs under node.

/** x back and y to the left of the body, and how fast they change */
export interface Hang { x: number; y: number; vx: number; vy: number }
export const hang = (): Hang => ({ x: 0, y: 0, vx: 0, vy: 0 });
/** how quick it swings, how soon it stops (1 never swings past), how far it goes at most */
export interface Kind { w: number; z: number; most: number }
export const CLOTH: Kind = { w: 9.5, z: .3, most: .5 }, HAIR: Kind = { w: 12, z: .28, most: .5 }, PACK: Kind = { w: 16, z: .24, most: .2 }, ARMS: Kind = { w: 11, z: .24, most: .26 };

/** Goes on by dt. tx, ty: where it would hang if nothing changed. turned: how far the body has turned to the left meanwhile, in radians; what hangs stays behind in the world.
 * Small steps of the same length, so it looks the same at 30 and at 144 pictures a second */
export function swing(h: Hang, k: Kind, tx: number, ty: number, turned: number, dt: number) {
  if (dt <= 0) return; if (turned) { const c = Math.cos(turned), s = Math.sin(turned), x = h.x, vx = h.vx; h.x = x * c - h.y * s; h.y = h.y * c + x * s; h.vx = vx * c - h.vy * s; h.vy = h.vy * c + vx * s; }
  const n = Math.max(1, Math.round(dt * 120)), q = dt / n, a = k.w * k.w, b = 2 * k.z * k.w;
  for (let i = 0; i < n; i++) { h.vx += (a * (tx - h.x) - b * h.vx) * q; h.vy += (a * (ty - h.y) - b * h.vy) * q; h.x += h.vx * q; h.y += h.vy * q; }
  const l = Math.sqrt(h.x * h.x + h.y * h.y); if (l > k.most) { const m = k.most / l; h.x *= m; h.y *= m; h.vx *= .6; h.vy *= .6; }
}
