// Brings the people, guards, foes, animals and notes of a map to life. They are spots on the map (tags: person, guard, foe, animal, note), so a game made with the editor needs no code for them.
import type { Game, Look, Module } from '../../src/api';
import { ANIMALS, foeLook, townsperson } from '../../game/data';
import { camp, spawnFighter } from '../../src/humans';
import { beast, human } from '../../src/rig';
import { Rng, hash, yawFrame } from '../../src/util';
import { drawVehicle } from '../vehicles/models';
import { VEHICLES } from '../vehicles/data';
import type { MapDoc, SpotDoc } from '../towns/types';

export interface PersonData { name: string; /** said one after the other when the player talks to them */ lines: string[]; /** picks a look; `look` wins over it */ seed: number; look?: Look; a?: number }
export interface GuardData { side: string; kit: 'club' | 'blade' | 'pistol' | 'shotgun' | 'rifle' | 'fire' | 'bomb'; /** 1 to 3 */ tough?: number; walks?: boolean; seed: number; a?: number }
export interface FoeData { n: number; rank?: 'common' | 'marked' | 'grim' | 'named'; affix?: string; /** what a grim or named one is called, picked by chance when left out */ name?: string }
export interface AnimalData { kind: string; n: number }
export interface NoteData { text: string }
const FAR = 70, seedOf = (s: SpotDoc) => s.data?.seed ?? Math.floor(hash(Math.round(s.x * 4), Math.round(s.y * 4), 77) * 9999);
export const lookOf = (s: SpotDoc): Look => s.data?.look || { ...townsperson(new Rng((seedOf(s) % 9973) / 9973)), ...(s.tag === 'guard' ? { topKind: 'vest', harness: '#2c3038' } : {}) } as Look;
/** the model of a spot that is a vehicle, or null */
export const carOf = (tag: string) => (tag.startsWith('car.') && tag.slice(4) in VEHICLES ? tag.slice(4) : null);
const pid = (s: SpotDoc) => `map.${s.tag}.${Math.round(s.x * 4)}_${Math.round(s.y * 4)}`;

