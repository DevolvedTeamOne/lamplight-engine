// Fur, feathers, scales and hide on the parts of animals: the function pelt() that gfx.plug puts into the shader of all parts. modules/animals brings the numbers.
// It works in square cells of at least one pixel of the small picture, laid along the body, so a coat never turns into noise.
export const PELT = `uniform float uPelt;
vec4 pelt(float code,vec3 q,vec3 l,vec3 ln,vec3 p,inout vec4 c,inout vec3 n,inout float wet){
 int k=int(code+.5),skin=k&3,pat=k>>2&7,place=k>>18&15;float w=float(k>>5&7)/7.,sn=float(k>>8&7)/7.,md=float(k>>11&3)/3.,sd=float(k>>13&31);bool shell=(k>>22&1)>0,limb=place>7;
 int e=int(c.a+.5);vec3 b2=vec3(float(e>>11&31)/31.,float(e>>5&63)/63.,float(e&31)/31.);c.a=0.;
 vec3 u=limb?vec3(-l.z,l.y,l.x):l;/* x runs against the hair, from the tip to the root */
 float cs=uPpm>=75.?.013:uPpm>=48.?.021:uPpm>=30.?.034:uPpm>=20.?.05:.062,fine=clamp((uPpm-12.)/26.,.3,1.);
 float cw=cs*(1.+step(.5,w)*.9),len=skin==3?2.5:skin==1?2.4:3.4;
 vec2 row=floor(u.yz/cw+16.);float rh=h21(row+sd*vec2(13.,29.));float gx=u.x/(cs*len)+rh*7.;float id=h21(vec2(floor(gx)+64.,rh*4096.+sd)),tip=1.-fract(gx);
 vec3 V=vec3(.6124,.6124,.5);float f=1.-clamp(dot(n,V),0.,1.);
 if(shell){float edge=smoothstep(.45,.95,f);if(id>edge*.72||tip<.3)return vec4(0);}
 vec3 pc=(floor(u/cs)+.5)*cs;if(!limb)pc.x+=(float(place)-4.)*.14;
 vec3 a=c.rgb;float m=0.,ang=atan(ln.y,ln.z)*.24;/* metres round the body */
 if(!limb&&(pat==1||pat==2||pat==6)){m=step(.0,-ln.z-.34+(id-.5)*.3);}
 if(pat==2&&!limb){vec2 g=vec2(pc.x,atan(ln.y,max(ln.z,-.2))*.17)/max(.085,cs*2.4);g.x+=mod(floor(g.y),2.)*.5;vec2 ci=floor(g),o=vec2(h21(ci+sd+40.),h21(ci+sd+71.))*.3-.15;m=max(m,step(length(fract(g)-.5+o),.27)*step(-.25,ln.z));}
 else if(pat==3){float y=sin((limb?u.x:pc.x+abs(pc.y)*.35)*6.283/max(.07,cs*3.2)+vn(pc.yz*9.+sd+30.)*2.6);m=step(.25,y)*step(limb?-9.:-.6,ln.z);}
 else if(pat==4){m=step(.505,vn(pc.xy*3.1+sd*3.+40.)*.5+vn(pc.xz*3.3+sd*5.+70.)*.5);}
 else if(pat==5&&!limb){vec2 g=vec2(pc.x+floor(ang/cs)*cs*.3,floor(ang/cs)*cs)/max(.1,cs*2.6);vec2 ci=floor(g+90.);m=step(length(fract(g)-.5+vec2(h21(ci),h21(ci+9.))*.3-.15),.34)*.75;}
 else if(pat==6){m=max(m*.85,step(.74,id)*.55);}
 a=mix(a,b2,m);
 float t=1.;vec3 g=vec3(0);
 if(skin==0){t=.93+(id-.5)*.2*fine+(tip>.62?.13:tip<.3?-.12:0.)*fine;if(pat==7){vec2 z=u.yz/max(.05,cs*1.6)+vec2(u.x,-u.x)/max(.05,cs*1.6);vec2 zf=fract(z+rh*.0)-.5;t=1.08-dot(zf,zf)*.9;}g.xy=vec2(id-.5,rh-.5)*.3;}
 else if(skin==1){float r2=mod(row.x,2.)*.5,s=fract(u.x/(cs*len)+r2);t=.86+.26*s-(s<.3?.16*fine:0.);float hu=pow(clamp(f*1.25,0.,1.),1.6);if(pat==0||pat==4)a+=b2*hu*.55*step(b2.r+b2.g,1.35);g.xy=vec2(s-.5,0)*.16;}
 else if(skin==2){vec2 z=vec2(limb?u.x:u.x+(float(place)-4.)*.14,ang)/max(.05,cs*1.9);z.x+=mod(floor(z.y),2.)*.5;vec2 zf=fract(z)-.5;float r=dot(zf,zf);t=1.14-r*1.5;a*=.9+.2*h21(floor(z)+50.);g.xy=zf*.5;}
 else{t=.98+(id-.5)*.09*fine;float gl=clamp(dot(n,normalize(vec3(.35,-.1,.93))),0.,1.);t+=pow(gl,14.)*.22;g.xy=vec2(id-.5,0)*.08;}
 if(skin==0)a+=a*pow(f,2.5)*.55*(1.15-dot(a,vec3(.34)));
 if(w>0.){t*=1.-.42*w;float sh=step(.7,id)*clamp(n.z*1.3,0.,1.)*w;a+=vec3(.16,.19,.25)*sh*step(.35,tip);}
 vec3 r=a*t;
 if(md>0.){float mh=h21(floor(pc.yz/cs+90.)+floor(pc.x/cs)*vec2(7.,3.));/* it splashes from below and dries in patches */if(mix(mh,vn(vec2(pc.x*6.+sd*5.,ang*22.)+40.),.62)<md*(limb?.8:.8*smoothstep(.75,-.55,ln.z)))r=vec3(.27,.185,.115)*(.82+.4*mh)*(1.-w*.3);}
 if(sn>0.&&n.z>1.06-sn*.72+(id-.5)*.34){r=vec3(.88,.92,1.)*(.9+.14*id);g*=.4;}
#ifdef RELIEF
 n=normalize(n+vec3(g.x*C-g.y*C,g.x*C+g.y*C,0)*fine);
#endif
 c.rgb=vec3(1);return vec4(r/1.5,1.);}
`;
