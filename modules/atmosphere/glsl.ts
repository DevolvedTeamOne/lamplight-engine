// Shaders for the air. Everything is stepped and dithered on the base pixel grid, so it sits in the same picture as the art.
export const DIR = `const vec3 V=vec3(.70710678,.70710678,.57735027);`; // from any point towards the camera, per metre of ground travel
const FULL = `void main(){gl_Position=vec4(vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.,0,1);}`;
export const FULL_VS = '#version 300 es\n' + FULL;
/** lamps and beams painted from above into the same square metres the air grid covers, walls included */
export const MAP_VS = `#version 300 es
layout(location=0)in vec4 lA;layout(location=1)in vec4 lB;layout(location=2)in vec4 lC;flat out vec4 A,B,D;out vec2 P;uniform vec4 uF;
void main(){A=lA;B=lB;D=lC;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;P=lA.xy+q*lA.w;gl_Position=vec4((P-uF.xy)/uF.z*2.-1.,0,1);}`;
export const mapFS = (POL: number) => `#version 300 es
precision highp float;uniform sampler2D uPol;flat in vec4 A,B,D;in vec2 P;out vec4 o;
void main(){vec2 q=P-A.xy;float ql=length(q),z=A.z-1.1,r=sqrt(ql*ql+z*z);if(r>A.w)discard;float an=atan(q.y,q.x);float ra=texelFetch(uPol,ivec2(int((an/6.2831853+1.)*${POL}.)%${POL},int(D.x+.5)),0).r;if(ql>ra+.1)discard;
 float at=1.-r/A.w;at=at*at*(1.+1.4*exp(-r*1.3));if(D.z>0.){float da=abs(mod(an-D.y+9.42477,6.2831853)-3.14159265);at*=smoothstep(D.z,D.z*.6,da)*smoothstep(.1,.9,ql)*1.5;}
 o=vec4(B.rgb*B.a*at,1);}`;
