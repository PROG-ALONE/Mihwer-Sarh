/** ما يخص اليوم: المهام والعادات ونسبة الإنجاز ومحطات المسار. مشترك بين الشاشات. */
import { all, log, memo, pref, reader } from './store.ts';
import type { Habit, Sleep, Task } from './model.ts';
import { dayRate, due, met, must, ratio, useVac } from './habit.ts';
useVac(() => pref().vac || []);
import { add, fromMins, hm, L, mins, today, ymd } from './util.ts';
import { PRAYERS, pname, sun, type Sun } from './sky.ts';
export type TK = { id: string; d: Task }; export type HB = { id: string; d: Habit };
export const sunOf = (d: string): Sun => memo('sun:' + d, () => sun(pref(), d));
export const habits = (off = false): HB[] => memo('hb' + off, () => all('habit').filter(h => !!h.d.off === off).sort((a, b) => a.d.o - b.d.o));
export const habitsOn = (d: string): HB[] => memo('hon:' + d, () => habits().filter(h => due(h.d, reader(h.id), d)));
export const tasks = (): TK[] => memo('tk', () => all('task').sort((a, b) => (a.d.at || '99').localeCompare(b.d.at || '99') || b.d.p - a.d.p || a.d.o - b.d.o));
export const tasksOn = (d: string): TK[] => memo('ton:' + d, () => tasks().filter(t => t.d.d === d));
export const late = (): TK[] => { const n = today(); return tasks().filter(t => !t.d.done && t.d.d && t.d.d < n).sort((a, b) => a.d.d!.localeCompare(b.d.d!)); };
export const taskShare = (t: Task): number => (t.done ? 1 : t.sub?.length ? t.sub.filter(s => s.x).length / t.sub.length : 0);
/** نسبة اليوم من المهام والعادات. الصلاة لا تدخل فيها. */
export function score(d: string): number | null {
  return memo('sc:' + d, () => { let n = 0, s = 0; for (const h of habits()) { const v = reader(h.id); if (must(h.d, v, d)) { n++; s += Math.min(1, ratio(h.d, v, d)); } } for (const t of tasksOn(d)) { n++; s += taskShare(t.d); } return n ? s / n : null; });
}
export const habitScore = (d: string): number | null => memo('hs:' + d, () => dayRate(habits().map(h => ({ h: h.d, v: reader(h.id) })), d));
export function avg(from: string, to: string, f: (d: string) => number | null = score): number | null { let n = 0, s = 0; for (let d = from; d <= to; d = add(d, 1)) { const x = f(d); if (x !== null) { n++; s += x; } } return n ? s / n : null; }
export const sleepOf = (d: string): Sleep | undefined => all('sleep').find(s => s.d.d === d)?.d;
export const prayed = (d: string): Record<string, number> => all('pray').find(p => p.d.d === d)?.d.x || {};
export const sleepLen = (s?: Sleep): number | null => (s?.bed && s.wake && s.wake > s.bed ? Math.min(960, (s.wake - s.bed) / 6e4) : null);
export interface Stop { k: 'wake' | 'pray' | 'task' | 'habit' | 'bed'; id: string; m: number; t: string; time: string; done: boolean; e: string; c: string; r: number }
const RANGE = { any: 0, am: 9 * 60, noon: 14 * 60, pm: 20 * 60 };
export function stops(d: string): Stop[] {
  const p = pref(), s = sunOf(d), out: Stop[] = [], sl = sleepOf(d), next = sleepOf(add(d, 1)), wake = sl?.wake ? mins(hm(new Date(sl.wake))) : mins(p.wake || '07:00');
  out.push({ k: 'wake', id: d, m: Math.min(wake, 1439), t: sl?.wake ? L('استيقظت', 'Woke up') : L('الاستيقاظ', 'Wake up'), time: fromMins(wake), done: !!sl?.wake, e: 'sun', c: '#F0A92B', r: sl?.wake ? 1 : 0 });
  if (p.pray !== false) { const x = prayed(d), fri = new Date(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8)).getDay() === 5; for (const k of PRAYERS) out.push({ k: 'pray', id: k, m: s[k], t: pname(k, fri), time: fromMins(s[k]), done: !!x[k], e: '', c: '', r: x[k] ? 1 : 0 }); }
  for (const t of tasksOn(d)) if (t.d.at) out.push({ k: 'task', id: t.id, m: mins(t.d.at), t: t.d.t, time: t.d.at, done: !!t.d.done, e: '', c: ['#8A94A0', '#3E8BD8', '#E8912D', '#DC4B3E'][t.d.p] || '#8A94A0', r: taskShare(t.d) });
  for (const h of habitsOn(d)) if (h.d.at || h.d.range !== 'any') { const v = reader(h.id); out.push({ k: 'habit', id: h.id, m: h.d.at ? mins(h.d.at) : RANGE[h.d.range], t: h.d.t, time: h.d.at || '', done: met(h.d, v, d), e: h.d.e, c: h.d.c, r: Math.min(1, ratio(h.d, v, d)) }); }
  const bm = mins(p.bed || '23:00'), slept = next?.bed, b = slept ? mins(hm(new Date(slept))) : bm; let m = b < 720 ? b + 1440 : b; if (slept && ymd(new Date(slept)) === d && b < 720) m = b;
  out.push({ k: 'bed', id: d, m, t: slept ? L('نمت', 'Slept') : L('النوم', 'Bedtime'), time: fromMins(b), done: !!slept, e: 'moon', c: '#7C83D6', r: slept ? 1 : 0 });
  return out.sort((a, b) => a.m - b.m || (a.k === 'pray' ? -1 : 1));
}
/** بلا وقت: تظهر تحت العنوان لينجزها متى شاء */
export const loose = (d: string): { ts: TK[]; hs: HB[] } => ({ ts: [...(d === today() ? late() : []), ...tasksOn(d).filter(t => !t.d.at)], hs: habitsOn(d).filter(h => !h.d.at && h.d.range === 'any' && !log(h.id, d)?.skip) });
