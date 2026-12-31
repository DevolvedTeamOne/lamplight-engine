// The air as a moving fluid, on the graphics card: 512 x 512 cells of 12.5 cm over the same 64 m the Field covers. The Field stays in
// charge of how much fog and smoke there is (play reads it); this decides where in that it hangs, and lets anything that moves drag it about.
import { FN, Field } from './field';
export const FL = 512, STIR = 12, STIRS = 96;
const VS = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
const H = `#version 300 es
precision highp float;out vec4 o;const float N=${FL}.;uniform float M;
uniform sampler2D uV,uQ,uP,uSol,uFld,uNz;uniform vec2 uSh,uWind,uW,uWO;uniform float uDt,uT,uFresh;
bool inn(vec2 p){return p.x>0.&&p.y>0.&&p.x<1.&&p.y<1.;}float nz(vec2 p){return texture(uNz,p).r;}float sol(vec2 p){return texture(uSol,p).r;}
`;
const ADV_V = H + `float rot(vec2 u){const float e=1./N;return texture(uV,u+vec2(e,0)).y-texture(uV,u-vec2(e,0)).y-texture(uV,u+vec2(0,e)).x+texture(uV,u-vec2(0,e)).x;}
void main(){vec2 uv=gl_FragCoord.xy/N;if(sol(uv)>.5){o=vec4(0);return;}vec2 h=uv+uSh;float ind=step(.5,texture(uFld,uv).a);vec2 wp=uv*M+uWO;vec2 q=wp*.045-uW*.02+uT*vec2(.006,-.004);const float e=.012;
 vec2 cur=vec2(nz(q+vec2(0,e))-nz(q-vec2(0,e)),nz(q-vec2(e,0))-nz(q+vec2(e,0)))*7.;vec2 base=mix(uWind*.8+cur*(.35+.3*length(uWind)),cur*.10,ind);if(uFresh>.5||!inn(h)){o=vec4(base,0,0);return;}
 vec2 v0=texture(uV,h).xy;vec2 p=h-v0*uDt/M;vec2 v=inn(p)?texture(uV,p).xy:base;const float s=2./N;float w=rot(h);vec2 g=vec2(abs(rot(h+vec2(s,0)))-abs(rot(h-vec2(s,0))),abs(rot(h+vec2(0,s)))-abs(rot(h-vec2(0,s))));float gl=length(g);if(gl>1e-4){g/=gl;v+=vec2(g.y,-g.x)*w*uDt*5.;}
 v+=(base-v)*(1.-exp(-uDt*.6));float l=length(v);if(l>16.)v*=16./l;o=vec4(v,0,0);}`;
const DIV = H + `void main(){vec2 u=gl_FragCoord.xy/N;const float e=1./N;vec2 X=vec2(e,0),Y=vec2(0,e);if(sol(u)>.5){o=vec4(0);return;}o=vec4(.5*(texture(uV,u+X).x-texture(uV,u-X).x+texture(uV,u+Y).y-texture(uV,u-Y).y),0,0,1);}`;
const JAC = H + `void main(){vec2 u=gl_FragCoord.xy/N;const float e=1./N;vec2 X=vec2(e,0),Y=vec2(0,e);float c=texture(uP,u).r;float a=sol(u+X)>.5?c:texture(uP,u+X).r,b=sol(u-X)>.5?c:texture(uP,u-X).r,d=sol(u+Y)>.5?c:texture(uP,u+Y).r,f=sol(u-Y)>.5?c:texture(uP,u-Y).r;o=vec4((a+b+d+f-texture(uQ,u).r)*.25,0,0,1);}`;
const GRAD = H + `void main(){vec2 u=gl_FragCoord.xy/N;const float e=1./N;vec2 X=vec2(e,0),Y=vec2(0,e);if(sol(u)>.5){o=vec4(0);return;}float c=texture(uP,u).r;float a=sol(u+X)>.5?c:texture(uP,u+X).r,b=sol(u-X)>.5?c:texture(uP,u-X).r,d=sol(u+Y)>.5?c:texture(uP,u+Y).r,f=sol(u-Y)>.5?c:texture(uP,u-Y).r;o=vec4(texture(uV,u).xy-.5*vec2(a-b,d-f),0,0);}`;
/** r fog, g smoke: carried along, and drawn back towards what the Field says should be here */
const ADV_Q = H + `void main(){vec2 uv=gl_FragCoord.xy/N;vec4 f=texture(uFld,uv);float ind=step(.5,f.a);vec2 w=uv*M+uWO;float n=nz(w*.0156-uW*.0156*.8),m=nz(w*.047-uW*.047*.8+.37),k=nz(w*.11-uW*.11*.8+.71);
 float fb=.05+1.5*smoothstep(.43,.66,n*.55+m*.30+k*.15+(f.r-.5)*.10);float s=f.g*mix(1.6*smoothstep(.36,.66,m*.6+k*.4),.75+.5*m,ind);vec2 want=vec2(f.r*fb,s);vec2 h=uv+uSh;if(uFresh>.5||!inn(h)){o=vec4(want,0,0);return;}
 vec2 p=h-texture(uV,uv).xy*uDt/M;vec2 q;if(!inn(p))q=want;else if(sol(p-uSh)>.5||sol(mix(uv,p-uSh,.5))>.5)q=texture(uQ,h).rg;else q=texture(uQ,p).rg;o=vec4(max(q+(want-q)*(1.-exp(-uDt*vec2(.32,.8))),0.),0,0);}`;
