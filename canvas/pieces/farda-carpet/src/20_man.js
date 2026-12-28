// The small man: footfalls on the road, two-bone legs and arms, a body crocheted from rings of knots.
const MAN = (() => {
const {roadX,PR,MAD,IND,WAL,IVO,WEL,TAN,LIN,DYE}=DESIGN;
const v3={add:(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],mul:(a,k)=>[a[0]*k,a[1]*k,a[2]*k],len:a=>Math.hypot(a[0],a[1],a[2]),norm:a=>{const l=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/l,a[1]/l,a[2]/l];},cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],mix:(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k]};
const {add,sub,dot,mul,len,norm,cross,mix}=v3;
// the road by its length
const Y0=20,DY=.25,cum=[0];for(let i=1;i<1000;i++){const y=Y0+i*DY;cum.push(cum[i-1]+Math.hypot(DY,roadX(y)-roadX(y-DY)));}
const yAt=d=>{let a=0,b=cum.length-1;while(b-a>1){const m=(a+b)>>1;cum[m]<=d?a=m:b=m;}return Y0+DY*(a+(d-cum[a])/(cum[b]-cum[a]));},dAt=y=>{const f=(y-Y0)/DY,i=Math.floor(f);return lerp(cum[i],cum[i+1],f-i);};
const L=8.2;
const TOUCH=10.175,BOTH=10.725,GO=11; // the foot meets the threads, both feet stand on them, the rows shoot up
/** T: when foot k lands, D: where on the way (by length), A: when that foot starts to move. After the last row the way turns and runs along the edge. */
function makeWalk(edgeY,endY){const E=dAt(edgeY),T=[],D=[],A=[],add=(t,d,a)=>{T.push(t);D.push(d);A.push(a??T[T.length-2]??t-.5);};
  const s1=[-1.1,-.55,0,.55,1.1,1.65,2.2,2.75,3.3,3.85,4.4,4.95,5.5,6.05,6.6,7.15,7.7,8.25],n=s1.length;s1.forEach((t,i)=>add(t,E-7.6-(n-1-i)*7));
  add(8.8,E-2.5);add(TOUCH,E+3.3,8.89);const hold=T.length-1;add(BOTH,E+4.7,10.26);
  const s2=[11.55,12.1,12.65,13.2,13.75,14.3,14.85,15.4],e=dAt(endY)-.2;s2.forEach((t,i)=>add(t,lerp(E+4.7,e,(i+1)/s2.length),i?undefined:GO));
  [15.95,16.5,17.05,17.6,18.15].forEach((t,i)=>add(t,e+1.2+i*3.3));return {T,D,A,hold,e,E};}
