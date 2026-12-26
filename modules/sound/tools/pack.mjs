// Cuts, levels and encodes the recordings into packs/*.js and src/manifest.gen.js.
// usage: node tools/pack.mjs <folder with raw/*.mp3 and index.json> [only this pack]
import fs from 'fs'; import path from 'path'; import { execFile } from 'child_process'; import { fileURLToPath } from 'url'; import { createHash } from 'crypto';
import { SR, Rng, fade, level, loudness, loopify, db, hp, lp, white, drive } from '../src/dsp.js'; import { MAP, MUSIC } from './map.mjs';
const VOICES = []; // spoken takes with several lines each: [name, prompt, { p: 'voices', say: 1, lines: ['one', 'two'], names: ['a', 'b'] }]
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..'), src = process.argv[2], only = process.argv[3], cache = path.join(src, 'enc'); fs.mkdirSync(cache, { recursive: true });
const index = Object.entries(JSON.parse(fs.readFileSync(path.join(src, 'index.json'), 'utf8')));
const run = (args, input) => new Promise((ok, no) => { const c = execFile('ffmpeg', ['-v', 'error', '-y', ...args], { encoding: 'buffer', maxBuffer: 1 << 30 }, (e, out) => (e ? no(e) : ok(out))); c.stdin.on('error', () => {}); if (input) c.stdin.end(input); else c.stdin.end(); });
const decode = async (file) => { const b = await run(['-i', file, '-f', 'f32le', '-ac', '2', '-ar', String(SR), '-']), f = new Float32Array(b.buffer, b.byteOffset, b.length >> 2), n = f.length >> 1, L = new Float32Array(n), R = new Float32Array(n); for (let i = 0; i < n; i++) { L[i] = f[i * 2]; R[i] = f[i * 2 + 1]; } return [L, R]; };
const encode = (ch, kbps, file) => { const n = ch[0].length, f = new Float32Array(n * ch.length); for (let c = 0; c < ch.length; c++) for (let i = 0; i < n; i++) f[i * ch.length + c] = Math.max(-0.98, Math.min(0.98, ch[c][i])); return run(['-f', 'f32le', '-ar', String(SR), '-ac', String(ch.length), '-i', '-', '-c:a', 'libopus', '-b:a', kbps + 'k', '-vbr', 'on', '-compression_level', '10', '-map_metadata', '-1', file], Buffer.from(f.buffer)); };
const H = Math.round(SR * 0.005);                                                                            // 5 ms frames
const envl = (ch) => { const n = Math.floor(ch[0].length / H), e = new Float32Array(n); for (let k = 0; k < n; k++) { let s = 0; for (const c of ch) for (let i = k * H; i < k * H + H; i++) s += c[i] * c[i]; e[k] = Math.sqrt(s / H / ch.length); } return e; };
const smooth = (e, w) => { const o = new Float32Array(e.length); for (let i = 0; i < e.length; i++) { let s = 0, c = 0; for (let j = Math.max(0, i - w); j <= Math.min(e.length - 1, i + w); j++) { s += e[j]; c++; } o[i] = s / c; } return o; };
const sub = (ch, a, b) => ch.map((c) => c.slice(Math.max(0, a), Math.min(c.length, b)));
/** cut silence from both ends */
function trim(ch, floor = 42) { const e = envl(ch); let m = 0; for (const v of e) m = Math.max(m, v); const t = m * db(-floor), hi = m * db(-34); let a = 0, b = e.length - 1; while (a < b && e[a] < hi) a++; while (b > a && e[b] < t) b--; a = Math.max(0, a - 1); return sub(ch, a * H, (b + 4) * H); }
/** find up to n separate hits: the loudest peaks, cut at the quietest point between neighbours */
function split(ch, n, max) {
  const raw = envl(ch), e = smooth(raw, 6), N = e.length, dur = (N * H) / SR, gap = Math.max(0.16, Math.min(1.2, (dur / n) * 0.5)) / 0.005, pk = [], used = new Uint8Array(N);
  let top = 0; for (const v of e) top = Math.max(top, v);
  for (let k = 0; k < n + 4; k++) { let b = -1; for (let i = 0; i < N; i++) if (!used[i] && (b < 0 || e[i] > e[b])) b = i; if (b < 0 || e[b] < top * db(-20)) break; pk.push(b); for (let i = Math.max(0, b - gap | 0); i < Math.min(N, b + gap); i++) used[i] = 1; }
  pk.sort((a, b) => a - b); const cut = [0]; for (let i = 1; i < pk.length; i++) { let q = pk[i - 1]; for (let j = pk[i - 1]; j < pk[i]; j++) if (e[j] <= e[q]) q = j; cut.push(q); } cut.push(N);
  return pk.map((p, i) => { let a = p; while (a > cut[i] && (e[a] > e[p] * db(-30))) a--; return sub(ch, (a - 1) * H, Math.min(cut[i + 1] * H, max ? (a - 1) * H + max * SR : 1e12)); }).filter((x) => x[0].length > 0.05 * SR);
}
const fin = (ch, max, tail = 0.03) => { let o = trim(ch); if (max && o[0].length > max * SR) { o = sub(o, 0, max * SR); tail = Math.max(tail, max * 0.3); } for (const c of o) fade(c, 0.002, Math.min(tail, c.length / SR / 3)); return o; };
const med = (a) => { const s = Float32Array.from(a).sort(); return s[s.length >> 1]; };
function bedLevel(ch, t = -30, peak = -18) { const e = envl(ch.map((c) => hp(c.slice(), 90, 0.6))), m = 20 * Math.log10(med(e) + 1e-9), g = db(Math.min(peak - loudness(ch), t - m)); for (const c of ch) for (let i = 0; i < c.length; i++) c[i] *= g; }
/** a loop carries 60 ms of wrap on both ends, so encoder edges never reach the seam */
const PAD = Math.round(0.06 * SR), wrap = (ch) => ch.map((c) => { const o = new Float32Array(c.length + PAD * 2); o.set(c, PAD); o.set(c.subarray(c.length - PAD), 0); o.set(c.subarray(0, PAD), c.length + PAD); return o; });
function musicTrim(ch, loop) { let o = trim(ch, 50); if (loop) { const e = smooth(envl(o), 100), m = med(e); let b = e.length - 1; while (b > 0 && e[b] < m * db(-7)) b--; o = sub(o, 0, Math.min(o[0].length, (b + 1) * H)); } let s = 0; for (const c of o) for (const v of c) s += v * v; const g = db(-19 - 10 * Math.log10(s / o[0].length / o.length)); for (const c of o) { for (let i = 0; i < c.length; i++) { const v = c[i] * g, a = Math.abs(v); c[i] = a < 0.7 ? v : Math.sign(v) * (0.7 + 0.27 * Math.tanh((a - 0.7) / 0.27)); } fade(c, 0.01, loop ? 0.05 : 1); } return o; }

