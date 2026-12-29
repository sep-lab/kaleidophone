// All shaders. One small ray tracer: an analytic room, a bentwood chair of capsules, clear bulbs on wires, one light per wire.
const GLASS = (() => {
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}`;

const NOISE = `
uint H1(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
float hc(ivec2 c,int s){return float(H1(uint(c.x)+H1(uint(c.y)+H1(uint(s)))))/4294967295.;}
vec2 hc2(ivec2 c,int s){return vec2(hc(c,s),hc(c,s+77));}
int im(int a,int b){return ((a%b)+b)%b;}
float vn(vec2 u,int per,int s){vec2 f=fract(u);ivec2 i=ivec2(floor(u));f=f*f*f*(f*(f*6.-15.)+10.);
 #define G(a,b) hc(ivec2(im(i.x+a,per),im(i.y+b,per)),s)
 return mix(mix(G(0,0),G(1,0),f.x),mix(G(0,1),G(1,1),f.x),f.y);}
float fbm(vec2 u,int per,int oct,int s){float a=.5,r=0.,n=0.;for(int i=0;i<oct;i++){r+=a*vn(u*float(per),per,s+i*13);n+=a;a*=.55;per*=2;}return r/n;}
vec2 wor(vec2 u,int per,int s){u*=float(per);ivec2 c=ivec2(floor(u));vec2 f=fract(u);float a=9.,b=9.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 g=c+ivec2(x,y);vec2 q=vec2(x,y)+hc2(ivec2(im(g.x,per),im(g.y,per)),s)-f;float d=dot(q,q);if(d<a){b=a;a=d;}else if(d<b)b=d;}return sqrt(vec2(a,b));}`;

// r height, g tone, b peeled, a crack / pits
const FS_PLASTER = `#version 300 es
precision highp float;precision highp int;uniform vec2 R;out vec4 o;${NOISE}
void main(){vec2 u=gl_FragCoord.xy/R;
 vec2 w=vec2(fbm(u,5,5,1),fbm(u,5,5,2))-.5;vec2 q=u+w*.10;
 float big=fbm(q,3,6,5),mid=fbm(u+w*.03,14,5,9),fin=fbm(u,90,4,21);
 float trowel=fbm(vec2(u.x*1.,u.y)+w*.05,22,3,31);
 float peel=smoothstep(.572,.580,fbm(u+w*.05+.31,11,6,41)*.62+big*.38+.05*(fin-.5)+.03*(mid-.5));
 vec2 v=wor(u+w*.12,5,51);float cm=smoothstep(.45,.62,fbm(u,4,3,61));
 float cr=(1.-smoothstep(.0,.022,v.y-v.x))*cm; vec2 v2=wor(u+w*.09+.5,13,71);cr=max(cr,(1.-smoothstep(.0,.03,v2.y-v2.x))*smoothstep(.6,.7,fbm(u+.2,5,3,81))*.7);
 vec2 pt=wor(u,60,91);float pit=(1.-smoothstep(.06,.16,pt.x))*step(.8,vn(u*60.,60,95));
 float h=big*1.1+mid*.55+trowel*.25+fin*.10-peel*.22-cr*.45-pit*.35;
 float tone=.55*big+.30*mid+.15*fin;
 o=vec4(h,tone,peel,clamp(cr+pit*.6,0.,1.));}`;

const FS_TRACE = (N, M, MISS) => `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
uniform vec2 R;uniform vec3 cp,cx,cy,cz;uniform float F,sy,ap,fd,H;uniform vec2 jit,ls;uniform int seed;
uniform vec4 L[${N}];uniform vec4 V[${N}];uniform vec4 CA[${M}],CB[${M}];uniform vec4 chair;uniform vec2 chr;uniform vec4 room;uniform float zb,zf;
uniform sampler2D plaster,title;uniform float titleK,wallK,haze,amb;
out vec4 o;
const vec3 WARM=vec3(1.,.63,.33);
uint st;float rnd(){st=st*747796405u+2891336453u;uint w=((st>>((st>>28)+4u))^st)*277803737u;w=(w>>22)^w;return float(w)/4294967295.;}
vec3 toC(vec3 p){p-=vec3(chair.x,0.,chair.y);return vec3(chr.x*p.x-chr.y*p.z,p.y,chr.y*p.x+chr.x*p.z);}
vec3 dC(vec3 p){return vec3(chr.x*p.x-chr.y*p.z,p.y,chr.y*p.x+chr.x*p.z);}
vec3 unC(vec3 p){return vec3(chr.x*p.x+chr.y*p.z,p.y,-chr.y*p.x+chr.x*p.z);}
const vec3 BC=vec3(0.,.56,.04);const float BR=.66;
// how much of a small round light at l the chair hides from p (both in chair space)
float occ(vec3 p,vec3 l,float rho){vec3 D=l-p;float A=dot(D,D);vec3 q=BC-p;float s0=clamp(dot(q,D)/A,0.,1.);if(length(q-D*s0)>BR)return 1.;
 float vis=1.;
 if((p.y-.462)*(l.y-.462)<0.){float s=(.462-p.y)/D.y;float d=length(p.xz+D.xz*s-vec2(0.,.0));if(s>.02&&s<.98){float w=rho*s+.002;vis*=1.-clamp((.2-d)/w*.5+.5,0.,1.);}}
 for(int i=0;i<${M};i++){vec3 a=CA[i].xyz,u=CB[i].xyz-a,w=p-a;float r=CA[i].w,B=dot(D,u),C=dot(u,u),Dd=dot(D,w),E=dot(u,w);
  float v=clamp((A*E-B*Dd)/max(A*C-B*B,1e-9),0.,1.),s=(B*v-Dd)/A;if(s<.015||s>.985)continue;
  float d=length(w+D*s-u*v),pw=rho*s+.0008;if(d>r+pw)continue;
  vis*=1.-.5*(clamp((d+r)/pw,-1.,1.)-clamp((d-r)/pw,-1.,1.));}
 return vis;}
float rod(vec3 p,vec3 D,float A,vec3 a,vec3 b,float r,float rho){vec3 u=b-a,w=p-a;float B=dot(D,u),C=dot(u,u),Dd=dot(D,w),E=dot(u,w);float v=clamp((A*E-B*Dd)/max(A*C-B*B,1e-9),0.,1.),s=(B*v-Dd)/A;if(s<.01||s>.99)return 1.;float d=length(w+D*s-u*v),pw=rho*s+.0006;return 1.-.5*(clamp((d+r)/pw,-1.,1.)-clamp((d-r)/pw,-1.,1.));}
vec3 axisOf(int k){return normalize(vec3(0.,H,L[k].z)-L[k].xyz);}
// what the other lamps, dark or lit, put in the way of the light that has no bulb
float lamps(vec3 p,vec3 l,float rho){vec3 D=l-p;float A=dot(D,D),v=1.;for(int k=0;k<${N};k++){if(k==${MISS})continue;vec3 c=L[k].xyz,a=axisOf(k);
 v*=rod(p,D,A,c+a*.08448,c+a*.14336,.0224,rho)*rod(p,D,A,c+a*.14336,vec3(0.,H,c.z),.0028,rho);
 vec3 q=c+a*.01024-p;float s=dot(q,D)/A;if(s>.01&&s<.99){float d=length(q-D*s)/.0512;float w=rho*s/.0512;v*=1.-(.13+.45*smoothstep(.72,.98,d))*(1.-smoothstep(1.-w*.5,1.+w*.5,d));}}
 return v;}
// a clear bulb never lights evenly: the glass gathers light in rings, and they swing with it
float rings(float c){float a=(c+.27)/.022,b=(c+.55)/.040,d=(c-.20)/.018,e=(c+.05)/.13;return 1.+.62*exp(-a*a)+.50*exp(-b*b)+.45*exp(-d*d)-.28*exp(-e*e);}
vec3 direct(vec3 p,vec3 n,vec3 rd,float gloss,float sp){vec3 pc=toC(p);float s=0.,g=0.;
 for(int k=0;k<${N};k++){float I=L[k].w;if(I<1e-4)continue;vec3 d=L[k].xyz-p;float r2=dot(d,d),r=sqrt(r2);vec3 l=d/r;float nl=dot(n,l);if(nl<=0.)continue;
  float c=dot(-l,axisOf(k));float e=I/(r2+.003)*(1.-.85*smoothstep(.80,.985,c))*rings(c)*exp(-(k==${MISS}?.14:.46)*r);
  if(e*nl<1e-4)continue;e*=occ(pc,toC(L[k].xyz),.015);if(k==${MISS})e*=mix(lamps(p,L[k].xyz,.015),1.,wallK*smoothstep(1.35,1.6,p.y)*step(zf-.08,p.z));s+=e*nl;
  if(sp>0.){vec3 h=normalize(l-rd);g+=e*pow(max(dot(n,h),0.),gloss)*nl;}}
 return vec3(s,g*sp,0.);}
float direct0(vec3 p,vec3 n){float s=0.;for(int k=0;k<${N};k++){vec3 d=L[k].xyz-p;float r2=dot(d,d),r=sqrt(r2);s+=L[k].w*max(dot(n,d),0.)/r/(r2+.12)*exp(-(k==${MISS}?.10:.42)*r);}return s;}
float roomT(vec3 ro,vec3 rd,out vec3 n){vec3 lo=vec3(room.x,0.,zb),hi=vec3(room.y,H,zf);vec3 t=(mix(lo,hi,step(0.,rd))-ro)/(rd+vec3(equal(rd,vec3(0)))*1e-9);
 if(t.x<t.y&&t.x<t.z){n=vec3(-sign(rd.x),0,0);return t.x;}if(t.y<t.z){n=vec3(0,-sign(rd.y),0);return t.y;}n=vec3(0,0,-sign(rd.z));return t.z;}
vec4 cap(vec3 ro,vec3 rd,vec3 a,vec3 b,float r){vec3 ba=b-a,oa=ro-a;float bb=dot(ba,ba),bd=dot(ba,rd),bo=dot(ba,oa),ro1=dot(rd,oa),oo=dot(oa,oa);
 float A=bb-bd*bd,B=bb*ro1-bo*bd,C=bb*oo-bo*bo-r*r*bb,h=B*B-A*C;if(h<0.)return vec4(-1);float t=(-B-sqrt(h))/A,y=bo+t*bd;
 if(y>0.&&y<bb)return vec4(t,(oa+rd*t-ba*y/bb)/r);vec3 oc=y<=0.?oa:ro-b;B=dot(rd,oc);C=dot(oc,oc)-r*r;h=B*B-C;if(h<0.)return vec4(-1);t=-B-sqrt(h);return vec4(t,(oc+rd*t)/r);}
vec4 pear(vec3 ro,vec3 rd,vec3 pa,vec3 pb,float ra,float rb){vec3 ba=pb-pa,oa=ro-pa,ob=ro-pb;float rr=ra-rb,m0=dot(ba,ba),m1=dot(ba,oa),m2=dot(ba,rd),m3=dot(rd,oa),m5=dot(oa,oa),m6=dot(ob,rd),m7=dot(ob,ob);
 float d2=m0-rr*rr,k2=d2-m2*m2,k1=d2*m3-m1*m2+m2*rr*ra,k0=d2*m5-m1*m1+m1*rr*ra*2.-m0*ra*ra,h=k1*k1-k0*k2;if(h<0.)return vec4(-1);
 float t=(-sqrt(h)-k1)/k2,y=m1-ra*rr+t*m2;if(y>0.&&y<d2)return vec4(t,normalize(d2*(oa+t*rd)-ba*y));
 float h1=m3*m3-m5+ra*ra,h2=m6*m6-m7+rb*rb;if(max(h1,h2)<0.)return vec4(-1);vec4 r=vec4(1e9);if(h1>0.){t=-m3-sqrt(h1);r=vec4(t,(oa+t*rd)/ra);}if(h2>0.){t=-m6-sqrt(h2);if(t<r.x)r=vec4(t,(ob+t*rd)/rb);}return r;}
float raySeg(vec3 ro,vec3 rd,vec3 a,vec3 b){vec3 u=b-a,w=ro-a;float B=dot(rd,u),C=dot(u,u),D=dot(rd,w),E=dot(u,w),v=clamp((E-B*D)/max(C-B*B,1e-9),0.,1.),s=B*v-D;return length(w+rd*s-u*v);}
float air(vec3 ro,vec3 rd,float T){float s=0.;for(int k=0;k<${N};k++){vec3 d=L[k].xyz-ro;float b=dot(d,rd),h=sqrt(max(dot(d,d)-b*b,1.6e-4));s+=L[k].w*V[k].w*(atan((T-b)/h)+atan(b/h))/h;}return s;}

vec3 paint(vec3 p,vec3 n0,float t,out vec3 n,out float wet,vec3 rd){
 vec2 uv;vec3 tu,tv;if(abs(n0.x)>.5){uv=p.zy;tu=vec3(0,0,1);tv=vec3(0,1,0);}else if(abs(n0.y)>.5){uv=p.xz;tu=vec3(1,0,0);tv=vec3(0,0,1);}else{uv=p.xy;tu=vec3(1,0,0);tv=vec3(0,1,0);}
 float sc=1./2.3;vec2 u=uv*sc+(abs(n0.x)>.5?vec2(.37*sign(n0.x),.1):abs(n0.y)>.5?vec2(.11,.23*n0.y):vec2(.5,.02));
 float lod=log2(max(t/F*2048.*sc/max(abs(dot(rd,n0)),.15),1.));vec4 q=textureLod(plaster,u,lod);float e=max(1.5/2048.,exp2(lod)/2048.);
 float hx=textureLod(plaster,u+vec2(e,0),lod).r-textureLod(plaster,u-vec2(e,0),lod).r,hy=textureLod(plaster,u+vec2(0,e),lod).r-textureLod(plaster,u-vec2(0,e),lod).r;
 vec4 q2=textureLod(plaster,u*.31+.4,max(lod-1.7,0.));wet=0.;float tone=q.g*.55+q2.g*.45;vec3 a;
 if(n0.y>.5){ // floor
  float pud=smoothstep(.485,.530,q2.r/1.95+.10*(q.r/1.9-.5)+.112+.05*exp(-p.x*p.x*2.));wet=pud;a=mix(vec3(.118,.116,.108),vec3(.052,.053,.049),pud)*(.5+tone);a*=1.-.6*q.a;n=normalize(n0-(tu*hx+tv*hy)/(2.*e)*sc*.010*(1.-pud*.93));return a;}
 float bump=.013;
 if(n0.y<-.5){a=vec3(.42,.38,.32)*(.45+tone);a=mix(a,vec3(.27,.24,.2)*(.6+tone),q.b);a*=1.-.7*q.a;
  float k=round((zf-0.)*0.);n=normalize(n0-(tu*hx+tv*hy)/(2.*e)*sc*bump);return a;}
 float line=1.22+.012*(q.r-1.);float low=1.-smoothstep(line-.004,line+.004,p.y);
 vec3 up=vec3(.60,.55,.46),dn=vec3(.17,.255,.225);a=mix(up,dn,low);a=mix(a,vec3(.12,.09,.07),(smoothstep(line-.004,line,p.y)-smoothstep(line+.022,line+.026,p.y))*.85);
 a*=.35+1.25*tone;
 a=mix(a,mix(vec3(.46,.40,.33),vec3(.50,.45,.37),low)*(.45+tone),q.b*.92);
 a*=1.-.75*q.a;a*=1.-.45*smoothstep(.45,0.,p.y)*(.4+q2.g);                                    // damp rising from the floor
 if(n0.z<-.5&&titleK>0.){vec2 g=vec2((p.x-room.z)/room.w+.5,(p.y-1.49)/(room.w*.5));if(g.x>0.&&g.x<1.&&g.y>0.&&g.y<1.){float m=textureLod(title,g,0.).r;m*=titleK*(.97-.22*smoothstep(.50,.64,q.g+.2*q.b)-(g.y<.52?.12:.35)*q.a);a=mix(a,vec3(.045,.03,.025),clamp(m,0.,1.));}}
 n=normalize(n0-(tu*hx+tv*hy)/(2.*e)*sc*bump);return a;}

vec3 metal(vec3 p,vec3 n,vec3 rd,vec3 c,float g){vec3 d=direct(p,n,rd,g,1.);return WARM*(c*d.x*.35+c*d.y*1.6);}

vec3 trace(vec3 ro,vec3 rd){vec3 col=vec3(0),thr=vec3(1);float spread=0.,far=0.;
 for(int b=0;b<2;b++){
  vec3 n0;float T=roomT(ro,rd,n0);int id=0,hk=-1;vec3 hn=n0;
  // chair
  vec3 oc=toC(ro),dc=dC(rd);{vec3 q=oc-BC;float B=dot(q,dc),C=dot(q,q)-BR*BR;if(B*B>C&&(B<0.||C<0.)){
    float s=(.468-oc.y)/dc.y;if(s>0.&&s<T&&length(oc.xz+dc.xz*s)<.2){T=s;id=1;hn=vec3(0,-sign(dc.y),0);hk=99;}
    for(int i=0;i<${M};i++){vec4 h=cap(oc,dc,CA[i].xyz,CB[i].xyz,CA[i].w);if(h.x>0.&&h.x<T){T=h.x;id=1;hn=h.yzw;hk=i;}}
    if(id==1)hn=unC(hn);}}
  // wires and sockets
  for(int k=0;k<${N};k++){vec3 c=L[k].xyz,a=axisOf(k),pv=vec3(0.,H,c.z);
   vec3 w0=c-ro;float s=dot(w0+a*.1152,rd);if(length(w0+a*.1152-rd*s)<.0896){vec4 h=cap(ro,rd,c+a*.09984,c+a*.13824,.02202);if(h.x>0.&&h.x<T){T=h.x;id=2;hn=h.yzw;hk=k;}h=cap(ro,rd,c+a*.09216,c+a*.09536,.02752);if(h.x>0.&&h.x<T){T=h.x;id=2;hn=h.yzw;hk=k;}h=cap(ro,rd,c+a*.15872,c+a*.17408,.00998);if(h.x>0.&&h.x<T){T=h.x;id=3;hn=h.yzw;hk=k;}}
   vec4 h=cap(ro,rd,c+a*.1664,pv,.0023);if(h.x>0.&&h.x<T){T=h.x;id=3;hn=h.yzw;hk=k;}
   h=cap(ro,rd,pv+vec3(0,-.004,0),pv+vec3(0,.02,0),.021);if(h.x>0.&&h.x<T){T=h.x;id=3;hn=h.yzw;hk=k;}}
  col+=thr*WARM*air(ro,rd,T)*haze;
  // clear glass and what glows in it
  for(int k=0;k<${N};k++){if(k==${MISS})continue;vec3 c=L[k].xyz,w0=c-ro;vec3 a=axisOf(k);vec3 m=w0+a*.03072;float s=dot(m,rd);if(s<-.1024||s-.1152>T||dot(m,m)-s*s>0.00918)continue;
   vec4 h=pear(ro,rd,c,c+a*.0768,.04992,.01856);if(h.x<=0.||h.x>T)continue;
   vec3 n=h.yzw,p=ro+rd*h.x;float ct=clamp(-dot(n,rd),0.,1.),fr=.04+.96*pow(1.-ct,5.);float up=dot(p-c,a);
   float psi=V[k].z;vec3 u=normalize(cross(a,vec3(0,0,1))),v=cross(a,u);vec3 e1=u*cos(psi)+v*sin(psi),e2=-u*sin(psi)+v*cos(psi);
   float px=.55*(h.x+far)/F+spread*h.x,rf=.00034,w=sqrt(rf*rf+px*px),e=0.,gl=0.,g2=0.,le=0.;vec3 pa=vec3(0);
   for(int j=0;j<9;j++){float ph=-2.35+float(j)*.5875;bool ev=(j&1)==0;float arch=cos(ph*.62);vec3 q=c+(e1*sin(ph)+e2*cos(ph))*(ev?.01434:.01869)+a*(ev?.01088+.016*arch:-.01024-.01792*arch);
    if(j>0){float d=raySeg(ro,rd,pa,q);e+=exp(-d*d/(w*w))*rf/w;gl+=exp(-d/(.0041+spread*h.x));g2=max(g2,exp(-d/(.01536+spread*h.x)));}
    if(j==0||j==8){float d=raySeg(ro,rd,q,c+a*.064+e1*(j==0?-.00384:.00384));le+=exp(-d*d/(w*w))*rf/w;}pa=q;}
   float B=V[k].x,cool=V[k].y;
   // the back of the glass shows the wire once more, small and upside down
   if(b==0&&h.x<1.3){vec3 pb=vec3(0);for(int j=0;j<9;j++){float ph=-2.35+float(j)*.5875;bool ev=(j&1)==0;vec3 q=c+(rd*.0384)-((e1*sin(ph)+e2*cos(ph))*.01664+a*(ev?.02304:-.02432))*.42+cross(rd,a)*.02176-a*.0128;if(j>0){float d=raySeg(ro,rd,pb,q);e+=.012*exp(-d*d/(w*w*1.6))*rf/w;}pb=q;}}
   float stem=raySeg(ro,rd,c+a*.04352,c+a*.0768);float st1=smoothstep(.00768,.00589,stem)*smoothstep(.00154,.00691,stem);
   vec3 fc=mix(vec3(1.,.12,.012),vec3(1.,.70,.36),cool);float rim=pow(1.-ct,2.6);
   vec3 em=fc*B*(e*12.+le*.6)+vec3(1.,.46,.13)*B*(gl*.27+g2*.52)+vec3(1.,.58,.25)*B*(.012+.55*rim*rim*rim+.13*rim+st1*.22);
   // the other lights in the glass
   vec3 r=reflect(rd,n);float sp=0.;for(int i=0;i<${N};i++){vec3 d=L[i].xyz-p;float dd=dot(d,d);if(i==k)continue;float q=max(1.-dot(r,d)/sqrt(dd),0.);sp+=L[i].w*exp(-q*2./(.00035+.00016/dd))/(1.+dd*.3);}
   vec3 r2=reflect(rd,-n);
   col+=thr*(em+WARM*sp*(fr*2.6+.09)*1.1+WARM*amb*fr*.10);
   thr*=mix(1.,.72,pow(1.-ct,2.))*(1.-fr)*(1.-.35*smoothstep(.04864,.07936,up))*vec3(.97,.965,.95);}
  vec3 p=ro+rd*T;
  if(id==1){float gr=.75+.5*texture(plaster,vec2(p.y*.9+p.x,p.x*4.+p.z*4.)).g;vec3 al=vec3(.085,.050,.032)*gr;vec3 n=hn;if(dot(n,rd)>0.)n=-n;vec3 d=direct(p+n*.004,n,rd,46.,.55);col+=thr*WARM*(al*(d.x+amb*.16*(.6+.4*n.y))+d.y*.20);break;}
  if(id==2){vec3 n=hn,a=axisOf(hk);float up=dot(p-L[hk].xyz,a);vec3 c=vec3(.085,.060,.045);float g=.10;
   if(up<.07488){c=hk==${MISS}?vec3(.010,.008,.007):vec3(.16,.10,.045);g=0.;}else if(up<.08192){c=vec3(.23,.145,.06)*(.65+.35*sin(up*3600.));g=.30;}
   float s=0.,q=0.;for(int k=0;k<${N};k++){vec3 d=L[k].xyz-p;float r2=dot(d,d),r=sqrt(r2);vec3 l=d/r;float x=L[k].w/(r2+(k==${MISS}?.16:.04));s+=x*(.12+.88*max(dot(n,l),0.));q+=x*pow(max(dot(n,normalize(l-rd)),0.),50.);}
   s=min(s,3.2);q=min(q,2.5);col+=thr*WARM*(c*(s*.55+amb*.012)+q*g);break;}
  if(id==3){float s=0.;for(int k=0;k<${N};k++){vec3 d=L[k].xyz-p;s+=L[k].w*(.35+.65*max(dot(hn,normalize(d)),0.))/(dot(d,d)+(k==${MISS}?.10:.035));}col+=thr*WARM*vec3(.060,.049,.039)*(min(s,9.)*.5+amb*.05);break;}
  vec3 n;float wet;vec3 al=paint(p,n0,T,n,wet,rd);
  vec3 d=direct(p+n0*.002,n,rd,n0.y>.5?90.:28.,n0.y>.5?0.:.05);
  // one bounce
  float ph=6.2831853*rnd(),r1=rnd(),sr=sqrt(r1);vec3 t1=normalize(abs(n0.y)>.5?cross(n0,vec3(1,0,0)):cross(n0,vec3(0,1,0))),t2=cross(n0,t1);vec3 g=normalize(t1*cos(ph)*sr+t2*sin(ph)*sr+n0*sqrt(1.-r1));
  vec3 m;float gt=roomT(p+n0*.002,g,m);vec3 gp=p+g*gt;float gi=direct0(gp,m)*(m.y>.5?.13:m.y<-.5?.34:gp.y<1.22?.22:.5);
  vec3 bc=mix(vec3(1.,.93,.82),vec3(.75,1.,.9),(m.y==0.&&gp.y<1.22)?1.:0.);
  float ao=1.;{vec3 q=min(abs(p-vec3(room.x,0.,zb)),abs(vec3(room.y,H,zf)-p))+vec3(greaterThan(abs(n0),vec3(.5)))*9.;ao=.55+.45*smoothstep(0.,.5,min(q.x,min(q.y,q.z)));}
  if(n0.y>.5){vec3 cq=toC(p);ao*=1.-.35*exp(-dot(cq.xz,cq.xz)/.05);}
  col+=thr*WARM*(al*(d.x+gi*bc*.40*ao+amb*.0022*ao)+d.y);
  if(n0.y>.5&&b==0){float ct=clamp(-dot(rd,n0),0.,1.),fr=.03+.97*pow(1.-ct,5.);
   float rough=mix(.075,.0030,wet);spread=mix(.05,.0035,wet);far=T;vec3 mn=normalize(n0+(n-n0)*mix(.8,.5,wet)+rough*vec3(rnd()+rnd()-1.,0.,rnd()+rnd()-1.));
   thr*=mix(fr*.55,min(1.,fr*1.5+.05),wet);ro=p+n0*.001;rd=reflect(rd,mn);if(rd.y<0.)rd.y=-rd.y;continue;}
  break;}
 return col;}
void main(){ivec2 ip=ivec2(gl_FragCoord.xy);st=uint(ip.x)*1973u+uint(ip.y)*9277u+uint(seed)*26699u;st=st*747796405u+2891336453u;st^=st>>15;rnd();rnd();
 vec2 q=(gl_FragCoord.xy+jit-.5*R)/F;q.y-=sy;vec3 d=cx*q.x+cy*q.y+cz;
 float a=6.2831853*rnd()+ls.x*2.39996323,r=sqrt((ls.x+rnd())/ls.y)*ap;vec3 off=(cx*cos(a)+cy*sin(a))*r;vec3 fp=cp+d*fd;vec3 ro=cp+off;
 vec3 c=trace(ro,normalize(fp-ro));if(any(isnan(c))||any(isinf(c)))c=vec3(0);o=vec4(min(c,vec3(90.)),1.);}`;

const VS_MOTE = (N) => `#version 300 es
precision highp float;in vec4 a;uniform vec2 R;uniform vec3 cp,cx,cy,cz;uniform float F,sy,ap,fd,tm;uniform vec4 L[${N}];out float b;out float sz;
void main(){float s=a.w*6.2831853;vec3 p=a.xyz+vec3(sin(tm*.31+s*3.)*.07+sin(tm*.13+s*7.)*.09,-mod(tm*.018*(.5+a.w)+a.w,.4)+.2+sin(tm*.4+s*5.)*.03,cos(tm*.27+s*11.)*.08);
 vec3 d=p-cp;float z=dot(d,cz);vec2 q=vec2(dot(d,cx),dot(d,cy))/max(z,1e-3);q.y+=sy;q=q*F/(.5*R);float e=0.;for(int k=0;k<${N};k++){vec3 w=L[k].xyz-p;float r2=dot(w,w);float c=dot(normalize(-w),normalize(d));e+=L[k].w/(r2+.02)*(.35+1.6*pow(max(-c,0.),6.));}
 float r=.00035+.00045*fract(a.w*37.);float px=max(r*F/max(z,.05),.45);float co=ap*abs(z-fd)/max(z,.05)*F/fd;sz=px+co;float A=(r*F/max(z,.05));b=z<.55?0.:e*A*A/(sz*sz)*smoothstep(.55,.9,z);gl_PointSize=clamp(2.*sz+2.,2.,90.);gl_Position=z<.12?vec4(9,9,9,1):vec4(q,0,1);}`;
const FS_MOTE = `#version 300 es
precision highp float;in float b;in float sz;uniform float k;out vec4 o;void main(){float d=length(gl_PointCoord-.5)*(2.*sz+2.);float m=exp(-d*d/(sz*sz)*1.7)*(1.-smoothstep(sz*1.1,sz*1.1+1.5,d));if(m<=0.)discard;o=vec4(vec3(1.,.62,.32)*b*k*m*min(1.,1.),0.);}`;

const VS_TRAIL = `#version 300 es
in vec4 a;in float w;out vec2 v;void main(){v=a.zw;gl_Position=vec4(a.xy,0,w);}`;
const FS_TRAIL = `#version 300 es
precision highp float;in vec2 v;uniform vec3 tint;out vec4 o;void main(){float s=v.x;float c=exp(-s*s*5.);o=vec4(tint*v.y*c,0);}`;

const FS_COPY = `#version 300 es
precision highp float;uniform sampler2D s;uniform vec2 R;uniform float k;out vec4 o;void main(){o=vec4(texture(s,gl_FragCoord.xy/R).rgb*k,1);}`;
const FS_THRESH = `#version 300 es
precision highp float;uniform sampler2D s;uniform vec2 R;out vec4 o;void main(){vec2 p=1./R;vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++)c+=min(texture(s,gl_FragCoord.xy*p+vec2(x,y)*p*.6).rgb,vec3(14.));o=vec4(c/9.,1);}`;
const FS_BLUR = `#version 300 es
precision highp float;uniform sampler2D s;uniform vec2 R,d;out vec4 o;void main(){vec3 c=vec3(0);float n=0.;for(int i=-12;i<=12;i++){float w=exp(-float(i*i)/50.);c+=w*texture(s,(gl_FragCoord.xy+d*float(i))/R).rgb;n+=w;}o=vec4(c/n,1);}`;
const FS_POST = `#version 300 es
precision highp float;precision highp int;uniform sampler2D s,b1,b2,b3;uniform vec2 R;uniform float ex,fr,gr,fade;out vec4 o;${NOISE}
vec3 lens(vec2 u){vec2 p=1./R;return texture(s,u).rgb*.52+(texture(s,u+vec2(p.x,0)).rgb+texture(s,u-vec2(p.x,0)).rgb+texture(s,u+vec2(0,p.y)).rgb+texture(s,u-vec2(0,p.y)).rgb)*.12;}
float g1(vec2 u,int s){vec2 f=fract(u);ivec2 i=ivec2(floor(u));f=f*f*(3.-2.*f);return mix(mix(hc(i,s),hc(i+ivec2(1,0),s),f.x),mix(hc(i+ivec2(0,1),s),hc(i+ivec2(1,1),s),f.x),f.y);}
void main(){vec2 u=gl_FragCoord.xy/R;float S=R.x/1080.;u+=vec2(sin(fr*.9)+sin(fr*.37),cos(fr*.7))*.22/1080.;
 vec3 c=lens(u),h1=texture(b1,u).rgb,h2=texture(b2,u).rgb,h3=texture(b3,u).rgb;
 // film: light goes through the emulsion, bounces off the base, comes back red
 vec3 hal=max(h1-.55*c,0.)*vec3(.34,.075,.014)+h2*vec3(.085,.022,.006);c=c*.96+hal+h3*vec3(.022,.018,.014)+h2*.012;
 c*=ex;vec2 q=(u-.5)*vec2(R.x/R.y,1.);c*=1.-.62*dot(q,q)*1.25;
 c*=vec3(.79,1.,1.56);
 float l=dot(c,vec3(.3,.55,.15));c=mix(c,l*vec3(.90,1.03,1.0),.50*(1.-smoothstep(.0,.30,l)));c=mix(c,vec3(l),smoothstep(1.2,9.,l)*.65);
 c=c*c/(c+.065);c=1.-exp(-c*1.30);c=pow(c,vec3(1./2.2));c=mix(c,c*c*(3.-2.*c),.75);
 c=c*vec3(.985,.975,.955)+vec3(.008,.011,.014);
 float Y=dot(c,vec3(.3,.59,.11));vec2 gp=gl_FragCoord.xy/S;int f=int(fr);float n=(g1(gp/1.35,f*3+1)-.5)*.75+(g1(gp/2.3,f*3+2)-.5)*.65;vec3 nc=vec3(g1(gp/1.7,f*3+901),g1(gp/1.7,f*3+902),g1(gp/1.7,f*3+903))-.5;
 c+=(n+nc*.30)*gr*(.35+1.25*sqrt(max(Y,0.))*(1.-Y*.75));o=vec4(clamp(c,0.,1.)*fade,1);}`;

return { VS, FS_PLASTER, FS_TRACE, VS_MOTE, FS_MOTE, VS_TRAIL, FS_TRAIL, FS_COPY, FS_THRESH, FS_BLUR, FS_POST };
})();
