/** أفعال المستخدم على البيانات، كل فعل مع تراجع. */
import { del, get, log, logId, patch, pref, put, reader, setLog, setPref, snapshot } from './store.ts';
import type { Habit, Renew, Task } from './model.ts';
import { met, periodStart } from './habit.ts';
import { add, addMonths, L, today, uid } from './util.ts';
import { confetti, fx, keypad, memoSheet, toast, vibe } from './ui.ts';
import { habitScore, score } from './day.ts';
import { pname } from './sky.ts';
fx.snd = () => pref().snd !== false; fx.fun = () => pref().fun !== false; fx.pre = u => pref().pre?.[u] || [];
fx.keep = (u, n) => { const p = { ...pref().pre }; p[u] = [...(p[u] || []), n].sort((a, b) => a - b).slice(-6); setPref({ pre: p }); };
const party = (before: number | null, d: string): void => { if (d === today() && (before ?? 0) < 1 && score(d) === 1) { confetti(); toast(L('أكملت يومك كله', 'Your whole day is done')); } };

export function taskDone(id: string): void {
  const t = get('task', id); if (!t) return; const was = score(today()), ids = [id], nid = uid(); if (t.rep) ids.push(nid); if (t.goal) ids.push(t.goal); const back = snapshot(ids);
  if (t.done) { if (patch('task', id, { done: undefined })) mark(t, false); return; }
  if (!patch('task', id, { done: Date.now(), sub: t.sub?.map(s => ({ ...s, x: s.x || Date.now() })) })) return; mark(t, true); vibe();
  // المتكررة: ننشئ الموعد التالي، ونتجاوز ما فات منه
  if (t.rep && t.d) { let n = t.d; do n = t.rep === 'd' ? add(n, 1) : t.rep === 'w' ? add(n, 7) : addMonths(n, 1, t.day || +t.d.slice(8)); while (n <= today() && n <= t.d); while (n < today()) n = t.rep === 'd' ? add(n, 1) : t.rep === 'w' ? add(n, 7) : addMonths(n, 1, t.day || +t.d.slice(8)); put('task', nid, { ...t, d: n, day: t.day || +t.d.slice(8), done: undefined, goal: undefined, step: undefined, sub: t.sub?.map(s => ({ t: s.t })) }); }
  toast(L('أُنجزت', 'Done'), back); party(was, t.d || '');
}
function mark(t: Task, on: boolean): void { const g = t.goal && get('goal', t.goal); if (g && t.step) patch('goal', t.goal!, { steps: g.steps.map(s => (s.i === t.step ? { ...s, x: on ? Date.now() : undefined } : s)) }); }
export function subDone(id: string, i: number): void { const t = get('task', id); if (!t?.sub) return; const sub = t.sub.map((s, k) => (k === i ? { ...s, x: s.x ? undefined : Date.now() } : s)); if (patch('task', id, { sub }) && !t.done && sub.every(s => s.x)) taskDone(id); }
export function stepDone(gid: string, sid: string): void { const g = get('goal', gid), s = g?.steps.find(x => x.i === sid); if (!g || !s) return; const on = !s.x, t = s.task && get('task', s.task); if (!patch('goal', gid, { steps: g.steps.map(x => (x.i === sid ? { ...x, x: on ? Date.now() : undefined } : x)) })) return; if (t) patch('task', s.task!, { done: on ? Date.now() : undefined }); if (on) { vibe(); if (g.steps.every(x => x.i === sid || x.x)) { confetti(); toast(L(`وصلت إلى هدفك: ${g.t}`, `Goal reached: ${g.t}`)); } } }

