// The player that never gets bored. Runs inside the page, knows only g, api, ui, inp and land, and writes down what goes wrong.
// tools/playtest.cjs puts it into the game and calls botRun(frames) until the time is up. Everything random comes from the seed, so a run can be repeated.
window.botStart = (opt) => {
  const land = window.land || g.world.land || g.world.county, foes = () => g.foes || g.dead || []; // the second names are those of the first game made with this engine
  const DT = 1 / 30, HZ = 30, now = () => performance.now(), hyp = Math.hypot; let s = (opt.seed * 7919 + 1) % 2147483647; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)];
  const R = (window.botReport = { seed: opt.seed, frames: 0, problems: {}, places: {}, slow: [], modules: {}, screens: {}, events: {}, used: {}, pressed: 0, travelled: 0, kills: 0, deaths: 0, restarts: 0, saves: [], sizes: [], texts: 0 });
  /** One kind of problem, with where and when it happened first and how often. */
  const problem = (kind, what, more = {}) => { const k = kind + ': ' + what, p = window.g?.player; const e = (R.problems[k] ||= { kind, what, n: 0, frame: R.frames, day: g.day, hour: +g.hour.toFixed(1), x: Math.round(p?.x), y: Math.round(p?.y), screen: ui.screen?.id || null, ...more }); e.n++; return e.n === 1; };
  window.botProblem = problem; /** every player has their own taste */ const TASTE = [{ fight: 0.45, loot: 0.3, talk: 0.15 }, { fight: 0.1, loot: 0.7, talk: 0.2 }, { fight: 0.15, loot: 0.3, talk: 0.6 }, { fight: 0.8, loot: 0.2, talk: 0.05 }][opt.seed % 4]; ui.scale = 1;

  // ---------- watching ----------
  const own = {}; let clock = {};
  for (const m of g.mods) for (const f of ['update', 'draw', 'hud', 'interact']) if (typeof m[f] === 'function' && !m[f].bot) { const was = m[f], w = (own[m.id] ||= { ms: 0, worst: 0 }); m[f] = function (...a) { const t = now(); try { return was.apply(this, a); } finally { const d = now() - t; w.ms += d; clock[m.id] = (clock[m.id] || 0) + d; } }; m[f].bot = true; }
  // text the player would see: broken values, and lines that run off a screen
  const C = CanvasRenderingContext2D.prototype, write = C.fillText, image = C.drawImage, BROKEN = /undefined|\bNaN\b|\[object|\?\?\w|\bnull\b|Infinity/; let W = 0, H = 0;
  C.fillText = function (t, ...a) { t = String(t); R.texts++; if (BROKEN.test(t)) problem('text', JSON.stringify(t.slice(0, 80))); this.canvas.said = (this.canvas.said || '') + t; return write.call(this, t, ...a); };
  C.drawImage = function (i, x, y, ...a) { if (i.said && this.canvas.board && ui.screen && !ui.screen.live && !a.length && (x + i.width > W + 4 || x < -3 || y + i.height * 0.7 > H + 2 || y < -3) && i.said.trim()) problem('text off the screen', ui.screen.id + ' ' + JSON.stringify(i.said.slice(0, 60)), { at: [Math.round(x), Math.round(y)] }); return image.call(this, i, x, y, ...a); };
  const board = document.createElement('canvas'); board.board = true; const look = () => { W = board.width = 640; H = board.height = 360; try { ui.draw(board.getContext('2d'), W, H, ui.t); } catch (e) { problem('crash', 'drawing ' + (ui.screen?.id || 'the game screen') + ': ' + e.message, { stack: String(e.stack).slice(0, 500) }); } };
  let last = null; const listen = () => { if (g.bus === last) return; last = g.bus; const emit = g.bus.emit; g.bus.emit = function (e, p) { R.events[e] = (R.events[e] || 0) + 1; if (e === 'playerDown') R.deaths++; return emit.call(this, e, p); }; };

  // ---------- getting about ----------
  const p = () => g.player, keys = new Set(), hold = (k) => { inp.keys.add(k); keys.add(k); }, let_ = () => { for (const k of keys) inp.keys.delete(k); keys.clear(); }, tap = (k) => { inp.pad = false; inp.taps.add(k); R.pressed++; };
  const toward = (x, y) => { for (const k of ['KeyW', 'KeyA', 'KeyS', 'KeyD']) { inp.keys.delete(k); keys.delete(k); } const dx = x - p().x, dy = y - p().y, d = hyp(dx, dy) || 1, sx = (dx - dy) / d * 0.7071, sy = (dx + dy) / d * 0.7071; if (sx > 0.38) hold('KeyD'); if (sx < -0.38) hold('KeyA'); if (sy > 0.38) hold('KeyS'); if (sy < -0.38) hold('KeyW'); };
  const aim = (x, y) => { const q = ui.scr(x, y, 1); inp.pad = false; inp.mx = q[0]; inp.my = q[1]; };
  const settle = () => { g.world.focus(p().x, p().y, true); for (let i = 0; i < 400 && g.world.queue.length; i++) g.world.pump(4); };
  const spots = []; for (const l of land.landmarks) spots.push({ x: l.x, y: l.y, name: l.name || l.tag }); { const w = land.N * 64; for (let i = 0; i < 40; i++) { const x = (0.08 + rnd() * 0.84) * w, y = (0.08 + rnd() * 0.84) * w, d = land.districtAt(x, y); if (d) spots.push({ x, y, name: d.name || d.id || 'district' }); } }
  let hops = 0, tour = [], place = 'start', placeAt = 0, quiet = 0; const hop = (to) => { if (!tour.length) tour = spots.slice().sort(() => rnd() - 0.5); const q = to || tour.pop(), f = g.world.slide(q.x, q.y, 0.35); let_(); p().x = f.x; p().y = f.y; settle(); const out = g.world.slide(p().x, p().y, 0.35); p().x = out.x; p().y = out.y; place = q.name; placeAt = R.frames; quiet = 20; target = null; still = 0; if (R.frames) { g.hour += 1.7; if (++hops % 4 === 0 && g.stage < 3) g.setStage?.(g.stage + 1); } }; // hours pass and the game gets harder, so a short run sees day, night and crowds

  // ---------- deciding ----------
  let target = null, path = null, until = 0, still = 0, ox = 0, oy = 0, escape = 0, tried = 0, inside = 0, screenId = '', menuing = 0, drive = 0, turn = 0, was = '', busy = 0; const seen = new Map();
  /** in a menu: wander, choose, and in the end insist on leaving */
  function menus() {
    const id = ui.screen.id; R.screens[id] = (R.screens[id] || 0) + 1; let_(); if (id !== screenId) { screenId = id; inside = 0; } inside++; if (inside % 9 === 2 || inside < 3) look(); menuing++; if (inside % 4) return;
    if (menuing < 30 * HZ && inside < 12 * HZ || rnd() < 0.5) tap(pick(['ArrowDown', 'ArrowDown', 'ArrowUp', 'ArrowRight', 'ArrowLeft', 'Enter', 'Enter', 'KeyX', 'KeyY', 'KeyV', 'KeyZ', 'Digit1', rnd() < inside / 200 ? 'Escape' : 'Enter'])); else tap(inside % 8 ? 'Escape' : 'Enter');
    if (inside > 90 * HZ) { problem('no way out', 'the screen ' + id + ' stays open whatever is pressed'); ui.closeAll(); ui.screen = null; inside = 0; }
  }
  function driving() { if (!drive) { drive = R.frames + (5 + rnd() * 12) * HZ; turn = 0; } if (R.frames > drive) { let_(); if (R.frames % 6 === 0) tap('KeyE'); if (R.frames > drive + 12 * HZ) { problem('no way out', 'cannot get out of ' + (p().vehicle?.name || 'a vehicle')); g.veh?.leave?.(p().vehicle); hop(); drive = 0; } return; } if (R.frames > turn) { let_(); hold(rnd() < 0.85 ? 'KeyW' : 'KeyS'); if (rnd() < 0.6) hold(pick(['KeyA', 'KeyD'])); turn = R.frames + 10 + rnd() * 50; } }
  function onFoot() {
    const P = p(); drive = 0; if (P.down) { let_(); return; }
    // pushed against something for a while: try every direction before calling it a trap
    if (escape) { const a = tried * 0.785; toward(P.x + Math.cos(a) * 5, P.y + Math.sin(a) * 5); if (hyp(P.x - ox, P.y - oy) > 1.2) { escape = 0; still = 0; target = null; } else if (R.frames > escape) { if (++tried > 16) { if (g.near(P.x, P.y, 2.5).length || P.grab) { escape = 0; still = 0; return; } const near = g.world.props.filter((q) => hyp(q.x - P.x, q.y - P.y) < 2).map((q) => q.k).slice(0, 5); problem('stuck', place + ', no direction leads out', { near }); escape = 0; hop(); return; } if (tried % 4 === 0) tap(pick(['KeyE', 'Space', 'Mouse0'])); escape = R.frames + 12; } return; }
    const foe = g.near(P.x, P.y, 9).filter((d) => g.world.ray(P.x, P.y, d.x, d.y)).sort((a, b) => hyp(a.x - P.x, a.y - P.y) - hyp(b.x - P.x, b.y - P.y))[0]; if (P.hp < P.hpMax * 0.45 && R.frames % 60 === 0) tap('KeyH');
    if (foe && busy < 20 * HZ) { busy++; const d = hyp(foe.x - P.x, foe.y - P.y); aim(foe.x, foe.y); if (d > 1.3) toward(foe.x, foe.y); else let_(); if (R.frames % 9 === 0 && (d < 2.2 || rnd() < 0.3)) tap('Mouse0'); if (rnd() < 0.01) tap(pick(['Space', 'KeyQ', 'KeyR', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'KeyG'])); still = 0; return; } if (!foe) busy = Math.max(0, busy - 3);
    if (g.act && R.frames % 8 === 0) { const k = g.act.label + Math.round(g.act.x) + ',' + Math.round(g.act.y), n = seen.get(k) || 0; if (n < 3) { seen.set(k, n + 1); if (seen.size > 4000) seen.clear(); const l = g.act.label.replace(/\d+/g, '#'); R.used[l] = (R.used[l] || 0) + 1; tap('KeyE'); return; } }
    if (rnd() < 0.004) tap(pick(['KeyI', 'KeyM', 'Tab', 'KeyJ', 'Escape', 'KeyF', 'KeyC', 'ControlLeft', 'AltLeft', 'KeyG', 'KeyR', 'KeyQ', 'Space']));
    if (!target || R.frames > until || hyp(target.x - P.x, target.y - P.y) < 1.2) {
      const war = rnd() < TASTE.fight && foes().filter((d) => !d.dead && hyp(d.x - P.x, d.y - P.y) < 45).sort((a, b) => hyp(a.x - P.x, a.y - P.y) - hyp(b.x - P.x, b.y - P.y))[0], near = rnd() < TASTE.loot && g.world.props.filter((q) => hyp(q.x - P.x, q.y - P.y) < 24 && !g.looted.has(g.key(q))), man = rnd() < TASTE.talk && g.people.filter((o) => !o.dead && !o.hostile && !o.fi && hyp(o.x - P.x, o.y - P.y) < 40);
      const goal = ui.goalAt && rnd() < 0.4 && hyp(ui.goalAt.x - P.x, ui.goalAt.y - P.y) < 60 && ui.goalAt; const t = goal || war || (man && man.length && pick(man)) || (near && near.length && pick(near)) || { x: P.x + (rnd() - 0.5) * 50, y: P.y + (rnd() - 0.5) * 50 }; target = { x: t.x, y: t.y }; until = R.frames + (6 + rnd() * 9) * HZ; path = g.world.path(P.x, P.y, t.x, t.y);
    }
    let q = target; while (path?.length && hyp(path[0].x - P.x, path[0].y - P.y) < 0.5) path.shift(); if (path?.length) q = path[0]; toward(q.x, q.y); if (rnd() < 0.3) aim(q.x, q.y); if (rnd() < 0.02) (keys.has('ShiftLeft') ? (inp.keys.delete('ShiftLeft'), keys.delete('ShiftLeft')) : hold('ShiftLeft'));
    if (P.anim.k === 'search' || P.anim.k === 'heal' || P.grab) { still = 0; return; } if (still++ === 0) { ox = P.x; oy = P.y; } else if (hyp(P.x - ox, P.y - oy) > 0.6) still = 0; else if (still > 45) { tried = 0; escape = R.frames + 12; ox = P.x; oy = P.y; }
  }

  // ---------- checking ----------
  const bad = (o) => !Number.isFinite(o.x + o.y + o.hp); const LISTS = { foes: () => foes(), people: () => g.people, animals: () => g.animals, bodies: () => g.bodies, drops: () => g.drops, fires: () => g.fx.fires, clouds: () => g.fx.clouds };
  function check() {
    const P = p(), edge = land.N * 64; if (bad(P)) { problem('broken number', 'the player: ' + [P.x, P.y, P.hp]); P.hp = P.hpMax = 100; hop(land.start); } if (P.x < 0 || P.y < 0 || P.x > edge || P.y > edge) { problem('left the map', place); hop(); }
    for (const k of ['foes', 'people', 'animals']) for (const o of [].concat(LISTS[k]() || [])) if (bad(o)) { problem('broken number', k + ' ' + (o.pid || o.kind || o.name || '') + ': ' + [o.x, o.y, o.hp]); o.dead = true; } for (const k in g.items) if (!Number.isFinite(g.items[k]) || g.items[k] < 0) { problem('broken number', 'item ' + k + ': ' + g.items[k]); g.items[k] = 0; }
    for (const k in g.errs) if (g.errs[k]) { problem('crash', 'module ' + k); }
  }
  /** Saves, loads, and compares. What is not the same afterwards is something the player loses or gains by loading. */
  function reload() {
    const flat = (o, at, out) => { if (o && typeof o === 'object') { for (const k in o) flat(o[k], at ? at + '.' + k : k, out); } else out[at] = typeof o === 'number' ? Math.round(o * 1000) / 1000 : o; return out; }, name = (k) => k.replace(/\.\d+(?=\.|$)/g, '.#').replace(/\.-?\d+[_,]-?\d+/g, '.#');
    const text = JSON.stringify(g.serialize()), a = flat(JSON.parse(text), '', {}); g.save(); if (!api.load()) { problem('save', 'a save made here does not load'); api.newGame(); return; } listen(); const b = flat(JSON.parse(JSON.stringify(g.serialize())), '', {}), skip = /^(t|map)$|^settings/, lost = new Set();
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (a[k] !== b[k] && !skip.test(k)) lost.add(name(k)); for (const k of [...lost].slice(0, 12)) problem('save', k + ' changes by saving and loading'); R.saves.push([R.frames, text.length]); still = escape = 0; target = null; quiet = 20;
  }
  function measure(ms) {
    const at = (R.places[place] ||= { n: 0, ms: 0, worst: 0, foes: 0, times: new Array(60).fill(0) }); at.n++; at.ms += ms; at.worst = Math.max(at.worst, ms); at.foes = Math.max(at.foes, foes().length); at.times[Math.min(59, Math.floor(ms))]++;
    for (const id in clock) own[id].worst = Math.max(own[id].worst, clock[id]); if (ms > 12) { R.slow.push({ frame: R.frames, ms: +ms.toFixed(1), place, foes: foes().length, people: g.people.length, screen: ui.screen?.id || null, modules: Object.fromEntries(Object.entries(clock).filter(([, v]) => v > 1).map(([k, v]) => [k, +v.toFixed(1)])) }); R.slow.sort((a, b) => b.ms - a.ms); R.slow.length = Math.min(R.slow.length, 12); }
  }

  api.newGame(); listen(); if (opt.setup) (0, eval)(opt.setup); let kills = 0, due = false; settle(); quiet = 30;
  /** Plays on for some frames. Returns the report so far. */
  window.botRun = (frames) => {
    for (let i = 0; i < frames; i++) {
      if (!g.started) { let_(); R.restarts++; if (!(rnd() < 0.7 && api.load())) api.newGame(); listen(); quiet = 20; } inp.poll && (inp.pad = false);
      try { if (ui.screen) menus(); else { inside = menuing = 0; screenId = ''; if (p().vehicle && p().vehicle.kind !== 'swim') driving(); else onFoot(); /* whoever swims gets out by swimming */ } } catch (e) { problem('bot', e.message, { stack: String(e.stack).slice(0, 400) }); target = null; }
      if (!ui.screen && !p().down && R.frames - placeAt > opt.stay * HZ) { if (p().vehicle) drive = Math.min(drive || 1, R.frames); else hop(); }
      const P = p(), x = P.x, y = P.y, live = !ui.screen; clock = {}; const T = now(); try { step(1, DT); } catch (e) { problem('crash', 'the frame: ' + e.message, { stack: String(e.stack).slice(0, 600) }); } const ms = now() - T;
      R.frames++; if (quiet > 0) quiet--; else if (live && g.started) { measure(ms); const d = hyp(p().x - x, p().y - y); if (d < 3) R.travelled += d; }
      if (R.frames % 15 === 0) check(); if (R.frames % 90 === 0) look(); if (R.frames % (20 * HZ) === 0) { const e = {}; for (const k in LISTS) e[k] = LISTS[k]()?.length || 0; R.sizes.push({ frame: R.frames, heap: Math.round((performance.memory?.usedJSHeapSize || 0) / 1e5) / 10, save: JSON.stringify(g.serialize()).length, ...e }); }
      if (g.kills > kills) R.kills += g.kills - kills; kills = g.kills; if (R.frames % (opt.reload * HZ) === 0) due = true; if (due && !ui.screen && !p().vehicle && !p().down) { due = false; reload(); }
    }
    R.modules = Object.fromEntries(Object.entries(own).map(([k, v]) => [k, { avg: +(v.ms / R.frames).toFixed(3), worst: +v.worst.toFixed(1) }])); return R;
  };
};
