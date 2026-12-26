// The stress scenes. Plain JavaScript that runs inside the built game, so the same file measures any version of the engine:
// headless through tools/bench.cjs, and on a real graphics card as part of dist/bench.html.
// Every scene plays in one big town made of the game's own cells, with fixed dice, so two runs do the same work.
(() => {
  const N = 256, C = 64, MID = N / 2, HOT = 48;
  /** the same dice every time */
  const dice = (seed) => { let s = seed >>> 0; Math.random = () => { s = (s + 0x6d2b79f5) >>> 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; rng.s = seed; };

  // ---------- a town of N x N cells, all of them built up ----------
  function bigTown() {
    if (land.big) return; const make = land.genCell.bind(land), n0 = land.N, full = [], seen = new Set();
    for (const m of [land.start, ...land.landmarks]) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const ci = Math.floor(m.x / C) + i, cj = Math.floor(m.y / C) + j, k = ci + ',' + cj; if (ci < 0 || cj < 0 || ci >= n0 || cj >= n0 || seen.has(k)) continue; seen.add(k); const c = make(ci, cj); if (c.buildings.length && c.buildings.every((b) => b.x >= ci * C && b.y >= cj * C && b.x + b.w <= ci * C + C && b.y + b.h <= cj * C + C)) full.push([ci, cj, c.buildings.length * 40 + c.props.length]); }
    full.sort((a, b) => b[2] - a[2]); full.length = Math.min(full.length, 8); const home = [MID, MID], from = { ...land.start };
    const [hi, hj] = [Math.floor(from.x / C), Math.floor(from.y / C)];
    land.big = true; land.N = N; land.start = { x: home[0] * C + from.x % C, y: home[1] * C + from.y % C }; land.home = { x: home[0] * C + land.home.x % C, y: home[1] * C + land.home.y % C }; land.landmarks = land.landmarks.map((m) => ({ ...m, x: MID * C + m.x % C, y: MID * C + m.y % C }));
    land.districtAt = (x, y) => (x < 0 || y < 0 || x >= N * C || y >= N * C ? null : land.districts[0]);
    land.genCell = (ci, cj) => {
      const [ti, tj] = ci === home[0] && cj === home[1] ? [hi, hj] : full[(ci * 7 + cj * 13 + ((ci * cj) & 3)) % full.length], c = make(ti, tj); c.ci = ci; c.cj = cj; c.foes = 80; c.spots = c.spots.filter((s) => s.tag.startsWith('car.'));
      c.buildings = c.buildings.map((b, i) => ({ ...b, id: (cj * N + ci) * 16 + i + 1, x: b.x + (ci - ti) * C, y: b.y + (cj - tj) * C })); return c;
    };
  }

  // ---------- what a frame costs ----------
  const now = () => performance.now(), T = {}, NUM = {}; let real = false;
  const clock = (o, name, k) => { const f = o[name]; if (!f || f.timed) return; const t = function (...a) { const s = now(); try { return f.apply(this, a); } finally { T[k] = (T[k] || 0) + now() - s; } }; t.timed = 1; o[name] = t; };
  /** counts what goes to the card. Without a real card the drawing itself is left out, or a software one would drown everything else. */
  function tap() {
    const gl = gfx.gl; if (gl.tapped) return; gl.tapped = true; NUM.live = 0; NUM.textures = 0; const add = (k, n) => { NUM[k] = (NUM[k] || 0) + n; };
    const over = (name, f, skip) => { const o = gl[name].bind(gl); gl[name] = (...a) => { f?.(...a); return skip && !real ? undefined : o(...a); }; };
    over('drawArrays', (m, a, n) => { add('draws', 1); add('tris', n / 3); }, 1); over('drawElements', (m, n) => { add('draws', 1); add('tris', n / 3); }, 1); over('drawArraysInstanced', (m, a, n, k) => { add('draws', 1); add('tris', n * k / 3); add('parts', k); }, 1); over('drawElementsInstanced', (m, n, t, o, k) => { add('draws', 1); add('tris', n * k / 3); }, 1);
    for (const f of ['clear', 'clearBufferfv', 'blitFramebuffer', 'generateMipmap']) over(f, null, 1);
    over('createBuffer', () => { NUM.live++; }); over('deleteBuffer', (b) => { if (b) NUM.live--; }); over('createTexture', () => { NUM.textures++; }); over('deleteTexture', (t) => { if (t) NUM.textures--; });
    const size = (a) => (a && a.byteLength) || 0; over('bufferData', (t, d, use, o, n) => add('upload', n ? n * (d.BYTES_PER_ELEMENT || 1) : size(d))); over('bufferSubData', (t, o, d, a, n) => add('upload', n ? n * (d.BYTES_PER_ELEMENT || 1) : size(d))); over('texSubImage2D', (...a) => add('upload', a.length > 8 && typeof a[4] === 'number' ? a[4] * a[5] * 4 : 0));
    const r = gfx.render.bind(gfx); gfx.render = (s, f) => { const p = s.polar; s.polar = (...a) => { add('rays', 1); return p(...a); }; NUM.lights = Math.max(NUM.lights || 0, s.lights.length); return r(s, f); };
    clock(gfx, 'render', 'render'); clock(ui, 'update', 'screen'); clock(ui, 'draw', 'screen'); clock(g.sound, 'update', 'sound'); if (g.atmos) clock(g.atmos, 'weather', 'weather');
  }
  const heap = () => { try { window.gc?.(); } catch { /* not offered */ } return performance.memory ? performance.memory.usedJSHeapSize / 1048576 : 0; };

  // ---------- helpers for the scenes ----------
  const P = () => g.player, at = (dx, dy, r = 0.3) => g.world.slide(P().x + dx, P().y + dy, r), key = (k, on) => { inp.pad = false; on ? inp.keys.add(k) : inp.keys.delete(k); };
  const go = (x, y) => { P().x = x; P().y = y; g.cam.x = x; g.cam.y = y; g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); };
  /** a new game in the big town: nobody about, noon, clear, full effects */
  function fresh(hour = 12, stage = 1) {
    window.skipScenes = true; /* or the opening film stops the game */ bigTown(); ui.closeAll?.(); api.newGame(); dice(7); clock(g, 'update', 'game'); clock(g.world, 'pump', 'pump'); tap(); g.settings.fx = 4; if ('force' in gfx) gfx.force = 4; g.settings.shake = 0; g.setStage(stage); g.flags.noFoes = true; g.flags.freezeClock = true; g.hour = hour; g.atmos?.front('clear', 9999); inp.keys.clear();
  }
  const ring = (n, r0, r1, f) => { for (let i = 0; i < n; i++) { const a = i * 2.399, q = r0 + (r1 - r0) * Math.sqrt((i + 0.5) / n), s = at(Math.cos(a) * q, Math.sin(a) * q); f(s.x, s.y, i); } };
  const well = () => { const p = P(); p.hp = p.hpMax; p.inv = 1; p.stam = p.stamMax; p.burn = p.chill = p.poison = p.grab = 0; if (ui.screen) ui.closeAll(); };
  const crowd = (n) => { ring(n, 4, 34, (x, y) => g.spawnFoe(x, y, { aware: 1, st: 'chase', keep: true })); for (const d of g.foes) { d.lastX = P().x; d.lastY = P().y; d.lastT = g.t; } };
  /** n things to smash in rows of their own, x metres to the right. Nothing in a build that is older than modules/loose */
  const lot = (n, x) => { if (!window.things) return; const K = ['crate', 'box', 'chair', 'barrel', 'bottle', 'tyre', 'bin', 'vase', 'keg', 'cone'], w = Math.ceil(Math.sqrt(n)); for (let i = 0; i < n; i++) things.spawn(K[i % 10], P().x + x + ((i % w) - w / 2) * 0.85, P().y + 1.5 + (Math.floor(i / w) - w / 2) * 0.85); };
  const walk = (i) => { if (i % 60 === 0) { const k = ['KeyW', 'KeyD', 'KeyS', 'KeyA'][(i / 60) % 4]; for (const q of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) key(q, q === k); } };

  /** Fills the save as a very long game would: everything looted, marked, opened and killed for a hundred evenings. */
  function longGame() {
    const w = g.world, r = (n) => Math.floor(rng.r(0, n)); for (let i = 0; i < 2400; i++) { const L = (w.marks[(i % 60) + ',' + ((i / 60) | 0)] = []); for (let k = 0; k < 60; k++) L.push(r(8), r(512), r(512), 5 + r(20), r(125)); }
    for (let i = 0; i < 20000; i++) g.looted.add('shelf' + r(65536) + '_' + i); for (let i = 0; i < 3000; i++) { const c = r(N) + ',' + r(N); g.slain[c] = Array.from({ length: 60 }, (_, k) => k); (w.edits[c] ||= {})[r(4096)] = 5; } for (let i = 0; i < 4000; i++) w.gone['crate' + r(65536) + '_' + i] = 1;
    for (let i = 0; i < 120; i++) P().bag.push(makeWeapon(rng, {})); return g;
  }

  /** frames: how many are measured. each(i) runs before every one of them. once() is a scene that measures itself and gives its own numbers. */
  const scenes = [
    { id: 'street', name: 'Quiet street at noon', what: 'the usual cost, to compare the rest with', frames: 300, setup() { fresh(12); }, each: walk },
    { id: 'night', name: 'Town at night, on the move', what: 'every lamp, sign and window lit, with a torch', frames: 300, setup() { fresh(23, 1); P().flash = true; go(land.start.x + C * 2, land.start.y + 22); }, each: walk },
    { id: 'lamps', name: '200 lamps, 60 moving lights', what: 'more light than the card is given at once; every one of them stops at walls', frames: 300, setup() { fresh(23, 1); ring(200, 2, 30, (x, y, i) => g.world.lights.push({ x, y, z: 2.4, r: 6, c: [1, 0.7, 0.4], i: 1, kind: 'fire', bid: 0, key: 'bench' + i })); }, each(i) { walk(i); for (let k = 0; k < 60; k++) { const a = k * 2.4 + i * 0.01, q = 3 + k * 0.35; g.fx.light({ x: P().x + Math.cos(a) * q, y: P().y + Math.sin(a) * q, z: 1.4, r: 5, c: [0.5, 0.8, 1], i: 0.8 }); } } },
    { id: 'crowd', name: 'Crowd of 230', what: 'as many as the engine sends out by itself, all of them chasing', frames: 240, setup() { fresh(20); crowd(230); }, each: well },
    { id: 'horde', name: 'Horde of 600', what: 'far more than any game has asked for so far', frames: 180, setup() { fresh(20); crowd(600); }, each: well },
    { id: 'battle', name: 'Battle of 60 gunmen', what: 'two sides shooting at each other from cover, in the dark', frames: 300, setup() { fresh(22); (g.flags.feuds ||= {})['blue|red'] = 1; ring(60, 6, 24, (x, y, i) => g.spawnFighter({ pid: 'b' + i, side: i & 1 ? 'red' : 'blue', kit: ['pistol', 'rifle', 'shotgun'][i % 3], x, y, look: P().look })); }, each(i) { well(); if (i % 30 === 0) for (const o of g.people) if (o.fi && !o.dead) { o.hp = o.hpMax; o.yield = false; } } },
    { id: 'fire', name: 'Storm, 40 fires and blasts', what: 'rain, wind, smoke, lightning and something blowing up twice a second', frames: 300, setup() { fresh(21); g.atmos?.front('storm', 9999); ring(40, 4, 16, (x, y) => g.fx.fire(x, y, 1.6, 999, 1, 'world')); ring(25, 4, 14, (x, y) => g.spawnFoe(x, y, { keep: true })); }, each(i) { well(); if (i % 30 === 0) { const s = at(rng.r(-12, 12), rng.r(-12, 12)); g.blast(s.x, s.y, 3, 40); } } },
    { id: 'drive', name: 'Fast car through town', what: 'the map streams in at 30 metres a second. The worst frame is the one you feel', frames: 900, setup() { fresh(20); go((MID - 20) * C + 10, MID * C + 1.2); g.veh?.enter(g.veh.spawn('muscle', P().x, P().y, 0, true)); this.x = P().x; }, each(i) { const p = P(); well(); const x = this.x + i * 0.5; p.x = x; p.y = MID * C + 1.2; if (p.vehicle) { p.vehicle.x = p.x; p.vehicle.y = p.y; p.vehicle.a = 0; p.vehicle.speed = 30; p.vehicle.vx = 30; p.vehicle.vy = 0; p.vehicle.fuel = 1; /* the car itself, which the player goes along with */ const v = g.veh?.fleet?.().find((q) => q.uid === p.vehicle.uid); if (v) { v.x = x; v.y = p.y; v.a = 0; v.fuel = 1; } } } },
    { id: 'stock', name: 'Streets at their fullest', what: 'cells with 80 each, sent out and taken back while running', frames: 420, setup() { fresh(23, 3); g.flags.noFoes = false; }, each(i) { well(); walk(i); } },
    { id: 'all', name: 'Everything at once', what: 'a stormy night with 120 foes, 24 gunmen, fires, blasts, traffic and the people of the town', frames: 300, setup() { fresh(21); (g.flags.feuds ||= {})['blue|red'] = 1; g.atmos?.front('storm', 9999); P().flash = true; crowd(120); ring(24, 8, 26, (x, y, i) => g.spawnFighter({ pid: 'b' + i, side: i & 1 ? 'red' : 'blue', kit: ['pistol', 'rifle', 'shotgun'][i % 3], x, y, look: P().look })); ring(20, 5, 18, (x, y) => g.fx.fire(x, y, 1.6, 999, 1, 'world')); }, each(i) { well(); walk(i); if (i % 30 === 0) { const s = at(rng.r(-14, 14), rng.r(-14, 14)); g.blast(s.x, s.y, 3, 40); for (const o of g.people) if (o.fi && !o.dead) { o.hp = o.hpMax; o.yield = false; } } } },
    { id: 'levels', name: 'Upstairs, with company', what: 'five levels loaded, 30 on each of three', frames: 240, setup() { fresh(22); for (const l of [0, 1, -1]) g.floors.on(l, () => ring(30, 4, 14, (x, y) => g.spawnFoe(x, y, { aware: 1, st: 'chase', keep: true, lv: l }))); g.goLevel(1, land.home.x, land.home.y); }, each: well },
    { id: 'smash', name: '200 loose things, a blast a second', what: 'crates, barrels, bottles and tyres thrown about, breaking, and coming to rest', frames: 300, setup() { fresh(12); lot(200, 9); }, each(i) { well(); if (i % 60 === 0) { const a = i * 0.04; g.blast(P().x + 9 + Math.cos(a) * 3, P().y + Math.sin(a) * 3, 3, 60, { foe: 1 }); } } }, // not the player's doing, or an officer stops the game
    { id: 'rest', name: '1,000 loose things at rest', once() {
      fresh(12); if (!window.things) return { things: 0 }; for (const k of ['update', 'draw']) clock(things, k, 'loose'); let ran = 0, cars = 0; const f = things.update; things.update = function (...a) { ran++; return f.apply(this, a); }; step(600); const mid = () => { const F = []; T.loose = ran = cars = 0; for (let i = 0; i < 300; i++) { well(); const t = now(); step(1); F.push(now() - t); for (const v of g.veh?.fleet() || []) if (Math.abs(v.x - P().x) < 80 && Math.abs(v.y - P().y) < 80) cars++; } return [q(F, 0.5), T.loose / 300]; }, empty = mid(); lot(1000, 0); step(120); while (g.world.queue.length) step(1); step(30); const full = mid(); things.update = f;
      return { 'frames.run': ran, cars: cars / 300, 'frame.before.ms': empty[0], 'frame.after.ms': full[0], 'module.before.ms': empty[1], 'module.after.ms': full[1], things: things.things.size, moving: [...things.things.values()].filter((t) => !t.b.rest).length };
    } },
    { id: 'old', name: 'Street in a very old save', what: '3,000 cells cleared, 20,000 things looted, 28,000 marks', frames: 300, setup() { fresh(12); longGame(); }, each(i) { walk(i); if (i % 10 === 0) { const a = i * 0.7; g.world.mark('scorch', P().x + Math.cos(a) * i, P().y + Math.sin(a) * i, 1); } } },
    { id: 'save', name: 'Saving and loading that game', once() {
      fresh(12); longGame(); let t0 = now(); g.save(); const first = now() - t0; let save = 0; for (let k = 0; k < 5; k++) { for (let i = 0; i < 20; i++) g.world.mark('scorch', P().x + i * 3, P().y + k * 5, 1); step(2); t0 = now(); g.save(); save = Math.max(save, now() - t0); } const size = JSON.stringify(g.serialize()).length / 1048576, t1 = now(); for (let i = 0; i < 5; i++) api.hasSave(); const look = (now() - t1) / 5, t2 = now(); const ok = api.load(), load = now() - t2; clock(g, 'update', 'game'); clock(g.world, 'pump', 'pump'); api.quit(); step(3); const t3 = now(); step(30); const title = (now() - t3) / 30; api.erase();
      return { ok: ok ? 1 : 0, 'save.mb': size, 'save.first.ms': first, 'save.ms': save, 'load.ms': load, 'look.ms': look, 'title.ms': title };
    } },
    { id: 'again', name: 'New game, twelve times', once() {
      fresh(12); step(40); api.newGame(); step(42); const b0 = NUM.live, x0 = NUM.textures, h0 = heap(); let slow = 0; for (let i = 0; i < 12; i++) { const t = now(); api.newGame(); step(2); slow = Math.max(slow, now() - t); step(40); } return { 'again.ms': slow, 'left.buffers': (NUM.live - b0) / 12, 'left.textures': (NUM.textures - x0) / 12, 'left.mb': (heap() - h0) / 12 };
    } },
    { id: 'hours', name: 'Four hours in one sitting', once() {
      fresh(12, 2); g.flags.noFoes = g.flags.freezeClock = false; const h = [], ms = [], sizes = []; let live = 0;
      for (let k = 0; k < 6; k++) { for (let q = 0; q < 8; q++) { const a = k * 8 + q; go((MID - 24 + a) * C + 31, (MID + ((a * 5) % 9)) * C + 57); step(20, 0.05); for (const d of [...g.foes].slice(0, 40)) g.hurt(d, 9999, { kind: 'gun', from: P() }); for (let i = 0; i < 6; i++) { const s = at(rng.r(-9, 9), rng.r(-9, 9)); g.blast(s.x, s.y, 2.5, 60); } for (let i = 0; i < 30; i++) g.looted.add('k' + a + '_' + i); well(); step(40, 0.05); } h.push(heap()); const t = now(); step(60); ms.push((now() - t) / 60); sizes.push(JSON.stringify(g.serialize()).length / 1024); live = NUM.live; }
      return { 'heap.start': h[0], 'heap.end': h[5], 'frame.start': ms[0], 'frame.end': ms[5], 'save.grows.kb': (sizes[5] - sizes[0]) / 5, buffers: live, drops: g.drops.length, cells: g.world.cells.size };
    } },
  ];

  /** a fixed piece of work, to compare numbers from two computers */
  function yardstick() { let best = 1e9; for (let k = 0; k < 5; k++) { const t = now(), m = new Map(); let s = 0; for (let i = 0; i < 60000; i++) { const o = { x: i % 97, y: Math.sin(i) }; m.set('k' + (i % 5000), o); s += Math.hypot(o.x, o.y) + m.size; } best = Math.min(best, now() - t + (s < 0 ? 1 : 0)); } return best; }

  const q = (L, k) => { const s = [...L].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * k))] : 0; };
  /** one scene by hand, as fast as it goes: for the command line */
  function run(id, frames = 0) {
    const s = scenes.find((v) => v.id === id); if (s.once) return { id, name: s.name, own: s.once() };
    s.setup(); step(HOT); const n = frames || s.frames, F = []; for (const k in T) T[k] = 0; for (const k of ['draws', 'tris', 'parts', 'upload', 'rays', 'lights']) NUM[k] = 0; const h0 = heap();
    for (let i = 0; i < n; i++) { s.each?.(i); const t = now(); step(1); F.push(now() - t); }
    const split = {}; let sum = 0; for (const k in T) { split[k] = T[k] / n; sum += split[k]; } const avg = F.reduce((a, b) => a + b, 0) / n; split.compose = Math.max(0, avg - sum);
    const r = { id, name: s.name, n, avg, mid: q(F, 0.5), p95: q(F, 0.95), worst: q(F, 1), split, foes: g.foes.length, people: g.people.length, heap: heap(), grew: heap() - h0 }; for (const k of ['draws', 'tris', 'parts', 'upload', 'rays']) r[k] = NUM[k] / n; r.lights = NUM.lights; inp.keys.clear(); return r;
  }
  window.bench = { scenes, run, yardstick, q, warm: HOT, T, NUM, real(v) { real = v; }, clean() { inp.keys.clear(); } };
})();