function pose(w,t,up,groundZ){ // up: 0 lies in the picture, 1 stands on the carpet
  const {T,D,A,hold,e}=w;let k=2;while(k<T.length-1&&T[k]<=t)k++;const u=clamp((t-A[k])/(T[k]-A[k]));let f=smooth(.04,.98,u),g=u*.7+.3*smooth(0,1,u);const onS=(.45*smooth(9.08,9.43,t)+.55*smooth(10.04,10.25,t))*(1-smooth(11,11.47,t)); // arms out for balance
  if(k===hold){f=.89*smooth(8.89,9.34,t)+.11*smooth(9.96,10.16,t);g=.44*smooth(8.81,9.28,t)+.05*Math.exp(-Math.pow((t-9.4875)/.07,2))+.06*Math.exp(-Math.pow((t-9.9)/.07,2))+.56*smooth(10.06,10.23,t);}else if(k===hold+1)g=smooth(0,1,u);
  const dA=D[k-1],dB=lerp(D[k-2],D[k],f),bd=lerp((D[k-2]+D[k-1])/2,(D[k-1]+D[k])/2,g),step=D[k]-D[k-2];
  const at=d=>{if(d>e)return[roadX(yAt(e))+d-e,yAt(e),0];const y=yAt(d);return[roadX(y),y,0];},p=at(bd),q=at(Math.min(e,bd)+1),q0=at(Math.min(e,bd)-1.5),hd=norm(sub(bd>e?at(e):q,q0));
  const U=norm(mix([0,1,0],[0,0,1],up)),Ff=[1,0,0];let F=norm(mix(Ff,hd,up));F=norm(sub(F,mul(U,dot(F,U))));const S=cross(F,U),side=k%2?1:-1,lat=.95; // side: the foot in the air
  const gz=q=>groundZ(q[0],q[1])+.55,foot=(d,s,lift)=>{let q=at(d);q=add(q,S,s*lat*lerp(.35,1,up));q[2]=q[2]*(1-up)+gz(q);return add(q,U,.55+lift);};
  // the foot swings out over nothing, taps a thread on two hits, then takes the weight on the third
  const KL=[[8.89,0],[9.1,2.1],[9.34,1.5],[9.38,1.5],[9.4875,0],[9.53,0],[9.66,1.0],[9.79,1.15],[9.9,0],[9.93,0],[10.02,1.35],[10.1,1.3],[TOUCH,0],[99,0]];
  const tap=()=>{let i=0;while(KL[i+1][0]<=t)i++;const[p,v]=KL[i],[q,w]=KL[i+1],u=clamp((t-p)/(q-p));return w===0&&v>0?v*(1-u*u):lerp(v,w,smooth(0,1,u));};
  const lift=k===hold?(t<KL[0][0]?0:tap()):Math.sin(Math.PI*f)*Math.min(2.0,.25+Math.abs(step)*.13);
  const fs=foot(dA,-side,0),fa=foot(dB,side,lift);const load=k===hold?0:k===hold+1?smooth(TOUCH,TOUCH+.18,t):1; // weight goes over to the foot that landed last
  const z0=gz(at(D[k-2])),z1=gz(at(dA)),zg=k===hold?lerp(z1,z0,.5):lerp(z0,z1,smooth(0,.35,clamp((t-T[k-1])/.6)));const base=add([p[0],p[1],lerp(gz(p),zg,up)],U,.55);
  const off=Math.min(L*.9,Math.abs(bd-dA)),hipH=Math.sqrt(Math.pow(L*.985,2)-off*off*(up+(1-up)*.55))-.75*onS-(k===hold?.85*(Math.exp(-Math.pow((t-9.4875)/.10,2))+Math.exp(-Math.pow((t-9.9)/.10,2))):0);
  let hip=add(base,U,hipH);const lean=.07+(k===hold?.10*smooth(9.08,9.48,t):0)-.05*onS;
  const ik=(A,B,l1,l2,pole)=>{let d=sub(B,A),n=len(d);n=Math.min(n,(l1+l2)*.999);const e=norm(d),x=(n*n+l1*l1-l2*l2)/(2*n),h=Math.sqrt(Math.max(0,l1*l1-x*x));let pl=sub(pole,mul(e,dot(pole,e)));pl=norm(pl);return[add(add(A,e,x),pl,h),add(A,e,n)];};
  const tip=k===hold?.62*smooth(9.13,9.38,t)*(1-smooth(10.1,10.175,t)):0; // the toes point down to feel for the thread
  const legs=[[side,fa,tip],[-side,fs,0]].map(([s,ft,tp])=>{const h=add(hip,S,s*.95*lerp(.35,1,up)),[kn,an]=ik(h,ft,L/2,L/2+.05,F);return{s,h,kn,an,toe:add(add(an,F,1.75),U,-.1-tp*1.5)};});
  const up1=norm(add(U,F,lean)),chest=add(hip,up1,5.0),neck=add(hip,up1,6.0),nod=.62*smooth(8.84,9.23,t)*(1-smooth(11.04,11.5,t)),turn=.5*Math.sin(clamp((t-15.48)/1.0)*Math.PI)*0,head=add(add(neck,norm(add(U,F,lean*.4+nod*.35)),1.7),F,.15+nod*.5);
  const sw=dot(sub(fa,fs),F)*side/7,wob=onS*Math.sin(t*15)*.35;const arms=[1,-1].map(s=>{const sh=add(chest,S,s*2.0*lerp(.45,1,up)),spread=onS*(.95+.1*s*wob);const hand=add(add(add(sh,U,-4.7+spread*4.4+s*wob),F,-s*sw*2.6*(1-onS)+.3+onS*.9*s),S,s*(.6+spread*4.0)),[el,ha]=ik(sh,hand,2.5,2.5,add(mul(F,-1),S,s*.3));return{s,sh,el,ha};});
  return {U,F,S,hip,chest,neck,head,legs,arms,up1,turn,nod,p,k};
}
/** Capsules for the woven, flat man: back to front. */
function flatShapes(P){const far=x=>x.s>0?-1:1,o=[];const A=[...P.arms].sort((a,b)=>far(a)-far(b)),G=[...P.legs].sort((a,b)=>far(a)-far(b));
  const arm=(a,c)=>{o.push([a.sh,a.el,.95,c],[a.el,a.ha,.85,c],[a.ha,a.ha,.8,TAN]);},leg=(l,c)=>{o.push([l.h,l.kn,1.05,c],[l.kn,l.an,.9,c],[l.an,l.toe,.85,MAD]);};
  // a shorter coat, a lighter near arm and a round head, so that a figure of twenty rows reads as a man walking
  arm(A[0],WAL);leg(G[0],WAL);leg(G[1],WAL);o.push([add(P.hip,P.U,1.1),P.chest,2.25,IND],[add(P.hip,P.F,-1.0),add(P.hip,P.F,1.0),1.35,IND],[P.neck,P.head,1.5,TAN],[add(P.head,P.F,.9),add(P.head,P.F,.9),1.0,TAN],[add(add(P.head,P.U,1.5),P.F,-.5),add(add(P.head,P.U,1.5),P.F,.2),1.7,WAL],[add(add(P.head,P.U,.3),P.F,-1.5),add(add(P.head,P.U,.3),P.F,-1.5),1.15,WAL],[add(P.neck,P.F,.6),add(add(P.neck,P.F,-4.2),P.U,.7),.75,MAD]);arm(A[1],LIN);return o;}
