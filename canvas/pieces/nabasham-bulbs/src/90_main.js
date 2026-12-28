// (NA)BASHAM: a real pendulum wave. 18 wires, 17 bulbs. The bare wire makes 24 swings in 24 s: exactly one a second, with the kick, and it closes the loop.
// Seconds here are the piece's own (scene.js "beat"): a beat is 0.5 s, so the kick sits on whole seconds, the snare on the halves and a sixteenth is 0.125 s, at any tempo.
(() => {
const G=GLASS;
const N=18,N0=20,MISS=4,T=24,MAIN=14,HOLD=.8;           // wire k swings N0+k times in T seconds; at MAIN all of them are at their turn, at rest, in one line
let W5=0.11/30;                                          // a short shutter, a ninth of a frame, so the filaments stay wire
const H=2.65,LMAX=2.53,Z0=5.15,DZ=.215,ZW=7.95,ROOM=[-1.35,1.35],CB=.9,AK=-.135,CH={x:.34,z:5.56,rot:-.52};
const HERO=10,OFF0=15.75,OFFD=.125;                      // HERO: turns right in front of the lens at 0, 0.8, 1.6 s and again at 20.0. From OFF0 a bulb goes out on every sixteenth, near to far
// ---- pendulums. Length from the frequency with the first amplitude term, so the period is true at this swing. Seen from CB the turning points are one vertical line.
const P=[...Array(N)].map((_,k)=>{const f=(N0+k)/T,z=Z0-k*DZ,A=AK*(z-CB),l0=LMAX*(N0/(N0+k))**2;let th=Math.asin(A/l0),L=l0;const th0=Math.asin(AK*(Z0-CB)/LMAX),c0=(1+th0*th0/16)**2;for(let i=0;i<4;i++){L=l0*c0/(1+th*th/16)**2;th=Math.asin(A/L);}return{f,z,A,L,th};});
// pendulum time. The one place where it stands still is MAIN: every bulb is at rest there anyway, the hit keeps them for HOLD seconds. The bare wire is not kept.
const pt=(k,t)=>k===MISS||t<=MAIN?t-MAIN:t<MAIN+HOLD?0:t-MAIN-HOLD;
const angle=(k,t)=>P[k].th*Math.cos(2*Math.PI*P[k].f*pt(k,t));
const pos=(k,t)=>{const a=angle(k,t);return[P[k].L*Math.sin(a),H-P[k].L*Math.cos(a),P[k].z];};
const offAt=(k)=>k===MISS?19.5:OFF0+(N-1-k)*OFFD;         // k = N-1 is nearest to us and goes first; at the bare wire's turn nothing goes out, a rest
// the strongest light of all hangs on the bare wire: its shadow of the chair is there from the first frame, once a second
const WT=[1.3,2.2,2.8,2.6,9,2.4,1.7,1.2,.95,.8,.75,.7,...Array(N).fill(.6)];
// ---- small vectors
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],norm=(a)=>{const l=Math.hypot(...a);return a.map(x=>x/l);},mix3=(a,b,k)=>a.map((x,i)=>lerp(x,b[i],k));
// ---- the chair: a café bentwood chair out of capsules [a, b, r]
const caps=[];{const c=(a,b,r)=>caps.push([a,b,r]),path=(p,r)=>{for(let i=1;i<p.length;i++)c(p[i-1],p[i],r);};
 c([.145,.45,-.13],[.19,.012,-.20],.0135);c([-.145,.45,-.13],[-.19,.012,-.20],.0135);
 const zb=(y)=>.165+.105*(y-.45)/.55;
 for(const s of[-1,1])path([[s*.185,.012,.25],[s*.165,.24,.19],[s*.172,.46,.165],[s*.198,.76,zb(.76)]],.0135);
 path([...Array(15)].map((_,i)=>{const f=Math.PI*i/14,y=.78+.34*Math.sin(f)**.8;return[.198*Math.sign(Math.cos(f))*Math.abs(Math.cos(f))**.85,y,zb(y)];}),.0135);
 path([...Array(13)].map((_,i)=>{const f=Math.PI*i/12,y=.46+.53*Math.sin(f)**.55;return[.112*Math.sign(Math.cos(f))*Math.abs(Math.cos(f))**.7,y,zb(y)-.002];}),.0095);
 const ring=(y,r,w,n)=>{for(let i=0;i<n;i++){const a=2*Math.PI*i/n,b=2*Math.PI*(i+1)/n;c([r*Math.cos(a),y,r*Math.sin(a)],[r*Math.cos(b),y,r*Math.sin(b)],w);}};
 ring(.452,.193,.0165,16);ring(.215,.166,.0085,14);}
const M=caps.length;
let gl,W,Hh,progs={},tex={},fb={},cfg,kicks=[],snares=[],moteN=520;
// ---- the camera: one arc. From inside the row it falls back beside it, comes round to the one point where a line is a line, and goes in again to what is missing.
const BX=AK*(1.75-CB),KEY=[ // t, x, y, z, yaw in degrees, horizon in px of 1920, focus in m
 [0,  .375,1.502,2.58,-8.0, 800,.42],
 [.82,.375,1.502,2.56,-8.2,801,.43],
 [1.4,.33,1.60,2.26,-9.0,808,.65],           // backwards and up through the row: the bulbs behind us come into the picture one after the other, close to the lens
 [2,  .28,1.72,1.84,-9.0,820,1.9],
 [3,  .235,1.86,1.30,-8.5,820,2.6],
 [4.2,.36,1.86,.78,-9.5,820,3.2],
 [5.7,.74,1.58,.22,-13.0,890,3.7],
 [8.5,.70,1.22,-.15,-10.5,1015,3.9],
 [11.2,.26,1.03,.12,-4.6,1005,3.9],
 [14, BX,.954,1.75,-3.0,960,2.54],            // on the line through all the turning points, the gap at the height of the lens
 [14.8,BX,.954,1.75,-3.0,960,2.54],
 [15.9,.28,1.06,2.02,-8.0,890,2.6],            // out under the row to its other side, and on towards the wall
 [17.0,.86,1.29,2.50,-13.5,790,2.9],
 [18.0,1.15,1.45,2.90,-13.5,715,4.4],           // from here no lamp and no wire hangs in front of the wall
 [20,  1.15,1.45,2.94,-13.5,715,4.8]];
const pchip=(xs,ys)=>{const n=xs.length,h=[],d=[],m=Array(n).fill(0);for(let i=0;i<n-1;i++){h[i]=xs[i+1]-xs[i];d[i]=(ys[i+1]-ys[i])/h[i];}for(let i=1;i<n-1;i++)if(d[i-1]*d[i]>0){const a=2*h[i]+h[i-1],b=h[i]+2*h[i-1];m[i]=(a+b)/(a/d[i-1]+b/d[i]);}
 return(x)=>{x=clamp(x,xs[0],xs[n-1]);let i=0;while(i<n-2&&x>xs[i+1])i++;const u=(x-xs[i])/h[i],v=u*u,w=v*u;return(2*w-3*v+1)*ys[i]+(w-2*v+u)*h[i]*m[i]+(3*v-2*w)*ys[i+1]+(w-v)*h[i]*m[i+1];};};
const KX=[1,2,3,4,5,6].map(c=>pchip(KEY.map(k=>k[0]),KEY.map(k=>c===6?1/k[6]:k[c])));
function cam(t){if(t>19.63)t=0;                 // in the dark between the last light and the first bulb the camera is back where it began
 const[px,py,pz,yaw,hor,di]=KX.map(f=>f(t)),a=yaw*Math.PI/180;return{p:[px,py,pz],x:[Math.cos(a),0,-Math.sin(a)],y:[0,1,0],z:[Math.sin(a),0,Math.cos(a)],F:1.40,sy:(960-hor)/(1.4*1080),fd:1/di,ap:lerp(.0011,lerp(.0018,.0032,smooth(4,7,t)),smooth(1.,2.4,t))};}
// the film slips in the gate: during the long exposure every bulb writes its own wave
const slipV=(t)=>330*smooth(5.8,7.6,t)*(1-smooth(10.6,12.2,t)),SL=[0];for(let i=1;i<=2400;i++)SL.push(SL[i-1]+slipV(i/100)/100);const slip=(t)=>{const x=clamp(t,0,23.9)*100,i=Math.floor(x);return lerp(SL[i],SL[i+1],x-i);};
// ---- light
const pulse=(l,t,h)=>{let p=0;for(const x of l)if(x<=t&&t-x<1.2)p=Math.max(p,.5**((t-x)/h)*Math.min(1,(t-x)/.02+.35));return p;};
function lamp(k,t){const d=(N-1-k)*.011,tt=t-d;const g=(1+.7*(1-smooth(3.5,6,t)))*(1-.7*smooth(17.6,18.2,t));let I=1+g*(.34*pulse(kicks,tt,.10)+.16*pulse(snares,tt,.07)-.10);I*=.96+.04*Math.sin(t*2.1+k*1.7)*Math.sin(t*3.3+k);
 const o=offAt(k);let on=1;if(t>o){const a=t-o;on=Math.exp(-a/.045);}
 if(k===HERO){const r=19.0;if(t>r)on=Math.max(on,1-Math.exp(-(t-r)/.03));}
 return[I*on,on];}
const others=(t)=>{let s=0;for(let k=0;k<N;k++)if(k!==MISS)s+=lamp(k,t)[1];return s/(N-1);};
function sh(type,src){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){console.error(gl.getShaderInfoLog(s));throw new Error('shader '+gl.getShaderInfoLog(s).slice(0,300));}return s;}
function prog(vs,fs,attr=[]){const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));attr.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error('link '+gl.getProgramInfoLog(p));const u={};return{p,u:(n)=>u[n]??(u[n]=gl.getUniformLocation(p,n))};}
function target(w,h,fmt=gl.RGBA16F,filter=gl.LINEAR){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,fmt,w,h);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);return{t,f,w,h};}
const bind=(u,p,n,t)=>{gl.activeTexture(gl.TEXTURE0+u);gl.bindTexture(gl.TEXTURE_2D,t);gl.uniform1i(p.u(n),u);};
const quad=(dst,p)=>{gl.bindFramebuffer(gl.FRAMEBUFFER,dst?dst.f:null);gl.viewport(0,0,dst?dst.w:W,dst?dst.h:Hh);gl.bindVertexArray(null);gl.drawArrays(gl.TRIANGLES,0,3);};
function titleTex(){const c=document.createElement('canvas');c.width=2048;c.height=1024;const g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,2048,1024);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='alphabetic';
 // painted by hand with a stencil: letters a little uneven
 g.direction='ltr';g.font='700 330px "Barlow Condensed"';const s='(NA)BASHAM';let w=[...s].map(x=>g.measureText(x).width),ls=16,tot=w.reduce((a,b)=>a+b,0)+ls*(s.length-1),x=1024-tot/2;g.textAlign='left';[...s].forEach((ch,i)=>{g.save();g.translate(x,420+(hashOf(i,3)-.5)*9);g.rotate((hashOf(i,7)-.5)*.012);g.fillText(ch,0,0);g.restore();x+=w[i]+ls;});
 g.textAlign='center';g.direction='rtl';g.font='900 268px Vazirmatn';g.fillText('(ن)باشم',1024,722);
 g.direction='ltr';g.font='500 128px "Barlow Condensed"';g.letterSpacing='10px';g.fillText('S(EP),  Sep The Concept',1024,940);
 const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);return t;}