const AIR = DIR + `uniform sampler2D gz,g1,g2,uFld,uLM,uNz;uniform vec4 uF;uniform vec3 uAir,uSunC,uInA,uSunD;uniform vec2 uWOrg,uW;uniform float uTime;
vec2 fuv(vec2 p){return (p-uF.xy)/uF.z;}
float nz(vec2 p){return texture(uNz,p).r;}`;
/** how much falls at a place: the edge of the rain as it crosses the land, and curtains of denser rain that the wind drives over it */
const FALL = `uniform vec3 uEd,uWd;uniform vec2 uEk;
float fall(vec2 p,vec2 wo){vec2 w=p+wo-uW,q=vec2(dot(w,uWd.xy),dot(w,vec2(-uWd.y,uWd.x)));float d=dot(p,uEd.xy)+uEd.z+(nz(p*.012+wo*.012)-.5)*9.;return mix(uEk.y,uEk.x,smoothstep(-8.,6.,d))*mix(1.,.45+1.15*smoothstep(.3,.68,nz(vec2(q.x*.021-uTime*uWd.z*.016,q.y*.0045))),clamp(uWd.z*.34-.2,0.,1.));}
`;
/** fog and smoke: walk from the surface up towards the camera */
export const volFS = (flow: boolean) => AIR + (flow ? '\n#define HF 1.75\n#define HD 1.7' : '\n#define HF 1.\n#define HD 1.') + (flow ? '\n#define FLOW\nuniform sampler2D uFlow;uniform float uSpray;\n' : '\n') + `uniform sampler2DShadow uSun;uniform mat4 uSM;uniform int uN;uniform float uHaze,uDens,uGlow,uInk;uniform vec3 uTint;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy*uF.w);float z=texelFetch(gz,i,0).r;o=vec4(0,0,0,1);if(z>=1.)return;
 // the black line around a thing is as deep in the fog as the thing, not as the ground behind it, or fog on the ground would swallow it
 if(uInk>0.){float me=texelFetch(g2,i,0).b;ivec2 mx=ivec2(uRes)-1;for(int k=0;k<4;k++){ivec2 q=clamp(i+(k==0?ivec2(1,0):k==1?ivec2(-1,0):k==2?ivec2(0,1):ivec2(0,-1)),ivec2(0),mx);float b=texelFetch(g2,q,0).b;if((b>.755||b>.3&&b<.45)&&abs(b-me)>.002)z=min(z,texelFetch(gz,q,0).r);}}
 vec3 P=unproj(vec2(i)+.5,z);float top=5.2;float L=min((top-P.z)/V.z,8.4);if(L<=.05)return;
 float bd=bay(gl_FragCoord.xy+uCamS);float st=L/float(uN);vec3 C=vec3(0);float T=1.;vec2 wo=mod(uWOrg,1024.);
 for(int k=0;k<uN;k++){float t=(float(k)+bd)*st;vec3 p=P+V*t;vec2 uv=fuv(p.xy);vec4 f=texture(uFld,uv);if(f.r+f.g+f.b<.004&&uHaze<.004)continue;float in_=step(.5,f.a);vec2 w=p.xy+wo;
  float n=nz(w*.0156-uW*.0156*.8+p.z*vec2(.03,.021)),m=nz(w*.047-uW*.047*1.35-p.z*vec2(.05,-.04)+.37);
#ifdef FLOW
  float fin=nz(w*.17-uW*.17*.8+p.z*vec2(.09,-.06)),fi2=nz(w*.41-uW*.41*.8-p.z*vec2(.12,.17));vec4 q=texture(uFlow,uv+(vec2(n,m)-.5)*p.z*.022+(vec2(fin,fi2)-.5)*.006);fin=clamp((fin-.5)*2.+.5,0.,1.);fi2=clamp((fi2-.5)*2.+.5,0.,1.);float fb=q.r/max(f.r,.02)*(.34+.9*fin+.42*fi2);
#else
  float fb=.10+1.35*smoothstep(.42,.72,n*.70+m*.30+(f.r-.5)*.10);
#endif
  float fg=(f.r*fb*exp(-max(p.z,0.)*mix(1.25,.52,f.r)*HF)*.52*HD+uHaze*.03*(1.-in_))*uDens;
  float s=f.g*1.6,sm;if(in_>.5){float base=2.75-3.*min(s,1.);sm=p.z>2.75?0.:s*smoothstep(base-.35,base+.65,p.z+(m-.5)*.9)*1.35;}else{float u=nz(w*.055-uW*.055+vec2(p.z*.16-uTime*.05,uTime*.03-p.z*.13));sm=s*clamp((u-.32)*3.2,0.,1.6)*exp(-abs(p.z-1.3)*.28);}
#ifdef FLOW
  if(in_>.5)sm*=mix(1.,clamp(q.g/max(f.g,.02),0.,2.)*(.6+.8*fin),.75);else sm=q.g*1.35*(.12+1.3*fin+.5*fi2)*exp(-abs(p.z-1.3-(m-.5)*1.5)*.30);
  if(uSpray>.01&&in_<.5)fg+=uSpray*exp(-max(p.z,0.)*3.6)*(.12+.5*fin*fin);
#endif
  float rt=f.b*clamp((nz(w*.09+uTime*.012-p.z*.1)-.3)*2.6,0.,1.4)*exp(-max(p.z,0.)*.9)*.9;
  float d=fg+sm+rt;if(d<.002)continue;vec3 lm=texture(uLM,uv).rgb*exp(-max(p.z-2.6,0.)*.45)*uGlow;lm/=1.+max(lm.r,max(lm.g,lm.b))*.75;vec3 amb=mix(uAir,uInA*.75,in_);
  float sh=0.;if(in_<.5&&uSunC.r+uSunC.b>.02){vec4 q=uSM*vec4(p,1);q.xyz=q.xyz*.5+.5;sh=(q.x<0.||q.x>1.||q.y<0.||q.y>1.)?1.:texture(uSun,vec3(q.xy,q.z-.0015));}
  #ifdef FLOW
  if(sh>0.){vec2 sd=uSunD.xy/max(uSunD.z,.35)/64.;float oc=texture(uFlow,uv+sd*.5).g*.7+texture(uFlow,uv+sd*1.3).g+texture(uFlow,uv+sd*.9).r*.22;sh*=exp(-oc*1.15)*1.25+.06;}
  {float oc=q.g;amb*=mix(1.,.55+.45*smoothstep(0.,3.2,p.z),min(oc,1.));}
#endif
  vec3 l=amb+mix(vec3(dot(uSunC,vec3(.35,.45,.2))),uSunC,.55)*vec3(.92,.94,1.1)*sh*.42;vec3 c=(vec3(.86,.85,.98)*uTint*(l*.95+lm*.8)*fg+vec3(.30,.28,.36)*(l*.8+lm*1.15)*sm+vec3(.36,.62,.13)*(l*.9+.04+lm*.55)*rt)/d;
  float a=1.-exp(-d*st);C+=T*a*c;T*=1.-a;if(T<.03)break;}
 float A=1.-T;
#ifdef FLOW
 const float ST=22.;
#else
 const float ST=13.;
#endif
 float qq=floor(A*ST+bd)/ST;qq=min(qq,.97);o=vec4(A>.001?C*(qq/A):vec3(0),1.-qq);}`;
