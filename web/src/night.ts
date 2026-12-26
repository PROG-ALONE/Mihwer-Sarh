/** بيتك آخر الطريق: لوحة واحدة تُغلق بها يومك. ما أنجزت، ونومك وقيلولتك، ومزاجك وكلمة عنه. */
import { get, log, pref, put, setLog } from './store.ts';
import { sleepMark } from './act.ts';
import { habitsOn, prayed, score, sleepLen, sleepOf, tasksOn } from './day.ts';
import { met } from './habit.ts';
import { reader } from './store.ts';
import { add, clamp, dayShort, esc, hijri, hm, L, longDay, mins, minsN, t12, toDate, today } from './util.ts';
import { deenOpen } from './deen.ts';
import { counted, shown } from './rise.ts';
import { PRAYERS } from './sky.ts';
import { play } from './sound.ts';
import { $, $$, ic, MOODS, ring, sheet, toast } from './ui.ts';
const NAPS = [0, 15, 20, 30, 45, 60, 90, 120];
/** يُعدّ اليوم مغلقاً إن كتبت عنه شيئاً أو سجّلت نوم ليلته */
export const dayLogged = (d: string): boolean => { const l = log('mood', d); return !!(l?.mood || l?.memo || sleepOf(add(d, 1))?.bed); };
const asked = (): number => (mins(pref().wake || '07:00') - mins(pref().bed || '23:00') + 1440) % 1440 || 480;
/** ساعة النوم بعد الظهر تعود إلى مساء اليوم السابق */
const bedAt = (d: string, b: string): number => toDate(+b.slice(0, 2) >= 12 ? add(d, -1) : d, b).getTime();
/** wake: فُتحت من محطة الاستيقاظ، فتبدأ بنوم البارحة وحده */
export function dayEnd(d: string, wake = false): void {
  const t = today(); if (d > t) return toast(L('هذا اليوم لم يأتِ بعد', 'That day has not come yet'));
  let mood = log('mood', d)?.mood || '', memo = log('mood', d)?.memo || '', nap = sleepOf(d)?.nap ?? -1, b0 = '', w0 = '', b1 = ''; const g = asked();
  const pull = (): void => { const v = (q: string, o: string): string => $<HTMLInputElement>(q, s.el)?.value ?? o; b0 = v('#sc-b', b0); w0 = v('#sc-w', w0); b1 = v('#sc-t', b1); memo = ($<HTMLTextAreaElement>('#sc-m', s.el)?.value ?? memo); };
  const row = (i: string, n: string, a: number, z: number): string => (z ? `<div><i>${ic(i)}</i><b>${a}<small>/${z}</small></b><span>${n}</span></div>` : '');
  const body = (): string => {
    const x = sleepOf(d), len = sleepLen(x), ts = tasksOn(d), hs = habitsOn(d), pr = prayed(d), sc = score(d) || 0, w7 = Array.from({ length: 7 }, (_, i) => add(d, i - 6)), v7 = w7.map(k => sleepLen(sleepOf(k))), nx = sleepOf(add(d, 1)), sl = pref().pray !== false && pref().deen?.sl !== false && shown('sl', d);
    const sleep = `<section class="nbx"><h3>${ic('moon')}${L('نوم البارحة', 'Last night')}${len ? `<b>${minsN(len)}</b>` : ''}</h3>${wake && !x?.wake && d === t ? `<button type="button" class="btn sun" data-a="up">${ic('sun')} ${L(`استيقظت الآن، ${t12(hm(new Date()))}`, `I just woke up, ${t12(hm(new Date()))}`)}</button>` : ''}<div class="row2"><label class="f"><span>${L('نمت', 'Slept at')}</span><input type="time" id="sc-b" value="${b0 || (x?.bed ? hm(new Date(x.bed)) : pref().bed || '23:00')}"></label><label class="f"><span>${L('استيقظت', 'Woke at')}</span><input type="time" id="sc-w" value="${w0 || (x?.wake ? hm(new Date(x.wake)) : pref().wake || '07:00')}"></label></div><div class="f"><span>${L('القيلولة', 'Nap')}</span><div class="chips scroll">${NAPS.map(n => `<button type="button" data-a="sc-n" data-v="${n}" aria-pressed="${n === nap}">${n ? L(`${n} د`, `${n}m`) : L('بلا', 'None')}</button>`).join('')}</div></div><div class="sb7" role="img" aria-label="${L('نوم آخر سبع ليالٍ', 'Last seven nights')}"><u style="--g:${clamp(g / 600, 0, 1).toFixed(2)}"></u>${v7.map((v, i) => `<div class="${w7[i] === d ? 'on' : ''}"><i class="${v && v >= g - 30 ? 'ok' : ''}" style="--h:${v ? clamp((v / 600) * 100, 8, 100) : 3}%"></i><small>${dayShort(w7[i])}</small></div>`).join('')}</div></section>`;
    if (wake) return `${sleep}<button type="button" class="btn" data-a="sc-ok">${L('حفظ', 'Save')}</button>`;
    return `<div class="nsum">${ring(sc, 92, 8, `<b data-up>${Math.round(sc * 100)}%</b>`, 'var(--gold)')}<div class="nnum">${pref().pray === false ? '' : row('mosque', L('صلوات', 'Prayers'), PRAYERS.filter(k => pr[k]).length, 5)}${row('task', L('مهام', 'Tasks'), ts.filter(k => k.d.done).length, ts.length)}${row('habit', L('عادات', 'Habits'), hs.filter(h => met(h.d, reader(h.id), d)).length, hs.length)}</div></div>
      <section class="nbx"><h3>${L('كيف كان يومك؟', 'How was your day?')}</h3><div class="moods" role="group" aria-label="${L('التعبير', 'Mood')}">${MOODS.map(m => `<button type="button" data-a="m" data-v="${m}" aria-pressed="${m === mood}">${m}</button>`).join('')}</div><textarea id="sc-m" rows="2" maxlength="1000" placeholder="${L('كلمة عن يومك (اختياري)', 'A line about today (optional)')}">${esc(memo)}</textarea></section>
      ${sleep}
      <section class="nbx"><h3>${ic('home')}${L('نوم هذه الليلة', 'Tonight')}</h3><label class="f"><span>${L('أنام عند', 'Sleeping at')}</span><input type="time" id="sc-t" value="${b1 || (nx?.bed ? hm(new Date(nx.bed)) : '')}"></label>${sl ? `<button type="button" class="rw box" data-a="dk">${ic('moon')}<span>${L('أذكار النوم', 'Sleep adhkar')}</span><b>${pr.sl ? L('قُرئت', 'Read') : counted('sl', d) ? '' : L('للتعوّد', 'practice')}</b>${ic('fwd', 'dir')}</button>` : ''}</section>
      <div class="row2">${d === t || (d === add(t, -1) && new Date().getHours() < 6) ? `<button type="button" class="btn ghost" data-a="zz">${ic('moon')} ${L('سأنام الآن', 'Sleeping now')}</button>` : ''}<button type="button" class="btn" data-a="sc-ok">${L('حفظ اليوم', 'Save the day')}</button></div>`;
  };
  const save = (now?: 'bed' | 'wake'): void => {
    pull(); const old = sleepOf(d), touched = !!old || !!now || wake || b0 !== (pref().bed || '23:00') || w0 !== (pref().wake || '07:00'); if (now === 'wake') w0 = hm(new Date());
    if (touched && b0 && w0) { const bed = bedAt(d, b0), up = toDate(d, w0).getTime(); if (up <= bed) return toast(L('الاستيقاظ بعد النوم. راجع الوقتين.', 'Wake time must be after bedtime.')); put('sleep', 's:' + d, { ...get('sleep', 's:' + d), d, bed, wake: up, ...(nap < 0 ? {} : { nap }) }); } else if (nap >= 0) put('sleep', 's:' + d, { ...get('sleep', 's:' + d), d, nap });
    if (!wake) { const k = add(d, 1); if (now === 'bed') sleepMark(d === t && new Date().getHours() < 6 ? d : k, 'bed', Date.now()); else if (b1) sleepMark(k, 'bed', bedAt(k, b1)); if (mood || memo.trim() || log('mood', d)) setLog('mood', d, { memo: memo.trim() || undefined, mood: mood || undefined }); }
    s.close(); play('done'); toast(now === 'bed' ? L('نوماً هنيئاً. سُجّل وقتك.', 'Sleep well. Time logged.') : now === 'wake' ? L('صباح الخير. سُجّل وقتك.', 'Good morning. Time logged.') : L('حُفظ يومك', 'Day saved'));
  };
  const s = sheet({ title: wake ? L('صباحك', 'Your morning') : L('نهاية يومك', 'End of your day'), cls: 'night', html: `<p class="sl-t">${longDay(d)}، ${hijri(d, pref().hj || 0)}</p>${body()}`, on: (a, b) => {
    const v = b.dataset.v || ''; if (a === 'm') { mood = mood === v ? '' : v; $$('.moods button', s.el).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === mood))); }
    else if (a === 'sc-n') { nap = nap === +v ? -1 : +v; $$('[data-a=sc-n]', s.el).forEach(x => x.setAttribute('aria-pressed', String(+x.dataset.v! === nap))); }
    else if (a === 'dk') { s.close(); deenOpen('sl', d); } else if (a === 'zz') save('bed'); else if (a === 'up') save('wake'); else if (a === 'sc-ok') save();
  } });
}
