// Turns a MapDoc into the Land the engine asks for, one cell at a time, and into the lists and questions a game needs.
import { CELL, Edge, LH, type Building, type Cell, type District, type Land } from '../../src/api';
import { PROPS } from '../../src/props';
import { T } from '../../src/tex';
import { hash, noise } from '../../src/util';
import { Bins, along, length } from './geo';
import { KINDS } from './kinds';
import { lieOf } from './lie';
import { paintMap } from './paint';
import { Pen, type Tree } from './pen';
import './props';
import { Ways, lane, network, route } from './roads';
import { LANDS } from './styles';
import type { BuildingDoc, Kind, LandHooks, LandLook, MapDoc, Mix, Placed, PropDoc, QuarterDoc, Side, TownMap } from './types';

const OUT: Record<Side, [number, number]> = { n: [0, -1], e: [1, 0], s: [0, 1], w: [-1, 0] };
export function pick(m: Mix, r: number): string { const e = Object.entries(m); let s = 0; for (const [, v] of e) s += v; r *= s; for (const [k, v] of e) { r -= v; if (r < 0) return k; } return e.length ? e[e.length - 1][0] : ''; }
/** the step outside and the step inside of a building's front door */
export function doorOf(b: { x: number; y: number; w: number; h: number; facing: Side; door: number }) { const [ox, oy] = OUT[b.facing], x = b.facing === 'e' ? b.x + b.w : b.facing === 'w' ? b.x : b.x + b.door + 0.5, y = b.facing === 's' ? b.y + b.h : b.facing === 'n' ? b.y : b.y + b.door + 0.5; return { out: { x: x + ox * 0.7, y: y + oy * 0.7 }, hall: { x: x - ox * 0.7, y: y - oy * 0.7 } }; }
/** Turns "u along the front, v away from it" of a building into the map: positions, and quarter turns for props that look at the street. */
export function frame(b: { x: number; y: number; w: number; h: number; facing: Side }) {
  const f = b.facing, wide = f === 'n' || f === 's' ? b.w : b.h, deep = f === 'n' || f === 's' ? b.h : b.w, at = (u: number, v: number): [number, number] => (f === 's' ? [b.x + u, b.y + b.h - v] : f === 'n' ? [b.x + u, b.y + v] : f === 'e' ? [b.x + b.w - v, b.y + u] : [b.x + v, b.y + u]);
  return { wide, deep, at, turn: { s: 0, w: 1, n: 2, e: 3 }[f], /** the north-west tile of a box of du x dv tiles */ box: (u: number, v: number, du: number, dv: number): [number, number] => { const [a, c] = at(u, v), [d, e] = at(u + du, v + dv); return [Math.min(a, d), Math.min(c, e)]; } };
}
/** Outer walls with windows for one storey. */
export function shell(p: Pen, b: Placed, n: number, k: Kind, lv = 0) {
  p.rooms(b.x, b.y, b.w, b.h, n, b.floor && T[b.floor] !== undefined ? b.floor : k.floor, k.tint); p.ring(b.x, b.y, b.w, b.h, Edge.Wall); if (lv < 0) return; const few = k.use === 'store' ? 6 : 3;
  for (let i = 1; i < b.w - 1; i++) { if (i % 4 === 2) p.edge(b.x + i, b.y, 'n', Edge.Window); if (i % few === 1) p.edge(b.x + i, b.y + b.h, 'n', Edge.Window); } for (let j = 2; j < b.h - 1; j += few + 1) { p.edge(b.x, b.y + j, 'w', Edge.Window); p.edge(b.x + b.w, b.y + j, 'w', Edge.Window); }
}
const flights = (b: Placed) => { const f = frame(b); return b.storeys > 1 && f.wide >= 7 && f.deep >= 8; };
/** The plain furniture of a building, as entries for doc.props: things along the back wall, rows in the room, lamps. An editor can put them into the document and set `bare` on the building. */
export function furniture(b: Placed, k: Kind): PropDoc[] {
  const f = frame(b), { wide, deep } = f, out: PropDoc[] = [], stairs = flights(b), put = (t: string, u: number, v: number, lv: number, rot = f.turn) => { const [x, y] = f.at(u, v); out.push({ k: t, x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, rot, ...(lv ? { lv } : {}), of: 'b' + b.id }); };
  for (let l = 0; l < (stairs ? b.storeys : 1); l++) {
    let list = k.things.split(' ').filter((t) => PROPS[t]); if (l) list = list.filter((t) => !/register|stove|fridge|bar|stool/.test(t)).reverse(); let at = 0.25; for (const t of list) { const d = PROPS[t]; if (at + d.hw * 2 > wide - 0.2) break; put(t, at + d.hw, deep - d.hd - 0.12, l); at += d.hw * 2 + 0.3; }
    for (let u = 3.5; u < wide - 1; u += 6) for (let v = 3; v < deep - 1; v += 6) put(k.use === 'home' || k.use === 'drink' ? 'ceil' : 'tubelight', u, v, l, 0);
    const row = k.rows && PROPS[k.rows]; if (row) for (let v = stairs ? 7.4 : 3.6; v < deep - 2.6; v += row.hd * 2 + 1.5) for (let u = 1.6 + row.hw; u < wide - row.hw - 1; u += row.hw * 2 + 0.9) if (Math.abs(u - b.door - 0.5) > row.hw + 0.8) put(k.rows!, u, v, l);
  }
  return out;
}
/** Flights side by side near the front, one going one way and the next one back. */
function stairs(p: Pen, b: Placed) { const f = frame(b), wide = b.facing === 'n' || b.facing === 's'; if (flights(b)) for (let l = 0; l + 1 < b.storeys; l++) { const odd = l & 1, [x, y] = f.box(1, odd ? 4 : 2, 4, 1); p.stairs(x, y, l, wide ? (odd ? 'w' : 'e') : odd ? 'n' : 's'); } }
/** The plain default for the inside of a building. */
export function plain(p: Pen, b: Placed, k: Kind) { if (b.bare !== 'all') stairs(p, b); if (!b.bare) for (const q of furniture(b, k)) p.on(q.lv || 0, () => p.prop(q.k, q.x, q.y, q.rot)); }

