/** مسرح الأهداف: جزيرة عليها مجسم الهدف يُبنى قطعة قطعة بقدر ما أُنجز، وما بقي يظهر شفافاً كما سيكتمل. يُرسم على الجهاز، ولا يُخزَّن منه شيء. */
import { Kit, norm, type Lit, type V3 } from './mesh.ts';
import { get } from './store.ts';
import { goalRate } from './goals.ts';
import { calm } from './ui.ts';
const M: Array<[string, string]> = [['📗📿', 'g_quran'], ['📚📖📕📘📙', 'g_book'], ['🕋🤲🌙🕌🪙', 'mosque'], ['❤️🩺🤝💚', 'g_heart'], ['🏡🏠', 'g_house'], ['🏋️💪🏃🚶', 'g_weight'], ['💻🧠⌨️', 'g_laptop'], ['✈️🌍', 'g_plane'], ['🏆🥇', 'g_cup'], ['🌱🌳', 'g_tree'], ['👶👨‍👩‍👧👪📞', 'g_family'], ['🗣️💬', 'g_talk'], ['✍️🎨📝', 'g_pen'], ['💰💵🏦', 'g_coin'], ['⚽🏀', 'g_ball'], ['🚗', 'g_car'], ['💍', 'g_ring'], ['🎓💼', 'g_cap'], ['🏔️⛰️🎯', 'g_peak']];
export const modelOf = (e: string): string => M.find(([k]) => e && k.includes(e.replace('\ufe0f', '')))?.[1] || 'g_star';
const SCALE: Record<string, number> = { mosque: 0.86, g_house: 0.92, g_car: 0.9, g_weight: 0.94 };
/** زينة الجزيرة: تنبت مع التقدم */
const PROPS: Array<[string, number, number, number]> = [['flowers', 44, 44, 0.8], ['shrub', -58, 30, 0.6], ['palm', -50, -44, 0.62], ['flowers', -30, 58, 0.7], ['lamp', 60, 14, 0.56], ['oak', 48, -46, 0.5], ['rock', 66, -18, 0.42], ['flowers', 14, 64, 0.7], ['palm', 2, -66, 0.5]];
export interface Shot { m: string; k: number; ghost: number; az: number; el?: number; dist?: number; ty?: number; sun: number; t: number; props?: number; y?: number }
const mul = (a: Float32Array, b: Float32Array): Float32Array<ArrayBuffer> => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const mix = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** من الليل (0) إلى الشروق (0.5) إلى الضحى (1) */
const lit = (s: number): Lit => { const N: Lit = { K: [0.42, 0.52, 0.86], A: [0.10, 0.14, 0.27], B: [0.05, 0.06, 0.11], S: norm([-0.5, 0.75, 0.45]), nt: 1 }, G: Lit = { K: [1.5, 0.94, 0.52], A: [0.34, 0.32, 0.42], B: [0.24, 0.15, 0.1], S: norm([0.75, 0.52, 0.5]), nt: 0.25 }, D: Lit = { K: [1.5, 1.38, 1.16], A: [0.36, 0.46, 0.6], B: [0.26, 0.21, 0.15], S: norm([0.6, 0.82, 0.55]), nt: 0 }, f = (a: Lit, b: Lit, k: number): Lit => ({ K: mix(a.K, b.K, k), A: mix(a.A, b.A, k), B: mix(a.B, b.B, k), S: norm(mix(a.S, b.S, k)), nt: a.nt + (b.nt - a.nt) * k }); return s < 0.5 ? f(N, G, s * 2) : f(G, D, s * 2 - 1); };
export class Stage {
  cv = document.createElement('canvas'); gl: WebGL2RenderingContext; kit: Kit; V = new Float32Array(16); w = 0; h = 0;
  constructor() { const gl = this.cv.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, stencil: true, preserveDrawingBuffer: true }); if (!gl) throw Error('webgl2'); this.gl = gl; this.kit = new Kit(gl); }
  size(w: number, h: number): void { this.w = w; this.h = h; if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; } }
  camera(az: number, el: number, dist: number, ty: number): V3 { const e: V3 = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)], x: V3 = [Math.cos(az), 0, -Math.sin(az)], y: V3 = [-Math.sin(az) * Math.sin(el), Math.cos(el), -Math.cos(az) * Math.sin(el)], p: V3 = [e[0] * dist, e[1] * dist + ty, e[2] * dist], d = (a: V3, b: V3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], f = 1 / Math.tan(0.31), n = 20, z = 1600, asp = this.w / this.h, fx = asp < 1 ? f : f / asp, fy = asp < 1 ? f * asp : f;
    this.V = mul(new Float32Array([fx, 0, 0, 0, 0, fy, 0, 0, 0, 0, (z + n) / (n - z), -1, 0, 0, (2 * z * n) / (n - z), 0]), new Float32Array([x[0], y[0], e[0], 0, x[1], y[1], e[1], 0, x[2], y[2], e[2], 0, -d(x, p), -d(y, p), -d(e, p), 1])); return e; }
  /** موضع نقطة من المشهد على اللوحة */
  at(x: number, y: number, z: number): [number, number, number] { const V = this.V, c = (r: number): number => V[r] * x + V[4 + r] * y + V[8 + r] * z + V[12 + r], w = c(3); return [((c(0) / w + 1) / 2) * this.w, ((1 - c(1) / w) / 2) * this.h, w]; }
  shoot(s: Shot): void {
    const { gl, kit } = this, E = this.camera(s.az, s.el ?? 0.33, s.dist ?? 400, s.ty ?? 34), sc = SCALE[s.m] || 1, parts = kit.m.get(s.m)?.parts.length || 1, y = s.y || 0, L = lit(s.sun), P = { x: 0, y, z: 0, s: sc, sway: 0.6 }, grow = s.k >= 1 ? undefined : s.k * parts, props = PROPS.map((p, i) => ({ n: p[0], x: p[1], z: p[2], s: p[3], g: Math.max(0, Math.min(1, (s.props ?? s.k) * (PROPS.length + 1) - i)) })).filter(p => p.g > 0.02);
    gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); kit.begin(this.V, E, s.t); kit.light(L);
    gl.disable(gl.BLEND); gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); kit.draw('island', { x: 0, y: y - 2.3, z: 0, s: 1.12, sway: 0.3 });
    gl.stencilFunc(gl.EQUAL, 1, 255); gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); gl.depthMask(false); if (s.k > 0.01) kit.draw(s.m, { ...P, grow }, 0.36); for (const p of props) kit.draw(p.n, { x: p.x, y, z: p.z, s: p.s * p.g, sway: 1 }, 0.32);
    gl.disable(gl.STENCIL_TEST); gl.disable(gl.BLEND); gl.depthMask(true); for (const p of props) kit.draw(p.n, { x: p.x, y, z: p.z, s: p.s * p.g, sway: 1 }); if (s.k > 0) kit.draw(s.m, { ...P, grow });
    if (s.ghost > 0.01 && s.k < 1) { gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.colorMask(false, false, false, false); kit.draw(s.m, P); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); gl.depthMask(false); kit.draw(s.m, { ...P, ghost: s.ghost }); gl.depthFunc(gl.LESS); gl.depthMask(true); }
  }
}
let one: Promise<Stage> | null = null;
export const stage = (): Promise<Stage> => (one ??= (async () => { const s = new Stage(); s.cv.addEventListener('webglcontextlost', () => { one = null; }); await Promise.all([s.kit.load('/world.bin'), s.kit.load('/goals.bin')]); return s; })().catch(e => { one = null; throw e; }));
/* ---------- صور الأهداف داخل الصفحات ---------- */
const live = new Set<HTMLCanvasElement>(); let raf = 0, last = 0;
const shot = (c: HTMLCanvasElement, t: number, s: Stage): void => { const g = get('goal', c.dataset.fig!); if (!g) return; const r = goalRate({ id: c.dataset.fig!, d: g }), from = c.dataset.from === undefined ? r : +c.dataset.from, b = +(c.dataset.t0 || 0), k = from + (r - from) * Math.max(0, Math.min(1, (t - b - 0.35) / 1.5)), sz = c.width; s.size(sz, sz); s.shoot({ m: modelOf(g.e), k, ghost: r >= 1 ? 0 : 0.5, az: +(c.dataset.az || 0.55) + (c.dataset.spin ? t * 0.35 : 0), el: 0.34, dist: 318, ty: 40, sun: r >= 1 ? 0.8 : 0.62, t }); const x = c.getContext('2d')!; x.clearRect(0, 0, sz, sz); x.drawImage(s.cv, 0, 0); c.classList.add('ok'); };
function loop(now: number, s: Stage): void { cancelAnimationFrame(raf); for (const c of live) if (!c.isConnected) live.delete(c); if (!live.size) return; raf = requestAnimationFrame(n => loop(n, s)); if (now - last < 32 || document.hidden) return; last = now; for (const c of live) shot(c, now / 1000, s); }
/** يرسم كل لوحة هدف ظهرت. ما عليه spin أو from يتحرك، والباقي لقطة واحدة */
export async function paintFigs(xs: HTMLCanvasElement[]): Promise<void> {
  let s: Stage; try { s = await stage(); } catch { return; } const t = performance.now() / 1000;
  for (const c of xs) { if (!c.isConnected) continue; const w = Math.round((c.clientWidth || 120) * Math.min(2, devicePixelRatio || 1)); c.width = c.height = w; if (c.dataset.from !== undefined) c.dataset.t0 = String(t); shot(c, c.dataset.spin && !calm() ? t : 0, s); if ((c.dataset.spin || c.dataset.from !== undefined) && !calm()) live.add(c); if (c.dataset.spin) turn(c); }
  if (live.size) loop(performance.now(), s);
}
/** يُدار بالإصبع */
function turn(c: HTMLCanvasElement): void { let x = 0; c.onpointerdown = e => { x = e.clientX; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (!e.buttons || !x) return; c.dataset.az = String(+(c.dataset.az || 0.55) - (e.clientX - x) * 0.011); x = e.clientX; c.dataset.moved = '1'; if (calm()) void stage().then(s => shot(c, 0, s)); }; c.onclick = e => { if (c.dataset.moved) { e.stopPropagation(); delete c.dataset.moved; } }; }
