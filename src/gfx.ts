// The renderer. Everything is drawn in 3D into a small pixel buffer with a fixed 2:1 camera, then lit per pixel and scaled up by whole numbers.
import { OPEN, WAVE_GLSL, type SeaData } from './waves';
import { Parts, SHAPES, STRIDE } from './parts';
import { TEX, TS, TL, F0, FL0, LAYERS, texPixel, T, FUV, SOFT, FITTED } from './tex';
import { clamp, hyp } from './util'; import { Rows } from './rows'; import { Lighting } from './light'; import { Water, BED, BED_FS, type WaterScene } from './water'; import { RELIEF, PANE, CURVE } from './light/glsl'; import { DENS } from './flora/art';

export const CH = 32; // tiles per chunk
/** how far the ground behind a thing moves away along x and y, for each metre the thing is up */ export const RISE = Math.sqrt(1.5);
/** below this many pixels a metre the camera is far away: much land in the picture, and things high in the air */ const FAR = 14;
export interface Light { x: number; y: number; z: number; r: number; c: number[]; i: number; dir?: number; cone?: number; key?: string; sh?: number; /** how big the thing is that glows, in metres (0.12): the bigger, the softer its shadows */ size?: number; /** how much it counts in fog and smoke (1) */ air?: number; /** a name for a light that is no lamp but stays where it is, so that its shadows are worked out only once */ still?: string; /** the level it hangs on when that is not the one in view, where that level's floor is, and the heights it can reach */ lv?: number; base?: number; lo?: number; hi?: number; /** Reaches as far up and down as to the sides, whatever its height: for lights in a shaft, on a cliff or in a tower. Without it a lamp is drawn for the floor it stands on. */ round?: boolean; }
export interface Mesh { vao: WebGLVertexArrayObject; vb: WebGLBuffer; n: number; mat: WebGLTexture; /** there is water on its ground */ wet?: boolean; x: number; y: number; /** which level it belongs to */ lv: number; }
export interface Scene {
  meshes: Mesh[]; marks?: Mesh[]; parts: Parts; lights: Light[]; cam: { x: number; y: number; z: number; up?: number }; ht: number; org: { x: number; y: number };
  sunDir: number[]; sunCol: number[]; amb: number[]; indoorAmb: number[]; player: { x: number; y: number; z: number }; /** the level at height 0, and the height of one level */ level: number; LH: number; cuts: { id: number; k: number }[];
  vision: Float32Array; wet: number; rain: number; fog: number; time: number; flash: number; hurt: number; sat: number; reveal: number; wind: number;
  polar: (l: Light, out: Float32Array, o: number) => void; /** changes with every wall and door */ version: number; frost: number; gtint: number[][]; atmos?: any; win?: number; /** the swell, or nothing for flat water: see waves.ts */ sea?: SeaData | null; /** the water around the player, for water that can be seen into: see src/water */ water?: WaterScene | null;
  // All of these can be left out. Level Low of the lighting knows only `lamps`.
  /** how soft the shadows of sun or moon are: 1 a clear sky, 4 an overcast one */ sunSize?: number; /** light from the sky on what faces up, and light the ground throws back; `amb` without them */ skyUp?: number[]; ground?: number[]; /** exposure, strength of the glow (both 1) */ expo?: number; glow?: number; /** factors on the dark and on the bright parts of the finished picture */ tone?: { lo?: number[]; hi?: number[] }; /** how bright lamp heads are that glow by themselves, 0 to 1 */ lamps?: number;
  /** how full the puddles are, 0 to 1; without it they follow `wet` */ pool?: number; /** wind in metres a second, and how far it has carried the air: trees then lean with each gust that passes */ windV?: number[]; drift?: number[];
}
/** Code for the surfaces that a feature brings along. The places it is called from stand in STATIC_VS, STATIC_FS, GROUND_FS and INST_FS, inside #ifdef, and are not compiled without it. `src/patina` is an example of one. */
export interface Plug {
  /** the #define around its calls, and its name */ def: 'PATINA' | 'PRESS' | 'PELT' | 'WAVE';
  /** GLSL put before main(): uniforms, and all functions this def has in that program. staticVS: wave. staticFS: patPiece, patDepth, patWear, or pressMark. ground: patDepth, patTile, patGround, patPool, or press. parts: pelt. A program without a text has none of its calls */ staticVS?: string; staticFS?: string; ground?: string; parts?: string;
  /** also on level Low. Otherwise only in the programs with RELIEF */ low?: boolean;
  /** Sets its uniforms, after the engine has set its own, for each program it is in. It has to bind every sampler it declared, to a unit of its own, also while it is switched off */
  bind(pass: 'static' | 'ground' | 'parts', u: any, gfx: Gfx, s: Scene): void;
}
type Texts = 'staticVS' | 'staticFS' | 'ground' | 'parts';
const POL = 512, MAXL = 128, MAXSH = 16, VIS = 1024;

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
const float C=.70710678; const float K=.8660254;
uniform vec2 uRes,uCamS; uniform float uCamD,uPpm;
vec4 proj(vec3 p){float a=(p.x-p.y)*C,b=(p.x+p.y)*C;vec2 s=vec2(a,-.5*b+K*p.z)*uPpm;float d=K*b+.5*p.z;return vec4((s-uCamS)/(uRes*.5),-(d-uCamD)/90.,1.);}
vec3 unproj(vec2 px,float z){vec2 s=(px-uRes*.5+uCamS)/uPpm;float d=uCamD-(z*2.-1.)*90.;float b=K*d-.5*s.y,h=.5*d+K*s.y;float a=s.x;return vec3((a+b)*C,(b-a)*C,h);}
float bay(vec2 f){ivec2 i=ivec2(f)&3;int a[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(a[i.y*4+i.x])+.5)/16.;}
float h21(vec2 p){uvec2 q=uvec2(ivec2(floor(p)));uint h=q.x*374761393u^q.y*668265263u;h=(h^(h>>13))*1103515245u;h^=h>>16;h*=2246822519u;h^=h>>13;return float(h)/4294967295.;}
float vn(vec2 p){vec2 i=floor(p),f=p-i;f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
`;
const GOUT = `layout(location=0)out vec4 o0;layout(location=1)out vec4 o1;layout(location=2)out vec4 o2;uniform sampler2DArray uTex;
vec3 tuv(vec3 p,vec3 n){return abs(n.z)>.6?vec3(p.xy,0):abs(n.x)>abs(n.y)?vec3(p.y,p.z,0):vec3(p.x,p.z,0);}
`;
/** A surface picture seen from far away: several of its texels fall on one pixel, and one of them picked by chance is noise. So four looks are averaged, still one colour to a pixel. k is a quarter of a pixel in the picture, 0 up close */
const CALM = `uniform vec2 uFar;vec4 calm(vec3 u,float k){if(k<=0.)return texture(uTex,u);vec3 c=vec3(0);float n=0.,a=0.;for(int i=0;i<4;i++){vec4 t=texture(uTex,u+vec3(vec2(i&1,i>>1)*2.*k-k,0));if(t.a>=.4){c+=t.rgb;n++;a=max(a,t.a);}}return n<2.?vec4(c/max(n,1.),0):vec4(c/n,a);}
`;
const STATIC_VS = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aM;layout(location=4)in float aB;
uniform vec3 uChunk;uniform float uTime,uWind;uniform vec2 uWOrg,uWindV,uDrift;out vec3 vP,vL,vN;out vec4 vC;flat out ivec4 vM;flat out int vB,vT;
#ifdef SHADOW
uniform mat4 uSM;
#else
uniform sampler2D uTread;uniform vec3 uTreadO;
#endif
void main(){vec3 p=aP+uChunk;vL=aP;vM=ivec4(aM*255.+.5);vT=vM.z>>5;vM.z&=31;
 if((vM.y&1)!=0&&dot(uWindV,uWindV)>0.){float gu=vn((p.xy+uWOrg-uDrift)*.045),h=min(aP.z,5.);p.xy+=uWindV*(.012+.05*gu*gu)*h+uWindV.yx*vec2(-1,1)*sin(uTime*(1.7+length(uWindV)*.35)+p.x*.9+p.y*.7)*.016*h;}
 else if((vM.y&1)!=0){float w=sin(uTime*1.7+p.x*.9+p.y*.7)*.06*uWind*min(aP.z,5.);p.x+=w;p.y+=w*.6;}
 #ifndef SHADOW
 if((vM.y&1)!=0&&uTreadO.z>0.&&aP.z>0.&&aP.z<3.2){vec2 q=(p.xy-uTreadO.xy)*uTreadO.z;if(q==clamp(q,0.,1.)){vec2 b=texture(uTread,q).rg*2.-1.004;float k=min(length(b),1.)*smoothstep(3.2,1.2,aP.z);if(k>.03){p.xy+=normalize(b)*k*min(aP.z,1.4)*.85;p.z-=k*k*.8*min(aP.z,1.6);}}}
 #ifdef WAVE
 if((vM.y&1)!=0)p=wave(p,aP.z);
 #endif
 #endif
 vP=p;vN=aN.xyz;vC=aC;vB=int(aB);if((vM.y&128)!=0){vL=vec3(mod(aB,1024.),floor(aB/1024.),0)/384.;vB=0;} // plants (src/flora) bring their place in the picture along
#ifdef SHADOW
 gl_Position=uSM*vec4(p,1);if(aN.w>.5)gl_Position=vec4(3,3,3,1);
#else
 gl_Position=proj(p);if(aN.w<-.5)gl_Position=vec4(3,3,3,1);
#endif
}`;
const CUT = `uniform vec4 uCut[4];uniform vec3 uPl;uniform vec2 uPlS;uniform float uPlD,uReveal;
in vec3 vP,vL,vN;in vec4 vC;flat in ivec4 vM;flat in int vB,vT;/* 1: a thing, not a part of a building */uniform float uWin,uWet,uLv,uBase,uLamps;
#ifdef RELIEF
uniform float uRelief;${RELIEF}
#endif
`;
/** The size of each window picture is read when the program is built, so prepareArt() has to run before the renderer is made. */
const wsz = (n: string) => { const u = FUV[T[n]]; return `vec2(${(u[2] * 96).toFixed(1)},${(u[3] * 96).toFixed(1)})`; };
const STATIC_FS = () => HEAD + GOUT + CUT + CALM + `
void main(){
#ifdef PANES
 if(int(vC.r*255.+.5)!=6)${PANE}
#endif
 vec3 n=normalize(vN);vec3 q=tuv(vL,n);if(n.z>.6&&n.z<.985&&abs(n.x)>abs(n.y))q.xy=q.yx;if((vM.y&128)!=0)q=vL;bool fr=vM.x>=${F0}&&vM.x<${FL0};
#ifdef PRESS
 if(fr&&vM.z==9&&!pressMark(vP,vC.b))discard;
#endif
#ifdef PATINA
 vec4 pc=vec4(0);if(!fr)q=patPiece(q,n,vM,pc);float pd=patDepth(vM.x);
#else
 const float pd=1.;
#endif
 vec4 t=fr?texture(uTex,vec3(vC.rg,float(vM.x))):calm(vec3(q.xy*.5,float(vM.x)),(vM.y&128)!=0?uFar.y:uFar.x);if(t.a<.4&&(vM.y&8)==0)discard;if(!fr)t.rgb*=1.5;
#ifndef SHADOW
 float dz=bay(gl_FragCoord.xy+uCamS);bool cutTop=false;
 for(int i=0;i<4;i++)if(vB>0&&float(vB)==uCut[i].x){float k=uCut[i].y;
  if(k>dz&&(uBase>.5||vM.z==1&&vP.z>.5))discard;
  if(vM.z==2&&vP.z>mix(9.,.75,k))discard; if(vM.z==3&&vP.z>mix(9.,2.55,k))discard;if(vM.z==5&&k>dz)discard;}
 float d=(vP.x+vP.y)*C*K+.5*vP.z;
 if((vM.z!=0&&vM.z!=9||uBase>.5&&vB>0)&&vP.z>((vM.y&128)!=0?.25:.7)+uPl.z&&d>uPlD+((vM.y&128)!=0?.4:1.1)&&vP.x+vP.y>uPl.x+uPl.y-.42&&((vM.y&128)!=0||dot(vP.xy-uPl.xy,n.xy)*(dot(n,vec3(.6124,.6124,.5))<0.?-1.:1.)>-.3*length(n.xy)-.01)){vec2 s=(gl_FragCoord.xy-uRes*.5+uCamS)-uPlS;s.y*=.85;float r=length(s);if(r<uReveal*(vM.z==7?.38:1.)*(.82+.3*dz))discard;}
 vec3 col=(fr||t.a<.7?t.rgb:vC.rgb*t.rgb);float em=vC.a,wr=0.;
 if(fr){float lu=max(t.r,max(t.g,t.b));em=vC.a*smoothstep(.62,.95,lu);if(vC.b>0.&&vM.z!=9)col*=mix(vec3(1),.55+.9*vec3(h21(vec2(float(vB),3.)),h21(vec2(float(vB),5.)),h21(vec2(float(vB),7.))),step(.35,h21(vec2(float(vB),9.)))*vC.b);}
 if((vM.y&8)!=0){vec2 u=abs(n.x)>.5?vL.yz:vL.xz;float hb=h21(vec2(float(vB&1023),floor(u.x*.5)+3.+uLv*16.)),on=(vM.y&16)!=0?0.:step(hb,uWin);vec2 w=vec2(fract(u.x),1.-(u.y-.95)/1.1);if(n.x>.5||n.y<-.5)w.x=1.-w.x;
  int kd=int(vC.r*255.+.5),la=kd==1?${T.winward}:kd==2?${T.winglass}:kd==3?${T.winshop}:kd==4?${T.winarch}:kd==5?${T.winbroken}:kd==6?${T.winboards}:on>.5?${T.winblinds}:${T.wincurtain};vec2 sz=kd==1?${wsz('winward')}:kd==2?${wsz('winglass')}:kd==3?${wsz('winshop')}:kd==4?${wsz('winarch')}:kd==5?${wsz('winbroken')}:kd==6?${wsz('winboards')}:on>.5?${wsz('winblinds')}:${wsz('wincurtain')};
  vec4 f=texture(uTex,vec3(w*sz/96.,float(la)));if(f.a<.5)f.rgb=vC.g>0.?vec3(.30,.20,.18):vec3(.55,.5,.44);float lu=max(f.r,max(f.g,f.b));bool own=kd==0||kd>4;
  vec3 dim=f.rgb*vec3(.42,.47,.66)+vec3(.02,.03,.07);col=own?f.rgb:mix(dim,f.rgb,on);em=on*(kd>4?0.:own?smoothstep(.5,.95,f.r)*.62:.12+.5*smoothstep(.45,.9,lu));
  if(kd==2&&on<.5)col=f.rgb*vec3(.62,.62,.78);}
 if((vM.y&64)!=0)em*=uLamps;float wt=(vM.y&4)!=0?1.:(vM.y&32)!=0?uWet*.45:0.;vec3 geo=n;
#ifdef RELIEF
 if(!fr&&(vM.y&137)==0)n=bump(n,vec3(q.xy*.5,float(vM.x)),1.5*uRelief*pd,n.z>.6&&n.z<.985&&abs(n.x)>abs(n.y));
#endif
#ifdef PATINA
 if(!fr&&(dot(geo,vec3(.6124,.6124,.5))>=0.||vM.z==4||(vM.y&2)!=0)){float pw=wt;patWear(col,pw,n,t.rgb,vP,q,geo,vM,pc);wt=max(wt,pw);}
#endif
#ifdef RELIEF
 if(dot(geo,vec3(.6124,.6124,.5))<0.&&vM.z!=4&&(vM.y&2)==0){col=vec3(.075,.07,.11);em=0.;n=geo=vec3(0,0,1);}vec2 oc=octE(geo);
 o0=vec4(col,em);o1=vec4(n*.5+.5,oc.x);o2=vec4(wt,(vM.w&1)!=0?1.:0.,(vM.y&128)!=0?.6:vT>0?.4:.5,oc.y);
#else
 if(dot(geo,vec3(.6124,.6124,.5))<0.&&vM.z!=4&&(vM.y&2)==0){col=vec3(.075,.07,.11);em=0.;n=vec3(0,0,1);}
 o0=vec4(col,em);o1=vec4(n*.5+.5,1);o2=vec4(wt,(vM.w&1)!=0?1.:0.,(vM.y&128)!=0?.6:vT>0?.4:.5,0);
#endif
#endif
}`;
const GROUND_VS = HEAD + `uniform vec3 uChunk;out vec2 vL;out vec2 vP;
#ifdef WET
${BED}out vec3 vB;const vec2 Q[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));void main(){int c=gl_VertexID/6;vec2 q=(vec2(c&63,c>>6)+Q[gl_VertexID%6])*.5;vL=q;vP=q+uChunk.xy;vB=vec3(vP,uChunk.z+bedZ(vP));gl_Position=proj(vB);}
#else
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*32.;vL=q;vP=q+uChunk.xy;gl_Position=proj(vec3(vP,uChunk.z));}
#endif
`;
const GROUND_FS = HEAD + GOUT + `uniform sampler2D uMat;uniform vec3 uGC[128];uniform vec3 uGT[24];uniform vec2 uWOrg;uniform float uWet,uTime,uFrost,uPool;in vec2 vL,vP;
#ifdef WET
${BED_FS}
#endif
#ifdef RELIEF
uniform float uRelief;` + RELIEF + `
#endif
` + CALM + WAVE_GLSL + `float bank(ivec2 q){vec4 a=texelFetch(uMat,clamp(q,0,33),0);return int(a.r*255.+.5)==${T.water}?float((int(a.g*255.+.5)>>1)&31):0.;}
bool fitted(int m){return ${FITTED.map((m) => 'm==' + m).join('||')};}
bool soft(int m){return ${[...new Set([...SOFT, T.water, T.frost, T.char])].map((m) => 'm==' + m).join('||')};}
void main(){vec2 wp=vP+uWOrg;vec2 tx=floor(vL*16.)/16.+.03;vec4 a=texelFetch(uMat,ivec2(vL)+1,0);int m=int(a.r*255.+.5);int fl=int(a.g*255.+.5);if((fl&64)!=0)discard;float damp=0.;
 if(soft(m)){vec2 wq=floor(wp*16.);vec2 j=vec2(h21(wq),h21(wq+71.))-.5;j=j*.7+vec2(vn(wp*1.3)-.5,vn(wp*1.3+40.)-.5)*1.1;ivec2 q=ivec2(floor(tx+j))+1;vec4 b=texelFetch(uMat,clamp(q,0,33),0);int mb=int(b.r*255.+.5);if(soft(mb))m=mb;
  if(m!=${T.water}){j=vec2(vn(wp*2.1+11.)-.5,vn(wp*2.1+53.)-.5)*2.6+(vec2(h21(wq+5.),h21(wq+83.))-.5)*.8;vec4 e=texelFetch(uMat,clamp(ivec2(floor(tx+j))+1,0,33),0);if(int(e.r*255.+.5)==${T.water})damp=1.;}}
 else if((fl&1)==0&&(m==${T.asphalt}||m==${T.asphalt2})){vec2 wq=floor(wp*16.);vec2 j=(vec2(h21(wq),h21(wq+71.))-.5)*.3+vec2(vn(wp*2.7)-.5,vn(wp*2.7+40.)-.5)*.5;vec4 b=texelFetch(uMat,clamp(ivec2(floor(tx+j))+1,0,33),0);int mb=int(b.r*255.+.5);if(soft(mb)&&mb!=${T.water})m=mb;}
 bool ind=(fl&1)!=0;vec2 tq=vL*.5;if(!ind){vec2 wq=floor(wp*12.);vec2 ce=floor(wp*.37+(vec2(vn(wp*1.7),vn(wp*1.7+31.))-.5)*.9+(vec2(h21(wq),h21(wq+9.))-.5)*.16);if(m==${T.asphalt}&&vn(wp*.16+5.)+h21(ce)*.25>.90)m=${T.asphalt2};if(!fitted(m))tq+=floor(vec2(h21(ce+3.),h21(ce+17.))*48.)/48.;}
#ifdef PATINA
 vec4 pc=vec4(0);patTile(tq,m,wp,ind,pc);float pd=patDepth(m);
#else
 const float pd=1.;
#endif
 vec3 t=calm(vec3(tq,float(m)),uFar.x).rgb*1.5;vec3 c=t*uGC[m];
 if(ind)c=t*uGT[(fl>>1)&31];else{float v=vn(wp*.13);float v2=vn(wp*.55);c*=.86+.26*v;if(m==${T.grass}){c=mix(c,c*vec3(1.13,1.03,.86),smoothstep(.45,.8,v2));}
  if(uFrost>0.&&(m==${T.grass}||m==${T.dirt}||m==${T.leaflitter}||m==${T.crop})&&vn(wp*.9)+h21(floor(wp*16.))*.35>1.25-uFrost)c=mix(c,vec3(.72,.8,.86),.6);}
#ifdef PATINA
 patGround(c,t,tq,wp,m,ind,pc);
#endif
 float w=0.;vec3 n=vec3(0,0,1);vec2 pn=vec2(0);
#ifdef WET
 vec3 bn=normalize(cross(dFdx(vB),dFdy(vB)));if(bn.z<0.)bn=-bn;if(m==${T.water}){n=bn;c=bed(wp,vL,bn);}
 else
#endif
 if(!ind){float p=vn(wp*.42)*.65+vn(wp*1.1+9.)*.35;float hard=soft(m)?.0:1.;float pe=uPool<0.?.56:mix(.74,.5,uPool),pw=max(uWet,uPool);
#ifdef PATINA
  pe+=patPool(t,m);
#endif
  float pud=smoothstep(pe,pe+.04,p+(hard-.5)*.06);w=uWet*hard*.30+pw*pud*.7*(soft(m)?.6:1.);c*=1.-.42*(uWet*hard*.6+pw*pud*.4);
  if(m==${T.water}&&uSea.x>0.){w=1.;vec2 lp=floor(vL*16.)/16.,g=lp-.5,q=floor(g),k=g-q;vec2 pp=lp+vP-vL,wq=floor(wp*16.)/16.;
   float d=.5*mix(mix(bank(ivec2(q)+1),bank(ivec2(q)+ivec2(2,1)),k.x),mix(bank(ivec2(q)+ivec2(1,2)),bank(ivec2(q)+2),k.x),k.y),o=clamp(d/${OPEN.toFixed(1)},0.,1.);o=.12+.88*o*o*(3.-2.*o);
   vec3 s=swell(pp)*uSea.x*o;float rp=vn(wq*vec2(1.6,1.1)+uTime*vec2(.35,-.22))+vn(wq*vec2(2.9,3.3)-uTime*vec2(.3,.5))-1.;s.xy+=rp*(.05+.06*uSea.x);
   float ri=0.;for(int i=0;i<uRings;i++){vec4 R=uRing[i];float a=length(pp-R.xy)-R.z,e=max(0.,1.-abs(a)/(.2+R.z*.1));ri+=e*R.w;}
   float hi=s.z/uSea.x,li=dot(s.xy,vec2(-.72,-.52));vec3 deep=uGC[m]*mix(vec3(1.22,1.2,1.02),vec3(.7,.78,.95),smoothstep(.3,4.5,d));c=deep*(1.+floor((li*2.6+hi*o*.5)*6.+.5)/6.*.8+.16*step(.62,rp));
   float cr=smoothstep(.22,.7,hi/o)*uSea.y*o,fo=vn(wq*vec2(1.3,2.1)+uTime*.12)*.65+vn(wq*4.7-uTime*.3)*.35;float br=.28+.22*sin(uTime*.9+vn(wq*.35)*7.)+uSea.x*.35,ed=1.-smoothstep(br*.5,br+.25,d);
   float wh=max(max(step(1.-cr*.7,fo),step(.52,ed*(.55+fo*.7))*.55),step(.36,ri*fo*1.7)*min(1.,.45+ri*.5));c=mix(c,vec3(.74,.8,.84),clamp(wh,0.,1.)*.75);n=normalize(vec3(clamp(-s.xy,-.3,.3),1));w=1.-.75*wh;}
  else if(m==${T.water}){w=1.;float r=sin(wp.x*3.+uTime*1.1+vn(wp*2.+uTime*.3)*6.);c=uGC[m]*(.8+.25*step(.86,r)+.1*vn(wp*3.-uTime*.4));n=normalize(vec3(r*.05,0,1));}
  if(m==${T.mud})w=max(w,.5*pud);c*=1.-.24*damp;w=max(w,.22*damp);
#ifdef PRESS
  if(m!=${T.water}){press(vP,wp,m,t,pud,c,w,pn);
#ifndef RELIEF
   n=normalize(vec3(-pn,1));
#endif
  }
#endif
 }
#ifdef RELIEF
#ifdef WET
 if(m==${T.water}){vec2 g=slope(vec3(vL*.5,float(bedT())),.9*uRelief);n=normalize(n-vec3(g*.6,0));}else
#endif
 if(m!=${T.water}){vec2 g=slope(vec3(tq,float(m)),1.1*uRelief*pd)*(1.-smoothstep(.5,.9,w));n=normalize(vec3(-clamp(g,-.3,.3)-pn,1));}
 o0=vec4(c,0);o1=vec4(n*.5+.5,.5);o2=vec4(w,ind?1.:0.,0,.5);
#else
 o0=vec4(c,0);o1=vec4(n*.5+.5,1);o2=vec4(w,ind?1.:0.,0,0);
#endif
}`;
const INST_VS = HEAD + `layout(location=0)in vec3 aP;layout(location=1)in vec3 aN;layout(location=2)in vec3 iX;layout(location=3)in vec3 iY;layout(location=4)in vec3 iZ;layout(location=5)in vec3 iO;layout(location=6)in vec4 iC;layout(location=7)in vec4 iE;
out vec3 vN,vL,vLN,vW;flat out vec4 vC,vE;
#ifdef SHADOW
uniform mat4 uSM;
#endif
#ifdef PLANAR
uniform vec3 uLP;
#endif
void main(){vec3 p=iX*aP.x+iY*aP.y+iZ*aP.z+iO;vec3 s=vec3(length(iX),length(iY),length(iZ))+1e-5;vN=iX*aN.x/(s.x*s.x)+iY*aN.y/(s.y*s.y)+iZ*aN.z/(s.z*s.z);vL=aP*s;vLN=aN;vC=iC;vE=iE;vW=p;
#ifdef SHADOW
 gl_Position=uSM*vec4(p,1);if(iE.w>=1.5||iE.z>.5)gl_Position=vec4(3,3,3,1);
#elif defined(PLANAR)
 float z=clamp(p.z,0.,uLP.z*.88);float up=.5*(abs(iX.z)+abs(iY.z)+abs(iZ.z)),hi=uLP.z*.8,off=length(iO.xy-uLP.xy);if(iO.z<-.4||iO.z-up>hi&&off<.5||iO.z+up>hi&&off<.15){gl_Position=vec4(3,3,3,1);return;}/* the lamp's own head and post would lie on the ground as a huge patch */vec2 g=uLP.xy+(p.xy-uLP.xy)*uLP.z/(uLP.z-z);gl_Position=proj(vec3(g,0));gl_Position.z=0.;if(iE.w>=1.5||iE.z>.5)gl_Position=vec4(3,3,3,1);
#else
 gl_Position=proj(p);
#endif
}`;
const INST_FS = HEAD + GOUT + `
#ifdef RELIEF
${RELIEF}
#endif
in vec3 vN,vL,vLN,vW;flat in vec4 vC,vE;
void main(){vec3 n=normalize(vN),geo=n;vec3 q=tuv(vL,vLN);vec4 k=vC;float wt=0.;
#ifdef PELT
 vec4 t=vE.x<0.?pelt(-vE.x-1.,q,vL,vLN,vW,k,n,wt):texture(uTex,vec3(q.xy,vE.x));
#else
 vec4 t=texture(uTex,vec3(q.xy,vE.x));
#endif
 if(t.a<.4)discard;t.rgb*=1.5;if(vE.z>bay(gl_FragCoord.xy+uCamS))discard;
 float fl=fract(vE.w*.5)*2.;if(fl>1.)fl=1.;vec3 c=mix((t.a<.7?t.rgb:k.rgb*t.rgb),vec3(1,.96,.88),fl*.85);o0=vec4(c,max(k.a,fl*.8));o1=vec4(n*.5+.5,1);int id=int(vE.y*.5+.01);o2=vec4(wt,vE.y-2.*float(id),vE.w>=3.5||vE.w>=1.5&&vW.z<.06?0.:float(192+id)/255.,0); // from 192 up it is a thing, and which one: see tag in parts.ts
#ifdef RELIEF
 vec2 oc=octE(geo);o1.a=oc.x;o2.a=oc.y;
#endif
}`;
const FLAT_FS = HEAD + `out vec4 o;void main(){o=vec4(1);}`;
const NULL_FS = HEAD + `flat in vec4 vE;void main(){}`;
const FS_VS = `#version 300 es
void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
const GB = `uniform sampler2D g0,g1,g2,gz;`;
const AMB_FS = HEAD + GB + `uniform sampler2DShadow uSun;uniform mat4 uSM;uniform vec3 uSunD,uSunC,uAmb,uInAmb;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float z=texelFetch(gz,i,0).r;if(z>=1.){o=vec4(0);return;}vec4 a=texelFetch(g0,i,0);vec3 n=normalize(texelFetch(g1,i,0).xyz*2.-1.);vec4 e=texelFetch(g2,i,0);vec3 P=unproj(gl_FragCoord.xy,z);
 vec3 amb=mix(uAmb*(.62+.38*n.z+.12*n.x),uInAmb*(.75+.25*n.z),e.g);if(e.b>.75)amb*=1.34;float s=0.;float nl=dot(n,uSunD);
 if(nl>0.){vec4 q=uSM*vec4(P+n*.06,1);q.xyz=q.xyz*.5+.5;s=(q.x<0.||q.x>1.||q.y<0.||q.y>1.)?1.:texture(uSun,vec3(q.xy,q.z-.0012));}
 o=vec4(amb+uSunC*max(nl,0.)*s,1);}`;
const LIGHT_VS = HEAD + `layout(location=0)in vec4 lA;layout(location=1)in vec4 lB;layout(location=2)in vec4 lC;layout(location=3)in vec3 lD;flat out vec4 A,B,D;flat out vec3 F;
void main(){A=lA;B=lB;D=lC;F=lD;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 c=proj(vec3(lA.xy,lD.x));vec2 e=vec2(lA.w*uPpm*1.02,lA.w*uPpm*.52);vec2 s=q*e;if(q.y>0.)s.y+=max(4.5,lA.z-lD.x)*K*uPpm;if(lD.y<-500.){c=proj(lA.xyz);s=q*e.x;}gl_Position=vec4(c.xy+s/(uRes*.5),0,1);}`;
const LIGHT_FS = HEAD + GB + `uniform sampler2D uPol,uSh0,uSh1,uSh2,uSh3;flat in vec4 A,B,D;flat in vec3 F;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float z=texelFetch(gz,i,0).r;if(z>=1.)discard;vec3 P=unproj(gl_FragCoord.xy,z);vec3 L=A.xyz-P;float r=length(L);if(r>A.w||P.z<F.y||P.z>F.z)discard;vec3 n=normalize(texelFetch(g1,i,0).xyz*2.-1.);
 vec2 q=P.xy+n.xy*.22-A.xy;float ql=length(q);float an=atan(q.y,q.x);float ra=texelFetch(uPol,ivec2(int((an/6.2831853+1.)*${POL}.)%${POL},int(D.x+.5)),0).r;if(P.z<F.x+2.75&&ql>ra+.1)discard;
 float at=1.-r/A.w;at=at*at*(1.+1.4*exp(-r*1.3));float nl=max(dot(n,L/r),0.);nl=mix(nl,1.,.22);
 if(D.z>0.){float da=abs(mod(an-D.y+9.42477,6.2831853)-3.14159265);at*=smoothstep(D.z,D.z*.72,da)*smoothstep(.1,.9,ql);}
 if(D.w>=0.&&P.z<.3){int c=int(D.w+.5);vec4 m=c<4?texelFetch(uSh0,i,0):c<8?texelFetch(uSh1,i,0):c<12?texelFetch(uSh2,i,0):texelFetch(uSh3,i,0);at*=1.-.93*m[c&3];}
 o=vec4(B.rgb*B.a*at*nl,1);}`;
const LIT_FS = HEAD + GB + `uniform sampler2D uL;uniform float uEm;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(g0,i,0);float z=texelFetch(gz,i,0).r;if(z>=1.){o=vec4(.03,.04,.07,0);return;}vec3 l=texelFetch(uL,i,0).rgb;
 float m=max(max(l.r,l.g),l.b)+1e-4;float b=bay(gl_FragCoord.xy+uCamS)-.5;float q=max(floor(sqrt(m)*18.+b*.75+.5)/18.,.0);q*=q;l*=q/m;vec3 c=a.rgb*l;c=mix(c,a.rgb*(1.15+uEm*.5),a.a);o=vec4(c,a.a);}`;
const BLUR_FS = `#version 300 es
precision highp float;uniform sampler2D uS;uniform vec2 uD;uniform float uTh;out vec4 o;
void main(){vec2 s=vec2(textureSize(uS,0));vec2 uv=gl_FragCoord.xy*uD.y/s;vec3 c=vec3(0);float w=0.;for(int i=-5;i<=5;i++){float k=exp(-float(i*i)*.09);vec2 d=uTh>0.?vec2(float(i)*2.,0):vec2(0,float(i));vec4 t=texture(uS,uv+d/s);vec3 v=uTh>0.?max(t.rgb-uTh,0.)+t.rgb*t.a*.5:t.rgb;c+=v*k;w+=k;}o=vec4(c/w,1);}`;
const WET_FS = HEAD + GB + `uniform sampler2D uLit;uniform float uTime,uWet,uRain,uInk;uniform vec2 uWOrg;uniform vec3 uFogC;out vec4 o;
float ld(ivec2 i){return uCamD-(texelFetch(gz,i,0).r*2.-1.)*90.;}
/* which moving thing, -1 for one that belongs to the place, 0 for ground, walls and plants */int thing(ivec2 q){float b=texelFetch(g2,q,0).b;return b>.3&&b<.45?-1:max(int(b*255.+.5)-192,0);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy),mx=ivec2(uRes)-1;float z=texelFetch(gz,i,0).r;vec4 lit=texelFetch(uLit,i,0);vec3 c=lit.rgb;if(z>=1.){o=lit;return;}
 vec4 e=texelFetch(g2,i,0);vec3 n=texelFetch(g1,i,0).xyz*2.-1.;float d=ld(i);float gz0=unproj(gl_FragCoord.xy,z).z;
 // wet ground mirrors whatever stands above it, torn into rows the way water tears it
 if(e.r>.02&&n.z>.9){vec2 sp=gl_FragCoord.xy+uCamS;float row=floor(sp.y*.5);float tr=h21(vec2(row,floor(sp.x/11.)))-.5;float sw=vn(vec2(sp.x*.06,sp.y*.22+uTime*(.25+uRain*2.6)))-.5;
  float str=1.+tr*.10+sw*(.10+.16*uRain);int ox=int((sw*2.6+tr*1.2)*(1.+uRain));vec3 rf=vec3(0);float hit=0.;
  for(int k=2;k<168;k+=3){ivec2 q=ivec2(i.x+ox,i.y+k);if(q.y>mx.y||q.x<0||q.x>mx.x)break;float zq=texelFetch(gz,q,0).r;if(zq>=1.)continue;vec3 Q=unproj(vec2(q)+.5,zq);float qz=Q.z-gz0;float need=2.*qz*K*uPpm*str;if(qz>.05&&abs(need-float(k))<3.8){vec4 r4=texelFetch(uLit,q,0);rf=r4.rgb*(.62+r4.a*1.1);hit=1.;break;}}
  float gap=step(.24+.2*uRain,h21(vec2(row*3.+floor(uTime*(1.+uRain*5.)+h21(vec2(row,7.))*9.),floor(sp.x/7.))));float fr=e.r*mix(.52,.92,gap);c=mix(c,c*.42+rf*1.18,hit*fr);if(hit<.5)c+=uFogC*vec3(.10,.13,.22)*1.5*e.r*(.6+.8*vn(sp*vec2(.03,.12)));}
 // pixel edges. From far away a moving thing high above what lies behind it gets a dark contour (far)
 float ed=0.,hi=0.,far=0.,ink=0.,rim=0.;int me=thing(i);
 // The outline. It lies outside, on what is behind, so a thin arm keeps its colour. Nothing where feet meet the ground, for there the ground is nearer. On a dark background, where black is lost, the edge of the thing itself catches some light
 if(uInk>0.)for(int k=0;k<4;k++){ivec2 q=clamp(i+(k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),mx);int it=thing(q);if(it==0&&me<=0||it<0&&me<0)continue;float dq=ld(q)-d;
  if(it<0&&dq>.1&&thing(clamp(i+i-q,ivec2(0),mx))>=0)ink=max(ink,.8); // the other side is looked at too, or the holes of a thing that is fading out would fill up
  if(it>0&&dq>(it==me?1.6:.1))ink=1.;if(me>0&&it!=me&&dq<-.1&&k!=3){vec3 b=texelFetch(uLit,q,0).rgb;rim=max(rim,1.-smoothstep(.02,.09,dot(b,vec3(.3,.5,.2))));}}
 if(e.b>.2){for(int k=0;k<4;k++){ivec2 q=clamp(i+(k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),mx);float dq=ld(q);if(d-dq>.28&&(k!=3)&&(uInk<=0.||me==0||thing(q)==me))ed=1.;if(e.b>.75&&uInk<=0.&&uPpm<${(FAR * Math.SQRT2).toFixed(2)}&&d-dq>2.5){ivec2 w=i-(q-i);if(d-ld(clamp(w,ivec2(0),mx))<1.5&&d-ld(clamp(w+w-i,ivec2(0),mx))<1.5)far=1.;}if(e.b>.75&&dq-d>.5&&(k==2||k==0))hi=max(hi,.9);vec3 nq=texelFetch(g1,q,0).xyz*2.-1.;if(abs(d-dq)<.2&&n.z>.6&&nq.z<.4&&k==3)hi=max(hi,.55);}}
 float str=e.b>.75?mix(.62,.5,uInk):e.b>.55?.2:mix(.42,.66,uInk);c*=1.-ed*str*(1.-lit.a);c=c*(1.+hi*.55)+hi*(1.-ed)*(e.b>.75?.05:.012)*vec3(.7,.8,1.2)*(1.-lit.a);c=mix(c,vec3(.10,.035,.12),far*.9);
 c+=vec3(.10,.13,.20)*rim*uInk*(1.-lit.a);ink*=uInk;c=mix(c,vec3(.004,.003,.008),ink);
 o=vec4(c,lit.a*(1.-ink));}`;
// long broken streaks under every lamp on wet ground
const GLINT_VS = HEAD + `layout(location=0)in vec4 lA;layout(location=1)in vec4 lB;layout(location=2)in vec4 lC;layout(location=3)in vec3 lD;flat out vec4 A,B,D;flat out vec3 S;
void main(){A=lA;B=lB;D=lC;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 c=proj(vec3(lA.xy,lD.x));vec2 px=(c.xy*.5+.5)*uRes;float L=2.*min(lA.z-lD.x,5.4)*K*uPpm;S=vec3(px,L);vec2 a=px+vec2(q.x*15.,q.y>0.?8.:-L*1.12-8.);gl_Position=lB.w*(lA.z-lD.x)<.12||lC.z>0.?vec4(3,3,3,1):vec4(a/(uRes*.5)-1.,0,1);}`;
const GLINT_FS = HEAD + GB + `uniform sampler2D uPol;uniform float uTime,uRain;flat in vec4 A,B,D;flat in vec3 S;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 e=texelFetch(g2,i,0);if(e.r<.03||e.g>.5)discard;float z=texelFetch(gz,i,0).r;if(z>=1.||texelFetch(g1,i,0).z<.94)discard;vec3 P=unproj(gl_FragCoord.xy,z);
 vec2 q=P.xy-A.xy;float ql=length(q);float an=atan(q.y,q.x);float ra=texelFetch(uPol,ivec2(int((an/6.2831853+1.)*${POL}.)%${POL},int(D.x+.5)),0).r;if(ql>ra+.1)discard;
 vec2 sp=gl_FragCoord.xy+uCamS;float dy=(S.y-gl_FragCoord.y)/S.z;float row=floor(sp.y*.5);float t=floor(uTime*(1.2+uRain*6.)+h21(vec2(row,3.))*7.);float r1=h21(vec2(row,t)),r2=h21(vec2(row*1.7,t+9.));
 float w=(2.2+5.*r1*r1)*mix(.7,1.25,smoothstep(.2,.9,dy));float x=abs(gl_FragCoord.x-S.x+(r2-.5)*5.);float a=x<w*.45?1.:x<w?.5:x<w*1.7?.16:0.;a*=step(.16,r2);
 float f=smoothstep(-.06,.16,dy)*(1.-smoothstep(.86,1.12,dy))*(.45+.55*smoothstep(.3,.85,dy));o=vec4(B.rgb*min(B.a,2.)*a*f*min(e.r*1.7,1.)*.85*min(A.w/7.,1.3),0);}`;
const FINAL_FS = HEAD + GB + `
#ifdef RELIEF
${CURVE}
#endif
uniform sampler2D uLit,uBlm,uVis;uniform vec3 uPl;uniform float uTime,uWet,uRain,uFog,uFlash,uHurt,uSat,uReveal,uVio;uniform vec2 uWOrg;uniform vec3 uFogC;out vec4 o;
float ld(ivec2 i){return uCamD-(texelFetch(gz,i,0).r*2.-1.)*90.;}
void main(){ivec2 i=ivec2(gl_FragCoord.xy),mx=ivec2(uRes)-1;float z=texelFetch(gz,i,0).r;vec4 lit=texelFetch(uLit,i,0);vec3 c=lit.rgb;if(z>=1.){o=vec4(.03,.04,.07,1);return;}
 vec4 e=texelFetch(g2,i,0);vec3 P=unproj(gl_FragCoord.xy,z);vec3 n=texelFetch(g1,i,0).xyz*2.-1.;float d=ld(i);
 // what the survivor cannot see
 vec2 q=P.xy+n.xy*.3-uPl.xy;float an=atan(q.y,q.x);float vr=texelFetch(uVis,ivec2(int((an/6.2831853+1.)*${VIS}.)%${VIS},0),0).r;float ql=length(q);
 float un=P.z>2.7&&e.g<.5?0.:smoothstep(vr+.05,vr+.4,ql);float bd=bay(gl_FragCoord.xy+uCamS);un=clamp(floor(un*4.+bd)/4.,0.,1.)*uVio;
 float gy=dot(c,vec3(.3,.5,.2));c=mix(c,vec3(.30,.28,.46)*(.10+gy*.95)+c*.16,un*.86);
#ifdef RELIEF
 c+=texture(uBlm,gl_FragCoord.xy/uRes).rgb*uGlow*(1.-un*.8);
#else
 c+=texture(uBlm,gl_FragCoord.xy/uRes).rgb*.55*(1.-un);
#endif
 // mist and rain are drawn by modules/atmosphere
 c+=vec3(.75,.82,1.)*uFlash*(.35+.4*max(n.z,0.))*(1.-.7*e.g);
 vec2 v=gl_FragCoord.xy/uRes-.5;float vg=dot(v,v);c*=1.-vg*.55;c=mix(c,c*vec3(1.1,.35,.35)+vec3(.10,0,.01)*vg*3.,uHurt*smoothstep(.08,.45,vg));
 float g=dot(c,vec3(.3,.55,.15));c=max(mix(vec3(g),c,uSat*1.16),0.);
#ifdef RELIEF
 c=curve(c);
#else
 c=c/(1.+max(max(c.r,c.g),c.b)*.22)*1.18;
#endif
 c=pow(max(c,0.),vec3(.9));c+=vec3(.018,.026,.062)*(1.-smoothstep(0.,.30,g));
 c=floor(c*60.+bd)/60.;o=vec4(c,1);}`;
const OUT_FS = `#version 300 es
precision highp float;uniform sampler2D uW,uU;uniform float uS,uUS,uBright;uniform mat3 uCol;uniform vec2 uTxt;uniform vec2 uOff,uSize;uniform float uFade;out vec4 o;
// a text pixel that is not a whole number of screen pixels is mixed only on its edge
vec4 ui(vec2 q){q-=.5;vec2 i=floor(q),k=clamp((q-i-.5)*uUS+.5,0.,1.);ivec2 a=ivec2(i),m=ivec2(uTxt)-1;
#define U(x,y) texelFetch(uU,clamp(a+ivec2(x,y),ivec2(0),m),0)
 return mix(mix(U(0,0),U(1,0),k.x),mix(U(0,1),U(1,1),k.x),k.y);}
