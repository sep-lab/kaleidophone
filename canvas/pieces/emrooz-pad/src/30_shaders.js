const PAGE = (() => {
const { NOISE } = HEAD;
// ---------- light, shared by everything ----------
const LIGHT = `
uniform sampler2DShadow uShK,uShA; uniform mat4 uMK,uMA; uniform vec3 uL,uLA,uKey,uDome,uFloor,uEye; uniform vec4 uGobo;
float shK(vec3 p){ vec3 q=(uMK*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(q.xy,vec2(.002)))||any(greaterThan(q.xy,vec2(.998)))) return 1.; q.z-=.0009; vec2 e=vec2(.45/2048.); return .25*(texture(uShK,q+vec3(e.x,e.y,0))+texture(uShK,q+vec3(-e.x,e.y,0))+texture(uShK,q+vec3(e.x,-e.y,0))+texture(uShK,q+vec3(-e.x,-e.y,0))); }
float shA(vec3 p){ vec3 q=(uMA*vec4(p,1.)).xyz*.5+.5; if(any(lessThan(q.xy,vec2(.002)))||any(greaterThan(q.xy,vec2(.998)))) return 1.; q.z-=.0022; vec2 e=vec2(1./1024.); return .25*(texture(uShA,q+vec3(e.x,e.y,0))+texture(uShA,q+vec3(-e.x,e.y,0))+texture(uShA,q+vec3(e.x,-e.y,0))+texture(uShA,q+vec3(-e.x,-e.y,0))); }
// the edge of the window the sun comes through
float gobo(vec3 p){ vec3 r=p+uL*((.0-p.z)/uL.z); float a=dot(r.xy-uGobo.xy,vec2(cos(uGobo.z),sin(uGobo.z))); return mix(.30,1.,smoothstep(-uGobo.w,uGobo.w,a)); }
// irradiance on a surface; back = how much passes through from the other side
vec3 irr(vec3 p,vec3 n,float back){ float nl=dot(n,uL),na=dot(n,uLA); vec3 o=p+uL*.004; float s=shK(o+n*sign(nl)*.002); vec3 k=uKey*gobo(p)*s; vec3 e=k*max(nl,0.)+k*vec3(1.,.80,.52)*max(-nl,0.)*back; float sa=shA(p+uLA*.012); e+=uDome*sa*(max(na,0.)+back*max(-na,0.))*2.; return e+uFloor*(.75+.25*n.y); }`;
// ---------- paper: every sheet, whole or torn, on the pad or in the air ----------
const PAPER_V = `in vec2 a; out vec2 vU; out vec3 vP,vT,vB; out vec3 vPet;
uniform int uGeo; // 0 baked sheet, 1 petals of the hole
uniform sampler2DArray uSim; uniform float uF,uMir,uMix; uniform mat4 uM,uB,uVP,uPad; uniform vec4 uFlap; uniform vec2 uCurl; uniform vec3 uGrid;
uniform sampler2D uHgt; uniform vec4 uRel; uniform vec4 uHole; uniform vec4 uPet;
${NOISE}
vec3 simP(vec2 u){ if(uMir<0.) u.x=1.-u.x; vec2 t=(u*uGrid.xy+.5)/(uGrid.xy+1.); float f=clamp(uF,0.,uGrid.z-1.001); float i=floor(f); vec3 p=mix(textureLod(uSim,vec3(t,i),0.).xyz,textureLod(uSim,vec3(t,i+1.),0.).xyz,f-i); p.x*=uMir; return p; }
vec3 birdP(vec2 u){ float x=(u.x-.5)*uFlap.z,y=(.5-u.y)*uFlap.w,s=x<0.?-1.:1.,l=abs(x),k=uFlap.y+uCurl.x*(u.y-.5),q=uFlap.x+uCurl.y*(u.y-.5); vec2 c=abs(k)<1e-3?l*vec2(cos(q),sin(q)):vec2(sin(q+k*l)-sin(q),cos(q)-cos(q+k*l))/k; return (uB*vec4(s*c.x,y,c.y,1.)).xyz; }
float rimR(float th){ return uHole.z*(1.+.10*sin(th*3.+uHole.w)+.07*sin(th*5.-uHole.w*2.3)+.05*sin(th*11.+uHole.w*4.1)); }
float petTh(float k,float n){ return (k+.42*(h21(vec2(mod(k,n)+.5,uHole.w))-.5))/n*6.28318; }
vec2 petS; // side to side, base to tip
vec2 petFlat(vec2 u){ float n=uPet.x,k=min(floor(u.x*n+1e-4),n-1.),s=clamp(fract(u.x*n+1e-4)*24./23.,0.,1.); float h1=h21(vec2(k,uHole.w+1.)),h2=h21(vec2(k,uHole.w+2.)); float v=mix(.02+.34*h2*h2,1.,u.y); petS=vec2(s,v);
  float jag=(vn(vec2(v*13.,k*7.+step(.5,s)*3.))-.5)*.22+(vn(vec2(v*41.,k*5.+step(.5,s)*3.))-.5)*.07; float sj=s+jag*(1.-.75*v)*(s*2.-1.)*(s*2.-1.);
  float th=mix(petTh(k,n),petTh(k+1.,n),sj); vec2 base=uHole.xy+vec2(cos(th),sin(th)*1.28)*rimR(th); vec2 tip=uHole.xy+uHole.z*.26*(vec2(h1,h2)-.5); return mix(tip,base,v); }
vec3 petP(vec2 u){ float n=uPet.x,k=min(floor(u.x*n+1e-4),n-1.); vec2 p=petFlat(u); float hh=h21(vec2(k,uHole.w)); float th=.5*(petTh(k,n)+petTh(k+1.,n)); vec2 m=uHole.xy+vec2(cos(th),sin(th)*1.28)*rimR(th)*.985; vec2 tip=uHole.xy+uHole.z*.26*(vec2(h21(vec2(k,uHole.w+1.)),h21(vec2(k,uHole.w+2.)))-.5); vec2 d=normalize(tip-m); float l=dot(p-m,d); vec2 lat=p-m-d*l;
  float ph=uPet.y*(.60+.50*hh)+uPet.z*sin(k*2.4+uPet.w)*.35; float skew=(h21(vec2(k,uHole.w+3.))-.5)*1.1*dot(lat,vec2(-d.y,d.x))/uHole.z; float p0=max(0.,ph*.70+skew*min(1.,ph)),ka=ph*.62/uHole.z*(1.+.8*(hh-.5)); if(l<=0.) return vec3(p,.004*min(1.,ph)); vec2 c=vec2(sin(p0+ka*l)-sin(p0),cos(p0)-cos(p0+ka*l))/max(ka,1e-3); if(ka<1e-3) c=l*vec2(cos(p0),sin(p0));
  return vec3(m+lat+d*c.x,c.y+.004); }
float hgt(vec2 u){ if(uRel.w<=0.) return 0.; vec2 q=(vec2(u.x-.5,-u.y*1.5)-uRel.xy)/(2.*uRel.z)+.5; return textureLod(uHgt,q,0.).r*uRel.w; }
vec3 P(vec2 u){ if(uGeo==1) return (uM*vec4(petP(u),1.)).xyz; vec3 p=vec3(0); if(uMix<1.) p=(uM*vec4(simP(u),1.)).xyz; if(uMix>0.) p=mix(p,birdP(u),uMix); return p; }
void main(){ vec2 u=a; float e=1./64.; vec2 h=min(u+e,vec2(1)),l=max(u-e,vec2(0)); vec3 p=P(u); vec3 T=(P(vec2(h.x,u.y))-P(vec2(l.x,u.y)))/(h.x-l.x), B=(P(vec2(u.x,h.y))-P(vec2(u.x,l.y)))/(h.y-l.y); vT=T; vB=B/1.5; vPet=vec3(0.);
  if(uGeo==1){ vec2 q=petFlat(u); vPet=vec3(petS,u.x*uPet.x); vU=vec2(q.x+.5,-q.y/1.5); vT=vec3(1,0,0); vB=vec3(0,-1,0); }
  else { vU=u; vec3 n=normalize(cross(B,T)); p+=n*hgt(u); }
  p=(uPad*vec4(p,1.)).xyz; vP=p; vT=mat3(uPad)*vT; vB=mat3(uPad)*vB; gl_Position=uVP*vec4(p,1.); }`;
const PAPER_CUT = `
uniform vec4 uHoleF; uniform vec3 uRag; uniform float uClip,uPics; uniform sampler2D uBird; uniform int uKind; in vec3 vPet;
${NOISE}
float ragged(float u){ return .010+.018*fbm(vec2(u*7.+uRag.x,uRag.x*3.))+.006*vn(vec2(u*70.,uRag.x)); }
float holeD(vec2 q){ vec2 d=(q-uHoleF.xy)/vec2(1.,1.28); float th=atan(d.y,d.x); float R=uHoleF.z*(1.+.10*sin(th*3.+uHoleF.w)+.07*sin(th*5.-uHoleF.w*2.3)+.05*sin(th*11.+uHoleF.w*4.1)); R+=uHoleF.z*.10*(fbm(q*9.+uHoleF.w)-.5)+.012*(vn(q*70.)-.5); return length(d)-R; }
// returns distance inside the paper from a torn edge (big if none), discards what is gone
float cutPaper(vec2 u,vec3 p){ if(p.y>uClip) discard; float t=1.; if(uKind==2&&uPics>.5&&uPics<1.5){ if(texture(uBird,u).r+.3*(vn(u*vec2(190.,140.)+uRag.x)-.5)<.5) discard; return 1.; } if(uKind==2){ float m=texture(uBird,u).g+.22*(vn(u*vec2(60.,46.)+uRag.x)-.5); if(m<.42) discard; t=min(t,(m-.42)*.055); }
  vec2 q=vec2(u.x-.5,-u.y*1.5); if(uRag.y>.5){ float r=ragged(u.x)-(uRag.z); float y=u.y*1.5; if(uRag.y<1.5){ if(y<r) discard; t=min(t,y-r); } else { if(y>r) discard; t=min(t,r-y); } }
  if(uKind==4){ if(fract(vPet.z+1e-3)>.9594) discard; float d=min(vPet.x,1.-vPet.x)*vPet.y*.24; float r=.0045*vn(q*120.)+.004*vn(q*37.); if(d<r) discard; t=min(t,d-r); }
  if(uHoleF.z>0.&&uKind!=4&&uKind!=3){ float d=holeD(q); if(d<0.) discard; t=min(t,d); } return t; }`;
const PAPER_SH = `in vec2 vU; in vec3 vP,vT,vB; out vec4 o; ${PAPER_CUT} void main(){ cutPaper(vU,vP); o=vec4(1); }`;
const PAPER_F = `in vec2 vU; in vec3 vP,vT,vB; out vec4 o; ${PAPER_CUT} ${LIGHT}
uniform sampler2D uWord,uPap,uHgt,uHeadB,uWorld,uIn; uniform sampler2DArray uHeadA; uniform vec4 uRel,uHead,uWorldM; uniform vec3 uPaper,uC1,uC2,uMis,uIrr; uniform float uPose,uBig,uSeed,uWordA,uFlat,uSpec,uPaperK,uNext; uniform vec2 uRes;
vec4 pap(vec2 q){ return texture(uPap,q*1.45+vec2(uSeed*.37,uSeed*.71)); }
float ink(float m,float w,vec4 g,float r){ float e=max(w,fwidth(m)*.7); float k=smoothstep(.5-e,.5+e,m+(g.a-.5)*r); return k; }
vec3 press(vec3 c,float k,float d){ return mix(vec3(1),c,k*d); }
void main(){ float tear=cutPaper(vU,vP); vec2 q=vec2(vU.x-.5,vU.y*1.5); vec4 g=pap(q); vec3 T=vT,B=vB; float lt=length(T),lb=length(B); T/=lt; B/=lb; vec3 n=normalize(cross(B,T)); if(uKind==4){ vec2 ux=dFdx(vU),uy=dFdy(vU); n=-normalize(cross(dFdx(vP),dFdy(vP)))*sign(ux.x*uy.y-ux.y*uy.x); n=normalize(n+.22*(vec3(vn(q*17.),vn(q*17.+5.),.5)-.5)+.12*(vec3(vn(q*43.),vn(q*43.+5.),.5)-.5)); }
  if(uKind==3){ vec3 c=texelFetch(uIn,ivec2(gl_FragCoord.xy),0).rgb; float d=-holeD(vec2(q.x,-q.y)),sh=mix(1.,mix(.30,1.,smoothstep(-.005,.075,d)),uSpec); if(uNext>.5){ o=vec4(0.,0.,0.,(1.-sh)*.85); return; } o=vec4(c*sh,1.); return; }
  if(uRel.w>0.){ vec2 h=(vec2(q.x,-q.y)-uRel.xy)/(2.*uRel.z)+.5; float e=1.6/512.; float k=uRel.w/(4.*uRel.z*e); float dx=(texture(uHgt,h+vec2(e,0)).r-texture(uHgt,h-vec2(e,0)).r)*k, dy=(texture(uHgt,h+vec2(0,e)).r-texture(uHgt,h-vec2(0,e)).r)*k; n=normalize(n-T*dx+B*dy); 
    // pulled paper: fine folds running out from the head
    vec2 c=vec2(q.x,-q.y)-uRel.xy; float an=atan(c.y,c.x),r=length(c)/uRel.z; float f=sin(an*23.+4.*vn(vec2(an*3.,uSeed)))*smoothstep(.55,.85,r)*smoothstep(1.7,.9,r)*.20*min(1.,uRel.w*2.2); vec2 tn=vec2(-sin(an),cos(an)); n=normalize(n+T*tn.x*f-B*tn.y*f); }
  n=normalize(n+T*(g.x-.5)*.34+B*(g.y-.5)*.34);
  // paper
  vec3 c=uPaper*uPaperK*(.93+.14*(g.b-.5)*2.*.5); vec2 ed=vec2(.5-abs(q.x),min(q.y,1.5-q.y)); float ey=min(ed.x,ed.y); float yel=smoothstep(.10,.0,ey+.04*(fbm(q*5.+uSeed)-.5)); if(uKind!=2) c*=mix(vec3(1),vec3(.93,.84,.66),yel*.75); c*=mix(vec3(1),vec3(.97,.93,.86),smoothstep(.45,.8,fbm(q*2.3+uSeed*1.3)));
  vec3 bare=c; float I0=0.,I1=0.,I2=0.;
  if(uKind==0||uKind==4||uKind==5){
    vec2 w=(q-uMis.xy-vec2(0.,.475))/vec2(.90,.66)+.5; float wi=step(max(abs(w.x-.5),abs(w.y-.5)),.497); float m=texture(uWord,w).r, m0=texture(uWord,w+vec2(-.0085,.0100)+uMis.zx*.5).r;
    I0=wi*ink(m0,.10,g,.4)*uWordA*.85*smoothstep(.2,.4,uC1.r)*smoothstep(.10,.30,g.a+.12); I1=ink(m,.10,g,.55); float rim=smoothstep(.95,.62,m); I1*=wi*uWordA*(.90+.09*rim+.10*(g.b-.5)+.13*(fbm(q*6.+uSeed*2.)-.5)); I1*=mix(1.,smoothstep(.16,.34,g.a),.55);
    // rules, second plate
    vec2 r=q-vec2(0.,.75)-uMis.yz*vec2(1.,-1.); r+=.0016*(vec2(vn(q.yx*60.),vn(q*60.+9.))-.5); vec2 d=abs(r); float bx=max(d.x-.452,d.y-.702); float aa=max(fwidth(bx),.0006); float l=smoothstep(.0042+aa,.0042-aa,abs(bx)); l=max(l,smoothstep(.0014+aa,.0014-aa,abs(bx+.013)));
    I2=l*(.86-.2*g.a);
    float hy=0.;
    if(uHead.w>0.){ vec2 h=(vec2(q.x,-q.y)-uHead.xy-uMis.yz)/(2.*uHead.z)+.5; float hi=step(max(abs(h.x-.5),abs(h.y-.5)),.497); vec4 z= uBig>.5?texture(uHeadB,h):texture(uHeadA,vec3(h,uPose)); float k=ink(z.r,.22,g,.30)*(.93-.22*smoothstep(.55,.9,g.a))*hi; z.g*=hi; I1*=1.-z.g*uFlat; I0*=1.-z.g*uFlat; I2*=1.-z.g*.98; I2=max(I2,k*uHead.w); }
    c*=press(vec3(.90,.64,.40),I0,1.); c*=press(uC1,I1,1.); c*=press(uC2,I2,1.); }
  if(uKind==2&&uPics<1.5){ float m=texture(uBird,vU).r; I2=ink(m,.2,g,.3)*uHead.w; c*=press(uC2,I2,.97); }
  if(uKind==2&&uPics>1.5){ vec2 L2=normalize(uL.xy); vec2 o2=vec2(dot(L2,normalize(vT.xy)),dot(L2,normalize(vB.xy)))*vec2(.026,.034); float sh=smoothstep(.35,.55,texture(uBird,vU+o2,1.).g); c*=mix(.34,.86,sh); }
  if(uKind==1){ c=texture(uWorld,vec2(vU.x,1.-vU.y)).rgb*(.985+.03*g.b); }
  // torn edge: white fibres
  if(uRag.y>.5||uKind==2||uKind==4||uHoleF.z>0.){ float ew=uKind==2?.012:.0075; float k=smoothstep(ew,ew*.2,tear+.006*(g.a-.5)); c=mix(c,uPaper*1.12*uPaperK,k*.9); I1*=1.-k; I2*=1.-k; }
  bool front=dot(n,uEye-vP)>0.; vec3 nn=front?n:-n; vec3 base=c;
  if(!front&&uKind!=1){ c=bare*.95*mix(vec3(1),uC1,I1*.16)*mix(vec3(1),uC2,I2*.18); } if(!front&&uKind==1) c=uPaper*.8;
  float back= uKind==1?.12:.34; vec3 thru= front?vec3(1):mix(vec3(1),uC1*.5+.35,I1*.6)*mix(vec3(1),vec3(.35),I2*.6);
  vec3 e=irr(vP,nn,back); vec3 col=c*e*mix(vec3(1),thru,.7);
  if(uKind==1){ col= front? c*mix(vec3(1),irr(vP,nn,back)/uIrr,uSpec) : col; }
  if(uGeo2>0.){ col*=1.; }
  o=vec4(col,1.); }`.replace('if(uGeo2>0.){ col*=1.; }', '');
// ---------- wall ----------
const WALLTEX = `in vec2 v; out vec4 o; ${NOISE}
vec2 cell(vec2 p){ vec2 i=floor(p),f=fract(p); float a=9.,b=9.; for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y); vec2 r=g+vec2(h21(i+g),h21(i+g+7.7))-f; float d=dot(r,r); if(d<a){ b=a; a=d; } else if(d<b) b=d; } return vec2(sqrt(a),sqrt(b)); }
float H(vec2 p){ float h=.55*fbm(p*2.1); vec2 w=p+.25*vec2(fbm(p*3.),fbm(p*3.+5.)); float st=0.; for(int i=0;i<3;i++){ float an=.5+float(i)*1.1; mat2 m=mat2(cos(an),sin(an),-sin(an),cos(an)); vec2 q=m*w*vec2(1.); float k=smoothstep(.45,.75,fbm(q*1.7+float(i)*9.)); st+=k*fbm(q*vec2(3.,46.)); } h+=st*.10; h+=.10*fbm(p*26.)+.045*fbm(p*90.); 
  vec2 pc=cell(p*7.+.15*vec2(fbm(p*30.),fbm(p*30.+4.))); float pit=smoothstep(.16,.05,pc.x)*smoothstep(.52,.60,fbm(p*2.3+20.)); h-=pit*.05; vec2 c=cell(p*1.35+.35*vec2(fbm(p*5.),fbm(p*5.+3.))); float cr=smoothstep(.022,.0,c.y-c.x)*smoothstep(.50,.62,fbm(p*1.1+40.)); h-=cr*.20; return h; }
void main(){ vec2 p=v*3.; float e=3./2048.; float h=H(p),a=H(p+vec2(e,0)),b=H(p+vec2(0,e)); vec2 n=vec2(h-a,h-b)/e*.055; o=vec4(clamp(n*.5+.5,0.,1.),clamp(h*.72,0.,1.),smoothstep(.35,.72,fbm(p*1.6+11.))); }`;
const WALL_V = `in vec2 a; out vec3 vP; uniform mat4 uVP; void main(){ vP=vec3((a-.5)*vec2(26.,30.)+vec2(0,-.8),0.); gl_Position=uVP*vec4(vP,1.); }`;
const WALL_F = `in vec3 vP; out vec4 o; ${NOISE} ${LIGHT} uniform sampler2D uTex,uWord,uTitle; uniform vec3 uCol,uC1,uC2; uniform float uPale,uTit; uniform vec4 uHoleF;
float holeD(vec2 q){ vec2 d=(q-uHoleF.xy)/vec2(1.,1.28); float th=atan(d.y,d.x); float R=uHoleF.z*(1.+.10*sin(th*3.+uHoleF.w)+.07*sin(th*5.-uHoleF.w*2.3)+.05*sin(th*11.+uHoleF.w*4.1)); R+=uHoleF.z*.10*(fbm(q*9.+uHoleF.w)-.5)+.012*(vn(q*70.)-.5); return length(d)-R; }
void main(){ float hd=1.; if(uHoleF.z>0.){ hd=holeD(vP.xy); if(hd<0.) discard; } vec4 t=texture(uTex,vP.xy/3.+vec2(.31,.17)); vec3 n=normalize(vec3((t.xy-.5)*2.,1.)); vec3 c=uCol*(.72+.55*t.b); c*=mix(vec3(1),vec3(.82,.80,.80),t.a*.6); 
  // hung in the same place for years: everything round the pad went dark and yellow, the wall behind it did not
  vec2 q=vec2(vP.x,-vP.y); vec2 d=abs(q-vec2(0.,.75))-vec2(.5,.75); float b=max(d.x,d.y)+.010*(fbm(q*9.)-.5); if(uPale>0.){ float in_=smoothstep(.006,-.010,b); float dust=smoothstep(.10,.0,abs(b-.004))*.5+smoothstep(.016,.0,abs(b))*.55; vec3 pale=vec3(.80,.62,.43)*(.80+.40*t.b); pale=mix(pale,pale*vec3(.90,.86,.80),smoothstep(.10,.0,-b)); float soot=1.-.30*dust*(1.-in_); c=mix(c*soot,pale,in_*uPale);
    vec2 w=(q-vec2(0.,.475))/vec2(.90,.66)+.5; { float m=step(max(abs(w.x-.5),abs(w.y-.5)),.497)*smoothstep(.30,.70,texture(uWord,w,1.2).r+.45*(fbm(q*26.)-.5)); c*=mix(vec3(1),vec3(.80,.38,.28),m*in_*uPale*(.66+.5*(fbm(q*5.)-.5))); }
    vec2 z=(q-vec2(0.,.985))/vec2(.86,.43)+.5; { float m=step(max(abs(z.x-.5),abs(z.y-.5)),.497)*texture(uTitle,z).r; m=smoothstep(.40,.62,m+.30*(t.b-.5)+.22*(vn(q*160.)-.5)); c*=mix(vec3(1),uC2*1.6,m*uTit*.93); } }
  c=mix(c,vec3(.93,.85,.68),smoothstep(.009,.002,hd)*.9); vec3 e=irr(vP,n,0.); o=vec4(c*e,1.); }`;
// ---------- tin strip, nail, sides of the pad ----------
const SOLID_V = `layout(location=0) in vec3 a; layout(location=1) in vec3 b; out vec3 vP,vN,vL,vQ; uniform mat4 uVP,uPad; uniform vec3 uC,uH; uniform float uR; void main(){ vec3 p=b*(uH-uR)+a*uR; vL=p; vQ=uC+p; vP=(uPad*vec4(vQ,1.)).xyz; vN=mat3(uPad)*a; gl_Position=uVP*vec4(vP,1.); }`;
const SOLID_CUT = `uniform vec4 uHoleF; uniform float uClipY; ${NOISE} void cutS(vec3 p){ if(p.y>uClipY) discard; if(uHoleF.z>0.){ vec2 d=(p.xy-uHoleF.xy)/vec2(1.,1.28); if(length(d)<uHoleF.z*.98) discard; } }`;
const SOLID_SH = `in vec3 vP,vN,vL,vQ; out vec4 o; ${SOLID_CUT} void main(){ cutS(vQ); o=vec4(1); }`;
const SOLID_F = `in vec3 vP,vN,vL,vQ; out vec4 o; ${SOLID_CUT} ${LIGHT} uniform int uMat; uniform vec3 uPaper,uH; 
void main(){ cutS(vQ); vec3 n=normalize(vN),V=normalize(uEye-vP); vec3 c;
  if(uMat==1){ float side=abs(vN.x)>.5?vQ.y:vQ.x; float k=vQ.z*430.; float l=vn(vec2(k,side*3.))*.6+vn(vec2(k*.37,side*9.+4.))*.4; c=uPaper*mix(vec3(.50,.44,.34),vec3(1.02,.96,.86),l)*(.86+.2*vn(vec2(k*.1,side*40.))); n=normalize(n+vec3(0,0,(l-.5)*.9)); o=vec4(c*irr(vP,n,0.),1.); return; }
  // tin: dull, scratched, a pressed groove
  float y=vL.y/uH.y; if(uMat==0&&n.z>.6){ float g=smoothstep(.10,.0,abs(abs(y)-.52)); n=normalize(n+vec3(0,sign(y)*(y*y>.27?1.:-1.)*g*.7,0)); }
  float sc=vn(vec2(vQ.x*9.,vQ.y*420.))*.6+vn(vec2(vQ.x*30.,vQ.y*900.))*.4; n=normalize(n+vec3((vn(vQ.xy*60.)-.5)*.10,(sc-.5)*.20,0)+.05*vec3(fbm(vQ.xy*7.)-.5,fbm(vQ.xy*7.+3.)-.5,0)); float rust=smoothstep(.56,.72,fbm(vQ.xy*13.+2.))*.7+smoothstep(.35,.9,abs(y))*.18*step(.5,1.-float(uMat)); 
  vec3 R=reflect(-V,n); vec3 f0=mix(vec3(.40,.385,.35),vec3(.17,.085,.045),rust); float s=shK(vP+uL*.006+n*.004); vec3 H=normalize(uL+V); float sp=pow(max(dot(n,H),0.),mix(46.,9.,rust))*mix(2.6,.35,rust); 
  float sky=smoothstep(-.4,.9,R.x*-.75+R.y*.55+R.z*.12); vec3 env=mix(vec3(.03,.028,.03),vec3(.95,.82,.62),pow(sky,3.))*uKey*.34+uDome*.45; float occ=shA(vP+uLA*.012); vec3 col=f0*(env*(.35+.65*s)*(.5+.5*occ)+uKey*sp*s*gobo(vP))+f0*.35*irr(vP,n,0.); o=vec4(col,1.); }`;
// ---------- paper fibre ----------
const PAPTEX = `in vec2 v; out vec4 o; ${NOISE}
float Q(vec2 i,vec2 n){ return h21(i-n*floor((i+.5)/n)+.17); }
float per(vec2 p,vec2 n){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(Q(i,n),Q(i+vec2(1,0),n),f.x),mix(Q(i+vec2(0,1),n),Q(i+vec2(1,1),n),f.x),f.y); }
float per(vec2 p,float n){ return per(p,vec2(n)); }
float H(vec2 u){ float h=0.; h+=.45*per(u*24.,24.)+.30*per(u*60.,60.)+.25*per(u*140.,140.)+.2*per(u*vec2(40.,170.),vec2(40.,170.))+.2*per(u*vec2(180.,36.),vec2(180.,36.)); return h; }
void main(){ float e=1./1024.; float h=H(v),a=H(v+vec2(e,0)),b=H(v+vec2(0,e)); o=vec4(clamp(vec2(h-a,h-b)*3.2+.5,0.,1.),h/1.4,.55*per(v*210.,210.)+.45*per(v*96.,96.)); }`;
// ---------- blur for the relief, final look ----------
const BLUR = `in vec2 v; out vec4 o; uniform sampler2D x; uniform vec2 d; uniform float first; void main(){ float s=0.,w=0.; for(int i=-14;i<=14;i++){ float g=exp(-float(i*i)/72.); vec4 t=texture(x,v+d*float(i)); float h= first>.5 ? (t.w>.5?clamp((t.z+.42)/1.25,0.,1.2):0.) : t.r; s+=g*h; w+=g; } float r=s/w; if(first<.5) r=r*smoothstep(-.90,-.60,v.y*2.-1.); o=vec4(r,0,0,1); }`;
const BRIGHT = `in vec2 v; out vec4 o; uniform sampler2D x; uniform vec2 d; uniform float th; void main(){ vec3 s=vec3(0); float w=0.; for(int i=-10;i<=10;i++){ float g=exp(-float(i*i)/40.); vec3 c=texture(x,v+d*float(i)).rgb; s+=g*max(c-th,0.); w+=g; } o=vec4(s/w,1); }`;
// useN: through the last hole somebody else's picture is seen (nx), which has had its own finish already
const POST = `in vec2 v; out vec4 o; uniform sampler2D x,hal,nx; uniform float fr,ex,res,useN; uniform vec2 px; ${NOISE}
vec3 tone(vec3 c){ c*=ex; c=max(c,0.); vec3 a=c*(2.35*c+.06),b=c*(2.25*c+.62)+.10; return clamp(a/b,0.,1.); }
void main(){ vec2 r=v-.5; float cov=mix(1.,clamp(texture(x,v).a,0.,1.),useN),inv=1./max(cov,.02); vec3 c=texture(x,v).rgb*.52; c+=.12*(texture(x,v+vec2(px.x,0)).rgb+texture(x,v-vec2(px.x,0)).rgb+texture(x,v+vec2(0,px.y)).rgb+texture(x,v-vec2(0,px.y)).rgb);
  c+=texture(hal,v).rgb*vec3(.55,.20,.07)*.55; c*=1.-.42*smoothstep(.32,.86,length(r*vec2(.86,1.)));
  c=tone(c*inv); c=pow(c,vec3(1./2.2)); float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.06); c=mix(c,c*vec3(.96,1.0,1.03)+vec3(.012,.016,.022),1.-smoothstep(.0,.45,l)); 
  vec2 gp=v*vec2(res,res*16./9.); float s=fract(fr*.7548)*911.+3.; float g=(vn(mat2(.80,.60,-.60,.80)*gp*.71+s)*1.1+vn(mat2(.39,.92,-.92,.39)*gp*1.13+s*1.7)*.9+vn(mat2(.96,-.28,.28,.96)*gp*.37+s*2.3)*.45+h21(gp+s)*.35)/2.8-.5; c+=g*mix(.125,.055,smoothstep(.1,.9,l)); c=clamp(c,0.,1.); if(useN>.5){ vec3 n=texture(nx,vec2(v.x,1.-v.y)).rgb; c=pow(mix(pow(n,vec3(2.2)),pow(c,vec3(2.2)),cov),vec3(1./2.2)); } o=vec4(c,1.); }`;
return { LIGHT, PAPER_V, PAPER_CUT, PAPER_SH, PAPER_F, WALLTEX, WALL_V, WALL_F, SOLID_V, SOLID_CUT, SOLID_SH, SOLID_F, PAPTEX, BLUR, BRIGHT, POST };
})();
