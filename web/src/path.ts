/** شاشة المسار: يوم وأسبوع وشهر وسنة، والسماء تتبع الساعة. */
import { all, get, pref, reader } from './store.ts';
import { habitQuick, taskDone } from './act.ts';
import { dayEnd, dayLogged } from './night.ts';
import { avg, points, score, stops, sunOf, tasksOn, type Stop } from './day.ts';
import { met } from './habit.ts';
import { add, clamp, dayShort, daysG, daysN, dow, esc, fmt, fromMins, hijri, L, longDay, mins, minsN, monthDays, monthName, near, num, t12, today, week, ym } from './util.ts';
import { deenMark, deenOpen } from './deen.ts';
import { missed } from './miss.ts';
import { spanT } from './tasks.ts';
import { fard, shown as lvShown, sunanOf, prayed as pd } from './rise.ts';
import { prayTap, rak } from './worship.ts';
import { phase } from './sky.ts';
import { $, $$, calm, ic, ring, sheet } from './ui.ts';
import { ageOf, colOf, drawHero, heroReady, nameOf, SKINS, stageOf } from './hero.ts';
import { who } from './who.ts';
import { cam, draw, dress, GAP, HW, live3, me3, lightAt, lightRoad, measure, proj, roadX, seasonName, seasonOf, showScene, wake } from './scene.ts';
export type Per = 'day' | 'week' | 'month' | 'year';
export const nowM = (): number => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const pct = (v: number | null): string => (v === null ? '' : `${Math.round(v * 100)}%`);

export const paintSky = (): void => { document.body.dataset.ph = phase(sunOf(today()), nowM()); };
const switcher = (p: Per): string => `<div class="seg" role="group" aria-label="${L('الفترة', 'Period')}">${([['day', L('اليوم', 'Day')], ['week', L('الأسبوع', 'Week')], ['month', L('الشهر', 'Month')], ['year', L('السنة', 'Year')]] as const).map(([k, t]) => `<button type="button" data-a="per" data-v="${k}" aria-pressed="${k === p}">${t}</button>`).join('')}</div>`;
const mover = (title: string, sub: string, now: boolean): string => `<div class="mv"><button type="button" class="rb" data-a="mv" data-v="-1" aria-label="${L('السابق', 'Previous')}">${ic('back', 'dir')}</button><button type="button" class="mv-t" data-a="now" ${now ? 'disabled' : ''}><b>${title}</b><small>${sub}</small></button><button type="button" class="rb" data-a="mv" data-v="1" aria-label="${L('التالي', 'Next')}">${ic('fwd', 'dir')}</button></div>`;
export function step(p: Per, d: string, n: number): string { if (p === 'day') return add(d, n); if (p === 'week') return add(d, 7 * n); const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1; if (p === 'month') { const t = y * 12 + m + n; return ym(Math.floor(t / 12), t % 12, Math.min(+d.slice(8), monthDays(Math.floor(t / 12), t % 12))); } return `${y + n}${d.slice(4)}`.replace('-02-29', '-02-28'); }

