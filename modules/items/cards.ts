// How a piece looks: on its card, and on the person who wears it. Cards themselves are drawn in src/card.ts.
import type { Card } from '../../src/card';
import type { Look } from '../../src/api';
import * as pix from '../../src/pix';
import { Parts, raster } from '../../src/parts';
import { human } from '../../src/rig';
import { col, ident, mix3, yawFrame } from '../../src/util';
import { RULES, statText } from '../../game/stats';
import { Goods, TOP } from './rules';
import type { Content, Gear, Power } from './types';

const mix = (a: string, b: string, k: number) => '#' + mix3(col(a), col(b), k).map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('');
/** What wearing it changes. An extra with a tint finds its way into the cloth, and so does a power. */
export function lookOf(C: Content, q: Gear): Partial<Look> {
  const look: any = { ...C.gear[q.base].look }; if (q.unique) return Object.assign(look, C.uniques![q.unique].look); const ink = [...q.traits.map((t) => (C.traits[t.id] || C.curses[t.id])?.tint), q.power && pix.REGION[C.powers?.[q.power.id]?.school || '']?.c].filter(Boolean) as string[]; if (!ink.length) return look;
  for (const k of ['hatCol', 'top', 'shoes']) if (look[k]) look[k] = mix(look[k], ink[0], 0.42); const last = ink[ink.length - 1]; if (look.top && ink.length > 1) look.top2 = mix(look.top2 || look.top, last, 0.55); if (look.top && q.power) look.stripe = last; return look;
}

const scratch = new Parts();
/** Somebody wearing it, close up on the part that matters. */
function worn(im: ImageData, w: number, h: number, L: Look, what: 'head' | 'body' | 'feet') {
  const P = scratch, feet = what === 'feet', s = h / (what === 'head' ? 0.52 : feet ? 0.66 : 0.86), z = what === 'head' ? 1.56 : feet ? 0.24 : 1.12; P.clear(); human(P, yawFrame(0, 0, 0, feet ? -0.7 : -1.05), L, feet ? { amp: 0.55, ph: 1.9 } : {});
  raster(P, im, { yaw: 0, pitch: feet ? 0.22 : 0.08, scale: s, cx: w / 2, cy: h * 0.5 + z * s, light: [-0.7, -0.55, 0.55], amb: 0.38 });
}
/** A picture of the thing alone, from the boxes of its art. */
function model(im: ImageData, w: number, h: number, art: (P: Parts, F: any) => void) { const P = scratch; P.clear(); art(P, ident()); raster(P, im, { yaw: 0.5, pitch: 0.42, scale: h * 0.86, cx: w / 2, cy: h / 2, light: [-0.4, -0.65, 0.65], amb: 0.42 }); }
/** a dark line around what is there, so that it stands out from the light behind it */
function outline(im: ImageData, w: number, h: number) { const D = im.data, on = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && A[y * w + x] > 0, A = new Uint8Array(w * h); for (let i = 0; i < A.length; i++) A[i] = D[i * 4 + 3]; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!on(x, y) && (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1))) { const i = (y * w + x) * 4; D[i] = 12; D[i + 1] = 13; D[i + 2] = 20; D[i + 3] = 235; } }

const order = (st: Record<string, number>) => Object.keys(st).filter((k) => st[k]).sort((a, b) => +!!RULES[b] - +!!RULES[a]);
/** The card of a piece. skin is who wears it in the picture. */
export function gearCard(goods: Goods, q: Gear, skin?: Look): Card {
  const C = goods.C, d = C.gear[q.base], u = q.unique ? C.uniques![q.unique] : null, slot = C.slots[d.slot], look = lookOf(C, q), set = goods.setOf(q), S = set && C.sets?.[set], have = set ? goods.worn(set) : 0, P = q.power && C.powers?.[q.power.id], art = u?.art || (u?.look ? undefined : d.art), what = look.hat || look.hatCol ? 'head' : look.top || look.topKind ? 'body' : look.shoes ? 'feet' : null;
  const lines: Card['lines'] = goods.parts(q).flatMap((p) => order(p.stats).map((k, i, L) => ({ text: statText(k, p.stats[k]), roll: p.roll !== undefined && i === L.length - 1 ? p.roll : undefined, bad: p.bad })));
  return {
    key: [q.uid, q.base, q.rarity, q.unique, q.up, q.power?.id, q.power?.r, have, JSON.stringify(skin), ...q.traits.map((t) => t.id + t.r)].join(), name: goods.name(q), rarity: q.rarity, kind: `${goods.rar[q.rarity]?.name || ''}, ${slot.name}`, sub: !q.unique && goods.title(q.power, q.uid) ? goods.kind(q) : undefined, icon: d.icon || slot.icon, school: P?.school, fresh: !!q.fresh, lines,
    art: art || (skin && what) ? (c, w, h) => { const im = c.createImageData(w, h); if (art) model(im, w, h, art); else worn(im, w, h, { ...skin!, ...look }, what!); outline(im, w, h); c.putImageData(im, 0, 0); } : undefined, pips: q.up ? [q.up, Math.max(TOP, q.up)] : undefined, say: u?.line || d.line,
    power: q.power && P ? { name: P.name, text: goods.powerLine(q.power, q.up), school: P.school } : undefined, set: S ? { name: S.name, have, of: Object.values(C.uniques!).filter((o) => o.set === set).length, parts: S.bonus.map((b) => ({ on: have >= b.n, text: `${b.n} worn: ` + bonusText(goods, b) })) } : undefined,
  };
}
/** what a set gives, in words */
export function bonusText(goods: Goods, b: { stats?: Record<string, number>; power?: string; line?: string }): string { const L = Object.keys(b.stats || {}).map((k) => statText(k, b.stats![k])); if (b.power) L.push(goods.C.powers![b.power].name); return b.line || L.join(', '); }
/** The card of a power by itself. r: how good the player's is, or nothing for one they have not learned */
export function powerCard(id: string, P: Power, goods: Goods, r?: number): Card { const known = r !== undefined; return { key: 'power' + id + r, name: P.name, rarity: known ? 'gold' : 'steel', kind: known ? 'Power, learned' : 'Power, not learned yet', icon: P.school, school: P.school, lines: known ? [{ text: 'How good it is', roll: r }] : [], power: known ? { name: P.name, text: goods.powerLine({ id, r }), school: P.school } : undefined, say: known ? 'Put it on something you like better.' : 'Find a piece that has it and take that piece apart.' }; }

/** one extra in words */ export const traitText = (goods: Goods, q: Gear, t: Gear['traits'][number]) => { const st = goods.extra(q, t); return order(st).map((k) => statText(k, st[k])).join(', '); };
/** What changes when q is worn instead of old: numbers first, then what they do by themselves. */
export function diffOf(goods: Goods, q: Gear): { text: string; good: boolean }[] {
  const d = goods.compare(q), old = goods.S.worn[goods.C.gear[q.base].slot], out = order(d).map((k) => ({ text: statText(k, d[k]), good: d[k] > 0 })), name = (o?: Gear) => o?.power && goods.C.powers?.[o.power.id]?.name; if (old === q) return []; if (name(q) !== name(old)) { if (q.power) out.unshift({ text: 'You gain ' + name(q), good: true }); if (old?.power) out.push({ text: 'You lose ' + name(old), good: false }); } return out.sort((a, b) => +b.good - +a.good);
}
