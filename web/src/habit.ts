/** محرك العادات: حسابات صافية بلا واجهة. v(date) يعيد سجل اليوم أو undefined. */
import type { Habit, Log } from './model.ts';
import { add, diff, dow, monthDays, today, weekStart } from './util.ts';
export type Read = (d: string) => Log | undefined;
export const periodStart = (h: Habit, d: string): string => (h.per === 'week' ? weekStart(d) : h.per === 'month' ? d.slice(0, 8) + '01' : d);
const periodEnd = (h: Habit, d: string): string => (h.per === 'week' ? add(weekStart(d), 6) : h.per === 'month' ? d.slice(0, 8) + String(monthDays(+d.slice(0, 4), +d.slice(5, 7) - 1)).padStart(2, '0') : d);
/** ما أُنجز حتى هذا اليوم ضمن فترة الهدف */
export function amount(h: Habit, v: Read, d: string): number {
  if (h.per === 'day') return v(d)?.v ?? 0;
  let s = 0; for (let x = periodStart(h, d); x <= d; x = add(x, 1)) s += v(x)?.v ?? 0; return s;
}
export function ratio(h: Habit, v: Read, d: string): number {
  const a = amount(h, v, d);
  if (h.type === 'quit') return v(d) || h.per !== 'day' ? (a <= h.goal ? 1 : 0) : 0;
  return h.goal > 0 ? a / h.goal : a > 0 ? 1 : 0;
}
export const met = (h: Habit, v: Read, d: string): boolean => ratio(h, v, d) >= 1;
export const over = (h: Habit, v: Read, d: string): boolean => h.type === 'quit' && amount(h, v, d) > h.goal;
export const alive = (h: Habit, d: string): boolean => d >= h.from && (!h.to || d <= h.to);
/** أيام الإجازة لا تُحسب على المستخدم ولا تقطع سلسلته */
let vacs: () => Array<{ a: string; b?: string }> = () => [];
export const useVac = (f: typeof vacs): void => { vacs = f; };
export const away = (d: string): boolean => vacs().some(x => d >= x.a && (!x.b || d <= x.b));
/** العادة المرنة: عدد مرات ضمن أسبوع أو شهر أو كل س يوم */
type Flex = { k: 'nw' | 'nm' | 'nx'; n: number; x?: number };
export const flex = (h: Habit): Flex | null => (h.per === 'day' && (h.days.k === 'nw' || h.days.k === 'nm' || h.days.k === 'nx') ? (h.days as Flex) : null);
export function span(h: Habit, d: string): [string, string] {
  const f = flex(h); if (f?.k === 'nx') { const x = Math.max(1, f.x || 1), a = add(h.from, Math.floor(diff(h.from, d) / x) * x); return [a, add(a, x - 1)]; }
  if (f?.k === 'nm' || h.per === 'month') return [d.slice(0, 8) + '01', d.slice(0, 8) + String(monthDays(+d.slice(0, 4), +d.slice(5, 7) - 1)).padStart(2, '0')];
  const a = weekStart(d); return [a, add(a, 6)];
}
const inSpan = (h: Habit, v: Read, d: string, upto: string): number => { let n = 0; for (let x = span(h, d)[0]; x <= upto; x = add(x, 1)) if (alive(h, x) && met(h, v, x)) n++; return n; };
/** هل تظهر العادة في هذا اليوم؟ */
export function due(h: Habit, v: Read, d: string): boolean {
  if (!alive(h, d)) return false;
  if (h.per !== 'day') { if (h.type === 'quit' || (v(d)?.v ?? 0) > 0) return true; const p = add(d, -1); return p < periodStart(h, d) || !met(h, v, p); }
  const r = h.days;
  if (r.k === 'wd') return r.v.includes(dow(d));
  if (r.k === 'md') { const last = monthDays(+d.slice(0, 4), +d.slice(5, 7) - 1), n = +d.slice(8); return r.v.includes(n) || (n === last && r.v.some(x => x > last)); }
  if (r.k === 'x') return diff(h.from, d) % Math.max(1, r.n) === 0;
  if (r.k === 'xd') return r.v.includes((diff(h.from, d) % Math.max(1, r.x)) + 1);
  const f = flex(h); if (f) return !!v(d) || inSpan(h, v, d, add(d, -1)) < f.n;
  return true;
}
/** هل يُحسب هذا اليوم على المستخدم؟ العادة المرنة (3 مرات في الأسبوع) لا تُحسب تقصيراً ما دام في الأسبوع متسع. */
export function must(h: Habit, v: Read, d: string): boolean {
  if (!due(h, v, d) || v(d)?.skip) return false;
  if (met(h, v, d)) return true; if (away(d)) return false;
  if (h.per !== 'day') return d === periodEnd(h, d);
  const f = flex(h); if (!f) return true;
  return diff(d, span(h, d)[1]) + 1 <= f.n - inSpan(h, v, d, add(d, -1));
}
/** نتيجة كل فترة من البداية: 1 تحقق، 0 لم يتحقق، null لا يُحسب (تخطٍّ أو اليوم الجاري) */
export function runs(h: Habit, v: Read, upto = today()): Array<{ d: string; ok: 0 | 1 | null }> {
  const out: Array<{ d: string; ok: 0 | 1 | null }> = [], now = today();
  const f = flex(h); if (h.per === 'day' && !f) {
    for (let d = h.from; d <= upto && (!h.to || d <= h.to); d = add(d, 1)) if (due(h, v, d)) out.push({ d, ok: met(h, v, d) ? 1 : v(d)?.skip || d >= now || away(d) ? null : 0 });
    return out;
  }
  const rest = (a: string, b: string): boolean => { for (let x = a; x <= b; x = add(x, 1)) if (!away(x)) return false; return true; };
  for (let s = span(h, h.from)[0]; s <= upto; s = add(span(h, s)[1], 1)) {
    const e = span(h, s)[1], stop = e > upto ? upto : e, ok = f ? inSpan(h, v, s, stop) >= f.n : met(h, v, stop);
    out.push({ d: s, ok: ok && !(h.type === 'quit' && e >= now) ? 1 : e >= now || rest(s, e) ? null : 0 });
  }
  return out;
}
export interface Stats { streak: number; best: number; total: number; rate: number; sum: number }
export function stats(h: Habit, v: Read, upto = today()): Stats {
  let cur = 0, best = 0, total = 0, n = 0, sum = 0;
  for (const r of runs(h, v, upto)) { if (r.ok === null) continue; n++; if (r.ok) { cur++; total++; best = Math.max(best, cur); } else cur = 0; }
  for (let d = h.from; d <= upto; d = add(d, 1)) sum += v(d)?.v ?? 0;
  return { streak: cur, best, total, rate: n ? total / n : 0, sum };
}
/** نسبة اليوم لكل العادات: متوسط ما أُنجز من العادات المحسوبة عليه، أو null إن لم يكن عليه شيء */
export function dayRate(hs: Array<{ h: Habit; v: Read }>, d: string): number | null {
  let n = 0, s = 0; for (const { h, v } of hs) if (must(h, v, d)) { n++; s += Math.min(1, ratio(h, v, d)); }
  return n ? s / n : null;
}