const SPL_VS = `#version 300 es
layout(location=0)in vec4 iA;layout(location=1)in vec4 iB;layout(location=2)in vec4 iC;uniform vec2 uO;uniform float M;out vec2 q;flat out vec4 A,B,D;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;A=iA;B=iB;D=iC;gl_Position=vec4((iA.xy-uO+q*iA.z)/M*2.-1.,0,1);}`;
const SPL_FS = `#version 300 es
precision highp float;in vec2 q;flat in vec4 A,B,D;uniform float uDen;out vec4 o;
void main(){float r=length(q);if(r>1.)discard;float f=1.-r*r;f*=f;if(uDen>.5){o=vec4(D.xy*f,0,D.z*f);return;}
 if(A.w<.5)o=vec4(B.xy*B.z*f,0,B.z*f);else if(A.w<1.5)o=vec4(q/max(r,.05)*B.z*smoothstep(0.,.25,r)*f,0,0);else o=vec4(vec2(-q.y,q.x)/max(r,.05)*B.z*smoothstep(0.,.3,r)*f,0,0);}`;
export interface Air2 { wx: number; wy: number; dx: number; dy: number; time: number; stir: number[] }
export class Flow {
  P: any = {}; t: any = {}; f: any = {}; ox = 1e9; oy = 1e9; fw = 0; last = -1; ver = -1; sol = new Uint8Array(FL * FL); vao: any; buf: any; ok = false; data = new Float32Array(STIRS * STIR);
  init(g: any, empty: any) {
    const gl: WebGL2RenderingContext = g.gl; for (const [n, s] of Object.entries({ advV: ADV_V, div: DIV, jac: JAC, grad: GRAD, advQ: ADV_Q })) this.P[n] = g.prog(VS, s, 'flow.' + n); this.P.spl = g.prog(SPL_VS, SPL_FS, 'flow.splat'); this.empty = empty;
    const mk = (n: string, i: number, fm: number, ty: number, flt: number) => { const x = gl.createTexture()!; gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, i, FL, FL, 0, fm, ty, null); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, flt], [gl.TEXTURE_MAG_FILTER, flt], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); this.t[n] = x; if (n === 'sol') return; const f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); this.f[n] = f; gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); };
    for (const n of ['v0', 'v1', 'q0', 'q1']) mk(n, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, gl.LINEAR); for (const n of ['p0', 'p1', 'dv']) mk(n, gl.R16F, gl.RED, gl.HALF_FLOAT, gl.NEAREST); mk('sol', gl.R8, gl.RED, gl.UNSIGNED_BYTE, gl.NEAREST); this.ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    this.vao = gl.createVertexArray(); this.buf = gl.createBuffer(); gl.bindVertexArray(this.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferData(gl.ARRAY_BUFFER, this.data.byteLength, gl.DYNAMIC_DRAW); for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, STIR * 4, i * 16); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  }
  empty: any;
  /** walls two cells thick, so nothing slips through them */
  walls(gl: WebGL2RenderingContext, F: Field) { this.sol.fill(0); const k = FL / FN, put = (x: number, y: number, w: number, h: number) => { for (let j = Math.max(0, y); j < Math.min(FL, y + h); j++) this.sol.fill(255, j * FL + Math.max(0, x), j * FL + Math.min(FL, x + w)); }; for (let j = 0; j < FN; j++) for (let i = 0; i < FN; i++) { const n = j * FN + i; if (F.px[n] < .1) put(i * k - 1, j * k - 1, 2, k + 2); if (F.py[n] < .1) put(i * k - 1, j * k - 1, k + 2, 2); } gl.activeTexture(gl.TEXTURE15); gl.bindTexture(gl.TEXTURE_2D, this.t.sol); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, FL, FL, gl.RED, gl.UNSIGNED_BYTE, this.sol); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); this.ver = F.ver; }
  swap(n: string) { let a = this.t[n + 0]; this.t[n + 0] = this.t[n + 1]; this.t[n + 1] = a; a = this.f[n + 0]; this.f[n + 0] = this.f[n + 1]; this.f[n + 1] = a; }
  /** one frame. fld and nz are the pass's own textures; the result is t.q0 */
  run(g: any, F: Field, a: Air2, fld: any, nz: any, empty: any) {
    const gl: WebGL2RenderingContext = g.gl; if (!this.P.advV) this.init(g, empty); const FW = F.fw, far = FW !== this.fw || Math.abs(F.ox - this.ox) >= FW || Math.abs(F.oy - this.oy) >= FW, moved = F.ox !== this.ox || F.oy !== this.oy, dt = far ? .016 : Math.min(1 / 30, a.time - this.last); if (!far && !moved && dt <= 0) return; const sh = far ? [0, 0] : [(F.ox - this.ox) / FW, (F.oy - this.oy) / FW]; this.fw = FW; this.ox = F.ox; this.oy = F.oy; this.last = a.time; if (moved || F.ver !== this.ver) this.walls(gl, F);
    gl.disable(gl.BLEND); gl.viewport(0, 0, FL, FL); const go = (n: string, to: string, tex: Record<string, any>) => { const { p, u } = this.P[n]; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f[to]); let i = 1; for (const k in tex) g.bind(u, k, i++, tex[k]); if (u.uSh) gl.uniform2f(u.uSh, sh[0], sh[1]); if (u.M) gl.uniform1f(u.M, FW); if (u.uDt) gl.uniform1f(u.uDt, Math.max(0, dt)); if (u.uT) gl.uniform1f(u.uT, a.time % 1000); if (u.uFresh) gl.uniform1f(u.uFresh, far ? 1 : 0); if (u.uWind) gl.uniform2f(u.uWind, a.wx, a.wy); if (u.uW) gl.uniform2f(u.uW, a.dx, a.dy); if (u.uWO) gl.uniform2f(u.uWO, F.ox % 1024, F.oy % 1024); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    const t = this.t; go('advV', 'v1', { uV: t.v0, uSol: t.sol, uFld: fld, uNz: nz }); this.swap('v');
    const n = Math.min(STIRS, a.stir.length / STIR | 0); if (n) { this.data.set(a.stir.length > n * STIR ? a.stir.slice(0, n * STIR) : a.stir); gl.bindBuffer(gl.ARRAY_BUFFER, this.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.data, 0, n * STIR); }
    const splat = (to: string, den: number) => { if (!n) return; const { p, u } = this.P.spl; gl.useProgram(p); gl.bindFramebuffer(gl.FRAMEBUFFER, this.f[to]); gl.uniform2f(u.uO, F.ox, F.oy); gl.uniform1f(u.M, FW); gl.uniform1f(u.uDen, den); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.bindVertexArray(this.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n); gl.disable(gl.BLEND); }; splat('v0', 0);
    if (moved) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.f.p0); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT); } go('div', 'dv', { uV: this.t.v0, uSol: t.sol }); for (let i = 0; i < 14; i++) { go('jac', 'p1', { uP: this.t.p0, uQ: t.dv, uSol: t.sol }); this.swap('p'); } go('grad', 'v1', { uV: this.t.v0, uP: this.t.p0, uSol: t.sol }); this.swap('v');
    go('advQ', 'q1', { uQ: this.t.q0, uV: this.t.v0, uSol: t.sol, uFld: fld, uNz: nz }); this.swap('q'); splat('q0', 1);
  }
}
