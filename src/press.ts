// What is pressed into the ground, as a picture that wraps round the player: nothing is ever copied, ground that comes into range is wiped and
// drawn anew, the rest stays where it is on the graphics card. `Sheet` is that picture, for snow (modules/atmosphere) and for earth (modules/ground).
// The second half is the shader that turns the one of the earth into dents with a lit edge, bare paths and full puddles.
import { T } from './tex';

/** Pixels on a side of the piece that goes to the graphics card at once */ export const TILE = 64;
export class Sheet {
  /** the picture */ readonly d: Uint8Array; private readonly w: Uint8Array | Uint16Array; /** 1: this piece has changed and has to go to the graphics card */ readonly tile: Uint8Array; /** pieces on a side */ readonly tt: number;
  /** the middle, in pixels */ cx = 1e9; cy = 1e9;
  /** ground that has just come into range, in metres. It is empty: whoever remembers it can stamp it again */ back: ((x0: number, y0: number, x1: number, y1: number) => void) | null = null;
  /** n pixels on a side, `step` metres each, `ch` bytes a pixel, all of them `zero` when nothing has happened. It moves on in steps of `snap` pixels */
  constructor(readonly n: number, readonly step: number, readonly ch: 1 | 2 = 1, readonly zero = 0, readonly snap = 16) { this.d = new Uint8Array(n * n * ch); this.w = ch === 2 ? new Uint16Array(this.d.buffer) : this.d; this.w.fill(zero); this.tt = n / TILE; this.tile = new Uint8Array(this.tt * this.tt).fill(1); }
  /** keep the square centred on the player */
  follow(x: number, y: number) {
    const { n, step, snap, tt } = this, nx = Math.round(x / step / snap) * snap, ny = Math.round(y / step / snap) * snap, dx = nx - this.cx, dy = ny - this.cy, H = n / 2, ox = this.cx, oy = this.cy; if (!dx && !dy) return false; this.cx = nx; this.cy = ny;
    if (Math.abs(dx) >= n || Math.abs(dy) >= n) { this.w.fill(this.zero); this.tile.fill(1); this.back?.((nx - H) * step, (ny - H) * step, (nx + H) * step, (ny + H) * step); return true; }
    for (let i = 0; i < Math.abs(dx); i++) { const c = (dx > 0 ? ox + H + i : ox - H - 1 - i) & (n - 1); for (let j = 0; j < n; j++) this.w[j * n + c] = this.zero; for (let t = 0; t < tt; t++) this.tile[t * tt + (c / TILE | 0)] = 1; }
    for (let i = 0; i < Math.abs(dy); i++) { const r = (dy > 0 ? oy + H + i : oy - H - 1 - i) & (n - 1); this.w.fill(this.zero, r * n, r * n + n); for (let t = 0; t < tt; t++) this.tile[(r / TILE | 0) * tt + t] = 1; }
    if (this.back) { if (dx) this.back((dx > 0 ? ox + H : nx - H) * step, (ny - H) * step, (dx > 0 ? nx + H : ox - H) * step, (ny + H) * step); if (dy) this.back((nx - H) * step, (dy > 0 ? oy + H : ny - H) * step, (nx + H) * step, (dy > 0 ? ny + H : oy - H) * step); } return true;
  }
  /** is this place, in pixels, on the sheet? */ has(X: number, Y: number, edge = 2) { const H = this.n / 2 - edge; return Math.abs(X - this.cx) <= H && Math.abs(Y - this.cy) <= H; }
  /** press r metres of ground down to depth k: 0 untouched, .6 trodden, 1 bare. For sheets of one byte */
  stamp(x: number, y: number, r: number, k: number) { const { n, step, d, tt } = this, X = x / step, Y = y / step, q = r / step; if (!this.has(X, Y)) return; for (let j = Math.floor(Y - q); j <= Y + q; j++) for (let i = Math.floor(X - q); i <= X + q; i++) { const e = Math.hypot(i + .5 - X, j + .5 - Y) / q; if (e > 1) continue; const at = (j & (n - 1)) * n + (i & (n - 1)), v = Math.min(255, k * 255 * (q > 3 ? Math.min(1, (1 - e) * 2.4) : 1)) | 0; if (v > d[at]) { d[at] = v; this.tile[((j & (n - 1)) / TILE | 0) * tt + ((i & (n - 1)) / TILE | 0)] = 1; } } }
  get(x: number, y: number) { const { n, step } = this; return this.d[((Math.floor(y / step) & (n - 1)) * n + (Math.floor(x / step) & (n - 1))) * this.ch] / 255; }
}

