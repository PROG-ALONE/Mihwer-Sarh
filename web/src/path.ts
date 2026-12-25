/** شاشة المسار: يوم وأسبوع وشهر وسنة، والسماء تتبع الساعة. */
import { all, get, log, pref, reader } from './store.ts';
import { habitQuick, pray, sleepMark, taskDone } from './act.ts';
import { avg, loose, prayed, score, sleepLen, sleepOf, stops, sunOf, taskShare, type Stop } from './day.ts';
import { met, ratio } from './habit.ts';
import { add, clamp, dayShort, daysG, daysN, dow, esc, fmt, fromMins, hm, L, longDay, minsN, monthDays, monthName, near, num, t12, toDate, today, week, ym } from './util.ts';
import { hello, moonAge, orb, phase, PRAYERS, pname } from './sky.ts';
import { $, calm, ic, ring, sheet } from './ui.ts';
export type Per = 'day' | 'week' | 'month' | 'year';
export const nowM = (): number => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const pct = (v: number | null): string => (v === null ? '' : `${Math.round(v * 100)}%`);

/* ---------- السماء ---------- */
export function skyHTML(d: string): string {
  const s = sunOf(d), n = nowM(), o = orb(s, n), age = moonAge(new Date()), left = 12 + o.x * 76, top = 46 - o.y * 32, lit = Math.abs(1 - 2 * age);
  return `<div class="sky" aria-hidden="true"><img class="v1" src="/journey-valley-dawn.jpg" alt=""><img class="v2" src="/journey-valley-wide.jpg" alt=""><i class="tint"></i><i class="stars"></i><i class="orb ${o.moon ? 'moon' : ''}" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%${o.moon ? `;--sh:${((age < 0.5 ? 1 : -1) * lit * 35).toFixed(1)}px` : ''}"></i><i class="fade"></i></div>`;
}
export const paintSky = (): void => { document.body.dataset.ph = phase(sunOf(today()), nowM()); };

const switcher = (p: Per): string => `<div class="seg" role="group" aria-label="${L('الفترة', 'Period')}">${([['day', L('اليوم', 'Day')], ['week', L('الأسبوع', 'Week')], ['month', L('الشهر', 'Month')], ['year', L('السنة', 'Year')]] as const).map(([k, t]) => `<button type="button" data-a="per" data-v="${k}" aria-pressed="${k === p}">${t}</button>`).join('')}</div>`;
const mover = (title: string, sub: string, now: boolean): string => `<div class="mv"><button type="button" class="rb" data-a="mv" data-v="-1" aria-label="${L('السابق', 'Previous')}">${ic('back', 'dir')}</button><button type="button" class="mv-t" data-a="now" ${now ? 'disabled' : ''}><b>${title}</b><small>${sub}</small></button><button type="button" class="rb" data-a="mv" data-v="1" aria-label="${L('التالي', 'Next')}">${ic('fwd', 'dir')}</button></div>`;
export function step(p: Per, d: string, n: number): string { if (p === 'day') return add(d, n); if (p === 'week') return add(d, 7 * n); const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1; if (p === 'month') { const t = y * 12 + m + n; return ym(Math.floor(t / 12), t % 12, Math.min(+d.slice(8), monthDays(Math.floor(t / 12), t % 12))); } return `${y + n}${d.slice(4)}`.replace('-02-29', '-02-28'); }

