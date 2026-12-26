// Shaders of the water. The bed is ordinary ground, lit like any other. On top of it comes a real surface (SURF), and then one pass over the
// whole picture (MIX) bends, dims and lights what lies below, mirrors what stands above, and wets the shore.
// Everything is worked out on a grid of 16 dots a metre that stays put in the world, and light comes in steps, so it stays pixel art.
import { OPEN, WAVE_GLSL } from '../waves';
import { MAXLOOKS } from './looks';

/** the field: uWA surface, depth, flow. uWB mud, kind, damp, foam. uWC metres to the bank / 32, a wall cuts it off, indoors. uWF is its corner and 1 / size */
export const FIELD = `uniform sampler2D uWA,uWB,uWC;uniform vec3 uWF;
vec2 fuv(vec2 p){return (p-uWF.xy)*uWF.z;}
bool inF(vec2 p){vec2 u=fuv(p);return u.x>.004&&u.y>.004&&u.x<.996&&u.y<.996;}
vec4 wA(vec2 p){return texture(uWA,fuv(p));}
int kindAt(vec2 p){return int(texelFetch(uWB,ivec2(floor(p-uWF.xy)),0).g*255.+.5);}
`;
/** how far the ground dips under water at a place */
export const BED = FIELD + `// beside a wall or a quay it drops at once instead of sloping
float bedZ(vec2 p){if(!inF(p))return 0.;vec4 a=wA(p);float d=a.y,own=9.;bool cut=false,dry=false;for(int i=0;i<4;i++){ivec2 t=ivec2(floor(p-uWF.xy+vec2(i&1,i>>1)*.02-.01));float g=texelFetch(uWC,t,0).g,e=texelFetch(uWA,t,0).y;if(g>.1)cut=true;if(e<=0.)dry=dry||g>.9;else own=min(own,e);}
 if(cut){if(dry)return 0.;if(own<9.)d=max(d,own);}return min(0.,a.x-d);}
`;
const LOOK = `uniform vec4 uLk[${MAXLOOKS * 5}];
#define LK(k,n) uLk[(k)*5+(n)]
`;
/** small waves out of one picture that repeats every 16 metres: r, g slope, b height, a dots for foam */
/** what the bottom looks like: the picture of its kind, stones, sand in ribs, and plants */
export const BED_FS = BED + LOOK + `uniform float uBedT[${MAXLOOKS}];uniform vec3 uBedC[${MAXLOOKS}];in vec3 vB;int bk;int bedT(){return int(uBedT[bk]+.5);}
vec3 bed(vec2 wp,vec2 l,vec3 n){bk=max(kindAt(vP),1)-1;float d=-vB.z;vec3 t=texture(uTex,vec3(l*.5,uBedT[bk])).rgb*1.5;vec2 s=floor(wp*16.);vec3 c=t*uBedC[bk]*(.80+.34*vn(wp*.35));
 if(LK(bk,2).x>.6&&bk!=6){float rb=sin(wp.x*5.+wp.y*2.4+vn(wp*.7)*5.);c*=1.+.10*step(.3,rb)-.08*step(rb,-.5);vec2 g=floor(wp*2.7),q=fract(wp*2.7)-.5-(vec2(h21(g),h21(g+9.))-.5)*.5;float r=.10+.22*h21(g+4.);if(h21(g+17.)>.72&&length(q)<r)c=mix(vec3(.42,.42,.44),vec3(.62,.58,.52),h21(g+2.))*t*(q.x+q.y<-.05?1.15:.8);}
 float w=LK(bk,2).w;if(w>0.){float p=vn(wp*.33+20.)*.7+vn(wp*1.4)*.3,k=smoothstep(1.02-w*.62,1.10-w*.62,p+h21(s)*.14)*smoothstep(.25,.9,d);float bl=step(.35,fract(s.x*.37+h21(vec2(s.x,floor(s.y/5.)))*2.));c=mix(c,mix(vec3(.10,.22,.10),vec3(.26,.40,.14),bl*h21(floor(s/vec2(1,4)))),k*.85);}
 return c*mix(.82,1.,smoothstep(.55,.95,n.z));}`;
