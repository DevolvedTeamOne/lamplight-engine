// A save with something missing: from an older version, from before a module was there, or damaged. Every part of it is taken away in turn.
const { play } = require('../play.cjs');
play(async ({ ev, ok }) => {
  const cars = await ev(() => { api.newGame(); step(30); window.saved = () => JSON.parse(JSON.stringify({ ...g.serialize(), map: land.N, at: Date.now() })); const good = saved(), bad = saved(), X = good.p.x + 9, here = () => g.veh.fleet().filter((v) => v.x === X && v.model === 'wagon' && v.hp > 0 && v.uid).length; bad.mods.vehicles.fleet.push(null, { model: 'gone', x: X, y: 1 }, { model: 'wagon' }, { model: 'wagon', x: X, y: good.p.y }); const r = [api.take(JSON.stringify(bad))]; step(5); r.push(here()); r.push(api.take(JSON.stringify(good))); step(5); r.push(here()); api.newGame(); step(3); return r; });
  ok(cars.join('|') === '|1||0', 'a car that cannot be brought back is left out, what another one lacks is put in, and the games after it open ' + cars.join('|'));
  const part = (from, of) => ev(([from, of]) => {
    if (!from) { const p = g.player; for (const [i, k] of ['foodcan', 'scrap'].entries()) g.items[k] = 3 + i; g.veh.enter(g.veh.spawn('wagon', p.x + 3, p.y, 0, true)); step(20); g.veh.leave(); window.whole = saved(); }
    const paths = [], out = []; for (const k in whole) if (!['p', 'map', 'mods', 'game'].includes(k)) paths.push([k]); for (const k in whole.p) if (!['x', 'y'].includes(k)) paths.push(['p', k]); for (const m in whole.mods) { paths.push(['mods', m]); if (whole.mods[m] && typeof whole.mods[m] === 'object' && !Array.isArray(whole.mods[m])) for (const k of Object.keys(whole.mods[m]).slice(0, 24)) paths.push(['mods', m, k]); }
    for (let i = from; i < paths.length; i += of) { const s = JSON.parse(JSON.stringify(whole)), path = paths[i]; let o = s; for (const k of path.slice(0, -1)) o = o[k]; delete o[path.at(-1)]; let e = ''; try { e = api.take(JSON.stringify(s)); step(3); JSON.stringify(g.serialize()); } catch (x) { e = String(x); } const errs = Object.keys(g.errs); if (errs.length) { e += ' ' + errs.map((k) => k + ' ' + g.errs[k]); for (const k of errs) delete g.errs[k]; } if (e) out.push(path.join('.') + ': ' + e.slice(0, 160)); }
    return [Math.ceil((paths.length - from) / of), out];
  }, [from, of]);
  let n = 0; const wrong = []; for (let i = 0; i < 6; i++) { const [k, out] = await part(i, 6); n += k; wrong.push(...out); }
  ok(n > 120 && !wrong.length, `a game opens and goes on with any one of ${n} parts of its save missing ` + wrong.join('\n     '));
});
