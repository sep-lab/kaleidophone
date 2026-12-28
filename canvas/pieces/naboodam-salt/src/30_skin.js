// The skin of the daf, made once: a tile of pores and fibres (its normals and its tone) and the whole drum: veins, scratches, stains.
const SKIN = (() => {
const TILE_FS = `#version 300 es
precision highp float;precision highp int;uniform vec2 R;out vec4 o;
uint H(uint x){x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;return x;}
float h(ivec2 c,int s){return float(H(uint(c.x)+H(uint(c.y)+H(uint(s)))))/4294967295.;}
int im(int a,int b){return ((a%b)+b)%b;}
// noise that repeats after per cells, -1 to 1 or so
float vn(vec2 p,ivec2 per,int s){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
 #define G(a,b) h(ivec2(im(i.x+a,per.x),im(i.y+b,per.y)),s)
 return (mix(mix(G(0,0),G(1,0),f.x),mix(G(0,1),G(1,1),f.x),f.y)-.5)*3.4;}
// turned by whole steps, so that it still repeats
float fib(vec2 u){vec2 q=vec2(2.*u.x+u.y,-u.x+2.*u.y);return 1.-abs(vn(q*vec2(9.,24.),ivec2(9,24),3)*.8+vn(q*vec2(17.,45.),ivec2(17,45),4)*.45);}
float fib2(vec2 u){vec2 q=vec2(u.x-2.*u.y,2.*u.x+u.y);return 1.-abs(vn(q*vec2(48.,18.),ivec2(48,18),5)*.8+vn(q*vec2(90.,34.),ivec2(90,34),6)*.4);}
float pores(vec2 u){vec2 p=u*39.;ivec2 c=ivec2(floor(p));float m=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 g=c+ivec2(x,y),k=ivec2(im(g.x,39),im(g.y,39));vec2 q=vec2(g)+vec2(h(k,11),h(k,12));float r=mix(3.5,8.5,h(k,13))/2048.*39.;vec2 d=(p-q)*vec2(1.,1.25);m=max(m,exp(-dot(d,d)/(r*r)*1.4));}return m;}
float height(vec2 u){return .55*clamp(fib(u),-1.,1.)+.32*clamp(fib2(u),-1.,1.)+.275*vn(u*11.,ivec2(11),7)+.12*vn(u*330.,ivec2(330),8)-1.5*pores(u);}
void main(){vec2 u=gl_FragCoord.xy/R;u.y=1.-u.y;float e=1./2048.;float dx=height(u+vec2(e,0))-height(u-vec2(e,0)),dy=-(height(u+vec2(0,e))-height(u-vec2(0,e)));
 float a=.5+.10*vn(u*22.,ivec2(22),9)+.05*vn(u*210.,ivec2(210),10)-.22*pores(u)+.05*(fib(u)-.5);o=vec4(.5+dx*.475,.5+dy*.475,a,1.);}`;
// the whole drum on one canvas: red the veins, green the scratches, blue the stains
function drum(size) {
  const n = 4096, k = size / n, mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d'); g.scale(k, k); g.lineCap = g.lineJoin = 'round'; return [c, g]; }, r = rng(21), norm = () => Math.sqrt(-2 * Math.log(1 - r() * .99999)) * Math.cos(6.2831853 * r()), un = (a, b) => a + (b - a) * r();
  // one vein: a wandering line that thins and splits
  const branch = (g, p, a, w, L, lev) => { const step = 7, N = Math.floor(L / step), a0 = a; let turn = 0; for (let i = 0; i < N; i++) { turn = .84 * turn + norm() * .040 - .012 * (a - a0); a += turn; const q = [p[0] + step * Math.cos(a), p[1] + step * Math.sin(a)], ww = w * (1 - .55 * i / N); g.strokeStyle = `rgb(${Math.round(255 * Math.min(1, .35 + .65 * ww / 11))},0,0)`; g.lineWidth = Math.max(1, ww); g.beginPath(); g.moveTo(p[0], p[1]); g.lineTo(q[0], q[1]); g.stroke(); p = q; if (lev < 4 && r() < .017 * (1 + .3 * lev) && i > 4) branch(g, p, a + (r() < .5 ? 1 : -1) * un(.45, .95), ww * un(.45, .72), (L - i * step) * un(.4, .8), lev + 1); } };
  const [vc, vg] = mk(), [cc, cg] = mk(), [out, g] = mk(); vg.globalCompositeOperation = cg.globalCompositeOperation = 'lighten';
  for (const [x, y, a, w, L] of [[.10, .30, .25, 13, 3000], [.34, .02, 1.25, 12, 2900], [.95, .42, 2.75, 12, 2600], [.62, .99, -1.9, 13, 2800], [.05, .72, -.25, 10, 2300], [.80, .05, 2.0, 9, 1900]]) branch(vg, [x * n, y * n], a, w, L, 0);
  for (let i = 0; i < 150; i++) branch(cg, [r() * n, r() * n], r() * 6.28, un(1.6, 3.6), un(260, 900), 2);
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#000'; g.fillRect(0, 0, size, size); g.globalCompositeOperation = 'lighter';
  for (const [b, a] of [[2.2, .65], [9, .6]]) { g.filter = `blur(${b * k}px)`; g.globalAlpha = a; g.drawImage(vc, 0, 0); } g.globalCompositeOperation = 'lighten'; g.filter = `blur(${1.6 * k}px)`; g.globalAlpha = .62; g.drawImage(cc, 0, 0); g.filter = 'none'; g.globalAlpha = 1;
  g.setTransform(k, 0, 0, k, 0, 0); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 230; i++) { const x = r() * n, y = r() * n, a = .6 + .9 * norm(), L = -Math.log(1 - r() * .999) * 260 + 40, b = norm() * .12; g.strokeStyle = `rgb(0,${Math.round(un(60, 255))},0)`; g.lineWidth = r() < .85 ? 1.5 : 2.5; g.beginPath(); for (let j = 0; j < 14; j++) { const t = L * j / 13, d = (t / L - .5) ** 2 * L * b, X = x + Math.cos(a) * t - Math.sin(a) * d, Y = y + Math.sin(a) * t + Math.cos(a) * d; if (j) g.lineTo(X, Y); else g.moveTo(X, Y); } g.stroke(); }
  // stains, half a thousand cells wide: a darker line of the spine, worn pale where the hand hits, old rings of water
  const m = 512, lat = (f, s, ax = 1) => { const a = new Float32Array((f + 2) * (f + 2)); for (let i = 0; i < a.length; i++) a[i] = hashOf(i, s) - .5; return (u, v) => { const x = u * f, y = Math.min(v * ax, 1) * f, i = x | 0, j = y | 0, p = x - i, q = y - j, P = p * p * (3 - 2 * p), Q = q * q * (3 - 2 * q), o = j * (f + 2) + i; return ((a[o] * (1 - P) + a[o + 1] * P) * (1 - Q) + (a[o + f + 2] * (1 - P) + a[o + f + 3] * P) * Q) * 3.4; }; }, N1 = lat(5, 1), N2 = lat(14, 2), N3 = lat(70, 3), N4 = lat(17, 4), rings = []; for (let i = 0; i < 16; i++) rings.push([un(-.9, .9), un(-.9, .9), un(.02, .09), r() < .4 ? 1 : 0, r()]);
  const s = document.createElement('canvas'); s.width = s.height = m; const sg = s.getContext('2d'), im = sg.createImageData(m, m); for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const u = i / m, v = j / m, x = u * 2 - 1, y = v * 2 - 1; let b = .075 * N1(u, v) + .045 * N2(u, v) + .03 * N3(u, v) - .16 * Math.exp(-(((x * .96 + y * .28 + .12) / .11) ** 2)) * (1 + .35 * N4(u, v)) + .10 * Math.exp(-(((Math.hypot(x, y - .05) - .20) / .20) ** 2)) - .22 * clamp((Math.hypot(x, y) - .80) / .2); for (const [cx, cy, R, ring, d] of rings) { const e = Math.hypot(x - cx, y - cy); b -= .07 * Math.exp(-(((e - R) / .006) ** 2)) * ring + (e < R ? .05 * d : 0); } im.data[(j * m + i) * 4 + 2] = 255 * clamp(.5 + b * (b < 0 ? .72 : 1)); im.data[(j * m + i) * 4 + 3] = 255; }
  sg.putImageData(im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(s, 0, 0, size, size); return out;
}
return { TILE_FS, drum };
})();