const RIPPLE = `uniform sampler2D uRip;uniform float uT;uniform vec2 uBlow;
vec4 rip(vec2 p){return texture(uRip,p/16.);}
vec2 rs(vec2 p){return rip(p).rg*2.-1.;}
// two pictures drift over each other, so that no pattern can be seen moving. Where the water runs, they are carried along, in two turns
vec2 small(vec2 p,vec2 f,float run){vec2 d=uBlow*.35;vec2 a=rs(p*.8+d*uT*.5+vec2(.10,.06)*uT)+rs(vec2(p.y,-p.x)*1.27+vec2(.16,.10)*uT+d.yx*uT*.3)*.6+rs(p*.31-vec2(.11,-.17)*uT)*.5;
 if(run<.04)return a*.4;float t=uT*.45,k=fract(t),k2=fract(t+.5);vec2 q=f*2.2;vec2 b=mix(rs(p*1.1-q*k2)+rs(p.yx*vec2(1,-1)*2.1-vec2(q.y,-q.x)*k2)*.6,rs(p*1.1-q*k)+rs(p.yx*vec2(1,-1)*2.1-vec2(q.y,-q.x)*k)*.6,1.-abs(2.*k-1.));return mix(a*.4,b*.75,min(run,1.));}
float dots(vec2 p,vec2 f){float t=uT*.45,k=fract(t),k2=fract(t+.5);vec2 q=f*2.2;return mix(rip(p*1.6-q*k2).a,rip(p*1.6-q*k).a,1.-abs(2.*k-1.));}
`;
/** The surface. It is drawn in squares of 8 x 8 tiles, wherever the field has water. */
export const SURF_VS = (head: string) => head + FIELD + LOOK + WAVE_GLSL + `layout(location=0)in vec2 aB;out vec3 vP;out float vO;
const vec2 Q[6]=vec2[6](vec2(0,0),vec2(1,0),vec2(1,1),vec2(0,0),vec2(1,1),vec2(0,1));
void main(){int q=gl_VertexID/6;vec2 p=aB+(vec2(q&7,q>>3)+Q[gl_VertexID%6]);vec4 a=wA(p);float sh=texture(uWC,fuv(p)).r*32.,o=clamp(sh/${OPEN.toFixed(1)},0.,1.);o=.12+.88*o*o*(3.-2.*o);int k=kindAt(p-.001);if(k==0)k=kindAt(p+.001);
 if(sh<.3)o=.12*clamp(a.y,0.,1.);o*=clamp(a.y*2.,0.,1.);if(k>0)o*=LK(k-1,2).y;vO=o;vP=vec3(p,a.x+uSea.x*o*swell(p).z+.012);gl_Position=proj(vP);}`;
