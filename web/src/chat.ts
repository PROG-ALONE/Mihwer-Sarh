/** مساعد نيسب: محادثة قصيرة وزر صوت. يجيب من بياناتك على الجهاز، ويضيف بعد أن تراجع ما فهمه. */
import { all, get, patch, pref, put, reader, snapshot } from './store.ts';
import type { Habit } from './model.ts';
import { best, split, understand, type Ctx, type Intent, type TaskPlan } from './assist.ts';
import { habitAdd, habitFull, taskDone } from './act.ts';
import { pray } from './worship.ts';
import { avg, habits, habitsOn, late, score, stops, sunOf, tasksOn } from './day.ts';
import { met, stats } from './habit.ts';
import { goalAmount, goalRate, goals, pace } from './goals.ts';
import { goalForm } from './vision.ts';
import { guess, habitForm } from './habits.ts';
import { buys, quickBuy, subsList } from './remind.ts';
import { PC, PN, spanT, taskSheet } from './tasks.ts';
import { pname, PRAYERS } from './sky.ts';
import { add, count, daysN, diff, dow, esc, fromMins, L, mins, near, num, t12, today, uid, weekStart } from './util.ts';
import { $, ic, sheet, snd, toast, vibe } from './ui.ts';
import { canListen, listen, type Ear } from './voice.ts';
type Card = { k: 'task'; x: TaskPlan } | { k: 'buy'; xs: string[] } | { k: 'habit'; h: Habit } | { k: 'goal'; t: string; val?: number; unit?: string } | { k: 'plan'; xs: Array<{ id: string; at: string }> };
interface Msg { me?: boolean; h: string; card?: Card; used?: string }
const log: Msg[] = [];
export const ctx = (): Ctx => { const s = sunOf(today()), n = new Date(); return { base: today(), now: n.getHours() * 60 + n.getMinutes(), pray: { f: s.f, d: s.d, a: s.a, m: s.m, i: s.i }, bed: mins(pref().bed || '23:00') }; };
const li = (xs: string[]): string => `<ul>${xs.map(x => `<li>${x}</li>`).join('')}</ul>`;
const pct = (n: number | null): string => (n === null ? L('لا شيء محسوب', 'nothing counted') : `${Math.round(n * 100)}%`);
const HELP = (): string => `${L('أستطيع أن:', 'I can:')}${li([L('أضيف مهمة بوقتها: «ذكرني أتصل بالطبيب غداً الساعة خمسة ونص»', 'Add a task: “call the doctor tomorrow 5 pm”'), L('أسجل إنجازك: «شربت ثلاثة أكواب» أو «خلصت التقرير»', 'Log: “done report”'), L('أضيف عادة أو هدفاً أو مشتريات', 'Add a habit, goal or shopping'), L('أخبرك بيومك وصلاتك وإنجازك: «ماذا بقي لي اليوم؟»', 'Tell you about your day'), L('أرتّب مهام اليوم في أوقات فارغة: «رتب يومي»', 'Fit today’s tasks into free time: “plan my day”')])}`;
function planDay(): Msg {
  const t = today(), n = new Date(), now = n.getHours() * 60 + n.getMinutes(), end = Math.max(now + 30, (b => (b < 720 ? b + 1440 : b))(mins(pref().bed || '23:00')) - 30), busy = stops(t).filter(s => s.k !== 'habit').map(s => [s.m - 10, s.m + (s.k === 'pray' ? 25 : 60)]), todo = [...late(), ...tasksOn(t)].filter(x => !x.d.done && !(x.d.at && x.d.d === t)).sort((a, b) => b.d.p - a.d.p), xs: Array<{ id: string; at: string }> = [];
  let m = Math.ceil((now + 10) / 15) * 15; for (const x of todo.slice(0, 8)) { while (m + 45 <= end) { const c = busy.find(b => m < b[1] && m + 45 > b[0]); if (!c) break; m = Math.ceil(c[1] / 15) * 15; } if (m + 45 > end || m >= 1440 - 15) break; xs.push({ id: x.id, at: fromMins(m) }); m += 60; }
  if (!todo.length) return { h: L('كل مهام اليوم لها وقت، ولا شيء ينتظر الترتيب.', 'Everything today already has a time.') }; if (!xs.length) return { h: L('لم يبق في يومك وقت فارغ يكفي. الأفضل أن تنقل الباقي إلى الغد.', 'No free time left today. Better move the rest to tomorrow.') };
  return { h: L('هذه أوقات فارغة بين صلواتك ومواعيدك، والأهم أولاً:', 'Free slots between your prayers and plans, most important first:'), card: { k: 'plan', xs } };
}
function answer(i: Extract<Intent, { k: 'ask' }>): Msg {
  const t = today(), d = i.d || t;
  if (i.a === 'help') return { h: HELP() }; if (i.a === 'plan') return planDay();
  if (i.a === 'pray') { const s = sunOf(d), now = ctx().now!; if (i.p) return { h: `${pname(i.p, dow(d) === 5)} ${d === t ? '' : near(d) + ' '}${L('الساعة', 'at')} <b>${t12(fromMins(s[i.p as 'f']))}</b>` }; const nx = PRAYERS.find(k => s[k] > now); return { h: `${nx && d === t ? L(`القادمة ${pname(nx, dow(d) === 5)} بعد ${num(s[nx] - now)} دقيقة.`, `Next: ${pname(nx)} in ${num(s[nx] - now)} min.`) : near(d)}${li(PRAYERS.map(k => `${pname(k, dow(d) === 5)} <b>${t12(fromMins(s[k]))}</b>`))}` }; }
  if (i.a === 'score') { const w = weekStart(t), lw = avg(add(w, -7), add(w, -1)), tw = avg(w, t); return { h: `${L('اليوم', 'Today')} <b>${pct(score(t))}</b>، ${L('وهذا الأسبوع', 'this week')} <b>${pct(tw)}</b>${lw === null || tw === null ? '' : `، ${tw >= lw ? L(`أعلى من الأسبوع الماضي (${pct(lw)})`, `up from ${pct(lw)}`) : L(`والأسبوع الماضي كان ${pct(lw)}`, `last week was ${pct(lw)}`)}`}.` }; }
  if (i.a === 'streak') { const xs = habits().map(h => ({ h, s: stats(h.d, reader(h.id)) })).filter(x => x.s.streak > 0).sort((a, b) => b.s.streak - a.s.streak).slice(0, 5); return { h: xs.length ? li(xs.map(x => `${x.h.d.e} ${esc(x.h.d.t)}: <b>${num(x.s.streak)}</b>`)) : L('لا سلسلة جارية الآن. أكمل عادة اليوم وتبدأ.', 'No streak yet. Complete one today.') }; }
  if (i.a === 'goals') { const g = goals(+t.slice(0, 4)); return { h: g.length ? li(g.map(x => `${x.d.e} ${esc(x.d.t)}: <b>${x.d.val ? `${num(goalAmount(x))}/${num(x.d.val)}` : pct(goalRate(x))}</b>، ${pace(x).text}`)) : L('لا أهداف لهذه السنة بعد. قل: «هدف جديد أقرأ 12 كتاباً».', 'No goals yet.') }; }
  if (i.a === 'subs') { const s = subsList().filter(x => !x.d.off).slice(0, 5); return { h: s.length ? li(s.map(x => `${x.d.e} ${esc(x.d.t)}: <b>${near(x.d.next)}</b>${diff(t, x.d.next) > 1 ? ` (${daysN(diff(t, x.d.next))})` : ''}`)) : L('لا اشتراكات مسجلة.', 'No subscriptions.') }; }
  if (i.a === 'buy') { const b = buys().filter(x => !x.d.x); return { h: b.length ? li(b.slice(0, 15).map(x => `${esc(x.d.t)}${x.d.q ? ` (${esc(x.d.q)})` : ''}`)) : L('قائمة المشتريات فارغة.', 'The list is empty.') }; }
  if (i.a === 'late') { const x = late(); return { h: x.length ? li(x.slice(0, 8).map(y => `${esc(y.d.t)}، ${near(y.d.d!)}`)) : L('لا شيء متأخر.', 'Nothing overdue.') }; }
  const ts = tasksOn(d).filter(x => i.a === 'day' || !x.d.done), hs = habitsOn(d).filter(h => i.a === 'day' ? d >= t : !met(h.d, reader(h.id), d)), L8 = d === t ? late() : [];
  const out = [...ts.map(x => `${x.d.done ? '✓ ' : ''}${esc(x.d.t)}${x.d.at ? ` <b>${t12(x.d.at)}</b>` : ''}`), ...(hs.length ? [`${L('العادات', 'Habits')}: ${hs.map(h => esc(h.d.t)).join('، ')}`] : []), ...(L8.length ? [L(`${count(L8.length, 'مهمة متأخرة', 'مهمتان متأخرتان', 'مهام متأخرة', 'مهمة متأخرة', '')}`, `${L8.length} overdue`)] : [])];
  return { h: out.length ? `${near(d)}:${li(out)}` : i.a === 'left' ? L('لم يبق شيء. أكملت يومك.', 'Nothing left. Your day is complete.') : L(`لا شيء مسجل ${near(d)}.`, `Nothing for ${near(d)}.`) };
}
function reply(raw: string): Msg[] {
  return split(raw).map((s): Msg => {
    const i = understand(s, ctx()), t = today();
    if (i.k === 'ask') return answer(i);
    if (i.k === 'task') return { h: i.sure ? L('هذا ما فهمته. أضيفها؟', 'Here is what I understood. Add it?') : L('هل أضيفها مهمة؟', 'Add this as a task?'), card: { k: 'task', x: i.x } };
    if (i.k === 'buy') return { h: L('إلى قائمة المشتريات:', 'To the shopping list:'), card: { k: 'buy', xs: i.xs } };
    if (i.k === 'habit') { const g = guess(i.t); return { h: L('عادة جديدة:', 'New habit:'), card: { k: 'habit', h: { ...g, t: i.t, goal: i.goal > 1 || i.unit ? i.goal : g.goal, unit: i.unit || g.unit, range: i.range || g.range, days: i.days ? { k: 'nw', n: i.days } : g.days, gest: i.goal > 1 ? (i.goal >= 12 ? 'pad' : 'add') : g.gest } } }; }
    if (i.k === 'goal') return { h: L('أفتح لك الهدف لتكمله؟', 'Open this goal to finish it?'), card: { k: 'goal', t: i.t, val: i.val, unit: i.unit } };
    if (i.k === 'pray') { if (stops(t).some(x => x.k === 'pray' && x.id === i.p && x.done)) return { h: L(`${pname(i.p)} مسجلة من قبل.`, `${pname(i.p)} is already marked.`) }; pray(t, i.p); return { h: L(`سجّلت ${pname(i.p, dow(t) === 5)}. تقبّل الله.`, `Marked ${pname(i.p)}.`) }; }
    if (i.k === 'log') {
      const H = habitsOn(t).map(h => ({ id: h.id, t: h.d.t, h: h.d as Habit | null })), T = [...tasksOn(t), ...late(), ...all('task').filter(x => !x.d.d)].filter(x => !x.d.done).map(x => ({ id: x.id, t: x.d.t, h: null })), b = best(i.q, [...H, ...T], x => x.t);
      if (!b) return { h: L(`لم أجد «${esc(i.q || s)}» في مهام اليوم وعاداته. اكتب اسمها كما هي عندك.`, `I could not find “${esc(i.q || s)}”.`) };
      if (!b.h) { taskDone(b.id); return { h: L(`أنجزت «${esc(b.t)}».`, `Done: “${esc(b.t)}”.`) }; }
      if (i.n && b.h.goal > 1) habitAdd(b.id, t, i.n); else habitFull(b.id, t); const l = reader(b.id)(t)?.v || 0; return { h: `${b.h.e} ${esc(b.t)}: <b>${num(l)}${b.h.goal > 1 ? `/${num(b.h.goal)} ${esc(b.h.unit)}` : ''}</b>${met(b.h, reader(b.id), t) ? L('، اكتملت', ', complete') : ''}` };
    }
    if (i.k === 'move') { const b = best(i.q, all('task').filter(x => !x.d.done), x => x.d.t); if (!b) return { h: L(`لم أجد مهمة باسم «${esc(i.q)}».`, `No task called “${esc(i.q)}”.`) }; const back = snapshot([b.id]), d = i.d || b.d.d || t; if (patch('task', b.id, { d, at: i.at || b.d.at })) toast(L('نُقلت', 'Moved'), back); return { h: L(`نقلت «${esc(b.d.t)}» إلى ${near(d)}${i.at ? ` ${t12(i.at)}` : ''}.`, `Moved “${esc(b.d.t)}” to ${near(d)}.`) }; }
    return { h: `${L('لم أفهم هذا. أنا مساعد لنيسب فقط، ولا أجيب عن أسئلة عامة.', 'I did not get that. I only help with Naysab.')} ${HELP()}` };
  });
}
const chip = (x: string, c = ''): string => `<span ${c ? `style="--c:${c}" class="pc"` : ''}>${x}</span>`;
function cardHTML(c: Card, i: number, used?: string): string {
  const b = (a: string, t: string, k = ''): string => `<button type="button" class="btn sm ${k}" data-a="${a}" data-v="${i}">${t}</button>`;
  const body = c.k === 'task' ? `<b>${esc(c.x.t)}</b><p class="cc">${chip(c.x.d ? near(c.x.d) : L('بلا موعد', 'No date'))}${c.x.at ? chip(c.x.to ? spanT(c.x.at, c.x.to) : t12(c.x.at)) : ''}${c.x.u ? chip(L(`حتى ${near(c.x.u)}`, `until ${near(c.x.u)}`)) : ''}${c.x.p ? chip(PN()[c.x.p], PC[c.x.p]) : ''}${c.x.rep ? chip({ d: L('كل يوم', 'Daily'), w: L('كل أسبوع', 'Weekly'), m: L('كل شهر', 'Monthly') }[c.x.rep]) : ''}${c.x.rem !== undefined ? chip(c.x.rem ? L(`تذكير قبل ${c.x.rem >= 1440 ? daysN(c.x.rem / 1440) : `${num(c.x.rem)} دقيقة`}`, `Remind ${c.x.rem} min before`) : L('تذكير في الموعد', 'Reminder on time')) : ''}</p>${c.x.sub ? li(c.x.sub.map(esc)) : ''}${c.x.note ? `<p class="mut">${esc(c.x.note)}</p>` : ''}` : c.k === 'buy' ? li(c.xs.map(esc)) : c.k === 'habit' ? `<b>${c.h.e} ${esc(c.h.t)}</b><p class="cc">${chip(`${num(c.h.goal)} ${esc(c.h.unit)}`)}${chip(c.h.days.k === 'nw' ? L(`${c.h.days.n} مرات في الأسبوع`, `${c.h.days.n}× a week`) : L('كل يوم', 'Every day'))}</p>` : c.k === 'goal' ? `<b>${esc(c.t)}</b>` : li(c.xs.map(x => `<b>${t12(x.at)}</b> ${esc(get('task', x.id)?.t || '')}`));
  return `<div class="cd2">${body}${used ? `<p class="mut">${used}</p>` : `<div class="cb2">${b('c-ok', c.k === 'goal' ? L('افتح الهدف', 'Open') : c.k === 'plan' ? L('اعتمدها', 'Use these') : L('أضف', 'Add'))}${c.k === 'task' || c.k === 'habit' ? b('c-edit', L('تعديل', 'Edit'), 'ghost') : ''}${b('c-no', L('إلغاء', 'Cancel'), 'ghost')}</div>`}</div>`;
}
export function chat(voice = false, first = '', write?: () => void): void {
  if (!log.length) log.push({ h: L('أنا رفيق، مساعدك في نيسب. اضغط الميكروفون وقل ما تريد، أو اكتبه.', 'I am Rafiq, your Naysab assistant. Tap the mic and speak, or type.') });
  let ear: Ear | null = null;
  const SUG = [L('ماذا بقي لي اليوم؟', 'What is left today?'), L('رتب يومي', 'Plan my day'), L('كم نسبة إنجازي؟', 'How am I doing?'), L('متى الصلاة القادمة؟', 'When is the next prayer?')];
  const list = (): string => log.map((m, i) => `<div class="ms1 ${m.me ? 'me' : ''}">${m.h}${m.card ? cardHTML(m.card, i, m.used) : ''}</div>`).join('');
  const s = sheet({ title: L('رفيق', 'Rafiq'), cls: 'chat', left: write ? `<button type="button" class="rb" data-a="wr" aria-label="${L('إضافة بالكتابة', 'Add by typing')}">${ic('plus')}</button>` : '', html: `<div class="chat-l" role="log" aria-live="polite"></div><div class="chips scroll sg">${SUG.map(x => `<button type="button" data-a="sg">${x}</button>`).join('')}</div><p class="hear" aria-live="polite" hidden></p><form class="chat-f"><input id="ci" maxlength="400" autocomplete="off" placeholder="${L('اكتب أو تكلم', 'Type or speak')}" aria-label="${L('رسالة إلى المساعد', 'Message')}"><button type="submit" class="rb" aria-label="${L('إرسال', 'Send')}">${ic('send')}</button><button type="button" class="mic" data-a="mic" aria-label="${L('تكلم', 'Speak')}" aria-pressed="false">${ic('mic')}</button></form>`, closed: () => { ear?.cancel(); ear = null; }, on: (a, b) => {
    if (a === 'wr') { s.close(); return write!(); } if (a === 'mic') return ear ? ear.stop() : hear(); if (a === 'sg') return say(b.textContent!); const i = +b.dataset.v!, m = log[i], c = m?.card; if (!c || m.used) return;
    if (a === 'c-no') m.used = L('لم تُضف', 'Not added');
    else if (c.k === 'task') { const x = c.x, d = { t: x.t.slice(0, 160), d: x.d, at: x.at, to: x.to, u: x.rep ? undefined : x.u, p: x.p, note: x.note, sub: x.sub?.map(t => ({ t: t.slice(0, 120) })), rem: x.rem ?? (x.at ? 0 : undefined), rep: x.d ? x.rep : undefined, day: x.d ? +x.d.slice(8) : undefined, o: Date.now() }; if (a === 'c-edit') { m.used = L('فُتحت للتعديل', 'Opened to edit'); draw(); s.close(); return taskSheet(null, d); } if (put('task', uid(), d)) m.used = L('أُضيفت إلى مهامك', 'Added to your tasks'); }
    else if (c.k === 'habit') { if (a === 'c-edit') { m.used = L('فُتحت للتعديل', 'Opened to edit'); s.close(); return habitForm(null, c.h); } if (put('habit', uid(), { ...c.h, o: Date.now() })) m.used = L('أُضيفت إلى عاداتك', 'Added to your habits'); }
    else if (c.k === 'buy') { if (quickBuy(c.xs.join('،'))) m.used = L('في قائمة المشتريات', 'On the shopping list'); }
    else if (c.k === 'goal') { m.used = L('فُتح الهدف', 'Opened'); s.close(); const y = +today().slice(0, 4), t = today(); return goalForm(y, null, { y, t: c.t.slice(0, 70), e: '🎯', c: '#F0B23C', val: c.val, unit: c.unit, a: +t.slice(5, 7) - 1, b: 11, steps: [], o: Date.now() }); }
    else { const back = snapshot(c.xs.map(x => x.id)); c.xs.forEach(x => patch('task', x.id, { d: today(), at: x.at })); m.used = L('صارت على مسارك', 'On your road'); toast(L('رُتّب يومك', 'Day planned'), back); }
    if (m.used && a === 'c-ok') vibe(); draw(); } });
  const box = $('.chat-l', s.el)!, hr = $('.hear', s.el)!, mic = $<HTMLButtonElement>('.mic', s.el)!, inp = $<HTMLInputElement>('#ci', s.el)!;
  const draw = (): void => { box.innerHTML = list(); box.scrollTop = box.scrollHeight; };
  const say = (t: string): void => { const x = t.trim(); if (!x) return; log.push({ me: true, h: esc(x) }, ...reply(x)); if (log.length > 60) log.splice(1, log.length - 60); draw(); };
  const idle = (): void => { if (ear) snd.play('recoff'); ear = null; mic.setAttribute('aria-pressed', 'false'); hr.hidden = true; };
  const hear = (): void => { snd.play('rec'); hr.hidden = false; hr.textContent = L('أسمعك…', 'Listening…'); mic.setAttribute('aria-pressed', 'true'); ear = listen({ live: t => { hr.textContent = t; }, done: t => { idle(); say(t); }, fail: w => { idle(); log.push({ h: w }); draw(); if (!canListen()) inp.focus(); } }); if (!ear) idle(); };
  $('form', s.el)!.addEventListener('submit', e => { e.preventDefault(); e.stopPropagation(); const v = inp.value; inp.value = ''; say(v); }); draw(); if (first) say(first); else if (voice) hear();
}
