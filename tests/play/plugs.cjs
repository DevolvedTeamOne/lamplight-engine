// Code that features plug into the surface programs (Gfx.plug). With functions that change nothing the picture stays the same to the byte, on every level, with and without water;
// with functions that do something it changes; taken out again it is the old picture; and code that does not compile leaves the game as it was. All pictures are of one frame that is kept, so nothing moves in between.
const { play } = require('../play.cjs');
play(async ({ ev, ok, page, log }) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await ev(() => {
    api.newGame(); g.flags.noFoes = g.flags.safe = g.flags.freezeClock = true;
    // things that only plugs look at: a coat (a layer below 0) on every shape, and marks that know how much is left of them
    const coats = { id: 'coats', draw() { const P = g.fx.parts, p = g.player; for (let k = 0; k < 4; k++) P.add(k, [.8, 0, 0, 0, .8, 0, 0, 0, .8, p.x + 1.2 * k - 1, p.y + 1.5, .8], '#c08040', 0, -(1 + 12345)); } };
    /** goes there and keeps the frame that is drawn */
    window.keep = (x, y, hour, weather) => {
      g.flags.weather = { rain: 0, fog: 0, snow: 0, storm: 0, wind: .5, ...weather }; g.hour = hour; const p = g.player; p.x = x; p.y = y; g.world.focus(x, y, true); while (g.world.queue.length) g.world.pump(4); g.cam.x = x; g.cam.y = y; step(40); if (!g.mods.includes(coats)) g.mods.push(coats);
      g.world.prints = { take: () => false, made() {}, lost() {}, left: () => .5 }; for (let i = 0; i < 12; i++) g.world.mark('scorch', x - 3 + i % 4 * 2, y - 2 + (i >> 2) * 2, 1.6, i);
      const real = gfx.render; let s; gfx.render = (S) => { if (!s) s = { ...S, parts: { n: [...S.parts.n], buf: S.parts.buf.map((b) => b.slice()) }, vision: S.vision.slice(), meshes: [...S.meshes], marks: [...S.marks || []], lights: S.lights.map((l) => ({ ...l })), atmos: null }; }; window.nodraw = false; step(1, 1e-4); step(1, 1e-4); window.nodraw = true; gfx.render = real; g.world.prints = null; window.kept = s; return [s.marks.length, pic(4, 4).on];
    };
    /** the kept frame on a level of light and of water, 0 for none: drawn a few times, because some of the light is worked out in turns */
    window.pic = (light, water) => {
      gfx.force = light; gfx.water.force = water; const err = []; for (let i = 0; i < 4; i++) { gfx.render({ ...kept, parts: { n: kept.parts.n, buf: kept.parts.buf.map((b) => b.slice()) }, ...(water ? {} : { water: null }) }); const e = gfx.gl.getError(); if (e) err.push(e); }
      const gl = gfx.gl, W = gfx.W + 2, H = gfx.H + 2, d = new Uint8Array(W * H * 4), f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, gfx.tex.fin, 0); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, d); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(f); return { d, err, on: gfx.water.on, level: gfx.level };
    };
    window.differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; };
    /** the four plugs: each has uniforms and a texture of its own, and `k` 0 changes nothing */
    window.k = { PATINA: 0, PRESS: 0, PELT: 0, WAVE: 0 }; window.asked = {}; const gl = gfx.gl, tex = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + 23); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 0, 0, 255])); gfx.nearest(gl.TEXTURE_2D);
    const bind = (def, unit) => (pass, u, G) => { const n = def + ' ' + pass; asked[n] = (asked[n] || 0) + 1; G.gl.uniform1f(u['k' + def], k[def]); G.bind(u, 't' + def, unit, tex); }, own = (def) => `uniform float k${def};uniform sampler2D t${def};float on${def}(){return k${def}*texture(t${def},vec2(.5)).r;}\n`;
    window.PLUGS = (low) => [
      { def: 'PATINA', low, bind: bind('PATINA', 21), staticFS: own('PATINA') + `vec3 patPiece(vec3 q,vec3 n,ivec4 m,out vec4 pc){pc=vec4(1);return q+vec3(onPATINA()*.5,0,0);}float patDepth(int l){return 1.+onPATINA();}
void patWear(inout vec3 col,inout float wet,inout vec3 n,vec3 t,vec3 p,vec3 q,vec3 geo,ivec4 m,vec4 pc){col=mix(col,vec3(1,0,0)*pc.x,onPATINA()*.5);}`, ground: own('PATINA') + `float patDepth(int l){return 1.+onPATINA();}void patTile(inout vec2 tq,int m,vec2 wp,bool ind,out vec4 pc){pc=vec4(1);tq+=onPATINA()*.3;}
void patGround(inout vec3 c,vec3 t,vec2 tq,vec2 wp,int m,bool ind,vec4 pc){c=mix(c,vec3(1,0,0)*pc.x,onPATINA()*.5);}float patPool(vec3 t,int m){return -onPATINA();}` },
      { def: 'PRESS', low, bind: bind('PRESS', 23), staticFS: own('PRESS') + 'bool pressMark(vec3 p,float left){return onPRESS()<.5||left<.4;}', ground: own('PRESS') + 'void press(vec2 p,vec2 wp,int m,vec3 t,float pud,inout vec3 c,inout float w,inout vec2 pn){float o=onPRESS();c*=1.-o*.5;w=max(w,o*.2);pn+=o*.3;}' },
      { def: 'PELT', low, bind: bind('PELT', 22), parts: own('PELT') + 'vec4 pelt(float code,vec3 q,vec3 l,vec3 ln,vec3 p,inout vec4 c,inout vec3 n,inout float wet){if(onPELT()>.5){c=vec4(code==12345.?vec3(0,1,0):vec3(0),0);wet=.5;}return texture(uTex,vec3(q.xy,0));}' },
      { def: 'WAVE', low, bind: bind('WAVE', 22), staticVS: own('WAVE') + 'vec3 wave(vec3 p,float h){return p+vec3(onWAVE()*h,0,0);}' },
    ];
  });
  for (const [name, x, y, hour, weather] of [['street, day, rain', 991, 1017, 13, { rain: .7, wet: 1 }], ['shore, night', 925, 1176, 22, {}]]) {
    const [marks, sea] = await ev(([x, y, h, w]) => keep(x, y, h, w), [x, y, hour, weather]); ok(marks > 0, `${name}: marks are in the picture ${marks}, water ${sea}`);
    /* light, water */ const modes = sea ? [[1, 0], [1, 4], [2, 2], [3, 0], [3, 3], [4, 4]] : [[1, 0], [2, 0], [3, 0], [4, 0]], ends = [0, modes.length - 1];
    // the demo has plugs of its own by now, for walls, ground and animals. They go first: this test is about the way in, and compares with a picture without any
    await ev(() => { for (const def of [...gfx.plugs.keys()]) gfx.unplug(def); });
    const before = await ev((M) => { window.was = M.map(([l, w]) => pic(l, w)); return M.map(([l, w], i) => { const q = pic(l, w); return [differ(was[i].d, q.d), q.err.length, q.on, q.level]; }); }, modes);
    ok(before.every((q, i) => q[0] === 0 && !q[1] && q[2] === modes[i][1] > 1 && q[3] === modes[i][0]), `${name}: the kept frame is the same each time it is drawn ${JSON.stringify(before)}`);
    const same = (what, at = modes.map((_, i) => i)) => ev(([M, at]) => at.map((i) => { const q = pic(...M[i]); return [differ(was[i].d, q.d), q.err.length]; }), [modes, at]).then((r) => ok(r.every((q) => !q[0] && !q[1]), `${name}: ${what}, same to the byte ${JSON.stringify(r)}`));
    for (const low of [true, false]) {
      await ev((low) => { asked = {}; for (const p of PLUGS(low)) gfx.plug(p); }, low); await same(low ? 'four plugs that change nothing' : 'and without them on level Low');
      const n = await ev(() => { asked = {}; pic(1, 0); const a = Object.keys(asked).length; pic(4, 0); return [a, Object.keys(asked).sort()]; }); ok(n[0] === (low ? 6 : 0) && n[1].length === 6, `each is asked for its uniforms where it is built in ${JSON.stringify(n)}`);
      for (const def of ['PATINA', 'PRESS', 'PELT', 'WAVE']) { const r = await ev(([def, M, at]) => { k[def] = 1; const r = at.map((i) => { const q = pic(...M[i]); return [differ(was[i].d, q.d), q.err.length]; }); k[def] = 0; return r; }, [def, modes, ends]); ok(r.every((q, i) => !q[1] && (low || i ? q[0] > 40 : !q[0])), `${name}: ${def} reaches the picture${low ? '' : ', but not on Low'} ${JSON.stringify(r)}`); }
    }
    const kept = await ev(() => { const p = gfx.P.st.p, q = gfx.light.P.st.p; for (const p of PLUGS(false)) gfx.plug(p); pic(4, 0); return gfx.P.st.p === p && gfx.light.P.st.p === q; }); ok(kept, 'the same text again builds nothing');
    await ev(() => { for (const p of PLUGS(true)) gfx.unplug(p.def); asked = {}; }); await same('taken out again'); ok(await ev(() => !Object.keys(asked).length), 'and nobody is asked any more');
    // broken code: the game goes on without any plug, and says so once. `noPlug` is what the engine remembers it by
    for (const [low, light, water, part] of [[true, 1, 0, 'parts'], [false, 4, 0, 'parts'], ...(sea ? [[true, 1, 4, 'wet ground']] : [])]) {
      const n0 = log.length; await ev(([low, l, w, part]) => { if (part !== 'parts') { gfx.gl.deleteProgram(gfx.P.grW.p); gfx.P.grW = null; } for (const p of PLUGS(low)) gfx.plug(part === 'parts' ? p.def === 'PELT' ? { ...p, parts: 'nonsense' } : p : p.def === 'PRESS' ? { ...p, ground: '\n#ifdef WET\nnonsense\n#endif\n' + p.ground } : p); pic(l, w); pic(l, w); }, [low, light, water, part]);
      const said = log.splice(n0); ok(said.length === 1 && /plugged/.test(said[0]), `${name}: broken code in ${part}, light ${light}, is told once ${said.length} ${(said[0] || '').slice(0, 90)}`); await same('and the picture is the old one', [modes.findIndex((m) => m[0] === light && !m[1] === !water)].map((i) => (i < 0 ? modes.length - 1 : i))); ok(await ev(() => { const left = gfx.plugs.size; gfx.plug(PLUGS(true)[0]); const none = gfx.plugs.size; gfx.noPlug = false; return !left && !none && !gfx.no3 && !gfx.water.broken; }), 'no plug is left, the better light and the water still are there');
    }
  }
  await ev(() => { gfx.force = 0; gfx.water.force = 0; });
});
