const SALT = (() => {
// Units: the drum has radius 1 (20 cm), z points up out of the skin.
const COMMON = `
float h1(uint n){n^=n>>16;n*=0x7feb352du;n^=n>>15;n*=0x846ca68bu;n^=n>>16;return float(n)*(1./4294967296.);}
float h2(uint a,uint b){return h1(a*1664525u+b*1013904223u+0x3c6ef372u);}
`;
// The skin moves: a dome when it is hit and the standing wave of the figure on top. uHit = age, strength, field layer, -
const WAVE = `
uniform highp sampler2DArray fields; uniform vec4 uHit[5];
float skinZ(vec2 p){float r2=dot(p,p),z=-.010*(1.-r2);float e=1.-smoothstep(.72,1.,r2);
 for(int i=0;i<5;i++){vec4 h=uHit[i];if(h.x<0.||h.x>1.4||h.y<=0.)continue;float u=texture(fields,vec3(p.x*.5+.5,.5-p.y*.5,h.z)).r;
  z+=h.y*(.020*(1.-r2)*exp(-h.x/.10)*sin(h.x*48.)+.0062*clamp(u,-2.,2.)*e*exp(-h.x/.17)*sin(h.x*88.));}
 return z;}
`;
const MOVE_VS = (W) => `#version 300 es
precision highp float;precision highp int;precision highp usampler2DArray;
layout(location=0) in float aSize;uniform usampler2DArray figs;uniform ivec3 uF;uniform vec4 uT;uniform vec4 uQA,uQB;uniform vec2 uGA,uGB;uniform vec4 uHero[8];uniform int uN;uniform vec2 uAt;uniform int uK,uKind;uniform vec4 uKick[4];uniform vec4 uFall;uniform float uTime;
out vec4 oP;out vec4 oQ;
${COMMON}${WAVE}
const float g=9.;
vec4 fig(int f,int id){vec4 q=vec4(texelFetch(figs,ivec3(id%${W},id/${W},f),0))/65535.;return vec4(q.xy*2.2-1.1,q.z*.1,q.w);}
vec2 gaus(float a,float b){return sqrt(-2.*log(1.-a*.999))*vec2(cos(6.2832*b),sin(6.2832*b));}
// from a to b after a hit of strength S, dt seconds ago: thrown up, lands near its place, is shaken onto the line
vec3 go(vec3 a,vec3 b,float dt,vec4 q4,vec2 q2,uint id,uint k,out float air){ // q4 = strength, how slowly the hit spreads, crawl time, landing scatter
 float S=q4.x;uint n=id*7u+k*2654435u;float r1=h2(n,1u),r2=h2(n,2u),w=dt-r2*.022-length(a.xy-uAt)*q4.y;air=0.;if(w<=0.||S<=0.)return a;
 if(q4.z>0.){float T=q4.z*(.55+.75*r2),e=smoothstep(0.,1.,w/T);vec2 d=b.xy-a.xy;float m=sin(e*3.1416);return vec3(mix(a.xy,b.xy,e)+vec2(-d.y,d.x)*m*(h2(n,14u)-.5)*.5,mix(a.z,b.z,e)+m*(.002+.010*S*r1*r1)*abs(sin(w*(38.+20.*r1))));} // crawls there in small hops
 float uu=abs(texture(fields,vec3(a.x*.5+.5,.5-a.y*.5,q2.x)).r),am=mix(.45+.70*min(uu,1.7),.10+.62*min(uu*uu,3.4),smoothstep(1.3,2.4,S));float h=S*am*(.010+.052*-log(1.-r1*.985*q2.y));if(r1>.985&&q2.y>.99)h*=1.+1.6*h2(n,3u);float v=sqrt(2.*g*h),tf=2.*v/g;
 vec2 L=b.xy+gaus(h2(n,4u),h2(n,5u))*(.012+.030*S)*(.35+h2(n,6u))*q4.w;
 if(w<tf){float e=w/tf;air=tf-w;return vec3(mix(a.xy,L,e*(1.12-.12*e)),mix(a.z,b.z*.4,e)+v*w-.5*g*w*w);}
 float s=w-tf,q=exp(-s/.075);return vec3(b.xy+(L-b.xy)*q,mix(b.z,b.z*.4,q)+.010*S*abs(sin(s*34.+r1*9.))*exp(-s/.09));}
vec4 qmul(vec4 a,vec4 b){return vec4(a.w*b.xyz+b.w*a.xyz+cross(a.xyz,b.xyz),a.w*b.w-dot(a.xyz,b.xyz));}
vec4 qax(vec3 x,float a){return vec4(normalize(x)*sin(a*.5),cos(a*.5));}
void main(){int id=gl_VertexID;uint u=uint(id);float air,ar;
 vec4 A=fig(uF.y,id),B=fig(uF.z,id);vec3 a=A.xyz;
 if(uF.x>=0)a=go(fig(uF.x,id).xyz,A.xyz,uT.x,uQA,uGA,u,uint(uK),ar);   // where it really was when the next hit came
 vec3 p;uint n=u*7u+uint(uK+1)*2654435u;
 float size=aSize;if(uKind==2){ // the last hit throws everything off the drum
  float q=h2(u,40u),w=max(0.,uT.y-h2(n,2u)*.045-length(a.xy)*.03),r=h2(n,1u);float v0=2.2+6.5*pow(r,.8);vec2 o=normalize(a.xy+vec2(1e-4))*(.5+2.2*h2(n,3u)*length(a.xy))+gaus(h2(n,4u),h2(n,5u))*.45;
  p=a+vec3(o*w,v0*w-2.*w*w);air=9.-w;if(w>.75||(w>.1&&p.z<0.))p.z=-9.;
  if(q<.0011){p=vec3(a.xy+gaus(h2(n,4u),h2(n,5u))*.05*min(w*4.,1.),aSize*.45);air=max(0.,.2-w);p.z+=max(0.,.9*w-4.5*w*w);}                 // a few stay
  if(id<int(uFall.w)){float f=float(id),tl=id==0?uFall.x:uFall.x+uFall.y*pow(h2(n,41u),.55);vec2 at=id==0?vec2(uFall.z,-.0):vec2(h2(n,42u)-.5,h2(n,43u)-.5)*vec2(1.25,1.7);size=id==0?.0105:aSize*(1.1+1.4*h2(n,44u));
   float e=uTime-tl;if(e<0.){p=vec3(at-vec2(.10,.03)*e,4.2*e*e-1.1*e+size*.5);air=-e;if(e<-.8)p.z=-9.;}
   else{float z=0.,x=e,vb=1.25;for(int i=0;i<4;i++){float d=2.*vb/g;if(x<d){z=vb*x-.5*g*x*x;break;}x-=d;vb*=.42;if(i==3)x=0.;}p=vec3(at+vec2(.10,.03)*.35*(1.-exp(-e*6.)),z+size*.5);air=max(0.,.30-e)*.5;}}}
 else p=go(a,B.xyz,uT.y,uQB,uGB,u,uint(uK+1),air);
 if(uKind!=2)for(int i=0;i<4;i++){vec4 k=uKick[i];if(k.x<0.||k.y<=0.)continue;uint m=u*13u+uint(k.z);float r=h2(m,1u),w=k.x-h2(m,2u)*.02-length(p.xy)*.03;if(w<0.)continue;float h=k.y*(.0015+.013*r*r*r),v=sqrt(2.*g*h),tf=2.*v/g;
  if(w<tf){p.z+=v*w-.5*g*w*w;air=max(air,(tf-w)*.6);}p.xy+=gaus(h2(m,3u),h2(m,4u))*.0022*k.y*exp(-w/.10)*min(1.,w/.02);}
 int hi=id-(uN-8);if(hi>=0){vec4 h=uHero[hi];if(h.z>0.){size=h.z;float z=0.;air=0.;for(int i=0;i<5;i++){vec4 q=uHit[i];if(q.x<0.||q.y<=0.)continue;float w=q.x-.004,H=min(.022,h.w*q.y*3.6*(.6+.8*h2(uint(hi)+3u,uint(q.w))));if(w<0.)continue;float v=sqrt(2.*g*H),tf=2.*v/g;if(w<tf){z=max(z,v*w-.5*g*w*w);air=(tf-w)*.45;}}p=vec3(h.xy,z+size*.42);n=u*7u+91u;B.w=0.;}}
 float rr=length(p.xy);if(p.z>-1.){p.z+=rr<1.?skinZ(p.xy):0.;}
 vec3 ax=vec3(h2(n,7u)-.5,h2(n,8u)-.5,(h2(n,9u)-.5)*.6)+1e-3;
 vec4 rest=qmul(qax(vec3(cos(h2(u,10u)*6.28),sin(h2(u,10u)*6.28),0.),B.w*(.15+1.0*h2(n,11u))+.05*h2(n,11u)),qax(vec3(0,0,1),h2(n,12u)*6.2832));
 oQ=qmul(qax(ax,air*(9.+26.*h2(n,13u))),rest);oP=vec4(p,size);gl_Position=vec4(0);}
`;
const NOFS = `#version 300 es
precision lowp float;out vec4 c;void main(){c=vec4(1);}`;
const CAM = `uniform mat4 uV,uP;uniform vec4 uLens;/* ax ay focus px */
vec4 lens(vec3 w,out float coc){vec4 v=uV*vec4(w,1.);float k=1.+v.z/uLens.z;coc=abs(k)/max(-v.z,1e-3)*uLens.w;v.xy-=uLens.xy*k;return uP*v;}
`;
const LIGHT = `
uniform vec3 uL,uEye,uLamp,uAmb;uniform vec4 uPool,uRed,uRedCol;uniform mat4 uSM;uniform highp sampler2DShadow shadow;uniform float uBias;
float lit(vec3 p){vec4 q=uSM*vec4(p,1.);vec3 c=q.xyz/q.w*.5+.5;if(any(lessThan(c.xy,vec2(0)))||any(greaterThan(c.xy,vec2(1))))return 1.;return texture(shadow,c);}
vec3 lampAt(vec3 p,out vec3 L){vec3 d=uL-p;float d2=dot(d,d);L=d/sqrt(d2);float q=length(p.xy-uPool.xy)/uPool.z;return uLamp/d2*mix(uPool.w,1.,exp(-q*q));}
vec3 red(vec2 p){vec2 d=p-uRed.xy;return uRedCol.rgb*uRed.w*exp(-dot(d,d)/(uRed.z*uRed.z));}
float ggx(vec3 n,vec3 L,vec3 V,float a){vec3 h=normalize(L+V);float nh=max(dot(n,h),0.),a2=a*a,d=nh*nh*(a2-1.)+1.;float f=.04+.96*pow(1.-max(dot(V,h),0.),5.);return a2/(3.1416*d*d)*f*.25*max(dot(n,L),0.)/max(.12,max(dot(n,V),0.));}
`;
const GRAIN_VS = `#version 300 es
precision highp float;precision highp int;layout(location=0) in vec4 aP;layout(location=1) in vec4 aQ;uniform vec3 uFrom;uniform bool uDepth;uniform mat4 uSM;
out vec2 vUV;out vec3 vW;flat out vec3 vN;flat out vec3 vT;flat out vec3 vB;flat out vec2 vS;out float vC;
${COMMON}${CAM}
vec3 rot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
void main(){if(aP.z<-1.){gl_Position=vec4(2,2,2,1);return;}int f=gl_VertexID/4,c=gl_VertexID%4;uint s=uint(gl_InstanceID);
 vec3 e[3]=vec3[3](rot(aQ,vec3(1,0,0)),rot(aQ,vec3(0,1,0)),rot(aQ,vec3(0,0,1)));int a=(f+1)%3,b=(f+2)%3;vec2 uv=vec2(c&1,c>>1)*2.-1.;
 float sf=dot(uFrom-aP.xyz,e[f])>0.?1.:-1.;vec3 l;l[f]=sf;l[a]=uv.x;l[b]=uv.y;uint k=uint((l.x>0.?1:0)+(l.y>0.?2:0)+(l.z>0.?4:0));
 float rough=.10+.26*h2(s,30u);vec3 j=vec3(h2(s*8u+k,31u),h2(s*8u+k,32u),h2(s*8u+k,33u));l*=1.-rough*j;l*=vec3(.86+.34*h2(s,34u),.82+.30*h2(s,35u),.74+.34*h2(s,36u));
 vec3 w=aP.xyz+(e[0]*l.x+e[1]*l.y+e[2]*l.z)*aP.w*.5;vW=w;vN=e[f]*sf;vT=e[a];vB=e[b];vUV=uv;vS=vec2(h2(s,37u),aP.w);
 if(uDepth){gl_Position=uSM*vec4(w,1.);vC=0.;}else gl_Position=lens(w,vC);}
`;
const GRAIN_FS = `#version 300 es
precision highp float;precision highp int;in vec2 vUV;in vec3 vW;flat in vec3 vN;flat in vec3 vT;flat in vec3 vB;flat in vec2 vS;in float vC;out vec4 o;uniform sampler2D tile;uniform float uMacro;
${COMMON}${LIGHT}
void main(){vec3 V=normalize(uEye-vW);vec2 a=abs(vUV);vec2 bv=smoothstep(vec2(mix(.74,.86,uMacro)),vec2(1.02),a)*sign(vUV);vec4 fr=texture(tile,vUV*.045+vS.x*vec2(7.3,3.1)),f2=texture(tile,vUV*.15+vS.x*vec2(1.3,9.1));
 vec2 nz=(fr.rg-.5)*1.1*uMacro+(f2.rg-.5)*.7*uMacro;vec3 n=normalize(vN+vT*(bv.x*.9+nz.x)+vB*(bv.y*.9+nz.y));
 vec3 L;vec3 E=lampAt(vW,L);float s1=lit(vW+vN*uBias+L*uBias),s2=lit(vW+L*(vS.y*1.1+uBias*2.)+vec3(0,0,vS.y*.35));
 float hop=vS.x>.55?smoothstep(.0,.25,abs(fract(max(a.x,a.y)*3.2)-.5)-.12):1.;vec3 alb=vec3(.93,.915,.885)*(1.-.16*uMacro*(1.-hop))*(1.-.35*uMacro*clamp((.56-f2.b)*3.,0.,1.));
 float nl=dot(n,L);vec3 c=alb*E*max(nl,0.)*s1;                       // the lit faces
 c+=alb*E*s2*(.10+.20*pow(clamp(.5-.5*nl,0.,1.),2.))*(1.+.8*uMacro*(max(a.x,a.y)-.4)); // light that went through the crystal
 c+=alb*E*s2*.95*pow(max(dot(-L,V),0.),2.5)*(.55+.45*vS.x);
 float ed=smoothstep(.80,1.,max(a.x,a.y)),clr=uMacro*smoothstep(.45,.95,h1(uint(vS.x*4e6)+3u)*.75+.55*(fr.b-.2)+.25*(f2.b-.5))*(1.-.45*ed)*.58;vec3 thru=(E*vec3(.40,.215,.095)*.42*(.35+.65*s2)+red(vW.xy)*.8)*(1.15-.5*n.z)+alb*E*s2*.16*pow(clamp(.5+.5*dot(n,L),0.,1.),3.);c=mix(c,thru,clr);
 c+=alb*(uAmb*(.55+.45*n.z)+E*vec3(.34,.20,.10)*.16*(.6-.4*n.z)*s2);     // the room, and the warm skin under it
 vec3 rn=normalize(n+(vec3(h1(uint(vS.x*1e6)),h1(uint(vS.x*2e6)+7u),h1(uint(vS.x*3e6)+9u))-.5)*.9);
 c+=E*s1*(ggx(n,L,V,mix(.20,.11,uMacro))*mix(1.5,1.15,uMacro)+ggx(rn,L,V,.05)*.22);{vec3 r=reflect(-V,n);float fz=.04+.96*pow(1.-max(dot(n,V),0.),5.);c+=uMacro*fz*E*(.30*smoothstep(-.2,.9,dot(r,L))+.05);c+=uMacro*E*s2*.05*ed*ed*vS.x;}
 c+=alb*red(vW.xy)*.42*(.62-.45*n.z)*exp(-max(vW.z,0.)*110.);
 o=vec4(c,vC);}
`;
const SKIN_VS = `#version 300 es
precision highp float;layout(location=0) in vec2 aXY;out vec3 vW;out float vC;${CAM}${WAVE}
void main(){float r=length(aXY);vec3 w=vec3(aXY,r<1.02?skinZ(aXY*min(1.,.999/max(r,1e-4))):0.);vW=w;gl_Position=lens(w,vC);}
`;
const SKIN_FS = `#version 300 es
precision highp float;precision highp int;in vec3 vW;in float vC;out vec4 o;uniform sampler2D tile,skin,ink;uniform vec4 uInk;/* x y w alpha */uniform float uTrace,uMacro,uTilt;uniform sampler2D trace;
${COMMON}${LIGHT}${WAVE}
void main(){vec2 p=vW.xy;float r=length(p);if(r>1.004)discard;vec3 V=normalize(uEye-vW);
 vec4 A=texture(tile,p/.30),B=texture(tile,mat2(.8,.6,-.6,.8)*p/.058),M=texture(tile,mat2(.6,-.8,.8,.6)*p/.013);vec3 S=texture(skin,vec2(p.x*.5+.5,.5-p.y*.5)).rgb;
 float e=.004;vec2 gr=vec2(skinZ(p+vec2(e,0))-skinZ(p-vec2(e,0)),skinZ(p+vec2(0,e))-skinZ(p-vec2(0,e)))/(2.*e);
 vec2 nn=(A.rg-.5)*.85+(B.rg-.5)*.42+(M.rg-.5)*.30*uMacro;vec3 n=normalize(vec3(nn-gr*1.25,1.));
 float st=clamp(S.b*1.15-.08+(A.b-.5)*.75+(B.b-.5)*.35+(M.b-.5)*.3*uMacro,0.,1.);vec3 alb=mix(vec3(.17,.082,.036),vec3(.56,.355,.195),st);
 alb*=mix(vec3(1),vec3(.50,.36,.34),clamp(S.r*.85,0.,1.));alb+=S.g*vec3(.12,.095,.065);
 float tr=uTrace*texture(trace,vec2(p.x*.5+.5,.5-p.y*.5)).r;alb=mix(alb,vec3(.80,.74,.66),clamp(tr*(.30+.9*(B.b-.35)),0.,.55));
 vec2 q=p-uInk.xy;q=mat2(cos(uTilt),-sin(uTilt),sin(uTilt),cos(uTilt))*q/uInk.z+vec2(.5);q.y=1.-q.y;float k=0.;if(all(greaterThan(q,vec2(0)))&&all(lessThan(q,vec2(1)))){vec2 w=q+(B.rg-.5)*.0016;float t=texture(ink,w).r;k=smoothstep(.36,.60,t-.06+(B.b-.5)*1.05+(A.b-.5)*.75+(M.b-.5)*.25)*uInk.w*(.74+.5*(B.b-.2));}
 alb=mix(alb,vec3(.120,.0045,.0050),clamp(k,0.,.96));
 vec3 L;vec3 E=lampAt(vW,L);float s=lit(vW+vec3(0,0,uBias)+L*uBias*1.5);float nl=dot(n,L);
 vec3 R=red(p);float rk=clamp(R.r*10.,0.,1.);alb*=mix(vec3(1),vec3(.33,.066,.060),rk);vec3 c=alb*E*(max((nl+.05)/1.05,0.)*s+.020);c+=E*s*ggx(n,L,V,.46)*1.1;c+=alb*uAmb*(.8+.2*n.y);
 c+=R*(.55+.40*st)*mix(1.,.10,clamp(S.r*1.35,0.,1.))*(.72+.55*A.b)*(1.-.6*S.g)*(1.-.7*k)*(.75+.5*B.b);
 c*=1.-.55*smoothstep(.965,1.,r);o=vec4(c,vC);}
`;
const RIM_VS = `#version 300 es
precision highp float;layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;uniform bool uDepth;uniform mat4 uSM;out vec3 vW;out vec3 vN;out float vC;${CAM}
void main(){vW=aPos;vN=aNor;if(uDepth){gl_Position=uSM*vec4(aPos,1.);vC=0.;}else gl_Position=lens(aPos,vC);}
`;
const RIM_FS = `#version 300 es
precision highp float;precision highp int;in vec3 vW;in vec3 vN;in float vC;out vec4 o;uniform sampler2D tile;
${COMMON}${LIGHT}
void main(){vec3 n=normalize(vN),V=normalize(uEye-vW),L;vec3 E=lampAt(vW,L);
 if(vW.z<-.10&&vN.z>.9){ // the cloth under the drum, deep red
  vec4 t=texture(tile,vW.xy*2.6);float wv=.55+.9*texture(tile,vW.yx*9.).b;n=normalize(vec3((t.rg-.5)*.9,1.));float s=lit(vW+vec3(0,0,.004));float far=length(vW.xy);vec3 a=vec3(.060,.0030,.0025)*wv*(.35+1.1*t.b)*exp(-max(far-1.,0.)*max(far-1.,0.)*.55);o=vec4(a*E*max(dot(n,L),0.)*s+a*uAmb,min(vC,2.));return;}
 float th=atan(vW.y,vW.x);float g1=texture(tile,vec2(th*.42,vW.z*3.2+length(vW.xy)*5.)).b,g2=texture(tile,vec2(th*.9,vW.z*17.+length(vW.xy)*21.)).b;float w=clamp(.5+(g1-.5)*2.4+(g2-.5)*1.7,0.,1.);
 vec3 a=mix(vec3(.055,.020,.010),vec3(.27,.125,.050),w);float s=lit(vW+n*.003+L*.003);vec3 c=a*E*max(dot(n,L),0.)*s+E*s*ggx(n,L,V,.30)*1.2+a*uAmb*1.5+a*E*.02;o=vec4(c,vC);}
`;
const RING_VS = `#version 300 es
precision highp float;precision highp int;layout(location=0) in vec2 aT;uniform bool uDepth;uniform mat4 uSM;uniform vec4 uShake[4];out vec3 vW;out vec3 vN;out float vC;${COMMON}${CAM}
void main(){int g=gl_InstanceID/4,k=gl_InstanceID%4;uint s=uint(g);float th=(float(g)+.35*h2(s,1u))/44.*6.2832;float R=.0185,r=.00235;
 float sw=.05;for(int i=0;i<4;i++){vec4 h=uShake[i];if(h.x>=0.&&h.x<2.)sw+=h.y*exp(-h.x/.30)*(1.-exp(-h.x/.025))*(.55+.35*sin(h.x*(27.+9.*h2(s,uint(i)+3u))+6.28*h2(s,uint(i)+9u)));}
 float a=aT.x*6.2832,b=aT.y*6.2832;vec3 c=vec3(cos(a),0.,sin(a)),q=c*(R+r*cos(b))+vec3(0,1,0)*r*sin(b),n=c*cos(b)+vec3(0,1,0)*sin(b); // ring in the x z plane
 float yaw=(k%2==0?.25:1.45)+(h2(s,uint(k)+20u)-.5)*.7+sw*.5*sin(float(k)*2.+6.*h2(s,4u));q=vec3(q.x*cos(yaw)-q.y*sin(yaw),q.x*sin(yaw)+q.y*cos(yaw),q.z);n=vec3(n.x*cos(yaw)-n.y*sin(yaw),n.x*sin(yaw)+n.y*cos(yaw),n.z);
 float d=float(k)*.0290+R;float an=sw*(1.+.25*float(k));q.z-=d;q=vec3(q.x,q.y*cos(an)-q.z*sin(an),q.z*cos(an)+q.y*sin(an));n=vec3(n.x,n.y*cos(an)-n.z*sin(an),n.z*cos(an)+n.y*sin(an)); // swings in from the wall
 vec3 er=vec3(-cos(th),-sin(th),0.),et=vec3(-sin(th),cos(th),0.);vec3 w=et*q.x+er*q.y+vec3(0,0,q.z)+vec3(cos(th),sin(th),0.)*(1.-.0035)+vec3(0,0,.150);vN=et*n.x+er*n.y+vec3(0,0,n.z);
 vW=w;if(uDepth){gl_Position=uSM*vec4(w,1.);vC=0.;}else gl_Position=lens(w,vC);}
`;
const RING_FS = `#version 300 es
precision highp float;precision highp int;in vec3 vW;in vec3 vN;in float vC;out vec4 o;${COMMON}${LIGHT}
void main(){vec3 n=normalize(vN),V=normalize(uEye-vW),L;vec3 E=lampAt(vW,L);float s=lit(vW+n*.002+L*.003);vec3 r=reflect(-V,n);
 vec3 env=mix(vec3(.16,.085,.04),vec3(.02),smoothstep(-.4,.5,r.z))*length(E)*.5+uAmb*1.2;vec3 a=vec3(.86,.74,.56);float sp=pow(max(dot(r,L),0.),38.)*3.4+pow(max(dot(r,L),0.),5.)*.55;o=vec4(a*(env+E*s*(sp+.10*max(dot(n,L),0.))),vC);}
`;
const QUAD_VS = `#version 300 es
void main(){vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(p,0,1);}`;
const COPY_FS = `#version 300 es
precision highp float;uniform sampler2D a;uniform float k;out vec4 o;void main(){o=texelFetch(a,ivec2(gl_FragCoord.xy),0)*k;}`;
// closes the gaps between lens samples where the picture is far out of focus
const FILL_FS = `#version 300 es
precision highp float;uniform sampler2D a;uniform vec2 res;uniform float uS;out vec4 o;
void main(){vec2 uv=gl_FragCoord.xy/res;vec4 c=texture(a,uv);float r=min(c.a*uS,26.);if(r<.6){o=c;return;}vec4 s=c;float w=1.;for(int i=1;i<40;i++){float f=float(i),d=sqrt(f/40.)*r,t=f*2.39996;vec4 q=texture(a,uv+vec2(cos(t),sin(t))*d/res);float k=smoothstep(0.,1.,q.a*uS/max(d,.5));s+=q*k;w+=k;}o=s/w;}`;
const DOWN_FS = `#version 300 es
precision highp float;uniform sampler2D a;uniform vec2 res;uniform vec2 dir;out vec4 o;void main(){vec2 uv=gl_FragCoord.xy/res;vec4 s=vec4(0);float w=0.;for(int i=-12;i<=12;i++){float f=float(i),k=exp(-f*f/50.);vec3 c=texture(a,uv+dir*f/res).rgb;s.rgb+=min(c,vec3(6.))*k;w+=k;}o=s/w;}`;
const POST_FS = `#version 300 es
precision highp float;precision highp int;uniform sampler2D a,b;uniform vec2 res;uniform float uExp,uFrame,uVig;out vec4 o;${COMMON}
vec3 curve(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float gn(vec2 p,float s){uvec2 q=uvec2(ivec2(p)+4096);return h2(q.x+q.y*8192u,uint(uFrame)*977u+uint(s))-.5;}
void main(){vec2 uv=gl_FragCoord.xy/res,d=uv-.5;float r2=dot(d*vec2(res.x/res.y,1.),d*vec2(res.x/res.y,1.));
 vec3 c;vec2 q=d*(1.+r2*.004);c.r=texture(a,.5+d*(1.+r2*.0030)).r;c.g=texture(a,uv).g;c.b=texture(a,.5+d*(1.-r2*.0030)).b;c=max(c,0.);
 vec3 h=texture(b,uv).rgb;c=c*.93+h*vec3(.105,.068,.045);                         // the lens and the film spread the light a little
 c*=uExp*(1.-uVig*smoothstep(.05,.62,r2*1.15));c=curve(c);c=pow(c,vec3(1./2.2));
 float l=dot(c,vec3(.3,.6,.1));vec2 px=gl_FragCoord.xy*1080./res.x;float g=(gn(px/1.35,1.)+gn(px/2.3,2.)*.8)*.052;c+=g*(1.-l*.75)*(.45+smoothstep(.0,.25,l))+vec3(gn(px/1.6,3.),0.,gn(px/1.6,4.))*.012;
 c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.03);o=vec4(c+vec3(.010,.006,.006)*(1.-c),1.);}`;
return { COMMON, WAVE, MOVE_VS, NOFS, LIGHT, GRAIN_VS, GRAIN_FS, SKIN_VS, SKIN_FS, RIM_VS, RIM_FS, RING_VS, RING_FS, QUAD_VS, COPY_FS, FILL_FS, DOWN_FS, POST_FS };
})();
