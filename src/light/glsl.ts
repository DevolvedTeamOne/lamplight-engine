// Shaders of the better lighting (levels Medium to Full). Level Low does not use this file: it runs the plain passes in gfx.ts.
// They all work on the small pixel buffer, and every soft edge ends in the same dithered steps as the art, so the picture stays pixel art.
const GB = `uniform sampler2D g0,g1,g2,gz;`;
/** The surface without its relief, packed into two bytes: soft shadows need to know how the ground really lies. */
const OCT = `
vec2 octE(vec3 n){n/=abs(n.x)+abs(n.y)+abs(n.z);vec2 e=n.z>=0.?n.xy:(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return e*.5+.5;}
vec3 octD(vec2 e){e=e*2.-1.;vec3 n=vec3(e,1.-abs(e.x)-abs(e.y));if(n.z<0.)n.xy=(1.-abs(n.yx))*vec2(n.x>=0.?1.:-1.,n.y>=0.?1.:-1.);return normalize(n);}
`;
/** Relief read out of the pictures themselves: bright is high, dark is a gap. Works for drawn and for painted art alike. */
export const RELIEF = OCT + `
uniform highp sampler2DArray uSlope;
vec2 slope(vec3 u,float k){return clamp((texture(uSlope,u).rg*255.-128.)/127.*k,-.6,.6);}
vec3 bump(vec3 n,vec3 u,float k,bool turned){vec2 g=slope(u,k);if(turned)g=g.yx;vec3 a=abs(n.z)>.6?vec3(g,0):abs(n.x)>abs(n.y)?vec3(0,g):vec3(g.x,0,g.y);return normalize(n-a);}
`;
/** How steep every surface is at every texel, worked out once when a picture arrives: one look later on instead of four. */
export const SLOPE_FS = `#version 300 es
precision highp float;uniform highp sampler2DArray uTex;uniform int uN;out vec4 o;
float hgt(int x,int y){int s=textureSize(uTex,0).x;return dot(texelFetch(uTex,ivec3((ivec2(gl_FragCoord.xy)+ivec2(x,y)+s)%s,uN),0).rgb,vec3(.3,.5,.2));}
void main(){vec2 g=vec2(hgt(2,0)-hgt(-2,0),hgt(0,2)-hgt(0,-2));o=vec4((floor(g*127.+.5)+128.)/255.,0,1);}`;
// Looks around a spot lie on a spiral. Every pixel turns the same one, so sine and cosine are needed only once: call turn(t) first.
const SPIRAL = Array.from({ length: 24 }, (_, i) => `vec2(${Math.cos(i * 2.3999632).toFixed(6)},${Math.sin(i * 2.3999632).toFixed(6)})`);
const TAPS = `
const vec2 AROUND[24]=vec2[24](${SPIRAL.join()});const float FAR[24]=float[24](${SPIRAL.map((_, i) => Math.sqrt(i + .5).toFixed(6)).join()});mat2 TURN;
void turn(float t){float a=t*6.2831853,c=cos(a),s=sin(a);TURN=mat2(c,s,-s,c);}
vec2 vogel(int i,int n){return TURN*AROUND[i]*(FAR[i]*inversesqrt(float(n)));}
`;
/** Sky, bounce from the ground, and the sun or moon with an edge that widens the further away the thing is that throws the shadow. */
export const AMB2_FS = (n: number) => GB + OCT + TAPS + `uniform sampler2DShadow uSun;uniform sampler2D uSunZ;uniform mat4 uSM;uniform float uRr,uSunR;uniform vec3 uSunD,uSunC,uAmb,uInAmb,uUp,uDown;out vec4 o;
void main(){float Dr=1./length(vec3(uSM[0].z,uSM[1].z,uSM[2].z));ivec2 i=ivec2(gl_FragCoord.xy);float z=texelFetch(gz,i,0).r;if(z>=1.){o=vec4(0);return;}vec4 N=texelFetch(g1,i,0),e=texelFetch(g2,i,0);vec3 n=normalize(N.xyz*2.-1.),f=octD(vec2(N.a,e.a)),P=unproj(gl_FragCoord.xy,z);
 vec3 sky=uAmb*(.62+.12*n.x)+uUp*(.38*n.z)+uDown*(.5-.5*n.z),amb=mix(sky,uInAmb*(.75+.25*n.z),e.g);if(e.b>.75)amb*=1.34;float s=0.,nl=dot(n,uSunD),fl=max(dot(f,uSunD),.12),lf=step(.55,e.b)*step(e.b,.7);
 if((nl>0.||lf>.5)&&uSunC.r+uSunC.g+uSunC.b>.01){vec4 q=uSM*vec4(P+f*.045,1);q.xyz=q.xyz*.5+.5;
  if(q.x<0.||q.x>1.||q.y<0.||q.y>1.)s=1.;else{vec3 U=vec3(uSM[0][0],uSM[1][0],uSM[2][0])*uRr,V=vec3(uSM[0][1],uSM[1][1],uSM[2][1])*uRr;vec2 pl=clamp(vec2(dot(f,U),dot(f,V))/fl,-3.,3.)*uRr/Dr*(1.-lf);
   float R=.28*uSunR/(2.*uRr),b=0.,c=0.;turn(bay(gl_FragCoord.xy+uCamS));for(int k=0;k<8;k++){vec2 d=vogel(k,8)*R;float h=texture(uSunZ,q.xy+d).r,r=q.z+dot(pl,d)-.0005;if(h<r){b+=h;c++;}}
   if(c<.5)s=1.;else if(c<7.5){float w=clamp((q.z-b/c)*2.*Dr*.0042*uSunR,.012,.05+.045*uSunR)*clamp(uSunD.z*1.7,.3,1.)/(2.*uRr);for(int k=0;k<${n};k++){vec2 d=vogel(k,${n})*w;s+=texture(uSun,vec3(q.xy+d,q.z+dot(pl,d)-.0005));}s/=${n}.;}}}
 vec3 h=normalize(uSunD+vec3(.6124,.6124,.5));float sp=pow(max(dot(n,h),0.),24.)*(.05+e.r*1.4)*s*step(0.,nl)*dot(uSunC,vec3(.3,.5,.2))*(1.-lf);
 // leaves: the light wraps around them, and some of it comes through from behind, warmer than it went in
 vec3 su=uSunC*(lf>.5?vec3(max(nl*.72+.28,0.))+vec3(.42,.46,.14)*max(-nl+.15,0.):vec3(max(nl,0.)));o=vec4(amb+su*s,sp);}`;
