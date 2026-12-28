const LOOM = (() => {
// A small offline renderer: every knot is real yarn geometry (plies and fibres), many samples a frame give soft shadows, sky light, lens blur, motion blur.
const YV=`#version 300 es
precision highp float;precision highp int;
layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;layout(location=2)in vec4 a2;layout(location=3)in vec4 a3;layout(location=4)in vec4 a4;layout(location=5)in vec4 a5;
uniform mat4 uVP,uS0,uS1;uniform vec3 uCam;uniform float uPx,uW,uOrtho;uniform int uF,uSeg,uPl,uSd,uSc;
out vec3 vC,vN,vT,vP;out vec3 vX;
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return(w>>22u)^w;}
float rnd(inout uint s){s=pcg(s);return float(s)*2.3283064e-10;}
vec3 bez(float s){float u=1.-s;return a0.xyz*u*u*u+a1.xyz*3.*u*u*s+a2.xyz*3.*u*s*s+a3.xyz*s*s*s;}
vec3 bzt(float s){float u=1.-s;return(a1.xyz-a0.xyz)*u*u+(a2.xyz-a1.xyz)*2.*u*s+(a3.xyz-a2.xyz)*s*s;}
void frame(float s,out vec3 c,out vec3 t,out vec3 n,out vec3 b){c=bez(s);t=normalize(bzt(s)+vec3(1e-5));b=normalize(a5.xyz-t*dot(a5.xyz,t)+vec3(1e-5));n=cross(t,b);}
float ply,pa;float phi,rho,s0,s1,stray;vec3 sd;float wob;
vec3 fib(float k,out vec3 nn){float s=mix(s0,s1,k);vec3 c,t,n,b;frame(s,c,t,n,b);float r=a0.w,th=a1.w+a3.w*s+6.2832*ply/float(uPl),ps=phi-1.7*a3.w*s;
  vec3 pd=cos(th)*n+sin(th)*b,fd=cos(ps)*n+sin(ps)*b;float w=wob*sin(s*9.+phi*3.);nn=normalize(pd*.6+fd*.8);
  vec3 p=c+r*(.49*pd+(.54*rho+.05*w)*fd);if(uSeg>8){float cr=.055*r*(.4+rho*.6);p+=cr*(n*sin(s*27.+phi*5.)+b*cos(s*23.+phi*7.));}nn=normalize(nn);pa=smoothstep(-.75,.45,dot(fd,pd));if(stray>0.){float q=k*k;p+=r*stray*(sd*q+nn*(k*.55));}return p;}
void main(){int id=gl_VertexID,fv=uF*(uSeg+1)*2;uint sdv=uint(a2.w);vec3 pos;float fuzz=a4.w;vX=vec3(0.);
  if(id<fv){int f=id/((uSeg+1)*2),k=id-f*(uSeg+1)*2;uint s=pcg(sdv*131u+uint(f)*7919u+17u);ply=float(f%uPl);phi=rnd(s)*6.2832;rho=.86+.22*rnd(s);wob=rnd(s)*2.-1.;float h=rnd(s);s0=0.;s1=1.;stray=0.;
    if(h<fuzz){float c=rnd(s);float l=.22+.3*rnd(s);s0=c*(1.-l);s1=s0+l;if(rnd(s)<.5){float q=s0;s0=s1;s1=q;}stray=.35+1.25*rnd(s)*rnd(s);sd=vec3(rnd(s),rnd(s),rnd(s))*2.-1.;}
    else if(h<fuzz+.3){float l=.35+.4*rnd(s);s0=rnd(s)*(1.-l);s1=s0+l;}
    float kk=float(k>>1)/float(uSeg);vec3 n0,n1;vec3 p=fib(kk,n0),p2=fib(kk+.02,n1);vec3 t=normalize(p2-p);vec3 v=uOrtho>.5?uCam:normalize(uCam-p);vec3 sidev=normalize(cross(t,v)+vec3(1e-5));
    float d=length(uCam-p);float w=uW*(.6+.8*rnd(s));if(uOrtho<.5)w=max(w,.75*d/uPx);if(stray>0.)w*=mix(.9,.45,kk);float u=float(k&1)*2.-1.;pos=p+sidev*u*w*.5;vN=normalize(n0+sidev*u*.45);vT=t;
    float hh=rnd(s);vC=a4.rgb*(.66+.62*hh);float wn=rnd(s);if(wn<.20){float gy=dot(vC,vec3(.35,.5,.15));vC=mix(vC,vec3(gy*1.25+.035,gy*1.08+.026,gy*.85+.016),.30+.35*rnd(s));}else if(wn>.93)vC*=.45;vX=vec3(u,stray>0.?1.:0.,0.);
  }else{id-=fv;int rg=(uSc+1)*uSd,pl=id/rg;id-=pl*rg;int j=id/uSd,m=id-j*uSd;float s=float(j)/float(uSc);vec3 c,t,n,b;frame(s,c,t,n,b);float r=a0.w,th=a1.w+a3.w*s+6.2832*float(pl)/float(uPl),al=6.2832*float(m)/float(uSd);
    vec3 pd=cos(th)*n+sin(th)*b,fd=cos(al)*n+sin(al)*b;pos=c+r*(.49*pd+.50*fd);pa=smoothstep(-.75,.45,dot(fd,pd));vN=normalize(pd*.45+fd);vT=t;vC=a4.rgb*.86;vX=vec3(al-1.7*th,2.,s);}
  float ao=id<0||id>=0?mix(.5,1.,pa):1.;if(a5.w>.5){vec3 N=normalize(cross(a3.xyz-a0.xyz,a5.xyz));float a=dot(pos-(a0.xyz+a3.xyz)*.5,N)/a0.w;ao*=mix(.12,1.,smoothstep(-.35,1.95,a));}
  vP=pos;vC*=1.;vN=normalize(vN);gl_Position=uVP*vec4(pos,1.);vX.z=ao;}`;
const LIGHT=`
uniform highp sampler2DShadow uM0,uM1;uniform vec3 uL0,uL1,uKey,uSky,uAmb;uniform float uB0,uB1;uniform vec4 uFog;uniform vec3 uHaze;
float shd(highp sampler2DShadow m,mat4 M,vec3 p,float b){vec3 q=(M*vec4(p,1.)).xyz*.5+.5;if(any(lessThan(q,vec3(0.002)))||any(greaterThan(q,vec3(.998))))return 1.;return texture(m,vec3(q.xy,q.z-b));}`;
const YF=`#version 300 es
precision highp float;in vec3 vC,vN,vT,vP;in vec3 vX;uniform mat4 uS0,uS1;uniform vec3 uCam;uniform int uShadow;out vec4 o;${LIGHT}
void main(){if(uShadow==1){o=vec4(1.);return;}vec3 n=normalize(vN),t=normalize(vT),v=normalize(uCam-vP);vec3 al=vC;bool core=vX.y>1.5;if(core){al*=.80+.28*sin(vX.x*9.);}
  vec3 p=vP+n*.05;float s0=shd(uM0,uS0,p,uB0),s1=shd(uM1,uS1,p,uB1);float nl=dot(n,uL0),d=clamp((nl+.22)/1.22,0.,1.);float kk=sqrt(max(0.,1.-pow(dot(t,uL0),2.)));d*=mix(1.,kk,.4);
  float d1=clamp(dot(n,uL1)*.85+.25,0.,1.);vec3 h=normalize(uL0+v);float sp=pow(sqrt(max(0.,1.-pow(dot(t,h),2.))),22.)*.016;float back=pow(max(dot(-v,uL0),0.),2.)*(vX.y>.5&&vX.y<1.5?.9:.18);
  vec3 c=al*(uKey*(d*s0+back*s0)*mix(.55,1.,vX.z)+uSky*d1*s1*vX.z+uAmb*vX.z)+uKey*sp*s0*vX.z;
  float f=1.-exp(-max(0.,length(uCam-vP)-uFog.y)*uFog.x);o=vec4(mix(c,uHaze,f),1.);}`;
const SV=`#version 300 es
precision highp float;layout(location=0)in vec3 p;layout(location=1)in vec3 n;layout(location=2)in vec2 uv;uniform mat4 uVP,uM;uniform vec3 uSz;uniform float uTp;out vec3 vP,vN,vL;out vec2 vU;void main(){vec3 l=p*uSz;l.xz*=mix(1.-uTp,1.,p.y+.5);vec4 q=uM*vec4(l,1.);vP=q.xyz;vN=mat3(uM)*n;vL=p*uSz;vU=uv;gl_Position=uVP*q;}`;
const NOISE=`
float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*ns(p);p=p*2.03+7.1;a*=.5;}return s;}`;
const SF=`#version 300 es
precision highp float;in vec3 vP,vN,vL;in vec2 vU;uniform mat4 uS0,uS1;uniform vec3 uCam,uSz;uniform int uShadow,uMat;uniform sampler2D uTag;out vec4 o;${LIGHT}${NOISE}
void main(){if(uShadow==1){o=vec4(1.);return;}vec3 n=normalize(vN),v=normalize(uCam-vP),al;float gl=.04,ro=20.;
  if(uMat==0){vec2 q=uSz.y>uSz.x?vL.xy:vL.yx;q+=vL.z*.7;float g=fbm(vec2(q.x*2.2+fbm(q*vec2(.5,.05))*2.,q.y*.10));float f=fbm(vec2(q.x*14.,q.y*.5));al=mix(vec3(.10,.050,.022),vec3(.30,.17,.085),g)*(.65+.6*f);gl=.05;}
  else if(uMat==1){float s=fbm(vec2(vL.x*30.+vL.z*22.,vL.y*.9)),r=fbm(vL.xy*1.3+vL.z*2.),rust=smoothstep(.56,.78,r)*smoothstep(-.2,.5,vL.y/uSz.y+.3);al=mix(vec3(.040,.038,.037)*(.5+1.1*s),vec3(.075,.040,.022),rust*.7);float ed=uSz.x<.5?smoothstep(.42,.5,abs(vL.z/uSz.z))+smoothstep(-.44,-.5,vL.y/uSz.y):0.;al+=vec3(.10,.095,.085)*ed*s;n=normalize(n+vec3(s-.5,0.,(s-.5)*.6)*.25);gl=.50*(1.-rust*.8)*(.4+s);ro=26.;}
  else{al=texture(uTag,vU).rgb;gl=.0;}
  vec3 p=vP+n*.08;float s0=shd(uM0,uS0,p,uB0*1.5),s1=shd(uM1,uS1,p,uB1*1.5),d=clamp((dot(n,uL0)+.05)/1.05,0.,1.),d1=clamp(dot(n,uL1)*.85+.2,0.,1.);vec3 h=normalize(uL0+v);
  vec3 c=al*(uKey*d*s0+uSky*d1*s1+uAmb)+uKey*gl*pow(max(dot(n,h),0.),ro)*s0+uSky*gl*.35*s1*pow(1.-abs(dot(n,v)),2.);
  float f=1.-exp(-max(0.,length(uCam-vP)-uFog.y)*uFog.x);o=vec4(mix(c,uHaze,f),1.);}`;
const QV=`#version 300 es
out vec2 u;void main(){u=vec2(gl_VertexID&1,gl_VertexID>>1)*2.;gl_Position=vec4(u*2.-1.,.99999,1.);}`;
const BF=`#version 300 es
precision highp float;in vec2 u;uniform mat3 uR;uniform vec2 uT;uniform vec3 uCam,uHaze;uniform vec4 uFog;uniform vec4 uWall;out vec4 o;${NOISE}
void main(){vec2 q=u*2.-1.;vec3 d=normalize(uR*vec3(q*uT,-1.));vec3 L=normalize(vec3(-.34,.93,.10));float gw=pow(max(dot(d,L),0.),5.);vec3 sky=mix(vec3(.075,.095,.135),vec3(.014,.022,.042),smoothstep(.0,.45,d.z));sky=mix(sky,uHaze,exp(-max(d.z,0.)*7.)*(.30+.70*gw));sky+=uHaze*vec3(1.,.8,.55)*gw*.55;sky*=.85+.3*fbm(d.xz*vec2(3.,5.)+4.);vec3 c=sky;
  if(d.z<-1e-4){float t=(-uWall.x-uCam.z)/d.z;vec3 p=uCam+d*t;vec2 w=p.xy;float a=fbm(w*.035),b=fbm(w*.31+3.),g=fbm(w*2.1);vec3 al=mix(vec3(.105,.125,.135),vec3(.20,.205,.195),a)*(.75+.35*b+.2*g);float cr=smoothstep(.012,.0,abs(fbm(w*.05+9.)-.5));al*=1.-.35*cr*b;
    float li=.30+1.0*exp(-pow(length((w-vec2(-60.,uWall.y+45.))/vec2(75.,95.)),2.));float sh=smoothstep(66.,42.,abs(w.x-14.))*mix(1.,smoothstep(uWall.y+14.,uWall.y-10.,w.y),1.);li*=1.-.80*sh;c=al*li*uWall.w;float f=1.-exp(-max(0.,t-uFog.y)*uFog.x*.12);c=mix(c,sky,f);}
  o=vec4(c,1.);}`;
const CF=`#version 300 es
precision highp float;in vec2 u;uniform sampler2D uA;uniform float uK;out vec4 o;void main(){o=vec4(texture(uA,u).rgb*uK,1.);}`;
const DF=`#version 300 es
precision highp float;in vec2 u;uniform sampler2D uA;uniform vec2 uD;out vec4 o;void main(){vec3 s=vec3(0.);float w=0.;for(int i=-8;i<=8;i++){float k=exp(-float(i*i)/28.);s+=k*min(texture(uA,u+uD*float(i)).rgb,vec3(4.));w+=k;}o=vec4(s/w,1.);}`;
const PF=`#version 300 es
precision highp float;in vec2 u;uniform sampler2D uA,uH;uniform float uE,uSeed,uVig;uniform vec2 uRes;out vec4 o;${NOISE}
vec3 tm(vec3 x){x=max(x,0.);return clamp((x*(2.35*x+.05))/(x*(2.25*x+.62)+.13),0.,1.);}
uint pcg(uint v){uint s=v*747796405u+2891336453u;uint w=((s>>((s>>28u)+4u))^s)*277803737u;return(w>>22u)^w;}
float gn(ivec2 p,uint s){return float(pcg(uint(p.x)+pcg(uint(p.y)+pcg(s))))*2.3283064e-10;}
void main(){vec2 c=u-.5;float r2=dot(c*vec2(.8,1.),c*vec2(.8,1.));vec2 ca=c*r2*.0011;vec3 x=vec3(texture(uA,u+ca).r,texture(uA,u).g,texture(uA,u-ca).b);vec3 h=texture(uH,u).rgb;x=mix(x,h,.055)+h*vec3(.035,.014,.006);
  x=mix(vec3(dot(x,vec3(.25,.65,.10))),x,.88);x*=uE*(1.-uVig*r2*1.9);x=tm(x);x=pow(x,vec3(1./2.2));x=mix(x,x*x*(3.-2.*x),.12);
  ivec2 p=ivec2(gl_FragCoord.xy);uint s=uint(uSeed);float g=0.;for(int j=0;j<2;j++)for(int i=0;i<2;i++)g+=gn((p+ivec2(i,j))/1,s)-.5;g*=.5;float l=dot(x,vec3(.3,.6,.1));x+=g*.075*(1.-.55*l)*(.4+l);o=vec4(x,1.);}`;
const LOD=[[190,22,3,8,10,.0165],[66,11,3,6,7,.033],[22,6,3,5,5,.062],[7,4,3,4,4,.11],[0,1,2,4,3,.2]];
function renderer(cv,W,H,opt){
  const g=cv.getContext('webgl2',{antialias:false,preserveDrawingBuffer:true,alpha:false,powerPreference:'high-performance'});if(!g.getExtension('EXT_color_buffer_float'))console.log('no float buffer');g.getExtension('EXT_float_blend');g.getExtension('OES_texture_float_linear');
  const prog=(v,f)=>{const p=g.createProgram();for(const[t,s]of[[g.VERTEX_SHADER,v],[g.FRAGMENT_SHADER,f]]){const x=g.createShader(t);g.shaderSource(x,s);g.compileShader(x);if(!g.getShaderParameter(x,g.COMPILE_STATUS))throw new Error(g.getShaderInfoLog(x));g.attachShader(p,x);}g.linkProgram(p);if(!g.getProgramParameter(p,g.LINK_STATUS))throw new Error(g.getProgramInfoLog(p));const u={},n=g.getProgramParameter(p,g.ACTIVE_UNIFORMS);for(let i=0;i<n;i++){const a=g.getActiveUniform(p,i);u[a.name]=g.getUniformLocation(p,a.name);}return{p,u};};
  const Y=prog(YV,YF),S=prog(SV,SF),B=prog(QV,BF),C=prog(QV,CF),D=prog(QV,DF),P=prog(QV,PF);
  const tex=(w,h,i,f,t,fl)=>{const x=g.createTexture();g.bindTexture(g.TEXTURE_2D,x);g.texImage2D(g.TEXTURE_2D,0,i,w,h,0,f,t,null);for(const k of[g.TEXTURE_MIN_FILTER,g.TEXTURE_MAG_FILTER])g.texParameteri(g.TEXTURE_2D,k,fl);for(const k of[g.TEXTURE_WRAP_S,g.TEXTURE_WRAP_T])g.texParameteri(g.TEXTURE_2D,k,g.CLAMP_TO_EDGE);return x;};
  const fbo=(c,d)=>{const f=g.createFramebuffer();g.bindFramebuffer(g.FRAMEBUFFER,f);if(c)g.framebufferTexture2D(g.FRAMEBUFFER,g.COLOR_ATTACHMENT0,g.TEXTURE_2D,c,0);if(d)g.framebufferTexture2D(g.FRAMEBUFFER,g.DEPTH_ATTACHMENT,g.TEXTURE_2D,d,0);if(!c){g.drawBuffers([g.NONE]);g.readBuffer(g.NONE);}return f;};
  const SM=[opt.sm??3072,opt.sm1??1536],sh=SM.map(n=>{const t=tex(n,n,g.DEPTH_COMPONENT24,g.DEPTH_COMPONENT,g.UNSIGNED_INT,g.LINEAR);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_MODE,g.COMPARE_REF_TO_TEXTURE);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_COMPARE_FUNC,g.LEQUAL);return{t,f:fbo(null,t),n};});
  const cT=tex(W,H,g.RGBA16F,g.RGBA,g.HALF_FLOAT,g.NEAREST),dT=tex(W,H,g.DEPTH_COMPONENT24,g.DEPTH_COMPONENT,g.UNSIGNED_INT,g.NEAREST),cF=fbo(cT,dT),aT=tex(W,H,g.RGBA16F,g.RGBA,g.HALF_FLOAT,g.LINEAR),aF=fbo(aT);
  const hw=W>>3,hh=H>>3,h0=tex(hw,hh,g.RGBA16F,g.RGBA,g.HALF_FLOAT,g.LINEAR),h1=tex(hw,hh,g.RGBA16F,g.RGBA,g.HALF_FLOAT,g.LINEAR),hF0=fbo(h0),hF1=fbo(h1);
  const lods=LOD.map(([F,sg,pl,sd,sc,w])=>{const ix=[];for(let f=0;f<F;f++){const b=f*(sg+1)*2;for(let k=0;k<sg;k++){const q=b+k*2;ix.push(q,q+1,q+2,q+1,q+3,q+2);}}const cs=ix.length,b0=F*(sg+1)*2;for(let p=0;p<pl;p++)for(let j=0;j<sc;j++)for(let m=0;m<sd;m++){const a=b0+p*(sc+1)*sd+j*sd+m,b=b0+p*(sc+1)*sd+j*sd+(m+1)%sd;ix.push(a,b,a+sd,b,b+sd,a+sd);}
    const vao=g.createVertexArray();g.bindVertexArray(vao);const ib=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,ib);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),g.STATIC_DRAW);const vb=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,vb);for(let i=0;i<6;i++){g.enableVertexAttribArray(i);g.vertexAttribPointer(i,4,g.FLOAT,false,96,i*16);g.vertexAttribDivisor(i,1);}g.bindVertexArray(null);return{vao,vb,n:ix.length,cs,F,sg,pl,sd,sc,w,count:0};});
  const mesh=(v,ix)=>{const a=g.createVertexArray();g.bindVertexArray(a);const b=g.createBuffer();g.bindBuffer(g.ARRAY_BUFFER,b);g.bufferData(g.ARRAY_BUFFER,new Float32Array(v),g.STATIC_DRAW);g.enableVertexAttribArray(0);g.vertexAttribPointer(0,3,g.FLOAT,false,32,0);g.enableVertexAttribArray(1);g.vertexAttribPointer(1,3,g.FLOAT,false,32,12);g.enableVertexAttribArray(2);g.vertexAttribPointer(2,2,g.FLOAT,false,32,24);const e=g.createBuffer();g.bindBuffer(g.ELEMENT_ARRAY_BUFFER,e);g.bufferData(g.ELEMENT_ARRAY_BUFFER,new Uint16Array(ix),g.STATIC_DRAW);g.bindVertexArray(null);return{a,n:ix.length};};
  const box=(()=>{const v=[],ix=[];for(const[n,a,b]of[[[0,0,1],[1,0,0],[0,1,0]],[[0,0,-1],[-1,0,0],[0,1,0]],[[1,0,0],[0,0,-1],[0,1,0]],[[-1,0,0],[0,0,1],[0,1,0]],[[0,1,0],[1,0,0],[0,0,-1]],[[0,-1,0],[1,0,0],[0,0,1]]]){const o=v.length/8;for(const[s,t]of[[-1,-1],[1,-1],[1,1],[-1,1]])v.push(...[0,1,2].map(i=>(n[i]+a[i]*s+b[i]*t)/2),...[0,1,2].map(i=>n[i]+.12*(a[i]*s+b[i]*t)),(s+1)/2,(1-t)/2);ix.push(o,o+1,o+2,o,o+2,o+3);}return mesh(v,ix);})();
  const cyl=(()=>{const v=[],ix=[],n=40;for(let i=0;i<=n;i++){const a=i/n*6.28318;for(const x of[-.5,.5])v.push(x,Math.sin(a)/2,Math.cos(a)/2,0,Math.sin(a),Math.cos(a),x,i/n);if(i<n){const q=i*2;ix.push(q,q+1,q+2,q+1,q+3,q+2);}}return mesh(v,ix);})();
  let tag=null;const setTag=c=>{tag=g.createTexture();g.bindTexture(g.TEXTURE_2D,tag);g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL,false);g.texImage2D(g.TEXTURE_2D,0,g.SRGB8_ALPHA8,g.RGBA,g.UNSIGNED_BYTE,c);g.generateMipmap(g.TEXTURE_2D);g.texParameteri(g.TEXTURE_2D,g.TEXTURE_MIN_FILTER,g.LINEAR_MIPMAP_LINEAR);};
  const quad=()=>{g.bindVertexArray(null);g.drawArrays(g.TRIANGLES,0,3);};const QT=g.createVertexArray();
  const tx=(u,t,l)=>{g.activeTexture(g.TEXTURE0+u);g.bindTexture(g.TEXTURE_2D,t);g.uniform1i(l,u);};
  const common=(R,e,m0,m1)=>{g.uniformMatrix4fv(R.u.uS0,false,m0);g.uniformMatrix4fv(R.u.uS1,false,m1);g.uniform3fv(R.u.uL0,e.L0);g.uniform3fv(R.u.uL1,e.L1);g.uniform3fv(R.u.uKey,e.key);g.uniform3fv(R.u.uSky,e.sky);g.uniform3fv(R.u.uAmb,e.amb);g.uniform1f(R.u.uB0,e.b0);g.uniform1f(R.u.uB1,e.b1);g.uniform4fv(R.u.uFog,e.fog);g.uniform3fv(R.u.uHaze,e.haze);tx(0,sh[0].t,R.u.uM0);tx(1,sh[1].t,R.u.uM1);};
  const yarn=(vp,cam,px,ortho,e,m0,m1,coreOnly)=>{g.useProgram(Y.p);g.uniform1i(Y.u.uShadow,ortho?1:0);g.uniformMatrix4fv(Y.u.uVP,false,vp);g.uniform3fv(Y.u.uCam,cam);g.uniform1f(Y.u.uPx,px);g.uniform1f(Y.u.uOrtho,ortho?1:0);if(!ortho)common(Y,e,m0,m1);else{tx(0,null,Y.u.uM0);tx(1,null,Y.u.uM1);}
    lods.forEach((l,i)=>{if(!l.count)return;g.bindVertexArray(l.vao);g.uniform1i(Y.u.uF,l.F);g.uniform1i(Y.u.uSeg,l.sg);g.uniform1i(Y.u.uPl,l.pl);g.uniform1i(Y.u.uSd,l.sd);g.uniform1i(Y.u.uSc,l.sc);g.uniform1f(Y.u.uW,l.w);const c=coreOnly||(ortho&&i>1);g.drawElementsInstanced(g.TRIANGLES,c?l.n-l.cs:l.n,g.UNSIGNED_SHORT,c?l.cs*2:0,l.count);});};
  const solids=(vp,cam,list,ortho,e,m0,m1)=>{if(!list.length)return;g.useProgram(S.p);g.uniform1i(S.u.uShadow,ortho?1:0);g.uniformMatrix4fv(S.u.uVP,false,vp);g.uniform3fv(S.u.uCam,cam);if(!ortho)common(S,e,m0,m1);else{tx(0,null,S.u.uM0);tx(1,null,S.u.uM1);}tx(2,tag,S.u.uTag);for(const o of list){const m=o.cyl?cyl:box;g.bindVertexArray(m.a);g.uniformMatrix4fv(S.u.uM,false,o.M);g.uniform3fv(S.u.uSz,o.size);g.uniform1i(S.u.uMat,o.mat);g.uniform1f(S.u.uTp,o.tp??0);g.drawElements(g.TRIANGLES,m.n,g.UNSIGNED_SHORT,0);}};
  let nS=0;const alive=()=>{if(g.isContextLost())throw new Error('the GPU context was lost: this frame is not drawn');};
  return{g,setTag,upload(l){l.forEach((a,i)=>{const x=lods[i];x.count=a.n;g.bindBuffer(g.ARRAY_BUFFER,x.vb);g.bufferData(g.ARRAY_BUFFER,a.f.subarray(0,a.n*24),g.STREAM_DRAW);});},
    begin(){g.bindFramebuffer(g.FRAMEBUFFER,aF);g.viewport(0,0,W,H);g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);},
    sample(c,e,list,k){g.disable(g.BLEND);g.enable(g.DEPTH_TEST);g.disable(g.CULL_FACE);
      [[sh[0],e.m0,e.L0,false],[sh[1],e.m1,e.L1,true]].forEach(([s,m,L,co])=>{g.bindFramebuffer(g.FRAMEBUFFER,s.f);g.viewport(0,0,s.n,s.n);g.clear(g.DEPTH_BUFFER_BIT);yarn(m,L,1,true,e,null,null,co);solids(m,L,list,true,e);});
      g.bindFramebuffer(g.FRAMEBUFFER,cF);g.viewport(0,0,W,H);g.clearColor(0,0,0,1);g.clear(g.COLOR_BUFFER_BIT|g.DEPTH_BUFFER_BIT);
      g.useProgram(B.p);g.depthMask(false);g.uniformMatrix3fv(B.u.uR,false,c.R);g.uniform2f(B.u.uT,c.tx,c.ty);g.uniform3fv(B.u.uCam,c.eye);g.uniform3fv(B.u.uHaze,e.haze);g.uniform4fv(B.u.uFog,e.fog);g.uniform4fv(B.u.uWall,e.wall);g.disable(g.DEPTH_TEST);g.bindVertexArray(QT);g.drawArrays(g.TRIANGLES,0,3);g.enable(g.DEPTH_TEST);g.depthMask(true);
      yarn(c.VP,c.eye,c.px,false,e,e.m0,e.m1,false);solids(c.VP,c.eye,list,false,e,e.m0,e.m1);
      g.bindFramebuffer(g.FRAMEBUFFER,aF);g.disable(g.DEPTH_TEST);g.enable(g.BLEND);g.blendFunc(g.ONE,g.ONE);g.useProgram(C.p);tx(0,cT,C.u.uA);g.uniform1f(C.u.uK,k);g.bindVertexArray(QT);g.drawArrays(g.TRIANGLES,0,3);g.disable(g.BLEND);if(++nS%2)g.flush();else g.finish();alive();},
    end(ex,seed,vig){g.disable(g.DEPTH_TEST);g.bindVertexArray(QT);g.useProgram(D.p);g.viewport(0,0,hw,hh);g.bindFramebuffer(g.FRAMEBUFFER,hF0);tx(0,aT,D.u.uA);g.uniform2f(D.u.uD,1.2/hw,0);g.drawArrays(g.TRIANGLES,0,3);g.bindFramebuffer(g.FRAMEBUFFER,hF1);tx(0,h0,D.u.uA);g.uniform2f(D.u.uD,0,1.2/hh);g.drawArrays(g.TRIANGLES,0,3);
      g.bindFramebuffer(g.FRAMEBUFFER,null);g.viewport(0,0,W,H);g.useProgram(P.p);tx(0,aT,P.u.uA);tx(1,h1,P.u.uH);g.uniform1f(P.u.uE,ex);g.uniform1f(P.u.uSeed,seed);g.uniform1f(P.u.uVig,vig);g.uniform2f(P.u.uRes,W,H);g.drawArrays(g.TRIANGLES,0,3);g.finish();alive();}};
}
return { renderer };
})();
