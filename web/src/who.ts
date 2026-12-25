/** من يمشي في مسارك: الجنس والعمر واللباس، بمعاينة حية. */
import { pref, setPref } from './store.ts';
import { ageOf, CLOTH, drawHero, SKINS, stageOf, type Who } from './hero.ts';
import { L } from './util.ts';
import { $, calm, chips, ic, sheet } from './ui.ts';
export const who = (): Who => pref().who || { g: 'm' };
let W: Who = { g: 'm' };
const yr = new Date().getFullYear();
export function whoHTML(): string {
  const a = ageOf(W), s = stageOf(a), big = s !== 'kid', fit = W.fit ?? (s === 'elder' ? 'b' : 'a');
  return `<div class="wp"><canvas id="wpv" aria-hidden="true"></canvas></div>${chips('w-g', [['m', L('ذكر', 'Male')], ['f', L('أنثى', 'Female')]], W.g, 'two')}
  <label class="f"><span>${L('العمر', 'Age')}</span><input id="wa" type="number" inputmode="numeric" min="3" max="100" value="${W.y ? a : ''}" placeholder="30"></label>
  ${W.g === 'm' ? `<div class="f"><span>${L('اللباس', 'Clothing')}</span>${chips('w-f', [['a', L('قميص', 'Shirt')], ['b', L('دشداشة', 'Thobe')]], fit)}</div>` : `<div class="f"><span>${L('اللباس', 'Clothing')}</span>${big ? chips('w-f', [['a', L('ثوب طويل', 'Long dress')], ['b', L('عباءة', 'Abaya')]], fit) : ''}${chips('w-v', [['1', L('بحجاب', 'With hijab')], ['0', L('بلا حجاب', 'No hijab')]], (W.veil ?? a >= 9) ? '1' : '0')}</div>`}
  <div class="f"><span>${L('لون اللباس', 'Clothing colour')}</span><div class="wc">${CLOTH.map(c => `<button type="button" data-a="w-c" data-v="${c}" style="--c:${c}" aria-pressed="${(W.col || (W.g === 'f' ? CLOTH[2] : CLOTH[1])) === c}" aria-label="${c}">${ic('check')}</button>`).join('')}</div></div>
  <div class="f"><span>${L('لون البشرة', 'Skin tone')}</span><div class="wc">${SKINS.map((c, i) => `<button type="button" data-a="w-s" data-v="${i}" style="--c:${c}" aria-pressed="${(W.sk ?? 1) === i}" aria-label="${i + 1}">${ic('check')}</button>`).join('')}</div></div>`;
}
/** يقرأ ما كُتب في خانة العمر */
export function whoAge(v: string): void { const n = Math.round(+v); W.y = n >= 3 && n <= 100 ? yr - n : undefined; }
export function whoTap(a: string, v: string): boolean { if (a === 'w-g') { W = { g: v as 'm', y: W.y, sk: W.sk }; } else if (a === 'w-f') W.fit = v as 'a'; else if (a === 'w-v') W.veil = v === '1'; else if (a === 'w-c') W.col = v; else if (a === 'w-s') W.sk = +v; else return false; return true; }
export const whoStart = (): void => { W = { ...who() }; };
export const whoSave = (): void => { setPref({ who: { ...W } }); };
export function whoLive(): void {
  const c = $<HTMLCanvasElement>('#wpv'); if (!c) return; const g = c.getContext('2d')!, k = Math.min(2, devicePixelRatio || 1), w = 150, h = 150; c.width = w * k; c.height = h * k; const t0 = performance.now();
  const f = (n: number): void => { if (!c.isConnected) return; const t = (n - t0) / 1000; g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); drawHero(g, w / 2, h - 12, 122, W, { ph: t * 5.4, sp: calm() ? 0 : 1, dir: document.dir === 'rtl' ? -1 : 1, cheer: 0, night: 0, t }); if (!calm()) requestAnimationFrame(f); }; f(t0); if (calm()) c.addEventListener('redraw', () => f(performance.now()));
}
export function whoSheet(done: () => void): void { whoStart(); const s = sheet({ title: L('شخصيتك على المسار', 'Your walker'), html: whoHTML() + `<button type="button" class="btn" data-a="ok">${L('حفظ', 'Save')}</button>`, input: e => { const t = e.target as HTMLInputElement; if (t.id === 'wa') { whoAge(t.value); if (e.type === 'change') re(); } }, on: (a, b) => { if (a === 'ok') { whoSave(); s.close(); done(); } else if (whoTap(a, b.dataset.v || '')) re(); return undefined; } }); const re = (): void => { s.render(whoHTML() + `<button type="button" class="btn" data-a="ok">${L('حفظ', 'Save')}</button>`); whoLive(); }; whoLive(); }