export const LIGHT2_VS = `layout(location=0)in vec4 lA;layout(location=1)in vec4 lB;layout(location=2)in vec4 lC;layout(location=3)in vec3 lD;layout(location=4)in vec4 lE;layout(location=5)in vec4 lG;flat out vec4 A,B,D,E;flat out vec3 F,G;
void main(){A=lA;B=lB;D=lC;F=lD;E=lE;G=lG.xyz;vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vec4 c=proj(vec3(lA.xy,lD.x));vec2 e=vec2(lA.w*uPpm*1.02,lA.w*uPpm*.52);vec2 s=q*e;if(q.y>0.)s.y+=max(4.5,lA.z-lD.x)*K*uPpm;gl_Position=vec4(c.xy+s/(uRes*.5),0,1);}`;
/** One lamp. E is its size, its place among the shadow tiles (-1 for none), the near and the far end of those tiles. G is where the lamp stood when they were drawn: a flame dances a little around it. */
export const LIGHT2_FS = (POL: number, cube: boolean, n: number) => GB + OCT + TAPS + `uniform sampler2D uPol;${cube ? 'uniform sampler2DShadow uCube;uniform sampler2D uCubeZ;uniform vec2 uTiles;' : 'uniform sampler2D uSh0,uSh1,uSh2,uSh3;'}flat in vec4 A,B,D,E;flat in vec3 F,G;out vec4 o;
float ra(float a){return texelFetch(uPol,ivec2(int((a/6.2831853+1.)*${POL}.)%${POL},int(D.x+.5)),0).r;}
// how much of the lamp shows past the walls: the edge is as wide as the lamp is big, and widens behind the corner
float walls(float an,float ql,float t){float w=min(E.x/max(ql,.25)*2.5+.012,.4),m=1e9,c=0.;for(int k=0;k<4;k++){float r=ra(an+(float(k)+t-2.)*.5*w);if(r+.1<ql){m=min(m,r);c++;}}if(c<.5)return 1.;
 float v=w;w=clamp(E.x*(ql-m)/(max(m,.2)*ql),.006,.4);if(c>3.5&&w<v*.8)return 0.;float s=0.;for(int k=0;k<6;k++)s+=step(ql,ra(an+(float(k)+t-3.)/3.*w)+.1);return s/6.;}
${cube ? `
float solid(vec3 P,vec3 f,bool lit){float far=length(P-G);vec3 v=P+f*(.03+.012*far)-G;vec3 a=abs(v);float m=max(a.x,a.y);if(v.z>m)return 1.;int k;vec2 q;float w;if(-v.z>m){k=4;w=-v.z;q=v.xy;}else if(a.x>a.y){k=v.x>0.?0:1;w=a.x;q=vec2(v.x>0.?v.y:-v.y,v.z);}else{k=v.y>0.?2:3;w=a.y;q=vec2(v.y>0.?-v.x:v.x,v.z);}
 float nr=E.z,fr=E.w;if(w<=nr)return 1.;vec2 u=q/w*.96*.5+.5;int id=int(E.y+.5)*5+k;vec2 org=vec2(id%16,id/16);float wr=max(w-.03-.006*w,nr);float ref=(fr+nr)/(fr-nr)-2.*fr*nr/((fr-nr)*wr);ref=ref*.5+.5;
 float R=clamp(E.x*1.4/w*.48,.004,.07),b=0.,c=0.;for(int j=0;j<6;j++){vec2 g=clamp(u+vogel(j,6)*R,.004,.996);float h=texture(uCubeZ,(org+g)/uTiles).r;if(h<ref){b+=2.*fr*nr/((fr+nr)-(h*2.-1.)*(fr-nr));c++;}}
 if(c<.5)return 1.;if(!lit)return 1.-c/6.;float d=b/c;float pw=clamp(E.x*(w-d)/max(d,.1)/w*.48,.0025,.07),s=0.;if(c>5.5&&pw<R*.8)return 0.;for(int j=0;j<${n};j++){vec2 g=clamp(u+vogel(j,${n})*pw,.004,.996);s+=texture(uCube,vec3((org+g)/uTiles,ref));}return s/${n}.;}` : ''}
void main(){ivec2 i=ivec2(gl_FragCoord.xy);float z=texelFetch(gz,i,0).r;if(z>=1.)discard;vec3 P=unproj(gl_FragCoord.xy,z);vec3 L=A.xyz-P;float r=length(L);if(r>A.w||P.z<F.y||P.z>F.z)discard;vec4 N=texelFetch(g1,i,0),e=texelFetch(g2,i,0);vec3 n=normalize(N.xyz*2.-1.),f=octD(vec2(N.a,e.a));
 float at=1.-r/A.w;at=at*at*(1.08+2.4*exp(-r*1.05));vec3 l=L/r;bool leaf=e.b>.55&&e.b<.7;float nl=max(dot(n,l),0.),wr=mix(nl,1.,leaf?.42:.18);vec2 q=P.xy+f.xy*.22-A.xy;float ql=length(q);float an=atan(q.y,q.x);
 if(D.z>0.){float da=abs(mod(an-D.y+9.42477,6.2831853)-3.14159265);at*=smoothstep(D.z*1.08,D.z*.55,da)*smoothstep(.1,.9,ql);}if(at*B.a<.004)discard;
 float t=bay(gl_FragCoord.xy+uCamS);turn(t);if(P.z<F.x+2.75){at*=walls(an,ql,t);if(at<=0.)discard;}
${cube ? ' if(E.y>=0.)at*=mix(.05,1.,solid(P,f,nl>0.||leaf));' : ' if(D.w>=0.&&P.z<.3){int c=int(D.w+.5);float m=0.;for(int k=0;k<5;k++){ivec2 j=i+ivec2(k==1?1:k==2?-1:0,k==3?1:k==4?-1:0);vec4 v=c<4?texelFetch(uSh0,j,0):c<8?texelFetch(uSh1,j,0):c<12?texelFetch(uSh2,j,0):texelFetch(uSh3,j,0);m+=v[c&3]*(k==0?.4:.15);}at*=1.-.93*m;}'}
 float sp=pow(max(dot(n,normalize(l+vec3(.6124,.6124,.5))),0.),22.)*(.06+e.r*2.2)*nl;vec3 c=B.rgb*B.a*at;o=vec4(c*wr,sp*dot(c,vec3(.3,.5,.2)));}`;
