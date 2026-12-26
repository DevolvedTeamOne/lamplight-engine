// Counts what the game does instead of timing it: how often every piece of code runs in a frame, and how long that piece is, by the file it comes from.
// The same build gives the same numbers on any computer, busy or not, so a slowdown shows as a number that grew and names the function.
// A million steps are about one millisecond on the cloud computers the engine is tested on. Used by `npm run bench -- --work` and by tests/play/budget.cjs.
const fs = require('fs'), path = require('path'), { playwright } = require('../../tests/browser.cjs'), SCENES = fs.readFileSync(path.join(__dirname, 'scenes.js'), 'utf8');
/** where a file's work is booked: a module of its own, or a part of the engine */
const partOf = (f) => (f.startsWith('modules/') ? f.split('/').slice(0, 2).join('/') : f.startsWith('src/') ? 'src/' + f.slice(4).replace(/\/.*|\.ts$/, '') : f.split('/')[0]);
/** The bundle names the file above each piece of code. Gives back a function from a place in the game's script to a file */
function filesOf(page) { const top = page.search(/^\s*\/\/ (src|modules|game|examples)\/\S+$/m), src = page.slice(page.lastIndexOf('>', page.lastIndexOf('<script', top) + 8) + 1), at = [], re = /^\s*\/\/ ((?:src|modules|game|examples|templates)\/\S+)$/gm; for (let m; (m = re.exec(src)); ) at.push([m.index, m[1]]); return (o) => { let a = 0, b = at.length; while (a < b) { const m = (a + b) >> 1; if (at[m][0] <= o) a = m + 1; else b = m; } return a ? at[a - 1][1] : 'page'; }; }

/** Which functions sit directly inside which: their code runs on its own account */
function nest(list) { const kids = new Map(), up = []; for (const [a, b] of list.sort((p, q) => p[0] - q[0] || q[1] - p[1])) { while (up.length && up[up.length - 1][1] <= a) up.pop(); if (up.length) { const k = up[up.length - 1][0]; kids.has(k) ? kids.get(k).push([a, b]) : kids.set(k, [[a, b]]); } up.push([a, b]); } return kids; }
/** Ten characters of code that ran once are one step. ranges: the function, then the blocks in it that ran more or less often, outer ones first */
function steps(ranges, kids) { const all = ranges.map((r) => ({ a: r.startOffset, b: r.endOffset, n: r.count, own: r.endOffset - r.startOffset })); const inmost = (a, b, not) => { let best = null; for (const r of all) if (r !== not && r.a <= a && r.b >= b && (!best || r.b - r.a <= best.b - best.a)) best = r; return best; };
  for (const r of all.slice(1)) { const o = inmost(r.a, r.b, r); if (o) o.own -= r.b - r.a; } for (const [a, b] of kids) { const o = inmost(a, b); if (o) o.own -= b - a; } let w = 0; for (const r of all) w += r.n * Math.max(0, r.own); return w / 10; }

/** Runs in the page. Sounds and music go by the clock of the sound card and by when a worker is done, and they roll the same dice as the world, so on another day other things would happen.
 * Here time only passes with frames, and whatever runs between two frames has dice of its own. */
const STEADY = `(() => { let f = 0, world = roll(9); const one = window.step, idle = (Math.random = roll(1)); performance.now = () => f * 1000 / 60;
  Object.defineProperty(BaseAudioContext.prototype, 'currentTime', { configurable: true, get: () => f / 60 }); window.mine = () => { if (Math.random !== idle) world = Math.random; else Math.random = world; };
  window.step = (n, dt) => { mine(); let r; for (let i = 0; i < n; i++) { f++; r = one(1, dt); } queueMicrotask(() => { if (Math.random !== idle) { world = Math.random; Math.random = idle; } }); return r; }; })()`;