/* ---------- اليوم ---------- */
const AFTER = (k: string): string => ({ am: L('بعد الفجر', 'After Fajr'), duha: L('بعد الشروق', 'After sunrise'), pm: L('بعد العصر', 'After Asr'), sl: L('قبل النوم', 'Before sleep'), night: pref().qiyam === 'late' ? L('الثلث الأخير', 'Last third') : L('بعد العشاء', 'After Isha') })[k] || '';
/** اليوم والأسبوع والشهر والسنة، وجولة اليوم */
export function calSheet(go: (p: Per) => void, now: () => void, d: string): void { const s = sheet({ title: L('انظر إلى', 'View'), html: `<div class="opts adm">${([['day', 'road', L('مسار اليوم', 'Day road')], ['week', 'cal', L('مسار الأسبوع', 'Week road')], ['month', 'cal', L('الشهر', 'Month')], ['year', 'flag', L('مسار السنة', 'Year road')]] as const).map(([k, i, t]) => `<button type="button" data-a="per" data-v="${k}">${ic(i)}<span>${t}</span></button>`).join('')}</div><div class="row2">${d === today() ? '' : `<button type="button" class="btn ghost" data-a="now">${L('العودة إلى اليوم', 'Back to today')}</button>`}${calm() ? '' : `<button type="button" class="btn" data-a="tour">${ic('play')} ${L('شاهد يومك', 'Play my day')}</button>`}</div>`, on: (a, b) => { s.close(); if (a === 'per') go(b.dataset.v as Per); else if (a === 'now') now(); else setTimeout(playDay, 300); } }); }
/** سطر المحطة: الوقت، ثم ركعاتها إن كانت صلاة */
const under = (x: Stop, d: string): string => { if (x.k === 'pray') { const n = lvShown('raw', d) ? sunanOf(x.id, d).reduce((s, q) => s + (pd(d)[q.k] || 0), 0) : 0; return `${t12(x.time)} · ${n ? L(`${fard(x.id, d)} فرض و${n} سنة`, `${fard(x.id, d)} + ${n} sunnah`) : rak(fard(x.id, d))}`; } if (x.k === 'deen') return AFTER(x.id) + (x.soft ? ` · ${L('للتعوّد', 'practice')}` : x.r > 0 && x.r < 1 ? ` · ${Math.round(x.r * 3)}/3` : ''); if (x.k === 'task' && x.to) { const n = nowM(), a = mins(x.time), b = mins(x.to) + (x.to < x.time ? 1440 : 0); return d === today() && !x.done && n >= a && n < b ? L(`جارية الآن، بقي ${minsN(b - n)}`, `Now, ${minsN(b - n)} left`) : spanT(x.time, x.to); } return x.time ? `${x.au ? '≈ ' : ''}${t12(x.time)}` : ''; };
/** بطاقة محطة: كبسولة واحدة من دائرتها واسمها ووقتها */
interface Cap { cls: string; i: number; c?: string; dot: string; dotA: string; lbA: string; t: string; sub: string; fill?: number }
const cap = (o: Cap): string => `<li class="st ${o.cls} ${o.i % 2 ? 'odd' : ''}" style="--c:${o.c || '#7fe0b0'}" data-i="${o.i}"><div class="cp"><button type="button" class="dot" ${o.dotA}>${o.dot}</button><button type="button" class="lb" ${o.lbA}><b>${o.t}</b><small>${o.sub}</small>${o.fill && o.fill < 1 ? `<i class="lb-r" style="--r:${o.fill}"></i>` : ''}</button></div></li>`;
/** STEP: كم يُسحب لكل محطة. FROM وTO: مدى ما قبل الأولى وما بعد الأخيرة */
const STEP = 150, FROM = 0.45, TO = -0.12;
const stage = (cls: string, n: number, lis: string, head: string): string => `<div class="hd0">${head}</div><div class="walk ${cls}" id="road" style="height:calc(100lvh - var(--ht,64px) + ${Math.round((n - 1 + FROM + TO) * STEP)}px)"><div class="stg"><ol>${lis}</ol><div class="walker" id="walker" aria-hidden="true"><canvas></canvas></div></div></div><button type="button" id="tonow" data-a="tonow" hidden>${ic('undo')}<span>${L('إلى الآن', 'To now')}</span></button>`;
function dayView(d: string): string {
  const xs = stops(d), sc = score(d), t = today(), pt = points(d), ms = d === t ? missed().length : 0, run = (x: Stop): boolean => !!x.to && !x.done && d === t && nowM() >= mins(x.time) && nowM() < mins(x.to) + (x.to < x.time ? 1440 : 0);
  return stage('', xs.length, xs.map((x, i) => { const home = x.k === 'bed', at = `data-k="${x.k}" data-id="${x.id}"`, dot = home ? ic('home') : x.done && x.k !== 'habit' ? ic('check') : x.k === 'wake' || x.k === 'deen' ? ic(x.e) : x.k === 'pray' ? ic('mosque') : x.k === 'task' ? ic('task') : x.e || ''; return cap({ cls: `${x.k} ${x.done ? 'done' : ''} ${x.soft ? 'soft' : ''} ${run(x) ? 'run' : ''}`, i, c: x.c, dot, dotA: `data-a="${home ? 'stop' : 'tick'}" ${at} aria-pressed="${x.done}" aria-label="${esc(x.t)}"`, lbA: `data-a="stop" ${at}`, t: home ? L('بيتك، نهاية اليوم', 'Home, end of the day') : esc(x.t), sub: home ? `${t12(x.time)} · ${dayLogged(d) ? L('سُجّل يومك', 'Logged') : L('سجّل يومك', 'Log your day')}` : under(x, d), fill: x.k === 'habit' || x.k === 'task' ? x.r : 0 }); }).join(''), `<div class="hero day"><div class="dt"><button type="button" class="rb" data-a="mv" data-v="-1" aria-label="${L('السابق', 'Previous')}">${ic('back', 'dir')}</button><button type="button" class="dt-t" data-a="cal" aria-haspopup="dialog"><h1>${longDay(d)}</h1><small>${hijri(d, pref().hj || 0)} · ${L(...seasonName(seasonOf(+d.slice(5, 7) - 1, pref().lat)))}${d === t ? '' : ` · ${near(d)}`}</small></button><button type="button" class="rb" data-a="mv" data-v="1" aria-label="${L('التالي', 'Next')}">${ic('fwd', 'dir')}</button></div>
  <div class="sts">${ring(sc || 0, 60, 6, `<b data-up>${sc === null ? '0%' : pct(sc)}</b>`, 'var(--gold)')}<button type="button" class="pl0" data-a="pts">${ic('star')}<b data-up>${num(pt.all)}</b></button>${pref().pray === false ? '' : `<button type="button" class="pl0" data-a="worship">${ic('mosque')}<span>${L('عبادتي', 'Worship')}</span></button>`}${ms ? `<button type="button" class="pl0 ms0" data-a="miss"><span>${L('فاتك', 'Missed')}</span><b>${num(ms)}</b></button>` : ''}</div></div>`);
}
/* ---------- المشي ---------- */
interface Walk { d: string; day: boolean; n: number; now: number | null; mins: Array<[number, number]>; lis: HTMLElement[]; xs: Stop[] }
let visit = 0, loose = false, W0: Walk | null = null, seen = '', shown = new Set<string>(), at = 0, tour = 0, lock = true, glide = 0, gid = 0;
const hero = { ph: 0.9, mv: 0, cheer: 0, t: 0, last: 0, night: 0, r: 0, dir: 1, at: 0 };
const sOf = (y: number): number => (y / STEP - FROM) * GAP, yOf = (s: number): number => Math.max(0, (s / GAP + FROM) * STEP);
const minAt = (s: number): number => { const m = W0!.mins, n = m.length; if (!n) return Math.min(1435, nowM()); if (s <= m[0][0]) return m[0][1] - ((m[0][0] - s) / GAP) * 40; for (let i = 1; i < n; i++) if (s <= m[i][0]) return m[i - 1][1] + ((m[i][1] - m[i - 1][1]) * (s - m[i - 1][0])) / Math.max(1, m[i][0] - m[i - 1][0]); return m[n - 1][1]; };
/** يضع البطاقات والشخصية في مكانها من المشهد. يُستدعى مع كل لقطة وكل تمرير */
function move(): void {
  const q = W0; if (!q || !$('#road')) return; const y = clamp(scrollY, 0, 1e6); cam.s = sOf(y); const here = q.now !== null && Math.abs(yOf(q.now) - y) < 26; if (!tour && !glide) lock = here; cam.m = clamp(!q.day || (q.now !== null && here) ? nowM() : minAt(cam.s), 0, 1500); const b = $('#tonow'); if (b) b.hidden = q.now === null || here || !!tour || !!glide;
  q.lis.forEach((li, i) => { const s = i * GAP, [px, py, k] = proj(roadX(s) + (i % 2 ? -1 : 1) * (HW + 12), s), D = s - cam.s + cam.f, vis = k > 0 && py < cam.H - 78 && D < cam.f + GAP * 5.2; if (!vis) { if (!li.hidden && li.dataset.v !== '0') { li.dataset.v = '0'; li.style.transform = 'translate(-3000px,0)'; } return; } li.dataset.v = '1'; li.classList.toggle('far', D > cam.f + GAP * 2.75); const z = clamp(k ** 0.62, 0.56, 1.06), fade = clamp((cam.f + GAP * 5.2 - D) / (GAP * 1.4), 0, 1) * (D < cam.f - 40 ? clamp(1 - (cam.f - 40 - D) / 190, 0.25, 1) : 1); li.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) scale(${z.toFixed(3)})`; li.style.opacity = fade.toFixed(2); li.style.zIndex = String(9000 - Math.round(D)); });
  const w = $('#walker'); if (w) { const c = at, [px, py, k] = proj(roadX(c), c), on = q.now !== null || !!tour; w.style.opacity = on && !live3() && k > 0.12 && py < cam.H + 40 ? '1' : '0'; w.style.transform = `translate(${(px - 46).toFixed(1)}px,${(py - 100).toFixed(1)}px) scale(${Math.min(k, 1.7).toFixed(3)})`; w.style.zIndex = String(9000 - Math.round(c - cam.s + cam.f) + 6); } clock();
}
/** الشخصية مجسم في المشهد نفسه: تمشي بمفاصلها، وتستدير مع الطريق، وتلتفت إلى المحطة حين تصل */
function body(): void {
  const n = performance.now(), dt = Math.min(0.1, (n - hero.last) / 1000), q = W0; hero.last = n; hero.t += dt; hero.cheer = Math.max(0, hero.cheer - dt / 1.9); hero.mv = clamp(hero.mv + (n - hero.at < 90 ? dt * 7 : -dt * 5), 0, 1);
  const way = Math.atan2(roadX(at + 14) - roadX(at - 14), 28) * (hero.dir < 0 ? 1 : -1) + (hero.dir < 0 ? Math.PI : 0), i = Math.round(at / GAP), near_ = visit || glide === 0 ? Math.abs(at - i * GAP) < 70 && !!visit : false, turn = hero.cheer > 0.05 ? Math.PI : hero.mv > 0.3 ? way : near_ ? (i % 2 ? 1 : -1) * 1.25 : way; let df = turn - hero.r; df = ((((df + Math.PI) % 6.2832) + 6.2832) % 6.2832) - Math.PI; hero.r += df * Math.min(1, dt * 7);
  Object.assign(me3, { on: !!q && (q.now !== null || !!tour), s: at, r: hero.r, ph: hero.ph, walk: hero.mv, cheer: hero.cheer, t: hero.t }); if (live3()) return;
  const c = $<HTMLCanvasElement>('#walker canvas'); if (!c) return; const k = Math.min(3, (devicePixelRatio || 1) * 1.2), g = c.getContext('2d')!; if (c.width !== Math.round(92 * k)) { c.width = 92 * k; c.height = 108 * k; } g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, 92, 108); drawHero(g, 46, 100, 66, { ...who(), bk: true }, { ph: hero.ph * 6.2832, sp: hero.mv, dir: 1, cheer: hero.cheer, night: hero.night, t: hero.t });
}
/** كل دورة مشي تقطع خطوتين، فلا تنزلق القدم على البلاط */
const step0 = (s: number): void => { const d = s - at; at = s; if (Math.abs(d) > 0.05) { hero.ph += Math.abs(d) / (me3.h * 0.74); hero.dir = Math.sign(d); hero.at = performance.now(); } };
/** أين الآن على الطريق: بين المحطة التي مضت والتي تليها بنسبة الوقت */
const nowS = (xs: Stop[], now: number): number => { const j = xs.findIndex(x => x.m > now); if (j === 0) return -GAP * 0.32; if (j < 0) return (xs.length - 1) * GAP + GAP * 0.12; const a = xs[j - 1].m, b = xs[j].m; return (j - 1 + 0.2 + 0.44 * clamp((now - a) / Math.max(1, b - a), 0, 1)) * GAP; };
const spark = (li: HTMLElement): void => { if (calm()) return; const b = document.createElement('span'); b.className = 'bst'; b.innerHTML = Array.from({ length: 16 }, (_, i) => `<i style="--a:${i * 22.5}deg;--r:${34 + (i % 4) * 15}px"></i>`).join(''); li.append(b); setTimeout(() => b.remove(), 1500); };
/** done: ما أضاء من كل مقطع، من 0 إلى 1. now: موضع اليوم في الأسبوع أو السنة */
function build(d: string, day: boolean, done: number[], now: number | null): void {
  const lis = $$<HTMLElement>('#road li'), xs = day ? stops(d) : [], h = $('.hd0'), first = seen !== d + day, was = W0, keepS = was && was.d === d && was.day === day ? cam.s : null, follow0 = lock; document.documentElement.style.setProperty('--ht', `${$('#v')!.offsetTop}px`); measure((h ? h.getBoundingClientRect().bottom : 250) + 10);
  W0 = { d, day, n: lis.length, now, xs, lis, mins: xs.map((x, i) => [i * GAP, x.m]) }; if (now !== null && day) { const m = nowM(); W0.mins = [...W0.mins.filter(([s, v]) => (s < now ? v <= m : v >= m)), [now, m] as [number, number]].sort((a, b) => a[0] - b[0]); }
  const ids = new Set(xs.filter(x => x.done).map(x => x.k + x.id)), fresh = !first && day ? xs.map((x, i) => (x.done && !shown.has(x.k + x.id) ? i : -1)).filter(i => i >= 0) : []; seen = d + day; shown = ids; const nx = now === null ? -1 : lis.findIndex((_, i) => i * GAP > now); lis.forEach((li, i) => { li.classList.toggle('next', i === nx && day); li.classList.toggle('past', now !== null && i * GAP < now); });
  const x = pref(); hero.last = performance.now(); const wh = who(), st_ = stageOf(ageOf(wh)); void heroReady({ ...wh, bk: true }); showScene({ sun: sunOf(day ? d : today()), day: day ? d : today(), at: [x.lat ?? 33.3152, x.lng ?? 44.3661], n: lis.length, done: done.map((v, i) => (fresh.includes(i) && !calm() ? 0.001 : v)), pray: lis.map(l => l.classList.contains('pray')), road: true, home: day }, () => { if (visit && performance.now() - visit > 700 && !document.body.classList.contains('lock')) { visit = 0; toNow(); } move(); body(); }); dress(nameOf({ ...wh, bk: false }), colOf(wh), SKINS[wh.sk ?? 1], st_ === 'kid' ? 72 : 78);
  if (fresh.length && !calm()) { hero.cheer = 1; const t0 = performance.now(), f = (z: number): void => { if (W0?.d !== d) return; const k = clamp((z - t0) / 1100, 0, 1), e = 1 - (1 - k) ** 3; lightRoad(done.map((v, i) => (fresh.includes(i) ? Math.max(0.001, v * e) : v))); if (k < 1) requestAnimationFrame(f); else fresh.forEach(i => lis[i]?.isConnected && spark(lis[i])); }; requestAnimationFrame(f); }
  if (tour || glide || visit) return; const to = now ?? 0;
  if (first || keepS === null) { // دخول: يصل ماشياً إلى الآن
    const from = now === null || calm() || !day ? to : Math.max(-GAP * 0.4, to - GAP * 0.95); at = from; scrollTo(0, yOf(from)); if (from !== to) walk(to, to, 3000); else at = to; } else { scrollTo(0, yOf(follow0 && now !== null ? now : keepS)); if (now !== null) { if (Math.abs(now - at) > 0.5 && !calm()) walk(now, null, 900); else at = now; } } move(); body();
}
/** يمشي إلى موضع، وتتبعه الكاميرا إن طُلب */
function walk(to: number, camTo: number | null, T: number, then?: () => void): void {
  loose = false; glide = 1;
  const q = W0, a = at, c0 = cam.s, t0 = performance.now(), me = ++gid, f = (t: number): void => { if (me !== gid) return; if (!W0 || W0.d !== q?.d || !$('#road')) { glide = 0; return; } const k = clamp((t - t0) / T, 0, 1), e = k < 0.5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2; step0(a + (to - a) * e); if (camTo !== null && !loose) scrollTo(0, yOf(c0 + (camTo - c0) * e)); wake(); move(); if (k < 1) requestAnimationFrame(f); else { glide = 0; move(); then?.(); } }; requestAnimationFrame(f);
}
/** تضغط بطاقة فيمشي إليها ثم تُفتح */
export function walkTo(el: Element, then: () => void): void { const li = el.closest<HTMLElement>('li.st'), q = W0; if (!li || !q || calm()) return then(); endTour(); visit = 0; const i = +li.dataset.i!, to = i * GAP - (q.now !== null && at < i * GAP ? 46 : -60); if (q.now === null) return then(); const d = Math.abs(to - at) + Math.abs(cam.s - at) * 0.4; walk(to, to, clamp(d * 4, 500, 2400), () => { then(); visit = performance.now(); }); }
/** يعود إلى الآن بعد إغلاق البطاقة أو بضغطة */
export function toNow(smooth = true): void { const q = W0; if (!q || !$('#road')) return scrollTo(0, 0); if (q.now === null) return scrollTo(0, 0); endTour(); if (!smooth || calm()) { at = q.now; scrollTo(0, yOf(q.now)); return move(); } if (Math.abs(at - q.now) < 1 && lock) return; walk(q.now, q.now, clamp((Math.abs(at - q.now) + Math.abs(cam.s - q.now)) * 2, 600, 2600)); }
/** لمسك الشاشة يحرر النظر، ويكمل هو مشيه */
export const free = (): void => { loose = true; };
export const away = (): boolean => !!W0 && W0.now !== null && Math.abs(at - W0.now) > 1 && !glide && !tour;
export function follow(): void { wake(); if (calm()) { move(); draw(); } }
document.addEventListener('focusin', e => { const li = (e.target as Element).closest?.<HTMLElement>('#road li.st'); if (li && li.dataset.v !== '1' && W0) scrollTo(0, yOf(+li.dataset.i! * GAP - GAP * 0.25)); });
export function endTour(): void { if (!tour) return; cancelAnimationFrame(tour); tour = 0; document.body.classList.remove('touring'); $('#stopt')?.remove(); if (W0?.now != null) at = W0.now; }
/** يمشي بك اليوم كله من أوله إلى بيتك، والشمس والقمر يتناوبان فوقه */
export function playDay(): void {
  if (tour) { endTour(); return toNow(); } const q = W0; if (!q?.day || calm()) return; const end = (q.n - 1) * GAP, t0 = performance.now(), D = clamp(q.n * 2100, 16000, 40000), c0 = cam.s; document.body.classList.add('touring');
  const f = (t: number): void => { if (!W0 || !$('#road')) return endTour(); const k = clamp((t - t0) / D, 0, 1), j = clamp((t - t0) / 900, 0, 1), s = -GAP * 0.4 + (end + GAP * 0.4) * k; step0(s); scrollTo(0, yOf(j < 1 ? c0 + (s - c0) * j : s)); wake(); move(); if (k < 1) tour = requestAnimationFrame(f); else { hero.cheer = 1; tour = requestAnimationFrame(() => setTimeout(() => { if (tour) { endTour(); toNow(false); } }, 1800)); } };
  tour = requestAnimationFrame(f); const b = document.createElement('button'); b.id = 'stopt'; b.type = 'button'; b.dataset.a = 'tour'; b.innerHTML = `${ic('pause')}<span>${L('أوقف الجولة', 'Stop')}</span>`; document.body.append(b);
}
/** ساعة الرأس وحدّة ضوء الخلفية تتبعان ما يُعرض */
function clock(): void { const q = W0; if (!q) return; const l = lightAt(sunOf(q.day ? q.d : today()), cam.m), r = document.documentElement, v = l.lum.toFixed(2); hero.night = clamp(1 - l.lum * 1.8, 0, 1); if (r.dataset.lum !== v) { r.dataset.lum = v; r.style.setProperty('--day', v); } const e = $('#jt'); if (!e) return; const x = t12(fromMins(((Math.round(cam.m) % 1440) + 1440) % 1440)); if (e.textContent !== x) e.textContent = x; }
/** الشهر بلا طريق: سماء وأرض خلف التقويم */
function plain(d: string): void { const x = pref(); W0 = null; seen = ''; measure(innerHeight * 0.34); cam.s = 0; cam.m = Math.min(1435, nowM()); showScene({ sun: sunOf(d), day: d, at: [x.lat ?? 33.3152, x.lng ?? 44.3661], n: 1, done: [], pray: [], road: false, home: false }); }

export function tick(k: string, id: string, d: string): void {
  if (k === 'pray') prayTap(d, id); else if (k === 'deen') { if (id === 'night') deenOpen(id, d); else deenMark(d, id); } else if (k === 'task') taskDone(id); else if (k === 'habit') { const h = get('habit', id); if (h && met(h, reader(id), d)) return void 0; habitQuick(id, d); } else dayEnd(d, k === 'wake');
}
/* ---------- الأسبوع والشهر والسنة ---------- */
const wdDot = (v: number, t: string | number): string => ring(v, 46, 5, `<b>${t}</b>`, 'var(--gold)');
function weekView(d: string, top: string): string {
  const ds = week(d), t = today(), a = avg(ds[0], ds[6] > t ? t : ds[6]);
  return stage('wk', 7, ds.map((x, i) => { const s = score(x), ts = tasksOn(x), dn = ts.filter(k => k.d.done).length, A = `data-a="day" data-v="${x}"`; return cap({ cls: `wd ${x === t ? 'cur' : ''} ${s === 1 && x <= t ? 'lit' : ''}`, i, dot: wdDot(s || 0, +x.slice(8)), dotA: `${A} aria-label="${longDay(x)} ${pct(s)}"`, lbA: A, t: fmt(x, { weekday: 'long' }), sub: `${s === null ? (x > t ? L('فارغ', 'Open') : L('بلا خطة', 'No plan')) : pct(s)}${ts.length ? ` · ${L(`${dn}/${ts.length} مهام`, `${dn}/${ts.length} tasks`)}` : ''}` }); }).join(''), `${top}<p class="hp">${a === null ? L('لا شيء مسجل بعد', 'Nothing logged yet') : L(`أنجزت ${pct(a)} مما خططت له`, `${pct(a)} of what you planned`)}</p>`);
}
function monthView(d: string): string {
  const y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, n = monthDays(y, m), t = today(), a = avg(ym(y, m), ym(y, m, n) > t ? t : ym(y, m, n)), g0 = week(ym(y, m)); let full = 0; for (let i = 1; i <= n; i++) if (score(ym(y, m, i)) === 1 && ym(y, m, i) <= t) full++;
  const rows: string[] = []; for (let s = g0[0]; s <= ym(y, m, n); s = add(s, 7)) rows.push(`<div class="mr">${week(s).map(x => { if (+x.slice(5, 7) - 1 !== m) return '<span></span>'; const v = score(x); return `<button type="button" data-a="day" data-v="${x}" class="${x === t ? 'cur' : ''} ${x > t ? 'fut' : ''}" aria-label="${longDay(x)} ${pct(v)}">${ring(v || 0, 40, 4, `${+x.slice(8)}`, v === 1 ? 'var(--gold)' : 'var(--ac2)')}</button>`; }).join('')}</div>`);
  return `<p class="hp mo">${a === null ? L('لا شيء مسجل بعد', 'Nothing logged yet') : L(`إنجازك ${pct(a)}، وأتممت ${daysG(full)}`, `${pct(a)} done, ${daysN(full)} complete`)}</p><div class="mcal"><div class="mr hd">${g0.map(x => `<small>${dayShort(x)}</small>`).join('')}</div>${rows.join('')}</div>`;
}
function yearView(d: string, top: string): string {
  const y = +d.slice(0, 4), t = today(), gs = all('goal').filter(g => g.d.y === y);
  return stage('yr', 12, Array.from({ length: 12 }, (_, m) => { const a = ym(y, m), b = ym(y, m, monthDays(y, m)), v = a > t ? null : avg(a, b > t ? t : b), st = gs.flatMap(g => g.d.steps.filter(s => s.m === m).map(s => ({ s, g: g.d }))), A = `data-a="month" data-v="${a}"`; return cap({ cls: `wd ${a.slice(0, 7) === t.slice(0, 7) ? 'cur' : ''} ${v !== null && v >= 0.75 ? 'lit' : ''}`, i: m, dot: wdDot(v || 0, m + 1), dotA: `${A} aria-label="${monthName(m)} ${pct(v)}"`, lbA: A, t: monthName(m), sub: [v === null ? '' : pct(v), st.length ? st.slice(0, 5).map(x => `<i class="gd ${x.s.x ? 'on' : ''}" style="--c:${x.g.c}"></i>`).join('') : ''].filter(Boolean).join(' ') }); }).join(''), `${top}<p class="hp">${gs.length ? L(`${gs.length} أهداف على الطريق`, `${gs.length} goals on the road`) : L('أضف أهدافك من صفحة الرؤية', 'Add goals from the Vision tab')}</p>`);
}
export function pathHTML(p: Per, d: string): string {
  const t = today(), y = +d.slice(0, 4), m = +d.slice(5, 7) - 1, w = week(d), cur = p === 'day' ? d === t : p === 'week' ? w.includes(t) : p === 'month' ? d.slice(0, 7) === t.slice(0, 7) : d.slice(0, 4) === t.slice(0, 4);
  const title = p === 'week' ? `${+w[0].slice(8)} ${w[0].slice(5, 7) !== w[6].slice(5, 7) ? monthName(+w[0].slice(5, 7) - 1) + ' ' : ''}– ${+w[6].slice(8)} ${monthName(+w[6].slice(5, 7) - 1)}` : p === 'month' ? `${monthName(m)} ${y}` : String(y);
  const top = p === 'day' ? '' : switcher(p) + mover(title, cur ? L('الآن', 'Now') : L('العودة إلى الآن', 'Back to now'), cur);
  return `<div class="pv">${p === 'day' ? dayView(d) : p === 'week' ? weekView(d, top) : p === 'month' ? top + monthView(d) : yearView(d, top)}</div>`;
}
/** في الأسبوع يقف على لحظته من يومه، وفي السنة على يومه من الشهر */
export function pathDraw(p: Per, d: string): void {
  const t = today(); if (p === 'month') return plain(d);
  if (p === 'day') { const xs = stops(d); return build(d, true, xs.map(x => (x.done ? 1 : 0)), d === t ? nowS(xs, nowM()) : null); }
  if (p === 'week') { const ds = week(d), i = ds.indexOf(t); return build(ds[0], false, ds.map(x => (x > t ? 0 : score(x) || 0)), i < 0 ? null : (i + (nowM() / 1440) * 0.7) * GAP); }
  const y = +d.slice(0, 4), m = +t.slice(5, 7) - 1; build(`${y}-01-01`, false, Array.from({ length: 12 }, (_, i) => { const a = ym(y, i), b = ym(y, i, monthDays(y, i)); return a > t ? 0 : avg(a, b > t ? t : b) || 0; }), y === +t.slice(0, 4) ? (m + (+t.slice(8) / 31) * 0.7) * GAP : null);
}

/** خلفية الدخول: المشهد نفسه حياً، يمشي فيه واحد وسط الزحام */
export function cruise(): void {
  W0 = null; seen = ''; const d = today(), n = 40, t0 = performance.now(); document.body.dataset.tab = 'path'; const fit = (): void => { measure(innerHeight * 0.3); cam.cy = Math.min(cam.H * ($('.au-b') && innerWidth < 860 ? Math.max(0.44, ($('.au-b')!.getBoundingClientRect().top - 26) / cam.H) : 0.6), cam.hy + 300); }; fit(); const x = pref(), S0 = GAP * 0.3; at = S0; cam.s = S0; hero.last = t0;
  showScene({ sun: sunOf(d), day: d, at: [x.lat ?? 33.3152, x.lng ?? 44.3661], n, done: [], pray: Array.from({ length: n }, (_, i) => i % 4 === 2), road: true, home: false }, () => { fit(); dress('m-adult-a', '#4C7FC4', SKINS[1], 78); const s = calm() ? S0 : S0 + (((performance.now() - t0) / 1000) * 62) % ((n - 3) * GAP); cam.s = s; cam.m = Math.min(1435, nowM()); step0(s); wake(); body(); Object.assign(me3, { on: true, s: at }); });
}