const jobs = [], clips = {}, man = {};
for (const [id, prompt, o] of [...MAP, ...MUSIC, ...VOICES]) for (const [gid, v] of index) if (o.gen ? gid === o.gen : v.prompt.startsWith(prompt)) { if (o.one && jobs.filter((j) => j.id === id && j.prompt === prompt).length >= o.one) continue; jobs.push({ id, gid, o, prompt }); }
async function work(j) {
  const { gid, o } = j, sig = createHash('md5').update(JSON.stringify([gid, o.n, o.max, o.s, o.loop, o.music, o.radio, o.say, o.lines, 8, ...(o.kb || o.tel ? [o.kb, o.tel] : [])])).digest('hex').slice(0, 10), meta = path.join(cache, sig + '.json');
  if (!fs.existsSync(meta)) {
    let ch = await decode(path.join(src, 'raw', gid + '.mp3')); if (!o.s) ch = [ch[0].map((v, i) => (v + ch[1][i]) * 0.5)];
    for (const c of ch) hp(c, 22, 0.7);
    let out;
    if (o.music) out = [musicTrim(ch, o.loop)];
    else if (o.loop) { ch = ch.map((c) => loopify(c, 1)); o.bus === 'amb' || o.s ? bedLevel(ch) : level(ch.length > 1 ? ch : ch[0], -23); out = [wrap(ch)]; }
    else if (o.say) { out = say(ch, o.lines).map((x) => fin(x, 0, 0.02)); for (const x of out) level(x, -17); }
    else if (o.line !== undefined) { let x = fin(ch, 0, 0.04); if (o.tel) x = wire(x, o.tel); level(x[0], -17); out = [x]; }
    else { out = o.n ? split(ch, o.n, o.max) : [ch]; out = out.map((x) => fin(x, o.max)); if (o.n) { const l = out.map((x) => loudness(x)), m = med(l); out = out.filter((x, i) => l[i] > m - 12); } for (const x of out) level(x.length > 1 ? x : x[0], -17); }
    const kb = o.kb && !o.tel ? o.kb : o.music ? (o.radio ? 32 : 72) : o.loop ? (o.s ? 60 : 44) : o.say ? 30 : o.s ? 72 : 44, list = [];
    for (let i = 0; i < out.length; i++) { const f = path.join(cache, sig + '_' + i + '.ogg'); await encode(out[i], kb, f); list.push({ f, d: +((out[i][0].length - (o.loop && !o.music ? PAD * 2 : 0)) / SR).toFixed(6), b: fs.statSync(f).size }); }
    fs.writeFileSync(meta, JSON.stringify(list));
  }
  j.sig = sig; j.list = JSON.parse(fs.readFileSync(meta, 'utf8'));
}
/** a telephone line (1) or shortwave (2): narrow, a little torn, with hiss, and a click or a fade at each end */
function wire(ch, kind) {
  const pad = Math.round(SR * 0.35), n = ch[0].length + pad * 2, x = new Float32Array(n); x.set(ch[0], pad); level(x, -17); hp(hp(x, kind > 1 ? 480 : 340, 0.8), 300, 0.7); lp(lp(x, kind > 1 ? 2300 : 3100, 0.8), 3600, 0.7); drive(x, kind > 1 ? 3.2 : 2.2);
  const r = new Rng(kind * 77), h = white(n / SR + 0.01, r); lp(hp(h, 500, 0.7), kind > 1 ? 2600 : 3400, 0.7); let c = 0;
  for (let i = 0; i < n; i++) { const t = i / SR, e = Math.min(1, i / (SR * 0.05), (n - i) / (SR * 0.08)); if (r.f() < (kind > 1 ? 9 : 5) / SR) c = (r.f() - 0.5) * 0.5; c *= 0.93; x[i] = (x[i] * (kind > 1 ? 0.72 + 0.28 * Math.sin(t * 2.3 + 1) : 1) + h[i] * (kind > 1 ? 0.09 : 0.03) + c * 0.3 + (kind > 1 ? Math.sin(t * 6283 * 0.93) * 0.012 : 0)) * e; }
  return [x];
}
/** spoken takes: pick the pauses that best fit how long each written line should take to say */
function say(ch, lines) {
  const k = lines.length, e = smooth(envl(ch), 8), N = e.length; let top = 0; for (const v of e) top = Math.max(top, v);
  const quiet = []; let a = -1; for (let i = 0; i < N; i++) { if (e[i] < top * db(-32)) { if (a < 0) a = i; } else { if (a > 0 && i - a > 30) quiet.push([a, i]); a = -1; } }
  const c = quiet.sort((x, y) => (y[1] - y[0]) - (x[1] - x[0])).slice(0, 14).sort((x, y) => x[0] - y[0]), speech = (s, t) => { let n = 0; for (let i = s; i < t; i++) if (e[i] > top * db(-32)) n++; return n * 0.005; };
  const words = lines.map((l) => l.length), all = speech(0, N) / words.reduce((x, y) => x + y, 0); let best = null, bs = -1e9;
  const go = (i, from, pick, score) => { if (pick.length === k - 1) { const d = speech(from, N), s = score - 6 * Math.log(Math.max(0.05, d) / (words[k - 1] * all)) ** 2; if (s > bs) { bs = s; best = pick.slice(); } return; } for (let j = i; j < c.length; j++) { const m = (c[j][0] + c[j][1]) >> 1, d = speech(from, m); go(j + 1, m, [...pick, m], score + (lines.pause || 1) * Math.min(1.5, (c[j][1] - c[j][0]) * 0.005) * 1.5 - 6 * Math.log(Math.max(0.05, d) / (words[pick.length] * all)) ** 2); } };
  go(0, 0, [], 0); const cuts = [0, ...(best || []), N]; if (cuts.length !== k + 1) throw new Error('could not find ' + k + ' lines'); return cuts.slice(1).map((v, i) => sub(ch, cuts[i] * H, v * H));
}
const q = jobs.slice(); let done = 0; await Promise.all(Array.from({ length: 4 }, async () => { let j; while ((j = q.shift())) { try { await work(j); } catch (e) { console.log('FAILED', j.id, j.gid, String(e).slice(0, 200)); } if (++done % 50 === 0) console.log(done + '/' + jobs.length); } }));
const packs = {};
const flat = jobs.flatMap((j) => (j.o.say && j.list ? j.list.map((c, i) => ({ id: j.id + '.' + j.o.names[i], o: { ...j.o, lines: j.o.lines[i] }, sig: j.sig + '_' + i, list: [c] })) : [j]));
for (const { id, o, sig, list } of flat) {
  if (!list) continue; const m = (man[id] = man[id] || { p: o.p, k: [], d: [] });
  list.forEach((c, i) => { const key = sig + (list.length > 1 ? '_' + i : ''); if (m.k.includes(key)) return; m.k.push(key); m.d.push(c.d); (packs[o.p] = packs[o.p] || {})[key] = c.f; });
  if (o.loop) m.loop = o.music ? 2 : 1; if (o.s) m.s = 1; if (o.under) m.u = o.under; if (o.music && !o.loop) m.once = 1; if (o.radio) m.radio = 1; if (o.say) m.line = o.lines; if (o.line) m.line = o.line; if (o.bus) m.m = { bus: o.bus, db: o.db ?? 0, r: o.r ?? 28 };
}
// every pack is one file, except that each sound in places and music gets its own, loaded when it is first needed
const out = path.join(root, 'packs'); fs.rmSync(out, { recursive: true, force: true }); fs.mkdirSync(out, { recursive: true }); let total = 0; const put = (name, keys, files) => { const t = `(self.SOUND_PACK=self.SOUND_PACK||[]).push({p:${JSON.stringify(name)},c:{${keys.map((k) => JSON.stringify(k) + ':"' + fs.readFileSync(files[k]).toString('base64') + '"').join(',')}}});`; fs.writeFileSync(path.join(out, name + '.js'), t); total += t.length; if (t.length > 2.2e6) console.log(name + '.js', (t.length / 1048576).toFixed(2) + ' MB', keys.length, 'clips'); };
for (const p in packs) if (p !== 'places' && p !== 'music') put(p, Object.keys(packs[p]), packs[p]);
for (const id in man) if (man[id].p === 'places' || man[id].p === 'music') put(id, man[id].k, packs[man[id].p]);
fs.writeFileSync(path.join(root, 'src/manifest.gen.js'), '// made by tools/pack.mjs\nexport const REC = ' + JSON.stringify(man) + ';\n');
console.log('ids', Object.keys(man).length, 'total', (total / 1048576).toFixed(1), 'MB');