let trailVB,trailVA,moteVA;
const bulbs={async init(x){cfg=x.set;W=x.W;Hh=x.H;W5=0.11/x.fps;
  gl=x.canvas.getContext('webgl2',{preserveDrawingBuffer:true,antialias:false,alpha:false});gl.getExtension('EXT_color_buffer_float');gl.getExtension('OES_texture_float_linear');
  kicks=x.song.kick.map(h=>h[0]);snares=x.song.snare.map(h=>h[0]);
  await Promise.all(['700 330px "Barlow Condensed"','500 92px "Barlow Condensed"'].map(f=>document.fonts.load(f,'(NA)BASHAM S(EP)')).concat([document.fonts.load('900 250px Vazirmatn','(ن)باشم')]));
  progs.trace=prog(G.VS,G.FS_TRACE(N,M,MISS));progs.copy=prog(G.VS,G.FS_COPY);progs.th=prog(G.VS,G.FS_THRESH);progs.blur=prog(G.VS,G.FS_BLUR);progs.post=prog(G.VS,G.FS_POST);progs.mote=prog(G.VS_MOTE(N),G.FS_MOTE,['a']);progs.trail=prog(G.VS_TRAIL,G.FS_TRAIL,['a','w']);
  // plaster
  const pl=prog(G.VS,G.FS_PLASTER),sz=2048,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,12,gl.RGBA16F,sz,sz);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);gl.viewport(0,0,sz,sz);gl.useProgram(pl.p);gl.uniform2f(pl.u('R'),sz,sz);gl.drawArrays(gl.TRIANGLES,0,3);gl.bindTexture(gl.TEXTURE_2D,t);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);const an=gl.getExtension('EXT_texture_filter_anisotropic');if(an)gl.texParameterf(gl.TEXTURE_2D,an.TEXTURE_MAX_ANISOTROPY_EXT,8);tex.plaster=t;
  tex.title=titleTex();
  fb.acc=target(W,Hh);fb.hdr=target(W,Hh);const q=(d)=>target(Math.ceil(W/d),Math.ceil(Hh/d));fb.a2=q(2);fb.b2=q(2);fb.a4=q(4);fb.b4=q(4);fb.a16=q(16);fb.b16=q(16);
  const r=rng(11),m=new Float32Array(moteN*4);for(let i=0;i<moteN;i++){m[i*4]=lerp(-1.3,1.3,r());m[i*4+1]=lerp(.1,2.5,r());m[i*4+2]=lerp(.2,7,r()**1.2);m[i*4+3]=r();}
  moteVA=gl.createVertexArray();gl.bindVertexArray(moteVA);const mb=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,mb);gl.bufferData(gl.ARRAY_BUFFER,m,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0);
  trailVA=gl.createVertexArray();gl.bindVertexArray(trailVA);trailVB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,trailVB);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,4,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,1,gl.FLOAT,false,20,16);gl.bindVertexArray(null);
 },
 lights(t){const L=new Float32Array(N*4),V=new Float32Array(N*4),o=others(t),lone=1-o;for(let k=0;k<N;k++){const p=pos(k,t),[I,on]=lamp(k,t);let i=I*.090*WT[k];if(k===MISS)i*=(1+1.2*(1-smooth(2.5,5.5,t)))*(1+(+(cfg.lone??4.0))*lone*lone)*(1+1.5*smooth(13.96,14.03,t)*(1-smooth(14.8,16.2,t)));if(k===HERO&&t>19.7)i*=6;                   // the first bulb, alone in the dark: the eye is wide open
  L.set([...p,i],k*4);V.set([k===MISS?0:I,on,(hashOf(k,5)-.5)*1.7,k===MISS?.10/(1+3*lone*lone):1],k*4);}return{L,V,o};},
 setCam(p,c){gl.uniform3fv(p.u('cp'),c.p);gl.uniform3fv(p.u('cx'),c.x);gl.uniform3fv(p.u('cy'),c.y);gl.uniform3fv(p.u('cz'),c.z);gl.uniform1f(p.u('F'),c.F*W);gl.uniform1f(p.u('sy'),c.sy);gl.uniform1f(p.u('ap'),c.ap);gl.uniform1f(p.u('fd'),c.fd);gl.uniform2f(p.u('R'),W,Hh);},
 frame(t,i,S,open){const m=t,p=progs.trace;gl.useProgram(p.p);gl.disable(gl.DEPTH_TEST);
  gl.uniform4fv(p.u('CA'),caps.flatMap(c=>[...c[0],c[2]]));gl.uniform4fv(p.u('CB'),caps.flatMap(c=>[...c[1],0]));gl.uniform4f(p.u('chair'),CH.x,CH.z,0,0);gl.uniform2f(p.u('chr'),Math.cos(CH.rot),Math.sin(CH.rot));gl.uniform4f(p.u('room'),ROOM[0],ROOM[1],.25,2.396);gl.uniform1f(p.u('H'),H);gl.uniform1f(p.u('zb'),-1.6);gl.uniform1f(p.u('zf'),ZW);
  bind(0,p,'plaster',tex.plaster);bind(1,p,'title',tex.title);gl.uniform1f(p.u('titleK'),+(cfg.title??smooth(17.45,17.8,m)*(m<19.63?1:0)));gl.uniform1f(p.u('wallK'),smooth(17.2,17.8,m));gl.uniform1f(p.u('haze'),+(cfg.haze??.0026));
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb.acc.f);gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
  for(let s=0;s<S;s++){const ts=m+((s+.5)/S-.5)*W5*open,c=cam(ts),l=this.lights(ts);this.setCam(p,c);gl.uniform4fv(p.u('L'),l.L);gl.uniform4fv(p.u('V'),l.V);let a=0;for(let k=0;k<N;k++)a+=l.L[k*4+3];gl.uniform1f(p.u('amb'),a);gl.uniform1i(p.u('seed'),(i*64+s)|0);gl.uniform2f(p.u('ls'),s,S);gl.uniform2f(p.u('jit'),((s*.7548776662+.5)%1-.5)*1.25,((s*.5698402910+.5)%1-.5)*1.25);quad(fb.acc,p);if(s%3===2)gl.finish();}
  gl.disable(gl.BLEND);gl.useProgram(progs.copy.p);gl.uniform2f(progs.copy.u('R'),W,Hh);gl.uniform1f(progs.copy.u('k'),1/S);bind(0,progs.copy,'s',fb.acc.t);quad(fb.hdr,progs.copy);
  // dust
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);const c=cam(m),l=this.lights(m);let q=progs.mote;gl.useProgram(q.p);this.setCam(q,c);gl.uniform4fv(q.u('L'),l.L);gl.uniform1f(q.u('tm'),m);gl.uniform1f(q.u('k'),.55);gl.bindFramebuffer(gl.FRAMEBUFFER,fb.hdr.f);gl.viewport(0,0,W,Hh);gl.bindVertexArray(moteVA);gl.drawArrays(gl.POINTS,0,moteN);
  this.trails(m);gl.disable(gl.BLEND);gl.bindVertexArray(null);
  // halation and bloom
  const th=progs.th,bl=progs.blur,down=(src,dst)=>{gl.useProgram(th.p);gl.uniform2f(th.u('R'),dst.w,dst.h);bind(0,th,'s',src.t);quad(dst,th);},blur=(a,b,k)=>{gl.useProgram(bl.p);gl.uniform2f(bl.u('R'),a.w,a.h);gl.uniform2f(bl.u('d'),k,0);bind(0,bl,'s',a.t);quad(b,bl);gl.uniform2f(bl.u('d'),0,k);bind(0,bl,'s',b.t);quad(a,bl);};
  down(fb.hdr,fb.a2);blur(fb.a2,fb.b2,.75);down(fb.a2,fb.a4);blur(fb.a4,fb.b4,1.);blur(fb.a4,fb.b4,1.);down(fb.a4,fb.a16);blur(fb.a16,fb.b16,1.);
  const o=progs.post;gl.useProgram(o.p);gl.uniform2f(o.u('R'),W,Hh);gl.uniform1f(o.u('ex'),this.exposure(m,l.o));gl.uniform1f(o.u('fr'),i);gl.uniform1f(o.u('gr'),+(cfg.grain??.085));gl.uniform1f(o.u('fade'),1);bind(0,o,'s',fb.hdr.t);bind(1,o,'b1',fb.a2.t);bind(2,o,'b2',fb.a4.t);bind(3,o,'b3',fb.a16.t);quad(null,o);gl.finish();},
 exposure(m,o){return +(cfg.ex??1.0)*lerp(2.6,1.85,o);},
 trails(m){const D=1.35*smooth(5.7,7.4,m)*(1-smooth(11.0,13.0,m));if(D<.03)return;const K=Math.max(8,Math.ceil(D*110)),v=[];const add=(x,y,s,b,w)=>v.push(x,y,s,b,w);
  for(const refl of[0,1])for(let k=0;k<N;k++){if(k===MISS)continue;let pr=null,first=true;for(let j=0;j<=K;j++){const u=j/K,tt=m-D*(1-u),c=cam(tt),q=pos(k,tt);if(refl)q[1]=-q[1];const d=sub(q,c.p),z=dot(d,c.z);if(z<.25){pr=null;continue;}const x=(dot(d,c.x)/z)*c.F*W,y=(dot(d,c.y)/z+c.sy)*c.F*W+(refl?-1:1)*(slip(m)-slip(tt))*W/1080;const cur={x,y,z,u};if(pr){const dx=x-pr.x,dy=y-pr.y,l=Math.max(Math.hypot(dx,dy),1e-3),wd=Math.max(1.5,.0056*c.F*W/z/(W/1080))*(W/1080)*(refl?1.8:1)+.6*W/1080,nx=-dy/l,ny=dx/l;const I=lamp(k,tt)[0]*Math.min(3.2,16*(W/1080)*(D/K)*60/(l+2.2))*smooth(0,.35,u)*(refl?.24:1)*.72;cur.nx=nx;cur.ny=ny;cur.wd=wd;cur.I=I;
     const a=pr.nx===undefined?{...pr,nx,ny,wd,I}:pr,A=[a.x-a.nx*a.wd,a.y-a.ny*a.wd],B=[a.x+a.nx*a.wd,a.y+a.ny*a.wd],C=[x-nx*wd,y-ny*wd],E=[x+nx*wd,y+ny*wd],X=2/W,Y=2/Hh;
     for(const[p,s,b]of[[A,-1,a.I],[B,1,a.I],[C,-1,I],[C,-1,I],[B,1,a.I],[E,1,I]])add(p[0]*X,p[1]*Y,s,b,1);}
    pr=cur;}}
  const q=progs.trail;gl.useProgram(q.p);gl.uniform3f(q.u('tint'),1.0,.50,.17);gl.bindVertexArray(trailVA);gl.bindBuffer(gl.ARRAY_BUFFER,trailVB);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(v),gl.DYNAMIC_DRAW);gl.drawArrays(gl.TRIANGLES,0,v.length/5);}
};
scene({beat:0.5,idle:4,live:1,init:x=>bulbs.init(x),frame:(t,i,n,open)=>bulbs.frame(t,i,n,open)});
})();