export const COPY_FS = `#version 300 es
precision highp float;uniform sampler2D uS;uniform float uK;out vec4 o;void main(){o=texelFetch(uS,ivec2(gl_FragCoord.xy/uK),0);}`;
/** the glow a lamp makes in wet or foggy air: light gathered along each line of sight */
export const HALO_VS = `layout(location=0)in vec4 lA;layout(location=1)in vec4 lB;flat out vec4 B;out vec2 q;flat out float ld,R;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;B=lB;R=lA.w;vec4 p=proj(lA.xyz);ld=(lA.x+lA.y)*C*K+.5*lA.z;q=c*R;gl_Position=vec4(p.xy+q*uPpm/(uRes*.5),0,1);}`;
export const HALO_FS = `uniform sampler2D gz;flat in vec4 B;in vec2 q;flat in float ld,R;out vec4 o;
void main(){float z=texelFetch(gz,ivec2(gl_FragCoord.xy),0).r;float h=length(q);if(h>R)discard;float d=uCamD-(z*2.-1.)*90.;float e=max(h,.24);float I=(atan((ld-d)/e)+1.5708)/e;float f=1.-h/R;I*=f*f;float bd=bay(gl_FragCoord.xy+uCamS);float v=I*B.a;v=floor(sqrt(v)*15.+bd)/15.;v*=v;o=vec4(B.rgb*v,0);}`;
/** rain: streaks lit by the lamps they fall past, splashes on everything flat, rings on standing water */
export const RAIN_FS = AIR + FALL + `uniform float uRain,uSl;uniform int uL;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float z=texelFetch(gz,i,0).r;if(z>=1.)discard;vec4 e=texelFetch(g2,i,0);if(e.g>.5)discard;vec3 P=unproj(gl_FragCoord.xy,z);vec3 n=texelFetch(g1,i,0).xyz*2.-1.;vec3 c=vec3(0);
 vec2 wo=mod(uWOrg,1024.);float sheet=.55+.9*nz((P.xy+wo)*.02-uW*.12);float amt=clamp(uRain*sheet*fall(P.xy,wo),0.,1.3);if(amt<.01)discard;
 for(int L=0;L<uL;L++){float f=float(L);vec2 rp=gl_FragCoord.xy+uCamS*(.75+.25*f);rp.x+=rp.y*uSl;float w=3.+f;float cx=floor(rp.x/w);float a=h21(vec2(cx,f*57.));float len=9.+f*7.;float per=70.+f*22.;float y=rp.y+uTime*(430.+a*150.+f*110.);float sg=floor(y/per);float s=h21(vec2(cx+f*19.,sg));
  if(s<amt*.62&&floor(mod(rp.x,w))==floor(a*w)&&mod(y,per)<len*(.6+.6*a)){float t=h21(vec2(cx,sg+7.))*7.;vec3 p=P+V*t;vec4 fd=texture(uFld,fuv(p.xy));if(fd.a<.5||p.z>3.){vec3 lm=texture(uLM,fuv(p.xy)).rgb*exp(-max(p.z-3.5,0.)*.5);float tail=mod(y,per)/len;c+=(uAir*.75+uSunC*.12+vec3(.02,.025,.04)+lm*.95)*(.5-.28*tail);}}}
 if(n.z>.8){vec3 lm=texture(uLM,fuv(P.xy)).rgb*(P.z>3.?.3:1.);vec3 lc=uAir*.8+uSunC*.12+lm*.9+vec3(.03,.035,.05);vec2 wp=P.xy+wo;
  for(int k=0;k<2;k++){vec2 g=wp*(k==0?2.1:1.35)+float(k)*17.3;vec2 id=floor(g);float h=h21(id+float(k)*91.);float tm=uTime*(k==0?2.3:1.25)+h*9.;float cyc=floor(tm),ph=fract(tm);vec2 rn=vec2(h21(id+cyc*3.7),h21(id+cyc*5.1+40.));if(h21(id+cyc*1.3+80.)>amt*.8)continue;vec2 q=g-id-(.25+.5*rn);float r=length(q);
   if(k==0){if(ph<.14&&r<.075)c+=lc*.55;else if(ph<.34&&abs(r-.13)<.035&&fract(atan(q.y,q.x)*.8+h)>.6)c+=lc*.28;}
   else if(e.r>.18){float R=ph*.42;if(abs(r-R)<.034)c+=lc*.42*(1.-ph)*min(1.,e.r*1.6);}}}
 o=vec4(c,0);}`;
/** lying snow or ash, laid over the lit picture by swapping the ground's own colour for it, so every lamp and shadow already on it stays right */
export const COVER_FS = AIR + `uniform sampler2D g0,uTrk;uniform float uCov,uKind;uniform vec3 uTone;out vec4 o;
float tr(vec2 p){return texture(uTrk,p/64.).r;}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);o=vec4(1);float z=texelFetch(gz,i,0).r;if(z>=1.)discard;vec4 e=texelFetch(g2,i,0);if(e.g>.5||e.b>.75||e.r>.5&&e.b<.1)discard;vec3 n=texelFetch(g1,i,0).xyz*2.-1.;if(n.z<.4)discard;vec4 a=texelFetch(g0,i,0);if(a.a>.05)discard;
 vec3 P=unproj(gl_FragCoord.xy,z);if(e.b<.1&&P.z>.009)discard;vec2 wp=(floor((P.xy+mod(uWOrg,1024.))*16.+.02)+.5)/16.;float fl=step(P.z,.06);
 float a1=nz(wp*.031),a2=nz(wp*.13),g=h21(floor(wp*16.)),v=a1*.55+a2*.3+g*.15;vec4 f=texture(uFld,fuv(P.xy));float pv=fl*step(.17,f.a);
 float th=mix(.95,.16,uCov)+pv*mix(.16,.24,uCov)*(1.-uKind*.6)-(1.-fl)*.07;float t=fl*tr(wp);th+=t*t*.62*(1.6-uCov*.6);if(v<th)discard;
 float up=nz((wp+vec2(.5,.5))*.13)-a2+(nz((wp+vec2(.19,.19))*.5)-nz(wp*.5))*.5;float rim=(tr(wp-vec2(.125))-tr(wp+vec2(.0625)))*.5;
 float sh=1.+clamp(up*1.6,-.16,.12)+clamp(rim,-.28,.2)-t*.24+(g-.5)*.07-step(v,th+.045)*.12;sh=floor(sh*14.+.5)/14.;
 vec3 c=uTone*sh;if(uKind<.5&&g>.994&&sin(uTime*1.7+g*9000.)>.8)c*=1.7;c=mix(c,a.rgb,uKind*.28);o=vec4(min(c/max(a.rgb,vec3(.018)),vec3(16.)),1);}`;
