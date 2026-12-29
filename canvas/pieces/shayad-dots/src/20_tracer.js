const TRACER = (() => {
// Ray tracer for balls: ellipsoids in a small BVH, one full-screen pass per look, added up in a half-float buffer. Units are the pixels of a 1080 x 1920 screen (uK of them to a real pixel), y down, z towards the viewer.
const VS = `#version 300 es
void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0.,1.);}`;
const COMMON = `#version 300 es
precision highp float;precision highp int;precision highp sampler2D;
float sat(float x){return clamp(x,0.,1.);}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
`;
const FS = COMMON + `
uniform sampler2D uS,uN,uPlane,uWord,uUI;uniform ivec4 uRoot;uniform vec2 uRes;uniform float uK,uF,uD,uFade,uVol,uSeed,uF2,uPitch,uHaze,uShB,uBubA,uErode,uErode2;uniform vec4 uPC,uPU,uPV;/* the bubble as a plate: centre+scale, axis+mode (0 lies on the chat, 1 thrown about, 2 on the other side), axis */uniform int uTwo;
uniform vec4 uLens;/* aperture1, focus z1, aperture2, focus dist2 */uniform vec4 uLamp;uniform vec4 uBub;/*cx cy hw hh*/uniform vec4 uBlob[6];/* ax ay bx by */uniform vec4 uBlobR[6];/* ra rb k on */uniform vec4 uWB;/* the word's bubble */uniform vec4 uWordBox;uniform float uBubR;uniform vec4 uRef;/* the chat in the pupil: centre x y, scale, bend */uniform vec4 uDot[3];uniform float uTop,uFloor;
out vec4 O;
const vec3 L=vec3(-.5019,-.6223,.6023);
uint st;float rnd(){st=st*747796405u+2891336453u;uint w=((st>>((st>>28u)+4u))^st)*277803737u;w=(w>>22u)^w;return float(w)/4294967296.;}
vec4 sp(int i,int k){return texelFetch(uS,ivec2((i&255)*4+k,i>>8),0);}
vec4 nd(int i,int k){return texelFetch(uN,ivec2((i&511)*2+k,i>>9),0);}
float isect(int i,vec3 ro,vec3 rd){vec4 a=sp(i,0),c=sp(i,2);vec3 o=ro-a.xyz;float r=a.w;
  if(c.z!=1.||c.w!=1.){vec2 ax=vec2(cos(c.y),sin(c.y));float u=1./c.z,w=1./c.w;float oa=dot(o.xy,ax),da=dot(rd.xy,ax);o=o*w;o.xy+=ax*oa*(u-w);vec3 d=rd*w;d.xy+=ax*da*(u-w);float dl=length(d);d/=dl;float b=dot(o,d);vec3 q=o-b*d;float h=r*r-dot(q,q);if(h<0.)return -1.;h=sqrt(h);float t=-b-h;if(t<.02)return -1.;return t/dl;}
  float b=dot(o,rd);vec3 q=o-b*rd;float h=r*r-dot(q,q);if(h<0.)return -1.;return -b-sqrt(h);}
int trace(vec3 ro,vec3 rd,int a,int e,int skip,inout float tm,bool any){vec3 iv=1./rd;int id=-1,i=a;
  for(int g=0;g<4000;g++){if(i>=e)break;vec4 lo=nd(i,0),hi=nd(i,1);vec3 t0=(lo.xyz-ro)*iv,t1=(hi.xyz-ro)*iv,mn=min(t0,t1),mx=max(t0,t1);float x=max(max(mn.x,mn.y),mn.z),y=min(min(mx.x,mx.y),mx.z);
    if(y<max(x,0.)||x>tm){i=int(lo.w);continue;}
    if(hi.w>=0.){int f=int(hi.w)>>2,n=(int(hi.w)&3)+1;for(int k=0;k<n;k++){int s=f+k;if(s==skip)continue;float t=isect(s,ro,rd);if(t>.02&&t<tm){tm=t;id=s;if(any)return id;}}i=int(lo.w);}else i++;}
  return id;}
vec3 normalAt(int i,vec3 p){vec4 a=sp(i,0),c=sp(i,2);vec3 o=p-a.xyz;if(c.z!=1.||c.w!=1.){vec2 ax=vec2(cos(c.y),sin(c.y));float u=1./(c.z*c.z),w=1./(c.w*c.w);float oa=dot(o.xy,ax);o*=w;o.xy+=ax*oa*(u-w);}return normalize(o);}
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
float fbm(vec3 p){return vn(p)*.5+vn(p*2.03+7.)*.27+vn(p*4.1+3.)*.15+vn(p*8.3)*.08;}
float crater(vec3 p){vec3 i=floor(p),f=fract(p);float d=0.;for(int a=-1;a<2;a++)for(int b=-1;b<2;b++)for(int c=-1;c<2;c++){vec3 g=vec3(a,b,c);float s=h3(i+g+11.);vec3 o=vec3(h3(i+g),h3(i+g+31.),h3(i+g+57.))*.7+.15;float r=.12+.36*s*s,q=length(g+o-f)/r;d+=q<1.3?(-smoothstep(1.,.25,q)*.9+.55*exp(-pow((q-1.02)*6.,2.)))*r:0.;}return d;}
float bumpf(int k,vec3 q){return k==1?crater(q*2.6)*.5+crater(q*6.1+4.)*.22+fbm(q*7.)*.16:k==0?fbm(q*9.)*.16+fbm(q*31.)*.05:fbm(q*5.)*.03;}
vec3 env(vec3 d){float up=-d.y;vec3 c=mix(vec3(.05,.04,.036),vec3(.21,.185,.165),smoothstep(-.4,1.,up));vec3 z=L,x=normalize(cross(vec3(0,1,0),z)),y=cross(z,x);float dz=dot(d,z);if(dz>0.){vec2 q=vec2(dot(d,x),dot(d,y))/dz;vec2 b=smoothstep(vec2(.5,.62),vec2(.4,.5),abs(q));c+=b.x*b.y*vec3(1.,.93,.83)*5.5;}
  c+=smoothstep(.9,.97,dot(d,normalize(vec3(.93,.1,-.2))))*vec3(1.,.5,.36)*1.1;return c;}
vec3 cosdir(vec3 n){float a=6.2831853*rnd(),z=2.*rnd()-1.,r=sqrt(1.-z*z);return normalize(n+vec3(r*cos(a),r*sin(a),z)*.999);}
vec3 alb(int k){return k==0?vec3(.60,.036,.018):k==1?vec3(.80,.715,.585):vec3(.014,.0125,.012);}
vec3 sky1(vec3 rd){float g=sat(dot(rd,normalize(vec3(-.35,-.5,-1.))));return vec3(.0105,.0085,.0078)+vec3(.085,.062,.049)*pow(g,26.);}
vec3 sky2(vec3 rd){float e=-rd.y;vec3 c=vec3(.014,.0105,.0095);c+=exp(-abs(e)*7.5)*vec3(.44,.170,.098)*uHaze;c+=vec3(.022,.016,.013)*sat(e*1.4)*uHaze;return c;}
vec3 lite(vec3 p,vec3 n,vec3 v,int id,int a,int e,bool two){
  vec4 c=sp(id,2),x=sp(id,3),s0=sp(id,0);float act=floor(x.x*.5)/63.,neu=x.x-2.*floor(x.x*.5);int k=neu>.5?1:int(c.x+.5);vec3 A=alb(k);float rough=k==2?.05:.3;vec3 gn=n;
  if(x.w>0.){vec4 q=sp(id,1);vec3 l=qrot(q,n)+c.x*3.1+fract(s0.w*.37)*0.;float b0=bumpf(k,l);vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),u=cross(n,t);float h=.012;float bx=bumpf(k,normalize(qrot(q,normalize(n+t*h)))+c.x*3.1),by=bumpf(k,normalize(qrot(q,normalize(n+u*h)))+c.x*3.1);n=normalize(n-(t*(bx-b0)+u*(by-b0))/h*x.w*.55);
    if(k==1)A*=mix(.70,1.08,smoothstep(.25,.7,fbm(l*2.2+9.)))*(1.+b0*.5);else if(k==0)A*=mix(.72,1.15,fbm(l*3.+2.));}
  vec3 neutral=mix(vec3(.36,.305,.255),vec3(.86,.775,.645),act);A=mix(A,neutral,neu);
  vec3 o=p+gn*.6,col=vec3(0);
  float ld=length(o);
  {vec3 l=normalize(L+(vec3(rnd(),rnd(),rnd())-.5)*.34);float nl=dot(n,l);if(nl>0.&&dot(gn,l)>0.){float tm=1e6;if(trace(o,l,a,e,id,tm,true)<0)col+=A*nl*vec3(1.32,1.24,1.12)*1.02;}}
  if(two&&uLamp.w>0.){vec3 q=uLamp.xyz+(vec3(rnd(),rnd(),rnd())-.5)*260.-o;float d=length(q);q/=d;float nl=dot(n,q);if(nl>0.&&dot(gn,q)>0.){float tm=d;if(trace(o,q,a,e,id,tm,true)<0)col+=A*nl*vec3(1.35,1.16,.95)*uLamp.w/(1.+d*d/1.9e6);
      vec3 hv=normalize(q+v);col+=pow(sat(dot(n,hv)),k==2?260.:40.)*(k==2?3.:.12)*uLamp.w/(1.+d*d/1.9e6);}}
  {vec3 d=cosdir(n);float tm=two?2600.:1400.;int h=trace(o,d,a,e,id,tm,false);if(h<0)col+=A*(two?sky2(d)*1.6+env(d)*uHaze*.35:env(d)*.85);else{vec3 hn=normalAt(h,o+d*tm);col+=A*alb(int(sp(h,2).x+.5))*(two?.34:.30+.55*sat(dot(hn,L)));}}
  float f=k==2?.062+.94*pow(1.-sat(dot(n,v)),4.):(.04+.96*pow(1.-sat(dot(n,v)),5.))*.55;
  {vec3 d=normalize(reflect(-v,n)+(vec3(rnd(),rnd(),rnd())-.5)*rough);if(dot(d,gn)<0.)d=reflect(d,gn);
    if(k==2){float tm=1e6;int h=trace(o,d,a,e,id,tm,false);if(h<0)col+=f*(two?env(d)*(.25+uHaze)+sky2(d):env(d))*1.15;else{vec3 hn=normalAt(h,o+d*tm);vec3 lp=two?normalize(uLamp.xyz-(o+d*tm)):L;col+=f*1.6*alb(int(sp(h,2).x+.5))*(.3+sat(dot(hn,lp)));}}
    else col+=f*env(d)*(two?.2+uHaze*.6:.6);}
  return mix(col,A*.94,x.y);}
float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
float cone(vec2 p,vec2 a,vec2 b,float r1,float r2){vec2 ba=b-a,pa=p-a;float l2=dot(ba,ba),rr=r1-r2;if(l2<rr*rr+4.)return min(length(pa)-r1,length(p-b)-r2);float a2=l2-rr*rr,il=1./l2,y=dot(pa,ba),z=y-l2;vec2 xv=pa*l2-ba*y;float x2=dot(xv,xv),y2=y*y*l2,z2=z*z*l2,k=sign(rr)*rr*rr*x2;if(sign(z)*a2*z2>k)return sqrt(x2+z2)*il-r2;if(sign(y)*a2*y2<k)return sqrt(x2+y2)*il-r1;return(sqrt(x2*a2*il)+y*rr)*il-r1;}
float boxD(vec2 p,vec4 b,float R){vec2 q=p-b.xy;float r=(q.x<0.&&q.y>0.)?R*.32:R;vec2 d=abs(q)-b.zw+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
float bubD(vec2 p){float s=boxD(p,uBub,uBubR);for(int i=0;i<6;i++)if(uBlobR[i].w>0.)s=smin(s,cone(p,uBlob[i].xy,uBlob[i].zw,uBlobR[i].x,uBlobR[i].y),uBlobR[i].z);return s;}
vec3 skin(vec2 p,float d,vec2 g,vec4 b){float rim=smoothstep(-15.,-.5,d);vec3 c=lin(vec3(.452,.402,.362))*mix(1.14,.86,sat((p.y-b.y+b.w)/(2.*b.w)));return c+rim*(max(dot(g,vec2(-.6,-.8)),0.)*vec3(.13,.118,.104)-max(dot(g,vec2(.6,.8)),0.)*vec3(.045));}
vec4 bubble(vec2 p){float d=bubD(p);if(d>1.)return vec4(0);vec2 g=vec2(bubD(p+vec2(1.5,0))-d,bubD(p+vec2(0,1.5))-d)/1.5;return vec4(skin(p,d,g,uBub),smoothstep(1.,-1.,d));}
vec4 wordBubble(vec2 p){float d=boxD(p,uWB,92.);if(d>1.)return vec4(0);vec2 g=vec2(boxD(p+vec2(1.5,0),uWB,92.)-d,boxD(p+vec2(0,1.5),uWB,92.)-d)/1.5;vec3 c=skin(p,d,g,uWB);
  vec2 w=(p-uWordBox.xy)/uWordBox.zw;if(all(greaterThan(w,vec2(0)))&&all(lessThan(w,vec2(1)))){vec2 s=texture(uWord,w).rg;c=mix(c,lin(vec3(.925,.885,.815)),smoothstep(.8,-.8,s.r+uErode));c=mix(c,lin(vec3(.80,.75,.68)),smoothstep(.8,-.8,s.g+uErode2));}return vec4(c,smoothstep(1.,-1.,d));}
vec3 chat(vec2 p){vec3 c=lin(texture(uPlane,p/uRes).rgb);c*=1.-.42*smoothstep(26.,-22.,bubD(p-vec2(9.,14.)));vec4 b=bubble(p);c=mix(c,b.rgb,b.a);
  for(int i=0;i<3;i++){vec2 d=(p-uDot[i].xy)/uDot[i].z;float q=dot(d,d);if(q<1.){vec3 n=vec3(d,sqrt(1.-q));int k=int(uDot[i].w+.5);c=alb(k)*(.30+.95*max(dot(n,L),0.))+(k==2?vec3(.55)*pow(sat(dot(n,normalize(L+vec3(0,0,1)))),60.):vec3(0));}}
  if(p.y<uTop||p.y>uFloor)c=lin(vec3(.115,.10,.091))*.80+c*.0;vec4 u=texture(uUI,p/uRes);return mix(c,lin(u.rgb/max(u.a,.001)),u.a);}
vec2 seen(vec3 o,vec3 n,int a,int e){float s=1.,ao=1.;if(e>a){vec3 l=normalize(L+(vec3(rnd(),rnd(),rnd())-.5)*.42);float t2=1e6;if(dot(l,n)>0.&&trace(o+n*.3,l,a,e,-1,t2,true)>=0)s=0.;vec3 d=cosdir(n);t2=260.;if(trace(o+n*.3,d,a,e,-1,t2,true)>=0)ao=0.;}return vec2(s,ao);}
vec4 plate(vec3 ro,vec3 rd,vec2 px,out float t,out vec3 p,out vec3 n){if(uPU.w<.5){t=-ro.z/rd.z;p=vec3(px,0);n=vec3(0,0,1);return bubble(px);}
  n=cross(uPU.xyz,uPV.xyz);float dn=dot(rd,n);t=dot(uPC.xyz-ro,n)/dn;p=ro+rd*t;if(t<20.||abs(dn)<.001){t=1e9;return vec4(0);}vec3 q=(p-uPC.xyz)/uPC.w;if(dn>0.)n=-n;return bubble(uBub.xy+vec2(dot(q,uPU.xyz),dot(q,uPV.xyz)));}
void main(){vec2 fc=vec2(gl_FragCoord.x*uK,uRes.y-gl_FragCoord.y*uK);uvec2 u=uvec2(gl_FragCoord.xy);st=u.x*1973u+u.y*9277u*7u+uint(uSeed)*26699u;st^=st>>13u;st*=1540483477u;rnd();rnd();
  vec2 j=vec2(rnd()+rnd()-1.,rnd()+rnd()-1.)*.72*uK,px=fc+j,c0=uRes*.5;vec3 col=vec3(0);bool two=uTwo==1;vec4 over=vec4(0);
  float la=6.2831853*rnd(),lr=sqrt(rnd());vec2 lens=vec2(cos(la),sin(la))*lr;
  if(!two){vec3 o0=vec3(c0,uF),d0=vec3(px-c0,-uF);vec3 fp=o0+d0*((uF-uLens.y)/uF);vec3 ro=o0+vec3(lens*uLens.x,0.),rd=normalize(fp-ro);int A=uRoot.x,E=uRoot.y;float tm=1e7;int id=E>A?trace(ro,rd,A,E,-1,tm,false):-1;float tp=(-uD-ro.z)/rd.z;
    if(uBubA>0.&&uPU.w<1.5){float t;vec3 p,n;vec4 b=plate(ro,rd,px,t,p,n);if(b.a>.002&&t<tm){vec2 s=seen(p,n,A,E);float k=uPU.w<.5?1.:clamp(dot(n,L)/.6023,.35,1.3);over=vec4(b.rgb*mix(1.,.24+.50*s.x*k+.26*s.y,uVol),b.a*uBubA);}}
    if(uWB.z>0.&&-ro.z/rd.z<tm){vec4 b=wordBubble(px);if(b.a>.002){vec2 s=seen(vec3(px,0),vec3(0,0,1),A,E);vec3 w=b.rgb*mix(1.,.24+.50*s.x+.26*s.y,uVol);float na=b.a+over.a*(1.-b.a);over=vec4((w*b.a+over.rgb*over.a*(1.-b.a))/na,na);}}
    if(over.a<.998){if(id>=0&&(tm<tp||uFade<.02)){vec4 x=sp(id,3);if(x.z>.5&&x.z<1.5)two=true;else{vec3 p=ro+rd*tm;col=lite(p,normalAt(id,p),-rd,id,A,E,false);if(x.z>1.9&&uRef.z>0.){col*=mix(1.,.30,sat(x.z-2.));vec2 q=(px-uRef.xy)/uRef.z;q*=1.+uRef.w*dot(q,q)/1.2e6;vec2 d=abs(q)-uRes*.5+100.;float m=smoothstep(1.2/uRef.z,-1.2/uRef.z,length(max(d,0.))+min(max(d.x,d.y),0.)-100.)*sat(x.z-2.);col=mix(col,chat(uRes*.5+q)+col*sat(uRef.w*3.),m);}}}
      else{vec3 p=ro+rd*tp;col=sky1(rd);if(uFade>0.){vec2 s=uVol>0.?seen(p,vec3(0,0,1),A,E):vec2(1);vec3 pc=lin(texture(uPlane,p.xy/uRes).rgb)*mix(1.,.24+.50*s.x+.26*s.y,uVol);if(uShB>0.&&uBubA>0.)pc*=1.-uShB*uBubA*.42*smoothstep(26.,-22.,bubD(px-vec2(9.,14.)));if(uWB.z>0.)pc*=1.-.42*smoothstep(26.,-22.,boxD(px-vec2(9.,14.),uWB,92.));col=mix(col,pc,uFade);}}}}
  if(two){vec2 q=px-c0;float cp=cos(uPitch),sn=sin(uPitch);vec3 f=vec3(0.,sn,-cp),dn=vec3(0.,cp,sn);vec3 d0=vec3(q.x,0,0)+dn*q.y+f*uF2;vec3 fp=d0*(uLens.w/uF2);vec3 ro=vec3(lens.x*uLens.z,0,0)+dn*lens.y*uLens.z,rd=normalize(fp-ro);int A=uRoot.z,E=uRoot.w;float tm=1e7;int id=E>A?trace(ro,rd,A,E,-1,tm,false):-1;vec3 sk=sky2(rd);vec4 ov=vec4(0);
    if(uBubA>0.&&uPU.w>1.5){float t;vec3 p,n;vec4 b=plate(ro,rd,px,t,p,n);if(b.a>.002&&t<tm){vec2 s=seen(p,n,A,E);float dl=length(uLamp.xyz-p);ov=vec4(mix(b.rgb*(.42+.55*s.x+.22*s.y+uLamp.w*.55/(1.+dl*dl/1.9e6)),sk,1.-exp(-pow(t/7800.,2.2))),b.a*uBubA);}}
    if(ov.a<.998){if(id>=0){vec3 p=ro+rd*tm;col=lite(p,normalAt(id,p),-rd,id,A,E,true);col=mix(col,sk,1.-exp(-pow(tm/7800.,2.2)));}else col=sk;}
    col=mix(col,ov.rgb,ov.a);}
  col=mix(col,over.rgb,over.a);
  O=vec4(min(col,vec3(12.)),1.);}`;
const BLUR = COMMON + `uniform sampler2D uT;uniform vec2 uDir,uSz;out vec4 O;void main(){vec2 p=gl_FragCoord.xy/uSz;vec3 a=vec3(0);float w=0.;for(int i=-14;i<=14;i++){float g=exp(-float(i*i)/72.);vec4 x=texture(uT,p+uDir*float(i));a+=min(x.rgb/max(x.a,.001),vec3(3.))*g;w+=g;}O=vec4(a/w,1.);}`;
const POST = COMMON + `uniform sampler2D uT,uB,uUI,uDust;uniform vec2 uRes;uniform float uK,uTime,uTop,uFloor,uGrain,uSheen;out vec4 O;
float h(vec2 p,float s){uvec3 q=uvec3(uint(p.x)+4096u,uint(p.y)+4096u,uint(s));q=q*1664525u+1013904223u;q.x+=q.y*q.z;q.y+=q.z*q.x;q.z+=q.x*q.y;q^=q>>16u;q.x+=q.y*q.z;q.y+=q.z*q.x;q.z+=q.x*q.y;return float(q.x)/4294967296.;}
vec3 tone(vec3 x){vec3 k=.62+.38*(1.-exp(-(max(x,.62)-.62)/.5));return mix(x,k,step(.62,x));}
float gn(vec2 p,float s){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i,s),h(i+vec2(1,0),s),f.x),mix(h(i+vec2(0,1),s),h(i+vec2(1,1),s),f.x),f.y);}
void main(){vec2 p=vec2(gl_FragCoord.x*uK,uRes.y-gl_FragCoord.y*uK),uv=gl_FragCoord.xy*uK/uRes;vec3 c=texture(uT,uv).rgb;c/=max(texture(uT,uv).a,1.);vec3 b=texture(uB,uv).rgb;
  vec2 o=1.1*uK/uRes;vec4 n=texture(uT,uv+vec2(o.x,0))+texture(uT,uv-vec2(o.x,0))+texture(uT,uv+vec2(0,o.y))+texture(uT,uv-vec2(0,o.y));c=mix(c,n.rgb/max(n.a,1.),.18);
  c+=max(b-.25,0.)*vec3(.085,.03,.016);
  float strip=max(smoothstep(uTop+.7,uTop-.7,p.y),smoothstep(uFloor-.7,uFloor+.7,p.y));
  float us=p.y<uRes.y*.5?p.y-uTop:uFloor-p.y;c*=1.-.35*exp(-max(us,0.)/26.)*(1.-strip);
  vec3 fr=b*.40/(1.+b*1.1)+lin(vec3(.115,.10,.091))*.80;c=mix(c,fr,strip);c+=(smoothstep(1.6,.4,abs(p.y-uTop))+smoothstep(1.6,.4,abs(p.y-uFloor)))*vec3(.022,.019,.017);
  c=tone(c);vec4 ui=texture(uUI,vec2(uv.x,1.-uv.y));c=mix(c,lin(ui.rgb/max(ui.a,.001)),ui.a);
  vec2 q=(p-uRes*.5)/uRes.y;float gl=smoothstep(.10,.0,abs(dot(q,normalize(vec2(1.,.62)))+.22))*.5+smoothstep(.03,.0,abs(dot(q,normalize(vec2(1.,.62)))+.045))*.35;c+=gl*uSheen*vec3(.020,.0185,.017);
  vec4 du=texture(uDust,vec2(uv.x,1.-uv.y));c+=du.r*vec3(.055,.05,.045)*uSheen;
  c*=1.-.34*pow(length(q*vec2(1.15,.92))*1.35,2.6);
  c=pow(max(c,0.),vec3(1./2.2));float l=dot(c,vec3(.3,.6,.1));float g=(gn(p/1.55,uTime)+gn(p/2.6+91.,uTime+7.)*.6+h(p,uTime+3.)*.5)/2.1-.5;c+=g*uGrain*(.55+.9*sqrt(l)*(1.-l*.72));c=mix(c,c*vec3(1.012,1.,.975)+vec3(.006,.003,.0),1.);
  O=vec4(c,1);}`;
function tracer(cv, W, H, PW, PH) { // W x H: the screen it is written for. PW x PH: the picture
  const g = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false, alpha: false }); g.getExtension('EXT_color_buffer_float'); g.getExtension('EXT_color_buffer_half_float'); g.getExtension('OES_texture_float_linear');
  const prog = (fs) => { const p = g.createProgram(); for (const [t, s] of [[g.VERTEX_SHADER, VS], [g.FRAGMENT_SHADER, fs]]) { const h = g.createShader(t); g.shaderSource(h, s); g.compileShader(h); if (!g.getShaderParameter(h, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(h)); g.attachShader(p, h); } g.linkProgram(p); if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i++) { const n = g.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = g.getUniformLocation(p, n); } return { p, u }; };
  const P = prog(FS), B = prog(BLUR), Q = prog(POST), va = g.createVertexArray(); g.bindVertexArray(va);
  const tex = (f = g.LINEAR) => { const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); for (const [a, b] of [[g.TEXTURE_MIN_FILTER, f], [g.TEXTURE_MAG_FILTER, f], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); return t; };
  const target = (w, h) => { const t = tex(); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA16F, w, h, 0, g.RGBA, g.HALF_FLOAT, null); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); return { t, f, w, h }; };
  const K = 6, acc = target(PW, PH), b1 = target(Math.ceil(PW / K), Math.ceil(PH / K)), b2 = target(b1.w, b1.h);
  const SM = 6144, tS = tex(g.NEAREST); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, 1024, SM / 256, 0, g.RGBA, g.FLOAT, null); const tN = tex(g.NEAREST); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA32F, 1024, 24, 0, g.RGBA, g.FLOAT, null);
  const dS = new Float32Array(SM * 16), dN = new Float32Array(24 * 512 * 8), tPlane = tex(), tUI = tex(), tW = tex(), tDust = tex();
  // list: Float32Array, 16 numbers a ball (x y z r | quaternion | kind angle along across | neutral flat portal bump)
  let nn = 0, ns = 0; const idx = new Int32Array(SM), R = new Float32Array(SM);
  function tree(l, n) { const start = nn; if (!n) return [nn, nn]; for (let i = 0; i < n; i++) { idx[i] = i; R[i] = l[i * 16 + 3] * Math.max(l[i * 16 + 10], l[i * 16 + 11]) + 0.5; }
    const rec = (a, b) => { const me = nn++; let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9, u0 = 1e9, v0 = 1e9, w0 = 1e9, u1 = -1e9, v1 = -1e9, w1 = -1e9;
      for (let q = a; q < b; q++) { const i = idx[q], o = i * 16, x = l[o], y = l[o + 1], z = l[o + 2], r = R[i]; if (x - r < x0) x0 = x - r; if (y - r < y0) y0 = y - r; if (z - r < z0) z0 = z - r; if (x + r > x1) x1 = x + r; if (y + r > y1) y1 = y + r; if (z + r > z1) z1 = z + r; if (x < u0) u0 = x; if (x > u1) u1 = x; if (y < v0) v0 = y; if (y > v1) v1 = y; if (z < w0) w0 = z; if (z > w1) w1 = z; }
      const o = me * 8; dN[o] = x0; dN[o + 1] = y0; dN[o + 2] = z0; dN[o + 4] = x1; dN[o + 5] = y1; dN[o + 6] = z1;
      if (b - a <= 3) { dN[o + 7] = (ns << 2) | (b - a - 1); for (let q = a; q < b; q++) { const s = idx[q] * 16, d = ns++ * 16; for (let k = 0; k < 16; k++) dS[d + k] = l[s + k]; } }
      else { dN[o + 7] = -1; const ex = u1 - u0, ey = v1 - v0, ez = w1 - w0, ax = ex >= ey && ex >= ez ? 0 : ey >= ez ? 1 : 2, mid = ax === 0 ? (u0 + u1) / 2 : ax === 1 ? (v0 + v1) / 2 : (w0 + w1) / 2; let i = a, j = b - 1; while (i <= j) { if (l[idx[i] * 16 + ax] < mid) i++; else { const t = idx[i]; idx[i] = idx[j]; idx[j--] = t; } } if (i === a || i === b) i = (a + b) >> 1; rec(a, i); rec(i, b); }
      dN[o + 3] = nn; };
    rec(0, n); return [start, nn]; }
  const bind = (u, t, k) => { g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, t); g.uniform1i(u, k); }, up = (t, c) => { g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, c); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); };
  return { g, plane: (c) => up(tPlane, c), ui: (c) => up(tUI, c), dust: (c) => up(tDust, c), word: (d, w, h) => { g.bindTexture(g.TEXTURE_2D, tW); g.texImage2D(g.TEXTURE_2D, 0, g.RG16F, w, h, 0, g.RG, g.FLOAT, d); },
    begin() { g.bindFramebuffer(g.FRAMEBUFFER, acc.f); g.viewport(0, 0, PW, PH); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); },
    pass(s, seed) { nn = 0; ns = 0; const a = tree(s.l1, s.n1), b = tree(s.l2, s.n2), u = P.u; g.useProgram(P.p);
      g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tS); if (ns) g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 1024, Math.ceil(ns / 256), g.RGBA, g.FLOAT, dS); g.uniform1i(u.uS, 0); g.activeTexture(g.TEXTURE1); g.bindTexture(g.TEXTURE_2D, tN); if (nn) g.texSubImage2D(g.TEXTURE_2D, 0, 0, 0, 1024, Math.ceil(nn / 512), g.RGBA, g.FLOAT, dN); g.uniform1i(u.uN, 1); bind(u.uPlane, tPlane, 2); bind(u.uWord, tW, 3); bind(u.uUI, tUI, 4); g.uniform4fv(u.uWB, s.wb); g.uniform4fv(u.uRef, s.ref); g.uniform4fv(u.uDot, s.dot);
      g.uniform4i(u.uRoot, a[0], a[1], b[0], b[1]); g.uniform2f(u.uRes, W, H); g.uniform1f(u.uK, W / PW); for (const k of ['uF', 'uD', 'uFade', 'uVol', 'uF2', 'uPitch', 'uHaze', 'uShB', 'uBubA', 'uErode', 'uErode2', 'uBubR', 'uTop', 'uFloor']) g.uniform1f(u[k], s[k]); g.uniform1f(u.uSeed, seed); g.uniform1i(u.uTwo, s.two ? 1 : 0); g.uniform4fv(u.uLens, s.lens); g.uniform4fv(u.uLamp, s.lamp); g.uniform4fv(u.uBub, s.bub); g.uniform4fv(u.uBlob, s.blob); g.uniform4fv(u.uBlobR, s.blobR); g.uniform4fv(u.uWordBox, s.wordBox); g.uniform4fv(u.uPC, s.pc); g.uniform4fv(u.uPU, s.pu); g.uniform4fv(u.uPV, s.pv);
      g.bindFramebuffer(g.FRAMEBUFFER, acc.f); g.viewport(0, 0, PW, PH); g.enable(g.BLEND); g.blendFunc(g.ONE, g.ONE); g.drawArrays(g.TRIANGLES, 0, 3); g.disable(g.BLEND); g.finish(); },
    end(o) { g.useProgram(B.p); g.uniform2f(B.u.uSz, b1.w, b1.h); g.viewport(0, 0, b1.w, b1.h); g.bindFramebuffer(g.FRAMEBUFFER, b1.f); bind(B.u.uT, acc.t, 0); g.uniform2f(B.u.uDir, 1.6 / b1.w, 0);
      g.drawArrays(g.TRIANGLES, 0, 3);
      g.bindFramebuffer(g.FRAMEBUFFER, b2.f); bind(B.u.uT, b1.t, 0); g.uniform2f(B.u.uDir, 0, 1.6 / b1.h); g.drawArrays(g.TRIANGLES, 0, 3);
      g.useProgram(Q.p); g.bindFramebuffer(g.FRAMEBUFFER, null); g.viewport(0, 0, PW, PH); bind(Q.u.uT, acc.t, 0); bind(Q.u.uB, b2.t, 1); bind(Q.u.uUI, tUI, 2); bind(Q.u.uDust, tDust, 3); g.uniform2f(Q.u.uRes, W, H); g.uniform1f(Q.u.uK, W / PW); for (const k of ['uTime', 'uTop', 'uFloor', 'uGrain', 'uSheen']) g.uniform1f(Q.u[k], o[k]); g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } };
}
return { tracer };
})();
