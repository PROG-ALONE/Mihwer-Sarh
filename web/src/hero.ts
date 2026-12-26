/** من يمشي على المسار: لقطات ثلاثية الأبعاد من Blender (tools/walkers.py)، ولون الثوب والبشرة يُضافان هنا. اللباس محتشم دائماً. */
export interface Who { g: 'm' | 'f'; y?: number; sk?: number; col?: string; fit?: 'a' | 'b'; /** من خلفه، يمشي نحو الأفق */ bk?: boolean }
export interface Pose { ph: number; sp: number; dir: number; cheer: number; night: number; t: number }
export const SKINS = ['#F6D3B8', '#E6B48E', '#C68A5E', '#8D5A3A'];
export const CLOTH = ['#2FA7A0', '#4C7FC4', '#8A5CB8', '#C9566B', '#D98A2B', '#4E8B57', '#EFEBE1', '#23262E'];
export const ageOf = (w: Who, now = new Date().getFullYear()): number => (w.y ? Math.max(3, Math.min(100, now - w.y)) : 30);
export type Stage = 'kid' | 'teen' | 'adult' | 'elder';
export const stageOf = (a: number): Stage => (a < 13 ? 'kid' : a < 18 ? 'teen' : a < 60 ? 'adult' : 'elder');
/** لون الثوب إن لم يختر: الدشداشة بيضاء والعباءة سوداء */
export const colOf = (w: Who): string => w.col || (robe(w) ? CLOTH[w.g === 'f' ? 7 : 6] : CLOTH[w.g === 'f' ? 2 : 1]);
export const robe = (w: Who): boolean => { const s = stageOf(ageOf(w)); return s === 'elder' || (w.fit === 'b' && (s === 'adult' || (s === 'kid' && w.g === 'm'))); };
export const nameOf = (w: Who): string => { const s = stageOf(ageOf(w)); return `${w.g}-${s === 'adult' ? `adult-${w.fit === 'b' ? 'b' : 'a'}` : s === 'kid' && w.g === 'm' && w.fit === 'b' ? 'kid-b' : s}${w.bk ? '-k' : ''}`; };
const FW = 200, FH = 250, N = 12, FOOT = 0.948, UNIT = 0.8;
interface Sheet { day: HTMLCanvasElement; dark: HTMLCanvasElement }
const got = new Map<string, Sheet | Promise<void>>();
const img = (s: string): Promise<HTMLImageElement> => { const i = new Image(); i.src = s; return i.decode().then(() => i); };
const cv = (w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })!]; };
async function make(w: Who, key: string): Promise<void> {
  const n = nameOf(w), [a, b] = await Promise.all([img(`/walk/${n}.webp`), img(`/walk/${n}-m.webp`)]), [day, g] = cv(FW * N, FH), [m, q] = cv(b.width, b.height); g.drawImage(a, 0, 0); q.drawImage(b, 0, 0); const d = q.getImageData(0, 0, m.width, m.height);
  for (const [ch, col] of [[0, colOf(w)], [1, SKINS[w.sk ?? 1]]] as const) { const e = q.createImageData(m.width, m.height), c = [1, 3, 5].map(i => parseInt(col.slice(i, i + 2), 16)); for (let i = 0; i < e.data.length; i += 4) { e.data[i] = c[0]; e.data[i + 1] = c[1]; e.data[i + 2] = c[2]; e.data[i + 3] = d.data[i + ch]; } q.putImageData(e, 0, 0); g.globalCompositeOperation = 'multiply'; g.drawImage(m, 0, 0, day.width, FH); }
  g.globalCompositeOperation = 'destination-in'; g.drawImage(a, 0, 0); const [dark, k] = cv(day.width, FH); k.drawImage(day, 0, 0); k.globalCompositeOperation = 'source-atop'; k.fillStyle = '#0a1430'; k.fillRect(0, 0, dark.width, FH); got.set(key, { day, dark });
}
const keyOf = (w: Who): string => `${nameOf(w)}|${colOf(w)}|${w.sk ?? 1}`;
/** يحمّل الشخصية ويلوّنها مرة واحدة */
export async function heroReady(w: Who): Promise<void> { const k = keyOf(w), h = got.get(k); if (h) return h instanceof Promise ? h : undefined; const p = make(w, k).catch(() => { got.delete(k); }); got.set(k, p); return p; }
/** x,y موضع القدمين، و H قامة البالغ بالبكسل */
export function drawHero(g: CanvasRenderingContext2D, x: number, y: number, H: number, w: Who, p: Pose): void {
  const s = got.get(keyOf(w)); if (!s || s instanceof Promise) { void heroReady(w); return; } const up = p.cheer > 0.05, walk = !up && p.sp > 0.08, i = up ? 11 : walk ? ((Math.round((p.ph / 6.2832) * 10) % 10) + 10) % 10 : 10, h = H / UNIT, wd = (h * FW) / FH, st = stageOf(ageOf(w)), jump = up ? Math.abs(Math.sin((1 - p.cheer) * Math.PI * 3)) * H * (st === 'elder' ? 0.02 : st === 'kid' ? 0.14 : 0.09) * Math.min(1, p.cheer * 2) : 0, br = walk || up ? 1 : 1 + Math.sin(p.t * 1.9) * 0.008;
  g.save(); g.translate(x, y); g.fillStyle = `rgba(4,10,18,${jump > 1 ? 0.2 : 0.34})`; g.beginPath(); g.ellipse(0, 0, H * 0.17, H * 0.045, 0, 0, 7); g.fill();
  if (p.night > 0.5) { const q = g.createRadialGradient(0, -H * 0.4, 1, 0, -H * 0.4, H * 0.62); q.addColorStop(0, `rgba(255,206,120,${0.5 * p.night})`); q.addColorStop(1, 'rgba(255,190,90,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, -H * 0.4, H * 0.62, 0, 7); g.fill(); }
  g.scale(p.dir < 0 ? -1 : 1, br); g.translate(0, -jump); g.imageSmoothingQuality = 'high'; g.drawImage(s.day, i * FW, 0, FW, FH, -wd / 2, -h * FOOT, wd, h); if (p.night > 0.02) { g.globalAlpha = p.night * 0.36; g.drawImage(s.dark, i * FW, 0, FW, FH, -wd / 2, -h * FOOT, wd, h); }
  g.restore();
}
