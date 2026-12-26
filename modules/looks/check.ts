// Finds names in a wardrobe that nothing in src/wear.ts answers to. Put it in the test of a game: `for (const s of checkWardrobe(wardrobe)) fail(s)`.
import { CUTS, GEAR, HAIR, HATS, LEGS, MARKS, MASKS, NECKS, PACKS, PRINTS, SHOES, SPECS } from '../../src/wear';
import type { Wardrobe } from './types';

/** What is wrong with a wardrobe, in words. Nothing when all is well */
export function checkWardrobe(W: Wardrobe): string[] {
  const out: string[] = [], ok = (v: unknown, s: string) => { if (!v) out.push(s); }, pieces = [['hat', HATS], ['specs', SPECS], ['mask', MASKS], ['neck', NECKS], ['pack', PACKS]] as const;
  const dye = (d: string[] | undefined, at: string) => { for (const c of d || []) ok(/^#[0-9a-f]{6}$/i.test(c) || W.palettes[c]?.length, `${at}: no color ${c}`); }, kind = (t: Record<string, any>, k: string[] | undefined, at: string) => { for (const q of k || []) ok(t[q], `${at}: no ${q}`); };
  for (const [k, o] of Object.entries(W.outfits)) {
    kind(CUTS, o.top, k); kind(LEGS, o.legs, k); kind(SHOES, o.shoes, k); kind(GEAR, o.gear?.[1]?.map((g) => g.split(':')[0]), k); kind(HAIR, o.hair, k); for (const [f, t] of pieces) { const m = o[f]; if (m) { kind(t, m[1], `${k}.${f}`); dye(m[2], `${k}.${f}`); } }
    for (const p of o.print?.[1] || []) ok(PRINTS.includes(p), `${k}: no print ${p}`); for (const m of o.marks?.[1] || []) ok(MARKS.includes(m), `${k}: no mark ${m}`); dye(o.print?.[2], `${k}.print`);
    for (const f of ['dyes', 'under', 'second', 'legDyes', 'side', 'shoeDyes'] as const) dye(o[f], `${k}.${f}`); for (const f of ['socks', 'bag', 'gloves', 'cape', 'glow'] as const) dye(o[f]?.[1], `${k}.${f}`);
  }
  for (const [k, s] of Object.entries(W.sides || {})) { dye(s.dyes, k); dye(s.second, k); kind(GEAR, s.gear?.map((g) => g.split(':')[0]), k); kind(W.outfits, s.outfits, k); }
  dye(W.rain?.dyes, 'rain'); dye(W.rain?.umbrellas, 'rain'); kind(CUTS, W.rain?.coats, 'rain'); dye(W.cold?.dyes, 'cold'); kind(CUTS, W.cold?.coats, 'cold'); kind(HATS, W.cold?.hats, 'cold'); kind(NECKS, W.cold?.necks, 'cold');
  for (const { name, look: l } of W.stars || []) { ok(l.fig, `${name}: no fig`); for (const [t, v] of [[CUTS, l.topKind], [LEGS, l.legKind], [SHOES, l.shoeKind], [HATS, l.hat], [SPECS, l.specs], [MASKS, l.mask], [NECKS, l.neck], [PACKS, l.packKind], [HAIR, l.fig?.cut]] as const) if (v) kind(t, [v], name); kind(GEAR, l.gear?.map((g) => g.split(':')[0]), name); }
  return out;
}