/** Lamp tiles: the world as each lamp sees it, one square for each of four sides and one for down. */
export const CUBE_VS = (inst: boolean) => inst
  ? `layout(location=0)in vec3 aP;layout(location=2)in vec3 iX;layout(location=3)in vec3 iY;layout(location=4)in vec3 iZ;layout(location=5)in vec3 iO;layout(location=7)in vec4 iE;uniform mat4 uSM;out vec3 vL;flat out ivec4 vM;void main(){vL=vec3(0);vM=ivec4(0);gl_Position=uSM*vec4(iX*aP.x+iY*aP.y+iZ*aP.z+iO,1);if(iE.w>=1.5||iE.z>.5)gl_Position=vec4(3,3,3,1);}`
  : `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec4 aM;uniform vec3 uChunk;uniform mat4 uSM;out vec3 vL;flat out ivec4 vM;void main(){vL=aP;vM=ivec4(aM*255.+.5);if(int(aC.r*255.+.5)==6)vM.y&=~8;gl_Position=uSM*vec4(aP+uChunk,1);if(aN.w>.5||aN.z>.9&&abs(aP.z)<.001||(vM.y&3)==3&&aP.z<.6)gl_Position=vec4(3,3,3,1);}`; // a floor hides nothing from a lamp above it, and blades of grass would only make stripes