void main(){vec2 f=vec2(gl_FragCoord.x,gl_FragCoord.y);vec2 w=(f/uS)+1.+uOff;vec3 c=texelFetch(uW,ivec2(w),0).rgb*uFade;if(uBright!=1.)c=pow(c,vec3(1./uBright));vec4 t=ui(vec2(f.x,uSize.y-f.y)/uUS);c=mix(c,t.rgb/max(t.a,.001),t.a);
 if(uCol[0][0]!=1.||uCol[1][1]!=1.||uCol[2][2]!=1.)c=pow(clamp(pow(c,vec3(2.2))*uCol,0.,1.),vec3(1./2.2));o=vec4(c,1);}`;

export class Gfx {
  /** water that can be seen into, and mirrors: src/water */ water = new Water(this);
  /** the interface has a size of its own: US screen pixels for each of its UW x UH. uiWant is how much bigger than the picture it should be, k turns a place in the picture into one in the interface */ US = 2; UW = 640; UH = 360; /** how many dots the interface has for each of its own pixels, at most: setup.fine. Words and lines stay as blocky as they are, but a painting that is drawn smaller than it is keeps its detail */ uiFine = 1; /** and how many it has now */ UD = 1; uiWant = 1; k = 1; /** brightness of the picture, and a matrix over all colours (comfort.ts) */ bright = 1; colours = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  gl: WebGL2RenderingContext; W = 640; H = 360; S = 2; P: Record<string, any> = {}; tex: any = {}; fb: any = {}; tarr: WebGLTexture; quadIB: WebGLBuffer; ibN = 0;
  inst: { vao: WebGLVertexArrayObject; ib: WebGLBuffer; nv: number; cap: number }[] = []; polTex: WebGLTexture; visTex: WebGLTexture; lightVao: any; lightBuf: any; lightHt: any; empty: any;
  polar = new Float32Array(POL * MAXL); rows = new Rows(MAXL); /** the name of the graphics card */ card = ''; /** true when there is none, or the browser does not use it */ get software() { return /swiftshader|llvmpipe|software|basic render/i.test(this.card); } hdr = true; ui: HTMLCanvasElement; uiTex: WebGLTexture; SM = 3072; stats = { chunks: 0, lights: 0, parts: 0, sun: 0, faces: 0, draws: 0 }; lightMo: any;
  /** the lighting: what the player chose (0 Auto, 1 Low, 2 Medium, 3 High, 4 Full), what Auto takes, and `force` for tests and pictures, which goes before both */ want = 0; autoOf = () => 3; force = 0; private light: Lighting | null = null; private no3 = false;
  /** how black the outlines of people, animals, vehicles and things are, 0 to 1. The setting `lines` sets it */ ink = 1;
  /** single parts of the lighting that can be turned off, to compare */ show = { relief: true, soft: true, lamps: true, bounce: true, glow: true, tone: true };
  get level() { if (this.no3 || !this.hdr) return 1; return this.force || this.want || (this.software || this.lean ? 1 : clamp(Math.round(this.autoOf()), 1, 4)); }
  /** set timing, and ms holds the milliseconds of each pass on the graphics card, where the browser tells */ timing = false; ms: Record<string, number> = {}; private tm: any = null; private tq: { n: string; q: any }[] = [];
  private clock(n: string) { const gl: any = this.gl; if (this.tm) { gl.endQuery(this.tm.e); this.tm = null; } if (!this.timing) return; const E = gl.getExtension('EXT_disjoint_timer_query_webgl2'); if (!E) return; while (this.tq.length && gl.getQueryParameter(this.tq[0].q, gl.QUERY_RESULT_AVAILABLE)) { const t = this.tq.shift()!, v = gl.getQueryParameter(t.q, gl.QUERY_RESULT) / 1e6; if (!gl.getParameter(E.GPU_DISJOINT_EXT)) this.ms[t.n] = this.ms[t.n] === undefined ? v : this.ms[t.n] * .9 + v * .1; gl.deleteQuery(t.q); } if (!n || this.tq.length > 60) return; const q = gl.createQuery(); gl.beginQuery(E.TIME_ELAPSED_EXT, q); this.tm = { e: E.TIME_ELAPSED_EXT }; this.tq.push({ n, q }); }
  private plugs = new Map<string, Plug>(); /** what the programs with plugs in them were last built from, and whether that has changed */ private texts: Record<string, string> = {}; private stale = false; /** a plug did not run on this card: none is taken any more */ private noPlug = false;
  /** Puts code into the surface programs. The same def again replaces the plug that was there: other text builds the programs again before the next picture, the same text only takes the new `bind` */
  plug(p: Plug) { if (this.noPlug) return; const o = this.plugs.get(p.def); this.plugs.set(p.def, p); if (!o || !o.low !== !p.low || (['staticVS', 'staticFS', 'ground', 'parts'] as Texts[]).some(k => (o[k] || '') !== (p[k] || ''))) this.stale = true; }
  /** Takes it out again, which builds the programs once more. To switch a feature off while playing set one of its uniforms to 0 instead */
  unplug(def: Plug['def']) { if (this.plugs.delete(def)) this.stale = true; }
  /** the programs that plugs go into: vertex and fragment shader of each */
  private surfaces(relief: boolean): Record<string, [string, string]> { const d = (x: string, ...D: string[]) => x.replace('\n', '\n' + D.map(k => `#define ${k}\n`).join('')), R = relief ? ['RELIEF'] : [];
    const put = (x: string, k: Texts) => { for (const p of this.plugs.values()) { const t = p[k]; if (t && (relief || p.low)) x = d(x, p.def).replace('\nvoid main(){', () => '\n' + t + '\nvoid main(){'); } return x; };
    return { st: [put(STATIC_VS, 'staticVS'), put(d(STATIC_FS(), ...R), 'staticFS')], gr: [GROUND_VS, put(d(GROUND_FS, ...R), 'ground')], grW: [d(GROUND_VS, 'WET'), put(d(GROUND_FS, ...R, 'WET'), 'ground')], in: [INST_VS, put(d(INST_FS, ...R), 'parts')] }; }
  /** begins to build those programs again whose text has changed */
  private refit() { if (!this.stale) return false; this.stale = false; for (const [P, relief] of [[this.P, false], [this.light?.P, true]] as const) { if (!P) continue; const S = this.surfaces(relief); for (const n in S) { const id = (relief ? 'light.' : '') + n, t = S[n].join('\n'); if (!P[n] || this.texts[id] === t) continue; this.gl.deleteProgram(P[n].p); P[n] = this.prog(S[n][0], S[n][1], id); this.texts[id] = t; } } return true; }
  private noPlugs(why: any) { console.warn('Code plugged into the surfaces does not run on this graphics card, so all of it is left out.', why); this.noPlug = true; }
  /** lets the plugs set their uniforms in the program in use */
  private plugIn(pass: 'static' | 'ground' | 'parts', u: any, relief: boolean, s: Scene) { for (const p of this.plugs.values()) if ((relief || p.low) && (pass === 'static' ? p.staticVS || p.staticFS : p[pass])) p.bind(pass, u, this, s); }
  /** The better lighting, or null for level Low. When something does not build, the plugs go first; when it was not their fault they come back */
  private better(): Lighting | null { let had: Map<string, Plug> | null = null, why: any; for (;;) try { const X = this.best(); if (had) { if (X) for (const n in X.P) void X.P[n].u; /* throws for those that did not build before either */ this.noPlugs(why); } return X; } catch (e) { if (this.plugs.size) { had = this.plugs; why = e; this.plugs = new Map(); this.stale = true; continue; } console.warn('The better lighting does not run on this graphics card, so the plain one is used.', e); this.no3 = true; this.light = null; if (had) { this.plugs = had; this.stale = true; } return null; } }
  private best(): Lighting | null { if (this.refit()) this.built(); const q = this.level; if (!this.lean && (this.SM === 2048) !== q > 1) this.sunMap(q > 1 ? 2048 : 3072); if (q < 2) return null; if (!this.light) this.light = new Lighting(this, HEAD, POL); const d = (x: string, ...D: string[]) => x.replace('\n', '\n' + D.map(k => `#define ${k}\n`).join('')), S = this.light.P.st ? {} : this.surfaces(true); for (const n in S) this.texts['light.' + n] = S[n].join('\n'); this.light.ready(q, this.light.P.st ? {} : { ...S, stS: [d(STATIC_VS, 'SHADOW'), d(STATIC_FS(), 'SHADOW', 'PANES')], fin: [FS_VS, d(FINAL_FS, 'RELIEF')] }); this.built(); this.light.slopes(this.tarr, TL, F0, this.fresh); return this.light; }
  constructor(public cv: HTMLCanvasElement, ui: HTMLCanvasElement) {
    const gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: false }) as WebGL2RenderingContext;
    if (!gl) throw new Error('This game needs WebGL 2.');
    this.gl = gl; this.ui = ui; { const n = String(gl.getParameter(gl.RENDERER) || ''), x = /^(WebKit|Mozilla)/.test(n) ? gl.getExtension('WEBGL_debug_renderer_info') : null; this.card = x ? String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)) : n; } this.hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
    const p = (n: string, v: string, f: string, def = '') => { const D = (s: string) => def ? s.replace('\n', '\n' + def.split(',').map(d => `#define ${d}\n`).join('')) : s; this.P[n] = this.prog(D(v), D(f), n); };
    { const S = this.surfaces(false); for (const n of ['st', 'gr', 'in']) { p(n, S[n][0], S[n][1]); this.texts[n] = S[n].join('\n'); } } p('stS', STATIC_VS, STATIC_FS(), 'SHADOW'); p('inS', INST_VS, NULL_FS, 'SHADOW'); p('inP', INST_VS, FLAT_FS, 'PLANAR');
    p('amb', FS_VS, AMB_FS); p('li', LIGHT_VS, LIGHT_FS); p('lit', FS_VS, LIT_FS); p('bl', FS_VS, BLUR_FS); p('fin', FS_VS, FINAL_FS); p('wet', FS_VS, WET_FS); p('gli', GLINT_VS, GLINT_FS); p('out', FS_VS, OUT_FS);
    this.empty = gl.createVertexArray();
    // textures
    this.tarr = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tarr); gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, TL, TL, LAYERS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (let n = 0; n < TEX.length; n++) { const d = new Uint8Array(TL * TL * 4), z = TL / TS; for (let y = 0; y < TS; y++) for (let x = 0; x < TS; x++) { const c = texPixel(n, x, y); for (let b = 0; b < z; b++) for (let a = 0; a < z; a++) { const i = ((y * z + b) * TL + x * z + a) * 4; for (let k = 0; k < 3; k++) d[i + k] = clamp(c[k] * 170, 0, 255); d[i + 3] = c[3] * 255; } } this.setTexture(n, d); }
    this.nearest(gl.TEXTURE_2D_ARRAY, gl.REPEAT);
    const f32 = (w: number, h: number) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, w, h, 0, gl.RED, gl.FLOAT, null); this.nearest(gl.TEXTURE_2D); return t; };
    this.polTex = f32(POL, MAXL); this.visTex = f32(VIS, 1);
    this.uiTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, this.uiTex); this.nearest(gl.TEXTURE_2D);
    for (let k = 0; k < 4; k++) this.inst.push(this.shapeVao(k));
    this.lightVao = gl.createVertexArray(); this.lightBuf = gl.createBuffer(); gl.bindVertexArray(this.lightVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.lightBuf); gl.bufferData(gl.ARRAY_BUFFER, MAXL * 48, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 3; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 48, i * 16); gl.vertexAttribDivisor(i, 1); }
    this.lightHt = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.lightHt); gl.bufferData(gl.ARRAY_BUFFER, MAXL * 12, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 12, 0); gl.vertexAttribDivisor(3, 1);
    this.lightMo = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.lightMo); gl.bufferData(gl.ARRAY_BUFFER, MAXL * 32, gl.DYNAMIC_DRAW); for (let i = 4; i < 6; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, (i - 4) * 16); gl.vertexAttribDivisor(i, 1); }
    gl.bindVertexArray(null); this.quadIB = gl.createBuffer()!; this.growIB(65536);
    this.lean = false;
    this.resize(); this.built();
  }
  /** bare: only where each part is, 12 numbers instead of 20, for shadows */ shapeVao(k: number, bare = false) { const gl = this.gl, s = SHAPES[k], vao = gl.createVertexArray()!, vb = gl.createBuffer()!, ib = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
      gl.bindBuffer(gl.ARRAY_BUFFER, ib); for (let i = 0; i < 4; i++) { gl.enableVertexAttribArray(2 + i); gl.vertexAttribPointer(2 + i, 3, gl.FLOAT, false, bare ? 48 : STRIDE * 4, i * 12); gl.vertexAttribDivisor(2 + i, 1); }
      if (!bare) for (let i = 0; i < 2; i++) { gl.enableVertexAttribArray(6 + i); gl.vertexAttribPointer(6 + i, 4, gl.FLOAT, false, STRIDE * 4, 48 + i * 16); gl.vertexAttribDivisor(6 + i, 1); }
      return { vao, ib, nv: s.length / 6, cap: 0 }; }
  private lean_ = true; /** true for the weakest computers when they are too slow: a smaller shadow map, and fewer lights that throw the shadows of people */ get lean() { return this.lean_; }
  set lean(v: boolean) {
    if (v === this.lean_) return; this.lean_ = v; this.sunMap(v ? 1536 : 3072); }
  /** makes the map of the sun's shadows. The better lighting takes 2048: that is still finer than a pixel of the picture, and its edges are smoothed */
  private sunMap(n: number) { const gl = this.gl; n = Math.min(n, gl.getParameter(gl.MAX_TEXTURE_SIZE)); this.SM = n; this.light?.stale(); if (this.tex.sun) { gl.deleteTexture(this.tex.sun); gl.deleteFramebuffer(this.fb.sun); }
    const sm = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, sm); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, this.SM, this.SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); this.nearest(gl.TEXTURE_2D); if (n === 2048) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); this.tex.sun = sm; const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, sm, 0); gl.drawBuffers([gl.NONE]); this.fb.sun = f;
  }
  private fresh = new Set<number>();
  setTexture(layer: number, px: Uint8Array | HTMLImageElement | HTMLCanvasElement) { const gl = this.gl; this.fresh.add(layer); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.tarr); if (px instanceof Uint8Array) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, TL, TL, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); else gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, layer, TL, TL, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); }
  /** how many pictures the art holds */ readonly layers = LAYERS;
  nearest(t: number, w?: number) { const gl = this.gl; gl.texParameteri(t, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(t, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(t, gl.TEXTURE_WRAP_S, w || gl.CLAMP_TO_EDGE); gl.texParameteri(t, gl.TEXTURE_WRAP_T, w || gl.CLAMP_TO_EDGE); }
  growIB(q: number) { if (q <= this.ibN) return; const gl = this.gl, a = new Uint32Array(q * 6); for (let i = 0; i < q; i++) { a[i * 6] = i * 4; a[i * 6 + 1] = i * 4 + 1; a[i * 6 + 2] = i * 4 + 2; a[i * 6 + 3] = i * 4; a[i * 6 + 4] = i * 4 + 2; a[i * 6 + 5] = i * 4 + 3; } gl.bindVertexArray(null); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIB); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, a, gl.STATIC_DRAW); this.ibN = q; }
  /** Starts to build a program. The graphics driver builds several at the same time as long as nobody asks how it went, so that waits until `u`, the uniforms, is first needed, or until built(). */
  prog(v: string, f: string, name: string): { p: WebGLProgram; readonly u: any } {
    const gl = this.gl, p = gl.createProgram()!, parts: WebGLShader[] = []; for (const [t, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as [number, string][]) { const o = gl.createShader(t)!; gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); parts.push(o); }
    gl.linkProgram(p); let u: any = null; const done = () => {
      if (u) return u; this.begun.delete(done); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { for (const o of parts) if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(name + ': ' + gl.getShaderInfoLog(o)); throw new Error(name + ' link: ' + gl.getProgramInfoLog(p)); }
      u = {}; const n = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(p, i)!; u[a.name.replace('[0]', '')] = gl.getUniformLocation(p, a.name); } return u;
    };
    this.begun.add(done); return { p, get u() { return done(); } };
  }
  private begun = new Set<() => any>();
  /** waits for every program that was begun, and throws when one of them does not work on this graphics card */ built() { const all = [...this.begun]; this.begun.clear(); for (const f of all) f(); }
  mkTex(name: string, w: number, h: number, ifmt: number, fmt: number, type: number) { const gl = this.gl; if (this.tex[name]) gl.deleteTexture(this.tex[name]); const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, ifmt, w, h, 0, fmt, type, null); this.nearest(gl.TEXTURE_2D); this.tex[name] = t; return t; }
  mkFb(name: string, cols: string[], depth?: string) { const gl = this.gl; if (this.fb[name]) gl.deleteFramebuffer(this.fb[name]); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); cols.forEach((c, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, this.tex[c], 0)); if (depth) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.tex[depth], 0); gl.drawBuffers(cols.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); this.fb[name] = f; }
  cw = 0; ch = 0;
  resize() {
    const gl = this.gl, dpr = window.devicePixelRatio || 1, w = Math.max(320, Math.round(this.cv.clientWidth * dpr)), h = Math.max(200, Math.round(this.cv.clientHeight * dpr)); if (w === this.cw && h === this.ch) return false; this.cw = w; this.ch = h;
    this.cv.width = w; this.cv.height = h; this.S = Math.max(1, Math.floor(Math.min(w / 640, h / 352))); if (w < 600) this.S = 1; this.W = Math.ceil(w / this.S); this.H = Math.ceil(h / this.S);
    const W = this.W + 2, H = this.H + 2, r8 = [gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE], hd = this.hdr ? [gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT] : r8; const t = (n: string, a: number[], x = W, y = H) => this.mkTex(n, x, y, a[0], a[1], a[2]);
    t('g0', r8); t('g1', r8); t('g2', r8); t('z', [gl.DEPTH_COMPONENT24, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT]); t('light', hd); t('lit', hd); t('lit2', hd); for (let i = 0; i < MAXSH >> 2; i++) t('s' + i, r8); t('fin', r8); const bw = W >> 2, bh = H >> 2; t('b0', hd, bw, bh); t('b1', hd, bw, bh);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.b1); if (this.hdr) { gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
    this.mkFb('g', ['g0', 'g1', 'g2'], 'z'); this.mkFb('light', ['light']); this.mkFb('lit', ['lit']); this.mkFb('lit2', ['lit2']); for (let i = 0; i < MAXSH >> 2; i++) this.mkFb('s' + i, ['s' + i]); this.mkFb('fin', ['fin']); this.mkFb('b0', ['b0']); this.mkFb('b1', ['b1']);
    this.US = 0; return true;
  }
  /** big: the screen that is open can be drawn larger. At least 480 x 264 always stay */
  sizeUi(big: boolean) { let s = this.S; if (big && this.uiWant > 1) { s = this.S * this.uiWant; if (Math.abs(Math.round(s) - s) < .34 && Math.round(s) > this.S) s = Math.round(s); s = Math.max(this.S, Math.min(s, this.cw / 480, this.ch / 264)); } const fine = Math.max(1, Math.min(this.uiFine, Math.floor(s + .01))); if (s === this.US && fine === this.UD) return; this.UD = fine; this.US = s; this.k = this.S / s; this.UW = Math.ceil(this.cw / s); this.UH = Math.ceil(this.ch / s); this.ui.width = this.UW * fine; this.ui.height = this.UH * fine; }
  meshCreate(data: ArrayBuffer, quads: number, mat: Uint8Array, x: number, y: number, lv = 0): Mesh {
    const gl = this.gl; this.growIB(quads); const vao = gl.createVertexArray()!, vb = gl.createBuffer()!; gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, vb); gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, 0, quads * 4 * 28), gl.STATIC_DRAW); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.quadIB);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 28, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 28, 16); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 4, gl.UNSIGNED_BYTE, true, 28, 20); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 1, gl.FLOAT, false, 28, 24); gl.bindVertexArray(null);
    const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, CH + 2, CH + 2, 0, gl.RG, gl.UNSIGNED_BYTE, mat); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); this.nearest(gl.TEXTURE_2D);
    let wet = false; if (!lv) for (let i = 0; i < mat.length && !wet; i += 2) wet = mat[i] === T.water; return { vao, vb, n: quads, mat: t, x, y, lv, wet };
  }
  /** Bends whatever sways (grass, reeds, bushes) away from feet and wheels: n x n pairs of bytes, 128 for upright, over `size` metres from the corner x, y. Null ends it. See modules/nature */
  tread(px: Uint8Array | null, x = 0, y = 0, n = 1, size = 0) { const gl = this.gl; this.trod = px ? [x, y, 1 / size] : [0, 0, 0]; if (!this.tex.tread) { this.tex.tread = gl.createTexture()!; } else if (!px) return; gl.bindTexture(gl.TEXTURE_2D, this.tex.tread); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG8, n, n, 0, gl.RG, gl.UNSIGNED_BYTE, px || new Uint8Array([128, 128])); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4); this.nearest(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
  private trod = [0, 0, 0];
  meshFree(m: Mesh) { const gl = this.gl; gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.vb); gl.deleteTexture(m.mat); }
  bind(u: any, name: string, unit: number, tex: WebGLTexture, target?: number) { const gl = this.gl; if (u[name] === undefined) return; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(target || gl.TEXTURE_2D, tex); gl.uniform1i(u[name], unit); }
  groundCol: Float32Array = new Float32Array(384); off = [0, 0]; camS = [0, 0];
  toScreen(x: number, y: number, z: number, s: { org: any; ht: number }) { const X = x - s.org.x, Y = y - s.org.y; const sx = (X - Y) * s.ht, sy = -(X + Y) * s.ht * .5 + z * s.ht * Math.SQRT2 * .8660254; return [sx - this.camS[0] + this.W / 2 - this.off[0], this.H / 2 - (sy - this.camS[1]) + this.off[1]]; }
  toWorld(px: number, py: number, z: number, s: { org: any; ht: number }) { const sx = px + this.camS[0] - this.W / 2 + this.off[0], sy = this.H / 2 - py + this.camS[1] + this.off[1] - z * s.ht * Math.SQRT2 * .8660254; const a = sx / s.ht, b = -sy / s.ht * 2; return [(a + b) / 2 + s.org.x, (b - a) / 2 + s.org.y]; }

  render(s: Scene, fade = 1) {
    const gl = this.gl, W = this.W + 2, H = this.H + 2, ox = s.org.x, oy = s.org.y, ppm = s.ht * Math.SQRT2;
    const cx = s.cam.x - ox, cy = s.cam.y - oy, ex = (cx - cy) * s.ht, ey = -(cx + cy) * s.ht * .5 + s.cam.z * ppm * .8660254, ix = Math.floor(ex), iy = Math.floor(ey); this.camS = [ix, iy]; this.off = [ex - ix, ey - iy];
    const far = s.ht < FAR, up0 = far || s.cam.z > 4.5 ? Math.max(0, s.cam.z - .8) * RISE : 0, mx0 = s.cam.x - up0, my0 = s.cam.y - up0, /* the ground in the middle of the picture */ camD = (cx + cy) * .70710678 * .8660254 + (s.cam.up ? 2 * s.cam.up : far ? Math.max(0, 30.8 - s.cam.z) : 0) /* room in the depth buffer for what is 45 m up */, pl = [s.player.x - ox, s.player.y - oy, s.player.z];
    const plS = [(pl[0] - pl[1]) * s.ht, -(pl[0] + pl[1]) * s.ht * .5 + (1.0 + (pl[2] || 0)) * ppm * .8660254], plD = (pl[0] + pl[1]) * .70710678 * .8660254 + .5 + .5 * (pl[2] || 0);
    const X = this.better(), show = this.show; this.stats.sun = this.stats.faces = this.stats.draws = 0;
    const use = (n: any) => { const p = typeof n === 'string' ? this.P[n] : n; gl.useProgram(p.p); const u = p.u; if (u.uRes) gl.uniform2f(u.uRes, W, H); if (u.uCamS) gl.uniform2f(u.uCamS, ix, iy); if (u.uCamD) gl.uniform1f(u.uCamD, camD); if (u.uPpm) gl.uniform1f(u.uPpm, ppm); if (u.uTime) gl.uniform1f(u.uTime, s.time % 1000); if (u.uWind) gl.uniform1f(u.uWind, s.wind); if (u.uWOrg) gl.uniform2f(u.uWOrg, ox % 4096, oy % 4096); this.bind(u, 'uTex', 0, this.tarr, gl.TEXTURE_2D_ARRAY); return u; };
    const gbuf = (u: any) => { this.bind(u, 'g0', 1, this.tex.g0); this.bind(u, 'g1', 2, this.tex.g1); this.bind(u, 'g2', 3, this.tex.g2); this.bind(u, 'gz', 4, this.tex.z); };
    const full = () => { gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); };
    // instance data: rebase to the local origin and upload
    let np = 0; const P = s.parts; for (let k = 0; k < 4; k++) { const I = this.inst[k], n = P.n[k]; np += n; if (!n) continue; const b = P.buf[k]; for (let i = 0, e = n * STRIDE; i < e; i += STRIDE) { b[i + 9] -= ox; b[i + 10] -= oy; } gl.bindBuffer(gl.ARRAY_BUFFER, I.ib); if (n > I.cap) { I.cap = Math.max(1024, n * 2); gl.bufferData(gl.ARRAY_BUFFER, I.cap * STRIDE * 4, gl.DYNAMIC_DRAW); } gl.bufferSubData(gl.ARRAY_BUFFER, 0, b, 0, n * STRIDE); }
    const drawInst = () => { for (let k = 0; k < 4; k++) if (P.n[k]) { gl.bindVertexArray(this.inst[k].vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, this.inst[k].nv, P.n[k]); } };
    // visible chunks
    const hw = W / 2 / s.ht + 2, hh = H / 2 / (s.ht * .5) + 2; const up = (m: Mesh) => (m.lv - s.level) * s.LH, low = Math.max(0, s.level) * s.LH * 2.5;
    // below ground only the cellar you are in shows; from the ground up everything does, and the first cellar through its stairwell
    const shown = (m: Mesh) => s.level < 0 ? m.lv === s.level || m.lv === s.level - 1 : m.lv >= -1; const vis = s.meshes.filter(m => { if (!shown(m)) return false; const mx = m.x + CH / 2 - mx0, my = m.y + CH / 2 - my0, a = mx - my, b = mx + my; return Math.abs(a) < hw + CH && b > -hh - CH - low - (m.wet ? 22 : 0) /* the bed of deep water shows lower on the picture than its surface, 2.45 m of ground for each metre. Enough for 9 m */ && b < hh + CH + 14 + Math.max(0, up(m)) * 2.45 + (far ? 60 : 0) /* what stands below the picture and reaches up into it: 30 m on each level when far */; }); this.stats.chunks = vis.length; this.stats.parts = np;
    const drawStatic = (u: any, list = vis) => { for (const m of list) { gl.uniform3f(u.uChunk, m.x - ox, m.y - oy, up(m)); if (u.uBase) gl.uniform1f(u.uBase, up(m)); if (u.uLv) gl.uniform1f(u.uLv, m.lv); gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n * 6, gl.UNSIGNED_INT, 0); this.stats.draws++; } };
    // 1. sun or moon shadow map
    const D = s.sunDir, sunOn = s.sunCol[0] + s.sunCol[1] + s.sunCol[2] > .01; let M = new Float32Array(16); const Rr = far ? Math.ceil(66 / s.ht) * 8 + 3 : Math.max(20, 24 * 22 / s.ht) + (X ? 3 : 0), Dr = Math.max(60, Rr * 1.3), st = far ? 8 : 4, CX = X ? Math.round(mx0 / st) * st - ox : mx0 - ox, CY = X ? Math.round(my0 / st) * st - oy : my0 - oy;
    { const U = [-D[1], D[0], 0], ul = hyp(U[0], U[1]) || 1; U[0] /= ul; U[1] /= ul; const V = [-D[2] * U[1], D[2] * U[0], D[0] * U[1] - D[1] * U[0]]; const k = 1 / Rr, tx = 2 * Rr / this.SM; let u0 = CX * U[0] + CY * U[1], v0 = CX * V[0] + CY * V[1]; u0 = Math.round(u0 / tx) * tx; v0 = Math.round(v0 / tx) * tx; const d0 = CX * D[0] + CY * D[1];
      M.set([U[0] * k, V[0] * k, -D[0] / Dr, 0, U[1] * k, V[1] * k, -D[1] / Dr, 0, 0, V[2] * k, -D[2] / Dr, 0, -u0 * k, -v0 * k, d0 / Dr, 1]); }
    gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.disable(gl.CULL_FACE);
    this.clock('sun'); if (sunOn && X) X.sun([ox, oy, CX, CY, D.map(v => v.toFixed(4)), this.SM, Rr, s.level, !s.windV && s.wind > .4 ? Math.floor(s.time * 5) : 0].join('|') + '|', vis, () => { const u = use(X.P.stS); gl.uniformMatrix4fv(u.uSM, false, M); if (s.windV) gl.uniform1f(u.uWind, 0); drawStatic(u); }, () => { const u = use('inS'); gl.uniformMatrix4fv(u.uSM, false, M); drawInst(); }, P, M);
    else if (sunOn) { gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.sun); gl.viewport(0, 0, this.SM, this.SM); gl.clear(gl.DEPTH_BUFFER_BIT); let u = use('stS'); gl.uniformMatrix4fv(u.uSM, false, M); drawStatic(u); u = use('inS'); gl.uniformMatrix4fv(u.uSM, false, M); drawInst(); }
    // 2. G-buffer
    const calm = far ? [.125 / ppm, .25 * DENS / TL / ppm] : [0, 0];
    if (s.water && !X && !this.P.grW && this.water.level > 1) this.wetGround();
    const wet = this.water.begin(s.water, HEAD, ox, oy, mx0 - ox, my0 - oy, Math.max(hw, hh / 1.3)), Q = this.water;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.g); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.clock('surfaces'); let u: any; const land = (deep: boolean, list: Mesh[]) => { if (!list.length) return; u = use(deep ? X ? X.P.grW : this.P.grW : X ? X.P.gr : 'gr'); if (deep) Q.field(u); if (X) { gl.uniform1f(u.uRelief, show.relief ? far ? .6 : 1 : 0); this.bind(u, 'uSlope', 15, X.t.slope, gl.TEXTURE_2D_ARRAY); } gl.uniform2fv(u.uFar, calm); gl.uniform3fv(u.uGC, this.groundCol); gl.uniform3fv(u.uGT, new Float32Array(s.gtint.flat())); gl.uniform1f(u.uWet, s.wet); gl.uniform1f(u.uPool, s.pool ?? -1); gl.uniform1f(u.uFrost, s.frost); gl.uniform2f(u.uSea, s.sea?.amp || 0, s.sea?.foam || 0); if (s.sea) { gl.uniform4fv(u.uPhase, s.sea.phase); gl.uniform4fv(u.uRing, s.sea.rings); gl.uniform1i(u.uRings, s.sea.n); } gl.bindVertexArray(this.empty); this.plugIn('ground', u, !!X, s); for (const m of list) { gl.uniform3f(u.uChunk, m.x - ox, m.y - oy, up(m)); this.bind(u, 'uMat', 5, m.mat); if (deep) gl.drawArrays(gl.TRIANGLES, 0, 24576); else gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } };
    { const g0 = vis.filter(m => !m.lv), dips = (m: Mesh) => wet && !s.level && !!m.wet; land(false, g0.filter(m => !dips(m))); land(true, g0.filter(dips)); }
    u = use(X ? X.P.st : 'st'); if (X) { gl.uniform1f(u.uRelief, show.relief ? far ? .6 : 1 : 0); this.bind(u, 'uSlope', 15, X.t.slope, gl.TEXTURE_2D_ARRAY); } gl.uniform2fv(u.uFar, calm); gl.uniform1f(u.uLamps, s.lamps ?? 1); if (!this.tex.tread) this.tread(null); this.bind(u, 'uTread', 14, this.tex.tread); gl.uniform3f(u.uTreadO, this.trod[0] - ox, this.trod[1] - oy, this.trod[2]); if (s.windV) { gl.uniform2fv(u.uWindV, s.windV); gl.uniform2fv(u.uDrift, s.drift || [0, 0]); } else gl.uniform2f(u.uWindV, 0, 0); const cut = new Float32Array(16); s.cuts.slice(0, 4).forEach((c, i) => { cut[i * 4] = c.id; cut[i * 4 + 1] = c.k; }); gl.uniform4fv(u.uCut, cut); gl.uniform3fv(u.uPl, pl); gl.uniform2f(u.uPlS, plS[0], plS[1]); gl.uniform1f(u.uPlD, plD); gl.uniform1f(u.uReveal, s.reveal * s.ht / 22); gl.uniform1f(u.uWin, s.win ?? 0); gl.uniform1f(u.uWet, s.wet); this.plugIn('static', u, !!X, s); drawStatic(u); if (s.marks) drawStatic(u, s.marks.filter(m => shown(m) && m.lv <= s.level));
    this.plugIn('parts', use(X ? X.P.in : 'in'), !!X, s); drawInst();
    // 3. choose lights, build occlusion rows
    const up1 = (l: Light) => l.round ? l.z * RISE : 0; /* where it is seen on the ground */ const near = s.lights.map(l => ({ l, d: hyp(l.x - up1(l) - mx0, l.y - up1(l) - my0) - l.r })).filter(a => { const dx = a.l.x - up1(a.l) - mx0, dy = a.l.y - up1(a.l) - my0; return Math.abs(dx - dy) < hw + a.l.r * 1.5 && dx + dy > -hh - a.l.r * 1.5 && dx + dy < hh + a.l.r * 1.5 + (a.l.round ? 0 : Math.max(0, a.l.z - 6) * 2 * RISE) && a.l.i > .01; }); // far away there can be too many: then the dim and small ones go, and those at the rim first
    if (far && near.length > MAXL) { const seen = (l: Light) => { const dx = l.x - up1(l) - mx0, dy = l.y - up1(l) - my0, out = Math.max(0, Math.abs(dx - dy) - hw, Math.abs(dx + dy) - hh) / 1.5; return l.i * l.r * l.r * clamp(1 - out / l.r); }; near.sort((a, b) => seen(b.l) - seen(a.l)).length = MAXL; } const L = near.sort((a, b) => a.d - b.d).slice(0, MAXL).map(a => a.l); this.stats.lights = L.length;
    const worth = (l: Light) => far ? l.i * l.r / (24 + hyp(l.x - mx0, l.y - my0)) : l.i * l.r / (3 + hyp(l.x - s.player.x, l.y - s.player.y)), sh = L.map((l, i) => ({ i, w: worth(l) })).filter(a => L[a.i].z > .3 && !L[a.i].base && L[a.i].sh !== 0).sort((a, b) => b.w - a.w).slice(0, this.lean ? 4 : MAXSH); const chn = new Map<number, number>(); sh.forEach((a, k) => chn.set(a.i, k));
    const ld = new Float32Array(L.length * 12), lh = new Float32Array(L.length * 3); let r0 = MAXL, r1 = -1; const rows = this.rows.give(L, s.version, (i, r) => { const l = L[i]; /* seen from high up, walls do not stand in the way of a light above them */ if ((far || up0) && l.z > 6 && !l.base && !l.round) this.polar.fill(l.r, r * POL, r * POL + POL); else s.polar(l, this.polar, r * POL); r0 = Math.min(r0, r); r1 = Math.max(r1, r); }); L.forEach((l, i) => { ld.set([l.x - ox, l.y - oy, l.z, l.r, l.c[0], l.c[1], l.c[2], l.i, rows[i], l.dir ?? 0, l.cone ?? 0, chn.has(i) ? chn.get(i)! : -1], i * 12); lh.set([l.base || 0, l.round ? -999 : l.lo ?? -99, l.hi ?? 99], i * 3); });
    if (L.length) { gl.bindBuffer(gl.ARRAY_BUFFER, this.lightHt); gl.bufferSubData(gl.ARRAY_BUFFER, 0, lh); }
    const small = (l: Light) => show.soft ? l.size ?? (l.cone ? .05 : .12) : .004; let cube: Map<number, number> | null = null; if (X && X.level > 2) { this.clock('lamp tiles'); const w = L.map(l => worth(l) * (l.cone ? 2 : 1)); X.favour(L, w); cube = X.lamps(L, show.lamps ? L.map((_, i) => i).filter(i => L[i].sh !== 0 && L[i].r > 1.5).sort((a, b) => w[b] - w[a]) : [], s.meshes, up, ox, oy, s.level, P); gl.viewport(0, 0, W, H); }
    if (X && L.length) { const e = new Float32Array(L.length * 8); L.forEach((l, i) => { e[i * 8] = small(l); e.set(X.tile(cube?.get(i), l, ox, oy), i * 8 + 1); }); gl.bindBuffer(gl.ARRAY_BUFFER, this.lightMo); gl.bufferSubData(gl.ARRAY_BUFFER, 0, e); }
    if (r1 >= 0) { gl.activeTexture(gl.TEXTURE0 + 6); gl.bindTexture(gl.TEXTURE_2D, this.polTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, r0, POL, r1 - r0 + 1, gl.RED, gl.FLOAT, this.polar, r0 * POL); }
    // 4. long shadows of everything that moves, one channel per light
    this.clock('light'); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); for (let t = 0; t < MAXSH >> 2; t++) { if (cube || t && t * 4 >= sh.length) break; gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb['s' + t]); gl.clear(gl.COLOR_BUFFER_BIT); sh.forEach((a, k) => { if (k >> 2 !== t) return; const l = L[a.i]; gl.colorMask((k & 3) === 0, (k & 3) === 1, (k & 3) === 2, (k & 3) === 3);
      const up = use('inP'); gl.uniform3f(up.uLP, l.x - ox, l.y - oy, l.z); drawInst(); }); gl.colorMask(true, true, true, true); }
    // 5. light
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.light); gl.clear(gl.COLOR_BUFFER_BIT); u = use(X ? X.P.amb : 'amb'); gbuf(u); this.bind(u, 'uSun', 7, this.tex.sun); if (X) { this.bind(u, 'uSunZ', 8, this.tex.sun); gl.bindSampler(8, X.raw); gl.uniform1f(u.uRr, Rr); gl.uniform1f(u.uSunR, show.soft ? s.sunSize ?? 1 : .05); gl.uniform3fv(u.uUp, s.skyUp || s.amb); gl.uniform3fv(u.uDown, s.ground || [0, 0, 0]); } gl.uniformMatrix4fv(u.uSM, false, M); gl.uniform3fv(u.uSunD, D); gl.uniform3fv(u.uSunC, s.sunCol); gl.uniform3fv(u.uAmb, s.amb); gl.uniform3fv(u.uInAmb, s.indoorAmb); full(); gl.bindSampler(8, null);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); if (L.length) { u = use(X ? X.P.li : 'li'); gbuf(u); if (cube) { this.bind(u, 'uCube', 12, X!.t.cube); this.bind(u, 'uCubeZ', 13, X!.t.cube); gl.bindSampler(13, X!.raw); const n = X!.tiles(); gl.uniform2f(u.uTiles, n[0], n[1]); } this.bind(u, 'uPol', 6, this.polTex); this.bind(u, 'uSh0', 8, this.tex.s0); this.bind(u, 'uSh1', 9, this.tex.s1); this.bind(u, 'uSh2', 14, this.tex.s2); this.bind(u, 'uSh3', 15, this.tex.s3); gl.bindVertexArray(this.lightVao); gl.bindBuffer(gl.ARRAY_BUFFER, this.lightBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, ld); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); gl.bindSampler(13, null); } gl.disable(gl.BLEND); this.clock('bounce'); const gi = !!X && show.bounce && X.bounce((p) => { const u = use(p); gbuf(u); return u; }, full, { key: [ox, oy, s.level, ppm, s.version, JSON.stringify(show)].join(), x: ix, y: iy, d: camD, e: L.reduce((e, l) => e + l.i * l.r, 0) + (s.sunCol[0] + s.sunCol[1] + s.sunCol[2] + s.amb[0] + s.amb[1] + s.amb[2]) * 20 }); this.clock('finish');
    // 6. compose
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.lit); u = use(X ? X.P.lit : 'lit'); gbuf(u); this.bind(u, 'uL', 10, this.tex.light); if (X) { this.bind(u, 'uGi', 12, X.t.gi2); this.bind(u, 'uRad', 13, X.t.rad); gl.uniform1f(u.uHasGi, gi ? 1 : 0); gl.uniform3fv(u.uShift, X.shift); } else gl.uniform1f(u.uEm, 1); full();
    // 7. wet streets and outlines, then lamp streaks
    const am = s.amb, fogC = [am[0] * .9 + s.sunCol[0] * .28 + .02, am[1] * .9 + s.sunCol[1] * .28 + .025, am[2] * .9 + s.sunCol[2] * .28 + .035];
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.lit2); u = use('wet'); gbuf(u); gl.uniform1f(u.uInk, this.ink); this.bind(u, 'uLit', 10, this.tex.lit); gl.uniform1f(u.uWet, s.wet); gl.uniform1f(u.uRain, s.rain); gl.uniform3fv(u.uFogC, fogC); full();
    if (wet) { this.clock('water'); Q.surface(use, s, s.windV || [s.wind, s.wind * .4]); const t = this.tex; [t.z, Q.t.z] = [Q.t.z, t.z]; const two = !!X && X.level > 2 && Q.level > 2; if (two) this.light2(X!, use, gbuf, full, s, M, Rr, L, ld, cube); Q.mix(use, s, full, { M, two, sun: sunOn, bed: Q.t.z, fogC }); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.lit2); }
    if (L.length && (s.wet > .05 || wet)) { gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = use('gli'); gbuf(u); this.bind(u, 'uPol', 6, this.polTex); gl.uniform1f(u.uRain, s.rain); gl.bindVertexArray(this.lightVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); gl.disable(gl.BLEND); }
    this.clock(''); s.atmos?.pass(this, { L, ld, org: s.org, camS: this.camS, camD, ppm, W, H, M, target: this.fb.lit2, head: HEAD, POL });
    // 8. glow, then the finished picture
    this.clock('glow'); if (X) X.glow(this.tex.lit2, full); else { gl.viewport(0, 0, W >> 2, H >> 2); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.b0); u = use('bl'); this.bind(u, 'uS', 10, this.tex.lit2); gl.uniform2f(u.uD, 4, 4); gl.uniform1f(u.uTh, .8); full(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.b1); this.bind(u, 'uS', 10, this.tex.b0); gl.uniform2f(u.uD, 1, 1); gl.uniform1f(u.uTh, 0); full(); gl.viewport(0, 0, W, H); }
    gl.activeTexture(gl.TEXTURE0 + 11); gl.bindTexture(gl.TEXTURE_2D, this.visTex); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, VIS, 1, gl.RED, gl.FLOAT, s.vision);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb.fin); u = use(X ? X.P.fin : 'fin'); gbuf(u); if (X) { const T = show.tone ? s.tone : undefined; gl.uniform1f(u.uExpo, show.tone ? s.expo ?? 1 : 1); gl.uniform1f(u.uGlow, show.glow ? .34 * (s.glow ?? 1) : 0); gl.uniform3fv(u.uLo, T?.lo || [1, 1, 1]); gl.uniform3fv(u.uHi, T?.hi || [1, 1, 1]); } this.bind(u, 'uLit', 10, this.tex.lit2); this.bind(u, 'uBlm', 12, X ? X.t.m0 : this.tex.b1); this.bind(u, 'uVis', 11, this.visTex); gl.uniform3fv(u.uPl, pl); gl.uniform1f(u.uWet, s.wet); gl.uniform1f(u.uRain, s.rain); gl.uniform1f(u.uFog, s.fog); gl.uniform1f(u.uFlash, s.flash); gl.uniform1f(u.uHurt, s.hurt); gl.uniform1f(u.uSat, s.sat); gl.uniform1f(u.uVio, 1); gl.uniform3fv(u.uFogC, fogC); full(); this.clock(''); if (wet) [this.tex.z, Q.t.z] = [Q.t.z, this.tex.z];
    this.present(fade);
  }
  /** builds the ground that dips under water, for level Low */
  private wetGround() { for (;;) try { if (this.P.grW) this.refit(); else { const S = this.surfaces(false).grW; this.texts.grW = S.join('\n'); this.P.grW = this.prog(S[0], S[1], 'gr water'); } this.built(); return; } catch (e) { if ([...this.plugs.values()].some(p => p.low && p.ground)) { this.noPlugs(e); this.plugs = new Map(); this.stale = true; continue; } console.warn('The new water does not run on this graphics card, so the plain one is used.', e); this.water.broken = true; return; } }
  /** the light once more, now for the surface of the water: with its own shadows and its own glints */
  private light2(X: Lighting, use: (n: any) => any, gbuf: (u: any) => void, full: () => void, s: Scene, M: Float32Array, Rr: number, L: Light[], ld: Float32Array, cube: Map<number, number> | null) {
    const gl = this.gl, Q = this.water, show = this.show; gl.bindFramebuffer(gl.FRAMEBUFFER, Q.fb.light); gl.clear(gl.COLOR_BUFFER_BIT); let u = use(X.P.ambW); gbuf(u); this.bind(u, 'uWa', 20, Q.t.wa); this.bind(u, 'uSun', 7, this.tex.sun); this.bind(u, 'uSunZ', 8, this.tex.sun); gl.bindSampler(8, X.raw); gl.uniform1f(u.uRr, Rr); gl.uniform1f(u.uSunR, show.soft ? s.sunSize ?? 1 : .05); gl.uniform3fv(u.uUp, s.skyUp || s.amb); gl.uniform3fv(u.uDown, s.ground || [0, 0, 0]); gl.uniformMatrix4fv(u.uSM, false, M); gl.uniform3fv(u.uSunD, s.sunDir); gl.uniform3fv(u.uSunC, s.sunCol); gl.uniform3fv(u.uAmb, s.amb); gl.uniform3fv(u.uInAmb, s.indoorAmb); full(); gl.bindSampler(8, null);
    if (!L.length) return; gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); u = use(X.P.liW); gbuf(u); this.bind(u, 'uWa', 20, Q.t.wa); if (cube) { this.bind(u, 'uCube', 12, X.t.cube); this.bind(u, 'uCubeZ', 13, X.t.cube); gl.bindSampler(13, X.raw); const n = X.tiles(); gl.uniform2f(u.uTiles, n[0], n[1]); } this.bind(u, 'uPol', 6, this.polTex); this.bind(u, 'uSh0', 8, this.tex.s0); this.bind(u, 'uSh1', 9, this.tex.s1); this.bind(u, 'uSh2', 14, this.tex.s2); this.bind(u, 'uSh3', 15, this.tex.s3); gl.bindVertexArray(this.lightVao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, L.length); gl.bindSampler(13, null); gl.disable(gl.BLEND);
  }
  present(fade: number) {
    const gl = this.gl; gl.disable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.cw, this.ch); const p = this.P.out; gl.useProgram(p.p); const u = p.u; this.bind(u, 'uW', 10, this.tex.fin);
    gl.activeTexture(gl.TEXTURE0 + 13); gl.bindTexture(gl.TEXTURE_2D, this.uiTex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.ui); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.uniform1i(u.uU, 13);
    gl.uniform1f(u.uS, this.S); gl.uniform1f(u.uUS, this.US / this.UD); gl.uniform2f(u.uTxt, this.UW * this.UD, this.UH * this.UD); gl.uniform1f(u.uBright, this.bright); gl.uniformMatrix3fv(u.uCol, false, this.colours); gl.uniform2f(u.uOff, this.off[0], this.off[1]); gl.uniform2f(u.uSize, this.cw, this.ch); gl.uniform1f(u.uFade, fade); gl.bindVertexArray(this.empty); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }
}
export { POL, VIS };