/* ---------- اليوم ---------- */
function nextUp(d: string, xs: Stop[]): string {
  const n = nowM(), t = d === today(), x = t ? xs.find(s => !s.done && s.m >= n && s.k !== 'wake') : undefined; if (!x) return '';
  const wait = x.m - n; return `<button type="button" class="nx" data-a="stop" data-k="${x.k}" data-id="${x.id}"><small>${L('التالي', 'Next')}</small><b>${esc(x.t)}</b><span>${wait < 1 ? L('الآن', 'now') : L(`بعد ${minsN(wait)}`, `in ${minsN(wait)}`)}</span></button>`;
}
const GAP = 104, TOP = 74;
function dayView(d: string): string {
  const xs = stops(d), s = sunOf(d), sc = score(d), lo = loose(d), t = today(), pr = prayed(d), dn = PRAYERS.filter(k => pr[k]).length;
  const tray = [...lo.ts.map(x => ({ id: x.id, k: 'task', t: x.d.t, r: taskShare(x.d), c: '#3E8BD8', e: '', sub: x.d.d! < d ? L(`من ${near(x.d.d!)}`, `from ${near(x.d.d!)}`) : '' })), ...lo.hs.map(x => ({ id: x.id, k: 'habit', t: x.d.t, r: Math.min(1, ratio(x.d, reader(x.id), d)), c: x.d.c, e: x.d.e, sub: x.d.goal > 1 ? `${num(log(x.id, d)?.v || 0)}/${num(x.d.goal)} ${esc(x.d.unit)}` : '' }))].sort((a, b) => (a.r >= 1 ? 1 : 0) - (b.r >= 1 ? 1 : 0));
  return `<div class="hero"><p class="hi">${d === t ? hello(s, nowM()) : near(d)}</p><h1>${longDay(d)}</h1><div class="hero-r">${sc === null ? '' : ring(sc, 74, 7, `<b>${pct(sc)}</b>`, 'var(--gold)')}<div>${nextUp(d, xs) || `<p class="nx still"><b>${sc === null ? L('يوم بلا مهام', 'Nothing planned') : sc >= 1 ? L('اكتمل اليوم', 'Day complete') : d < t ? L('انتهى هذا اليوم', 'This day has passed') : d > t ? L('لم يبدأ بعد', 'Not started yet') : L('لا مواعيد بعد الآن', 'No more timed stops')}</b></p>`}${pref().pray === false ? '' : `<p class="pdots" aria-label="${L(`الصلوات: ${dn} من 5`, `Prayers: ${dn} of 5`)}">${PRAYERS.map(k => `<i class="${pr[k] ? 'on' : ''}"></i>`).join('')}<small>${L('الصلوات', 'Prayers')}</small></p>`}</div></div></div>
  ${tray.length ? `<div class="tray"><h2>${L('متى شئت', 'Any time')}</h2><div class="tray-x">${tray.map(x => `<div class="tc ${x.r >= 1 ? 'done' : ''}" style="--c:${x.c}"><button type="button" class="tc-m" data-a="stop" data-k="${x.k}" data-id="${x.id}"><b>${x.e ? `<em>${x.e}</em>` : ''}${esc(x.t)}</b>${x.sub ? `<small>${x.sub}</small>` : ''}</button><button type="button" class="tc-c" data-a="tick" data-k="${x.k}" data-id="${x.id}" aria-label="${L('إنجاز', 'Complete')} ${esc(x.t)}">${ring(x.r, 34, 4, x.r >= 1 ? ic('check') : '', 'var(--c)')}</button></div>`).join('')}</div></div>` : ''}
  <div class="road" id="road" style="height:${TOP + xs.length * GAP + 40}px"><svg class="rd" aria-hidden="true"></svg><ol>${xs.map((x, i) => `<li class="st ${x.k} ${x.done ? 'done' : ''} ${d < t || (d === t && x.m < nowM()) ? 'past' : ''}" style="top:${TOP + i * GAP}px;--c:${x.c || 'var(--gold)'}" data-i="${i}">
    <button type="button" class="dot" data-a="tick" data-k="${x.k}" data-id="${x.id}" aria-pressed="${x.done}" aria-label="${esc(x.t)}">${x.done ? ic('check') : x.k === 'wake' || x.k === 'bed' ? ic(x.e) : x.e || ''}</button>
    <button type="button" class="lb" data-a="stop" data-k="${x.k}" data-id="${x.id}">${x.k === 'habit' && x.r > 0 && x.r < 1 ? `<i class="lb-r" style="width:${x.r * 100}%"></i>` : ''}<b>${esc(x.t)}</b><small>${x.time ? t12(x.time) : { am: L('صباحاً', 'Morning'), noon: L('بعد الظهر', 'Afternoon'), pm: L('مساءً', 'Evening'), any: '' }[get('habit', x.id)?.range || 'any']}</small></button></li>`).join('')}</ol><div class="walker" id="walker" aria-hidden="true"><svg viewBox="0 0 40 56"><ellipse cx="20" cy="53" rx="11" ry="2.600" fill="rgba(0,0,0,.35)"/><g class="legs" stroke="#22303B" stroke-width="5" stroke-linecap="round"><path class="l1" d="M19 35v15"/><path class="l2" d="M21 35v15"/></g><path d="M12 20q8-5 16 0l1 17H11Z" fill="#E4572E"/><path d="M9 20q-2 8 1 13" stroke="#E4572E" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M27 18q6 1 5 9t-5 7Z" fill="#0E7C86"/><circle cx="20" cy="11" r="7" fill="#E8B48C"/><path d="M12.500 10q0-8 7.500-8t7.500 8q-4-3-7.500-3t-7.500 3Z" fill="#2B2320"/></svg></div></div>`;
}
/** يرسم الطريق بعد وضع المحطات، ويضع الماشي حيث وصل الوقت */
let P: SVGPathElement | null = null, at = 0;
const place = (l: number): void => { const w = $('#walker'); if (!P || !w) return; const p = P.getPointAtLength(l); w.style.transform = `translate(${p.x - 20}px,${p.y - 50}px)`; const g = $('#rdone'); g?.setAttribute('stroke-dashoffset', String(P.getTotalLength() - l)); at = l; };
const lenAt = (i: number, n: number): number => { if (!P) return 0; const y = TOP + 22 + i * GAP, T = P.getTotalLength(); let a = 0, b = T; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (P.getPointAtLength(m).y < y) a = m; else b = m; } return n ? a : 0; };
export function drawRoad(d: string): void {
  const box = $('#road'), svg = $<SVGSVGElement>('#road .rd'); P = null; if (!box || !svg) return; const n = box.querySelectorAll('li').length, W = box.clientWidth, H = box.clientHeight, c = W / 2, amp = Math.min(30, W * 0.075); svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  const pt = (i: number): [number, number] => [c + (i % 2 ? amp : -amp), TOP + 22 + i * GAP]; let p = `M${c} 22`, prev: [number, number] = [c, 22]; for (let i = 0; i <= n; i++) { const q: [number, number] = i < n ? pt(i) : [c, H + 10], m = (prev[1] + q[1]) / 2; p += `C${prev[0]} ${m} ${q[0]} ${m} ${q[0]} ${q[1]}`; prev = q; }
  svg.innerHTML = `<path d="${p}" class="r0"/><path d="${p}" class="r1"/><path d="${p}" class="r2"/><path d="${p}" class="r3"/><path d="${p}" class="r4" id="rdone"/>`;
  P = $<SVGPathElement>('.r3', svg); const T = P!.getTotalLength(), g = $('#rdone')!; g.setAttribute('stroke-dasharray', String(T));
  box.querySelectorAll<HTMLElement>('li').forEach((li, i) => { li.style.setProperty('--x', `${pt(i)[0]}px`); li.classList.toggle('odd', i % 2 === 1); });
  const xs = stops(d), t = today(), now = nowM(); let l = 0; if (d < t) l = T - 40; else if (d === t) { const j = xs.findIndex(s => s.m > now); if (j === 0) l = lenAt(0, n) * 0.55; else if (j < 0) l = lenAt(n - 1, n) + 20; else { const a = xs[j - 1], b = xs[j], k = clamp((now - a.m) / Math.max(1, b.m - a.m), 0.12, 0.82); l = lenAt(j - 1, n) + (lenAt(j, n) - lenAt(j - 1, n)) * k; } }
  place(Math.max(2, l)); $('#walker')!.style.opacity = d > t ? '0' : '1';
}
/** تختار محطة فيمشي إليها ثم تفتح تفاصيلها */
export function walkTo(el: Element, then: () => void): void {
  const li = el.closest('li.st'); if (!li || !P || calm() || $('#walker')?.style.opacity === '0') return then(); const a = at, b = lenAt(Number((li as HTMLElement).dataset.i), 1), dist = Math.abs(b - a), T = clamp(dist * 1.6, 160, 620), t0 = performance.now(), w = $('#walker')!; w.classList.add('go'); const keep = P;
  const f = (t: number): void => { const k = clamp((t - t0) / T, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; if (keep !== P || !w.isConnected) return then(); place(a + (b - a) * e); if (k < 1) requestAnimationFrame(f); else { w.classList.remove('go'); then(); } }; requestAnimationFrame(f);
}
export const nowTop = (): number | null => { const w = $('#walker'), r = $('#road'); return w && r && w.style.opacity !== '0' ? r.getBoundingClientRect().top + scrollY + (P?.getPointAtLength(at).y || 0) : null; };

export function tick(k: string, id: string, d: string): void {
  if (k === 'pray') pray(d, id); else if (k === 'task') taskDone(id); else if (k === 'habit') { const h = get('habit', id); if (h && met(h, reader(id), d)) return void 0; habitQuick(id, d); } else sleepSheet(d, k === 'bed');
}
/* ---------- النوم ---------- */
export function sleepSheet(d: string, night: boolean): void {
  // ليلة اليوم تُسجَّل باسم صباح الغد
  const key = night ? add(d, 1) : d, s = sleepOf(key), p = pref(), t = today();
  const val = (x?: number, f = ''): string => (x ? hm(new Date(x)) : f), nights = Array.from({ length: 7 }, (_, i) => add(t, i - 6)), len = sleepLen(s), goal = ((): number => { const a = +(p.bed || '23:00').slice(0, 2) * 60 + +(p.bed || '23:00').slice(3), b = +(p.wake || '07:00').slice(0, 2) * 60 + +(p.wake || '07:00').slice(3); return (b - a + 1440) % 1440 || 480; })();
  const got = nights.map(x => sleepLen(sleepOf(x))), mean = got.filter((x): x is number => x !== null);
  const sh = sheet({ title: night ? L('نوم الليلة', "Tonight's sleep") : L('نوم البارحة', "Last night's sleep"), color: '#7C83D6', html: `<div class="row2"><label class="f"><span>${ic('moon')} ${L('نمت', 'Slept at')}</span><input type="time" id="bd" value="${val(s?.bed, p.bed || '23:00')}"></label><label class="f"><span>${ic('sun')} ${L('استيقظت', 'Woke at')}</span><input type="time" id="wk" value="${val(s?.wake, night ? '' : p.wake || '07:00')}" ${key > t ? 'disabled' : ''}></label></div>${len ? `<p class="big">${minsN(len)}<small>${L(`هدفك ${minsN(goal)}`, `Goal ${minsN(goal)}`)}</small></p>` : ''}
    <button type="button" class="btn" data-a="ok">${L('حفظ', 'Save')}</button><div class="sb" aria-hidden="true"><u style="bottom:${clamp((goal / 660) * 100, 0, 100)}%"></u>${nights.map((x, i) => `<div><i style="height:${got[i] ? clamp((got[i]! / 660) * 100, 4, 100) : 0}%" class="${got[i] && got[i]! >= goal - 30 ? 'ok' : ''}"></i><small>${dayShort(x)}</small></div>`).join('')}</div><p class="mut">${mean.length ? L(`متوسط آخر الأيام: ${minsN(mean.reduce((a, b) => a + b, 0) / mean.length)}`, `Recent average: ${minsN(mean.reduce((a, b) => a + b, 0) / mean.length)}`) : L('سجّل ليلتين لترى متوسطك.', 'Log two nights to see your average.')}</p>`, on: a => {
    if (a !== 'ok') return; const b = $<HTMLInputElement>('#bd', sh.el)!.value, w = $<HTMLInputElement>('#wk', sh.el)!.value; sh.close();
    // وقت النوم بعد الظهر يعود إلى مساء اليوم السابق
    if (b) sleepMark(key, 'bed', toDate(+b.slice(0, 2) >= 12 ? add(key, -1) : key, b).getTime()); if (w && key <= t) sleepMark(key, 'wake', toDate(key, w).getTime());
  } });
}
export function prayerSheet(d: string): void {
  const s = sunOf(d), x = prayed(d), fri = dow(d) === 5; const sh = sheet({ title: L('مواقيت الصلاة', 'Prayer times'), html: `<p class="mut">${esc(pref().city || L('بغداد', 'Baghdad'))} · ${longDay(d)}</p><ul class="pl">${PRAYERS.map(k => `<li class="${x[k] ? 'on' : ''}"><button type="button" data-a="p" data-v="${k}" aria-pressed="${!!x[k]}"><i>${ic('check')}</i><b>${pname(k, fri)}</b><span>${t12(fromMins(s[k]))}</span></button></li>${k === 'f' ? `<li class="rise"><span>${L('الشروق', 'Sunrise')}</span><span>${t12(fromMins(s.rise))}</span></li>` : ''}`).join('')}</ul><p class="mut">${L('حساب فلكي تقريبي. اعتمد توقيت مسجدك، وعدّل الفرق من الإعدادات.', 'Astronomical estimate. Follow your mosque and adjust the offset in settings.')}</p>`, on: (_, b) => { sh.close(); pray(d, b.dataset.v!); } });
}
/* ---------- الأسبوع والشهر والسنة ---------- */
function weekView(d: string): string {
  const ds = week(d), t = today(), a = avg(ds[0], ds[6] > t ? t : ds[6]);
  return `<div class="hero slim"><h1>${L('مسار الأسبوع', "The week's road")}</h1><p>${a === null ? L('لا شيء مسجل بعد', 'Nothing logged yet') : L(`أنجزت ${pct(a)} مما خططت له`, `${pct(a)} of what you planned`)}</p></div><div class="road wk" id="road" style="height:${TOP + 7 * GAP + 30}px"><svg class="rd" aria-hidden="true"></svg><ol>${ds.map((x, i) => { const s = score(x), ts = all('task').filter(k => k.d.d === x), dn = ts.filter(k => k.d.done).length; return `<li class="st wd ${x === t ? 'cur' : ''} ${x < t ? 'past' : ''}" style="top:${TOP + i * GAP}px" data-i="${i}"><button type="button" class="dot r" data-a="day" data-v="${x}" aria-label="${longDay(x)} ${pct(s)}">${ring(s || 0, 50, 5, `<b>${+x.slice(8)}</b>`, 'var(--gold)')}</button><button type="button" class="lb" data-a="day" data-v="${x}"><b>${fmt(x, { weekday: 'long' })}</b><small>${s === null ? (x > t ? L('فارغ', 'Open') : L('بلا خطة', 'No plan')) : pct(s)}${ts.length ? ` · ${L(`${dn}/${ts.length} مهام`, `${dn}/${ts.length} tasks`)}` : ''}</small></button></li>`; }).join('')}</ol><div class="walker" id="walker" style="opacity:0"></div></div>`;
}
function drawWeek(d: string): void { const box = $('#road'); if (!box) return; drawRoad(add(today(), 1)); const ds = week(d), t = today(), i = ds.indexOf(t), n = 7; if (P) { const T = P.getTotalLength(); place(i >= 0 ? lenAt(i, n) : ds[6] < t ? T : 1); } }
function monthView(d: string): string {
  const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, n = monthDays(y, m), t = today(), a = avg(ym(y, m), ym(y, m, n) > t ? t : ym(y, m, n)), g0 = week(ym(y, m)); let full = 0; for (let i = 1; i <= n; i++) if (score(ym(y, m, i)) === 1 && ym(y, m, i) <= t) full++;
  const rows: string[] = []; for (let s = g0[0]; s <= ym(y, m, n); s = add(s, 7)) rows.push(`<div class="mr">${week(s).map(x => { if (+x.slice(5, 7) - 1 !== m) return '<span></span>'; const v = score(x); return `<button type="button" data-a="day" data-v="${x}" class="${x === t ? 'cur' : ''} ${x > t ? 'fut' : ''}" aria-label="${longDay(x)} ${pct(v)}">${ring(v || 0, 40, 4, `${+x.slice(8)}`, v === 1 ? 'var(--gold)' : 'var(--ac2)')}</button>`; }).join('')}</div>`);
  return `<div class="hero slim"><h1>${monthName(m)}</h1><p>${a === null ? L('لا شيء مسجل بعد', 'Nothing logged yet') : L(`إنجازك ${pct(a)}، وأتممت ${daysG(full)}`, `${pct(a)} done, ${daysN(full)} complete`)}</p></div><div class="mcal"><div class="mr hd">${g0.map(x => `<small>${dayShort(x)}</small>`).join('')}</div>${rows.join('')}</div>`;
}
function yearView(d: string): string {
  const y = +d.slice(0, 4), t = today(), gs = all('goal').filter(g => g.d.y === y);
  return `<div class="hero slim"><h1>${L('مسار السنة', "The year's road")}</h1><p>${gs.length ? L(`${gs.length} أهداف على الطريق`, `${gs.length} goals on the road`) : L('أضف أهدافك من صفحة الرؤية', 'Add goals from the Vision tab')}</p></div><div class="road yr" id="road" style="height:${TOP + 12 * GAP + 30}px"><svg class="rd" aria-hidden="true"></svg><ol>${Array.from({ length: 12 }, (_, m) => { const a = ym(y, m), b = ym(y, m, monthDays(y, m)), v = a > t ? null : avg(a, b > t ? t : b), st = gs.flatMap(g => g.d.steps.filter(s => s.m === m).map(s => ({ s, g: g.d }))); return `<li class="st wd ${a.slice(0, 7) === t.slice(0, 7) ? 'cur' : ''} ${b < t ? 'past' : ''}" style="top:${TOP + m * GAP}px" data-i="${m}"><button type="button" class="dot r" data-a="month" data-v="${a}" aria-label="${monthName(m)} ${pct(v)}">${ring(v || 0, 50, 5, `<b>${m + 1}</b>`, 'var(--gold)')}</button><button type="button" class="lb" data-a="month" data-v="${a}"><b>${monthName(m)}</b><small>${[v === null ? '' : pct(v), st.length ? st.slice(0, 5).map(x => `<i class="gd ${x.s.x ? 'on' : ''}" style="--c:${x.g.c}"></i>`).join('') : ''].filter(Boolean).join(' ')}</small></button></li>`; }).join('')}</ol><div class="walker" id="walker" style="opacity:0"></div></div>`;
}
export function pathHTML(p: Per, d: string): string {
  const t = today(), y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, w = week(d), cur = p === 'day' ? d === t : p === 'week' ? w.includes(t) : p === 'month' ? d.slice(0, 7) === t.slice(0, 7) : d.slice(0, 4) === t.slice(0, 4);
  const title = p === 'day' ? near(d) : p === 'week' ? `${+w[0].slice(8)} ${w[0].slice(5, 7) !== w[6].slice(5, 7) ? monthName(+w[0].slice(5, 7) - 1) + ' ' : ''}– ${+w[6].slice(8)} ${monthName(+w[6].slice(5, 7) - 1)}` : p === 'month' ? `${monthName(m)} ${y}` : String(y);
  return `${skyHTML(d)}<div class="pv">${switcher(p)}${mover(title, cur ? L('الآن', 'Now') : L('العودة إلى الآن', 'Back to now'), cur)}${p === 'day' ? dayView(d) : p === 'week' ? weekView(d) : p === 'month' ? monthView(d) : yearView(d)}</div>`;
}
export function pathDraw(p: Per, d: string): void { if (p === 'day') drawRoad(d); else if (p === 'week') drawWeek(d); else if (p === 'year') { drawRoad(add(today(), 1)); const y = +d.slice(0, 4), t = today(), ty = +t.slice(0, 4), m = +t.slice(5, 7) - 1; if (P) place(y === ty ? lenAt(m, 12) : y < ty ? P.getTotalLength() : 1); } }
