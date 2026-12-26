/** حركة هادئة: الرقم يعدّ مرة حين يظهر، ومرة حين تمر عليه. تتوقف لمن طلب تقليل الحركة. */
import { calm } from './ui.ts';
const seen = new Set<string>(), run = new WeakSet<Element>();
const parse = (s: string): { a: string; n: number; dec: number; z: string } | null => { const m = s.match(/^([^\d]*)(\d[\d,]*(?:\.\d+)?)(.*)$/s); return m ? { a: m[1], n: +m[2].replace(/,/g, ''), dec: (m[2].split('.')[1] || '').length, z: m[3] } : null; };
function count(e: HTMLElement, from = 0): void {
  const last = e.lastChild, t = e.childElementCount ? null : e.textContent || '', p = t ? parse(t) : null; if (!p || !p.n || run.has(e) || !last) return; run.add(e); const t0 = performance.now(), D = Math.min(900, 420 + Math.log10(p.n + 1) * 160), w = e.offsetWidth; if (getComputedStyle(e).display !== 'inline') e.style.minWidth = w + 'px';
  const f = (n: number): void => { if (!e.isConnected) return; const k = Math.min(1, (n - t0) / D), v = p.n * (from + (1 - from) * (1 - (1 - k) ** 3)); e.textContent = p.a + (k < 1 ? v.toLocaleString('en-US', { minimumFractionDigits: p.dec, maximumFractionDigits: p.dec }) : t!.slice(p.a.length, t!.length - p.z.length)) + p.z; if (k < 1) requestAnimationFrame(f); else { run.delete(e); e.style.minWidth = ''; } }; requestAnimationFrame(f);
}
/** النص مع عنوانه مفتاح: الرقم نفسه لا يعدّ من جديد مع كل رسم */
const key = (e: HTMLElement): string => `${e.textContent}|${e.nextElementSibling?.textContent || e.parentElement?.className || ''}`;
const io = typeof IntersectionObserver === 'undefined' ? null : new IntersectionObserver(xs => { for (const x of xs) if (x.isIntersecting) { io!.unobserve(x.target); const e = x.target as HTMLElement, k = key(e); if (!seen.has(k)) { seen.add(k); count(e); } } }, { threshold: 0.4 });
const SEL = '[data-up],.nums b,.mep-a b,.kp b,.sub-d>b,.lv>b,.bl strong';
const scan = (n: ParentNode & Node): void => { if (n instanceof Element && n.matches(SEL)) io?.observe(n); n.querySelectorAll?.(SEL).forEach(e => io?.observe(e)); };
const figs = (n: Element): HTMLCanvasElement[] => [...n.querySelectorAll<HTMLCanvasElement>('canvas[data-fig]')];
export const forgetCounts = (): void => seen.clear();
export function live(): void {
  if (!io) return; new MutationObserver(xs => { const F: HTMLCanvasElement[] = [], still = calm(); for (const x of xs) x.addedNodes.forEach(n => { if (n instanceof Element) { F.push(...figs(n)); if (!still) scan(n); } }); if (F.length) void import('./stage.ts').then(m => m.paintFigs(F)); }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('pointerover', e => { if (calm() || e.pointerType !== 'mouse') return; const c = (e.target as Element).closest?.('.nums>div,.mep-a>div,.kp,.pl0,.bl li,.sts .ring'); if (!c || c.contains(e.relatedTarget as Node)) return; const b = c.querySelector<HTMLElement>(SEL); if (b) count(b, 0.6); });
}
