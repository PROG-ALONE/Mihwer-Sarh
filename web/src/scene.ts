/** المشهد الحي: صورة وادٍ حقيقية يعاد إضاؤها كل لحظة بحسب الساعة والموقع. السماء والغيوم والشمس والقمر والنجوم والضباب والماء تُحسب على الجهاز، ولا يُرسل الموقع إلى أحد. */
import { moonAge, type Sun } from './sky.ts';
import { toDate } from './util.ts';
import { calm } from './ui.ts';
type RGB = [number, number, number];
const rgb = (h: string): RGB => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;
const mix3 = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
/* ---------- المنطقة ---------- */
export type Land = 'river' | 'desert' | 'mount' | 'marsh' | 'gulf' | 'green' | 'snow' | 'tropic';
const near = (a: number, b: number, x: number, y: number, r: number): boolean => Math.hypot(a - x, (b - y) * 0.85) < r;
export function landOf(lat = 33.3152, lng = 44.3661): Land {
  if (near(lat, lng, 21.4, 39.85, 1) || near(lat, lng, 24.5, 39.6, 1)) return 'desert';
  if (lat > 29 && lat < 37.5 && lng > 38.7 && lng < 48.6) return lat > 35.4 && lng > 42.4 ? 'mount' : lat < 32.2 && lng > 45.8 ? 'marsh' : lat < 31.6 || lng < 41.5 ? 'desert' : 'river';
  if (lat > 22 && lat < 31 && lng >= 47.4 && lng < 57 && (lng > 49 || lat > 28)) return 'gulf'; if (lat > 12 && lat < 31 && lng > 34.5 && lng < 60) return 'desert'; if (lat > 22 && lat < 31.7 && lng > 29 && lng < 33.5) return 'river';
  if (lat > 31 && lat < 42.5 && lng > 26 && lng < 60) return 'mount'; if (lat > 15 && lat < 33 && lng > -17 && lng <= 34.5) return 'desert'; if (Math.abs(lat) < 20) return 'tropic'; return Math.abs(lat) > 57 ? 'snow' : 'green';
}
/** جفاف، نخيل، مبانٍ (1 قباب ومآذن، 2 أبراج) */
const LOOK: Record<Land, [number, number, number]> = { river: [0.42, 1, 1], desert: [0.95, 0.7, 1], mount: [0.08, 0, 1], marsh: [0.22, 1, 0], gulf: [0.85, 0.8, 2], green: [0, 0, 0], snow: [0, 0, 0], tropic: [0, 1, 0] };
const snowy = (l: Land, lat: number, m: number): boolean => { const w = lat >= 0 ? m === 11 || m <= 1 : m >= 5 && m <= 7; return l === 'snow' ? (lat >= 0 ? m >= 9 || m <= 4 : m >= 3 && m <= 10) : (l === 'mount' && lat > 36.4 && w) || (l === 'green' && Math.abs(lat) > 50 && w); };
/* ---------- الساعة ---------- */
type Key = [number, string, string, string, number, string, number];
/** دقيقة، أعلى السماء، وسطها، أفقها، شدة النهار، لون الضوء، شدته */
const keys = (s: Sun): Key[] => { const i = Math.max(s.i, s.m + 50), noon = (s.rise + s.m) / 2, N: [string, string, string, number, string, number] = ['#02050d', '#071022', '#142238', 0, '#8aa6dc', 0.36]; return [[-900, ...N], [s.f - 30, ...N], [s.f + 8, '#081330', '#22305e', '#7d5a72', 0.08, '#8fa0d8', 0.36], [(s.f + s.rise) / 2, '#1d3468', '#6d6d9e', '#eda27c', 0.34, '#d9a6a8', 0.5], [s.rise + 6, '#3f6fae', '#cfae9f', '#ffc98a', 0.66, '#ffb877', 0.95], [s.rise + 75, '#3a82c8', '#93c4e6', '#f0e2c6', 0.95, '#ffe6c2', 1.2], [noon, '#2468b4', '#6fb0e2', '#cfe6f2', 1, '#fff6e6', 1.34], [s.a, '#2f74ba', '#8abbe0', '#ecdcba', 0.97, '#ffe9c4', 1.26], [s.m - 50, '#3d6ba8', '#d3a78c', '#ffc27a', 0.82, '#ffbf78', 1.08], [s.m - 2, '#2c4180', '#b8606a', '#ff9550', 0.5, '#ff9a5c', 0.72], [(s.m + i) / 2, '#111c48', '#4a3c74', '#b8606a', 0.2, '#a58ac0', 0.4], [i, '#060d24', '#141f42', '#30345a', 0.05, '#7f92cc', 0.38], [i + 50, ...N], [3000, ...N]]; };
export interface Light { a: RGB; b: RGB; c: RGB; lum: number; k: RGB; p: number }
export function lightAt(s: Sun, m: number): Light { const k = keys(s); let i = 0; while (i < k.length - 2 && k[i + 1][0] <= m) i++; const p = k[i], q = k[i + 1], t = Math.max(0, Math.min(1, (m - p[0]) / Math.max(1, q[0] - p[0]))), c = (n: 1 | 2 | 3 | 5): RGB => mix3(rgb(p[n]), rgb(q[n]), t); return { a: c(1), b: c(2), c: c(3), lum: lerp(p[4], q[4], t), k: c(5), p: lerp(p[6], q[6], t) }; }
/** القمر يعبر السماء في موعده: الهلال بعد المغرب، والبدر طوال الليل، والأخير قبل الفجر */
export function moonPos(age: number, s: Sun, m: number): { x: number; y: number } | null { const tr = (s.rise + s.m) / 2 + age * 1440, half = 372; let d = (m - tr) % 1440; if (d > 720) d -= 1440; if (d < -720) d += 1440; const a = (d + half) / (2 * half); return a > -0.03 && a < 1.03 ? { x: a, y: Math.sin(Math.PI * Math.max(0, Math.min(1, a))) } : null; }
export const moonName = (age: number): [string, string] => (age < 0.03 || age > 0.97 ? ['محاق', 'New moon'] : age < 0.2 ? ['هلال', 'Crescent'] : age < 0.3 ? ['تربيع أول', 'First quarter'] : age < 0.46 ? ['أحدب متزايد', 'Waxing gibbous'] : age < 0.54 ? ['بدر', 'Full moon'] : age < 0.7 ? ['أحدب متناقص', 'Waning gibbous'] : age < 0.8 ? ['تربيع أخير', 'Last quarter'] : ['هلال آخر الشهر', 'Old crescent']);
/* ---------- نخيل ومبانٍ بظلالها على صورة الوادي ---------- */
const R = (n: number): number => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
function palm(g: CanvasRenderingContext2D, x: number, y: number, h: number, n: number): void {
  const lean = (R(n) - 0.5) * h * 0.16, X = x + lean, Y = y - h * 0.74; g.lineCap = 'round';
  for (let i = 0; i < 26; i++) { const k = i / 26, px = x + lean * k * k, py = y - h * 0.74 * k, w = h * (0.019 - k * 0.006); g.fillStyle = i % 2 ? '#3a3026' : '#4d4032'; g.beginPath(); g.moveTo(px - w, py); g.lineTo(px - w * 1.35, py - h * 0.03); g.lineTo(px + w * 1.35, py - h * 0.03); g.lineTo(px + w, py); g.fill(); }
  const fr = 24; for (let i = 0; i < fr; i++) { const a = -Math.PI * (-0.16 + 1.32 * ((i * 0.618) % 1)), l = h * (0.3 + 0.08 * R(n + i)), cx = X + Math.cos(a) * l * 0.55, cy = Y + Math.sin(a) * l * 0.8 - h * 0.03, ex = X + Math.cos(a) * l, ey = Y + Math.sin(a) * l * 0.5 + h * 0.12 * Math.abs(Math.cos(a)), c = ['#2b3720', '#3a4727', '#4b5730', '#222c1a'][i % 4]; g.strokeStyle = c; g.lineWidth = h * 0.006; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(cx, cy, ex, ey); g.stroke(); g.lineWidth = h * 0.0034;
    for (let j = 3; j < 24; j++) { const t = j / 24, u = 1 - t, bx = u * u * X + 2 * u * t * cx + t * t * ex, by = u * u * Y + 2 * u * t * cy + t * t * ey, dx = 2 * u * (cx - X) + 2 * t * (ex - cx), dy = 2 * u * (cy - Y) + 2 * t * (ey - cy), L = Math.hypot(dx, dy), nx = -dy / L, ny = dx / L, ll = h * 0.058 * Math.sin(Math.PI * Math.min(1, t * 0.8 + 0.18)); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(bx, by); g.quadraticCurveTo(bx + nx * ll * 0.6 * s + dx / L * ll * 0.4, by + ny * ll * 0.6 * s + dy / L * ll * 0.4, bx + nx * ll * s * 0.8 + dx / L * ll * 0.75, by + ny * ll * s * 0.8 + dy / L * ll * 0.7 + ll * 0.35); g.stroke(); } } }
  g.fillStyle = '#8a5a22'; for (let i = 0; i < 26; i++) { g.beginPath(); g.arc(X + (R(n + i) - 0.5) * h * 0.09, Y + h * (0.03 + R(n + i + 40) * 0.07), h * 0.007, 0, 7); g.fill(); }
}
/** طبقة المنطقة: r,g,b لون، a شفافية. النوافذ لون خاص يضيء ليلاً */
function regionLayer(l: Land): HTMLCanvasElement {
  const c = document.createElement('canvas'), W = 1536, H = 1024; c.width = W; c.height = H; const g = c.getContext('2d')!, [, palms, town] = LOOK[l], win = (x: number, y: number, w: number, h: number): void => { g.fillStyle = '#ff00ff'; g.fillRect(x, y, w, h); };
  if (town === 1) { // بلدة على ضفة البحيرة
    const Y = 331; for (let i = 0; i < 34; i++) { const x = 700 + i * 9 + R(i) * 6, h = 5 + R(i + 7) * 9, w = 8 + R(i + 3) * 8, y = Y + (R(i + 9) - 0.5) * 9; g.fillStyle = ['#b39b7a', '#a08765', '#c4ae8c', '#8f7a5e'][i % 4]; g.fillRect(x, y - h, w, h + 3); g.fillStyle = 'rgba(40,30,22,.4)'; g.fillRect(x + w * 0.62, y - h, w * 0.38, h + 3); if (R(i + 60) > 0.3) win(x + 2, y - h * 0.62, 1.6, 2); if (R(i + 80) > 0.5) win(x + w * 0.5, y - h * 0.5, 1.6, 2); }
    const m = (x: number, k: number): void => { g.fillStyle = '#c2ad86'; g.fillRect(x - 13 * k, Y - 13 * k, 26 * k, 15 * k); g.fillStyle = '#3f8f8c'; g.beginPath(); g.moveTo(x - 9 * k, Y - 12 * k); g.bezierCurveTo(x - 13 * k, Y - 21 * k, x - 4 * k, Y - 24 * k, x, Y - 29 * k); g.bezierCurveTo(x + 4 * k, Y - 24 * k, x + 13 * k, Y - 21 * k, x + 9 * k, Y - 12 * k); g.fill(); g.fillStyle = 'rgba(20,40,44,.35)'; g.beginPath(); g.moveTo(x + 1 * k, Y - 12 * k); g.lineTo(x, Y - 29 * k); g.bezierCurveTo(x + 4 * k, Y - 24 * k, x + 13 * k, Y - 21 * k, x + 9 * k, Y - 12 * k); g.fill(); for (const d of [-19, 19]) { g.fillStyle = '#cbb68f'; g.fillRect(x + d * k - 1.7 * k, Y - 36 * k, 3.4 * k, 38 * k); g.fillRect(x + d * k - 2.8 * k, Y - 29 * k, 5.6 * k, 1.6 * k); g.fillStyle = '#3f8f8c'; g.beginPath(); g.moveTo(x + d * k - 2 * k, Y - 36 * k); g.lineTo(x + d * k, Y - 42 * k); g.lineTo(x + d * k + 2 * k, Y - 36 * k); g.fill(); win(x + d * k - 1, Y - 32 * k, 2, 2); } for (const d of [-7, 0, 7]) win(x + d * k - 1.2, Y - 8 * k, 2.4, 5 * k); }; m(842, 1.15);
  }
  if (town === 2) for (let i = 0; i < 30; i++) { const x = 640 + i * 13 + R(i) * 8, h = 12 + R(i + 5) ** 2 * 60, w = 6 + R(i + 2) * 8, y = 240; g.fillStyle = ['#7d94a6', '#93a6b2', '#6a8296'][i % 3]; g.beginPath(); if (i % 5 === 2) { g.moveTo(x, y); g.lineTo(x + 1, y - h); g.lineTo(x + w * 0.6, y - h * 1.2); g.lineTo(x + w, y); g.fill(); } else g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(20,30,42,.32)'; g.fillRect(x + w * 0.6, y - h, w * 0.4, h); for (let k = 0; k < h / 5; k++) if (R(i * 9 + k) > 0.4) win(x + 1.5 + (k % 3) * 2, y - h + 3 + k * 5, 1.4, 1.6); }
  if (palms) { const P: Array<[number, number, number]> = [[560, 452, 60], [590, 446, 48], [640, 462, 66], [668, 455, 52], [925, 452, 58], [950, 446, 50], [1000, 462, 74], [1030, 455, 60], [612, 545, 120], [585, 556, 104], [1012, 560, 128], [1045, 572, 142], [500, 640, 190], [1100, 650, 200], [380, 660, 240], [1240, 650, 230], [250, 640, 260], [1370, 650, 260]]; P.filter((_, i) => R(i + 2) < palms + 0.05).forEach(([x, y, h], i) => palm(g, x, y, h, i + 3)); }
  return c;
}
/* ---------- المظلّل ---------- */
const FS = `precision highp float;varying vec2 v;uniform vec2 R;uniform vec4 M;uniform float t,lum,pw,age,snow,dry,lit,mo;uniform vec3 A,B,C,K;uniform vec3 S;uniform vec3 N;uniform sampler2D P,Q,L;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;a*=.5;}return s;}
vec3 sky(vec2 u,float y){ // y: 0 أعلى السماء، 1 الأفق
 vec3 c=mix(A,B,smoothstep(0.,.62,y));c=mix(c,C,smoothstep(.5,1.02,y));float asp=R.x/R.y;vec2 d=(u-S.xy)*vec2(asp,1.);float r=length(d),low=1.-smoothstep(0.,.42,S.z);
 if(S.z>-.12){float on=smoothstep(-.12,.02,S.z);vec3 sc=mix(vec3(1.,.96,.86),vec3(1.,.55,.24),low);c+=sc*on*(exp(-r*13.)*.5+exp(-r*4.2)*.17*(.35+low));c=mix(c,mix(vec3(1.5,1.46,1.34),vec3(1.7,1.2,.72),low),smoothstep(.03,.024,r)*on);}
 float st=1.-smoothstep(.02,.32,lum);if(st>0.){vec2 g=u*R/R.y*64.;vec2 id=floor(g);float q=h(id),m=h(id+9.);vec2 o=vec2(h(id+3.),h(id+5.))*.7+.15;float s=smoothstep(.09*(.4+m),.0,length(fract(g)-o))*step(.72,q);s*=.45+.55*sin(t*(1.+3.*m)+q*40.);float mw=fb(vec2(u.x*2.6+u.y*3.2,u.y*2.-u.x*2.4)+3.);c+=st*(1.-y*.8)*(vec3(.95,.97,1.)*max(s,0.)*(.4+m)+vec3(.2,.24,.4)*pow(mw,4.)*.9);}
 if(N.z>-.05){vec2 e=(u-N.xy)*vec2(asp,1.)/.03;float q=length(e),ph=age*6.28318,ill=.5-.5*cos(ph);float dayk=mix(1.,.34,smoothstep(.3,.9,lum));c+=vec3(.62,.72,.95)*exp(-q*.42)*ill*.42*(1.-lum*.9);if(q<1.){float z=sqrt(1.-q*q);vec3 nn=vec3(e.x,-e.y,z),l=vec3(sin(ph),0.,-cos(ph));float df=smoothstep(-.02,.2,dot(nn,l));float mr=fb(e*1.7+4.)*.7+fb(e*4.+9.)*.3;vec3 mc=vec3(1.,.97,.89)*(.62+.62*smoothstep(.3,.68,mr));float ed=smoothstep(1.,.95,q);c=mix(c,mix(c*.9+vec3(.012,.016,.028),mc,df),ed*dayk);}}
 float pz=1./(1.12-y*.93);vec2 cp=vec2((u.x-.5)*asp*pz*1.5+t*.012,pz*1.25+t*.004);float f=fb(cp*1.35+mo),cv=smoothstep(.46,.7,f)*smoothstep(1.02,.8,y);float f2=fb(cp*1.35+mo+(S.xy-u)*vec2(.22,-.22)),li=clamp((f-f2)*3.2+.55,0.,1.);
 vec3 day=mix(mix(B,vec3(.62,.67,.75),.5)*.92,vec3(1.,.99,.97),li),gold=mix(mix(A,B,.6)*.8,C*1.08+vec3(.08,.02,0.),li),ni=mix(A*1.5,vec3(.11,.14,.22)*(.35+(N.z>-.05?.8*(.5-.5*cos(age*6.28318)):0.)),li);
 vec3 cl=lum>.6?mix(gold,day,smoothstep(.62,.93,lum)):mix(ni,gold,smoothstep(.06,.5,lum));float wisp=smoothstep(.45,.9,fb(vec2(cp.x*.6,cp.y*3.)+20.))*.35*smoothstep(1.,.6,y);c=mix(c,cl,cv*.88);c=mix(c,mix(c,cl,.7),wisp);return c;}
void main(){vec2 u=vec2(v.x,1.-v.y);float hz=M.w,hw=min(.5,.33334*(R.x/R.y)/M.z+.003);vec2 p=(u-M.xy)/M.z*vec2(R.x/R.y,1.)*vec2(.66667,1.)+vec2(clamp(.545,hw,1.-hw),0.);
 float fg=smoothstep(.5,.95,p.y);vec2 w=vec2(n(p*vec2(16.,9.)+t*.5)-.5,n(p*vec2(12.,14.)-t*.4)-.5)*vec2(.0032,.0012)*fg;vec2 pw2=p+w;vec3 m=texture2D(Q,pw2).rgb;if(p.y<0.)m=vec3(1.,0.,0.);
 float sm=smoothstep(.35,.65,m.r);vec3 s=sky(u,clamp(u.y/hz,0.,1.02));vec3 o;
 if(sm>.995)o=s;else{
  vec3 a=texture2D(P,pw2).rgb;if(p.y>.56){float bl=smoothstep(.56,.8,p.y)*.0032;vec2 e=vec2(bl,bl*1.5);a=(a+texture2D(P,pw2+e*vec2(1.,.4)).rgb+texture2D(P,pw2+e*vec2(-1.,-.4)).rgb+texture2D(P,pw2+e*vec2(.4,-1.)).rgb+texture2D(P,pw2+e*vec2(-.4,1.)).rgb+texture2D(P,pw2+e*vec2(.7,.8)).rgb+texture2D(P,pw2-e*vec2(.7,.8)).rgb)/7.;}float d=1.-smoothstep(.16,.62,p.y);float g0=dot(a,vec3(.3,.59,.11));
  // تُرفع صبغة الغروب عن الصورة ثم يضاء المشهد بضوء الساعة
  vec3 al=a/vec3(1.18,.98,.62);al=mix(vec3(dot(al,vec3(.33))),al,.82);al=pow(max(al,0.),vec3(.86))*1.06;
  float gr=smoothstep(-.02,.09,a.g-a.b)*(1.-d*.4);vec3 sand=vec3(.86,.68,.45)*(.22+g0*1.35);al=mix(al,sand,dry*gr*.8);
  vec3 so=vec3(.93,.96,1.)*(.4+g0*1.1);al=mix(al,so,snow*smoothstep(.1,.42,g0+(n(p*160.)-.5)*.16)*.92);
  vec4 rg=texture2D(L,p+vec2((n(p*vec2(9.,4.)+t*.45)-.5)*.004*smoothstep(.5,.2,abs(p.y-.42)),0.));float wn=0.;if(rg.a>.02){vec3 rc=rg.rgb/max(rg.a,.05);wn=step(.75,rc.r)*step(rc.g,.35)*step(.75,rc.b);rc=mix(rc,vec3(.16,.15,.14),wn);al=mix(al,rc*.95,rg.a);g0=mix(g0,dot(rc,vec3(.33)),rg.a);m.g*=1.-rg.a;}
  vec3 sun=K*pw,amb=mix(A,B,.6)*(.42+.35*lum)+.012;float sh=smoothstep(.04,.5,g0);o=al*(sun*(.3+.62*sh)+amb*.55)*mix(1.,.86,smoothstep(.8,1.,lum));
  float gl=1.-smoothstep(.35,.75,lum);float gold=smoothstep(.3,.62,lum)*(1.-smoothstep(.7,.95,lum));o=mix(o,a*K*1.12,gold*.55*(1.-snow*.7)*(1.-dry*.5));
  if(m.g>.02){float yy=(p.y-.215)/.1;vec2 wv=vec2(n(vec2(p.x*60.,p.y*420.)+vec2(t*.6,t*1.1))-.5,n(vec2(p.x*40.,p.y*300.)-t*.8)-.5);vec3 rf=sky(vec2(u.x+wv.x*.04,hz*(1.-yy*.55)+wv.y*.05),clamp(1.-yy*.55,0.,1.));rf*=.86;float sx=(u.x-S.x)*R.x/R.y,mx=(u.x-N.x)*R.x/R.y;float sp=smoothstep(.62,.9,n(vec2(p.x*150.,p.y*700.)+vec2(t*.9,-t*2.)));rf+=mix(vec3(1.,.95,.8),vec3(1.,.6,.3),1.-smoothstep(0.,.4,S.z))*step(0.,S.z)*sp*exp(-sx*sx*60.)*.9;if(N.z>0.)rf+=vec3(.75,.82,1.)*sp*exp(-mx*mx*190.)*(.5-.5*cos(age*6.28318))*(1.-lum)*.9;o=mix(o,rf,m.g*.93);}
  vec3 hc=mix(C,B,.35);float hz2=d*d*(.34+.12*lum)*(1.-m.g);o=mix(o,hc*(.55+.33*lum),hz2);
  // ضباب الوادي يسري، ويخف وقت الظهيرة
  float mb=exp(-pow((p.y-.335)/.035,2.))+exp(-pow((p.y-.455)/.05,2.))*.9;float ms=fb(vec2(p.x*5.-t*.02,p.y*16.+t*.006))*fb(vec2(p.x*9.+t*.014,p.y*22.));ms=smoothstep(.16,.42,ms)*mb*mix(.72,.22,smoothstep(.7,1.,lum));o=mix(o,hc*(.5+.42*lum)+vec3(.02,.025,.04),ms*.7);
  float ni=1.-smoothstep(.05,.42,lum);o+=m.b*vec3(1.,.66,.28)*ni*(.35+.65*lit)*(.75+.5*sin(p.y*190.-t*2.2))*.9*(1.-rg.a);float tw=.8+.2*sin(t*2.+p.x*400.);o=mix(o,vec3(1.,.78,.42)*1.05*tw,wn*rg.a*ni);
  o*=1.-.2*smoothstep(.55,.95,p.y);o=mix(o,s,sm);}
 if(snow>.5){for(int i=0;i<3;i++){float k=float(i),z=16.+k*12.;vec2 g=vec2(u.x*R.x/R.y,u.y)*z+vec2(sin(t*.5+k)*.6,-t*(1.3-.15*k)*(1.+k*.5));vec2 id=floor(g);vec2 q=fract(g)-vec2(h(id+k),h(id+k+4.))*.7-.15;o+=smoothstep(.09,.02,length(q))*step(.55,h(id+8.))*(.25+.6*lum);}}
 float mxx=max(o.r,max(o.g,o.b));o*=mxx>.72?(.72+.28*(1.-exp(-(mxx-.72)/.28)))/mxx:1.;o=mix(o,o*o*(3.-2.*o),.2);gl_FragColor=vec4(pow(max(o,0.),vec3(.96)),1.);}`;
interface G { gl: WebGLRenderingContext; cv: HTMLCanvasElement; u: Record<string, WebGLUniformLocation | null>; ready: boolean; land: Land | '' }
let where: [number, number] = [33.3152, 44.3661];
let G: G | null = null, dead = false, m = -1, want = 0, sunNow: Sun | null = null, score = 0, day = '', raf = 0, last = 0, tick0 = 0, on = false, onMin: (m: number, l: Light) => void = () => {}, slow = 0, k = 1, pinned = false;
export const minute = (): number => m;
function boot(): G | null {
  if (G || dead) return G; const cv = document.createElement('canvas'); cv.id = 'scene'; cv.setAttribute('aria-hidden', 'true'); const gl = cv.getContext('webgl', { antialias: false, alpha: false, powerPreference: 'low-power' }); if (!gl || /[?#]noscene/.test(location.href)) { dead = true; return null; }
  const pr = gl.createProgram()!, sh = (t: number, s: string): boolean => { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); gl.attachShader(pr, x); if (gl.getShaderParameter(x, gl.COMPILE_STATUS)) return true; console.warn('scene', gl.getShaderInfoLog(x)); return false; };
  if (!sh(gl.VERTEX_SHADER, 'attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}') || !sh(gl.FRAGMENT_SHADER, FS)) { dead = true; return null; } gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) { dead = true; return null; } gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const a = gl.getAttribLocation(pr, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
  const u: G['u'] = {}; for (const n of ['R', 'M', 't', 'lum', 'pw', 'age', 'snow', 'dry', 'lit', 'mo', 'A', 'B', 'C', 'K', 'S', 'N', 'P', 'Q', 'L']) u[n] = gl.getUniformLocation(pr, n); ['P', 'Q', 'L'].forEach((n, i) => { gl.uniform1i(u[n], i); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const [x, y] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, x, y); });
  G = { gl, cv, u, ready: false, land: '' }; document.body.prepend(cv); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); cancelAnimationFrame(raf); cv.remove(); G = null; dead = true; document.body.classList.remove('scn'); });
  const load = (s: string): Promise<HTMLImageElement> => { const i = new Image(); i.src = s; return i.decode().then(() => i); }; const me = G; Promise.all([load('/valley.webp'), load('/valley-mask.webp')]).then(xs => { if (G !== me) return; xs.forEach((x, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, x); }); me.ready = true; if (on) { document.body.classList.add('scn'); frame(); } }).catch(() => { dead = true; cv.remove(); G = null; });
  return G;
}
function size(q: G): void { const d = Math.min(1.5, devicePixelRatio || 1) * k, w = Math.round(q.cv.clientWidth * d), h = Math.round(q.cv.clientHeight * d); if (w && (q.cv.width !== w || q.cv.height !== h)) { q.cv.width = w; q.cv.height = h; q.gl.viewport(0, 0, w, h); } }
function draw(q: G): void {
  if (!sunNow) return; size(q); const { gl, u } = q, W = q.cv.width, H = q.cv.height, asp = W / H, l = lightAt(sunNow, m), land = landOf(...where), age = moonAge(toDate(day, '21:00')), mth = +day.slice(5, 7) - 1;
  if (q.land !== land) { q.land = land; gl.activeTexture(gl.TEXTURE2); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, regionLayer(land)); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }
  // حجم الصورة: تملأ العرض، وأفقها على ثلث الشاشة
  const z = Math.max(0.82, asp / 1.5 / 0.94), hz = 0.37, a = (m - sunNow.rise) / (sunNow.m - sunNow.rise), sy = Math.sin(Math.PI * Math.max(-0.12, Math.min(1.12, a))), top = 0.075, X = (x: number): number => 0.1 + 0.8 * x, Y = (y: number): number => hz + 0.01 - y * (hz - top), mp = moonPos(age, sunNow, m), wet = land === 'river' && (mth >= 1 && mth <= 3) ? 0.12 : LOOK[land][0];
  const f = (n: string, v: number): void => gl.uniform1f(u[n], v), v3 = (n: string, v: number[]): void => gl.uniform3f(u[n], v[0], v[1], v[2]); gl.uniform2f(u.R, W, H); gl.uniform4f(u.M, 0.5, hz - 0.165 * z, z, hz); f('t', tick0); f('lum', l.lum); f('pw', l.p); f('age', age); f('snow', snowy(land, where[0], mth) ? 1 : 0); f('dry', wet); f('lit', score); f('mo', (+day.slice(8) * 3.7) % 40); v3('A', l.a); v3('B', l.b); v3('C', l.c); v3('K', l.k); v3('S', [X(a), Y(sy), a > -0.12 && a < 1.12 ? sy : -1]); v3('N', mp ? [X(mp.x), Y(mp.y) + 0.0, mp.y] : [0, 0, -1]); gl.drawArrays(gl.TRIANGLES, 0, 3); onMin(m, l);
}
function frame(now = performance.now()): void {
  cancelAnimationFrame(raf); if (!on || !G?.ready) return; if (!calm()) raf = requestAnimationFrame(frame); if (document.hidden || document.body.classList.contains('lock')) { last = now; return; }
  const D = want - m, moving = Math.abs(D) > 0.3, gap = moving ? 24 : 46; if (now - last < gap && !calm()) return; const dt = Math.min(0.1, (now - last) / 1000 || 0.016); last = now; tick0 += dt; m = m < 0 || calm() || pinned || !moving ? want : m + D * Math.min(1, dt * 3.4); pinned = false;
  const t0 = performance.now(); draw(G); const cost = performance.now() - t0; slow = slow * 0.9 + (cost > 22 || dt > 0.09 ? 1 : 0) * 0.1; if (slow > 0.75 && k > 0.45) { k *= 0.75; slow = 0; }
}
/** يعرض المشهد خلف الصفحة. الدقيقة المطلوبة تصل إليها السماء بحركة سريعة كمرور الوقت */
export function showScene(o: { sun: Sun; day: string; min: number; score: number; at?: [number, number]; snap?: boolean; on?: (m: number, l: Light) => void } | null): void {
  if (!o) { on = false; cancelAnimationFrame(raf); document.body.classList.remove('scn'); return; } if (day && day !== o.day) o.snap = true; sunNow = o.sun; day = o.day; want = o.min; score = o.score; if (o.at) where = o.at; if (o.on) onMin = o.on; if (o.snap || m < 0) { m = want; pinned = true; } on = true; const q = boot(); if (q && !q.cv.isConnected) document.body.prepend(q.cv); if (q?.ready) { document.body.classList.add('scn'); last = 0; frame(); }
}
export function seek(x: number, now = false): void { want = x; if (now) { m = x; pinned = true; } if (calm() && on && G?.ready) frame(); }
/** للفحص: لقطة واحدة عند دقيقة وزمن محددين */
export function still(x: number, t: number): void { m = want = x; tick0 = t; if (G?.ready) draw(G); }