/** the land seen from above, as heights: whatever has something over it stays clean. Leaves move and let snow through, so they do not count */
export const SKY_VS = `#version 300 es
precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=3)in vec4 aM;uniform vec3 uChunk;uniform vec4 uS;void main(){vec3 p=aP+uChunk;gl_Position=(int(aM.y*255.+.5)&1)!=0||aN.w>.5?vec4(3,3,3,1):vec4((p.xy-uS.xy)/uS.z*2.-1.,1.-2.*clamp(p.z/uS.w,0.,1.),1.);}`;
export const SKY_FS = `#version 300 es
precision highp float;void main(){}`;
/** Snow that has built up. The picture is moved, not the land: each pixel looks down the screen for snow deep enough to stand in front of it.
 * Where it finds the top of the snow it takes the light from there; where it meets the side of it, at an edge or a footprint, it draws that, a little darker. Below eaves hang icicles */
export const deepFS = (loads: number) => AIR + `uniform sampler2D g0,uTrk,uCp,uSky,uDry;uniform float uCov,uDeep,uIce;uniform vec4 uS;uniform int uN,uNb;uniform vec4 uB[${loads * 3}];uniform vec3 uTone;out vec4 o;
float tr(vec2 p){return texture(uTrk,p/64.).r;}
float ld(ivec2 i){return uCamD-(texelFetch(gz,i,0).r*2.-1.)*90.;}
vec3 octD(vec2 e){e=e*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
// plants are flat pictures, so there the round shape they pretend to have counts
bool leaf(vec4 e){return e.b>.55&&e.b<.65;}
vec3 flatN(ivec2 i,vec4 e){vec4 a=texelFetch(g1,i,0);if(leaf(e))return a.xyz*2.-1.;vec3 n=octD(vec2(a.a,e.a));return n.z<-.5?a.xyz*2.-1.:n;}
struct Snow{float h;float v;float th;vec3 P;vec2 wp;float fl;float keep;float lf;};
// how deep it lies on what this pixel shows, in metres; below 0 where there is none
Snow lies(ivec2 i){Snow s;s.h=-1.;s.keep=0.;s.lf=0.;float z=texelFetch(gz,i,0).r;if(z>=1.)return s;vec4 e=texelFetch(g2,i,0);if(e.g>.5||e.b<.1&&e.r>mix(.5,.93,clamp(uDeep*12.,0.,1.)))return s;vec3 n=flatN(i,e),P=unproj(vec2(i)+.5,z);if(leaf(e)&&P.z>.3)s.lf=1.;if(n.z<(s.lf>.5?.12:.4)||texelFetch(g0,i,0).a>.05)return s;
 s.P=P;vec2 wp=(floor((P.xy+mod(uWOrg,1024.))*16.+.02)+.5)/16.;s.wp=wp;bool low=e.b<.1,mv=e.b>.75;float a2=nz(wp*.13),g=h21(floor(wp*16.)),am=uDeep,cv=uCov;s.fl=low||P.z<.06&&!mv?1.:0.;
 if(low&&P.z>.009)s.keep=1.;
 vec2 q=(P.xy+(vec2(nz(wp*.9),nz(wp*.9+.37))-.5)*.7-uS.xy)/uS.z;if(q.x>0.&&q.y>0.&&q.x<1.&&q.y<1.&&(1.-texture(uSky,q).r)*uS.w>P.z+(mv?.7:s.lf>.5?.6+1.6*g:.4))return s;
 if(mv||P.z>2.){float on=0.;for(int k=0;k<uNb;k++){vec4 A=uB[k*3],B=uB[k*3+1],D=uB[k*3+2];if((D.z>.5)==mv||P.z<B.z||P.z>B.w)continue;vec2 d=P.xy-A.xy;d=vec2(dot(d,A.zw),dot(d,vec2(-A.w,A.z)));if(abs(d.x)>B.x||abs(d.y)>B.y)continue;
   if(mv){am=D.x*(1.-D.y*smoothstep(B.x*.1,B.x*.55,d.x));cv=clamp(am*16.,0.,1.);on=1.;}else am*=1.-.75*D.y;}
  if(mv&&on<.5)return s;if(!mv)cv=min(cv,clamp(am*30.+(uDeep<.02?1.:.25),0.,1.));}
 // on leaves it catches in clumps, most on top, and the leaves show between them
 if(s.lf>.5){float c=nz((wp+P.z*vec2(.7,-.4))*.55)*.75+g*.25;s.v=c*.6+min(n.z,.6)*.55+clamp(dot(texelFetch(g0,i,0).rgb,vec3(1.1,1.6,.6))-.45,-.25,.12);s.th=1.12-.53*clamp(cv*.45+am*2.4,0.,1.);if(s.v>s.th)s.h=min(am*.4,.05);return s;}
 float a1=nz(wp*.031),v=a1*.55+a2*.3+g*.15,pv=s.fl*step(.17,texture(uFld,fuv(P.xy)).a),t=s.fl*tr(wp);
 float th=mix(.95,.16,cv)+pv*mix(.16,.24,cv)*(1.-clamp(uDeep*9.,0.,1.))-(1.-s.fl)*.07-clamp(am*2.5,0.,.3)*(1.-t)+t*t*.62*(1.6-cv*.6);s.v=v;s.th=th;if(v<th&&s.keep<.5)return s;
 s.h=am*(.7+.6*a2)*smoothstep(.38,.8,n.z);if(s.fl>.5)s.h=min(s.h,.3)*.5*(1.-t);return s;}
// blades of grass lower than the snow is deep: the ground behind them
ivec2 past(ivec2 i){float b=texelFetch(g2,i,0).b,z=texelFetch(gz,i,0).r;if(b<.1||b>.75||z>=1.)return i;float h=unproj(vec2(i)+.5,z).z,d=ld(i);if(h>.02&&h<uDeep*1.6&&ld(i+ivec2(3,0))<d-h&&ld(i-ivec2(3,0))<d-h)i.y=max(0,i.y-int(h*K*uPpm+1.));return i;}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float z0=texelFetch(gz,i,0).r;if(z0>=1.)discard;float d=ld(i),px=K*uPpm;Snow s;
 i=past(i);d=ld(i);bool hit=false;ivec2 j=i;int k=min(uN,i.y);float up=0.;
 for(;k>=0;k--){j=i-ivec2(0,k);s=lies(j);if(s.h<0.)continue;up=s.h*px;
  if(up>=1.){float w=0.;for(int m=0;m<4;m++){ivec2 q=j+ivec2(m==0?-1:m==1?1:m==2?-3:3,0);if(abs(ld(q)-ld(j))<.3&&flatN(q,texelFetch(g2,q,0)).z>.4)w+=1.;}up=w<1.?0.:floor(up*(.28+.18*w)+.5);}
  if((k==0||up>=float(k))&&ld(j)+.5*float(k)/px>d-.02){hit=true;break;}}
 if(!hit){if(uIce<.02||texelFetch(g2,i,0).b>.75||texelFetch(g2,i,0).g>.5)discard;
  for(int m=1;m<9;m++){ivec2 q=i+ivec2(0,m);if(q.y>=int(uRes.y))break;Snow a=lies(q);if(a.h<.03||a.P.z<2.)continue;float c=floor((a.P.x-a.P.y+mod(uWOrg.x-uWOrg.y,1024.))*C*uPpm+.5),r=h21(vec2(c,7.)),l=r>.62?(r-.62)*24.*uIce:0.;if(ld(q)<d-.1||float(m)>l)discard;
   vec4 b=texelFetch(uCp,q,0);o=vec4(b.rgb*vec3(.62,.78,1.)/max(texelFetch(g0,q,0).rgb,vec3(.03))*(float(m)>l-1.?.95:.62)*uTone.g,0);return;}discard;}
 vec3 al=texelFetch(g0,j,0).rgb,c;if(s.keep>.5)c=al;else{vec2 wp=s.wp;float g=h21(floor(wp*16.)),a2=nz(wp*.13),t=s.fl*tr(wp);
  float rise=nz((wp+vec2(.5,.5))*.13)-a2+(nz((wp+vec2(.19,.19))*.5)-nz(wp*.5))*.5,rim=s.fl*(tr(wp-vec2(.125))-tr(wp+vec2(.0625)))*.5;
  float sh=1.+clamp(rise*1.6,-.16,.12)+clamp(rim,-.28,.2)-t*.24+(g-.5)*.07-step(s.v,s.th+.045)*.12*(1.-clamp(uDeep*8.,0.,1.));sh=floor(sh*14.+.5)/14.;c=uTone*sh;if(s.lf>.5)c=uTone*(.7+.3*smoothstep(0.,.14,s.v-s.th)+(g-.5)*.12);
  float side=up-float(k);if(up>=1.&&side>=1.&&(side>=2.||lies(past(j-ivec2(0,1))).h<0.))c*=vec3(.68,.75,.85)*(1.-.1*step(2.5,side));else if(g>.994&&sin(uTime*1.7+g*9000.)>.8)c*=1.7;}
 if(s.keep>.5){o=vec4(texelFetch(uCp,j,0).rgb,0);return;}
 // the light on the surface below, evened out: snow hides its boards and shingles. From the picture before wet things shine, or road paint would show through as sky
 vec3 L=vec3(0),A=vec3(.004);float dj=ld(j);for(int y=-1;y<2;y++)for(int x=-2;x<3;x++){ivec2 q=clamp(j+ivec2(x,y),ivec2(0),ivec2(uRes)-1);if(abs(ld(q)-dj)>.22||flatN(q,texelFetch(g2,q,0)).z<(s.lf>.5?0.:.4))continue;vec4 b=texelFetch(g0,q,0);if(b.a>.05)continue;vec3 l=texelFetch(uDry,q,0).rgb;float r=(l.r+l.g+l.b)/(b.r+b.g+b.b+.05);r*=r;L+=l*r;A+=(b.rgb+.012)*r;}
 o=vec4(min(L/A,vec3(4.))*c,0);}`;
