// What a broken house does next: wires spark, pipes spray, glass crunches, and people run from a roof that gives way.
const { play } = require('../play.cjs');
play(async ({ ev, ok, shot }) => {
  await ev(() => {
    api.newGame(); step(20); g.flags.noFoes = g.flags.noHorde = g.flags.safe = 1; g.hour = 12; g.weather.rain = 0; g.power = true; const w = g.world; window.H = w.buildings.get(7907); window.log = [];
    for (const k of ['live', 'spill', 'broke', 'giving', 'collapse', 'noise']) g.bus.on(k, (e) => log.push({ k, ...e, tiles: 0, b: 0, who: 0 })); window.of = (k) => log.filter((e) => e.k === k);
    const play_ = g.sound.play.bind(g.sound); window.heard = []; g.sound.play = (n, o) => { heard.push(n); play_(n, o); };
    /** the house in the open as an empty box of bricks, whole again, and nobody around */
    window.site = (breaking = { falls: false }, ext = 'brick') => {
      g.falls.reset(); w.rise(895, 990, 930, 1035); window.H = w.buildings.get(7907); // the map is laid out anew, and the house with it
      g.breaking = breaking; g.foes = []; g.people = []; g.animals = []; g.fx.fires = []; H.ext = ext; g.wreck.reset(); g.player.hp = 100; g.player.down = false; g.player.crouch = false;
      for (let y = 995; y < 1032; y++) for (let x = 900; x < 926; x++) { w.cols[w.idx(x, y)] = null; for (const d of ['n', 'w']) { const a = w.building(x, y) === H, b = w.building(x - (d === 'w'), y - (d === 'n')) === H, want = a !== b ? 1 : 0; if (w.edge(x, y, d) !== want || w.scar(x, y, d)) w.setEdge(x, y, d, want); } }
      w.props = w.props.filter((p) => !(p.x > 898 && p.x < 928 && p.y > 993 && p.y < 1034)); for (const k in w.marks) delete w.marks[k]; step(40); log.length = heard.length = 0;
    };
    window.at = (x, y, a = 0) => { Object.assign(g.player, { x, y, a, vx: 0, vy: 0 }); step(2); };
    /** every outer piece of a building on the level in use */ window.shell = (b) => { const o = []; for (let y = b.y; y <= b.y + b.h; y++) for (let x = b.x; x <= b.x + b.w; x++) for (const d of ['n', 'w']) { const s = w.building(x, y) === b, t = w.building(x - (d === 'w'), y - (d === 'n')) === b; if (s !== t && w.edge(x, y, d) === 1) o.push({ x, y, d }); } return o; };
    window.wreck = (b, by = 'tree') => { const L = shell(b); for (const p of L) g.wreck.hit(p, 1e6, by); return L.length; };
    window.person = (x, y, o = {}) => Object.assign(g.spawnPerson({ pid: 'l' + Math.random(), x, y, look: { ...g.player.look }, mode: 'stand', ...o }), { mode: 'stand', ...o });
  });
  const j = JSON.stringify;

  // ---- wires
  const wires = await ev(() => {
    at(914, 1004); site(); const n = wreck(H); step(1); const on = of('live'), ids = on.map((e) => e.id); let sparks = 0, lit = 0, near = 0; for (let i = 0; i < 600; i++) { const a = g.fx.ps.length; step(1); sparks += g.fx.ps.length > a; near = Math.max(near, g.after.near.length); lit += g.fx.lights.some((l) => l.c[2] === 1 && l.c[0] === 0.62); }
    const crackle = heard.filter((h) => h === 'fire.hit').length, e = on[0], still = of('live').length; site(); wreck(H); step(1); const same = of('live').filter((e) => e.on).map((e) => e.id).join() === ids.join();
    return { n, on: ids.length, uniq: new Set(ids).size, all: on.every((e) => e.on && e.lv === 0 && typeof e.x === 'number'), still, id: e.id, sparks, lit, near, crackle, same };
  });
  ok(wires.on >= 2 && wires.on < wires.n * 0.45 && wires.uniq === wires.on && wires.all && wires.still === wires.on, 'some broken walls have a live wire, and each is told of once ' + j(wires));
  ok(wires.same, 'always the same walls'); ok(wires.sparks > 20 && wires.lit > 10 && wires.lit < 400 && wires.crackle > 3 && wires.near <= 4, 'they spark, flicker and crackle, a few at a time');
  const ends = await ev(() => {
    const w = g.world, off = () => of('live').filter((e) => !e.on).length; const [a] = g.after.wires, n = g.after.wires.length; w.setEdge(a.p.x, a.p.y, a.p.d, 1); step(40); const mended = off(); g.wreck.hit(a.p, 1e6, 'tree'); step(1); const again = of('live').filter((e) => e.on && e.id === a.id).length;
    g.power = false; step(40); const dark = off(), left = g.after.wires.length; site(); wreck(H); step(5); const none = of('live').length; g.power = true; site(); wreck(H); step(1); const m = g.after.wires.length; for (const q of g.after.wires) q.end = g.t; step(40); return { n, mended, again, dark, left, none, m, old: off() };
  });
  ok(ends.mended === 1 && ends.again === 2, 'a mended wall is safe, and may be broken again ' + j(ends)); ok(ends.dark === ends.n + 1 && !ends.left && !ends.none, 'without power they are dead'); ok(ends.m > 0 && ends.old === ends.m, 'and in the end they die on their own');

  // ---- pipes
  const pipe = await ev(() => {
    let p = null; for (const ext of ['brick', 'concrete']) { site({ falls: false }, ext); wreck(H); step(1); if (g.after.pipes.length) break; } const n = g.after.pipes.length; if (!n) return { n }; [p] = g.after.pipes; const inside = g.world.building(p.lx, p.ly) === H; at(p.lx + p.nx * 2, p.ly + p.ny * 2); g.after.pipes = [p]; log.length = 0; let ps = 0;
    step(60); const sec = of('spill').length, e = of('spill')[0]; ps = g.fx.ps.length; const loop = g.after.hum; step(60 * 30); const wet = g.world.marksNear(p.lx, p.ly, 2).filter((m) => m.k === 'puddle').length; step(60 * 14); const done = of('spill').length; step(120);
    return { n, inside, sec, what: e.what, lv: e.lv, litres: Math.round(of('spill').reduce((s, q) => s + q.n, 0)), ps, wet, loop, hum: g.after.hum, over: !g.after.pipes.length && of('spill').length === done };
  });
  ok(pipe.n >= 1 && pipe.inside && pipe.what === 'water' && pipe.sec >= 3 && pipe.sec <= 5 && pipe.ps > 5, 'a burst pipe sprays into the room ' + j(pipe)); ok(pipe.litres > 50 && pipe.litres < 90 && pipe.over && pipe.loop && !pipe.hum, 'for about 40 seconds'); ok(pipe.wet >= 2, 'and leaves a puddle');

  // ---- the house comes down, and other levels
  const down = await ev(() => { at(905, 1020); site({}); wreck(H); step(1); const on = g.after.wires.length; step(200); const L = [...g.after.wires, ...g.after.pipes]; return { on, off: of('live').filter((e) => !e.on).length, left: g.after.wires.length, buried: L.filter((q) => g.world.fallen(...q.in) === 0).length, fell: of('collapse').length }; }); // beside the stairs the ground floor keeps its cover
  ok(down.fell && down.off > 0 && !down.buried && down.off + down.left === down.on, 'where the house came down there is neither ' + j(down));
  const levels = await ev(() => {
    const w = g.world, r = {}; site(); for (const l of [1, -1]) { let hit = null; for (const b of w.buildings.values()) { if (hit) break; if (!w.layers.has(l)) break; hit = w.at(l, () => { const L = shell(b); if (L.length < 12) return null; log.length = 0; for (const p of L) g.wreck.hit(p, 1e6, 'tree'); return { b, p: L[0] }; }); if (hit) { step(1); if (!of('live').length) hit = null; } } if (!hit) { r[l] = null; continue; }
      const on = of('live'), a = g.after.wires.find((q) => q.lv === l); g.goLevel(l, a.x + a.nx * 1.5, a.y + a.ny * 1.5); step(40); let lit = 0; for (let i = 0; i < 600; i++) { step(1); lit += g.fx.lights.some((q) => q.c[0] === 0.62); } r[l] = { lv: on.every((e) => e.lv === l && e.id.endsWith('@' + l)), lit }; g.goLevel(0, 914, 1015); step(2); } return r;
  });
  ok(levels[1]?.lv && levels[1].lit > 0, 'it works upstairs ' + j(levels)); ok(levels[-1] === null || (levels[-1].lv && levels[-1].lit > 0), 'and in cellars');

  // ---- glass
  const glass = await ev(() => {
    const w = g.world, r = {}; const walk = (x, crouch) => { g.player.crouch = crouch; at(x, 1008.2); step(40); g.player.crouch = crouch; log.length = heard.length = 0; inp.pad = false; /* over the place and on, whatever the camera makes of the keys */ for (let i = 0; i < 90; i++) { const p = g.player; g.player.crouch = crouch; const v = crouch ? 1.55 : 2.75; p.vx = p.vy = 0; p.y += v / 60; p.ph += v / 60 * (crouch ? 3.6 : 2.75); step(1); } return { r: Math.max(0, ...of('noise').filter((e) => e.src === 'step').map((e) => e.r)), n: heard.filter((h) => h === 'step.glass').length }; };
    site(); w.setEdge(914, 1010, 'n', 2); g.wreck.hit({ x: 914, y: 1010, d: 'n' }, 4, 'claw'); step(2); r.edge = w.edge(914, 1010, 'n'); r.mark = w.marksNear(914.5, 1010.5, 1.2).filter((m) => m.k === 'brokenglass').length;
    // the player's own steps are told by `step`
    const m = w.marksNear(914.5, 1010.5, 1.2)[0]; at(m.x, m.y + 0.1); step(40); const tread = (o, x = m.x, y = m.y) => { log.length = heard.length = 0; g.bus.emit('step', { mat: 'planks', x, y, run: false, crouch: false, ...o }); return { r: Math.max(0, ...of('noise').map((e) => e.r)), n: heard.length }; };
    r.walk = tread({}); r.sneak = tread({ crouch: true }); r.run = tread({ run: true }); r.beside = tread({}, m.x + 3); g.breaking.life = false; r.off = tread({}); delete g.breaking.life;
    // others: a person, a foe and a guard who hears the foe
    const cross = (o) => { heard.length = 0; o.stag = 0; for (let i = 0; i < 40; i++) { o.x = m.x; o.y = m.y; o.ph += 0.3; g.after.others(); } return heard.filter((h) => h === 'step.glass').length; };
    const o = person(m.x, m.y); r.person = cross(o); g.people = []; const guard = g.spawnFighter({ pid: 'guard', side: 'range', kit: 'club', x: m.x, y: m.y + 4, a: 1.57, look: { ...g.player.look } }); const d = g.spawnFoe(m.x, m.y, { rank: 'common', affix: [], lvl: 1 }); r.foe = cross(d); r.guard = guard.m; g.foes = []; g.people = []; return r;
  });
  ok(glass.edge === 3 && glass.mark === 1 && glass.walk.n === 1 && glass.walk.r > 7 && !glass.beside.n && !glass.off.n, 'broken glass crunches, only where it lies ' + j(glass)); ok(glass.sneak.r > 1 && glass.sneak.r < glass.walk.r / 2 && glass.run.r > glass.walk.r * 1.5, 'softly when sneaking, loudly when running'); ok(glass.person > 2 && glass.foe > 2 && glass.guard !== 'idle', 'others are heard on it too, and a guard looks up');

  // ---- a roof that gives way
  const flee = await ev(() => {
    const run = (life) => { at(905, 1025); site(life ? {} : { life: false }, 'siding'); for (let x = 908; x < 920; x++) g.wreck.hit({ x, y: 1010, d: 'n' }, 1e6, 'tree'); const T = g.falls.reach(H, 0), under = []; for (let i = 0; i < 24; i++) { const [x, y] = T[Math.floor(i / 24 * T.length)]; under.push(person(x + 0.5, y + 0.5)); } step(150); const r = { well: under.filter((o) => !o.dead && o.hp > 89).length, hurt: under.filter((o) => o.dead || o.hp <= 89).length, fell: of('collapse').length, calls: heard.filter((h) => h === 'man.run').length }; step(60 * 12); r.modes = [...new Set(under.map((o) => o.mode))].join(); return r; };
    return { with: run(true), without: run(false) };
  });
  ok(flee.with.fell && flee.without.fell && flee.with.well >= 8 && flee.with.hurt >= 1 && !flee.without.well, 'most people run from under a falling roof, some do not make it ' + j(flee)); ok(flee.with.calls >= 1 && flee.with.calls <= 6 && !/flee/.test(flee.with.modes), 'they cry out, and calm down later');

  // ---- a loud bang
  const bang = await ev(() => {
    at(890, 1030); site(); const near = person(914.5, 1011.7), far = person(914.5, 1021, { a: 1.57 }), gone = person(914.5, 1045), dog = { id: 9e6, kind: 'dog', x: 919, y: 1016, z: 0, lv: 0, a: 0, r: 0.3, hp: 20, vx: 0, vy: 0, ph: 0, amp: 0, atk: 0, mad: 0, flee: 0, flash: 0, sndT: 99, t: 0 }; g.animals.push(dog); step(2); const s0 = g.after.shocks, y0 = near.y; for (let x = 908; x < 920; x++) g.wreck.hit({ x, y: 1010, d: 'n' }, 1e6, 'blast'); const n = of('broke').length; step(2); const arms = !!far.pose, bolt = dog.flee > 1; let ran = 0; for (let i = 0; i < 100; i++) { step(1); ran = Math.max(ran, Math.hypot(near.x - 914.5, near.y - y0)); } const turned = Math.sin(far.a) < -0.7, pose = !!far.pose; step(60 * 14);
    return { n, shocks: g.after.shocks - s0, arms, pose, ran: +ran.toFixed(1), turned, back: +Math.hypot(near.x - 914.5, near.y - y0).toFixed(1), mode: near.mode, look: far.noLook || false, gone: gone.mode + !!gone.pose, bolt, moved: g.after.moved.length };
  });
  ok(bang.n > 10 && bang.shocks === 1, 'many pieces at once are one fright ' + j(bang)); ok(bang.bolt && bang.ran > 2 && bang.back < 1 && bang.mode === 'stand', 'who stands close runs, and comes back'); ok(bang.arms && !bang.pose && bang.turned && !bang.look && bang.gone === 'standfalse' && !bang.moved, 'who stands further off ducks and stares, and who is far away does neither');

  // ---- cars under a roof
  const cars = await ev(() => { const run = (life) => { at(905, 1025); site({ life }, 'siding'); const a = g.veh.spawn('wagon', 914, 1006, 0, false), b = g.veh.spawn('wagon', 914, 1016, 0, false), h = a.hp; wreck(H); step(200); const r = [Math.round(h - a.hp), Math.round(h - b.hp)]; g.veh.remove(a); g.veh.remove(b); return r; }; return [run(undefined), run(false)]; });
  ok(cars[0][0] > 30 && !cars[0][1] && !cars[1][0], 'a parked car is dented by the roof over it ' + j(cars));

  // ---- saves, cost, and games without any of it
  const save = await ev(() => { at(914, 1004); site(); wreck(H); step(5); const d = JSON.parse(JSON.stringify(g.serialize())), n = g.after.wires.length; log.length = 0; g.restore(d, true); step(60); return { n, left: g.after.wires.length + g.after.pipes.length, said: of('live').length, scars: g.world.scarsIn(28, 31).length, errs: Object.keys(g.errs).length }; }); ok(save.n && !save.left && !save.said && save.scars && !save.errs, 'a loaded game keeps the holes, quietly ' + j(save));
  const ms = await ev(() => { at(914, 1004); const t = (n) => { const s = performance.now(); for (let i = 0; i < n; i++) { g.fx.lights = []; g.fx.ps.length = 0; g.after.update(1 / 60); } return +((performance.now() - s) / n).toFixed(4); }; site(); const quiet = t(4000); wreck(H); return { quiet, busy: t(1200) }; }); ok(ms.quiet < 0.05 && ms.busy < 0.5, 'it costs next to nothing, in milliseconds a frame ' + j(ms));
  const off = await ev(() => { const r = []; for (const B of [null, { life: false, falls: false }]) { at(905, 1025); site({ falls: false }); g.breaking = B; const s = g.after.shocks, o = person(914.5, 1012), dice = rng.s; if (B) wreck(H, 'blast'); else { for (const p of shell(H)) g.world.setScar(p.x, p.y, p.d, 1 | 3 << 4); for (const p of shell(H)) g.bus.emit('broke', { what: 'edge', x: p.x, y: p.y, lv: 0, piece: p, building: H.id, stuff: 'brick', by: 'blast', who: null, a: 0, stage: 3 }); g.bus.emit('collapse', { b: H, lv: 0, x: 914, y: 1008, n: 40, tiles: [] }); g.bus.emit('giving', { b: H, lv: 0, tiles: [[914, 1012, 0]] }); g.after.update(1 / 60); r.push(rng.s === dice); } step(90); r.push([of('live').length, of('spill').length, g.after.shocks - s, o.mode, !!o.pose, g.after.had.size].join()); } g.breaking = { falls: false }; site(); wreck(H); step(1); const n = of('live').length; g.breaking.life = false; step(1); r.push(n > 0 && of('live').filter((e) => !e.on).length === n); g.breaking = {}; return r; });
  ok(off[0] && off[1] === '0,0,0,stand,false,0' && off[2] === off[1], 'where nothing breaks, or the game does not want it, nothing happens ' + j(off)); ok(off[3], 'and it can be switched off while wires are live');
});