/** `map` is asked for again all the time, so an editor may change it. Give a game's own file as () => doc. */
export function life(map: () => MapDoc): Module & { /** true while a map is edited: everybody stands still in place, drawn from the map */ still: boolean; hide: SpotDoc | null } {
  /** done: who is dead for good, by the spot and a number. here: the foes and animals that stand in the world now. They are not in a save, so whoever is missing and not dead comes back */
  let done: Record<string, 1> = {}, said: Record<string, number> = {}, t = 0; const here = new Map<string, any>(); let G: Game | null = null;
  const count = (g: Game) => { const all = new Set<any>(); (g as any).floors.each(() => { for (const l of [g.foes, g.animals]) for (const o of l) all.add(o); }); for (const [k, o] of here) if (o.dead) { done[k] = 1; here.delete(k); } else if (!all.has(o)) here.delete(k); };
  const mod = {
    id: 'maplife', still: false, hide: null as SpotDoc | null,
    save: () => { if (G) count(G); return { done, said }; }, load(d: any) { done = d?.done || {}; said = d?.said || {}; t = 0; here.clear(); },
    init(g: Game) { G = g; here.clear(); },
    update(g: Game, dt: number) {
      if (mod.still || (t -= dt) > 0) return; t = 0.4; count(g); const p = g.player;
      for (const s of map().spots) {
        if (Math.abs(s.x - p.x) > FAR || Math.abs(s.y - p.y) > FAR) continue; const id = pid(s), d = s.data || {}, lv = (s as any).lv || 0;
        if (s.tag === 'person') { if (!g.person(id) && !done[id]) { g.world.at(lv, () => g.spawnPerson({ pid: id, x: s.x, y: s.y, a: d.a ?? 0.8, look: lookOf(s), lv } as any)); g.marks[id] = 'plain'; } }
        else if (s.tag === 'guard') { const side = d.side || 'guards', c = 'map.' + side + '.' + Math.floor(s.x / 64) + '_' + Math.floor(s.y / 64); if (g.person(id) || g.flags.fgone?.[id]) continue; if (!g.camps.has(c)) camp(g as any, { id: c, side, name: side, x: s.x, y: s.y, r: 30, lvl: 1 }); const R = 7; spawnFighter(g as any, { pid: id, side, camp: c, hostile: true, kit: d.kit || 'club', tough: d.tough || 1, x: s.x, y: s.y, look: lookOf(s), lv, ...(d.walks ? { job: 'patrol', route: [{ x: s.x - R, y: s.y }, { x: s.x + R, y: s.y }, { x: s.x + R, y: s.y + R }, { x: s.x - R, y: s.y + R }] } : { post: { x: s.x, y: s.y, a: d.a ?? 0.8 } }) }); }
        else if (s.tag === 'foe' || s.tag === 'animal') {
          if (done[id]) continue; // a save from before 1.5 knows only the whole group
          for (let i = 0; i < (d.n || 1); i++) {
            const k = id + '#' + i; if (done[k] || here.has(k)) continue; const a = i * 2.4, r = Math.sqrt(i) * 1.1, q = g.world.at(lv, () => g.world.slide(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 0.35)), rank = d.rank || 'common';
            here.set(k, s.tag === 'foe' ? g.spawnFoe(q.x, q.y, { rank, affix: d.affix ? [d.affix] : [], lv, keep: true, ...(d.name && (rank === 'grim' || rank === 'named') ? { name: d.name } : {}) } as any) : g.spawnAnimal(ANIMALS[d.kind] ? d.kind : 'dog', q.x, q.y, { hx: s.x, hy: s.y, lv }));
          }
        }
      }
      for (const o of g.people) if (o.dead && o.pid.startsWith('map.person')) done[o.pid] = 1;
    },
    interact(g: Game) {
      const p = g.player, out: ReturnType<NonNullable<Module['interact']>> = []; if (mod.still) return out;
      for (const s of map().spots) { if (Math.abs(s.x - p.x) > 12 || Math.abs(s.y - p.y) > 12 || ((s as any).lv || 0) !== g.world.level) continue;
        if (s.tag === 'note') out.push({ x: s.x, y: s.y, r: 1.6, label: 'Read', go: () => g.ui.toast(s.data?.text || 'Nothing on it.') });
        if (s.tag === 'person') { const o = g.person(pid(s)), L: string[] = s.data?.lines?.filter(Boolean) || []; if (o && !o.dead && L.length) out.push({ x: o.x, y: o.y, r: 1.8, label: 'Talk to ' + (s.data.name || 'them'), go: () => { const n = said[o.pid] || 0; said[o.pid] = n + 1; const line = L[n % L.length]; o.say = { text: line, t: 2.5 + line.length * 0.06 }; g.bus.emit('mapTalk', { name: s.data.name, line }); } }); } }
      return out;
    },
    draw(g: Game) {
      const P = g.fx.parts, w = g.world as any, near = (s: SpotDoc) => Math.abs(s.x - w.wx - 80) < 80 && Math.abs(s.y - w.wy - 80) < 80 && ((s as any).lv || 0) === w.level;
      if (mod.still) for (const s of map().spots) { if (!near(s)) continue; const car = carOf(s.tag), d = s.data || {}; P.reset(); P.indoor = g.world.indoor(s.x, s.y) ? 1 : 0;
        if (car) drawVehicle(P, yawFrame(s.x, s.y, 0, d.a || 0), { model: car as any, col: (seedOf(s) % 97) | 0, parts: [], mud: 0, seed: seedOf(s), lights: false, wrecked: false } as any);
        else if (s.tag === 'person' || s.tag === 'guard') human(P, yawFrame(s.x, s.y, 0, d.a ?? 0.8), lookOf(s), { ph: 0, amp: 0 });
        else if (s.tag === 'animal') for (let i = 0; i < Math.min(8, d.n || 1); i++) { const a = i * 2.4, r = Math.sqrt(i) * 1.1; beast(P, yawFrame(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 0, i), ANIMALS[d.kind] ? d.kind : 'dog', { ph: 0, amp: 0 } as any); }
        else if (s.tag === 'foe') for (let i = 0; i < Math.min(20, d.n || 1); i++) { const a = i * 2.4, r = Math.sqrt(i) * 1.1; human(P, yawFrame(s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, 0, i), foeLook(new Rng(hash(i, seedOf(s))), d.affix ? [d.affix] : []), { ph: 0, amp: 0 }); } P.reset(); }
      for (const s of map().spots) if (s.tag === 'note' && near(s)) { P.reset(); P.box(yawFrame(s.x, s.y, 0, 0.5), 0, 0, 0.9, 0.1, 0.1, 0.9, '#5d412c'); P.box(yawFrame(s.x, s.y, 0, 0.785), 0.05, 0, 1.2, 0.05, 0.6, 0.45, '#e8dcc0', 0.15); P.reset(); }
    },
  };
  return mod;
}