/** light passes a window, but not the bars across it */
export const PANE = `if((vM.y&8)!=0&&min(min(abs(fract(vL.x)-.5),abs(fract(vL.y)-.5)),abs(vL.z-1.5))>.03)discard;`;
export const CUBE_FS = `in vec3 vL;flat in ivec4 vM;void main(){${PANE}}`;
/** what every spot sends out, at half size: colour times light, and more for what glows by itself. a holds the distance */
export const RAD_FS = GB + `uniform sampler2D uL;out vec4 o;
void main(){ivec2 b=ivec2(gl_FragCoord.xy)*2;vec3 c=vec3(0);float zm=1.;for(int k=0;k<4;k++){ivec2 i=min(b+ivec2(k&1,k>>1),ivec2(uRes)-1);float z=texelFetch(gz,i,0).r;if(z>=1.)continue;vec4 a=texelFetch(g0,i,0);vec4 l=texelFetch(uL,i,0);c+=min(a.rgb*l.rgb,vec3(3))+a.rgb*a.a*5.;}zm=texelFetch(gz,min(b,ivec2(uRes)-1),0).r;o=vec4(c*.25,zm);}`;
/** Light from surface to surface and the shade in corners, from the same few looks around. rgb: bounced light, a: how open the spot is. */
export const GI_FS = (n: number) => GB + OCT + TAPS + `uniform sampler2D uRad;out vec4 o;
void main(){ivec2 h=ivec2(gl_FragCoord.xy),hm=textureSize(uRad,0)-1;ivec2 i=min(h*2,ivec2(uRes)-1);float z=texelFetch(uRad,h,0).a;o=vec4(0,0,0,1);if(z>=1.)return;vec3 P=unproj(vec2(i)+.5,z);vec4 N=texelFetch(g1,i,0);vec3 f=octD(vec2(N.a,texelFetch(g2,i,0).a)),n=normalize(N.xyz*2.-1.+f);P+=f*.03;
 float t=bay(gl_FragCoord.xy+floor(uCamS*.5));turn(t);vec3 c=vec3(0);float oc=0.;float R=2.6*uPpm*.5;
 for(int k=0;k<${n};k++){float r=(float(k)+t)/${n}.;r=r*r*.96+.04;ivec2 q=h+ivec2(round(TURN*AROUND[k]*vec2(1,.8)*r*R));if(q.x<0||q.y<0||q.x>hm.x||q.y>hm.y||q==h)continue;vec4 s=texelFetch(uRad,q,0);if(s.a>=1.)continue;
  vec3 v=unproj(vec2(q*2)+.5,s.a)-P;float d2=dot(v,v),d=sqrt(d2)+1e-4;vec3 w=v/d;float cr=max(dot(n,w)-.04,0.);if(cr<=0.)continue;vec3 m=normalize(texelFetch(g1,q*2,0).xyz*2.-1.);float cq=max(dot(m,-w),0.)*.85+.15;
  c+=s.rgb*cr*cq*r/(.10+d2*.55);oc+=cr*(max(1.-d/1.4,0.)+1.6*max(1.-d/.35,0.));}
 o=vec4(c*${(7.5 / n).toFixed(4)},clamp(1.-oc*${(3. / n).toFixed(4)},0.,1.));}`;