export const SURF_FS = (head: string) => head + FIELD + LOOK + WAVE_GLSL + RIPPLE + `in vec3 vP;in float vO;layout(location=0)out vec4 oW;layout(location=1)out vec4 o0;layout(location=2)out vec4 o1;layout(location=3)out vec4 o2;
uniform sampler2D gz;uniform float uRain,uIce;uniform vec2 uWOrg;uniform float uBig;
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);return n.xy*.5+.5;}
float ld(float z){return uCamD-(z*2.-1.)*90.;}
void main(){if(gl_FragCoord.z>texelFetch(gz,ivec2(gl_FragCoord.xy),0).r)discard;
 vec2 wp=vP.xy+uWOrg,s16=floor(wp*16.),p=(s16+.5)/16.,lp=p-uWOrg;vec4 a=wA(lp),b=texture(uWB,fuv(lp));ivec2 it=ivec2(floor(lp-uWF.xy));vec4 own=texelFetch(uWA,it,0),c=texelFetch(uWC,it,0);
 int k=int(texelFetch(uWB,it,0).g*255.+.5);if(k==0||c.g>.9&&own.y<=0.)discard;float dep=c.g>.3&&own.y>0.?max(a.y,own.y):a.y;vec4 A=LK(k-1,0),B=LK(k-1,1),D=LK(k-1,2);
 float nb=texture(uWC,fuv(lp)).a*32.;vec2 f=a.zw;float run=length(f);
 // the edge: a ragged line that breathes with the waves
 float lap=sin(uT*.8+vn(wp*.3)*6.)*.5+.5,surge=(.03+.14*uSea.x*vO)*D.y;float edge=dep+(h21(s16)-.5)*.05+(vn(wp*2.3)-.5)*.10-surge*lap;if(edge<=0.)discard;
 vec3 sw=swell(lp)*uSea.x*vO;vec2 sl=sw.xy;float amp=B.w*(.35+uSea.x*.9+min(run,1.5)*.3);vec2 r=small(p,f,run*1.2);sl+=r*amp*.55*smoothstep(0.,.35,dep);
 float ri=0.;for(int i=0;i<uRings;i++){vec4 R=uRing[i];vec2 q=lp-R.xy;float L=length(q),w=.2+R.z*.1,e=(L-R.z)/w;if(abs(e)<1.5){float g=exp(-e*e*2.5)*R.w;sl+=q/(L+.01)*sin(e*4.2)*g*.55;ri+=g*(.5+.5*cos(e*4.2));}}
 if(uRain>.02)for(int i=0;i<2;i++){vec2 g=wp*(i==0?1.7:2.3)+float(i)*7.3,id=floor(g);float h=h21(id+float(i)*31.),t=uT*1.3+h*9.,ph=fract(t);vec2 q=fract(g)-.5-(vec2(h21(id+floor(t)*3.),h21(id+floor(t)*5.+9.))-.5)*.5;if(h21(id+floor(t)*7.)<uRain){float L=length(q),e=(L-ph*.42)*16.;sl+=q/(L+.01)*exp(-e*e*.5)*(1.-ph)*.5;}}
 // white water: where crests break, along the shore, in a current, inside rings
 float hi=sw.z/max(uSea.x*vO,.02),fo=dots(p,f),cr=smoothstep(.25,.95,hi+r.x*.4)*uSea.y*vO*1.25;
 float band=fract(nb*.55+uT*.17+vn(wp*.25)*.8),sb=smoothstep(.70,.96,band)*(1.-smoothstep(.96,1.,band))*smoothstep(4.5*uBig*D.y+.6,.3,nb)*smoothstep(.0,.35,nb)*min(D.y+.15,1.);
 float rim=smoothstep((own.y>0.?clamp(own.y*.55,.012,.16):.05)+surge*step(.1,own.y),.0,edge)*.75,rush=smoothstep(.7,2.6,run)*.75,F=max(max(cr,sb*(.35+uSea.x*1.4)),max(rim*(.35+uSea.x),max(rush,ri*.75)))*D.z+b.a*1.05;
 float wh=smoothstep(1.02-F,1.12-F,fo+.12*F);wh=floor(wh*2.+.5)/2.;
 // frost grows from the banks: sheets with ragged edges, cracks and snow blown over them
 if(uIce>.01){float grow=uIce*1.5-.42-(1.-uIce)*min(nb,16.)*.14-min(run,1.5)*.45+(vn(wp*.35)*.6+vn(wp*1.7)*.3+dots(p*.5,vec2(0))*.12-.55);if(grow>0.){float cr2=step(.90,rip(p*.31).a)+.6*step(.93,rip(p.yx*.7+.3).a),sn=step(.62,vn(wp*vec2(.5,1.1))*.6+vn(wp*2.3)*.3+rip(p).b*.1);sl=vec2(0);wh=2.+clamp(.18+.45*sn+.3*cr2+.5*step(grow,.05),0.,.95);}}
 vec3 n=normalize(vec3(-clamp(sl,-.55,.55),1));oW=vec4(sl,wh,float(k));o0=vec4(1);o1=vec4(n*.5+.5,octE(normalize(vec3(-sw.xy,1))).x);o2=vec4(1,c.b,0,octE(normalize(vec3(-sw.xy,1))).y);}`;