const after = (h: Habit, id: string, d: string, wasMet: boolean, was: number | null): void => {
  const ok = met(h, reader(id), d); if (ok && !wasMet) { vibe([10, 40, 14]); if (h.memo) setTimeout(() => memoFor(id, d, true), 350); }
  if (d === today() && (was ?? 0) < 1 && habitScore(d) === 1 && ok && !wasMet) confetti();
};
export function habitSet(id: string, d: string, v: number, note = true): void {
  const h = get('habit', id); if (!h) return; if (d > today()) return toast(L('هذا اليوم لم يأتِ بعد', 'That day has not come yet'));
  const was = habitScore(d), m = met(h, reader(id), d), back = snapshot([logId(id, d)]); if (!setLog(id, d, { v: Math.max(0, Math.round(v * 100) / 100), skip: undefined })) return; if (note) toast(L('سُجّلت', 'Logged'), back); after(h, id, d, m, was);
}
export const habitAdd = (id: string, d: string, n: number): void => habitSet(id, d, (log(id, d)?.v || 0) + n);
/** يكمل ما بقي من هدف الفترة. عادة الترك: يسجل أنه التزم. */
export function habitFull(id: string, d: string): void { const h = get('habit', id); if (!h) return; if (h.type === 'quit') return habitSet(id, d, log(id, d)?.v || 0); let before = 0; if (h.per !== 'day') for (let x = periodStart(h, d); x < d; x = add(x, 1)) before += log(id, x)?.v || 0; habitSet(id, d, Math.max(log(id, d)?.v || 0, h.goal - before)); }
export function habitQuick(id: string, d: string): void { const h = get('habit', id); if (!h) return; if (h.type === 'quit' || h.gest === 'done') habitFull(id, d); else if (h.gest === 'pad') habitPad(id, d); else habitAdd(id, d, h.add || 1); }
export function habitPad(id: string, d: string): void { const h = get('habit', id); if (h) keypad(h.t, h.unit, '', n => { if (n > 0) habitAdd(id, d, n); }, h.c); }
export function habitSkip(id: string, d: string): void { const back = snapshot([logId(id, d)]); if (setLog(id, d, { skip: true, v: 0 })) toast(L('تخطّيتها اليوم، وسلسلتك محفوظة', 'Skipped today; your streak is safe'), back); }
export function habitReset(id: string, d: string): void { const back = snapshot([logId(id, d)]); if (del('log', logId(id, d))) toast(L('أُعيدت إلى الصفر', 'Reset'), back); }
export function memoFor(id: string, d: string, auto = false): void { const h = get('habit', id), l = log(id, d); if (!h) return; memoSheet(`${h.e} ${h.t}`, l?.memo || '', l?.mood || '', (t, m) => { if (t === ' never') { patch('habit', id, { memo: false }); return; } if (t !== (l?.memo || '') || m !== (l?.mood || '')) setLog(id, d, { memo: t || undefined, mood: m || undefined }); }, h.c, auto ? `<button type="button" class="link" data-a="never">${L('لا تسألني بعد الإنجاز في هذه العادة', 'Do not ask again for this habit')}</button>` : ''); }

export function pray(d: string, k: string): void { if (d > today()) return; const id = 'p:' + d, o = get('pray', id), x = { ...o?.x }, back = snapshot([id]); if (x[k]) delete x[k]; else x[k] = Date.now(); if (put('pray', id, { d, x }) && x[k]) { vibe(); toast(L(`سُجّلت صلاة ${pname(k)}، تقبّل الله`, `${pname(k)} marked`), back); } }
export function sleepMark(d: string, k: 'bed' | 'wake', at: number | undefined): void { const id = 's:' + d; put('sleep', id, { ...get('sleep', id), d, [k]: at }); }
export const nextDate = (s: Renew, from = s.next): string => (s.k === 'w' ? add(from, 7 * s.n) : addMonths(from, (s.k === 'y' ? 12 : 1) * s.n, s.day));
export function renewed(id: string): void { const s = get('sub', id); if (!s) return; const back = snapshot([id]); let n = nextDate(s); while (n <= today()) n = nextDate(s, n); if (patch('sub', id, { next: n })) { vibe(); toast(L('جُدّد، وسأذكّرك بالموعد القادم', 'Renewed. I will remind you next time'), back); } }
export const bedOf = (): string => pref().bed || '23:00';
