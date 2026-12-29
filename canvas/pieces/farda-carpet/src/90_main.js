// FARDA: a carpet that is being tied. One knot right in front of the lens, then the whole picture; the small man in it stands up, walks to the last row and steps out onto the bare threads.
(() => {
const {W,HC,PR,ROWS,R0,RS,DYE,VARY,CM,RING,IVO,IND,LIN,MAD,WEL,WAL,roadX,makeDesign,motifs,LATIN,wordGrid}=DESIGN,{makeWalk,pose,flatShapes,doll,v3,TOUCH,BOTH,GO}=MAN;
const {add,sub,dot,mul,norm,cross,mix}=v3,DUR=17.6,DROP=GO,yOf=r=>r*PR,YB=yOf(R0+RS)+48,LOOP=R0-16+RS; // YB: the front of the top beam. LOOP: from this row on the carpet repeats the opening
const rA=R0+21,rB=R0+RS-4; // rows rA to rB shoot up after the drop
const gb=(x,s)=>Math.exp(-x*x/(s*s)),hr=(r,c)=>hashOf(r>=LOOP?r-RS:r,c);
let S,D,GL,WW,HH,walk,opt,lods,slams=[],TC=new Float64Array(ROWS).fill(-1e3),TT,F1,F2,STEPS=[];
// ---------- time: when each row is beaten down and each knot is tied. A beat is 0.55 s on the piece's own clock, so a sixteenth is .1375 and every blow of the comb falls on one
function schedule(){
  const s1=[-.55,.1375,.6875,1.1,1.5125,1.925,2.3375,2.75,3.3,3.85,4.4,4.95,5.5,6.05,6.6,7.15,7.7,8.3875,8.8,9.4875,9.9];s1.forEach((t,i)=>TC[R0+i]=t);
  const edge=[[DROP+.13,170],[11.23,177],[11.35,184],[11.47,191],[11.68,196],[12.19,200],[12.5125,203],[12.77,212],[13.17,217],[13.3375,219],[13.57,226],[13.93,230],[14.1625,232],[14.44,238],[14.97,241.5],[15.4,244.01]];
  const inv=r=>{let i=1;while(i<edge.length-1&&edge[i][1]<r)i++;const[a,p]=edge[i-1],[b,q]=edge[i];return lerp(a,b,clamp((r-p)/(q-p)));};
  for(let r=rA;r<=rB;r++)TC[r]=inv(r);[15.8125,16.225,16.5,17.05,DUR+.1375].forEach((t,i)=>TC[rB+1+i]=t);for(let r=rB+6;r<ROWS;r++)TC[r]=r<rB+9?TC[r-RS]+DUR:1e3;
  slams=[...s1,DROP,11.1375,11.4125,12.5125,13.3375,14.1625,15.4,15.8125,16.225,16.5,17.05,DUR+.1375];
  TT=new Float64Array(W*ROWS).fill(1e4);TT.fill(-1e3,0,(R0+1)*W);const all=[...S.kick,...S.snare,...S.hat].filter(x=>x[1]>.2).map(x=>x[0]).sort((a,b)=>a-b);
  const tie=(r,a,b)=>{const ev=[a+.03,...all.filter(t=>t>a+.05&&t<b-.09)].filter((t,i,l)=>!i||t-l[i-1]>.045);for(let c=0;c<W;c++){const k=(c-(CM-7))/14,q=k>=0&&k<=1?k:hashOf(r,c,3),e=Math.min(ev.length-1,Math.floor(q*ev.length)),f=q*ev.length-e;TT[r*W+c]=Math.min(b-.05,ev[e]+f*.06);}};
  for(let r=R0+1;r<rA;r++)tie(r,TC[r-1],TC[r]);
  for(let c=CM-9;c<=CM+9;c++)TT[(R0+2)*W+c]=c===CM?HERO.done:.47+.13*hashOf(c,8)+.004*Math.abs(c-CM);
  for(let r=rA;r<=rB;r++){const xm=roadX(Math.min(yOf(r),200));for(let c=0;c<W;c++)TT[r*W+c]=TC[r]+Math.abs(c-HC-xm)*.0045+hashOf(r,c,4)*.06;}
  for(let r=rB+1;r<=rB+4;r++)tie(r,TC[r-1],TC[r]);for(let r=rB+5;r<rB+9;r++)for(let c=0;c<W;c++)TT[r*W+c]=TT[(r-RS)*W+c]+DUR;
}
const lastRow=t=>{let r=R0-1;while(TC[r+1]<=t)r++;return r;},edgeY=t=>yOf(lastRow(t)),edgeSmooth=t=>{const r=lastRow(t);return yOf(r)+PR*smooth(0,.12,t-TC[r])-PR;};
// ---------- the land
const HILLS=[[-34,92,13,17,11],[-33,128,12,13,12],[38,88,12,20,11],[36,132,10,16,12],[-46,70,12,26,8],[9,84,5,6,3]];
let hA=0,gorge=1,beat=0,waves=[],rips=[];
function landAt(t){beat=3.2*S.pulse(S.strong('kick',.7),t,.13);const k=(a,h)=>{const q=Math.max(0,t-a);return h*(1-Math.exp(-q*9)*Math.cos(q*13));};hA=t<4.5375?0:k(4.5375,.28)+k(5.225,.22)+k(5.5,.22)+k(5.6375,.28);hA*=1-smooth(12.37,14.09,t);gorge=1-.94*smooth(8.14,9.28,t);
  // a fold rolls under him like through a shaken rug
  waves=[[4.5375,80,5,46,.4,1.5],[6.6,152,11,38.5,.95,1.4]].filter(w=>t>w[0]&&t<w[0]+w[5]).map(w=>{const q=t-w[0];return[w[1]+(w[1]>100?-1:1)*q*w[3],w[2]*smooth(0,.16,q)*(1-smooth(w[4],w[5],q))];});
  // every step throws a ring into the wool
  rips=STEPS.filter(s=>t>s[0]&&t<s[0]+1.15).map(s=>{const q=t-s[0];return[s[1],s[2],q*25+.5,Math.exp(-q*2.3)*(1-smooth(.8,1.15,q))];});}
const wat=(x,y,t)=>-.7+.75*Math.sin(y*.62-t*5.2+x*.22)+.45*Math.sin(x*.8+t*3.6)+.3*Math.sin(y*1.3+x*.5+t*7);
function rip(x,y,w){let s=0;for(const[a,b,r,k]of rips){const d=Math.hypot(x-a,y-b)-r;if(d<6&&d>-6)s+=k*gb(d,w);}return s;}
function zLand(x,y,t){if(hA===0)return 0;let z=0;const e=smooth(149,136,y);if(e>0){for(const[cx,cy,sx,sy,h]of HILLS){const a=(x-cx)/sx,b=(y-cy)/sy,q=a*a+b*b;if(q<7)z+=h*Math.exp(-q);}
  const g=x-roadX(y),ga=Math.abs(g);z*=smooth(4,15,ga);z+=(17+4*Math.sin(y*.12+(g>0?1.5:4)+t*.5)+beat)*smooth(9,37,ga);z*=gorge;z+=1.0*Math.sin(x*.12+t*2.3)*Math.sin(y*.10-t*1.9)*gorge;for(const[c,h]of waves)z+=h*gb(y-c+2.5*Math.sin(x*.07+c*.05),7.5);z*=hA*e;}
  if(rips.length&&y<ye+1)z+=1.15*rip(x,y,1.9);return z;}
// ---------- the bare threads: they sag under a foot, and they ring
const PLUCK=[[9.4875,0,.42],[9.9,0,.5],[TOUCH,0,1],[10.4,8,.5],[10.57,-7,.8],[10.77,15,.5],[10.95,-15,.6]];
let ye=0;function zStr(x,y,t){if(y<ye-1.2)return 0;const loc=smooth(-.5,3.5,y-ye);let z=0;
  if(t>9.38&&t<TOUCH){const q=x-F1[0],y1=F1[1]-1.0,tent=y<y1?clamp((y-ye+.4)/(y1-ye+.4)):clamp((YB-y)/(YB-y1));for(const T of[9.4875,9.9]){const a=t-T;z-=.75*Math.exp(-Math.pow((a-.03)/.055,2))*tent*gb(q,1.5);}}
  if(t>9.48&&t<14.43){const rel=1-smooth(DROP+.10,DROP+.46,t);
    if(rel>0){for(const[T,p,d]of[[TOUCH,F1,2.3],[BOTH,F2,2.5]]){const a=t-T;if(a<=0)continue;const l=1-Math.exp(-a*7.5)*Math.cos(a*29),tent=y<p[1]?clamp((y-ye+.4)/(p[1]-ye+.4)):clamp((YB-y)/(YB-p[1])),q=x-p[0];z-=d*l*tent*rel*(.80*gb(q,1.7)+.20*gb(q,6));}
      for(const[T,o,v]of PLUCK){const a=t-T;if(a<=0||a>1.2)continue;const q=Math.abs(x-F1[0]-o);z+=v*loc*rel*(.60*Math.exp(-a*4.6)*Math.sin(a*47)*gb(q,3.6)*(.65+.35*Math.cos(y*.3-a*15))+(q*.8<a*27?.85*Math.exp(-a*2.6)*Math.exp(-q/13)*Math.sin(q*.8-a*27):0));}}
    if(t>DROP){const a=t-DROP,d=Math.hypot(x-F1[0],(y-F1[1])*.45);z+=1.6*Math.sin(d*.55-a*21)*Math.exp(-a*1.9)*Math.exp(-d/34)*smooth(0,6,a*60-d)*loc;}}
  return z;}
const xStr=(i,y,t)=>{let x=0;for(let k=slams.length-1;k>=0;k--){const a=t-slams[k];if(a>0&&a<.8)x+=.085*Math.exp(-a*7)*Math.sin(a*70+i*1.7);}return x*smooth(0,5,y-ye);};
const disp=(x,y,t)=>zLand(x,y,t)+zStr(x,y,t);
// ---------- pattern that moves
const flow=t=>{const k=clamp((t-4.5375)/8.99),e=k<.12?k*k/.24:k>.88?.88-(1-k)*(1-k)/.24:k-.06;return Math.round(176*clamp(e/.88));};
const ringStep=t=>t<4.5375?0:Math.min(65,Math.floor((t-4.5375)/.1375)); // 65 = five times round the thirteen rings
let manCells=null,rs=0;
function colourAt(r,c,t,fl,st,up){const i=r*W+c,s=c<HC?c:W-1-c;if(t>8.48&&t<13.06&&D.mot[i]>=0&&motifs[D.mot[i]].down<10&&t>8.5+.5*hashOf(r,c,12)&&t<12.72+.3*hashOf(r,c,13))return D.under[i]; // the goat lies down and is unpicked, knot by knotif(fl>0&&s>4&&s<14&&r>=58&&r<234)return D.pat[(58+((r-58+fl)%176))*W+c];
  if(rs>0&&rs<65){const d=Math.abs(c-CM)+Math.abs(r-R0-1);if(d<13)return RING[(((d-rs)%13)+13)%13];}
  const w=D.water[i];if(w>.2&&D.mot[i]<0){const p=r+Math.round(1.9*Math.sin(c*.42+st*.35)+1.1*Math.sin(c*.17-st*.22))+st,m=((p%7)+7)%7;return m===0?IVO:m===1||m===4?LIN:IND;}
  return up?D.under[i]:D.pat[i];}
// ---------- camera
const KEY=[ // t, follow, x, y, z, frame height, fov, pitch, yaw, haze, lens
 [0,0,16,-2.1,.2,14.5,30,22,-19,0,1.2],[1.14,0,16,-3.1,.2,17.6,30,19,-13,0,1.0],[2.03,0,15.8,-4.0,.2,22,30,15,-9,0,.8],[2.3375,0,15.2,-5.4,.2,27,30,13,-7,0,.6],[3.39,0,2,-35,0,88,36,5,0,0,.3],[4.32,1,2,7,0,64,38,16,0,0,.3],
 [5.31,1,1,7,7,60,48,54,-16,.003,.6],[6.52,1,-3,8,6,56,54,62,10,.004,.7],[7.63,1,-1,7,6,50,54,62,28,.004,.7],[8.53,1,1,5,6,41,50,63,54,.003,.7],[9.38,1,0,4.9,6.0,38,46,64,72,.003,.7],[10.31,1,0,4.8,5.2,35,46,66,78,.003,.7],[10.99,1,0,5.0,5.2,35,46,66,76,.003,.7],
 [11.54,1,1,8,4,47,52,60,42,.003,.6],[12.49,1,1,9,3,72,50,52,6,.003,.4],[14.2,2,0,1,0,190,37,5,0,0,.3],[15.43,2,0,0,0,206,36,0,0,0,.3],[16.97,2,0,1,0,196,36,0,0,0,.3],[17.6,3,16,-2.1,.2,14.5,30,22,-19,0,1.2]];
const YC=yOf(R0+RS)-34.5; // middle of the last picture
function walkPoint(t){const P=pose(walk,Math.min(t,15.94),1,()=>0);return[P.p[0],P.p[1],zLand(P.p[0],P.p[1],t)*.8];}
function camera(t){
  const m=walkPoint(t),E0=edgeSmooth(0);
  const val=K=>{const w=K[1],y=w===0?E0+K[3]+(K[0]<2.38?(edgeSmooth(K[0])-E0):0):w===1?m[1]+K[3]:w===2?YC+K[3]:edgeSmooth(DUR)+K[3];return[w===1?m[0]*.75+K[2]:K[2],y,w===1?m[2]+K[4]:K[4],Math.log(K[5]),K[6],K[7],K[8],K[9],K[10]];};
  let i=0;while(i<KEY.length-2&&KEY[i+1][0]<=t)i++;const A=KEY[i],B=KEY[i+1],P=KEY[i-1],N=KEY[i+2],h=B[0]-A[0],u=clamp((t-A[0])/h),a=val(A),b=val(B),p=P?val(P):null,n=N?val(N):null,o=[];
  if(A[0]>=16.94){const e=u<.45?.31*Math.pow(u/.45,3):1-.69*Math.pow((1-u)/.55,2.2),lz=lerp(a[3],b[3],e),f=(Math.exp(a[3])-Math.exp(lz))/(Math.exp(a[3])-Math.exp(b[3]));for(let i=0;i<9;i++)o.push(i===3?lz:lerp(a[i],b[i],i<3?f:e));}
  else for(let i=0;i<9;i++){const d=(b[i]-a[i])/h,tan=(q,r,s,hq,hr)=>{const d0=(r[i]-q[i])/hq,d1=(s[i]-r[i])/hr;return d0*d1<=0?0:2*d0*d1/(d0+d1);},m0=P?tan(p,a,b,A[0]-P[0],h):0,m1=N&&N[0]<17.05?tan(a,b,n,h,N[0]-B[0]):0,u2=u*u,u3=u2*u;o.push((2*u3-3*u2+1)*a[i]+(u3-2*u2+u)*h*m0+(-2*u3+3*u2)*b[i]+(u3-u2)*h*m1);}
  let[x,y,z,lh,fov,pit,yaw,hz,ap]=o;const Hf=Math.exp(lh);
  let kick=0;for(const s of slams){const q=t-s;if(q>0&&q<.6)kick+=Math.exp(-q*16)*Math.sin(q*62);}const q1=t-TOUCH;if(q1>0&&q1<.6)kick+=.5*Math.exp(-q1*12)*Math.sin(q1*50);
  const sk=t<2.5||t>17.05?.014:t>DROP&&t<DROP+.6?.022:t>TOUCH&&t<DROP?.012:.0025;if(pit>45)z-=kick*Hf*sk;else y-=kick*Hf*sk;const still=t>.4&&t<17.05?smooth(.4,1.2,t)*(1-smooth(16.42,17.05,t)):0;x+=Hf*.0016*(Math.sin(t*1.7)+Math.sin(t*2.9+1))*still;y+=Hf*.0016*(Math.sin(t*2.1+2)+Math.sin(t*3.3))*still;
  const R=Math.PI/180,pr=pit*R,q=90*R*smooth(0,50,pit),ax=[0,Math.cos(q),Math.sin(q)];let f=[0,Math.sin(pr),-Math.cos(pr)];const ya=yaw*R,c=Math.cos(ya),s=Math.sin(ya);f=add(add(mul(f,c),cross(ax,f),s),ax,dot(ax,f)*(1-c));
  const r=norm(cross(f,ax)),up=cross(r,f),dist=Hf/2/Math.tan(fov*R/2),tg=[x,y,z],eye=add(tg,f,-dist);return{eye,f,r,up,dist,Hf,fov:fov*R,tg,hz,ap,pit};}
function mats(c,jx,jy,lx,ly){const{r,up,f,dist}=c,eye=add(add(c.eye,r,lx),up,ly),k=1/Math.tan(c.fov/2),as=WW/HH,n=Math.max(.5,dist*.04),fa=dist+700,A=(fa+n)/(n-fa),Bz=2*fa*n/(n-fa);
  const V=[[r[0],r[1],r[2],-dot(r,eye)],[up[0],up[1],up[2],-dot(up,eye)],[-f[0],-f[1],-f[2],dot(f,eye)]],fx=k/as,M=new Float32Array(16); // the lens shift keeps the focus plane still
  for(let i=0;i<4;i++){const vx=V[0][i],vy=V[1][i],vz=V[2][i];M[i*4]=fx*vx+(-jx-fx*lx/dist)*vz;M[i*4+1]=k*vy+(-jy-k*ly/dist)*vz;M[i*4+2]=A*vz+(i===3?Bz:0);M[i*4+3]=-vz;}
  return{VP:M,eye,px:k*HH/2,R:new Float32Array([r[0],r[1],r[2],up[0],up[1],up[2],-f[0],-f[1],-f[2]]),tx:Math.tan(c.fov/2)*as,ty:Math.tan(c.fov/2)};}
function ortho(L,c,R,dep){const f=mul(L,-1),r=norm(cross(f,Math.abs(L[1])>.9?[1,0,0]:[0,1,0])),u=cross(r,f),M=new Float32Array(16),rows=[mul(r,1/R),mul(u,1/R),mul(f,1/dep)];for(let i=0;i<3;i++){for(let j=0;j<3;j++)M[j*4+i]=rows[i][j];M[12+i]=-dot(rows[i],c);}M[15]=1;return M;}
// ---------- yarn
const LODN=[2600,9000,24000,40000,60000],mk=()=>LODN.map(n=>({f:new Float32Array(n*24),n:0,m:n}));let VPc,PXK;
function put(l,p0,p1,p2,p3,r,ph,seed,tw,cr,cg,cb,fz,b0,b1,b2,ao){const a=lods[l];if(a.n>=a.m)return;const f=a.f;let i=a.n++*24;f[i++]=p0[0];f[i++]=p0[1];f[i++]=p0[2];f[i++]=r;f[i++]=p1[0];f[i++]=p1[1];f[i++]=p1[2];f[i++]=ph;f[i++]=p2[0];f[i++]=p2[1];f[i++]=p2[2];f[i++]=seed;f[i++]=p3[0];f[i++]=p3[1];f[i++]=p3[2];f[i++]=tw;f[i++]=cr;f[i++]=cg;f[i++]=cb;f[i++]=fz;f[i++]=b0;f[i++]=b1;f[i++]=b2;f[i]=ao;}
function lodOf(x,y,z,h){const M=VPc,w=M[3]*x+M[7]*y+M[11]*z+M[15];if(w<1)return-1;const X=M[0]*x+M[4]*y+M[8]*z+M[12],Y=M[1]*x+M[5]*y+M[9]*z+M[13],m=w*1.12+14*PXK/HH;if(X>m||X<-m||Y>m||Y<-m)return-1;const p=PXK/w*(.82+.36*h);return p>70?0:p>30?1:p>14?2:p>6.2?3:4;}
const FUZZ=[.16,.18,.2,.2,0],seedOf=(r,c)=>(r>=LOOP?r-RS:r)*W+c;
function build(t,cam,P){
  lods.forEach(l=>l.n=0);const c0=mats(cam,0,0,0,0);VPc=c0.VP;PXK=c0.px;
  const fl=t<4.5375||t>13.57?0:flow(t),st=t<3.3?0:Math.floor((t-3.3)/.1375),macro=t<3||t>16.94,flyT=t<2.82||t>15.02?.30:.16;rs=t<13.47?ringStep(t):0;
  const last=lastRow(t),top=Math.min(ROWS-1,last+(t>DROP&&t<15.4?42:3)),lo=Math.max(0,Math.floor((cam.tg[1]-(cam.pit>30?cam.dist+40:cam.Hf*.62+8))/PR));
  const rec=[];for(const s of slams){const a=t-s;if(a>-.02&&a<.5)rec.push(a);}
  for(let r=lo;r<=top;r++){const tc=TC[r],burst=r>=rA&&r<=rB,q=t-tc,dep=last-r;let up=0,sq=0;
    if(q<0)up=.52;else if(q<.4&&!burst)up=.52*Math.exp(-q*75);if(!burst||q>.3)for(const a of rec)sq-=.20*Math.exp(-Math.max(0,dep)/2.2)*Math.exp(-a*13)*Math.cos(a*44)*(macro?1:.6);
    const sh=D.shade[r],yr=yOf(r)+up+sq+.05*Math.sin((r>=LOOP?r-RS:r)*2.4);
    for(let c=0;c<W;c++){const i=r*W+c,a=t-TT[i];if(a<-flyT)continue;const h=hr(r,c),h2=hr(r+.5,c),h3=hr(r,c+.5);
      const x=c-HC+(h-.5)*.13,y=yr+(h2-.5)*.14+(q<0?(h3-.5)*.35:0),id=D.mot[i],stand=id>=0?popAngle(motifs[id],t):0,z=disp(x,y,t),k=lodOf(x,y,z,h);
      const crest=burst&&a<.7?2.2*Math.exp(-Math.max(0,a)*8)*Math.cos(Math.max(0,a)*15):0;
      if(k>=0||stand>.02){const e=.5,live=hA>0||t>9.38&&t<14.43,zx=live?disp(x+e,y,t)-disp(x-e,y,t):0,zy=live?disp(x,y+e,t)-disp(x,y-e,t):0,nl=1/Math.hypot(zx,zy,1),n=[-zx*nl,-zy*nl,nl];
        let col=colourAt(r,c,t,fl,st,stand>.02);const mc=manCells?.get(i);if(mc!==undefined)col=mc;
        if(k>=0)knotC(k,x,y,z+crest,zx,zy,n,col,sh*(rips.length?1+.5*rip(x,y,1.7):1),h,h2,h3,r,c,a,flyT,mc!==undefined?1.12:1);
        if(stand>.02){const m=motifs[id],y0=yOf(m.cr)-.4,j=(r-m.cr+.5)*PR,ca=Math.cos(stand),sa=Math.sin(stand),z0=disp(m.cx,y0,t),yy=y0+j*ca,zz=z0+j*sa+.3,wob=.25*Math.sin(t*5+m.cx)*j/16,k2=lodOf(x,yy,zz,h);if(k2>=0)knotUp(k2,x+wob,yy,zz,ca,sa,D.pat[i],h,h2,h3,r,c);}
      }}}
  if(t<HERO.done+.35)hero(t);puff(t);lint(t,cam);warps(t,cam,macro);
  if(P&&P.on)doll(P,(p0,p1,p2,p3,r,col,B,seed,tw=3.4)=>{const l=lodOf(p1[0],p1[1],p1[2],.5);if(l<0)return;const d=DYE[col],v=.84+.30*hashOf(seed,1);put(l,p0,p1,p2,p3,r,hashOf(seed,2)*6,seed,tw,d[0]*v,d[1]*v*(.92+.16*hashOf(seed,3)),d[2]*v*(.92+.16*hashOf(seed,4)),FUZZ[l]*1.25,B[0],B[1],B[2],tw===3.4?1:0);},P.thick,t);
}
const p0=[0,0,0],p1=[0,0,0],p2=[0,0,0],p3=[0,0,0];
function knotC(k,x,y,z,zx,zy,n,ci,sh,h,h2,h3,r,c,a,flyT,br){const d=DYE[ci],v=sh*(.84+.32*h3)*br,w=VARY[ci],wm=(h-.5)*w,cr=d[0]*v*(1+(h2-.5)*.10),cg=d[1]*v*(1+wm),cb=d[2]*v*(1+wm*1.3+(h2-.5)*w*.5),R=.415*(.88+.22*h),H=1.02*(.82+.36*h2),sl=(h-.5)*.20+.06;let rr=R,hh=H;
  const at=(o,lx,ly,lz)=>{o[0]=x+lx+n[0]*lz;o[1]=y+ly+n[1]*lz;o[2]=z+zx*lx+zy*ly+n[2]*lz;};
  if(a<0){if(r===R0+2&&c===CM)return;const u=1+a/flyT,e=1-Math.pow(1-u,2.2),sw=h>.5?1:-1; // the yarn whips in, loops round its threads and is pulled tight
    at(p0,lerp(-.25,-.47,e),lerp(.25,-sl,e),lerp(.15,-.2,e));at(p1,lerp(-.9*sw,-.45,e),lerp(1.4,-sl*.6,e),lerp(3.6,H,e));at(p2,lerp(2.6*sw+(h2-.5)*3,.45,e),lerp(2.6+h3*2,sl*.6,e),lerp(5.2,H,e));at(p3,lerp((4.6+h2*3)*sw,.47,e),lerp(-1.5+h3*5,sl,e),lerp(7.5+h*3,-.2,e));
    put(k,p0,p1,p2,p3,R*lerp(.62,.95,e),h*6.28,seedOf(r,c),lerp(11,3.7,e),cr,cg,cb,FUZZ[k],zx*0,1,0,0);return;}
  rr*=Math.min(1.45,1+.75*(Math.hypot(1,zy)-1));if(a<.5){const e=Math.exp(-a*15);hh=H*(1+.75*e*Math.cos(a*30));rr*=1-.12*e;}
  at(p0,-.47,-sl,-.2);at(p1,-.45,-sl*.6,hh);at(p2,.45,sl*.6,hh);at(p3,.47,sl,-.2);const bl=1/Math.hypot(1,zy);put(k,p0,p1,p2,p3,rr,h*6.28,seedOf(r,c),3.7,cr,cg,cb,FUZZ[k],0,bl,zy*bl,1);}
function knotUp(k,x,y,z,ca,sa,ci,h,h2,h3,r,c){const d=DYE[ci],v=.9+.28*h3,H=1.0,sl=.05,n=[0,-sa,ca];const at=(o,lx,ly,lz)=>{o[0]=x+lx;o[1]=y+ly*ca+n[1]*lz;o[2]=z+ly*sa+n[2]*lz;};at(p0,-.47,-sl,-.2);at(p1,-.45,-sl,H);at(p2,.45,sl,H);at(p3,.47,sl,-.2);put(k,p0,p1,p2,p3,.43,h*6.28,r*W+c+4e5,3.7,d[0]*v,d[1]*v*(1+(h-.5)*VARY[ci]),d[2]*v*(1+(h-.5)*VARY[ci]),FUZZ[k]*1.2,0,ca,sa,1);}
const popAngle=(m,t)=>m.pop===null||t<m.pop?0:1.5*outBack(clamp((t-m.pop)/.36),2.4)*(1-smooth(m.down,m.down+(m.down<10?.34:.8),t));
// ---------- one knot, tied right in front of the lens: in between two threads, round the left one, over both, round the right one, out again; two tugs, then the ends are cut
const HERO={in:.05,loop:.34,tug:.485,done:.55};
function hero(t){if(t<HERO.in)return;const c=[CM-HC,yOf(R0+2)+.5,0],u=Math.pow(clamp((t-HERO.in)/(HERO.loop-HERO.in)),.85),pull=.58*outBack(clamp((t-HERO.loop)/.09))+.42*outBack(clamp((t-HERO.tug)/.065)),s=lerp(3.3,1,pull),cut=clamp((t-HERO.done)/.35),w=Math.sin(t*23)*.25*(1-pull);
  const P=[[6.4,-7.5,15],[3.9,-4.6,10.2],[1.5,-1.9-.6*pull,5.2],[.35,-.45,1.5],[.02,-.05,-.1],[-.42*lerp(1.3,1,pull),.05,-.42],[-.62*s,.10+.25*(s-1),.25+.55*(s-1)],[0+w,.12+.62*(s-1),.72+1.35*(s-1)],[.62*s,.10+.25*(s-1),.25+.55*(s-1)],[.42*lerp(1.3,1,pull),.05,-.42],[-.02,-.08,-.1],[-.5,-.7-.3*pull,2.0],[-2.4,-3.1-.8*pull,5.6],[-5.2+w*4,-6.2,10.5],[-7.5+w*6,-8.5,15]].map(p=>add(c,p));
  const n=P.length-1,end=u*n,d=DYE[MAD],T=i=>mul(sub(P[Math.min(n,i+1)],P[Math.max(0,i-1)]),.5/3);
  for(let i=0;i<n&&i<end;i++){const tail=i<3||i>10,bar=!tail;if(cut>0&&bar)continue;let A=P[i],B=P[i+1],a=add(A,T(i)),b=sub(B,T(i+1));const e=Math.min(1,end-i);if(e<1){const l=(p,q)=>mix(p,q,e),ab=l(A,a),bc=l(a,b),cd=l(b,B),x=l(ab,bc),y=l(bc,cd);b=x;a=ab;B=l(x,y);}
    if(cut>0){const sg=i<3?1:-1,o=[sg*cut*5,-3*cut-16*cut*cut,7*cut];A=add(A,o);B=add(B,o);a=add(a,o);b=add(b,o);}
    const len=Math.hypot(...sub(B,A)),l=len>1.6?0:0;put(l,A,a,b,B,.385,i*2.1,9.5e5+i,Math.max(1.5,len*2.6),d[0]*1.04,d[1],d[2],.22,.12,1,.05,0);}}
// wool dust thrown up by the comb, and lint in the light
function puff(t){for(const s of slams){const a=t-s;if(a<=0||a>.55||!(s<2.38||s>16.94))continue;for(let i=0;i<22;i++){const h=(k)=>hashOf(i,k,Math.round((s>17.05?s-DUR:s)*100)),x=CM-HC+(h(1)-.5)*13,v=3+9*h(2),y=edgeY(s)+.4+(h(3)-.2)*5*a,z=.8+v*a*Math.exp(-a*1.5),l=.12+.22*h(4),w=h(5)*6+a*9*(h(6)-.5),d=DYE[[MAD,IVO,WEL,IND,IVO][i%5]],o=[x+(h(7)-.5)*4*a,y-2.5*a*a,z],A=add(o,[Math.cos(w)*l,Math.sin(w)*l,0]),B=add(o,[-Math.cos(w)*l,-Math.sin(w)*l,.1]);put(4,A,add(o,[0,l*.7,l*.5]),add(o,[l*.3,-l*.5,l*.6]),B,.014*(1-a/.55),0,1.1e6+i,2,d[0]*1.3,d[1]*1.3,d[2]*1.3,0,.3,.5,.8,0);}}}
function lint(t,cam){const q=cam.Hf,lt=t>17.05?t-DUR:t;for(let i=0;i<46;i++){const u=x=>((x%1)+1)%1,a=(u(hashOf(i,1)+lt*.013*(hashOf(i,4)-.3))-.5)*q*.75,b=(u(hashOf(i,2)+lt*.02*(hashOf(i,5)-.6))-.5)*q*1.2,e=-(.05+.5*hashOf(i,3))*cam.dist*.8,o=add(add(add(cam.tg,cam.r,a),cam.up,b),cam.f,e),l=Math.min(1.1,q*(.004+.009*hashOf(i,6))),w=lt*(hashOf(i,7)-.5)*2+hashOf(i,8)*6;if(o[2]<1.5||q>120&&i>14)continue;const A=add(o,cam.r,-l*Math.cos(w)),B=add(o,cam.r,l*Math.cos(w)),C=add(add(o,cam.up,l*1.6*Math.sin(w)),cam.r,-l*.5),E=add(add(o,cam.up,-l*Math.sin(w)*1.3),cam.f,l);put(4,A,C,E,B,Math.min(.03,q*.00033),0,1e6+i,2,.75,.62,.44,0,.3,.5,.8,0);}}
function warps(t,cam,macro){const n=(W-1)*2+2,close=macro&&cam.Hf<60||t>8.79&&t<11.93,y0=ye-1.2,vis=cam.pit>30?YB:Math.min(YB,cam.tg[1]+cam.Hf*.75),d=[.62,.53,.39];
  for(let i=0;i<n;i++){const x=(i>>1)-HC+((i&1)?.15:-.15),h=hashOf(i,9),v=.88+.24*h;let y=y0;while(y<vis){const seg=close&&y<ye+16?1:3.2,b=Math.min(YB,y+seg),l=lodOf(x,(y+b)/2,zStr(x,(y+b)/2,t),h);if(l>=0){const pt=(o,u)=>{const yy=lerp(y,b,u);o[0]=x+xStr(i,yy,t);o[1]=yy;o[2]=zStr(x,yy,t);};pt(p0,0);pt(p1,1/3);pt(p2,2/3);pt(p3,1);
      const q1=[0,1,2].map(j=>(-5*p0[j]+18*p1[j]-9*p2[j]+2*p3[j])/6),q2=[0,1,2].map(j=>(2*p0[j]-9*p1[j]+18*p2[j]-5*p3[j])/6),tw=l<2?3.4:1.1;put(l,p0,q1,q2,p3,.086,y*tw+h*6,7e5+i*60+Math.round((y>YB-100?y-RS*PR:y)*1.1),(b-y)*tw,d[0]*v,d[1]*v,d[2]*v,l<2?.10:.06,1,0,0,0);}if(b>=YB-1e-6)break;y=b;}
    if(vis>=YB&&cam.Hf>40)for(let s=0;s<3;s++){const R=5.15,a0=s*.55,a1=a0+.55,P=a=>[x,YB+R*Math.sin(a),-5+R*Math.cos(a)],T=a=>[0,R*Math.cos(a)*.55/3,-R*Math.sin(a)*.55/3],A=P(a0),B=P(a1),l=lodOf(A[0],A[1],A[2],h);if(l>=0)put(l,A,add(A,T(a0)),sub(B,T(a1)),B,.15,h*6,8e5+i*4+s,2,d[0]*v,d[1]*v,d[2]*v,0,1,0,0,0);}}}
// ---------- wood and iron
const M4=(o,X=[1,0,0],Y=[0,1,0],Z=[0,0,1])=>new Float32Array([...X,0,...Y,0,...Z,0,...o,1]);
function solids(t,cam){const L=[];if(cam.Hf>28){L.push({cyl:1,mat:0,size:[150,10,10],M:M4([0,YB,-5])},{mat:0,size:[8,330,9],M:M4([-58,YB-120,-6])},{mat:0,size:[8,330,9],M:M4([58,YB-120,-6])},{cyl:1,mat:0,size:[150,13,13],M:M4([0,YB-222,-6.5])});
    const a=.035*Math.sin(t*2.2)+.02*Math.sin(t*3.7),X=[Math.cos(a),Math.sin(a),0],Y=[-Math.sin(a),Math.cos(a),0],pv=[-28.6,YB-2,2.2];if(cam.Hf>90&&t>11.73)L.push({mat:2,size:[34,16.6,.25],M:M4(add(pv,Y,-19.6),X,Y)},{mat:1,size:[.22,11.4,.22],M:M4(add(pv,Y,-5.7),X,Y)});}
  const cy=combY(t);if(cy!==null){const x=CM-HC,y=edgeY(t)+.55+cy,tl=.10+cy*.012,Y=[0,Math.cos(tl),Math.sin(tl)],Z=[0,-Math.sin(tl),Math.cos(tl)],b=[x,y,.5],o=(k,dx=0)=>[b[0]+dx,b[1]+Y[1]*k,b[2]+Y[2]*k];for(let i=-9;i<=8;i++)L.push({mat:1,size:[.16,9,1.0],tp:.62,M:M4(o(4.5,i+.5),[1,0,0],Y,Z)});L.push({mat:1,size:[18.6,3.2,1.9],M:M4(o(10.2),[1,0,0],Y,Z)},{mat:0,size:[4,15,3],M:M4(o(19),[1,0,0],Y,Z)});}
  return L;}
const COMB=[[-.32,8],[-.05,2.7],[.02,2.8],[.1375,0],[.19,0],[.36,15],[.47,14],[.61,3.6],[.6875,0],[.74,0],[.89,10],[1,4.5],[1.1,0],[1.15,0],[1.29,9],[1.41,4.5],[1.5125,0],[1.57,0],[1.69,7],[1.81,4.2],[1.925,0],[1.97,0],[2.1,3.6],[2.22,3.4],[2.3375,0],[2.43,0],[2.86,14],[3.27,60]];
const COMB2=[[14.68,70],[15.27,6],[15.4,0],[15.45,0],[15.64,11],[15.72,8],[15.8125,0],[15.86,0],[16.04,13],[16.13,8],[16.225,0],[16.27,0],[16.38,7],[16.44,5],[16.5,0],[16.55,0],[16.79,13],[16.96,7],[17.05,0],[17.1,0],[17.22,9],...COMB.slice(0,4).map(([t,v])=>[t+DUR,v])];
function combY(t){const K=t<7.82?COMB:COMB2;if(t<K[0][0]||t>K[K.length-1][0])return null;let i=0;while(i<K.length-2&&K[i+1][0]<=t)i++;const[a,p]=K[i],[b,q]=K[i+1],u=clamp((t-a)/(b-a));return q===0&&p>0?p*(1-Math.pow(u,2.1)):lerp(p,q,u*u*(3-2*u));}
function tagCanvas(){const c=document.createElement('canvas');c.width=1440;c.height=704;const g=c.getContext('2d');g.fillStyle='#cdbf9f';g.fillRect(0,0,1440,704);
  for(let i=0;i<1440;i+=4){g.fillStyle=`rgba(90,70,40,${.03+.10*hashOf(i,1)})`;g.fillRect(i,0,2,704);}for(let j=0;j<704;j+=4){g.fillStyle=`rgba(255,250,235,${.04+.13*hashOf(j,2)})`;g.fillRect(0,j,1440,2);}
  g.strokeStyle='#8e2f22';g.lineWidth=9;g.setLineDash([34,20]);g.strokeRect(38,38,1364,628);g.setLineDash([]);g.fillStyle='#24150e';g.textAlign='center';g.font='italic 400 262px "Playfair Display"';g.fillText('S(EP)',720,322);g.font='italic 400 158px "Playfair Display"';g.fillText('Sep The Concept',720,556);return c;}
// ---------- the piece
const film={
  async init(x){opt={slices:+(x.set.slices??4),sm:+(x.set.sm??(x.H<900?1536:3072)),fast:1,fps:x.fps};WW=x.W;HH=x.H;S=x.song;await Promise.all([document.fonts.load('900 40px Vazirmatn','فردا'),document.fonts.load('italic 400 40px "Playfair Display"','S(EP)')]);
    schedule();walk=makeWalk(yOf(R0+20),yOf(rB)+.1);const flat=()=>0;F1=pose(walk,TOUCH+.001,1,flat).legs[1].an;F2=pose(walk,BOTH+.001,1,flat).legs[1].an;
    walk.T.forEach((T,k)=>{if(T>4.48&&T<9.18||T>11.47&&T<14.55){const l=pose(walk,T+.001,1,flat).legs[1].an;STEPS.push([T,l[0],l[1]]);}});
    D=makeDesign(S,DUR,R0+RS,wordGrid('فردا',48),LATIN);lods=mk();GL=LOOM.renderer(x.canvas,WW,HH,{sm:opt.sm});GL.setTag(tagCanvas());},
  frame(t,fi,looks,open){const quick=t>2.27&&t<3.42||t>16.94,shut=quick?1+1.5*smooth(2.36,2.54,t)*(1-smooth(2.91,3.27,t))+1.0*smooth(17.05,17.18,t)*(1-smooth(17.35,17.5,t)):.5,fast=(t>2.27&&t<3.42||t>4.48&&t<4.97||t>DROP-.02&&t<11.73||t>16.94)?opt.fast:1,N=Math.max(1,Math.round(looks*fast)),K=Math.min(Math.round(opt.slices*fast*(fast>1?1.5:1)),N),fps=opt.fps;GL.begin();const seed=fi+1,rA_=hashOf(seed,1);let n=0;
    for(let s=0;s<K;s++){const ts=clamp(t+((s+.5)/K-.5)*shut*open/fps,0,DUR);ye=edgeY(ts);landAt(ts);const cm=camera(ts),up=ts<4.5375?0:ts<7.82?.52*outBack(clamp((ts-4.5375)/.26),2)+.48*smooth(4.7,5.31,ts):1-smooth(12.55,14.2,ts);
      const lift=ts>15.39?Math.max(0,edgeSmooth(ts)-yOf(rB)):0,gz=(x,y)=>disp(x,y,ts)+2.1*(1-Math.min(1,up)),P=pose(walk,ts,up,gz);manCells=null;P.on=ts>=4.5375;P.thick=ts<7.82?clamp(.3+.7*(ts-4.5375)/.3):1;
      if(lift>0){const mv=p=>add(p,[0,lift,0]);for(const k of['hip','chest','neck','head'])P[k]=mv(P[k]);P.legs.forEach(l=>{for(const k of['h','kn','an','toe'])l[k]=mv(l[k]);});P.arms.forEach(l=>{for(const k of['sh','el','ha'])l[k]=mv(l[k]);});}
      if(!P.on&&ts>1.98){manCells=new Map();const halo=[],q=pose(walk,Math.floor(ts*15)/15,0,()=>0),sh=flatShapes(q),m=q.hip;for(let r=Math.floor((m[1]-12)/PR);r<(m[1]+13)/PR;r++)for(let c=Math.floor(m[0]+HC-9);c<m[0]+HC+10;c++){const x=c-HC,y=r*PR;for(const[a,b,R,col]of sh){const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy,u=l?clamp(((x-a[0])*dx+(y-a[1])*dy)/l):0,ds=Math.hypot(x-a[0]-dx*u,y-a[1]-dy*u);if(ds<R)manCells.set(r*W+c,col);else if(ds<R+1.05)halo.push(r*W+c);}}for(const i of halo)if(!manCells.has(i)&&D.pat[i]!==WEL)manCells.set(i,IVO);}
      build(ts,cm,P);GL.upload(lods);const list=solids(ts,cm),cnt=Math.floor(N*(s+1)/K)-Math.floor(N*s/K),day=1+.25*smooth(8.79,10.94,ts)+.45*smooth(DROP,DROP+.25,ts)*(1-smooth(11.73,13.87,ts));
      for(let j=0;j<cnt;j++,n++){const g1=(n+.5)/N,a1=2*Math.PI*((n*.61803399+rA_)%1),q1=(n*.7548777+rA_)%1,q2=(n*.5698403+hashOf(seed,2))%1,lr=Math.sqrt(g1)*cm.ap*cm.Hf/100;
        const c2=mats(cm,(q1*2-1)*1.15/WW,(q2*2-1)*1.15/HH,Math.cos(a1)*lr,Math.sin(a1)*lr);
        // sun: a low window on the left. sky: any direction in front of the carpet
        const tl=cm.pit/90,Lb=norm([-.78,.50+.16*tl,.46+.02*tl]),b=2*Math.PI*((n*.7548777+.3+rA_)%1),br=Math.sqrt((n*.61803+.1)%1)*.05,t1=norm(cross(Lb,[0,0,1])),t2=cross(Lb,t1),L0=norm(add(add(Lb,t1,Math.cos(b)*br),t2,Math.sin(b)*br));
        const c3=2*Math.PI*((n*.61803399+hashOf(seed,3))%1),sr=Math.sqrt((n+.5)/N)*.94,L1=norm([Math.cos(c3)*sr,Math.sin(c3)*sr,Math.sqrt(1-sr*sr)]);
        const sp=smooth(20,55,cm.pit),fy=norm([cm.f[0],cm.f[1],0]),ce=[cm.tg[0]+sp*cm.Hf*.5*fy[0],cm.tg[1]+sp*cm.Hf*.5*fy[1],0],R=lerp(cm.Hf*.60,cm.Hf*1.25,sp)+3,dep=Math.max(R*1.6,40),m0=ortho(L0,ce,R,dep),m1=ortho(L1,ce,R,dep),tx=R*2/opt.sm;
        GL.sample(c2,{m0,m1,L0,L1,b0:(.05+tx*1.6)/dep/2,b1:(.08+tx*4)/dep/2,key:[3.75,2.75,1.72],sky:mul([.66,.76,.92],1+.25*sp),amb:mul([.12,.105,.105],1+.5*sp),fog:[cm.hz,cm.dist*.8,0,0],haze:[.62*day,.43*day,.27*day],wall:[46,YB,ye,lerp(1,.22,sp)]},list,1/N);}}
    GL.end(1.1,seed*97,.75);}};
scene({beat:0.55,idle:7,live:1,init:x=>film.init(x),frame:(t,i,n,open)=>film.frame(t,i,n,open)});
})();