// ---------- the earth
/** pixels on a side of the sheet for the earth, pixels a metre: as many as the ground's own picture has */ export const PN = 1024, PM = 16;
/** depth when nothing has happened. Above it is pressed down, below it is a raised rim */ export const FLAT = 128;
/** The sheet for the earth: two bytes, depth and wear. It knows what the graphics card has, so that one new print costs a few bytes and not a whole piece */
export class Earth extends Sheet {
  /** the changed part of each piece: x0, y0, x1, y1 */ readonly box: Uint8Array; /** pieces that have to be drawn from the records again */ readonly due: Uint8Array; /** pieces with something in them, here and on the card */ readonly some: Uint8Array; readonly sent: Uint8Array; private tex: WebGLTexture | null = null; private of: any = null; bytes = 0;
  constructor() { super(PN, 1 / PM, 2, FLAT, TILE); const k = this.tt * this.tt; this.box = new Uint8Array(k * 4); this.due = new Uint8Array(k); this.some = new Uint8Array(k); this.sent = new Uint8Array(k); this.tile.fill(0); this.back = (x0, y0, x1, y1) => { const M = this.tt - 1, w = TILE / PM; for (let y = Math.round(y0 / w); y < Math.round(y1 / w); y++) for (let x = Math.round(x0 / w); x < Math.round(x1 / w); x++) { const i = (y & M) * this.tt + (x & M); this.due[i] = 1; this.some[i] = 0; this.all(i); } }; }
  /** all of a piece has changed */ all(i: number) { this.tile[i] = 1; this.box[i * 4] = this.box[i * 4 + 1] = 0; this.box[i * 4 + 2] = this.box[i * 4 + 3] = TILE - 1; }
  /** one pixel has changed */
  touch(X: number, Y: number) { const x = X & (PN - 1), y = Y & (PN - 1), i = (y >> 6) * this.tt + (x >> 6), u = x & 63, v = y & 63, B = this.box, o = i * 4; this.some[i] = 1; if (!this.tile[i]) { this.tile[i] = 1; B[o] = B[o + 2] = u; B[o + 1] = B[o + 3] = v; return; } if (u < B[o]) B[o] = u; else if (u > B[o + 2]) B[o + 2] = u; if (v < B[o + 1]) B[o + 1] = v; else if (v > B[o + 3]) B[o + 3] = v; }
  /** sends what has changed, nearest first, at most `most` bytes, and leaves the picture bound to unit 23 */
  send(gl: WebGL2RenderingContext, most = 16384) {
    gl.activeTexture(gl.TEXTURE0 + 23); if (this.of !== gl || !this.tex || !gl.isTexture(this.tex)) { this.of = gl; this.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, PN, PN, 0, gl.RG, gl.UNSIGNED_BYTE, null); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]]) gl.texParameteri(gl.TEXTURE_2D, k, v); this.sent.fill(0); for (let i = 0; i < this.some.length; i++) if (this.some[i]) this.all(i); } // a new card knows nothing: 0 means flat there
    else gl.bindTexture(gl.TEXTURE_2D, this.tex); this.bytes = 0; if (this.tile.indexOf(1) < 0) return; const tt = this.tt, M = tt - 1, mx = this.cx >> 6, my = this.cy >> 6, B = this.box; let set = false;
    for (let r = 0; r <= tt / 2 && this.bytes < most; r++) for (let y = -r; y <= r && this.bytes < most; y++) for (let x = -r; x <= r; x += Math.abs(y) === r ? 1 : Math.max(1, 2 * r)) {
      const i = ((my + y) & M) * tt + ((mx + x) & M); if (!this.tile[i] || this.due[i]) continue; this.tile[i] = 0; if (!this.some[i] && !this.sent[i]) continue; const o = i * 4, X = (i & M) * TILE + B[o], Y = (i / tt | 0) * TILE + B[o + 1], w = B[o + 2] - B[o] + 1, h = B[o + 3] - B[o + 1] + 1;
      if (!set) { set = true; gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, PN); } gl.texSubImage2D(gl.TEXTURE_2D, 0, X, Y, w, h, gl.RG, gl.UNSIGNED_BYTE, this.d, (Y * PN + X) * 2); this.sent[i] = this.some[i]; this.bytes += w * h * 2; if (this.bytes >= most) break; }
    if (set) { gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); }
  }
}
/** For gfx.plug: `press` for the ground, `pressMark` for marks that crumble. uPress: depth and wear. uPressAt: the middle in the world, how strong (0: off), 1 for colour only */
export const PRESS_GLSL = () => { const is = (...L: string[]) => '(' + (L.filter((n) => n in T).map((n) => 'm==' + T[n]).join('||') || 'false') + ')'; /* a game may lack some of them */ return `uniform sampler2D uPress;uniform vec4 uPressAt;
float prOf(float r){return r<.002?0.:(r*255.-${FLAT}.)/127.;}
float prAt(ivec2 i){return prOf(texelFetch(uPress,i&${PN - 1},0).r);}
void press(vec2 p,vec2 wp,int m,vec3 t,float pud,inout vec3 c,inout float w,inout vec2 pn){
 if(uPressAt.z<=0.||any(greaterThan(abs(wp-uPressAt.xy),vec2(${PN / PM / 2 - 0.3}))))return;
 ivec2 i=ivec2(floor(wp*${PM}.));vec2 q=texelFetch(uPress,i&${PN - 1},0).rg;float h=prOf(q.r);if(abs(h)<.004&&q.g<=0.)return;
 float full=clamp(max(uPool,uWet*.5-.12),0.,1.),n=h21(floor(wp*8.)),v=vn(wp*2.3);bool green=${is('grass', 'moss', 'leaflitter', 'crop')};
 vec3 e=texture(uTex,vec3(p*.5,float(${T.dirt}))).rgb*1.5*uGC[${T.dirt}]*(.9+.2*v);
 float bare=q.g*1.5-.12;if(green){float k=v*.62+n*.38;if(k<bare)c=e*(k<bare-.16?1.:.86);else if(k<bare+.2)c=mix(c,c*vec3(1.12,1.,.72),.6);}
 else if(${is('sand', 'dirt', 'gravel')})c*=1.-.16*step(v*.6+n*.4,bare);
 if(h>0.){float d=min(h,1.);if(green)c=mix(c*(1.-.36*d),e*.72,smoothstep(.42,.75,d));else c*=1.-(${is('sand', 'snow', 'frost', 'ash')}?.34:.5)*d;w=max(w,(m==${T.mud}?.35:.12)*uWet*d);}
 else if(h<0.){if(green)c=mix(c,e*1.12,min(1.,-h*1.7));else c*=1.-h*.42;}
 float lie=1.05-full*(${is('mud', 'plow')}?.95:${is('sand', 'gravel', 'ash')}?.5:.75);
 if(uPressAt.w<.5){vec2 g=vec2(prAt(i+ivec2(1,0))-prAt(i-ivec2(1,0)),prAt(i+ivec2(0,1))-prAt(i-ivec2(0,1)));pn-=clamp(g*1.05,-1.1,1.1)*uPressAt.z;}
 if(full>.05&&h>max(.34,lie)){float up=min(1.,(h-lie)*3.+.4);c=mix(c*.74,vec3(.11,.145,.19),.2+.34*up);w=max(w,.42+.4*up);pn*=.35;}
}
`; };
export const PRESS_MARK = `bool pressMark(vec3 p,float left){return h21(floor(p.xy*16.))<left*1.12;}
`;