/** snow and ash coming down: single pixels that sway, each lit by the lamp it passes. Some of the ash is still burning */
export const FLAKE_FS = AIR + FALL + `uniform float uSnow,uAsh;uniform vec2 uDr;uniform int uL;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);o=vec4(0);float z=texelFetch(gz,i,0).r;if(z>=1.)discard;if(texelFetch(g2,i,0).g>.5)discard;vec3 P=unproj(gl_FragCoord.xy,z);vec2 wo=mod(uWOrg,1024.);float sheet=.6+.8*nz((P.xy+wo)*.016-uW*.05),fa=fall(P.xy,wo);
 for(int L=0;L<uL;L++){float f=float(L);vec2 sz=vec2(13.+f*7.,12.+f*8.);vec2 rp=gl_FragCoord.xy+uCamS*(.8+.2*f)+uDr*(.62+.34*f)+f*37.;float col=floor(rp.x/sz.x);rp.y+=h21(vec2(col,f*13.+3.))*sz.y*7.;vec2 id=vec2(col,floor(rp.y/sz.y));float h=h21(id+f*31.7),k=h21(id*1.7+f*11.3+5.);
  float am=clamp(max(uSnow*fa,uAsh*.55)*sheet,0.,1.2);if(h>am*.92)continue;vec2 at=floor(vec2(.25+.5*k,.2+.6*fract(k*7.31))*sz+vec2(sin(uTime*(.7+k)+k*40.)*sz.x*.17,0));vec2 d=floor(rp-id*sz)-at;float s=f>1.5&&k>.3||f>.5&&k>.75?2.:1.,sx=s+floor(clamp((uWd.z-2.1)*3.,0.,8.)*(.4+k)*step(s,1.5));if(d.x<0.||d.y<0.||d.x>=sx||d.y>=s)continue;
  float t=fract(k*13.7)*7.;vec3 p=P+V*t;if(texture(uFld,fuv(p.xy)).a>.5&&p.z<3.)continue;vec3 lm=texture(uLM,fuv(p.xy)).rgb*exp(-max(p.z-3.5,0.)*.4);vec3 l=uAir*1.05+uSunC*.42+vec3(.02,.025,.035)+lm*1.05;vec3 sl=vec3(dot(uAir,vec3(.35,.5,.15)))*1.7+uAir*.7+uSunC*.6+vec3(.07,.08,.10)+lm*1.3;float ash=step(uSnow,fract(h*91.7)*max(uAsh*.55,.001));
  if(ash>.5){float hot=step(.86,fract(h*317.3));float fk=.55+.45*sin(uTime*(5.+k*7.)+k*60.);o=hot>.5?vec4(vec3(1.7,.62,.14)*fk,.9):vec4(l*vec3(.34,.32,.33),.85);}else o=vec4(sl*vec3(.92,.96,1.),.92);}
 if(o.a<=0.)discard;}`;
