const HEAD = (() => {
// A plain man's head, sculpted as a distance field and drawn like a stone lithograph: contour with changing weight, hatching on the shadow side.
const NOISE = `
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<5;i++){ s+=a*vn(p); p=mat2(1.6,1.2,-1.2,1.6)*p+7.3; a*=.5; } return s; }`;
const SDF = `
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float ell(vec3 p,vec3 r){ float a=length(p/r),b=length(p/(r*r)); return a*(a-1.)/b; }
float cap(vec3 p,vec3 a,vec3 b,float r,float s){ vec3 q=p-a,c=b-a; float h=clamp(dot(q,c)/dot(c,c),0.,1.); return length(q-c*h)-mix(r,s,h); }
float hairline(vec3 q){ float a=atan(q.x,q.z+.12); // 0 front, pi back
  float y=mix(.66,.74,smoothstep(.1,.5,a)); y=mix(y,.30,smoothstep(.62,.95,a)); y=mix(y,-.10,smoothstep(1.02,1.16,a)); y=mix(y,.20,smoothstep(1.30,1.42,a)); y=mix(y,-.42,smoothstep(1.75,2.25,a)); return y; }
float skin(vec3 p){ vec3 q=vec3(abs(p.x),p.yz);
  float d=ell(p-vec3(0,.33,-.13),vec3(.64,.68,.79));
  d=smin(d,ell(p-vec3(0,-.16,.16),vec3(.485,.80,.50)),.25);
  d=smin(d,ell(q-vec3(.28,-.50,.10),vec3(.20,.27,.34)),.24);
  d=smin(d,ell(p-vec3(0,-.86,.44),vec3(.18,.14,.16)),.17);
  d=smin(d,length(q-vec3(.335,-.09,.43))-.14,.2);
  d=smin(d,cap(q,vec3(.05,.235,.655),vec3(.36,.265,.47),.085,.06),.11);
  d=smax(d,-ell(q-vec3(.225,.075,.79),vec3(.165,.10,.17)),.12);
  // eyes: ball, upper and lower lid
  vec3 e=q-vec3(.225,.075,.525); float ball=length(e)-.118;
  float up=max(length(e)-.138,-(e.y-.040+.10*(e.x*e.x)*8.+.04*e.x)), lo=max(length(e)-.130,(e.y+.056-.2*e.x*e.x*4.));
  d=smin(d,up,.035); d=smin(d,lo,.045); d=min(d,ball);
  // nose
  d=smin(d,cap(p,vec3(0,.24,.625),vec3(0,-.17,.835),.080,.088),.13); d=smin(d,length(p-vec3(0,.05,.735))-.078,.08);
  d=smin(d,length(p-vec3(0,-.205,.850))-.092,.07); d=smin(d,ell(q-vec3(.098,-.245,.745),vec3(.066,.060,.088)),.055); d=smax(d,-ell(q-vec3(.050,-.312,.80),vec3(.028,.03,.045)),.03);
  // mouth
  d=smin(d,ell(p-vec3(0,-.50,.555),vec3(.25,.20,.16)),.14);
  d=smin(d,cap(q,vec3(0,-.462,.715),vec3(.165,-.512,.625),.036,.012),.03); d=smin(d,cap(q,vec3(0,-.566,.70),vec3(.13,-.548,.64),.047,.02),.035); d=smax(d,-cap(q,vec3(0,-.512,.765),vec3(.19,-.520,.66),.012,.010),.018);
  // ear
  vec3 r=q-vec3(.655,.02,-.08); r.xz=mat2(.90,.43,-.43,.90)*r.xz; r.yz=mat2(.97,-.22,.22,.97)*r.yz; float ear=ell(r,vec3(.055,.205,.13)); ear=smax(ear,-ell(r-vec3(.055,.03,.012),vec3(.05,.135,.075)),.03); ear=smin(ear,ell(r-vec3(.01,-.02,.085),vec3(.03,.045,.03)),.03); d=smin(d,ear,.035);
  // neck
  d=smin(d,cap(p,vec3(0,-.55,-.24),vec3(0,-1.8,-.34),.335,.40),.12); d=smin(d,cap(q,vec3(.33,-.42,-.20),vec3(.06,-1.42,.03),.06,.075),.10); d=smin(d,length(p-vec3(0,-1.10,.06))-.07,.12);
  return d; }
float hair(vec3 p){ vec3 q=vec3(abs(p.x),p.yz); float a=atan(p.x,p.z+.12);
  float w=.018*sin(a*9.+p.y*7.)+.012*sin(a*17.-p.y*11.+1.);
  float d=ell(p-vec3(0,.39,-.17),vec3(.715,.735,.845)); d=smin(d,ell(p-vec3(.10,.93,.28),vec3(.46,.20,.40)),.16)+w;
  return smax(d,hairline(q)-p.y+w*1.5,.07); }
float stache(vec3 p){ vec3 q=vec3(abs(p.x),p.yz); return min(cap(q,vec3(.035,-.385,.765),vec3(.235,-.478,.635),.052,.022), 9.); }
float map(vec3 p){ return min(min(skin(p),hair(p)),stache(p)); }
int mat(vec3 p){ float s=skin(p),h=hair(p),m=stache(p); if(m<s&&m<h) return 3; if(h<s) return 1; vec3 q=vec3(abs(p.x),p.yz); vec3 e=q-vec3(.225,.075,.525); if(length(e)<.1225) return 2;
  float b=cap(vec3(q.xy,0.),vec3(.075,.232,0),vec3(.27,.292,0),.040,.034); b=min(b,cap(vec3(q.xy,0.),vec3(.27,.292,0),vec3(.40,.215,0),.034,.012)); if(b<0.&&p.z>.2) return 4; return 0; }`;
const G = `in vec2 v; layout(location=0) out vec4 o; layout(location=1) out vec4 o1; uniform float yaw,pitch,roll,gaze; ${SDF}
uniform vec2 ctr; uniform float ext;
mat3 R(){ float a=cos(yaw),b=sin(yaw),c=cos(pitch),d=sin(pitch),e=cos(roll),f=sin(roll); return mat3(e,f,0,-f,e,0,0,0,1)*mat3(1,0,0,0,c,d,0,-d,c)*mat3(a,0,-b,0,1,0,b,0,a); }
void main(){ vec2 s=(v*2.-1.)*ext+ctr; mat3 m=R(),mi=transpose(m); vec3 piv=vec3(0,-.1,-.08); vec3 ro=vec3(s,3.),rd=vec3(0,0,-1); float t=0.; float d=1.; bool hit=false; vec3 p;
  for(int i=0;i<140;i++){ p=mi*(ro+rd*t-piv)+piv; d=map(p); if(d<.0008){ hit=true; break; } t+=d*.8; if(t>6.) break; }
  if(!hit){ o=vec4(0); o1=vec4(0); return; }
  vec2 e=vec2(.0015,0); vec3 n=normalize(vec3(map(p+e.xyy)-map(p-e.xyy),map(p+e.yxy)-map(p-e.yxy),map(p+e.yyx)-map(p-e.yyx))); n=m*n; int k=mat(p);
  // occlusion, five steps
  float oc=0.,w=1.; vec3 no=mi*n; for(int i=1;i<=6;i++){ float h=.045*float(i); oc+=w*max(0.,h-map(p+no*h)); w*=.8; }
  float id=float(k); if(k==2){ vec3 q=vec3(abs(p.x),p.yz); vec2 g=vec2(p.x>0.?1.:-1.,1.); vec3 c=vec3(.225*g.x,.075,.525); vec3 f=normalize(p-c); vec3 look=normalize(vec3(gaze,-.03,1.)); float a=acos(clamp(dot(f,look),-1.,1.)); id= a<.46?5.:2.; if(length((p-c).xy-vec2(gaze*.118,-.004)-vec2(-.020,.020))<.017) id=2.; }
  o=vec4(n.xy,3.-t,1.); o1=vec4(id/8.,clamp(1.-2.6*oc,0.,1.),atan(p.x,p.z+.05),p.y); }`;
// Ink pass: reads the buffers and draws.
const I = `in vec2 v; out vec4 o; uniform sampler2D g0,g1; uniform float seed,freq,ext,res,fine; uniform vec2 ctr; ${NOISE}
vec3 N(vec4 a){ return vec3(a.xy,sqrt(max(0.,1.-dot(a.xy,a.xy)))); }
float line(float h,float th,float aa){ float d=abs(fract(h)-.5); return smoothstep(-aa,aa,th*.5-d); }
void main(){ vec2 s=(v*2.-1.)*ext+ctr; vec2 wob=vec2(vn(s*3.1+seed),vn(s*3.1+seed+31.))-.5; vec2 w2=vec2(vn(s*13.+seed*1.7),vn(s*13.+seed*1.7+17.))-.5; vec2 uv=v+(wob*.016+w2*.0045)/ext*fine;
  vec4 a=texture(g0,uv),b=texture(g1,uv); float px=2.*ext/res; vec3 n=N(a); vec2 ld=normalize(vec2(-.72,.62)); vec3 L=normalize(vec3(-.68,.52,.50));
  // contour: how close is a depth step, on the far side of it
  float best=0.; float lw=mix(.0085,.0125,fine);
  for(int i=0;i<16;i++){ float an=float(i)*.3927; vec2 d=vec2(cos(an),sin(an)); float sh=.5-.5*dot(d,-ld); // thicker where the form turns away from the light
    float wv=vn(s*2.3+seed*3.+4.); float wd=lw*(.35+1.25*(1.-sh)*1.0+.75*wv*wv); for(int j=1;j<=5;j++){ float r=wd*float(j)/5.*1.6; vec4 q=texture(g0,uv+d*r/(2.*ext)); float st= a.w<.5 ? step(.5,q.w) : step(.5,q.w)*smoothstep(.045,.09,q.z-a.z); best=max(best,st*smoothstep(1.02,.55,r/(wd*1.6)+.0)); } }
  float ink=smoothstep(.12,.42,best);
  if(a.w<.5){ o=vec4(ink,0.,0.,0.); }
  else { int id=int(b.x*8.+.5); float ao=b.y; float lam=dot(n,L); float D=1.-clamp(.18+.95*lam,0.,1.); D=max(D,(1.-ao)*.95); D=mix(D,1.,smoothstep(.42,.05,n.z)*.35);
    // creases: normals that fold inwards
    float cr=0.; float cw=lw*.85; for(int i=0;i<4;i++){ float an=float(i)*.7854+.2; vec2 d=vec2(cos(an),sin(an)); vec4 q0=texture(g0,uv+d*cw/(2.*ext)),q1=texture(g0,uv-d*cw/(2.*ext)); if(q0.w>.5&&q1.w>.5){ float cv=dot(q0.xy-q1.xy,-d); cr=max(cr,cv); } }
    float crease=smoothstep(.55,.95,cr)*step(float(id),0.5);
    if(id==0||id==2){ if(id==2) D=max(.12,(1.-ao)*1.1);
      vec2 q=s+n.xy*vec2(.13,.10); float br=vn(s*vec2(7.,5.)+seed*2.); 
      float h1=dot(q,normalize(vec2(.42,.90)))*freq+.5*(vn(s*6.+seed)-.5); float aa=fwidth(h1)*.75; float t1=clamp((D-.30)*1.25,0.,.86)*(.72+.5*br); ink=max(ink,line(h1,t1,aa)*smoothstep(.26,.36,D));
      float h2=dot(s-n.xy*vec2(.10,-.12),normalize(vec2(.88,-.48)))*freq*.95+.5*(vn(s*6.+seed+9.)-.5); aa=fwidth(h2)*.75; float t2=clamp((D-.60)*1.35,0.,.62)*(.7+.5*br); ink=max(ink,line(h2,t2,aa)*smoothstep(.55,.66,D));
      ink=max(ink,smoothstep(.93,1.03,D+.10*(br-.5)));
      ink=max(ink,crease); }
    else if(id==5) ink=1.;
    else { // hair, moustache, brows: strokes that follow the growth
      float az=b.z,y=b.w; float lt=pow(clamp(dot(normalize(n+vec3(0,0,.15)),normalize(vec3(-.55,.62,.55))),0.,1.),2.2);
      float ph= id==1 ? az*7.5+1.7*sin(y*5.+az*3.)+3.*vn(vec2(az*3.,y*3.)+seed*.2) : id==3 ? (s.x*2.2+s.y*2.6)*4.+2.*vn(s*9.+seed) : (s.x*1.4-s.y*3.)*5.+2.*vn(s*11.+seed);
      float k= id==1 ? 1.35 : 1.6; float hh=ph*k*(freq/26.); float aa=min(.45,fwidth(hh)*.8); float th= id==1 ? 1.02-.86*smoothstep(.30,.92,lt)*(.65+.6*vn(vec2(az*22.,y*2.5)+seed)) : 1.02-.42*lt; float l=line(hh,clamp(th,0.12,1.),aa); if(th>.97) l=1.; ink=max(ink,l); }
    o=vec4(ink,1.,0.,0.); }
  // the drawing breathes out into strokes at the neck
  float cut=-1.16+.09*sin(s.x*3.+.6); float fd=smoothstep(cut-.02,cut+.30,s.y+.16*(vn(vec2(s.x*26.+s.y*9.,seed))-.5)); o.r=smoothstep(.40,.60,o.r*mix(.35,1.,fd)*step(.02,fd)); o.g*=smoothstep(cut-.25,cut+.3,s.y);
  // stone grain: the ink misses a little
  float gr=vn(s*mix(90.,60.,fine)+seed*5.); o.r*=smoothstep(.02,.22,gr+.55*o.r-.18); }`;
const CTR = [0, -0.06], EXT = 1.32;
function makeHead(res = 1024) {
  const pg = prog(FSV, G, 'head g'), pi = prog(FSV, I, 'head ink'), sizes = {};
  const gb = (r) => (sizes[r] ??= target(r, r, 'rgba16f', { n: 2 }));
  return { gbuf: (r, o) => { const g = gb(r); g.bind(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); pg.use().set({ yaw: 0, pitch: 0, roll: 0, gaze: 0, ctr: CTR, ext: EXT, ...o }); fullscreen(); return g; },
    ink(dst, layer, o) { const g = this.gbuf(dst.w, o); dst.bind(layer); pi.use().set({ g0: g.texs[0], g1: g.texs[1], seed: 0, freq: 30, ext: EXT, res: dst.w, fine: 1, ctr: CTR, ...o }); fullscreen(); return g; } };
}
return { NOISE, CTR, EXT, makeHead };
})();
