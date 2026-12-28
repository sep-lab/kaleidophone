// The carpet as a grid of knots: one number per knot. The two borders are the drum score of these eight bars, bottom to top.
const DESIGN = (() => {
const W=97,HC=48,PR=0.86,ROWS=264,R0=150,RS=98; // R0: rows woven at frame 0. RS: rows woven in the whole reel (the loop repeats the patch at the edge)
const MAD=0,IND=1,WAL=2,IVO=3,WEL=4,GRE=5,LIN=6,TAN=7;
const hex=h=>[1,3,5].map(i=>Math.pow(parseInt(h.slice(i,i+2),16)/255,2.2));
// how much one dye varies from knot to knot: green and blue channel
const VARY=[.30,.22,.16,.07,.16,.22,.2,.1];
const DYE=['#7a2c20','#1d2c46','#36241b','#c6b48e','#a67830','#4a5234','#4d6679','#9c7650'].map(hex);
const CM=64; // column in the middle of the macro
const roadX=y=>{const a=14*Math.sin(2*Math.PI*(y-80)/80),b=-11+2.5*smooth(150,200,y);return lerp(a,b,smooth(132,150,y));};
const pat=new Uint8Array(W*ROWS),under=new Uint8Array(W*ROWS),mot=new Int16Array(W*ROWS).fill(-1),water=new Float32Array(W*ROWS);
const motifs=[];
const RING=[MAD,MAD,IVO,IVO,WAL,WEL,WEL,WAL,MAD,MAD,IVO,IND,IND];
const GOAT=['..#...#......','...#..#......','...####......','.######.....#','##o####....#.','...#########.','...#+#+#+###.','...#########.','...##....##..','...#.#...#.#.','...#.#...#.#.'];
const BIRD=['...##......','..#o#......','.####......','...##....##','...######..','...#+#+##..','....####...','.....#.....','....##.....'];
const STAR=['....#....','.#..#..#.','..#####..','..#ooo#..','###o+o###','..#ooo#..','..#####..','.#..#..#.','....#....'];
function art(rows,m){const o=[];rows.forEach((s,j)=>[...s].forEach((ch,i)=>{const k='#o+'.indexOf(ch);if(k>=0)o.push([i-(s.length>>1),rows.length-1-j,m[k]]);}));return o;}
function tree(m,h=19){const o=[];for(let y=0;y<h;y++){o.push([0,y,m[0]]);if(y<3)o.push([1,y,m[0]],[-1,y,m[0]]);}
  [[4,6],[7,6],[10,5],[13,4],[16,2]].forEach(([y,L])=>{for(const s of[-1,1]){for(let k=1;k<=L;k++){o.push([s*k,y+(k>>1),m[0]]);if(k<L)o.push([s*k,y+(k>>1)+1,m[1]]);}o.push([s*L,y+(L>>1)+1,m[2]]);}});o.push([0,h,m[2]],[1,h-1,m[2]],[-1,h-1,m[2]],[0,h+1,m[2]]);return o;}
function cypress(m){const w=[0,0,2,3,4,4,4,4,4,3,3,2,2,1,1,0,0],o=[];w.forEach((q,y)=>{for(let x=-q;x<=q;x++)o.push([x,y,y<2?m[2]:(Math.abs(x)===q?m[0]:((Math.abs(x)+y)%3===0?m[1]:m[0]))]);});return o;}
function mount(w,h,m){const o=[];for(let y=0;y<h;y++){const q=Math.round(w*(1-Math.floor(y/2)*2/h));for(let x=-q;x<=q;x++)o.push([x,y,Math.abs(x)>=q-0?m[2]:Math.abs(x)===q-3?m[1]:m[0]]);}return o;}
function makeDesign(S,dur,RF,word,latin){
  const set=(r,c,k)=>{if(r>=0&&r<ROWS&&c>=0&&c<W)pat[r*W+c]=k;},get=(r,c)=>pat[r*W+c];
  const tr=r=>r/RF*dur,rt=t=>t/dur*RF; // row to reel time and back
  const kicks=S.strong('kick',.5).filter(x=>x[0]>-1.2&&x[0]<dur+1.5).map(x=>[rt(x[0]),x[1]]),sn=S.strong('snare',.55).map(x=>[rt(x[0]),x[1]]),hat=S.strong('hat',.25).map(x=>rt(x[0]));
  for(let r=0;r<ROWS;r++)for(let c=0;c<W;c++){const s=Math.min(c,W-1-c),y=r*PR,x=c-HC;let k=MAD;
    if(s<2)k=WAL;else if(s<4)k=((r+s)%6+6)%6<3?IVO:MAD;else if(s===4)k=WAL;
    else if(s<14){k=IND;let best=9,bi=0;kicks.forEach(([rk,v],i)=>{const d=Math.abs(s-9)+Math.abs(r-Math.round(rk)),R=2+Math.round(v*2.4);if(d<=R&&d-R*.01<best){best=d;bi=i;}});
      if(best<9){const a=[WEL,MAD,IVO][bi%3],b=[MAD,IVO,WEL][bi%3];k=best===0?b:best<=1?WAL:best<=2?b:a;}
      else if((s===5||s===13)&&hat.some(h=>Math.round(h)===r))k=IVO;
      else for(const[rs]of sn){const e=Math.abs(r-Math.round(rs)),f=Math.abs(s-9);if(e+f<=3&&(e===f||f===0))k=LIN;}
    }else if(s===14)k=WAL;else if(s<18){const q=((r%6)+6)%6,h=q<3?q:5-q;k=s-15<=h-0?WEL:WAL;}else if(s===18)k=IVO;
    else{ // field: madder ground, stepped hills in green and walnut, a lake, a road
      const st=Math.floor(r/2)*2;const hill=(cx,cr,w,h)=>{const d=(st-cr);return d>=0&&d<h&&Math.abs(x-cx)<=w*(1-d/h);},line=(cx,cr,w,h)=>{const d=st-cr;return d>=0&&d<h&&Math.abs(Math.abs(x-cx)-w*(1-d/h))<1.6;};
      for(const[cx,cr,w,h,a,b]of[[-30,72,18,28,GRE,WEL],[31,76,16,26,WAL,IVO],[31,50,18,26,GRE,IVO],[-6,54,16,20,WAL,IVO]]){if(hill(cx,cr,w,h))k=a;if(line(cx,cr,w,h))k=b;}
      const lx=(x+15)/(13.5+1.2*Math.sin(st*.5)),ly=(st-119)/19,L=lx*lx+ly*ly;if(L<1&&x<roadX(y)-7){k=L>.80?IVO:IND;if(L<=.8)water[r*W+c]=smooth(.8,.5,L)*.75+.25;}
      if(r<=R0+19){const d=Math.abs(x-roadX(Math.floor(r/2)*2*PR));if(d<5.6)k=d>4.6?WAL:((r*3+c*5)%17===0?TAN:(((r>>1)+(x>roadX(y)?1:0))%5===0?TAN:WEL));}
    }
    pat[r*W+c]=k;}
  // the diamond in the macro, twice, RS rows apart
  for(const cr of[R0+1,R0+1+RS])for(let r=cr-20;r<=cr+14;r++)for(let c=CM-14;c<=CM+13;c++){const d=Math.abs(c-CM)+Math.abs(r-cr);if(d<=13||(Math.abs(c-CM)<=7&&r>=cr-17&&r<=cr+9)){set(r,c,d>13?MAD:d===13?IVO:RING[d]);water[r*W+c]=0;}}
  under.set(pat);
  const put=(list,cx,cr,pop,down=0)=>{const id=motifs.length;motifs.push({cx,cr,pop,down:down||12.72+cr*.003});for(const[i,j,k]of list){const r=cr+j,c=HC+cx+i;if(c>18&&c<W-19&&r>=0&&r<ROWS){pat[r*W+c]=k;if(pop!==null)mot[r*W+c]=id;else under[r*W+c]=k;}}};
  // things that will stand up: [art, x, row, hit]
  put(cypress([GRE,LIN,WAL]),25,115,5.225);put(cypress([IND,WEL,WAL]),24,96,5.5);put(tree([WAL,GRE,IVO],16),-23,142,6.6);put(art(GOAT,[IVO,WAL,MAD]),1,158,7.0125,8.23);
  // things that stay flat
  put(tree([WAL,GRE,IVO],15),-20,84,null);put(art(BIRD,[IVO,MAD,IND]),21,83,null);put(art(GOAT,[IVO,WAL,IND]),8,74,null);put(art(BIRD,[WEL,IND,IVO]),-20,62,null);
  // the word
  const cw=Math.floor(latin[0].length/2);latin.forEach((s,j)=>[...s].forEach((ch,i)=>{if(ch==='#')set(177+latin.length-1-j,HC-cw+i,WEL);}));
  word.forEach((s,j)=>s.forEach((v,i)=>{if(v)set(190+word.length-1-j,HC-Math.floor(s.length/2)+i,IVO);}));
  // small fillers, one for each snare that falls on empty ground
  const free=(r,c,h)=>{if(r>170&&r<232)return false;for(let j=-h;j<=h;j++)for(let i=-h;i<=h;i++)if(get(r+j,c+i)!==MAD||mot[(r+j)*W+c+i]>=0)return false;return true;};
  for(let r=60;r<RF+20;r+=3)for(let q=0;q<3;q++){const c=20+Math.floor(hashOf(r,q,5)*57);if(free(r,c,3)){const k=[IVO,WEL,IND,GRE][Math.floor(hashOf(r,q,6)*4)];[[0,0,WAL],[1,0,k],[-1,0,k],[0,1,k],[0,-1,k]].forEach(([i,j,m])=>set(r+j,c+i,m));}}
  for(let i=0;i<pat.length;i++)if(mot[i]<0)under[i]=pat[i];
  // the loop: the patch at the last edge has to be the patch at the first
  for(let r=R0-16;r<=R0+9;r++)for(let c=CM-7;c<=CM+7;c++){pat[(r+RS)*W+c]=pat[r*W+c];under[(r+RS)*W+c]=under[r*W+c];mot[(r+RS)*W+c]=-1;}
  // abrash: every row's shade follows the loudness of its moment
  const shade=new Float32Array(ROWS);for(let r=0;r<ROWS;r++)shade[r]=.86+.36*clamp(S.env('rms',clamp(tr(r),0,dur)))+.10*Math.sin(r*.21)+.06*(hashOf(r,77)-.5);for(let r=R0-22;r<=R0+9;r++)shade[r+RS]=shade[r];
  return {pat,under,mot,water,shade};
}
const LATIN=['#######....###....######...#####......###..','#######...#####...#######..######....#####.','##.......##...##..##...##..##..###..##...##','##.......##...##..##...##..##...##..##...##','######...##...##..#######..##...##..##...##','######...#######..######...##...##..#######','##.......#######..##.##....##...##..#######','##.......##...##..##..##...##..###..##...##','##.......##...##..##...##..######...##...##','##.......##...##..##...##..#####....##...##'];
function wordGrid(txt,cols){const k=12,c=document.createElement('canvas');c.width=cols*k+400;c.height=900;const g=c.getContext('2d',{willReadFrequently:true});g.font='900 400px Vazirmatn';g.direction='rtl';g.textAlign='center';let m=g.measureText(txt);const f=400*cols*k/(m.actualBoundingBoxLeft+m.actualBoundingBoxRight);g.font=`900 ${f}px Vazirmatn`;m=g.measureText(txt);
  const w=m.actualBoundingBoxLeft+m.actualBoundingBoxRight,h=m.actualBoundingBoxAscent+m.actualBoundingBoxDescent,ky=k*PR;g.fillText(txt,m.actualBoundingBoxLeft,m.actualBoundingBoxAscent);const rows=Math.ceil(h/ky),d=g.getImageData(0,0,c.width,c.height).data,out=[];
  for(let j=0;j<rows;j++){const o=[];for(let i=0;i<cols;i++){let a=0,n=0;for(let y=Math.floor(j*ky);y<(j+1)*ky;y+=2)for(let x=i*k;x<(i+1)*k;x+=2){a+=d[(y*c.width+x)*4+3];n+=255;}o.push(a/n>.5?1:0);}out.push(o);}return out;}
return { W, HC, PR, ROWS, R0, RS, MAD, IND, WAL, IVO, WEL, GRE, LIN, TAN, VARY, DYE, CM, roadX, motifs, RING, makeDesign, LATIN, wordGrid };
})();