/** puffs and flames. kind 0 smoke, dust, steam · 1 flame · 2 fireball · 3 flash star · 4 ground ring · 5 spores */
export const PUFF_VS = DIR + `layout(location=0)in vec4 iA;layout(location=1)in vec4 iB;layout(location=2)in vec4 iC;layout(location=3)in vec4 iD;uniform sampler2D uLM;uniform vec4 uF;uniform float uFlip,uLean;uniform vec3 uPal[48];uniform vec4 uCore[6],uCoreC[6];uniform int uCores;
flat out vec4 vB,vC,vD;flat out vec3 vL,vCo,vCd,vHo,vMi,vEd;out vec2 q;flat out float ld;
// fires that shine into the smoke round them: how much light arrives at this puff, and from which side of the picture
void cores(vec3 b,float s){vCo=vec3(0);vCd=vec3(0,0,1);float m=0.;vec3 w=vec3(0);for(int i=0;i<uCores;i++){vec3 d=uCore[i].xyz-b;float l=max(length(d)-s*.35,0.),a=max(0.,1.-l/uCore[i].w);a*=a;vCo+=uCoreC[i].rgb*a;float g=a*uCoreC[i].r+a*uCoreC[i].b;if(g>m){m=g;w=d;}}
 if(m>0.){vec3 r=vec3((w.x-w.y)*C,-.5*(w.x+w.y)*C+K*w.z,K*(w.x+w.y)*C+.5*w.z);vCd=r/max(length(r),.35);}}
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vB=iB;vC=iC;vD=iD;float kd=iB.x,s=iA.w;int fu=kd==1.?max(int(iC.x+.5)-2,0):int(iD.x+.5);vHo=uPal[fu*3];vMi=uPal[fu*3+1];vEd=uPal[fu*3+2];if(kd==0.&&uFlip<.5)cores(iA.xyz,s);else{vCo=vec3(0);vCd=vec3(0,0,1);}q=c;vec3 b=iA.xyz;vec2 e=c*s;if(kd==1.){q.y=c.y*.5+.5;e=vec2(c.x*s+uLean*q.y*q.y*iD.x*.7,(c.y+1.)*.5*iD.x*K);}if(kd==4.)e.y*=.5;
 if(uFlip>.5){if(b.z<-.5){gl_Position=vec4(3);return;} /* burns a floor below: no mirror up here */b.z=-b.z;e.y=-e.y;}vec4 p=proj(b);ld=(b.x+b.y)*C*K+.5*b.z;vL=texture(uLM,(b.xy-uF.xy)/uF.z).rgb*exp(-max(b.z-3.,0.)*.35);vec2 px=floor(p.xy*uRes*.5+.5);gl_Position=vec4((px+e*uPpm)/(uRes*.5),0,1);}`;