/** q: 2 Medium, 3 High, 4 Full */
export const MIX_FS = (head: string, q: number) => head + FIELD + LOOK + RIPPLE + `
uniform sampler2D uWa,uLit,uL,uL2,g0,g1,g2,gz,uSunZ;uniform sampler2DShadow uSun;uniform mat4 uSM;uniform vec3 uSunD,uSunC,uAmb,uUp,uInAmb,uFogC;uniform vec2 uWOrg;uniform float uRain,uNight,uCloud,uHas2,uShadow;out vec4 o;
float ld(float z){return uCamD-(z*2.-1.)*90.;}
float sunAt(vec3 P){if(uShadow<.5)return 0.;vec4 q=uSM*vec4(P,1);q.xyz=q.xyz*.5+.5;return q.x<0.||q.x>1.||q.y<0.||q.y>1.?1.:texture(uSun,vec3(q.xy,q.z-.0012));}
// Light through moving water gathers in lines: how much each patch of surface is squeezed on its way down says how bright they are
float net(vec2 p,float d,vec2 f,float run){const float e=1./16.,uNet=.62;p=(floor(p*16.)+.5)/16.;vec2 s0=small(p,f,run),sx=small(p+vec2(e*2.,0),f,run),sy=small(p+vec2(0,e*2.),f,run);float k=clamp(.18+d*.22,.18,.62);mat2 J=mat2(vec2(1,0)-(sx-s0)/(e*2.)*k*uNet,vec2(0,1)-(sy-s0)/(e*2.)*k*uNet);float a=abs(determinant(J));return clamp(1./(a+.16)-.55,0.,2.6);}
vec3 sky(vec3 r,vec2 at){float h=clamp(r.z,0.,1.);float day=clamp(dot(uUp,vec3(.8)),0.,1.);vec3 hor=uUp*1.12+uSunC*.13,zen=uUp*vec3(.52,.78,1.28);vec3 c=mix(hor,zen,smoothstep(.12,.85,h));
 vec2 d=r.xy/max(r.z,.18)*2.2+at*.055+uBlow*uT*.02;float n=vn(d)*.55+vn(d*2.3+7.)*.3+vn(d*5.1+3.)*.15,cl=smoothstep(.66-uCloud*.42,.80-uCloud*.30,n);c=mix(c,(uUp*1.55+uSunC*.42)*mix(1.,.62,uCloud)+.01,cl*.85);
 if(uNight>.2&&uCloud<.8){vec2 g=(r.xy/max(r.z,.2)*7.+at*.9)*1.3,id=floor(g);float s=h21(id+3.);vec2 q=fract(g)-.5;c+=step(.93,s)*step(length(q),.10+.1*fract(s*91.))*uNight*(1.-cl)*(1.-uCloud)*(.55+.45*sin(uT*2.+s*300.))*vec3(.7,.8,1.)*1.1;}return c;}
void main(){ivec2 i=ivec2(gl_FragCoord.xy),mx=ivec2(uRes)-1;vec4 W=texelFetch(uWa,i,0),lit=texelFetch(uLit,i,0);float zs=texelFetch(gz,i,0).r;if(zs>=1.){o=lit;return;}vec3 P=unproj(gl_FragCoord.xy,zs);float dz=bay(gl_FragCoord.xy+uCamS)-.5;
 float sl=dot(uSunC,vec3(.3,.5,.2)),al=dot(uAmb,vec3(.3,.5,.2)),part=sl/(sl+al+.02);
 if(W.w<.5){ // not water: damp ground at the edge, and light from the water dancing on walls, hulls and posts beside it
  vec3 c=lit.rgb;vec4 e=texelFetch(g2,i,0);vec3 n=texelFetch(g1,i,0).xyz*2.-1.;if(e.b<.6||n.z<.5){vec2 at=P.xy+(n.z<.6?n.xy*.7:vec2(0));if(inF(at)){vec4 a=wA(at);
   if(n.z>.8&&P.z<a.x+.12){float w=max(smoothstep(-.42,-.02,a.y+(vn((P.xy+uWOrg)*2.3)-.5)*.2),texture(uWB,fuv(P.xy)).b*step(e.g,.5));w=floor(w*3.+dz+.5)/3.;if(w>0.){c*=1.-.42*w;c+=uUp*.05*w;}}
   else if(n.z<.6&&a.y>.08&&P.z>a.x&&P.z<a.x+2.6){int k=max(kindAt(at),1)-1;float lum=max(sunAt(vec3(at,a.x+.05))*part,.12*uNight);float g=net((abs(n.x)>abs(n.y)?vec2(P.y,P.z*1.3+P.x):vec2(P.x,P.z*1.3+P.y))+uWOrg,1.6,vec2(0),0.);c+=c*step(.75,g+dz*.3)*min(g,1.8)*lum*LK(k,2).x*(1.-(P.z-a.x)/2.6)*1.1;}}}
  o=vec4(c,lit.a);return;}
 int k=int(W.w+.5)-1;vec4 A=LK(k,0),B=LK(k,1),D=LK(k,2),E=LK(k,3),G=LK(k,4);vec4 a=wA(P.xy),b=texture(uWB,fuv(P.xy));vec2 wp=P.xy+uWOrg,p16=(floor(wp*16.)+.5)/16.;vec2 s=W.xy;float ind=texelFetch(g2,i,0).g;
 vec3 v=vec3(-.6123724,-.6123724,-.5);vec3 up=mix(uAmb*.62+uUp*.38,uInAmb,ind);
 // what lies below, bent by the slope of the surface
 float d0=ld(zs);ivec2 q=i;{vec2 of=vec2(s.x-s.y,-(s.x+s.y)*.5)*C*uPpm*min((d0-ld(texelFetch(uSunZ,i,0).r))*.30,.8);ivec2 t=clamp(i+ivec2(round(of)),ivec2(0),mx);if(texelFetch(uSunZ,t,0).r>zs&&texelFetch(uWa,t,0).w>.5)q=t;}
 float zb=texelFetch(uSunZ,q,0).r,path=max(d0-ld(zb),0.);vec4 bl=texelFetch(uLit,q,0);vec3 bed=bl.rgb,bp=unproj(vec2(q)+.5,zb);float deep=max(P.z-bp.z,0.);
 float mud=b.r;bool iced=W.z>=1.9;vec3 fade=A.rgb*(1.+mud*5.)+mud*vec3(.7,1.,1.5);
 {vec3 cp=bp+uSunD*(deep/max(uSunD.z,.35));float sv=sunAt(bp+vec3(0,0,.05)),g=net(cp.xy+uWOrg,deep,a.zw,length(a.zw));g=floor(g*4.+dz+.5)/4.;float lum=(part*sv+.10)*(1.-ind)+.35*ind;bed*=1.+(g-.62)*D.x*lum*smoothstep(0.,.25,deep)*exp(-deep*.35)*(1.-mud);}
 vec3 L=uHas2>.5?texelFetch(uL2,i,0).rgb:texelFetch(uL,i,0).rgb,T=exp(-fade*path*.62);{float m=max(L.r,max(L.g,L.b)),top=.55+sl+al;if(m>top)L*=(top+(m-top)*.22)/m;}vec3 body=mix(B.rgb,vec3(.46,.36,.22),mud*.8);
 float swv=clamp(dot(s,vec2(-.72,-.52)),-.5,.5);vec3 c=bed*T*(1.-.12*smoothstep(0.,.4,deep))+body*L*(1.-T)*(.80+swv*1.3)*mix(1.,.62,uNight*(1.-ind));
 // what stands above
 float K1=1.-G.w;vec3 n=normalize(vec3(-s*vec2(.55),1));float co=max(dot(-v,n),0.),F=mix(.05,1.,pow(1.-co,3.2));F=clamp(A.w*(.35+F*3.6),0.,.92)*smoothstep(0.,.18,path);vec3 r=reflect(v,n);r.z=max(r.z,.12);r=normalize(r);
 vec3 rf=ind>.5?uInAmb*.5:sky(r,wp);
 {float hit=0.;vec3 hc=vec3(0);vec2 rp=vec2((r.x-r.y)*C,-.5*(r.x+r.y)*C+K*r.z)*uPpm;float rd=K*C*(r.x+r.y)+.5*r.z,t=.06+.05*(dz+.5),pt=0.;
  for(int j=0;j<${[0, 0, 22, 40, 64][q]};j++){ivec2 h=ivec2(gl_FragCoord.xy+rp*t);if(h.x<0||h.y<0||h.x>mx.x||h.y>mx.y)break;float zq=texelFetch(gz,h,0).r;if(zq<1.){float df=ld(zq)-(d0+rd*t);if(df>0.&&df<.22+t*.16&&texelFetch(uWa,h,0).w<.5){
    float lo=pt,up2=t;for(int m=0;m<${[0, 0, 0, 3, 4][q]};m++){float md=.5*(lo+up2);ivec2 y=ivec2(gl_FragCoord.xy+rp*md);if(ld(texelFetch(gz,y,0).r)>d0+rd*md)up2=md;else lo=md;}h=ivec2(gl_FragCoord.xy+rp*up2);
    vec4 H=texelFetch(uLit,h,0);hc=H.rgb*(1.+H.a*1.6);hit=1.;break;}}pt=t;t+=${['0.', '0.', '.10+t*.13', '.05+t*.075', '.035+t*.045'][q]};if(t>13.)break;}
  if(hit>.5){float br=dot(hc,vec3(.3,.5,.2));rf=hc;F=max(F,min(.85,A.w*(1.+br)*1.15*smoothstep(0.,.15,path)));}}
 F*=K1;c=mix(c,rf,F);
 if(iced){float w=W.z-2.;vec3 ic=mix(vec3(.50,.68,.78),vec3(.90,.95,1.),w)*(L*.95+.02);o=vec4(mix(mix(c,ic,.55),ic,clamp(w*1.3,0.,1.))+uSunC*.0,0.);return;}
 // sun, moon and lamps glitter on the slopes that face them
 if(ind<.5&&sl>.01){float el=clamp(uSunD.z,.2,.95),az=atan(uSunD.y,uSunD.x)-.7853982;vec3 sv=normalize(vec3(-cos(.7853982+az*.3),-sin(.7853982+az*.3),0)*sqrt(1.-el*el)+vec3(0,0,el)),hh=normalize(sv-v);vec3 m=normalize(vec3(-s*1.15,1));float g=max(dot(m,hh),0.);float on=step(mix(.9945,.985,uNight)+.004*h21(floor(wp*16.)+floor(uT*5.)),g)*sunAt(P+vec3(0,0,.05));c+=uSunC*on*(uNight>.5?2.6:1.25)*mix(1.,.5,el);}
 if(uHas2>.5){vec4 l2=texelFetch(uL2,i,0);float m=max(l2.r,max(l2.g,l2.b))+1e-4;c+=l2.rgb/m*floor(clamp(l2.a-1.3,0.,2.)*4.+dz+.5)/4.*.5;}
 c+=G.rgb*(.55+.45*vn(wp*.8+uT*.2))*(1.-T.g);
 // what floats on it
 float push=length(s)*1.3;if(E.w>.01){float m=vn(wp*.55+a.zw*0.)*.6+vn(wp*1.9+4.)*.25+rip(p16*1.3).a*.22,cov=smoothstep(1.-E.w-.03,1.-E.w+.03,m*1.02-push*.35+.1);float lf=.72+.5*h21(floor(wp*8.))*step(.3,rip(p16*3.).a)+.2*vn(wp*7.);c=mix(c,E.rgb*L*lf,step(.5+dz*.3,cov));}
 float con=0.;for(int j=0;j<6;j++){ivec2 h=clamp(i+(j==0?ivec2(2,0):j==1?ivec2(-2,0):j==2?ivec2(0,2):j==3?ivec2(0,-1):j==4?ivec2(3,2):ivec2(-3,2)),ivec2(0),mx);if(texelFetch(uWa,h,0).w>.5)continue;float zq=texelFetch(gz,h,0).r;if(zq>=1.)continue;vec3 Q=unproj(vec2(h)+.5,zq);if(abs(Q.z-P.z)<.24&&length(Q.xy-P.xy)<.4&&texelFetch(g2,h,0).b>.2)con=1.;}
 float foam=max(W.z,con*step(.42-.3*length(a.zw)-uBlow.x*0.,rip(p16*1.6+vec2(uT*.1)).a+.16*sin(uT*2.+wp.x*2.+wp.y*3.))*min(D.z+.35,1.)*.8);
 vec3 fc=mix(vec3(.86,.93,.97),vec3(.80,.72,.55),mud*.7)*(L*.92+.03);c=mix(c,fc,foam*.88);
 o=vec4(c,0.);}`;