/** ground that runs into the water as it is, without a bank of mud */ const BARE = new Set(['sand', 'snow', 'gravel', 'frost']);
export function landOf(doc: MapDoc, hooks: LandHooks = {}): TownMap {
  if (doc.v !== 1) throw new Error('This map was made for another version of the format: ' + doc.v);
  const kindOf = (k: string): Kind => hooks.kinds?.[k] || KINDS[k], look: LandLook = (typeof doc.land === 'string' ? LANDS[doc.land] : doc.land) || LANDS.green, C = CELL, N = doc.cells, seed = doc.seed;
  // a name nobody knows is left out, so that a map from another game still opens. check() lists them
  const buildings: Placed[] = doc.buildings.filter((d) => kindOf(d.kind) && T[d.ext] !== undefined).map((d) => { const k = kindOf(d.kind), q = doc.quarters.find((v) => v.id === d.quarter), b: Building = { id: d.id, type: k.type, name: d.name, x: d.x, y: d.y, w: d.w, h: d.h, H: d.H, roof: d.roof, ext: d.ext, extCol: d.extCol, roofCol: d.roofCol, inCol: d.inCol, region: q?.region ?? doc.country.region, district: d.quarter, ...(d.sign ? { sign: d.sign } : {}) }; return { ...d, use: k.use, b, ...doorOf(d) }; });
  const streets = doc.streets.filter((s) => T[s.look.mat] !== undefined && T[s.look.side] !== undefined && s.pts.length > 1), lie = lieOf(doc), ways = new Ways(streets, doc.water, lie), byId = new Map(buildings.map((b) => [b.id, b]));
  // worked out when first asked for, so that making a TownMap again after every edit stays cheap
  const once = <V>(f: () => V) => { let v: V | undefined; return () => (v ??= f()); }, net = once(() => network(streets));
  // everything filed by cell, in the order of the document
  const bins = <V extends object>(l: V[], box: (v: V) => [number, number, number, number]) => { const b = new Bins<[number, V]>(C); l.forEach((v, i) => b.add(...box(v), [i, v])); return (ci: number, cj: number) => [...b.near(ci * C, cj * C, ci * C + C - 0.01, cj * C + C - 0.01)].sort((p, q) => p[0] - q[0]).map((e) => e[1]); }, dot = (v: { x: number; y: number }): [number, number, number, number] => [v.x, v.y, v.x, v.y];
  const at = { patches: bins(doc.patches, (v) => [v.x, v.y, v.x + v.w, v.y + v.h]), buildings: bins(buildings, (v) => [v.x - 1, v.y - 1, v.x + v.w + 1, v.y + v.h + 1]), walls: bins(doc.walls, (v) => [v.x, v.y, v.x + (v.side === 'n' ? v.len : 0), v.y + (v.side === 'n' ? 0 : v.len)]), props: bins(doc.props, dot), trees: bins(doc.trees, dot), paint: bins(doc.paint, dot), spots: bins(doc.spots, dot), stairs: bins(doc.stairs || [], dot) };
  const wild: QuarterDoc = { id: 'country', name: doc.country.name, x: (N * C) / 2, y: (N * C) / 2, r: N * C, region: doc.country.region, foes: look.foes }, quarterAt = (x: number, y: number): QuarterDoc => { let b = wild, bd = 1; for (const q of doc.quarters) { const d = Math.hypot(x - q.x, y - q.y) / q.r; if (d < bd) { bd = d; b = q; } } return b; };
  // the dashes in the middle of streets, away from crossings
  const lines = once(() => { const dashes = new Bins<[number, number, number, number, string]>(C), knots = new Bins<{ x: number; y: number }>(32); for (const n of net().nodes) if (n.links.length > 2) knots.add(n.x, n.y, n.x, n.y, n); const free = (x: number, y: number, r: number) => { for (const n of knots.near(x - r, y - r, x + r, y + r)) if (Math.hypot(n.x - x, n.y - y) < r) return false; return true; };
  for (const s of streets) if (s.look.dash && !s.disc) { const l = length(s.pts), R = s.look.half + s.look.walk + 4; for (let t = 3; t < l - 3; t += 6) { const p = along(s.pts, t); if (!free(p.x, p.y, R)) continue; if (Math.abs(p.dx) > 0.995 || Math.abs(p.dy) > 0.995) { const h = Math.abs(p.dx) > 0.5, w = h ? 2.4 : 0.14, q = h ? 0.14 : 2.4; dashes.add(p.x, p.y, p.x, p.y, [p.x - w / 2, p.y - q / 2, w, q, s.look.dash]); } else for (let i = -3; i < 4; i++) { const e = along(s.pts, t + i * 0.36); dashes.add(e.x, e.y, e.x, e.y, [e.x - 0.14, e.y - 0.14, 0.28, 0.28, s.look.dash]); } } }
  for (const s of streets) if (s.look.zebra) for (const n of net().nodes) if (n.links.length > 2) for (const i of n.links) { const l = net().links[i]; if (l.street !== s.id || l.len < 24) continue; const p = l.a === n.id ? l.pts : l.pts.slice().reverse(), e = along(p, 4); if (Math.abs(e.dx) < 0.99 && Math.abs(e.dy) < 0.99) continue; let R = 0; for (const j of n.links) { const o = streets.find((q) => q.id === net().links[j].street)!; if (o !== s) R = Math.max(R, o.look.half); } if (!R) continue; const h = Math.abs(e.dx) > 0.5, d = h ? Math.sign(e.dx) : Math.sign(e.dy), from = R + 0.3; for (let v = -s.look.half + 0.6; v < s.look.half - 0.4; v += 1.1) { const u = (h ? n.x : n.y) + d * from + (d < 0 ? -1.7 : 0), x = h ? u : n.x + v, y = h ? n.y + v : u; dashes.add(x, y, x, y, [x, y, h ? 1.7 : 0.55, h ? 0.55 : 1.7, '#c8ccd4']); } } return dashes; });

  /** 0 no field, 1 something grows, 2 ploughed and resting. Fields lie in groups, some of them grown together */
  const slipOf = (fy: number) => Math.floor(hash(fy, 7, seed + 13) * 74), farms = new Map<number, LandLook>();
  /** the country a field belongs to: the one at its middle, so that no field is cut in half */
  const farm = (fx: number, fy: number): LandLook => { if (!lie) return look; const k = fy * 4096 + fx; let l = farms.get(k); if (!l) farms.set(k, (l = lie.look(fx * 74 - slipOf(fy) + 37, fy * 58 + 29))); return l; };
  const crops = new Map<number, boolean>(), sown = (fx: number, fy: number) => { const k = fy * 4096 + fx; let v = crops.get(k); if (v === undefined) { const f = farm(fx, fy).fields; crops.set(k, (v = f > 0 && noise(fx * 0.32, fy * 0.32, seed + 12) > 0.9 - f * 0.9 && hash(fx, fy, seed + 11) < 0.85)); } return v; };
  const field = (x: number, y: number) => { if (!lie && !look.fields) return 0; const fy = Math.floor(y / 58), slip = slipOf(fy), fx = Math.floor((x + slip) / 74); if (!sown(fx, fy)) return 0; const u = x + slip - fx * 74, v = y - fy * 58, joined = (n: number) => hash(n, fy, seed + 14) < 0.4 && sown(n, fy) && sown(n - 1, fy); return v > 3 && v < 55 && (u > 3 || joined(fx)) && (u < 71 || joined(fx + 1)) ? (farm(fx, fy).fallow && hash(fx, fy, seed + 15) < 0.3 ? 2 : 1) : 0; };
  /** does any field reach into this cell */
  const tilled = (X: number, Y: number) => { for (let fy = Math.floor(Y / 58); fy * 58 < Y + C; fy++) { const s = slipOf(fy); for (let fx = Math.floor((X + s) / 74); fx * 74 - s < X + C; fx++) if (sown(fx, fy)) return true; } return false; };
  /** where nothing grows in the way: the player begins or arrives here */ const clearings = [doc.start, doc.home, ...doc.sites.map((q) => [q.at.x, q.at.y])];
  const wood = (x: number, y: number, look: LandLook) => { const n = noise(x / 90, y / 90, seed + 21) * 0.7 + noise(x / 31, y / 31, seed + 22) * 0.3; return Math.max(0, Math.min(1, (n - (1 - look.woods) * 0.75) * 4)); };
  /** broken lines of rock where the ground climbs from one terrace to the next */
  const step = (x: number, y: number) => Math.floor((lie!.high(x, y) + noise(x / 26, y / 26, seed + 61) * 0.09) / 0.1), ridges = (p: Pen, X: number, Y: number, lookAt: (x: number, y: number) => LandLook, open: (x: number, y: number) => boolean) => {
    for (let j = 1; j < C; j += 3) for (let i = 1; i < C; i += 3) { const x = X + i + 0.5, y = Y + j + 0.5; if (!open(x, y)) continue; const m = lookAt(x, y).ridges; if (!m || noise(x / 15, y / 15, seed + 62) < 0.46) continue; const s = step(x, y), e = step(x + 3, y) !== s, b = step(x, y + 3) !== s; if (!e && !b) continue; if (!open(x - 2, y - 2) || !open(x + 2, y - 2) || !open(x - 2, y + 2) || !open(x + 2, y + 2)) continue; const r = hash(X + i, Y + j, seed + 63); p.prop(pick(m, hash(X + i, Y + j, seed + 64)), x + r * 0.7, y + hash(X + i, Y + j, seed + 65) * 0.7, e && !b ? 1 : r < 0.5 ? 0 : 2, { s: 0.8 + r * 0.45 }); }
  };
  const strand = (p: Pen, X: number, Y: number, lookAt: (x: number, y: number) => LandLook, open: (x: number, y: number) => boolean) => {
    for (let j = 0; j < C; j += 2) for (let i = 0; i < C; i += 2) { const h = hash(X + i, Y + j, seed + 66); if (h > 0.42) continue; const x = X + i + hash(X + i, Y + j, seed + 67) * 2, y = Y + j + hash(X + i, Y + j, seed + 68) * 2; if (!open(x, y)) continue; const l = lookAt(x, y); if (!l.strand) continue; const d = lie!.depth(x, y); if (d > -5.5 ? l.strand && h < 0.13 : l.dunes && d < -9 && noise(x / 9, y / 9, seed + 69) > 0.56) p.prop(pick(d > -5.5 ? l.strand : l.dunes!, h * (d > -5.5 ? 7.6 : 2.3)), x, y, Math.floor(h * 97) & 3, { s: 0.8 + ((h * 53) % 1) * 0.5 }); }
  };
  const genCell = (ci: number, cj: number): Cell => {
    const X = ci * C, Y = cj * C, home = quarterAt(X + 32, Y + 32), p = new Pen(ci, cj, home.id, home === wild ? 'wild' : 'town'), c = p.cell, farmed = !!lie && tilled(X, Y), all = lie?.only(X, Y, C) ?? -1, one = lie ? (all < 0 ? null : lie.looks[all]) : look, who = one ? null : new Uint8Array(C * C), lookAt = (x: number, y: number) => one || lie!.looks[who![p.index(x, y)]], fields = new Uint8Array(C * C), wet = new Uint8Array(C * C);
    if (who) lie!.each(X, Y, C, who);
    p.each(X, Y, C, C, (x, y, i) => { let l = one || lie!.looks[who![i]]; if (lie ? farmed : look.fields) { fields[i] = field(x, y); if (fields[i]) { if (lie) { const fy = Math.floor(y / 58); l = farm(Math.floor((x + slipOf(fy)) / 74), fy); } c.mat[i] = T[fields[i] === 2 ? l.fallow || l.crop : l.crop]; return; } } c.mat[i] = T[l.patches > 0 && noise(x / 13, y / 13, seed + 31) * 0.65 + noise(x / 4, y / 4, seed + 32) * 0.35 > 1 - l.patches * 0.75 ? l.patch : l.ground]; });
    // ground that somebody painted by hand, and did not come with a town, lies over the sea
    const mine = lie && new Uint8Array(C * C); let blocked = 0; for (const a of at.patches(ci, cj)) { const m = a.mat === undefined ? -1 : T[a.mat] ?? -1; if (a.lv || a.floor) continue; const put = (_x: number, _y: number, i: number) => { if (m >= 0) { c.mat[i] = m; if (mine) mine[i] = a.of ? 0 : 1; } if (!p.taken[i]) blocked++; p.taken[i] = 1; }; if (a.rows) for (const [x, y, n] of a.rows) p.each(x, y, n, 1, put); else p.each(a.x, a.y, a.w, a.h, put); }
    const damp = (doc.water.length > 0 || !!lie) && ways.damp(X - 1, Y - 1, C + 2); if (damp) p.each(X, Y, C, C, (x, y, i) => { if (mine?.[i]) return; const d = ways.depth(x + 0.5, y + 0.5); if (d > 0) { if (c.mat[i] !== T.water) c.mat[i] = T.water; wet[i] = 1; p.taken[i] = 1; } else if (d > -2 && !p.taken[i]) { if (!lie || !BARE.has(lookAt(x, y).ground)) c.mat[i] = T.mud; p.taken[i] = 1; } });
    // streets, one tile wider than the cell to know the neighbours
    const R = ways.tiles(X - 2, Y - 2, C + 4, C + 4), W = C + 4, lv = (x: number, y: number) => R.lv[(y - Y + 2) * W + x - X + 2];
    p.each(X, Y, C, C, (x, y, i) => {
      const k = (y - Y + 2) * W + x - X + 2, l = R.lv[k]; if (l) { const s = R.of[k]!; c.mat[i] = T[l > 1 ? s.look.mat : s.look.side]; p.taken[i] = 1; } else for (let v = -2; v < 3; v++) for (let u = -2; u < 3; u++) if (R.lv[k + v * W + u]) p.taken[i] = 1;
      // rails where a street leaves the bank
      if (damp) for (const [dx, dy, side] of [[-1, 0, 'w'], [0, -1, 'n']] as const) { const a = l > 0, b = lv(x + dx, y + dy) > 0; if (a !== b && wet[i] + 1 && ways.isWet(x + 0.5, y + 0.5) && ways.isWet(x + dx + 0.5, y + dy + 0.5)) p.edge(x, y, side, Edge.Rail); }
    });
    for (const b of at.buildings(ci, cj)) { const k = kindOf(b.kind); if (!p.touches(b.x, b.y, b.w, b.h)) continue; const n = p.building(b.b); draw(p, b, n, k); if (hooks.inside) hooks.inside(p, b); else plain(p, b, k); }
    for (const a of at.patches(ci, cj)) if ((a.lv || a.floor) && a.mat && T[a.mat] !== undefined) p.on(a.lv || 0, () => { for (const [x, y, n, h] of a.rows ? a.rows.map((r) => [r[0], r[1], r[2], 1]) : [[a.x, a.y, a.w, a.h]]) p.floor(x, y, n, h, a.mat!, a.tint); });
    for (const q of at.stairs(ci, cj)) p.stairs(q.x, q.y, q.lv, q.up);
    for (const w of at.walls(ci, cj)) p.on(w.lv || 0, () => { for (let n = 0; n < w.len; n++) p.edge(w.side === 'n' ? w.x + n : w.x, w.side === 'n' ? w.y : w.y + n, w.side, w.code); });
    for (const q of at.props(ci, cj)) if (PROPS[q.k]) p.on(q.lv || 0, () => p.prop(q.k, q.x, q.y, q.rot, { ...(q.s ? { s: q.s } : {}), ...(q.tint ? { tint: q.tint } : {}), ...(q.tag ? { tag: q.tag } : {}) })); for (const q of at.trees(ci, cj)) p.tree(q.k as Tree, q.x, q.y, q.s); for (const q of at.paint(ci, cj)) p.paint(q.x, q.y, q.w, q.h, q.c); for (const q of at.spots(ci, cj)) p.on(q.lv || 0, () => p.spot(q.tag, q.x, q.y, q.data));
    for (const d of lines().near(X, Y, X + C - 0.01, Y + C - 0.01)) if (p.has(d[0], d[1]) && (c.fl[p.index(d[0], d[1])] & 1) === 0) p.paint(...d);
    // whatever is left is open country
    const keep = clearings.filter(([x, y]) => x > X - 3 && y > Y - 3 && x < X + C + 3 && y < Y + C + 3), open = (x: number, y: number) => p.has(x, y) && !p.taken[p.index(x, y)] && !keep.some(([u, v]) => Math.hypot(u - x, v - y) < 2.5); for (let j = 0, n = 0; j < C; j += 3) for (let i = 0; i < C; i += 3, n++) { const x = X + i + hash(X + i, Y + j, seed + 41) * 3, y = Y + j + hash(X + i, Y + j, seed + 42) * 3; if (!open(x, y)) continue; const f = fields[p.index(x, y)], look = lookAt(x, y); if (f) { const fy = Math.floor(y / 58), l = farm(Math.floor((x + slipOf(fy)) / 74), fy); if (f === 1 && l.plant && j % 6 === 0) p.tree(l.plant, X + i + 1, Y + j + 1 + hash(i, j, 5) * 0.6); continue; } const k = pick(look.trees, hash(X + i, Y + j, seed + 43)); if (k && hash(X + i, Y + j, seed + 44) < (look.treesPer * 0.09) * (wood(x, y, look) + 0.06)) p.tree(k as Tree, x, y, 0.8 + hash(X + i, Y + j, seed + 45) * 0.45); }
    if (lie && (one ? one.ridges : lie.looks.some((l) => l.ridges))) ridges(p, X, Y, lookAt, open); if (lie && (one ? one.strand : lie.looks.some((l) => l.strand)) && lie.near(X - 40, Y - 40, C + 80)) strand(p, X, Y, lookAt, open);
    const mid = one || lie!.looks[who![32 * C + 32]]; for (let i = 0; i < mid.thingsPer * 2; i++) { const x = X + hash(ci * 31 + i, cj, seed + 51) * C, y = Y + hash(ci, cj * 31 + i, seed + 52) * C; if (hash(ci + i, cj - i, seed + 53) < 0.5 && open(x, y) && !fields[p.index(x, y)]) p.prop(pick(lookAt(x, y).things, hash(ci * 7 + i, cj * 5, seed + 54)), x, y, i); }
    const share = blocked / (C * C); c.foes = Math.round(home === wild ? mid.foes * (1 - share) : home.foes * Math.min(1, share * 1.3)); hooks.finish?.(p); return c;
  };
  const districts: District[] = [...doc.quarters, wild].map((q) => ({ id: q.id, name: q.name, region: q.region, ci: Math.floor(q.x / C), cj: Math.floor(q.y / C), r: q.r / C, landmark: doc.sites.find((s) => s.quarter === q.id)?.id || '' })), dist = new Map(districts.map((d) => [d.id, d]));
  const land: Land = { N, districts, genCell, districtAt: (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : dist.get(quarterAt(x, y).id)!), landmarks: doc.sites.map((s) => ({ tag: s.id, name: s.name, x: s.at.x, y: s.at.y, district: s.quarter })), start: { x: doc.start[0], y: doc.start[1] }, home: { x: doc.home[0], y: doc.home[1] }, paintMap: (g, x0, y0, x1, y1, w, h) => paintMap(doc, look, g, x0, y0, x1, y1, w, h) };
  if (lie) land.land = (x, y) => { const l = lie.look(x, y); return { cold: l.cold || 0, misty: l.misty || 0, clime: lie.name(x, y), high: lie.high(x, y) }; };
  const mids = new Bins<Placed>(C); for (const b of buildings) mids.add(b.x + b.w / 2, b.y + b.h / 2, b.x + b.w / 2, b.y + b.h / 2, b); const far = (b: Placed, x: number, y: number) => Math.hypot(b.x + b.w / 2 - x, b.y + b.h / 2 - y);
  const streetOf = new Map(streets.map((q) => [q.id, q]));
  return { doc, land, buildings, streets, sites: doc.sites, get nodes() { return net().nodes; }, get links() { return net().links; }, route: (x, y, tx, ty) => route(net(), x, y, tx, ty), lane: (link, from, left) => lane(net(), (id) => streetOf.get(id)!, link, from, left), near: (x, y, r, use) => [...mids.near(x - r, y - r, x + r, y + r)].filter((b) => (!use || b.use === use) && far(b, x, y) <= r).sort((a, b) => far(a, x, y) - far(b, x, y)), streetAt: (x, y, max) => ways.streetAt(x, y, max), building: (id) => byId.get(id) || null, site: (id) => doc.sites.find((s) => s.id === id) || null };
}
/** walls, windows and the way in, on every storey that has rooms */
function draw(p: Pen, b: Placed, n: number, k: Kind) {
  const f = frame(b), up = b.storeys > 1 && f.wide >= 7 && f.deep >= 8; for (let l = 0; l < (up ? b.storeys : 1); l++) p.on(l, () => shell(p, b, n, k, l));
  const along = b.facing === 'n' || b.facing === 's', x = b.facing === 'e' ? b.x + b.w : b.x, y = b.facing === 's' ? b.y + b.h : b.y, wide = k.gate && f.wide >= 8 ? [-1, 0, 1] : [0]; for (const i of wide) p.edge(along ? x + b.door + i : x, along ? y : y + b.door + i, along ? 'n' : 'w', k.gate ? Edge.Garage : Edge.Door);
}
export const heightOf = (k: Kind, storeys: number) => (storeys > 1 ? storeys * LH : k.storey ?? 2.9);
export type { BuildingDoc };