export const PUFF_FS = `uniform sampler2D gz,g2,uNz;uniform vec3 uAir,uSunC,uInA,uSunD;uniform float uTime,uFlip,uHot;flat in vec4 vB,vC,vD;flat in vec3 vL,vCo,vCd,vHo,vMi,vEd;in vec2 q;flat in float ld;out vec4 o;
float nz(vec2 p){return texture(uNz,p).r;}
vec3 hot(float t){return t>.92?vec3(1.35,1.18,.72):t>.72?vec3(1.22,.80,.20):t>.50?vec3(1.12,.43,.07):t>.32?vec3(.80,.19,.04):t>.16?vec3(.38,.07,.05):vec3(.14,.045,.055);}
// the same six steps in the colours of a fuel
vec3 burn(float t){return t>.92?vHo*1.12:t>.74?vHo:t>.52?mix(vMi,vHo,.12):t>.34?mix(vEd,vMi,.42):t>.17?vEd*.62:vEd*.24+vec3(.02,.016,.03);}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float z=texelFetch(gz,i,0).r;if(z>=1.)discard;float sd=uCamD-(z*2.-1.)*90.;float kd=vB.x,sz=vB.y,ag=vB.z,al=vB.w,seed=vD.y;bool fu=kd!=1.&&vD.x>.5;if(uFlip<.5&&(uHot>.5)!=(kd==1.||kd==3.||kd==2.&&(ag<.6||fu)||kd==0.&&fu&&vC.a>.3&&ag<.55))discard;float bd=bay(gl_FragCoord.xy+uCamS);float gw=1.;
 if(uFlip>.5){vec4 e=texelFetch(g2,i,0);vec3 P=unproj(gl_FragCoord.xy,z);if(e.r<.16||P.z>.12||(kd!=1.&&kd!=2.&&kd!=3.))discard;gw=min((e.r-.1)*.95,.7);if(kd==2.)gw*=1.-ag;if(fract(gl_FragCoord.y*.5)<.25)gw*=.6;}
 if(kd==1.){ // a tongue of flame: wide foot, torn tip, hard steps of colour
  float y=q.y,sp=uTime*(1.0+.45*fract(seed*7.3));float w1=nz(vec2(seed*3.1+q.x*.05,y*.15-sp*.40))-.5,w2=nz(vec2(seed*5.7+q.x*.20,y*.30-sp*.85))-.5,w3=nz(vec2(seed*9.1+q.x*.34,y*.22-sp*1.05))-.5;
  float x=q.x+w1*2.1*y+w2*.8*y;float wd=pow(max(1.-y,0.),.75)*(.72+.28*smoothstep(0.,.16,y))*smoothstep(-.02,.05,y+.03);float k=wd-abs(x)+(w2*1.1+w3*1.3)*(.12+y*.75);if(k<=0.)discard;if(uFlip<.5&&ld+.25<sd-.05)discard;
  float t=clamp(k*.72+.12+(1.-y)*(1.-y)*.34+(w3+w2)*.55+(bd-.5)*.12,0.,1.)*vC.a;vec3 c=vC.r>2.5?burn(t):hot(t);if(vC.r<-.5)c=c.bgr*vec3(.9,1.05,1.15);else if(vC.r<.5)c=c.gbr*vec3(.55,1.,.35);float a=t<.24?step(bd,.25+t*2.):1.;o=vec4(c*a*gw,a*gw*.9);return;}
 if(kd==3.){float r=length(q),an=atan(q.y,q.x);float ray=.62+.38*pow(abs(cos(an*3.5+seed*6.)),5.)*(.6+.4*sin(an*2.+seed*20.));float k=1.-r/ray;if(k<=(bd-.5)*.2)discard;vec3 c=k>.45?vec3(2.4,2.25,1.8):k>.2?vec3(2.,1.45,.6):vec3(1.5,.7,.16);if(fu)c=k>.45?vec3(1.9)+vHo*.5:k>.2?vHo*1.5:vMi*1.3;o=vec4(c*al*gw,al*gw);return;}
 if(kd==4.){float r=length(q);float n=nz(q*.3+seed);float k=1.-abs(r-.86+(n-.5)*.16)*11.;if(k<bd)discard;vec3 L=uAir+uSunC*.4+vL;L/=1.+max(L.r,max(L.g,L.b))*.8;o=vec4(vC.rgb*L*al,al)*gw;return;}
 float r2=dot(q,q);if(r2>1.)discard;float n=nz(q*.16+vec2(seed,seed*1.7)+vec2(0,-ag*.18)),m=nz(q*.42+vec2(seed*2.3,-ag*.3));float r=sqrt(r2);float body=1.-r+(n-.5)*.95+(m-.5)*.45;float er=mix(.10,.92,ag*ag);if(kd==2.){er=mix(.02,.95,pow(ag,1.6));if(fu){er+=(1.-al)*ag*2.2;al=1.;}}float k=body-er;if(k<(bd-.35)*.16)discard;
 float nh=sqrt(max(1.-r2,0.));float dz=ld+nh*sz*.55-sd;if(uFlip<.5){if(dz<0.)discard;if(dz<.35&&dz/.35<bd)discard;}
 vec3 N=normalize(vec3(q.x+(m-.5)*1.3,q.y+(n-.5)*1.3,nh+.15));float up=clamp(N.y*.55+.5-N.x*.22+(m-.5)*.5,0.,1.);float lv=floor(up*4.+bd*(fu?.45:.9))/4.;if(fu&&kd==0.){up=clamp((N.y*.6-N.x*.25)*1.15+.42+(n-.5)*.7,0.,1.);lv=floor(up*4.+bd*.4)/4.;lv*=lv;}
 vec3 am=mix(uAir,uInA,vD.z);vec3 l=am*(.45+.75*lv)+uSunC*(1.-vD.z)*(.12+.62*lv)+vL*(.35+.75*(1.-lv*.6))*(fu?.4:1.);vec3 c=vC.rgb*l;
 if(vCo.r+vCo.g+vCo.b>.02){float g=clamp(dot(N,vCd)*.62+.42+(n-.5)*.25,0.,1.);g=floor(g*g*3.+bd*(fu?.45:.85))/3.;c+=(vC.rgb*.75+.14)*vCo*g;}if(fu&&kd==0.&&k<.13)c*=.62;
 float ht=vC.a*(1.-ag);if(kd==2.)ht=clamp(vC.a*(1.18-ag*1.75)+(n-.5)*.55+(m-.5)*.4-r*.22-(fu?(1.-lv)*.16+r*.14-.10:0.),0.,1.);if(ht>.16){float t=clamp(ht+(bd-.5)*.10,0.,1.);c=mix(c,fu?burn(t):hot(t),kd==2.?smoothstep(.12,.3,t):t*.6);}
 float a=al*(fu?1.:k<.10?.55:k<.22?.8:1.);if(vD.w>.5)a=step(bd,a);o=vec4(c*a,a)*gw;}`;