/** Knots of the doll. knot(P0,P1,P2,P3,r,colour,Bref,seed) */
function doll(P,knot,thick,t){const {U,F,S}=P;let id=5e5;const c0=P.hip,sq=p=>thick>=1?p:sub(p,mul(S,dot(sub(p,c0),S)*(1-thick)));
  const ring=(C,ax,e1,R,col,h=1,cut)=>{const e2=cross(ax,e1),n=Math.max(4,Math.round(2*Math.PI*R/1.02)),o=(id%2)*.5;for(let j=0;j<n;j++){id++;const m=(j+o+.5)/n*2*Math.PI,a=m-Math.PI/n*1.02,b=m+Math.PI/n*1.02;const pt=(q,r)=>sq(add(add(C,e1,Math.cos(q)*r),e2,Math.sin(q)*r));
      const co=typeof col==='function'?col(m):col;knot(pt(a,R*.86),pt(lerp(a,m,.12),R+.62),pt(lerp(b,m,.12),R+.62),pt(b,R*.86),.43*h,co,ax,id);}};
  const limb=(A,B,Ra,Rb,col,g=.80,ref=F)=>{const d=sub(B,A),l=len(d),ax=norm(d);let e1=norm(sub(ref,mul(ax,dot(ref,ax))));const n=Math.max(1,Math.round(l/g));for(let i=0;i<=n;i++)ring(add(A,ax,l*i/n),ax,e1,lerp(Ra,Rb,i/n),col);};
  for(const l of P.legs){limb(l.h,l.kn,1.0,.85,WAL);limb(l.kn,l.an,.85,.7,WAL);limb(add(l.an,sub(l.kn,l.an),.10),add(l.an,sub(l.kn,l.an),.32),.98,.92,MAD);limb(add(l.an,F,-.45),l.toe,.82,.62,MAD,.62,U);}
  const sk=mul(add(sub(P.legs[0].kn,P.legs[0].h),sub(P.legs[1].kn,P.legs[1].h)),.5),sp=Math.abs(dot(sub(P.legs[0].kn,P.legs[1].kn),F));limb(add(P.hip,sk,.62),P.hip,2.35+sp*.16,2.1,IND);limb(P.hip,P.chest,2.1,1.75,IND);ring(add(P.hip,P.up1,.7),P.up1,F,2.12,MAD,1.1);limb(P.chest,P.neck,1.6,.8,IND,.6);
  for(const a of P.arms){limb(a.sh,a.el,.75,.65,IND);limb(a.el,a.ha,.62,.5,IND);ring(add(a.ha,U,-.3),U,F,.35,TAN);}
  const hf=norm(add(mul(F,Math.cos(P.turn)),S,Math.sin(P.turn))),HU=norm(add(U,F,.05+P.nod*.75));const face=m=>Math.cos(m)>.15?TAN:WAL;
  [[-.9,.9],[-.15,1.32],[.6,1.42]].forEach(([h,R])=>ring(add(P.head,HU,h),HU,hf,R,face));[[1.25,1.42],[1.9,1.1],[2.35,.55]].forEach(([h,R])=>ring(add(P.head,HU,h),HU,hf,R,WAL,1.05));
  // curls
  const hs=cross(HU,hf);for(let i=0;i<46;i++){const a=hashOf(i,31)*6.283,q=hashOf(i,32),el=q*1.75-.55,ce=Math.cos(el),fr=Math.cos(a);if(el<.55&&fr>.1)continue;const nrm=norm(add(add(mul(hf,fr*ce),hs,Math.sin(a)*ce),HU,Math.sin(el))),C=add(add(P.head,HU,.75),nrm,1.62),t1=norm(cross(nrm,[.3+hashOf(i,33),.5,hashOf(i,34)-.5])),t2=cross(nrm,t1),w=.75+.35*hashOf(i,35),b=.03*Math.sin(t*9+i);
    knot(sq(add(C,t1,-w*.6)),sq(add(add(C,nrm,1.1+b),t2,.9*w)),sq(add(add(C,nrm,1.2+b),t2,-.9*w)),sq(add(C,t1,w*.6)),.27,WAL,t2,9.3e5+i,4);}
  // the red scarf
  for(let i=0;i<7;i++){const a=add(add(P.neck,U,.1),F,-.9),sd=(i-3)*.28,wv=Math.sin(t*7+i*.35),w2=Math.sin(t*7-1.3+i*.35);const p=(b,u,s)=>sq(add(add(add(a,F,-b),U,u),S,s+sd));knot(p(0,0,0),p(1.6,.5+.4*wv,.2*w2),p(3.2,-.4+.8*w2,.5*wv),p(4.8,-1.2+1.1*wv,.5*w2),.26,MAD,S,9e5+i,5);}
  for(let j=0;j<8;j++){const m=j/8*6.283,q=(j+1)/8*6.283,R=1.25,pt=(x,r)=>sq(add(add(add(P.neck,U,.35),F,Math.cos(x)*r),S,Math.sin(x)*r));knot(pt(m,R),pt(lerp(m,q,.3),R+.3),pt(lerp(m,q,.7),R+.3),pt(q,R),.42,MAD,U,9.1e5+j);}
}
return { makeWalk, pose, flatShapes, doll, v3, TOUCH, BOTH, GO };
})();
