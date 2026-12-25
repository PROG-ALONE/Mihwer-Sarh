/** كل هدف رسمة من نجوم. كل خطوة تنجزها تضيء نجومها، وحين يكتمل الهدف تكتمل الرسمة. */
import { goalRate, goals, type G } from './goals.ts';
import { esc, L } from './util.ts';
import { calm, ic } from './ui.ts';
type Pt = [number, number]; type Shape = Pt[][];
const arc = (x: number, y: number, r: number, a: number, b: number, n = 16, ry = r): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const k = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [x + Math.cos(k) * r, y + Math.sin(k) * ry]; });
/** الرسوم في مربع 100×100 */
const S: Record<string, Shape> = {
  book: [[[50, 30], [38, 22], [22, 20], [10, 24], [10, 74], [24, 70], [38, 73], [50, 82], [62, 73], [76, 70], [90, 74], [90, 24], [78, 20], [62, 22], [50, 30], [50, 82]]],
  moon: [[...arc(46, 50, 36, -62, 242 - 0, 20).filter(p => p[0] < 64 || p[1] < 24 || p[1] > 76), ...arc(60, 47, 27, 118, 262, 14)], [[78, 38], [82, 48], [92, 49], [84, 55], [87, 65], [78, 59], [69, 65], [72, 55], [64, 49], [74, 48], [78, 38]]],
  heart: [[[50, 84], [30, 66], [15, 48], [14, 32], [24, 20], [38, 20], [50, 34], [62, 20], [76, 20], [86, 32], [85, 48], [70, 66], [50, 84]]],
  house: [[[12, 50], [50, 16], [88, 50]], [[22, 42], [22, 86], [78, 86], [78, 42]], [[42, 86], [42, 60], [58, 60], [58, 86]]],
  peak: [[[6, 84], [32, 40], [44, 58], [62, 24], [94, 84], [6, 84]], [[62, 24], [62, 6], [78, 11], [62, 16]]],
  weight: [[[10, 38], [10, 62]], [[20, 28], [20, 72]], [[20, 50], [80, 50]], [[80, 28], [80, 72]], [[90, 38], [90, 62]]],
  laptop: [[[22, 24], [78, 24], [78, 64], [22, 64], [22, 24]], [[10, 76], [22, 64]], [[78, 64], [90, 76], [10, 76]], [[42, 36], [34, 44], [42, 52]], [[58, 36], [66, 44], [58, 52]]],
  plane: [[[8, 56], [40, 50], [54, 18], [62, 18], [58, 47], [82, 42], [92, 32], [96, 34], [90, 50], [96, 62], [92, 64], [82, 57], [58, 55], [62, 84], [54, 84], [40, 54], [8, 56]]],
  cup: [[[28, 16], [72, 16], [70, 42], [60, 58], [50, 62], [40, 58], [30, 42], [28, 16]], [[28, 22], [12, 24], [18, 42], [31, 46]], [[72, 22], [88, 24], [82, 42], [69, 46]], [[50, 62], [50, 76]], [[32, 86], [36, 76], [64, 76], [68, 86], [32, 86]]],
  tree: [[[50, 88], [50, 56]], [[50, 70], [36, 58]], [[50, 64], [64, 54]], [[26, 60], [16, 46], [24, 32], [36, 28], [44, 14], [60, 14], [68, 28], [80, 34], [84, 48], [74, 60], [50, 56], [26, 60]]],
  family: [[...arc(30, 28, 10, -90, 270, 8)], [...arc(70, 28, 10, -90, 270, 8)], [[14, 84], [18, 50], [30, 42], [42, 50], [50, 66], [58, 50], [70, 42], [82, 50], [86, 84]], [...arc(50, 56, 6, -90, 270, 6)], [[42, 84], [44, 70], [56, 70], [58, 84]]],
  talk: [[[14, 20], [86, 20], [86, 64], [48, 64], [30, 82], [32, 64], [14, 64], [14, 20]], [[30, 36], [70, 36]], [[30, 48], [58, 48]]],
  pen: [[[14, 86], [20, 64], [70, 14], [86, 30], [36, 80], [14, 86]], [[60, 24], [76, 40]], [[20, 64], [36, 80]]],
  coin: [[...arc(50, 50, 38, -90, 270, 20)], [[62, 36], [50, 30], [39, 38], [50, 49], [62, 60], [50, 70], [38, 63]], [[50, 22], [50, 78]]],
  ball: [[...arc(50, 50, 38, -90, 270, 20)], [[50, 34], [65, 45], [59, 62], [41, 62], [35, 45], [50, 34]], [[50, 34], [50, 12]], [[65, 45], [85, 37]], [[59, 62], [72, 80]], [[41, 62], [28, 80]], [[35, 45], [15, 37]]],
  car: [[[8, 66], [10, 50], [26, 46], [36, 28], [68, 28], [80, 46], [92, 52], [92, 66], [8, 66]], [...arc(28, 68, 9, -90, 270, 8)], [...arc(74, 68, 9, -90, 270, 8)], [[52, 28], [52, 47]]],
  ring: [[...arc(50, 62, 27, -90, 270, 18)], [[50, 35], [36, 20], [42, 10], [58, 10], [64, 20], [50, 35]], [[36, 20], [64, 20]]],
  cap: [[[50, 20], [94, 40], [50, 60], [6, 40], [50, 20]], [[24, 48], [24, 68], [50, 80], [76, 68], [76, 48]], [[94, 40], [94, 68]]],
  mosque: [[[14, 86], [86, 86]], [[26, 86], [26, 54], [74, 54], [74, 86]], [[28, 54], [28, 42], [38, 30], [50, 18], [62, 30], [72, 42], [72, 54]], [[14, 86], [14, 26], [18, 16], [22, 26], [22, 86]], [[78, 86], [78, 26], [82, 16], [86, 26], [86, 86]], [[42, 86], [42, 72], [50, 64], [58, 72], [58, 86]]],
  star: [[[50, 8], [61, 38], [93, 39], [67, 58], [77, 89], [50, 70], [23, 89], [33, 58], [7, 39], [39, 38], [50, 8]]],
};
const M: Array<[string, string]> = [['📚📗📖📕📘📙', 'book'], ['🕋🤲📿🌙', 'moon'], ['🕌', 'mosque'], ['❤️🩺🤝💚', 'heart'], ['🏡🏠', 'house'], ['🏋️💪🏃🚶', 'weight'], ['💻🧠⌨️', 'laptop'], ['✈️🌍', 'plane'], ['🏆🥇', 'cup'], ['🌱🌳', 'tree'], ['👶👨‍👩‍👧👪', 'family'], ['🗣️💬', 'talk'], ['✍️🎨📝', 'pen'], ['💰💵🏦', 'coin'], ['⚽🏀', 'ball'], ['🚗', 'car'], ['💍', 'ring'], ['🎓💼', 'cap'], ['🏔️⛰️🎯', 'peak']];
export const shapeOf = (e: string): Shape => S[M.find(([k]) => e && k.includes(e.replace('\ufe0f', '')))?.[1] || 'star'];
export interface Sky { stars: Array<{ x: number; y: number; big: boolean; first: boolean }>; lit: number; n: number }
/** يوزّع النجوم على خطوط الرسمة بالتساوي، والبداية والنهاية من كل خط نجمتان */
export function figure(sh: Shape, want: number): Sky['stars'] {
  const len = sh.map(l => l.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - l[i][0], p[1] - l[i][1]), 0)), all = len.reduce((a, b) => a + b, 0), n = Math.max(want, sh.length * 2), out: Sky['stars'] = []; let give = n - sh.length * 2; const extra = len.map(x => Math.floor((x / all) * give)); give -= extra.reduce((a, b) => a + b, 0); for (let i = 0; give > 0; i = (i + 1) % sh.length, give--) extra[i]++;
  sh.forEach((l, k) => { const c = extra[k] + 2; for (let i = 0; i < c; i++) { let d = (len[k] * i) / (c - 1), j = 0; while (j < l.length - 2) { const q = Math.hypot(l[j + 1][0] - l[j][0], l[j + 1][1] - l[j][1]); if (d <= q) break; d -= q; j++; } const q = Math.hypot(l[j + 1][0] - l[j][0], l[j + 1][1] - l[j][1]) || 1, t = Math.min(1, d / q); out.push({ x: l[j][0] + (l[j + 1][0] - l[j][0]) * t, y: l[j][1] + (l[j + 1][1] - l[j][1]) * t, big: i === 0 || i === c - 1 || i % 3 === 0, first: i === 0 }); } });
  return out;
}
/** نجوم الهدف: عددها من خطواته، وما أُضيء منها بقدر ما أُنجز */
export function skyOf(g: G, rate = goalRate(g)): Sky { const sh = shapeOf(g.d.e), st = g.d.val ? 0 : g.d.steps.length, base = Math.max(18, sh.length * 4), stars = figure(sh, st ? Math.max(st, Math.ceil(base / st) * st) : 24), n = stars.length; return { stars, n, lit: rate >= 1 ? n : rate <= 0 ? 0 : Math.max(1, Math.min(n - 1, Math.round(rate * n))) }; }
/** رسمة الهدف. from: ما كان مضيئاً من قبل، فتضيء الجديدة وحدها أمامك */
export function starSVG(g: G, cls = '', from = -1): string {
  const { stars, lit, n } = skyOf(g), c = `color-mix(in srgb,${g.d.c} 55%,#fff)`; let dim = '', on = '', fresh = ''; stars.forEach((s, i) => { if (s.first) return; const p = stars[i - 1], d = `M${p.x.toFixed(1)} ${p.y.toFixed(1)}L${s.x.toFixed(1)} ${s.y.toFixed(1)}`; if (i >= lit) dim += d; else if (from >= 0 && i >= from) fresh += d; else on += d; });
  return `<svg class="cst ${cls} ${lit >= n ? 'full' : ''}" viewBox="-6 -6 112 112" style="--c:${g.d.c};--cl:${c}" aria-hidden="true"><path class="l0" d="${dim}"/><path class="l1" d="${on}"/>${fresh ? `<path class="l1 nw" d="${fresh}"/>` : ''}${stars.map((s, i) => { const r = s.big ? 2.3 : 1.55; return i < lit ? `<g class="s1 ${from >= 0 && i >= from ? 'nw' : ''}" style="--i:${from >= 0 ? i - from : i % 7}"><circle class="gl" cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${r * 2.7}"/><circle cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${r}"/></g>` : `<circle class="s0" cx="${s.x.toFixed(1)}" cy="${s.y.toFixed(1)}" r="${r * 0.62}"/>`; }).join('')}</svg>`;
}
/** سماء الأهداف */
export function skyBoard(y: number): string { const gs = goals(y); if (!gs.length) return ''; const done = gs.filter(g => goalRate(g) >= 1).length;
  return `<section class="nsky" aria-label="${L('سماء أهدافك', 'Your sky of goals')}"><div class="nsky-g ${gs.length === 1 ? 'one' : ''}">${gs.map(g => { const r = goalRate(g); return `<button type="button" data-a="v-goal" data-id="${g.id}" class="${r >= 1 ? 'full' : ''}">${starSVG(g)}<b>${esc(g.d.t)}</b><small>${r >= 1 ? L('اكتملت', 'Complete') : `${Math.round(r * 100)}%`}</small></button>`; }).join('')}</div><button type="button" class="nsky-y" data-a="v-story" data-v="${y}">${ic('play')}<span>${L(`قصة ${y}`, `Story of ${y}`)}</span>${done ? `<small>${L(`${done} من ${gs.length} اكتملت`, `${done} of ${gs.length} complete`)}</small>` : ''}</button></section>`; }