/** single-pixel lines: sparks, embers, debris, lightning */
export const LINE_VS = `layout(location=0)in vec4 iA;layout(location=1)in vec4 iB;layout(location=2)in vec4 iC;flat out vec4 vC;flat out float ld;
void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1);vec2 a=proj(iA.xyz).xy*uRes*.5,b=proj(iB.xyz).xy*uRes*.5;vec2 d=b-a;float l=length(d);d=l>.01?d/l:vec2(0,1);vec2 n=vec2(-d.y,d.x);float w=max(iA.w,1.);l=max(l,w);vec2 p=floor(a+.5)+d*(c.x*l)+n*(c.y-.5)*w;ld=(iA.x+iA.y+iB.x+iB.y)*.5*C*K+.25*(iA.z+iB.z)+iB.w;vC=iC;gl_Position=vec4(p/(uRes*.5),0,1);}`;
export const LINE_FS = `uniform sampler2D gz;flat in vec4 vC;flat in float ld;out vec4 o;void main(){float z=texelFetch(gz,ivec2(gl_FragCoord.xy),0).r;float sd=uCamD-(z*2.-1.)*90.;if(ld+.12<sd)discard;o=vec4(vC.rgb*vC.a,vC.a*.6);}`;

/** cloud shadows that slide over the land by day, and the shade a bank of smoke throws */
export const SHADE_FS = AIR + `uniform sampler2D uFlow;uniform vec2 uCl;uniform float uCloud,uDay,uHasQ;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);o=vec4(1);float z=texelFetch(gz,i,0).r;if(z>=1.||texelFetch(g2,i,0).g>.5)discard;vec3 P=unproj(gl_FragCoord.xy,z);float bd=bay(gl_FragCoord.xy+uCamS);vec2 sd=uSunD.xy/max(uSunD.z,.3);vec2 w=P.xy+sd*max(0.,-P.z)+uWOrg;
 float a=nz(w*.0021972656-uCl),b=nz(w*.0087890625-uCl*2.6);float c=smoothstep(.62-uCloud*.3,.74-uCloud*.3,a*.78+b*.22);c=floor(c*4.+bd)/4.;vec2 uv=fuv(P.xy+sd*max(1.3-P.z,0.));float s=(uHasQ>.5?texture(uFlow,uv).g:texture(uFld,uv).g)*1.5;s=1.-exp(-s);s=floor(s*6.+bd)/6.;
 vec3 f=mix(vec3(1),vec3(.62,.68,.80),c*uDay)*mix(vec3(1),vec3(.55,.56,.62),s*(.25+.75*uDay));if(abs(f.r-1.)+abs(f.g-1.)+abs(f.b-1.)<.01)discard;o=vec4(f,1);}`;
/** air that bends the picture: the ring round a blast, the shimmer over a fire. Always whole pixels */
export const BEND_VS = `layout(location=0)in vec4 iA;layout(location=1)in vec4 iB;out vec2 q;flat out vec4 B;flat out float ld;void main(){vec2 c=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;q=c;B=iB;vec2 e=c*iA.w;if(iB.x>.5)e=vec2(c.x*iA.w,(c.y*.5+.5)*iB.w);vec4 p=proj(iA.xyz);ld=(iA.x+iA.y)*C*K+.5*iA.z;gl_Position=vec4(p.xy+e*uPpm/(uRes*.5),0,1);}`;
export const BEND_FS = `uniform sampler2D uCp,uNz,gz;uniform float uTime;in vec2 q;flat in vec4 B;flat in float ld;out vec4 o;
void main(){vec2 d;if(B.x<.5){vec2 e=vec2(q.x,q.y*1.75);float r=length(e);float w=1.-abs(r-.86)*7.;if(w<=0.||r>1.)discard;d=-normalize(e)*w*B.y;}else{float y=q.y*.5+.5;float k=(1.-abs(q.x))*smoothstep(0.,.15,y)*(1.-y);vec2 n=vec2(texture(uNz,vec2(q.x*.11+B.z,y*.16-uTime*.21)).r,texture(uNz,vec2(q.x*.09-B.z,y*.2-uTime*.27+.4)).r)-.5;float sd=uCamD-(texelFetch(gz,ivec2(gl_FragCoord.xy),0).r*2.-1.)*90.;if(ld-1.5<sd-3.)k*=1.;d=vec2(n.x*9.,n.y*5.)*k*B.y;}
 ivec2 m=ivec2(floor(d+.5));if(m==ivec2(0))discard;ivec2 s=textureSize(uCp,0);o=vec4(texelFetch(uCp,clamp(ivec2(gl_FragCoord.xy)+m,ivec2(0),s-1),0).rgb,1);}`;
