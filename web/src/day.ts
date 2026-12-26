/** ما يخص اليوم: المهام والعادات ونسبة الإنجاز ومحطات المسار. مشترك بين الشاشات. */
import { all, log, memo, pref, reader } from './store.ts';
import type { Habit, Sleep, Task } from './model.ts';
import { dayRate, due, met, must, ratio, useVac } from './habit.ts';
useVac(() => pref().vac || []);
import { add, fromMins, hm, L, mins, today, ymd } from './util.ts';
import { PRAYERS, pname, sun, type Sun } from './sky.ts';
import { counted, fard, prayed, raw, rise, shown, since, wuduPts } from './rise.ts';
export { prayed };
export type TK = { id: string; d: Task }; export type HB = { id: string; d: Habit };
export const sunOf = (d: string): Sun => memo('sun:' + d, () => sun(pref(), d));
export const habits = (off = false): HB[] => memo('hb' + off, () => all('habit').filter(h => !!h.d.off === off).sort((a, b) => a.d.o - b.d.o));
export const habitsOn = (d: string): HB[] => memo('hon:' + d, () => habits().filter(h => due(h.d, reader(h.id), d)));
export const tasks = (): TK[] => memo('tk', () => all('task').sort((a, b) => (a.d.at || '99').localeCompare(b.d.at || '99') || b.d.p - a.d.p || a.d.o - b.d.o));
export const tasksOn = (d: string): TK[] => memo('ton:' + d, () => tasks().filter(({ d: t }) => t.d === d || (!!t.u && !!t.d && t.d < d && d <= lastOf(t))));
/** المهمة الممتدة أياماً تظهر كل يوم، وتُحسب مرة: يوم إنجازها أو آخر أيامها */
export const lastOf = (t: Task): string => { if (!t.u || !t.d) return t.d || ''; const x = t.done ? ymd(new Date(t.done)) : t.u; return x < t.d ? t.d : x > t.u ? t.u : x; };
export const dueOn = (d: string): TK[] => memo('due:' + d, () => tasksOn(d).filter(t => lastOf(t.d) === d));
export const late = (): TK[] => { const n = today(); return tasks().filter(t => !t.d.done && t.d.d && (t.d.u || t.d.d) < n).sort((a, b) => a.d.d!.localeCompare(b.d.d!)); };
export const taskShare = (t: Task): number => (t.done ? 1 : t.sub?.length ? t.sub.filter(s => s.x).length / t.sub.length : 0);
export const praysOn = (d: string): boolean => pref().pray !== false && d >= since() && !prayed(d).ex;
/** نسبة اليوم من 100: المهام والعادات والصلوات الخمس. وكل درجة عبادة بعد أسبوع التعوّد (rise.ts). */
export function score(d: string): number | null {
  return memo('sc:' + d, () => { let n = 0, s = 0; for (const h of habits()) { const v = reader(h.id); if (must(h.d, v, d)) { n++; s += Math.min(1, ratio(h.d, v, d)); } } for (const t of dueOn(d)) { n++; s += taskShare(t.d); } if (praysOn(d)) { const x = prayed(d); n += 5; s += PRAYERS.filter(k => x[k]).length; } if (pref().pray !== false && d >= since()) { const x = prayed(d); if (counted('raw', d)) { const r = raw(d); n++; s += r.v / r.of; } if (counted('dhk', d)) { for (const k of ['am', 'pm']) if (deenOn(k)) { n++; s += x[k] ? 1 : 0; } } for (const k of ['sl', 'duha', 'witr', 'qiyam'] as const) if (counted(k, d)) { n++; s += x[k] ? 1 : 0; } } return n ? s / n : null; });
}
export const habitScore = (d: string): number | null => memo('hs:' + d, () => dayRate(habits().map(h => ({ h: h.d, v: reader(h.id) })), d));
export function avg(from: string, to: string, f: (d: string) => number | null = score): number | null { let n = 0, s = 0; for (let d = from; d <= to; d = add(d, 1)) { const x = f(d); if (x !== null) { n++; s += x; } } return n ? s / n : null; }
export const sleepOf = (d: string): Sleep | undefined => all('sleep').find(s => s.d.d === d)?.d;
export const sleepLen = (s?: Sleep): number | null => (s?.bed && s.wake && s.wake > s.bed ? Math.min(960, (s.wake - s.bed) / 6e4) : null);
/** عبادات تُعرض على المسار، ويُخفى أي منها من الإعدادات */
export const DEEN = ['am', 'duha', 'pm', 'night', 'sl'] as const;
export const deenOn = (k: string): boolean => pref().pray !== false && pref().deen?.[k] !== false;
/** الثلث الأخير من الليل: من المغرب إلى الفجر التالي */
export const nightOf = (d: string): { last: number; fajr: number } => { const s = sunOf(d), f = sunOf(add(d, 1)).f, len = 1440 - s.m + f; return { last: s.m + (len * 2) / 3, fajr: f }; };
const EXTRA: Record<string, number> = { am: 5, pm: 5, sl: 5, duha: 10, qiyam: 15, shaf: 5, witr: 10 };
export interface Pts { all: number; tasks: number; habits: number; pray: number; more: number; wudu: number; full: boolean }
/** نقاط اليوم: مهمة 10 والعاجلة 15، عادة 10، صلاة 10، نافلة وذكر 5 إلى 15، الوضوء 3، تسجيل النوم 5، ويوم كامل 30 */
export function points(d: string): Pts { return memo('pt:' + d, () => { let t = 0, h = 0; for (const x of dueOn(d)) if (x.d.done) t += x.d.p === 3 ? 15 : 10; for (const x of habits()) { const v = reader(x.id); if (v(d)?.skip) continue; if (due(x.d, v, d) || v(d)?.v) { const r = met(x.d, v, d) && v(d) ? 1 : x.d.type === 'quit' ? 0 : Math.min(1, ratio(x.d, v, d)); h += Math.floor(10 * r); } } const x = prayed(d), p = PRAYERS.filter(k => x[k]).length * 10, m = Object.entries(EXTRA).reduce((s, [k, n]) => s + (x[k] ? n : 0), 0) + raw(d).v + (sleepLen(sleepOf(d)) ? 5 : 0), full = score(d) === 1; t = Math.min(t, 150); h = Math.min(h, 100); const w = wuduPts(d); return { all: t + h + p + m + w + (full ? 30 : 0), tasks: t, habits: h, pray: p, more: m, wudu: w, full }; }); }
export interface Stop { au?: boolean; to?: string; soft?: boolean; k: 'deen' | 'wake' | 'pray' | 'task' | 'habit' | 'bed'; id: string; m: number; t: string; time: string; done: boolean; e: string; c: string; r: number }
/** وقت مقترح لما لا وقت له: أوسع فراغ في نافذته من اليوم. الناتج ثابت ما دام اليوم لم يتغير */
const WIN = { any: [0, 1260], am: [0, 690], noon: [735, 990], pm: [1020, 1290] } as const;
function gap(busy: number[], r: keyof typeof WIN, a0: number, z0: number): number { const a = Math.max(WIN[r][0], a0), z = Math.max(a + 30, Math.min(WIN[r][1], z0)), b = [a - 10, ...busy.filter(m => m > a && m < z).sort((x, y) => x - y), z + 10]; let at = a + 30, top = 0; for (let i = 1; i < b.length; i++) if (b[i] - b[i - 1] > top) { top = b[i] - b[i - 1]; at = (b[i] + b[i - 1]) / 2; } return Math.round(at / 15) * 15; }
/** مواعيد اليوم كله: ما حدده صاحبه، وما اقترحناه */
export function plan(d: string): Map<string, number> { return memo('plan:' + d, () => { const p = pref(), s = sunOf(d), a = mins(p.wake || '07:00') + 25, bd = mins(p.bed || '23:00'), z = (bd < 720 ? bd + 1440 : bd) - 45, busy = p.pray === false ? [] : [s.d, s.a, s.m, s.i], out = new Map<string, number>(), free: Array<[string, keyof typeof WIN]> = []; for (const t of tasksOn(d)) if (t.d.at) { out.set(t.id, mins(t.d.at)); busy.push(mins(t.d.at)); if (t.d.to && t.d.to > t.d.at) busy.push(mins(t.d.to)); } else free.push([t.id, 'any']); for (const h of habitsOn(d)) if (h.d.at) { out.set(h.id, mins(h.d.at)); busy.push(mins(h.d.at)); } else free.push([h.id, h.d.range]); free.sort((x, y) => (x[1] === 'any' ? 1 : 0) - (y[1] === 'any' ? 1 : 0)); for (const [id, r] of free) { const m = gap(busy, r, a, z); out.set(id, m); busy.push(m); } return out; }); }
/** أول فراغ مناسب لمهمة جديدة في هذا اليوم */
export function suggest(d: string, r: keyof typeof WIN = 'any'): string { const p = pref(), s = sunOf(d), n = new Date(), now = d === today() ? n.getHours() * 60 + n.getMinutes() + 20 : 0, bd = mins(p.bed || '23:00'); return fromMins(Math.min(1425, gap([...(p.pray === false ? [] : [s.d, s.a, s.m, s.i]), ...plan(d).values()], r, Math.max(mins(p.wake || '07:00') + 25, now), Math.max(now + 40, (bd < 720 ? bd + 1440 : bd) - 45)))); }
export function stops(d: string): Stop[] {
  const p = pref(), s = sunOf(d), out: Stop[] = [], sl = sleepOf(d), next = sleepOf(add(d, 1)), wake = sl?.wake ? mins(hm(new Date(sl.wake))) : mins(p.wake || '07:00');
  out.push({ k: 'wake', id: d, m: Math.min(wake, 1439), t: sl?.wake ? L('استيقظت', 'Woke up') : L('الاستيقاظ', 'Wake up'), time: fromMins(wake), done: !!sl?.wake, e: 'sun', c: '#F0A92B', r: sl?.wake ? 1 : 0 });
  if (p.pray !== false) { const x = prayed(d), fri = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)).getDay() === 5; for (const k of PRAYERS) out.push({ k: 'pray', id: k, m: s[k], t: pname(k, fri), time: fromMins(s[k]), done: !!x[k], e: '', c: '', r: x[k] ? 1 : 0 });
    const R = rise(), dn = (id: string, lv: 'dhk' | 'sl' | 'duha' | 'witr', m: number, t: string, e: string, r: number): void => { if (deenOn(id) && (shown(lv, d) || (id === 'night' && shown('qiyam', d))) && !habitsOn(d).some(h => h.d.t === t)) out.push({ k: 'deen', id, m, t, time: '', done: r >= 1, e, c: '#4FB89A', r, soft: !counted(lv, d) }); }, N = nightOf(d), late = p.qiyam === 'late', nm = late ? Math.round(N.last) % 1440 : Math.min(1425, s.i + 40), q = shown('qiyam', d) || !!x.qiyam, b0 = mins(p.bed || '23:00'); void R;
    dn('am', 'dhk', s.f + 20, L('أذكار الصباح', 'Morning adhkar'), 'sun', x.am ? 1 : 0); dn('duha', 'duha', s.rise + 70, L('صلاة الضحى', 'Duha prayer'), 'duha', x.duha ? 1 : 0); dn('pm', 'dhk', s.a + 25, L('أذكار المساء', 'Evening adhkar'), 'dusk', x.pm ? 1 : 0); dn('night', 'witr', nm, q ? L('قيام الليل والوتر', 'Night prayer & witr') : L('الشفع والوتر', 'Shaf‘ & witr'), 'moon', x.witr && (!q || x.qiyam) ? 1 : (['qiyam', 'shaf', 'witr'].filter(k => x[k]).length) / 3); dn('sl', 'sl', (b0 < 720 ? b0 + 1440 : b0) - 8, L('أذكار النوم', 'Sleep adhkar'), 'moon', x.sl ? 1 : 0); }
  const pl = plan(d); for (const t of tasksOn(d)) { const m = pl.get(t.id)!; out.push({ k: 'task', id: t.id, m, t: t.d.t, time: fromMins(m), to: t.d.to, au: !t.d.at, done: !!t.d.done, e: '', c: ['#8A94A0', '#3E8BD8', '#E8912D', '#DC4B3E'][t.d.p] || '#8A94A0', r: taskShare(t.d) }); }
  for (const h of habitsOn(d)) { if (log(h.id, d)?.skip) continue; const v = reader(h.id), m = pl.get(h.id)!; out.push({ k: 'habit', id: h.id, m, t: h.d.t, time: fromMins(m), au: !h.d.at, done: met(h.d, v, d), e: h.d.e, c: h.d.c, r: Math.min(1, ratio(h.d, v, d)) }); }
  const bm = mins(p.bed || '23:00'), slept = next?.bed, b = slept ? mins(hm(new Date(slept))) : bm; let m = b < 720 ? b + 1440 : b; if (slept && ymd(new Date(slept)) === d && b < 720) m = b;
  out.push({ k: 'bed', id: d, m, t: slept ? L('نمت', 'Slept') : L('النوم', 'Bedtime'), time: fromMins(b), done: !!slept, e: 'moon', c: '#7C83D6', r: slept ? 1 : 0 });
  return out.sort((a, b) => a.m - b.m || (a.k === 'pray' ? -1 : 1));
}
