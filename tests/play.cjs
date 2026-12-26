// What every file in tests/play shares: a started page, ok(), keys, and a clean end. Fails on any error the game logs.
const { open } = require('./browser.cjs');
exports.play = async (test) => {
  let bad = 0, b; const ok = (c, what) => { console.log((c ? 'ok   ' : 'FAIL ') + what); if (!c) bad++; };
  try {
    b = await open(); await b.ev('window.nodraw = window.skipScenes = window.noDrama = true;0'); // cutscenes are skipped and the director rests. A test that wants to see one sets skipScenes or noDrama = false
    /** hold a key (KeyboardEvent.code, Mouse0, Mouse2) for some frames */ const key = (code, frames = 3) => b.ev(([c, n]) => { inp.pad = false; inp.keys.add(c); step(n); inp.keys.delete(c); step(2); }, [code, frames]);
    await test({ ...b, ok, key }); const errs = await b.ev(() => window.g?.errs || {}); ok(!Object.keys(errs).length, 'no module failed ' + JSON.stringify(errs)); ok(!b.log.length, 'nothing in the console ' + b.log.slice(0, 6).join('\n'));
  } catch (e) { bad++; console.log('FAIL ' + (e.stack || e).slice(0, 1500), b?.log?.slice(0, 5).join('\n') || ''); }
  await b?.browser.close(); process.exit(bad ? 1 : 0);
};
