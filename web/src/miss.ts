/** ما فات اليوم في مكان واحد: صلاة خرج وقتها، ومهمة تأخرت، وعادة مضى موعدها، واشتراك اقترب، ومشتريات تنتظر. */
import { all, reader } from './store.ts';
import { habitsOn, late, plan, praysOn, sunOf, tasksOn } from './day.ts';
import { prayed } from './rise.ts';
import { met } from './habit.ts';
import { habitQuick, renewed, taskDone } from './act.ts';
import { prayTap } from './worship.ts';
import { pname, PRAYERS } from './sky.ts';
import { daysN, diff, dow, esc, fromMins, L, mins, near, num, t12, today } from './util.ts';
import { ic, sheet } from './ui.ts';
import { enablePush, pushOn } from './remind.ts';
export interface Miss { k: 'pray' | 'task' | 'habit' | 'sub' | 'buy'; id: string; t: string; s: string; e: string; c: string }
/** آخر وقت كل صلاة بالتقريب: دخول التي بعدها، والفجر إلى الشروق */
export const endOf = (d: string, k: string): number => { const s = sunOf(d); return { f: s.rise, d: s.a, a: s.m, m: s.i, i: 1439 }[k]!; };
export function missed(): Miss[] {
  const t = today(), n = new Date().getHours() * 60 + new Date().getMinutes(), out: Miss[] = [], pl = plan(t);
  if (praysOn(t)) for (const k of PRAYERS) if (!prayed(t)[k] && n >= endOf(t, k)) out.push({ k: 'pray', id: k, t: L(`صلاة ${pname(k, dow(t) === 5)}`, pname(k, dow(t) === 5)), s: L('خرج وقتها ولم تُسجَّل', 'Time passed, not logged'), e: '', c: '#3fae8c' });
  for (const x of late()) out.push({ k: 'task', id: x.id, t: x.d.t, s: L(`من ${near(x.d.d!)}`, `from ${near(x.d.d!)}`), e: '', c: '#DC4B3E' });
  for (const x of tasksOn(t)) if (!x.d.done && x.d.at && (!x.d.u || x.d.u === t) && (x.d.to && x.d.to > x.d.at ? mins(x.d.to) : pl.get(x.id)! + 30) < n) out.push({ k: 'task', id: x.id, t: x.d.t, s: x.d.to ? L(`انتهى وقتها ${t12(x.d.to)}`, `ended ${t12(x.d.to)}`) : L(`كان موعدها ${t12(x.d.at)}`, `was due ${t12(x.d.at)}`), e: '', c: '#E8912D' });
  for (const h of habitsOn(t)) { const v = reader(h.id); if (h.d.at && h.d.type === 'build' && !met(h.d, v, t) && !v(t)?.skip && pl.get(h.id)! + 60 < n) out.push({ k: 'habit', id: h.id, t: h.d.t, s: L(`كان موعدها ${t12(fromMins(pl.get(h.id)!))}`, `was due ${t12(fromMins(pl.get(h.id)!))}`), e: h.d.e, c: h.d.c }); }
  for (const { id, d } of all('sub')) if (!d.off && diff(t, d.next) <= d.rem) { const z = diff(t, d.next); out.push({ k: 'sub', id, t: d.t, s: z < 0 ? L(`فات تجديده ${daysN(-z)}`, `${-z}d overdue`) : z === 0 ? L('يتجدد اليوم', 'Renews today') : L(`يتجدد بعد ${daysN(z).replace('يومان', 'يومين')}`, `Renews in ${z}d`), e: d.e, c: d.c }); }
  const B = all('buy').filter(b => !b.d.x && (b.d.rem ? b.d.rem.slice(0, 10) < t : b.d.o > 1e12 && b.d.o < Date.now() - 2 * 864e5)); if (B.length) out.push({ k: 'buy', id: '', t: L(`${num(B.length)} في قائمة المشتريات`, `${B.length} on the shopping list`), s: B.slice(0, 4).map(b => b.d.t).join('، '), e: '🛒', c: '#D98A2B' });
  return out;
}
export function missSheet(open: (k: string, id: string) => void): void {
  const body = (): string => { const xs = missed(); return xs.length ? `<div class="los">${xs.map(x => `<div class="tc" style="--c:${x.c}"><button type="button" class="tc-m" data-a="o" data-k="${x.k}" data-id="${x.id}"><b>${x.e ? `<em>${x.e}</em>` : ''}${esc(x.t)}</b><small>${esc(x.s)}</small></button><button type="button" class="tc-c ck1" data-a="${x.k === 'buy' ? 'o' : 't'}" data-k="${x.k}" data-id="${x.id}" aria-label="${x.k === 'buy' ? L('افتح القائمة', 'Open list') : L('إنجاز', 'Complete')} ${esc(x.t)}">${ic(x.k === 'buy' ? 'fwd' : 'check', x.k === 'buy' ? 'dir' : '')}</button></div>`).join('')}</div>${xs.some(x => x.k === 'pray') ? `<blockquote>من نسي صلاة فليصل إذا ذكرها<small>صحيح البخاري 597</small></blockquote>` : ''}${pushOn() ? '' : `<button type="button" class="btn ghost" data-a="bell">${ic('bell')} ${L('نبّهني على الهاتف قبل أن يفوتني', 'Notify me before I miss it')}</button>`}` : `<div class="empty"><b>${L('لم يفتك شيء', 'Nothing missed')}</b></div>`; };
  const s = sheet({ title: L('فاتك ويمكن تداركه', 'Missed, still fixable'), html: body(), on: (a, b) => { if (a === 'bell') return void enablePush().then(() => s.render(body())); const k = b.dataset.k!, id = b.dataset.id!; if (a === 'o') { s.close(); return open(k, id); } if (k === 'pray') { s.close(); return prayTap(today(), id); } if (k === 'task') taskDone(id); else if (k === 'habit') habitQuick(id, today()); else renewed(id); s.render(body()); } }); (s.el as HTMLElement & { refresh?: () => void }).refresh = () => s.render(body());
}
