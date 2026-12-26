// Reads the source and the content and lists what leads nowhere: events nobody sends, items without a source or a use, props never placed.
import { ITEM, LOOT, BASES } from '../../game/data';
import { START } from '../../game/theme';
import { land } from '../../game/map';
import { PROPS } from '../../src/props';
declare const SOURCE: Record<string, string>;
const files = Object.entries(SOURCE), all = files.map(([, t]) => t).join('\n'), out: { kind: string; what: string }[] = [], note = (kind: string, what: string) => out.push({ kind, what });
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), count = (r: RegExp) => (all.match(r) || []).length;

const sent = new Set([...all.matchAll(/emit\(\s*['"`]([\w.]+)['"`]/g)].map((m) => m[1])); for (const m of all.matchAll(/ready\([\d.]+, '(\w+)'\)/g)) sent.add(m[1]);
// only listeners on the bus: canvas, node and window listeners have other names
for (const [f, t] of files) for (const m of t.matchAll(/bus\.on\(\s*['"`]([\w.]+)['"`]/g)) if (!sent.has(m[1])) note('event nobody sends', `${m[1]}, heard in ${f}`);

const loot = new Set<string>(); for (const k in LOOT) for (const r of LOOT[k].rows) loot.add(r[0]); const quoted = (k: string) => `['"\`]${esc(k)}['"\`]`;
for (const k in ITEM) {
  const found = loot.has(k) || (START.items as any)[k] || count(new RegExp(`give\\(${quoted(k)}, *[^-]`, 'g')) || count(new RegExp(`give ${esc(k)}\\b`, 'g')) || count(new RegExp(`\\b${esc(k)}: *\\d`, 'g'));
  const spent = count(new RegExp(`(has|give)\\(${quoted(k)}`, 'g')) || count(new RegExp(`items\\.${esc(k)}\\b|ammo: *${quoted(k)}|\\b${esc(k)}: *\\d|take ${esc(k)}\\b`, 'g'));
  if (!found) note('item without a source', k); if (!spent) note('item without a use', k);
}
for (const k in BASES) { const a = BASES[k].ammo; if (a && !ITEM[a]) note('weapon without ammunition', `${k} asks for ${a}`); }
const placed = new Set<string>(); let left = 700; for (let cj = 0; cj < land.N && left; cj += Math.max(1, Math.floor(land.N / 28))) for (let ci = 0; ci < land.N && left; ci += Math.max(1, Math.floor(land.N / 28))) { left--; for (const q of land.genCell(ci, cj).props) placed.add(q.k); }
const never = Object.keys(PROPS).filter((k) => !placed.has(k) && !count(new RegExp(quoted(k), 'g'))); if (never.length) note('prop never seen', never.join(', '));
console.log(JSON.stringify(out));