/* ---------- نجمة جديدة ---------- */
let was: Map<string, number> | null = null, hide = 0;
export const forget = (): void => { was = null; };
/** بعد كل تغيير: إن أضاءت نجمة في هدف نعرض رسمته وهي تضيء */
export function watchStars(y: number): void {
  const now = new Map(goals(y).map(g => [g.id, skyOf(g).lit])), old = was; was = now; if (!old) return; const g = goals(y).find(x => old.has(x.id) && now.get(x.id)! > old.get(x.id)!); if (!g) return;
  document.querySelector('#nst')?.remove(); const r = goalRate(g), e = document.createElement('div'), end = r >= 1; e.id = 'nst'; e.className = end ? 'end' : ''; e.setAttribute('role', 'status'); e.innerHTML = `${starSVG(g, 'big', old.get(g.id)!)}<div><b>${esc(g.d.t)}</b><small>${end ? L('اكتملت الرسمة', 'The figure is complete') : L(`أضاءت نجمة جديدة، ${Math.round(r * 100)}%`, `A new star is lit, ${Math.round(r * 100)}%`)}</small>${end ? `<button type="button" class="btn" data-a="g-story" data-id="${g.id}">${ic('play')} ${L('شاهد قصة هدفك', 'Watch its story')}</button>` : ''}</div>`; document.body.append(e);
  clearTimeout(hide); hide = window.setTimeout(() => { e.classList.add('bye'); setTimeout(() => e.remove(), 400); }, end ? 9000 : calm() ? 1800 : 2900);
}