/** Plays one scene of the benchmark and counts. frames: how many. each: count every frame alone, to find the worst one. Slow, about ten seconds */
exports.work = async (file, id, { frames = 60, each = false, /** frames before counting starts, until everybody has found their way */ settle = 0 } = {}) => {
  const browser = await playwright().chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-precise-memory-info', /* the fast compilers fold small functions into others and lose count of them */ '--js-flags=--no-turbofan --no-maglev --expose-gc --min-semi-space-size=64 --max-semi-space-size=128', '--autoplay-policy=no-user-gesture-required'] });
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }), cdp = await page.context().newCDPSession(page), src = fs.readFileSync(file, 'utf8'), fileAt = filesOf(src), /* as the browser writes it: with a drive letter, and without spaces */ url = require('url').pathToFileURL(file).href;
    // counting starts before the page loads: code that is already compiled for speed would not be counted
    await cdp.send('Profiler.enable'); await cdp.send('Profiler.startPreciseCoverage', { callCount: true, detailed: true }); await page.addInitScript(() => { window.manual = true; /* some modules roll once when they are made, like where the animals live */ window.roll = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647; Math.random = roll(7); });
    await page.goto(url); await page.waitForFunction('window.ready || window.err', null, { timeout: 90000 });
    const main = (await cdp.send('Profiler.takePreciseCoverage')).result.filter((v) => v.url === url).sort((a, b) => b.functions.length - a.functions.length)[0], kids = nest(main.functions.map((f) => [f.ranges[0].startOffset, f.ranges[0].endOffset])); await page.evaluate(SCENES); await page.evaluate(STEADY);
    await page.evaluate(([id, settle]) => { mine(); const s = (window.scene = bench.scenes.find((v) => v.id === id)); s.setup(); step(bench.warm); nodraw = true; step(settle); nodraw = false; step(2); for (const k in bench.NUM) if (k !== 'live' && k !== 'textures') bench.NUM[k] = 0; }, [id, settle]);
    const parts = {}, funcs = {}, per = [], names = new Map(); let all = 0, alloc = 0; await cdp.send('Profiler.takePreciseCoverage');
    const take = async () => { const { result } = await cdp.send('Profiler.takePreciseCoverage'); let sum = 0; for (const s of result) if (s.scriptId === main.scriptId) for (const f of s.functions) { if (!f.ranges.some((r) => r.count)) continue; const o = f.ranges[0].startOffset, n = steps(f.ranges, kids.get(o) || []); let w = names.get(o); if (!w) { const p = fileAt(o); names.set(o, (w = [partOf(p), `${f.functionName || '(no name)'}  ${p}`])); } parts[w[0]] = (parts[w[0]] || 0) + n; funcs[w[1]] = (funcs[w[1]] || 0) + n; sum += n; } all += sum; return sum; };
    const play = (from, n) => page.evaluate(([from, n]) => { gc(); const h = performance.memory.usedJSHeapSize; mine(); for (let i = from; i < from + n; i++) { const { x, y } = g.player; scene.each?.(i); step(1); bench.NUM.way = (bench.NUM.way || 0) + Math.hypot(g.player.x - x, g.player.y - y); if (g.cut || ui.screen) bench.NUM.held = (bench.NUM.held || 0) + 1; } return performance.memory.usedJSHeapSize - h; }, [from, n]);
    if (each) for (let i = 0; i < frames; i++) { alloc += await play(i, 1); per.push(await take()); } else { alloc = await play(0, frames); await take(); }
    const num = await page.evaluate(() => ({ ...bench.NUM })), errs = await page.evaluate(() => Object.keys(window.g?.errs || {})); const a = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v / frames]).sort((p, q) => q[1] - p[1]));
    return { id, frames, steps: all / frames, worst: per.length ? Math.max(...per) : 0, worstAt: per.length ? per.indexOf(Math.max(...per)) : -1, parts: a(parts), funcs: a(funcs), alloc: alloc / frames, draws: num.draws / frames, parts3d: (num.parts || 0) / frames, upload: (num.upload || 0) / frames, rays: (num.rays || 0) / frames, lights: num.lights, /** how many metres the player came, and in how many frames a film or a menu stopped the game */ way: num.way || 0, held: num.held || 0, errs };
  } finally { await browser.close(); }
};

/** the functions that make the difference between two results, biggest first */
exports.grown = (now, was, n = 6) => Object.entries(now).map(([k, v]) => [k, v, was?.[k] || 0]).sort((a, b) => b[1] - b[2] - (a[1] - a[2])).slice(0, n);
exports.k = (v) => Math.round(v / 1000).toLocaleString('en-US');
/** several scenes or builds side by side: counts do not mind company, times would */
exports.many = async (jobs, run, lanes = Math.max(1, Math.min(4, require('os').cpus().length - 1))) => { const out = [], left = jobs.map((j, i) => [j, i]); await Promise.all(Array.from({ length: lanes }, async () => { while (left.length) { const [j, i] = left.shift(); out[i] = await run(j); } })); return out; };
