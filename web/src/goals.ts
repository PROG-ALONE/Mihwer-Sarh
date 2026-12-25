/** أهداف السنة بأسلوب العادات: شريط يمتلئ بالسحب، وحلقة، وأهداف جاهزة. الهدف يُقاس بخطوات أو برقم أو من عادة. */
import { all, get, log, logId, memo, reader, setLog, snapshot } from './store.ts';
import type { Goal } from './model.ts';
import { met } from './habit.ts';
import { add, clamp, count, diff, esc, L, monthDays, monthName, near, num, today, ym } from './util.ts';
import { confetti, ic, keypad, memoSheet, ring, sheet, snap, toast, vibe } from './ui.ts';
import { goalForm, stepRow, stepSheet, tickStep } from './vision.ts';
import { COLORS } from './palette.ts';
export type G = { id: string; d: Goal };
export const goals = (y: number): G[] => all('goal').filter(g => g.d.y === y).sort((a, b) => a.d.o - b.d.o);
export const goalsWithNumber = (): G[] => goals(+today().slice(0, 4)).filter(g => !!g.d.val);
const from = (g: Goal): string => ym(g.y, g.a), to = (g: Goal): string => ym(g.y, g.b, monthDays(g.y, g.b));
/** ما تحقق في كل شهر. الهدف المربوط بعادة يقرأ سجلها، وغيره يقرأ سجله هو */
export function byMonth({ id, d: g }: G): number[] {
  return memo('gm:' + id, () => { const m = Array<number>(12).fill(0), h = g.hab ? get('habit', g.hab) : undefined, v = reader(g.hab || id), t = today(), end = to(g) < t ? to(g) : t; if (g.hab && !h) return m; for (let x = from(g); x <= end; x = add(x, 1)) { const l = v(x); if (l && !l.skip) m[+x.slice(5, 7) - 1] += h && g.by === 'days' ? (met(h, v, x) ? 1 : 0) : l.v; } return m; });
}
export const goalAmount = (g: G): number => Math.round(byMonth(g).reduce((s, x) => s + x, 0) * 100) / 100;
export const goalRate = (g: G): number => (g.d.val ? clamp(goalAmount(g) / g.d.val, 0, 1) : g.d.steps.length ? g.d.steps.filter(s => s.x).length / g.d.steps.length : g.d.done ? 1 : 0);
/** أين كان ينبغي أن تكون اليوم لو توزّع الهدف بالتساوي على مدته */
export function pace(g: G): { k: 'done' | 'ahead' | 'on' | 'late' | 'soon' | 'over'; text: string; more?: string } {
  const t = today(), a = from(g.d), b = to(g.d), r = goalRate(g); if (r >= 1) return { k: 'done', text: L('وصلت إلى هدفك', 'You reached it') }; if (t < a) return { k: 'soon', text: L(`يبدأ في ${monthName(g.d.a)}`, `Starts in ${monthName(g.d.a)}`) }; if (t > b) return { k: 'over', text: L('انتهت مدته', 'Its time has ended') };
  const e = (diff(a, t) + 1) / (diff(a, b) + 1), left = diff(t, b) + 1, k = r >= e + 0.04 ? 'ahead' : r >= e - 0.06 ? 'on' : 'late';
  if (!g.d.val) return { k, text: k === 'late' ? L('تحتاج إلى خطوة هذا الشهر', 'Take a step this month') : L('أنت على الطريق', 'You are on track') };
  const need = (g.d.val - goalAmount(g)) / Math.max(1, left / 7), q = need < 1 ? Math.round(need * 10) / 10 || 0.1 : Math.ceil(need);
  const heavy = need > (3 * g.d.val) / ((diff(a, b) + 1) / 7); return { k, text: k === 'ahead' ? L('متقدم على خطتك', 'Ahead of plan') : k === 'on' ? L('على خطتك', 'On plan') : heavy ? L('متأخر عن خطتك', 'Behind plan') : L('متأخر قليلاً', 'A little behind'), more: heavy ? L(`بقي ${num(Math.round((g.d.val - goalAmount(g)) * 10) / 10)} ${esc(g.d.unit)}. يمكنك تمديد المدة أو تعديل الرقم.`, `${num(g.d.val - goalAmount(g))} ${esc(g.d.unit)} left. You can extend it or change the target.`) : L(`يكفيك ${num(q)} ${esc(g.d.unit)} في الأسبوع`, `${num(q)} ${esc(g.d.unit)} a week is enough`) };
}
export function goalBar(g: G): string {
  const { id, d } = g, r = goalRate(g), hand = !!d.val && !d.hab, val = d.val ? `<span data-live>${num(goalAmount(g))}</span>/${num(d.val)} ${esc(d.unit)}` : d.steps.length ? `${d.steps.filter(s => s.x).length}/${d.steps.length} ${L('خطوة', 'steps')}` : '', p = pace(g);
  return `<div class="bar h gb ${r >= 1 ? 'done' : ''}" ${hand ? `data-id="${id}" data-r="${r}" data-g="${d.val}"` : ''} style="--c:${d.c}">${hand ? `<div class="bar-x"><button type="button" data-a="g-add" data-id="${id}">${ic('plus')}<span>${L('إضافة', 'Add')}</span></button><button type="button" data-a="g-edit" data-id="${id}">${ic('edit')}<span>${L('تعديل', 'Edit')}</span></button></div>` : ''}<div class="bar-f" style="--r:${r}"><button type="button" class="bar-t" ${hand ? '' : `data-a="v-goal" data-id="${id}"`}><em>${d.e}</em><span class="gt"><b>${esc(d.t)}</b><small class="p-${p.k}">${p.text}</small></span></button><span class="bar-v">${val}</span></div></div>`;
}
export function goalLog(id: string, d: string, v: number): void {
  const g = get('goal', id); if (!g || !g.val || g.hab) return; if (d > today()) return toast(L('هذا اليوم لم يأتِ بعد', 'That day has not come yet')); if (d < from(g) || d > to(g)) return toast(L(`مدة الهدف من ${monthName(g.a)} إلى ${monthName(g.b)}`, `This goal runs ${monthName(g.a)} to ${monthName(g.b)}`));
  const was = goalRate({ id, d: g }), back = snapshot([logId(id, d)]); if (!setLog(id, d, { v: Math.max(0, Math.round(v * 100) / 100) })) return; const now = goalRate({ id, d: g }); vibe(now >= 1 && was < 1 ? [10, 40, 14] : 12);
  if (now >= 1 && was < 1) { confetti(); toast(L(`وصلت إلى هدفك: ${g.t}`, `Goal reached: ${g.t}`), back); } else toast(L('سُجّلت', 'Logged'), back);
}
export const goalAdd = (id: string, n: number, d = today()): void => goalLog(id, d, (log(id, d)?.v || 0) + n);
export function goalPad(id: string, done?: () => void): void { const g = get('goal', id); if (g) keypad(g.t, g.unit || '', '', n => { if (n > 0) goalAdd(id, n); done?.(); }, g.c); }
/** السحب البطيء يحدد المجموع، والفرق يُسجَّل على اليوم */
export function goalSlide(id: string, r: number): void { const g = get('goal', id); if (!g?.val) return; const want = snap(r * g.val, g.val), dl = want - goalAmount({ id, d: g }), cur = log(id, today())?.v || 0; if (dl) goalLog(id, today(), Math.max(0, cur + dl)); }
export function goalView(id: string): void {
  if (!get('goal', id)) return; const t = today();
  const body = (): string => { const g: G = { id, d: get('goal', id)! }, d = g.d, r = goalRate(g), p = pace(g), M = byMonth(g), plan = d.val ? d.val / (d.b - d.a + 1) : 0, mx = Math.max(1, plan, ...M), cur = +t.slice(0, 4) === d.y ? +t.slice(5, 7) - 1 : -1, h = d.hab && get('habit', d.hab), memos = all('log').filter(l => l.d.h === id && l.d.memo).sort((a, b) => b.d.d.localeCompare(a.d.d)).slice(0, 12), step = d.val ? (d.val >= 200 ? 10 : 1) : 0;
    return `<div class="hd"><p>${L(`من ${monthName(d.a)} إلى ${monthName(d.b)} ${d.y}`, `${monthName(d.a)} to ${monthName(d.b)} ${d.y}`)}</p>${ring(r, 268, 22, `<em>${d.e}</em><div class="hvr">${d.val && !h ? `<button type="button" data-a="minus" data-n="${step}" aria-label="${L('إنقاص', 'Decrease')}" ${log(id, t)?.v ? '' : 'disabled'}>−</button>` : ''}<span class="hv">${d.val ? num(goalAmount(g)) : Math.round(r * 100) + '%'}</span>${d.val && !h ? `<button type="button" data-a="plus" data-n="${step}" aria-label="${L('زيادة', 'Increase')}">+</button>` : ''}</div><small>${d.val ? `/${num(d.val)} ${esc(d.unit)}` : d.steps.length ? L(`${d.steps.filter(s => s.x).length} من ${count(d.steps.length, 'خطوة واحدة', 'خطوتين', 'خطوات', 'خطوة', '')}`, `${d.steps.filter(s => s.x).length} of ${d.steps.length} steps`) : L('بلا خطوات بعد', 'No steps yet')}</small>`, 'var(--c)', 'hr')}
    ${d.val && !h ? `<div class="pm"><button type="button" class="btn c" data-a="add">${L('إضافة', 'Add')}</button></div>` : ''}<p class="hs p-${p.k}">${p.text}</p>${p.more ? `<p class="mut">${p.more}</p>` : ''}${h ? `<p class="mut">${L(`يمتلئ من عادة ${h.e} ${esc(h.t)}`, `Filled by ${h.e} ${esc(h.t)}`)}</p>` : ''}${d.why ? `<p class="mm">${esc(d.why)}</p>` : ''}</div>
    <nav class="hn"><button type="button" data-a="memo">${ic('memo')}<span>${L('ملاحظة', 'Memo')}</span></button><button type="button" data-a="step">${ic('plus')}<span>${L('خطوة', 'Step')}</span></button>${d.val || d.steps.length ? '' : `<button type="button" data-a="reach">${ic('flag')}<span>${d.done ? L('لم أصل', 'Undo') : L('وصلت', 'Reached')}</span></button>`}<button type="button" data-a="edit">${ic('edit')}<span>${L('تعديل', 'Edit')}</span></button></nav>
    ${d.val ? `<div class="card gch"><h2>${L('شهراً بشهر', 'Month by month')}</h2><div class="cb plan"><u style="bottom:${20 + (plan / mx) * 118}px"></u>${M.map((v, m) => `<div class="${m === cur ? 'cur' : ''} ${m < d.a || m > d.b ? 'out' : ''}" title="${monthName(m)}: ${num(v)}"><i class="${v >= plan ? 'ok' : ''}" style="height:${(v / mx) * 100}%"></i><small>${m + 1}</small></div>`).join('')}</div><p class="lg"><i></i>${L('بلغ حصة الشهر', 'Month target met')}<i class="un"></i>${L('أقل منها', 'Below it')}</p><p class="mut">${L(`حصة الشهر ${num(Math.round(plan * 10) / 10)} ${esc(d.unit)}`, `${num(Math.round(plan * 10) / 10)} ${esc(d.unit)} per month`)}</p></div>` : ''}
    ${d.steps.length ? `<div class="card gch"><h2>${L('خطواته', 'Its steps')}</h2>${d.steps.slice().sort((a, b) => a.m - b.m).map(s => `<p class="gm">${monthName(s.m)}</p>${stepRow(g, s)}`).join('')}</div>` : ''}
    ${memos.length ? `<div class="card gch"><h2>${L('ملاحظاتك', 'Your memos')}</h2>${memos.map(l => `<div class="me"><small>${near(l.d.d)} ${esc(l.d.mood || '')}</small><p>${esc(l.d.memo!)}</p></div>`).join('')}</div>` : ''}`; };
  const g0 = get('goal', id)!, s = sheet({ title: `${g0.e} ${esc(g0.t)}`, html: body(), full: true, cls: 'habit', color: g0.c, on: async (a, b) => { const g = get('goal', id); if (!g) return s.close(); const v = log(id, t)?.v || 0;
    if (a === 'add') return goalPad(id); if (a === 'plus') goalAdd(id, +b.dataset.n!); else if (a === 'minus') goalLog(id, t, Math.max(0, v - +b.dataset.n!)); else if (a === 'v-tick') tickStep(id, b.dataset.s!); else if (a === 'v-step') return stepSheet(g.y, id, b.dataset.s!, 0); else if (a === 'step') return stepSheet(g.y, id, null, Math.max(g.a, Math.min(g.b, +t.slice(5, 7) - 1)));
    else if (a === 'reach') { const { patch } = await import('./store.ts'); patch('goal', id, { done: g.done ? undefined : Date.now() }); if (!g.done) { vibe([10, 40, 14]); confetti(); } }
    else if (a === 'memo') { const l = log(id, t); return memoSheet(`${g.e} ${g.t}`, l?.memo || '', l?.mood || '', (x, m) => { setLog(id, t, { memo: x || undefined, mood: m || undefined }); }, g.c); } else if (a === 'edit') { s.close(); return goalForm(g.y, id); } s.render(body()); } });
  (s.el as HTMLElement & { refresh?: () => void }).refresh = () => { if (get('goal', id)) s.render(body()); };
}
/* ---------- أهداف جاهزة ---------- */
type Ready = [string, string, string, number, string, string, number, string?, string?];
const CATS: Array<[string, string, Ready[]]> = [
  ['🎓', L('تعلّم', 'Learn'), [['📚', 'أقرأ 12 كتاباً', 'Read 12 books', 12, 'كتاب', 'books', 4], ['🗣️', 'أتعلم لغة', 'Learn a language', 100, 'ساعة', 'hours', 7], ['🎓', 'أنهي دورة', 'Finish a course', 0, '', '', 0, 'أختار الدورة\nالنصف الأول\nالنصف الثاني\nمشروع التخرج', 'Pick it\nFirst half\nSecond half\nFinal project'], ['✍️', 'أكتب كل أسبوع', 'Write weekly', 52, 'مقالة', 'posts', 8]]],
  ['🕌', L('عبادة', 'Worship'), [['📗', 'أختم القرآن', 'Complete the Quran', 604, 'صفحة', 'pages', 1], ['🤲', 'أحفظ جزء عمّ', 'Memorise Juz Amma', 37, 'سورة', 'surahs', 2], ['🌙', 'أصوم تطوعاً', 'Voluntary fasting', 24, 'يوم', 'days', 9], ['🪙', 'صدقة كل أسبوع', 'Weekly charity', 52, 'مرة', 'times', 4]]],
  ['🏃', L('صحة وحركة', 'Health'), [['🏃', 'أجري 300 كم', 'Run 300 km', 300, 'كم', 'km', 5], ['🏋️', 'أتمرن 150 مرة', 'Work out 150 times', 150, 'مرة', 'times', 6], ['🚶', 'أمشي 1000 كم', 'Walk 1000 km', 1000, 'كم', 'km', 2], ['⚽', 'ألعب مع الفريق', 'Play with the team', 40, 'مرة', 'times', 0]]],
  ['💼', L('عمل', 'Work'), [['💻', 'أطلق مشروعي', 'Launch my project', 0, '', '', 9, 'الفكرة\nالنموذج الأول\nأول مستخدمين\nالإطلاق', 'Idea\nPrototype\nFirst users\nLaunch'], ['🧠', 'ساعات عمل بتركيز', 'Deep work hours', 300, 'ساعة', 'hours', 0], ['🏆', 'شهادة مهنية', 'A certificate', 0, '', '', 3, 'أختار الشهادة\nأنهي المنهج\nاختبار تجريبي\nالاختبار', 'Pick it\nFinish the syllabus\nMock exam\nExam']]],
  ['🏡', L('حياة', 'Life'), [['🏡', 'أرتّب البيت', 'Refresh the house', 0, '', '', 7, 'غرفة الجلوس\nالمطبخ\nغرف النوم\nالحديقة', 'Living room\nKitchen\nBedrooms\nGarden'], ['📞', 'أزور أقاربي', 'Visit family', 24, 'زيارة', 'visits', 7], ['✈️', 'سفرة العائلة', 'A family trip', 0, '', '', 1, 'الوجهة والموعد\nالحجز\nالسفر', 'Place and dates\nBooking\nTravel'], ['🎨', 'هواية جديدة', 'A new hobby', 40, 'ساعة', 'hours', 8]]],
];
export function goalNew(y: number): void {
  let c = 0; const t = today(), a = y === +t.slice(0, 4) ? +t.slice(5, 7) - 1 : 0, base = (): Goal => ({ y, t: '', e: '🎯', c: COLORS[goals(y).length % COLORS.length], a, b: 11, steps: [], o: Date.now() });
  const body = (): string => `<div class="chips scroll cats" role="group">${CATS.map((x, i) => `<button type="button" data-a="c" data-v="${i}" aria-pressed="${i === c}">${x[0]} ${x[1]}</button>`).join('')}</div><div class="opts new">${CATS[c][2].map((x, i) => `<button type="button" data-a="g" data-v="${i}"><span><em>${x[0]}</em> ${L(x[1], x[2])}<small>${x[3] ? `${num(x[3])} ${L(x[4], x[5])}` : L('بخطوات', 'With steps')}</small></span><i>${ic('plus')}</i></button>`).join('')}</div><button type="button" class="btn float" data-a="own">${L('هدف من عندي', 'My own goal')}</button>`;
  const s = sheet({ title: L(`هدف في ${y}`, `Goal for ${y}`), html: body(), full: true, on: (k, b) => { if (k === 'c') { c = +b.dataset.v!; return s.render(body()); } const x = k === 'g' ? CATS[c][2][+b.dataset.v!] : null; s.close(); goalForm(y, null, x ? { ...base(), e: x[0], t: L(x[1], x[2]), c: COLORS[x[6]], ...(x[3] ? { val: x[3], unit: L(x[4], x[5]) } : {}) } : base(), x?.[7] ? L(x[7], x[8]!) : ''); } });
}
