/** لوحات الأهداف: مجسم كل هدف يكتمل بقدر ما أُنجز (stage.ts). */
import { L, esc } from './util.ts';
import { goalRate, goals } from './goals.ts';
import { calm, ic } from './ui.ts';
/** لوحة مجسم الهدف. spin: يدور، from: ما كان منجزاً قبل، فتنمو القطع أمامك. الرمز يظهر إن تعذّر الرسم */
export const fig = (id: string, e: string, o: { spin?: boolean; from?: number; cls?: string } = {}): string => `<span class="fig ${o.cls || ''}"><em aria-hidden="true">${e}</em><canvas data-fig="${id}" ${o.spin ? 'data-spin="1"' : ''} ${o.from === undefined ? '' : `data-from="${o.from}"`} aria-hidden="true"></canvas></span>`;
export function skyBoard(y: number): string { const gs = goals(y); if (!gs.length) return ''; const done = gs.filter(g => goalRate(g) >= 1).length;
  return `<section class="nsky" aria-label="${L('أهدافك مجسمة', 'Your goals in 3D')}"><div class="nsky-g ${gs.length === 1 ? 'one' : ''}">${gs.map(g => { const r = goalRate(g); return `<button type="button" data-a="v-goal" data-id="${g.id}" class="${r >= 1 ? 'full' : ''}">${fig(g.id, g.d.e)}<b>${esc(g.d.t)}</b><small data-up>${r >= 1 ? L('اكتمل', 'Complete') : `${Math.round(r * 100)}%`}</small></button>`; }).join('')}</div><button type="button" class="nsky-y" data-a="v-story" data-v="${y}">${ic('play')}<span>${L(`قصة ${y}`, `Story of ${y}`)}</span>${done ? `<small>${L(`${done} من ${gs.length} اكتملت`, `${done} of ${gs.length} complete`)}</small>` : ''}</button></section>`; }
/* ---------- قطعة جديدة ---------- */
let was: Map<string, number> | null = null, hide = 0;
export const forget = (): void => { was = null; };
/** بعد كل تغيير: إن تقدّم هدف نعرض مجسمه وهو ينمو */
export function watchStars(y: number): void {
  const now = new Map(goals(y).map(g => [g.id, goalRate(g)])), old = was; was = now; if (!old) return; const g = goals(y).find(x => old.has(x.id) && now.get(x.id)! > old.get(x.id)! + 0.001); if (!g) return;
  document.querySelector('#nst')?.remove(); const r = goalRate(g), e = document.createElement('div'), end = r >= 1; e.id = 'nst'; e.className = end ? 'end' : ''; e.setAttribute('role', 'status'); e.innerHTML = `${fig(g.id, g.d.e, { from: old.get(g.id)!, cls: 'big' })}<div><b>${esc(g.d.t)}</b><small>${end ? L('اكتمل هدفك', 'Your goal is complete') : L(`كبر هدفك، ${Math.round(r * 100)}%`, `Your goal grew, ${Math.round(r * 100)}%`)}</small>${end ? `<button type="button" class="btn" data-a="g-story" data-id="${g.id}">${ic('play')} ${L('شاهد قصة هدفك', 'Watch its story')}</button>` : ''}</div>`; document.body.append(e);
  clearTimeout(hide); hide = window.setTimeout(() => { e.classList.add('bye'); setTimeout(() => e.remove(), 400); }, end ? 9000 : calm() ? 1800 : 3100);
}
