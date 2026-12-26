// The shader side of worn and wet surfaces, plugged into the wall and the ground program (Gfx.plug, def PATINA). It works in texels of 1/16 metre that are
// counted over the whole world, so wear stays where it is and stays square. Which surface does what is in skins.ts.
const BOTH = `
uniform sampler2D uPatT,uPatN;uniform vec4 uPat,uPatK;/* uPat: on, wet, damp, edges that catch light. uPatK: age of the ground, shine, depth, pieces trade places */
vec4 patT(int l,int r){return texelFetch(uPatT,ivec2(l,r),0);}
vec4 patN(vec2 p){return texelFetch(uPatN,ivec2(p)&255,0);}
float patL(vec3 c){return dot(c,vec3(.3,.5,.2));}
/* patches with ragged square edges, spread evenly from 0 to 1 */
float patM(vec2 p){return patN(p).r*.62+patN(floor(p/3.)+vec2(97.,31.)).r*.26+patN(floor(p*.5)+vec2(11.,53.)).g*.12;}
vec2 patAt,patIn,patSz;/* this texel in the world, its place in its piece, the size of a piece (0: there are none) */
/* finds the brick, board or tile at texel p, picks another of the same picture for it, and says where to read that one */
vec2 patCut(vec2 p,int l,float salt,out vec4 pc){
 vec4 c=floor(patT(l,2)*255.+.5);int b=int(c.w);patAt=p;patIn=vec2(0);patSz=vec2(0);pc=vec4(.5,.5,0,0);if(c.x<.5)return p;
 bool up=b>127,keep=(b&64)!=0;vec2 t=up?p.yx:p;float R=float(b&63),line=floor(t.y/c.x),px=t.x+(c.z>254.?floor(h21(vec2(line,91.+salt))*32.):c.z*mod(line,R)),in32=mod(px,32.);
 vec2 id=vec2(floor(in32/c.y)+floor(px/32.)*ceil(32./c.y),line);patIn=vec2(mod(in32,c.y),mod(t.y,c.x));patSz=c.yx;pc=vec4(h21(id+vec2(salt,3.)),h21(id+vec2(salt+57.,19.)),1.,h21(id+vec2(salt+7.,71.)));
 if(keep||uPatK.w<.5)return p;
 float nl=floor(pc.w*32./c.x),nc=floor(h21(id+vec2(29.,salt+5.))*32./c.y);vec2 o=c.z>254.?vec2(t.x+floor(pc.w*32.),nl*c.x+patIn.y):vec2(nc*c.y+patIn.x-c.z*mod(nl,R),nl*c.x+patIn.y);
 return up?o.yx:o;}
float patDepth(int l){return uPat.x<.5?1.:mix(1.,patT(l,0).x*3.,min(uPatK.z,1.))*max(uPatK.z,1.);}
/* brick or board against joint: 1 on the piece, 0 in the gap */
float patBody(vec3 t){return smoothstep(.62,.70,patL(t));}
/* no two pieces have the same tone, a few are burnt dark or bleached */
vec3 patTone(vec3 c,vec3 t,vec4 pc,float k){if(pc.z<.5)return c;float v=(pc.x-.5)*.26*k,d=pc.y>.93?-.17:pc.y<.05?.13:0.;return c*mix(vec3(1),(1.+v+d*k)*mix(vec3(1.045,1.,.94),vec3(.955,1.,1.06),pc.w),patBody(t));}
/* a crack one texel wide: more of them with age */
float patCrack(vec2 p,float a){float v=patN(p+vec2(41.,177.)).a;return v>0.&&v>1.02-a*.85?1.:0.;}
`;
/** The layers of two pictures it has to know: bricks, which show where plaster has come off, and the plain one, which has no pattern and is used for signs as well */
export const staticFS = (BRICK: number, PLAIN: number) => `uniform vec2 uWOrg;` + BOTH + `
vec3 patPiece(vec3 q,vec3 n,ivec4 m,out vec4 pc){
 pc=vec4(.5,.5,0,0);patAt=patSz=vec2(0);if((m.y&136)!=0)return q;
 vec3 o=vec3(floor(vP.xy+uWOrg-vL.xy+.5),0.);vec2 s=tuv(o,n).xy;bool tu=n.z>.6&&n.z<.985&&abs(n.x)>abs(n.y);if(tu)s=s.yx;
 vec2 f=q.xy*16.,p=floor(f+.0005),e=clamp(f-p,.02,.98);p+=s*16.;patAt=p;if(uPat.x<.5)return q;
 float side=abs(n.z)>.6?0.:abs(n.x)>abs(n.y)?131.:67.;vec2 r=patCut(p,m.x,side+uLv*211.,pc);
 if(patSz.x<.5&&uPatK.w>.5){int k=int(patT(m.x,0).z*255.+.5);if(k>1){vec2 ce=floor(p/44.+(vec2(patN(p*.5).r,patN(p*.5+90.).r)-.5)*.7);r=p+floor(vec2(h21(ce+3.),h21(ce+17.))*32.);}}
 return vec3((r+e)/16.,q.z);}
void patTilt(inout vec3 n,vec3 g3,vec2 g){vec3 a=abs(g3.z)>.6?vec3(g,0):abs(g3.x)>abs(g3.y)?vec3(0,g):vec3(g.x,0,g.y);n=normalize(n-a);}
void patWear(inout vec3 col,inout float wet,inout vec3 n,vec3 t,vec3 p,vec3 q,vec3 geo,ivec4 m,vec4 pc){
 if(uPat.x<.5||(m.y&136)!=0||m.z==9)return;
 int w=m.w>>1,l=m.x;bool ind=(m.w&1)!=0,wall=abs(geo.z)<.5,roof=!wall&&geo.z<.985,edges=uPat.w>.5;vec4 k=patT(l,0),un=patT(l,1);int kind=int(k.z*255.+.5);if(kind==0||(w==0&&l==${PLAIN}))return;
 float a=float(w&15)/15.*(ind?.45:1.),z=vL.z,body=patBody(t),lum=patL(t)/1.35;vec2 P=patAt;vec3 dry=col;
 if(l==${PLAIN})pc.z=0.;col=patTone(col,t,pc,.75+.5*a);
 float M=patM(P+vec2(uLv*61.,0.)),fine=patN(P).g;
 if(a>0.){
  if(kind==1){ /* paint comes off in flakes, most of it low down, along the edges of boards and in the sun */
   vec2 S=patSz.y>0.&&patSz.y<8.?vec2(.5,1.):vec2(1.);float lo=wall?(1.-smoothstep(.1,1.6,z))*.12:0.,jo=patSz.y>0.&&patIn.y<1.5?.07:0.,am=max(0.,a-.12)*.62;
   #define PEEL(d) (patM(floor((P+d)*S)+vec2(uLv*61.,0.))*.86+fine*.14+lo+jo)
   float c0=PEEL(vec2(0)),th=1.-am;bool un1=un.a>.5;
   if(c0>th){vec3 u=un.rgb*(un1?1.:0.);bool steel=u.r>u.b*2.2;float g=patN(steel?P:vec2(floor(P.x/7.),P.y)+vec2(3.,71.)).g;
    col=u*(steel?.62+.62*floor(g*3.)/2.:.74+.42*floor(g*3.)/2.)*mix(.62,1.05,clamp(lum,0.,1.));
    if(PEEL(vec2(0,1))<=th)col*=.62;else if(PEEL(vec2(0,-1))<=th)col*=1.16;
    if(edges)patTilt(n,geo,(vec2(PEEL(vec2(1,0)),PEEL(vec2(0,1)))-vec2(PEEL(vec2(-1,0)),PEEL(vec2(0,-1))))*-2.2);}
   else if(c0>th-.035)col=mix(col*1.14,un1&&un.r>un.b*2.2?un.rgb:col*1.14,un.r>un.b*2.2?.55:0.); /* the lip that is about to go, or its rim of rust */
   else{col=mix(col,vec3(patL(col))*vec3(1.04,1.02,.97),a*.38);/* faded */if(un.r>un.b*2.2&&wall){float r=0.;for(int i=2;i<11;i+=2)if(PEEL(vec2(0,i))>th)r=max(r,1.-float(i)/12.);if(r>0.&&patN(vec2(P.x,0.)).g>.45)col=mix(col,un.rgb*.8,r*.6);}}
  }else if(kind==2){ /* rust starts at the ends of the sheets and runs down the waves */
   float en=wall?(1.-smoothstep(0.,.9,z))*.2:0.,run=patN(vec2(P.x,floor(P.y*.25))).b*.34,c0=M*.72+run+en,th=1.12-a*.78;
   if(c0>th){float d=c0-th;vec3 u=d>.2?vec3(.36,.19,.15):d>.07?vec3(.56,.28,.17):vec3(.76,.42,.2);col=u*(.24+.92*lum)*(fine>.86?1.25:fine<.12?.75:1.);if(edges&&d<.05)patTilt(n,geo,vec2(0.,.25));}
   else col=mix(col,vec3(patL(col)),a*.25);
  }else if(kind==3){ /* stone: chips, salt, soot and cracks, and plaster that has come off the bricks */
   if(un.a>.5){float c0=M*.9+fine*.1+(wall?(1.-smoothstep(0.,1.1,z))*.1:0.),th=1.-max(0.,a-.2)*.5;
    if(c0>th){vec3 b=texture(uTex,vec3((P+.5)/32.,float(${BRICK}))).rgb*1.5;col=un.rgb*b*1.12;if(patM(P+vec2(uLv*61.,1.))*.9+fine*.1<=th)col*=.55;if(edges)patTilt(n,geo,(b.rg-.7)*vec2(0.,-.5));}else if(c0>th-.03)col*=1.16;}
   float salt=patM(P+vec2(120.,70.));if(salt>1.-a*.3)col=mix(col,vec3(patL(col)*1.25+.05),.34);else if(salt<a*.34)col*=.84;
   if(pc.z>.5&&wall&&body>.5&&pc.y>1.-a*.13){col*=.60;if(patIn.y>patSz.y-1.5)col*=.7;} /* a face that has split off */
   else if(body>.5&&pc.z>.5&&fine>1.-a*.07)col*=.68;
   if(patCrack(P,a)>.5){col*=.46;}else if(edges&&patCrack(P+vec2(0,1),a)>.5){col*=1.16;patTilt(n,geo,vec2(0.,.3));}
  }else if(kind==4){ /* wood greys board by board, splits along the grain */
   float g=clamp(a*(.55+.9*pc.x)*.9+(M-.5)*.35*a,0.,.85);col=mix(col,patL(col)*vec3(1.10,1.07,1.05),g);
   vec2 u=patSz.x>0.&&int(patT(l,2).w*255.+.5)>127?P.yx:P;float gr=patN(vec2(floor(u.x/6.),u.y)+vec2(19.,7.)).g;if(gr>1.-.32*a)col*=.80;else if(gr<.10*a)col*=1.13;
   if(pc.z>.5&&pc.y>1.-a*.42&&abs(patIn.y-floor(patSz.y*.5))<.5&&abs(patIn.x-patSz.x*pc.w)<patSz.x*.28)col*=.5;
   if(body>.5&&patN(P+vec2(77.,13.)).r>.5&&h21(P+5.)>1.-.012*a)col*=.45; /* nails and knots */
  }else if(kind==5){ /* tiles and shingles: chipped, slipped, gone */
   if(pc.z>.5){float r=pc.y;if(roof&&r>1.-a*.10&&M>.42){col=vec3(.17,.15,.17)*(.8+.5*fine);if(patIn.y<1.)col*=.6;}
    else{if(r<a*.16)col*=.74;else if(r>.93-a*.07)col*=1.17;if(body>.5&&(patIn.x<1.5||patIn.x>patSz.x-1.5)&&patIn.y<1.5&&h21(vec2(pc.x*999.,patIn.x))<a*.42)col*=.62;}}
   if(!roof&&patCrack(P,a)>.5)col*=.62;col=mix(col,col*vec3(1.05,1.,.9),step(1.-a*.5,M)*.7);
  }else{float d=patM(P+vec2(40.,9.));if(d>1.-a*.32)col*=.82;else if(d<a*.2)col*=1.12;if(!wall&&!ind&&patCrack(P,a*.8)>.5)col*=.7;}
  if(wall){ /* what the street throws up, in two steps of a ragged edge */
   float gh=(ind?.10:.16+.34*a)*(.45+1.1*patN(vec2(floor(P.x*.5),floor(P.x*.125))+vec2(9.,140.)).r)+(fine-.5)*.09,gk=min(1.,a*2.2);if(z>-.05&&z<gh){vec3 g=mix(vec3(.40,.35,.29),vec3(.32,.31,.33),M);col=mix(col,g*(.35+.8*patL(col)),(z<gh*.5?.52:.30)*gk);}}
 }
 if((w&16)!=0&&wall){ /* below a sill: streaks that start at the ends of it */
  float dn=clamp((.93-z)/.93,0.,1.),st=patN(vec2(P.x,floor(P.y*.125))+vec2(130.,0.)).b,en=min(mod(P.x,16.),15.-mod(P.x,16.));st+=en<2.?.42:0.;if(dn>0.&&st>.62+dn*.55-(a+.12)*.45)col*=dn<.45?mix(vec3(1),vec3(.72,.74,.78),min(1.,.5+a)):mix(vec3(1),vec3(.83,.84,.87),min(1.,.5+a));}
 if((w&32)!=0&&wall&&abs(z-1.12)<.22&&M+fine*.25>.72)col*=vec3(.86,.83,.80);
 if(!ind&&k.w>0.){ /* moss: in the joints first, at the foot of walls and on roofs */
  float gk=k.w*(.35+.65*uPat.z)*(wall?(w&64)!=0?2.6*min(1.,.4+a)*(1.-smoothstep(.0,1.05,z)):0.:roof?a*.85*((w&64)!=0?1.25:.8):0.);if(gk>0.){float c0=patM(floor(P*.5)*2.+vec2(33.,150.))*.8+fine*.2+(1.-body)*.12,th=1.-gk*.52;if(c0>th)col=(c0>th+.10?vec3(.115,.18,.10):vec3(.19,.235,.12))*(.45+.62*lum)*(fine>.72?1.3:fine<.2?.8:1.);}}
 if(!ind&&uPat.y>.004){ /* rain: runs down in streaks first, stays longest near the ground */
  float s;if(wall)s=uPat.y*1.65-patN(vec2(P.x,floor(P.y*.0625))+vec2(60.,0.)).b*.55+(z<.55?.22*min(1.,uPat.y*3.):0.)-z*.05;else s=uPat.y*1.6-M*.5;s=floor(clamp(s,0.,1.)*3.+.5)/3.;
  float por=1.-.35*min(1.,k.y);vec3 d=col*mix(vec3(1),vec3(.60,.63,.70),por);col=mix(col,d,s);wet=max(wet,min(1.,.42*k.y*1.5*uPatK.y)*s*(.45+.55*body));}
}
`;
export const groundFS = BOTH + `
void patTile(inout vec2 tq,int m,vec2 wp,bool ind,out vec4 pc){pc=vec4(.5,.5,0,0);patAt=floor(wp*16.+.001);patSz=vec2(0);if(uPat.x<.5)return;
 vec2 o=floor(wp-vL+.5)*16.,f=vL*16.,p=floor(f);vec2 r=patCut(p+o,m,ind?401.:11.,pc);
 if(patSz.x<.5){if(!ind||uPatK.w<.5||int(patT(m,0).z*255.+.5)<3)return;vec2 ce=floor((p+o)/44.+(vec2(patN((p+o)*.5).r,patN((p+o)*.5+90.).r)-.5)*.7);r=p+floor(vec2(h21(ce+3.),h21(ce+17.))*32.);}
 tq=(r+f-p)/32.;}
void patGround(inout vec3 c,vec3 t,vec2 tq,vec2 wp,int m,bool ind,vec4 pc){
 if(uPat.x<.5)return;vec4 k=patT(m,0);int kind=int(k.z*255.+.5);if(kind==0)return;vec2 P=patAt;float a=uPatK.x*(ind?.6:1.),M=patM(P),fine=patN(P).g,body=patBody(t);
 c=patTone(c,t,pc,.8);
 if(kind==3){if(!ind&&patSz.x<.5?patCrack(P,a*.55)>.5:patCrack(P,a*.62)>.5&&(patSz.x<.5||patSz.x>9.))c*=.55;
  float s=patM(P+vec2(120.,70.));if(s<a*.3)c*=.87;else if(s>1.-a*.2)c*=1.09;
  if(!ind&&patSz.x>.5&&k.w>0.){float g=k.w*(.25+.75*uPat.z)*(.35+a);if(body<.5&&patM(P+vec2(33.,150.))>1.-g*.75)c=(fine>.6?vec3(.19,.24,.12):vec3(.12,.18,.10))*(.75+.4*patN(P*.5).g);}
  if(patSz.x>9.&&pc.y>.93-a*.06)c*=.90;}
 else if(kind==4){float g=patN((int(patT(m,2).w*255.+.5)>127?vec2(floor(P.y/6.),P.x):vec2(floor(P.x/6.),P.y))+vec2(19.,7.)).g;if(g>1.-.3*a)c*=.86;else if(g<.12*a)c*=1.09;if(M<a*.32)c=mix(c,vec3(patL(c))*vec3(1.1,1.04,.96),.35);}
 else if(kind==5){if(pc.y<a*.12)c*=.86;if(patCrack(P,a*.8)>.5)c*=.68;}
 else if(ind&&M<a*.25)c*=.92;}
/* water fills the joints first and leaves the crowns of the stones for last */
float patPool(vec3 t,int m){if(uPat.x<.5||patSz.x<.5)return 0.;return (patBody(t)-.72)*.10;}
`;
