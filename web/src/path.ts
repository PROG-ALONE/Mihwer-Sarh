/** شاشة المسار: يوم وأسبوع وشهر وسنة، والسماء تتبع الساعة. */
import { all, get, pref, put, reader } from './store.ts';
import { habitQuick, sleepMark, taskDone } from './act.ts';
import { play } from './sound.ts';
import { avg, points, prayed, score, sleepLen, sleepOf, stops, sunOf, tasksOn, type Stop } from './day.ts';
import { met } from './habit.ts';
import { add, clamp, dayShort, daysG, daysN, dow, esc, fmt, fromMins, hijri, hm, L, longDay, mins, minsN, monthDays, monthName, near, num, t12, toDate, today, week, ym } from './util.ts';
import { deenMark, deenOpen } from './deen.ts';
import { missed } from './miss.ts';
import { spanT } from './tasks.ts';
import { fard, shown as lvShown, sunanOf, prayed as pd } from './rise.ts';
import { prayTap, rak } from './worship.ts';
import { moonAge, orb, phase, PRAYERS, pname } from './sky.ts';
import { $, $$, calm, ic, ring, sheet, toast } from './ui.ts';
import { drawHero } from './hero.ts';
import { who } from './who.ts';
import { lightAt, lightRoad, minAtY, moonName, roadX, scrolled, showScene, type Light, type Road } from './scene.ts';
export type Per = 'day' | 'week' | 'month' | 'year';
export const nowM = (): number => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const pct = (v: number | null): string => (v === null ? '' : `${Math.round(v * 100)}%`);

/* ---------- السماء ---------- */
export function skyHTML(d: string): string {
  const s = sunOf(d), n = nowM(), o = orb(s, n), age = moonAge(new Date()), left = 12 + o.x * 76, top = 46 - o.y * 32, lit = Math.abs(1 - 2 * age);
  return `<div class="sky" aria-hidden="true"><img class="v1" src="/world.webp" alt=""><img class="v2" src="/world.webp" alt=""><i class="tint"></i><i class="stars"></i><i class="orb ${o.moon ? 'moon' : ''}" style="left:${left.toFixed(1)}%;top:${top.toFixed(1)}%${o.moon ? `;--sh:${((age < 0.5 ? 1 : -1) * lit * 35).toFixed(1)}px` : ''}"></i><i class="fade"></i></div>`;
}
export const paintSky = (): void => { document.body.dataset.ph = phase(sunOf(today()), nowM()); };

const switcher = (p: Per): string => `<div class="seg" role="group" aria-label="${L('الفترة', 'Period')}">${([['day', L('اليوم', 'Day')], ['week', L('الأسبوع', 'Week')], ['month', L('الشهر', 'Month')], ['year', L('السنة', 'Year')]] as const).map(([k, t]) => `<button type="button" data-a="per" data-v="${k}" aria-pressed="${k === p}">${t}</button>`).join('')}</div>`;
const mover = (title: string, sub: string, now: boolean): string => `<div class="mv"><button type="button" class="rb" data-a="mv" data-v="-1" aria-label="${L('السابق', 'Previous')}">${ic('back', 'dir')}</button><button type="button" class="mv-t" data-a="now" ${now ? 'disabled' : ''}><b>${title}</b><small>${sub}</small></button><button type="button" class="rb" data-a="mv" data-v="1" aria-label="${L('التالي', 'Next')}">${ic('fwd', 'dir')}</button></div>`;
export function step(p: Per, d: string, n: number): string { if (p === 'day') return add(d, n); if (p === 'week') return add(d, 7 * n); const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1; if (p === 'month') { const t = y * 12 + m + n; return ym(Math.floor(t / 12), t % 12, Math.min(+d.slice(8), monthDays(Math.floor(t / 12), t % 12))); } return `${y + n}${d.slice(4)}`.replace('-02-29', '-02-28'); }

