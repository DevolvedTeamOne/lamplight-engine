// Everything that can be chosen about a person, as a list: what it is called, what there is to choose from, how it is read from a look and put into one.
// The creator draws this list. A game with a screen or a renderer of its own can use the same list, nothing here needs a browser.
import type { Look } from '../../src/api';
import { BEARDS, CUTS, HAIR, HATS, LEGS, MARKS, MASKS, NECKS, PRINTS, SPECS, styleOf, type Fig } from '../../src/wear';
import { clamp, col } from '../../src/util';
import { far, make } from './make';
import type { Dye, Maybe, Outfit, Wardrobe, Who } from './types';

export interface Field {
  key: string; page: string; name: string;
  /** pick: one of `list`; dye: a colour from `list`; slide: a number from min to max */ kind: 'pick' | 'dye' | 'slide';
  /** what there is. '' means none of it */ list: string[]; min: number; max: number; step: number;
  get(L: Look): any; /** returns a new look, the old one stays as it is */ set(L: Look, v: any): Look;
  /** does it matter with these clothes? */ on?(L: Look): boolean;
}
export const PAGES = ['Body', 'Face', 'Hair', 'Clothes', 'Extras'];

const uniq = <T>(l: T[]) => [...new Set(l)];
/** all colours of a wardrobe, near ones only once, sorted the way a rainbow is, greys first */
export function colours(W: Wardrobe, gap = .13): string[] {
  const out: string[] = []; for (const p of Object.values(W.palettes)) for (const c of p) if (out.every((q) => far(q, c) > gap)) out.push(c);
  const key = (c: string) => { const [r, g, b] = col(c), hi = Math.max(r, g, b), d = hi - Math.min(r, g, b); if (d < .09) return -9 + hi; const h = hi === r ? ((g - b) / d + 6) % 6 : hi === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.floor(h * 2) * 2 + hi; };
  return out.sort((a, b) => key(a) - key(b));
}
/** Everything the wardrobe can dress somebody in, field by field */
export function fields(W: Wardrobe, allow?: (key: string, v: string) => boolean): Field[] {
  const O = Object.values(W.outfits), S = (W.stars || []).map((s) => s.look), D = colours(W), from = (f: (o: Outfit) => string[] | undefined, g: (l: Look) => string | undefined, order: string[]) => { const have = new Set<string>([...O.flatMap((o) => f(o) || []), ...S.map(g).filter(Boolean) as string[]]); return [...order.filter((k) => have.has(k)), ...[...have].filter((k) => !order.includes(k))]; };
  const kinds = (m: (o: Outfit) => Maybe | undefined) => (o: Outfit) => m(o)?.[1], L: Field[] = []; let page = PAGES[0];
  const put = (q: Partial<Field> & Pick<Field, 'key' | 'name' | 'kind' | 'get' | 'set'>) => { const list = (q.list || []).filter((v) => !v || !allow || allow(q.key, v)); if (q.kind === 'slide' || list.filter(Boolean).length) L.push({ page, min: 0, max: 1, step: .05, ...q, list }); };
  const with_ = (l: Look, o: any): Look => { const n: any = { ...l, ...o }; for (const k in n) if (n[k] === undefined || n[k] === '') delete n[k]; return n; }, plain = (key: keyof Look, name: string, kind: 'pick' | 'dye', list: string[], o: Partial<Field> = {}) => put({ key: key as string, name, kind, list, get: (l) => (l as any)[key] || '', set: (l, v) => with_(l, { [key]: v }), ...o });
  const body = (key: keyof Fig, name: string, min: number, max: number, o: Partial<Field> = {}) => put({ key: 'fig.' + key, name, kind: 'slide', min, max, step: (max - min) / 16, get: (l) => (l.fig as any)?.[key] ?? (min ? 1 : 0), set: (l, v) => with_(l, { fig: { ...l.fig, [key]: v } }), ...o });
  const skin = (key: keyof Fig, name: string, kind: 'pick' | 'dye', list: string[], o: Partial<Field> = {}) => put({ key: 'fig.' + key, name, kind, list, get: (l) => (l.fig as any)?.[key] || '', set: (l, v) => { const fig: any = { ...l.fig, [key]: v }; if (!v) delete fig[key]; return with_(l, { fig }); }, ...o });
  // body
  plain('skin', 'Skin', 'dye', W.skins); put({ key: 'height', name: 'Height', kind: 'slide', min: .86, max: 1.14, step: .02, get: (l) => l.height || 1, set: (l, v) => with_(l, { height: v }) }); put({ key: 'build', name: 'Build', kind: 'slide', min: .8, max: 1.24, step: .03, get: (l) => l.build || 1, set: (l, v) => with_(l, { build: v }) });
  body('sho', 'Shoulders', .84, 1.2); body('hip', 'Hips', .86, 1.24); body('leg', 'Legs', .92, 1.08); body('mus', 'Muscles', 0, 1, { get: (l) => l.fig?.mus ?? .3 }); body('gut', 'Belly', 0, 1); body('bust', 'Chest', 0, 1); body('age', 'Age', 18, 86, { step: 4, get: (l) => l.fig?.age ?? 30 }); body('stoop', 'Bent back', 0, 1);
  // face
  page = PAGES[1]; body('face', 'Face', .84, 1.16); body('jaw', 'Jaw', .76, 1.28); body('nose', 'Nose', .5, 1.6); body('mouth', 'Mouth', .7, 1.3); body('ears', 'Ears', .7, 1.4); skin('eye', 'Eyes', 'dye', W.eyes, { get: (l) => l.fig?.eye || W.eyes[0] }); body('gap', 'Between the eyes', .84, 1.16); body('lid', 'Open eyes', .65, 1.3); body('brow', 'Eyebrows', 0, 2, { get: (l) => l.fig?.brow ?? 1 }); skin('lips', 'Lips', 'dye', ['', '#b8605a', '#a04048', '#8a2f3a', '#c8707a', '#7a3a4a', '#5a3a6a', '#2c2430']);
  for (const n of [0, 1]) put({ key: 'mark' + n, name: n ? 'And' : 'Special', kind: 'pick', list: ['', ...MARKS], get: (l) => l.fig?.marks?.[n] || '', set: (l, v) => { const m = [...(l.fig?.marks || [])]; m[n] = v; const marks = uniq(m.filter(Boolean)), fig: any = { ...l.fig, marks }; if (!marks.length) delete fig.marks; return with_(l, { fig }); }, on: (l) => !n || !!l.fig?.marks?.length });
  // hair
  page = PAGES[2]; const hairs = [...W.hairs, ...W.greys, ...W.dyed]; put({ key: 'fig.cut', name: 'Hair', kind: 'pick', list: Object.keys(HAIR), get: (l) => l.fig?.cut || l.hairStyle, set: (l, v) => with_(l, { hairStyle: styleOf(v), fig: { ...l.fig, cut: v } }) }); plain('hair', 'Color', 'dye', hairs); skin('tip', 'Tips', 'dye', ['', ...hairs]);
  put({ key: 'fig.shave', name: 'Beard', kind: 'pick', list: ['', ...Object.keys(BEARDS)], get: (l) => (l.beard ? l.fig?.shave || 'full' : ''), set: (l, v) => { const fig: any = { ...l.fig, shave: v }; if (!v) delete fig.shave; return with_(l, { fig, beard: v ? l.beard || l.hair : '' }); } }); plain('beard', 'Color of the beard', 'dye', hairs, { on: (l) => !!l.beard });
  // clothes
  page = PAGES[3]; const C = (l: Look) => CUTS[l.topKind] || CUTS.jacket; put({ key: 'topKind', name: 'Top', kind: 'pick', list: from((o) => o.top, (l) => l.topKind, Object.keys(CUTS)), get: (l) => l.topKind, set: (l, v) => with_(l, { topKind: v, ...(CUTS[v]?.bib ? { top2: l.top2 || l.legs } : {}) }) }); plain('top', 'Color', 'dye', D);
  plain('top2', 'Apron, bib or trim', 'dye', D, { on: (l) => !!C(l).bib || C(l).neck === 'fur' }); plain('under', 'Under it', 'dye', ['', ...D], { on: (l) => ['open', 'wrap', 'lace'].includes(C(l).front || '') || !!C(l).vest || C(l).neck === 'v' }); plain('print', 'Print', 'pick', ['', ...PRINTS.filter((p) => p !== 'neon' || W.palettes.light)], { on: (l) => !C(l).bib }); plain('printCol', 'Color of the print', 'dye', D, { on: (l) => !!l.print, get: (l) => l.printCol || '#e8e2d4' }); plain('cloth', 'Cloth', 'pick', ['', 'plaid', 'knit', 'leather'], { on: (l) => !C(l).tex });
  put({ key: 'legKind', name: 'Legs', kind: 'pick', list: from((o) => o.legs, (l) => l.legKind || 'trousers', Object.keys(LEGS)), get: (l) => l.legKind || 'trousers', set: (l, v) => with_(l, { legKind: v === 'trousers' ? '' : v }) }); plain('legs', 'Color', 'dye', D); plain('legCol', 'Stripe or hem', 'dye', D, { on: (l) => !!LEGS[l.legKind || '']?.side || !!LEGS[l.legKind || '']?.skirt }); plain('socks', 'Socks or tights', 'dye', ['', ...D]);
  put({ key: 'shoeKind', name: 'Shoes', kind: 'pick', list: from((o) => o.shoes, (l) => l.shoeKind || 'shoe', []), get: (l) => l.shoeKind || 'shoe', set: (l, v) => with_(l, { shoeKind: v === 'shoe' ? '' : v }) }); plain('shoes', 'Color', 'dye', D); put({ key: 'worn', name: 'Worn out', kind: 'slide', get: (l) => l.worn || 0, set: (l, v) => with_(l, { worn: v || undefined }) });
  // extras
  page = PAGES[4]; const dyed = (key: keyof Look, name: string, of: keyof Look) => plain(key, name, 'dye', D, { on: (l) => !!l[of] });
  plain('hat', 'Hat', 'pick', ['', ...from(kinds((o) => o.hat), (l) => l.hat, Object.keys(HATS))], { set: (l, v) => with_(l, { hat: v, hatCol: v ? l.hatCol || D[Math.floor(D.length / 2)] : '' }) }); dyed('hatCol', 'Color', 'hat'); dyed('hatTrim', 'Band of the hat', 'hat'); plain('specs', 'Glasses', 'pick', ['', ...from(kinds((o) => o.specs), (l) => l.specs, Object.keys(SPECS))]); dyed('specCol', 'Color', 'specs'); plain('mask', 'Mask', 'pick', ['', ...from(kinds((o) => o.mask), (l) => l.mask, Object.keys(MASKS))]); dyed('maskCol', 'Color', 'mask');
  plain('neck', 'Round the neck', 'pick', ['', ...from(kinds((o) => o.neck), (l) => l.neck, Object.keys(NECKS))]); dyed('neckCol', 'Color', 'neck'); plain('gloves', 'Gloves', 'dye', ['', ...D]);
  put({ key: 'packKind', name: 'Bag', kind: 'pick', list: ['', 'satchel', ...from(kinds((o) => o.pack), (l) => l.packKind, [])], get: (l) => (l.pack ? l.packKind || 'rucksack' : l.bag ? 'satchel' : ''), set: (l, v) => { const c = l.pack || l.bag || '#6a4a30'; return with_(l, { pack: v && v !== 'satchel' ? c : '', packKind: v && v !== 'satchel' ? v : '', bag: v === 'satchel' ? c : '' }); } }); put({ key: 'packCol', name: 'Color', kind: 'dye', list: D, get: (l) => l.pack || l.bag || '', set: (l, v) => with_(l, l.pack ? { pack: v } : { bag: v }), on: (l) => !!(l.pack || l.bag) });
  if (O.some((o) => o.cape) || S.some((l) => l.cape)) plain('cape', 'Cloak', 'dye', ['', ...D]); const gear = uniq([...O.flatMap((o) => o.gear?.[1] || []), ...S.flatMap((l) => (l.gear || []).map((g) => g.split(':')[0]))]);
  for (const n of [0, 1, 2]) put({ key: 'gear' + n, name: n ? 'And' : 'Worn on the body', kind: 'pick', list: ['', ...gear], get: (l) => l.gear?.[n]?.split(':')[0] || '', set: (l, v) => { const g = [...(l.gear || [])]; g[n] = v; const u = uniq(g.filter(Boolean)); return with_(l, { gear: u.length ? u : undefined }); }, on: (l) => !n || (l.gear?.length || 0) >= n });
  if (W.palettes.light) plain('glow', 'Light', 'dye', ['', ...W.palettes.light]); return L;
}
/** The next one of a list, or a step on the slide. d is -1 or 1 */
export function turnField(f: Field, L: Look, d: number): Look { const v = f.get(L); if (f.kind === 'slide') return f.set(L, Math.round(clamp(v + d * f.step, f.min, f.max) * 100) / 100); let i = f.list.indexOf(v); if (i < 0 && f.kind === 'dye' && v) i = f.list.reduce((b, c, n) => (c && (!f.list[b] || far(c, v) < far(f.list[b], v)) ? n : b), 0); return f.set(L, f.list[(i + d + f.list.length) % f.list.length]); }
/** Somebody new, or only one page of somebody new on the same person */
export function shuffle(L: Look, W: Wardrobe, seed: number, F: Field[], page?: string, who: Partial<Who> = {}): Look { const n = make({ ...who, seed, ...(page && page !== 'Body' && !who.body ? { body: (L.fig?.bust || 0) > .1 ? 'f' : 'm' } : {}), age: page && page !== 'Body' ? L.fig?.age : who.age }, W); if (!page) return n; let o = L; for (const f of F) if (f.page === page) o = f.set(o, f.get(n)); return o; }
export type { Dye };