export const GIB_FS = `uniform sampler2D uS,uRad;uniform sampler2D g1;out vec4 o;
void main(){ivec2 h=ivec2(gl_FragCoord.xy),hm=textureSize(uRad,0)-1;float z=texelFetch(uRad,h,0).a;if(z>=1.){o=vec4(0,0,0,1);return;}vec3 n=texelFetch(g1,h*2,0).xyz;vec4 c=vec4(0);float w=0.;
 for(int y=-2;y<2;y++)for(int x=-2;x<2;x++){ivec2 q=clamp(h+ivec2(x,y),ivec2(0),hm);float k=exp(-abs(texelFetch(uRad,q,0).a-z)*180./.8);if(k>.01&&length(texelFetch(g1,q*2,0).xyz-n)>=.3)k*=.05;k+=1e-4;c+=texelFetch(uS,q,0)*k;w+=k;}o=c/w;}`;
/** colour times light, in the steps of the art */
export const LIT2_FS = GB + `uniform sampler2D uL,uGi,uRad;uniform float uHasGi;uniform vec3 uShift;out vec4 o;
void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 a=texelFetch(g0,i,0);float z=texelFetch(gz,i,0).r;if(z>=1.){o=vec4(.03,.04,.07,0);return;}vec4 L=texelFetch(uL,i,0);vec3 l=L.rgb;
 if(uHasGi>.5){vec4 g=vec4(0);float w=0.;ivec2 hm=textureSize(uGi,0)-1;ivec2 j=clamp(i+ivec2(uShift.xy),ivec2(0),ivec2(uRes)-1),b=(j-1)/2;vec2 f=(vec2(j)-.5)*.5-vec2(b)+.25;for(int k=0;k<4;k++){ivec2 q=ivec2(k&1,k>>1);vec2 m=mix(1.-f,f,vec2(q));q=clamp(b+q,ivec2(0),hm);float v=max(m.x*m.y,.01)*exp(-abs(texelFetch(uRad,q,0).a-z+uShift.z)*250.)+1e-5;g+=texelFetch(uGi,q,0)*v;w+=v;}g/=w;
  float br=dot(l,vec3(.3,.5,.2));l*=mix(g.a,1.,.12+.35*smoothstep(.6,1.8,br));l+=g.rgb;}
 float m=max(max(l.r,l.g),l.b)+1e-4;float b=bay(gl_FragCoord.xy+uCamS)-.5;float q=max(floor(sqrt(m)*30.+b*.8+.5)/30.,0.);q*=q;vec3 hue=l/m;l*=q/m;vec3 c=a.rgb*l+hue*floor(min(L.a,3.)*14.+b+.5)/14.*(.35+.65*a.rgb);c=mix(c,a.rgb*(1.6+.9*a.a),a.a);o=vec4(c,a.a);}`;
const FULL = `#version 300 es
precision highp float;uniform sampler2D uS;out vec4 o;`;
/** glow: halved again and again, then added up on the way back, so a lamp has a tight core and a wide soft halo */
export const DOWN_FS = FULL + `uniform float uFirst;void main(){vec2 s=1./vec2(textureSize(uS,0)),u=gl_FragCoord.xy*2.*s;vec4 c=vec4(0);for(int k=0;k<4;k++){vec4 t=texture(uS,u+vec2((k&1)*2-1,(k>>1)*2-1)*s);if(uFirst>.5){t.rgb=min(t.rgb,vec3(6));float m=max(t.r,max(t.g,t.b));t.rgb=t.rgb*max(m-1.05,0.)/(m+.6)+t.rgb*t.a*.7;t/=1.+m*.12;}c+=t;}o=vec4(c.rgb*.25,1);}`;
export const UP_FS = FULL + `uniform vec2 uTo;uniform float uK;void main(){vec2 s=1./vec2(textureSize(uS,0)),u=gl_FragCoord.xy/uTo;vec3 c=vec3(0);for(int k=0;k<4;k++)c+=texture(uS,u+(vec2(k&1,k>>1)-.5)*1.7*s).rgb;o=vec4(c*.25*uK,0);}`;
/** The curve from light to screen: keeps the middle as it was painted, rolls bright light off softly and lets it pale, and tints darks and lights apart. */
export const CURVE = `uniform float uExpo,uGlow;uniform vec3 uLo,uHi;
vec3 curve(vec3 c){c*=uExpo*1.1;float x=max(max(c.r,c.g),c.b);c*=1.18/(1.+.22*x);c=mix(c,.7+.32*(1.-exp((.7-c)/.32)),step(.7,c));float g=dot(c,vec3(.3,.55,.15));return c*mix(uLo,uHi,smoothstep(.05,.7,g));}
`;
/** the same shader, for pixels of water only */
export const onWater = (fs: string) => 'uniform sampler2D uWa;' + fs.replace('void main(){', 'void main(){if(texelFetch(uWa,ivec2(gl_FragCoord.xy),0).w<.5)discard;');