/* ---------- اليوم ---------- */
const GAP = 124, TOP = 104;
const AFTER = (k: string): string => ({ am: L('بعد الفجر', 'After Fajr'), duha: L('بعد الشروق', 'After sunrise'), pm: L('بعد العصر', 'After Asr'), sl: L('قبل النوم', 'Before sleep'), night: pref().qiyam === 'late' ? L('الثلث الأخير', 'Last third') : L('بعد العشاء', 'After Isha') })[k] || '';
/** اليوم والأسبوع والشهر والسنة، وجولة اليوم */
export function calSheet(go: (p: Per) => void, now: () => void, d: string): void { const s = sheet({ title: L('انظر إلى', 'View'), html: `<div class="opts adm">${([['day', 'road', L('مسار اليوم', 'Day road')], ['week', 'cal', L('مسار الأسبوع', 'Week road')], ['month', 'cal', L('الشهر', 'Month')], ['year', 'flag', L('مسار السنة', 'Year road')]] as const).map(([k, i, t]) => `<button type="button" data-a="per" data-v="${k}">${ic(i)}<span>${t}</span></button>`).join('')}</div><div class="row2">${d === today() ? '' : `<button type="button" class="btn ghost" data-a="now">${L('العودة إلى اليوم', 'Back to today')}</button>`}${calm() ? '' : `<button type="button" class="btn" data-a="tour">${ic('play')} ${L('شاهد يومك', 'Play my day')}</button>`}</div>`, on: (a, b) => { s.close(); if (a === 'per') go(b.dataset.v as Per); else if (a === 'now') now(); else setTimeout(playDay, 300); } }); }
/** سطر المحطة: الوقت، ثم ركعاتها إن كانت صلاة */
const under = (x: Stop, d: string): string => { if (x.k === 'pray') { const n = lvShown('raw', d) ? sunanOf(x.id, d).reduce((s, q) => s + (pd(d)[q.k] || 0), 0) : 0; return `${t12(x.time)} · ${n ? L(`${fard(x.id, d)} فرض و${n} سنة`, `${fard(x.id, d)} + ${n} sunnah`) : rak(fard(x.id, d))}`; } if (x.k === 'deen') return AFTER(x.id) + (x.soft ? ` · ${L('للتعوّد', 'practice')}` : x.r > 0 && x.r < 1 ? ` · ${Math.round(x.r * 3)}/3` : ''); if (x.k === 'task' && x.to) { const n = nowM(), a = mins(x.time), b = mins(x.to) + (x.to < x.time ? 1440 : 0); return d === today() && !x.done && n >= a && n < b ? L(`جارية الآن، بقي ${minsN(b - n)}`, `Now, ${minsN(b - n)} left`) : spanT(x.time, x.to); } return x.time ? `${x.au ? '≈ ' : ''}${t12(x.time)}` : ''; };
/** آخر الطريق: نوم البارحة وقيلولة اليوم، يُسجَّل من مكانه */
const NAPS = [0, 15, 20, 30, 45, 60, 90, 120];
const nap0: Record<string, number> = {};
export function sleepCard(d: string): string {
  const s = sleepOf(d), p = pref(), len = sleepLen(s), t = today(), nap = nap0[d] ?? s?.nap ?? -1, w7 = Array.from({ length: 7 }, (_, i) => add(d, i - 6)), g7 = w7.map(x => sleepLen(sleepOf(x))); if (d > t) return '';
  return `<section class="slc" id="slc"><header>${ic('moon')}<h2>${len ? L(`نمت ${minsN(len)}`, `You slept ${minsN(len)}`) : L('كيف كان نومك؟', 'How did you sleep?')}</h2></header><div class="row2"><label class="f"><span>${L('نمت البارحة', 'Slept at')}</span><input type="time" id="sc-b" value="${s?.bed ? hm(new Date(s.bed)) : p.bed || '23:00'}"></label><label class="f"><span>${L('استيقظت', 'Woke at')}</span><input type="time" id="sc-w" value="${s?.wake ? hm(new Date(s.wake)) : p.wake || '07:00'}"></label></div><div class="f"><span>${L('القيلولة', 'Nap')}</span><div class="chips scroll">${NAPS.map(n => `<button type="button" data-a="sc-n" data-v="${n}" aria-pressed="${n === nap}">${n ? L(`${n} د`, `${n}m`) : L('بلا', 'None')}</button>`).join('')}</div></div><div class="sb7" aria-hidden="true">${g7.map((v, i) => `<i class="${w7[i] === d ? 'on' : ''}" style="--h:${v ? clamp((v / 600) * 100, 8, 100) : 4}%"></i>`).join('')}</div><button type="button" class="btn" data-a="sc-ok">${len ? L('حدّث نومي', 'Update') : L('سجّل نومي', 'Log my sleep')}</button></section>`;
}
export function sleepAct(a: string, v: string, d: string): void {
  if (a === 'sc-n') { nap0[d] = +v; $$('#slc [data-a=sc-n]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === v))); return; }
  const b = $<HTMLInputElement>('#sc-b')!.value, w = $<HTMLInputElement>('#sc-w')!.value; if (!b || !w) return toast(L('اختر الوقتين', 'Set both times')); const bed = toDate(+b.slice(0, 2) >= 12 ? add(d, -1) : d, b).getTime(), wake = toDate(d, w).getTime(); if (wake <= bed) return toast(L('الاستيقاظ بعد النوم. راجع الوقتين.', 'Wake time must be after bedtime.'));
  const n = nap0[d]; put('sleep', 's:' + d, { ...get('sleep', 's:' + d), d, bed, wake, ...(n === undefined ? {} : { nap: n }) }); play('done'); toast(L(`سُجّل: ${minsN((wake - bed) / 6e4)}`, `Logged: ${minsN((wake - bed) / 6e4)}`));
}
function dayView(d: string): string {
  const xs = stops(d), sc = score(d), t = today(), pt = points(d), ms = d === t ? missed().length : 0;
  return `<div class="hero day"><div class="dt"><button type="button" class="rb" data-a="mv" data-v="-1" aria-label="${L('السابق', 'Previous')}">${ic('back', 'dir')}</button><button type="button" class="dt-t" data-a="cal" aria-haspopup="dialog"><h1>${longDay(d)}</h1><small>${hijri(d, pref().hj || 0)} · ${L(...moonName(moonAge(toDate(d, '21:00'))))}${d === t ? '' : ` · ${near(d)}`}</small></button><button type="button" class="rb" data-a="mv" data-v="1" aria-label="${L('التالي', 'Next')}">${ic('fwd', 'dir')}</button></div>
  <div class="sts">${ring(sc || 0, 76, 7, `<b data-up>${sc === null ? '0%' : pct(sc)}</b>`, 'var(--gold)')}<button type="button" class="pl0" data-a="pts">${ic('star')}<b data-up>${num(pt.all)}</b> ${L('نقطة', 'points')}</button>${pref().pray === false ? '' : `<button type="button" class="pl0" data-a="worship">${ic('mosque')}<span>${L('عبادتي', 'Worship')}</span></button>`}${ms ? `<button type="button" class="pl0 ms0" data-a="miss">${ic('bell')}<span>${L('فاتك', 'Missed')}</span><b>${num(ms)}</b></button>` : ''}</div></div>
  <div class="road" id="road" style="height:${TOP + 46 + xs.length * GAP + 10}px"><svg class="rd" aria-hidden="true"></svg><ol>${xs.map((x, i) => `<li class="st ${x.k} ${x.done ? 'done' : ''} ${x.soft ? 'soft' : ''} ${x.to && !x.done && d === t && nowM() >= mins(x.time) && nowM() < mins(x.to) + (x.to < x.time ? 1440 : 0) ? 'run' : ''} ${d < t || (d === t && x.m < nowM()) ? 'past' : ''}" style="top:${TOP + i * GAP}px;--c:${x.c || 'var(--gold)'}" data-i="${i}">
    <button type="button" class="dot" data-a="tick" data-k="${x.k}" data-id="${x.id}" aria-pressed="${x.done}" aria-label="${esc(x.t)}">${x.done ? ic('check') : x.k === 'wake' || x.k === 'bed' || x.k === 'deen' ? ic(x.e) : x.k === 'pray' ? ic('mosque') : x.k === 'task' ? ic('task') : x.e || ''}</button>
    <button type="button" class="lb" data-a="stop" data-k="${x.k}" data-id="${x.id}">${(x.k === 'habit' || x.k === 'task') && x.r > 0 && x.r < 1 ? `<i class="lb-r" style="width:${x.r * 100}%"></i>` : ''}<b>${esc(x.t)}</b><small>${under(x, d)}</small></button></li>`).join('')}</ol><div class="walker" id="walker" aria-hidden="true"><canvas></canvas></div></div>${sleepCard(d)}`;
}
/** الطريق ملتوٍ بين المحطات. ما أُنجز يضيء ما قبله، والماشي عند ساعتك */
let P: SVGPathElement | null = null, at = 0, Q: { d: string; day: boolean; xs: Stop[]; ls: number[] } | null = null, seen = '', shown = new Set<string>();
const hero = { ph: 0.9, dir: 1, mv: 0, cheer: 0, t: 0, night: 0, raf: 0, last: 0 };
const place = (l: number): void => { const w = $('#walker'); if (!P || !w) return; const p = P.getPointAtLength(l), q = P.getPointAtLength(l + (l >= at ? 6 : -6)); if (Math.abs(l - at) > 0.2) { hero.ph += Math.min(0.5, Math.abs(l - at) * 0.16); hero.mv = 1; if (Math.abs(q.x - p.x) > 1.1) hero.dir = Math.sign(q.x - p.x); } w.style.transform = `translate(${p.x - 36}px,${p.y - 74}px)`; at = l; };
const lenAt = (i: number, n: number): number => { if (!P) return 0; const y = TOP + 22 + i * GAP, T = P.getTotalLength(); let a = 0, b = T; for (let k = 0; k < 18; k++) { const m = (a + b) / 2; if (P.getPointAtLength(m).y < y) a = m; else b = m; } return n ? a : 0; };
/** الشخصية صغيرة على الطريق: تتنفس واقفة، وتمشي بمفاصلها، وتحمل فانوساً ليلاً */
function liveHero(): void {
  const c = $<HTMLCanvasElement>('#walker canvas'); cancelAnimationFrame(hero.raf); if (!c) return; const g = c.getContext('2d')!, k = Math.min(3, (devicePixelRatio || 1) * 1.25), w = who(); c.width = 72 * k; c.height = 84 * k;
  const f = (n: number): void => { if (!c.isConnected) return; if (!calm()) hero.raf = requestAnimationFrame(f); if (document.hidden || (n - hero.last < (hero.mv > 0.05 || hero.cheer > 0 ? 15 : 70) && !calm())) return; const dt = Math.min(0.1, (n - hero.last) / 1000); hero.last = n; hero.t += dt; hero.cheer = Math.max(0, hero.cheer - dt / 1.6); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 72, 84); drawHero(g, 36, 76, 47, w, { ph: hero.ph, sp: hero.mv, dir: hero.dir, cheer: hero.cheer, night: hero.night, t: hero.t }); hero.mv = Math.max(0, hero.mv - dt * 5); }; f(performance.now());
}
const spark = (li: HTMLElement): void => { if (calm()) return; const b = document.createElement('span'); b.className = 'bst'; b.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * 22.5}deg;--r:${34 + (i % 4) * 15}px"></i>`).join(''); li.append(b); setTimeout(() => b.remove(), 1500); };
/** done: ما أضاء من كل مقطع، من 0 إلى 1 */
export function drawRoad(d: string, done?: number[]): void {
  const box = $('#road'), svg = $<SVGSVGElement>('#road .rd'); P = null; if (!box || !svg) return; const lis = [...box.querySelectorAll<HTMLElement>('li')], n = lis.length, W = box.clientWidth, H = box.clientHeight, c = W / 2, amp = Math.min(34, W * 0.085), R0: Road = { c, amp, y0: TOP + 22, gap: GAP, n, end: H, done: [] }; svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  let p = `M${roadX(R0, 0).toFixed(1)} 0`; for (let y = 10; y <= H; y += 10) p += `L${roadX(R0, y).toFixed(1)} ${y}`; const xs = box.matches('.wk,.yr') ? [] : stops(d), lit = done || xs.map(x => (x.done ? 1 : x.r));
  svg.innerHTML = `<path d="${p}" class="r0"/><path d="${p}" class="r1"/><path d="${p}" class="r2"/><path d="${p}" class="r3"/>`; P = $<SVGPathElement>('.r3', svg); const T = P!.getTotalLength(), ls = lis.map((_, i) => lenAt(i, n)); lis.forEach((li, i) => { li.style.setProperty('--x', `${roadX(R0, R0.y0 + i * GAP).toFixed(1)}px`); li.classList.toggle('odd', i % 2 === 1); });
  const key = xs.length ? d : '', ids = new Set(xs.filter(x => x.done).map(x => x.k + x.id)), fresh = seen === key && key ? xs.map((x, i) => (x.done && !shown.has(x.k + x.id) ? i : -1)).filter(i => i >= 0) : []; seen = key; shown = ids; Q = { d, day: !!xs.length, xs, ls };
  const top = box.getBoundingClientRect().top + scrollY, dn = lit.map((v, i) => (fresh.includes(i) && !calm() ? 0.001 : v)), t = today(), x = pref(), s = sunOf(d); showScene({ sun: s, day: d, now: skyMin(d), at: [x.lat ?? 33.3152, x.lng ?? 44.3661], hz: Math.max(150, top - 14), H: pageH(), road: { ...R0, c: box.getBoundingClientRect().left + c, y0: top + R0.y0, end: top + H, done: dn, pray: lis.map(l => l.classList.contains('pray')) }, mins: xs.map((q, i) => [top + R0.y0 + i * GAP, q.m]) });
  if (fresh.length && !calm()) { hero.cheer = 1; const t0 = performance.now(), f = (z: number): void => { if (!svg.isConnected) return; const k = clamp((z - t0) / 1100, 0, 1), e = 1 - (1 - k) ** 3; lightRoad(lit.map((v, i) => (fresh.includes(i) ? Math.max(0.001, v * e) : v))); if (k < 1) requestAnimationFrame(f); else fresh.forEach(i => spark(lis[i])); }; requestAnimationFrame(f); }
  const now = nowM(); let l = 0; if (d < t) l = T - 60; else if (d === t) { const j = xs.findIndex(s => s.m > now); if (j === 0) l = ls[0] * 0.55; else if (j < 0) l = ls[n - 1] + 40; else { const a = xs[j - 1], b = xs[j], k = 0.34 + 0.2 * clamp((now - a.m) / Math.max(1, b.m - a.m), 0, 1); l = ls[j - 1] + (ls[j] - ls[j - 1]) * k; } }
  if (!tour) { place(Math.max(2, l)); hero.mv = 0; } $('#walker')!.style.opacity = d > t && !tour ? '0' : '1'; liveHero(); follow();
}
/** ارتفاع المحتوى نفسه: اللوحة القديمة قد تكون أطول منه */
const pageH = (): number => Math.max(innerHeight, Math.round($('#v')!.getBoundingClientRect().bottom + scrollY));
/** السماء أعلى الصفحة: ساعتك الآن، وضحى الأيام الأخرى */
const skyMin = (d: string): number => (d === today() || !Q?.day ? Math.min(1435, nowM()) : sunOf(d).d - 90);
/** تختار محطة فيمشي إليها ثم تفتح تفاصيلها */
export function walkTo(el: Element, then: () => void): void {
  const li = el.closest('li.st'); if (!li || !P || calm() || $('#walker')?.style.opacity === '0') return then(); endTour(); const a = at, z = lenAt(Number((li as HTMLElement).dataset.i), 1), b = z + (a < z ? -28 : 92), dist = Math.abs(b - a), T = clamp(dist * 2.2, 200, 800), t0 = performance.now(), w = $('#walker')!; w.classList.add('go'); const keep = P;
  const f = (t: number): void => { const k = clamp((t - t0) / T, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; if (keep !== P || !w.isConnected) return then(); place(a + (b - a) * e); if (k < 1) requestAnimationFrame(f); else { w.classList.remove('go'); then(); } }; requestAnimationFrame(f);
}
export const nowTop = (): number | null => { const w = $('#walker'), r = $('#road'); return w && r && w.style.opacity !== '0' ? r.getBoundingClientRect().top + scrollY + (P?.getPointAtLength(at).y || 0) : null; };

/* ---------- الجولة ---------- */
let tour = 0;
/** أعلى الصفحة: ساعتك الآن. ثم الساعة ساعة الموضع الذي تقرؤه */
export function follow(): void { scrolled(); if (tour || !Q || !$('#road')) return; const s = sunOf(Q.d), here = $('#road')!.getBoundingClientRect().top, y = innerHeight * 0.58, w = here + (P?.getPointAtLength(at).y || 0), m = !Q.day || scrollY < 90 || Math.abs(w - y) < 60 ? skyMin(Q.d) : minAtY(y + scrollY); clock(m, lightAt(s, scrollY < 90 ? skyMin(Q.d) : m)); if (Q.day) hero.night = clamp(1 - lightAt(s, minAtY(w + scrollY)).lum * 1.8, 0, 1); }
export function endTour(): void { if (!tour) return; cancelAnimationFrame(tour); tour = 0; document.body.classList.remove('touring'); $('#walker')?.classList.remove('go'); $('#stopt')?.remove(); }
/** يمشي بك اليوم كله من الفجر إلى الليل */
export function playDay(): void {
  if (tour) { endTour(); return follow(); } if (!P || !Q?.day || calm()) return; const T = P.getTotalLength() - 30, t0 = performance.now(), D = clamp(Q.xs.length * 2400, 16000, 34000); $('#walker')!.style.opacity = '1'; $('#walker')!.classList.add('go'); document.body.classList.add('touring'); let y0 = -1; const go = $('#road')!.getBoundingClientRect().top + scrollY; at = 2;
  const f = (t: number): void => { if (!P || !$('#road')) return endTour(); const k = clamp((t - t0) / D, 0, 1); place(2 + (T - 2) * k); const y = P.getPointAtLength(at).y; const m = minAtY(go + y); clock(m, lightAt(sunOf(Q!.d), m)); const want = go + y - innerHeight * 0.6; y0 = y0 < 0 ? scrollY : y0; scrollTo(0, k < 0.06 ? y0 + (want - y0) * (k / 0.06) : want); if (k < 1) tour = requestAnimationFrame(f); else { hero.cheer = 1; tour = requestAnimationFrame(() => setTimeout(() => { if (tour) { endTour(); pathDraw('day', Q!.d); if (Q!.d === today()) scrollTo({ top: Math.max(0, (nowTop() || 0) - innerHeight * 0.55), behavior: 'smooth' }); } }, 1600)); } };
  tour = requestAnimationFrame(f); const b = document.createElement('button'); b.id = 'stopt'; b.type = 'button'; b.dataset.a = 'tour'; b.innerHTML = `${ic('pause')}<span>${L('أوقف الجولة', 'Stop')}</span>`; document.body.append(b);
}
/** يُستدعى مع كل لقطة: الساعة المعروضة وطور القمر وحدّة ضوء الخلفية */
function clock(m: number, l: Light): void { hero.night = clamp(1 - l.lum * 1.8, 0, 1); const r = document.documentElement, v = l.lum.toFixed(2); if (r.dataset.lum !== v) { r.dataset.lum = v; r.style.setProperty('--day', v); } const e = $('#jt'); if (!e || !Q) return; const x = t12(fromMins(Math.max(0, Math.min(1439, Math.round(m))))); if (e.textContent !== x) e.textContent = x; }
/** الشهر بلا طريق: سماء وأرض تحت التقويم */
function plain(d: string): void { const x = pref(); Q = null; showScene({ sun: sunOf(d), day: d, now: Math.min(1435, nowM()), at: [x.lat ?? 33.3152, x.lng ?? 44.3661], hz: 260, H: pageH(), road: null, mins: [] }); }

export function tick(k: string, id: string, d: string): void {
  if (k === 'pray') prayTap(d, id); else if (k === 'deen') { if (id === 'night') deenOpen(id, d); else deenMark(d, id); } else if (k === 'task') taskDone(id); else if (k === 'habit') { const h = get('habit', id); if (h && met(h, reader(id), d)) return void 0; habitQuick(id, d); } else sleepSheet(d, k === 'bed');
}
/* ---------- النوم ---------- */
export function sleepSheet(d: string, night: boolean): void {
  const sl = night && pref().pray !== false && pref().deen?.sl !== false;
  // ليلة اليوم تُسجَّل باسم صباح الغد
  const key = night ? add(d, 1) : d, s = sleepOf(key), p = pref(), t = today();
  const val = (x?: number, f = ''): string => (x ? hm(new Date(x)) : f), nights = Array.from({ length: 7 }, (_, i) => add(t, i - 6)), len = sleepLen(s), goal = ((): number => { const a = +(p.bed || '23:00').slice(0, 2) * 60 + +(p.bed || '23:00').slice(3), b = +(p.wake || '07:00').slice(0, 2) * 60 + +(p.wake || '07:00').slice(3); return (b - a + 1440) % 1440 || 480; })();
  const got = nights.map(x => sleepLen(sleepOf(x))), mean = got.filter((x): x is number => x !== null);
  const sh = sheet({ title: night ? L('نوم الليلة', "Tonight's sleep") : L('نوم البارحة', "Last night's sleep"), color: '#7C83D6', html: `<div class="row2"><label class="f"><span>${ic('moon')} ${L('نمت', 'Slept at')}</span><input type="time" id="bd" value="${val(s?.bed, p.bed || '23:00')}"></label><label class="f"><span>${ic('sun')} ${L('استيقظت', 'Woke at')}</span><input type="time" id="wk" value="${val(s?.wake, night ? '' : p.wake || '07:00')}" ${key > t ? 'disabled' : ''}></label></div>${len ? `<p class="big">${minsN(len)}<small>${L(`هدفك ${minsN(goal)}`, `Goal ${minsN(goal)}`)}</small></p>` : ''}
    ${sl ? `<button type="button" class="rw box" data-a="dk">${ic('moon')}<span>${L('أذكار النوم', 'Sleep adhkar')}</span><b>${prayed(d).sl ? L('قُرئت', 'Read') : ''}</b>${ic('fwd', 'dir')}</button>` : ''}<button type="button" class="btn" data-a="ok">${L('حفظ', 'Save')}</button><div class="sb" aria-hidden="true"><u style="bottom:${clamp((goal / 660) * 100, 0, 100)}%"></u>${nights.map((x, i) => `<div><i style="height:${got[i] ? clamp((got[i]! / 660) * 100, 4, 100) : 0}%" class="${got[i] && got[i]! >= goal - 30 ? 'ok' : ''}"></i><small>${dayShort(x)}</small></div>`).join('')}</div><p class="mut">${mean.length ? L(`متوسط آخر الأيام: ${minsN(mean.reduce((a, b) => a + b, 0) / mean.length)}`, `Recent average: ${minsN(mean.reduce((a, b) => a + b, 0) / mean.length)}`) : L('سجّل ليلتين لترى متوسطك.', 'Log two nights to see your average.')}</p>`, on: a => {
    if (a === 'dk') { sh.close(); return deenOpen('sl', d); } if (a !== 'ok') return; const b = $<HTMLInputElement>('#bd', sh.el)!.value, w = $<HTMLInputElement>('#wk', sh.el)!.value; sh.close();
    // وقت النوم بعد الظهر يعود إلى مساء اليوم السابق
    if (b) sleepMark(key, 'bed', toDate(+b.slice(0, 2) >= 12 ? add(key, -1) : key, b).getTime()); if (w && key <= t) sleepMark(key, 'wake', toDate(key, w).getTime());
  } });
}
/* ---------- الأسبوع والشهر والسنة ---------- */
function weekView(d: string): string {
  const ds = week(d), t = today(), a = avg(ds[0], ds[6] > t ? t : ds[6]);
  return `<div class="hero slim"><h1>${L('مسار الأسبوع', "The week's road")}</h1><p>${a === null ? L('لا شيء مسجل بعد', 'Nothing logged yet') : L(`أنجزت ${pct(a)} مما خططت له`, `${pct(a)} of what you planned`)}</p></div><div class="road wk" id="road" style="height:${TOP + 7 * GAP + 30}px"><svg class="rd" aria-hidden="true"></svg><ol>${ds.map((x, i) => { const s = score(x), ts = tasksOn(x), dn = ts.filter(k => k.d.done).length; return `<li class="st wd ${x === t ? 'cur' : ''} ${s === 1 && x <= t ? 'lit' : ''} ${x < t ? 'past' : ''}" style="top:${TOP + i * GAP}px" data-i="${i}"><button type="button" class="dot r" data-a="day" data-v="${x}" aria-label="${longDay(x)} ${pct(s)}">${ring(s || 0, 50, 5, `<b>${+x.slice(8)}</b>`, 'var(--gold)')}</button><button type="button" class="lb" data-a="day" data-v="${x}"><b>${fmt(x, { weekday: 'long' })}</b><small>${s === null ? (x > t ? L('فارغ', 'Open') : L('بلا خطة', 'No plan')) : pct(s)}${ts.length ? ` · ${L(`${dn}/${ts.length} مهام`, `${dn}/${ts.length} tasks`)}` : ''}</small></button></li>`; }).join('')}</ol><div class="walker" id="walker" style="opacity:0"><canvas></canvas></div></div>`;
}
function drawWeek(d: string): void { const box = $('#road'); if (!box) return; const ds = week(d), t = today(); drawRoad(add(today(), 1), ds.map(x => (x > t ? 0 : score(x) || 0))); const i = ds.indexOf(t), n = 7; if (P) { const T = P.getTotalLength(); place(i >= 0 ? lenAt(i, n) : ds[6] < t ? T : 1); } }
function monthView(d: string): string {
  const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, n = monthDays(y, m), t = today(), a = avg(ym(y, m), ym(y, m, n) > t ? t : ym(y, m, n)), g0 = week(ym(y, m)); let full = 0; for (let i = 1; i <= n; i++) if (score(ym(y, m, i)) === 1 && ym(y, m, i) <= t) full++;
  const rows: string[] = []; for (let s = g0[0]; s <= ym(y, m, n); s = add(s, 7)) rows.push(`<div class="mr">${week(s).map(x => { if (+x.slice(5, 7) - 1 !== m) return '<span></span>'; const v = score(x); return `<button type="button" data-a="day" data-v="${x}" class="${x === t ? 'cur' : ''} ${x > t ? 'fut' : ''}" aria-label="${longDay(x)} ${pct(v)}">${ring(v || 0, 40, 4, `${+x.slice(8)}`, v === 1 ? 'var(--gold)' : 'var(--ac2)')}</button>`; }).join('')}</div>`);
  return `<div class="hero slim"><h1>${monthName(m)}</h1><p>${a === null ? L('لا شيء مسجل بعد', 'Nothing logged yet') : L(`إنجازك ${pct(a)}، وأتممت ${daysG(full)}`, `${pct(a)} done, ${daysN(full)} complete`)}</p></div><div class="mcal"><div class="mr hd">${g0.map(x => `<small>${dayShort(x)}</small>`).join('')}</div>${rows.join('')}</div>`;
}
function yearView(d: string): string {
  const y = +d.slice(0, 4), t = today(), gs = all('goal').filter(g => g.d.y === y);
  return `<div class="hero slim"><h1>${L('مسار السنة', "The year's road")}</h1><p>${gs.length ? L(`${gs.length} أهداف على الطريق`, `${gs.length} goals on the road`) : L('أضف أهدافك من صفحة الرؤية', 'Add goals from the Vision tab')}</p></div><div class="road yr" id="road" style="height:${TOP + 12 * GAP + 30}px"><svg class="rd" aria-hidden="true"></svg><ol>${Array.from({ length: 12 }, (_, m) => { const a = ym(y, m), b = ym(y, m, monthDays(y, m)), v = a > t ? null : avg(a, b > t ? t : b), st = gs.flatMap(g => g.d.steps.filter(s => s.m === m).map(s => ({ s, g: g.d }))); return `<li class="st wd ${a.slice(0, 7) === t.slice(0, 7) ? 'cur' : ''} ${v !== null && v >= 0.75 ? 'lit' : ''} ${b < t ? 'past' : ''}" style="top:${TOP + m * GAP}px" data-i="${m}"><button type="button" class="dot r" data-a="month" data-v="${a}" aria-label="${monthName(m)} ${pct(v)}">${ring(v || 0, 50, 5, `<b>${m + 1}</b>`, 'var(--gold)')}</button><button type="button" class="lb" data-a="month" data-v="${a}"><b>${monthName(m)}</b><small>${[v === null ? '' : pct(v), st.length ? st.slice(0, 5).map(x => `<i class="gd ${x.s.x ? 'on' : ''}" style="--c:${x.g.c}"></i>`).join('') : ''].filter(Boolean).join(' ')}</small></button></li>`; }).join('')}</ol><div class="walker" id="walker" style="opacity:0"><canvas></canvas></div></div>`;
}
export function pathHTML(p: Per, d: string): string {
  const t = today(), y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, w = week(d), cur = p === 'day' ? d === t : p === 'week' ? w.includes(t) : p === 'month' ? d.slice(0, 7) === t.slice(0, 7) : d.slice(0, 4) === t.slice(0, 4);
  const title = p === 'day' ? near(d) : p === 'week' ? `${+w[0].slice(8)} ${w[0].slice(5, 7) !== w[6].slice(5, 7) ? monthName(+w[0].slice(5, 7) - 1) + ' ' : ''}– ${+w[6].slice(8)} ${monthName(+w[6].slice(5, 7) - 1)}` : p === 'month' ? `${monthName(m)} ${y}` : String(y);
  return `${skyHTML(d)}<div class="pv">${p === 'day' ? '' : switcher(p) + mover(title, cur ? L('الآن', 'Now') : L('العودة إلى الآن', 'Back to now'), cur)}${p === 'day' ? dayView(d) : p === 'week' ? weekView(d) : p === 'month' ? monthView(d) : yearView(d)}</div>`;
}
export function pathDraw(p: Per, d: string): void { if (p === 'day') drawRoad(d); else if (p === 'week') drawWeek(d); else if (p === 'month') plain(d); else { const y = +d.slice(0, 4), t = today(), ty = +t.slice(0, 4), m = +t.slice(5, 7) - 1; drawRoad(add(t, 1), Array.from({ length: 12 }, (_, i) => { const a = ym(y, i), b = ym(y, i, monthDays(y, i)); return a > t ? 0 : avg(a, b > t ? t : b) || 0; })); if (P) place(y === ty ? lenAt(m, 12) : y < ty ? P.getTotalLength() : 1); } }
