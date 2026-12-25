import test from 'node:test'; import assert from 'node:assert/strict';
import { addMonths, add, diff, today, week, daysN } from '../src/util.ts';
import { amount, dayRate, due, met, must, runs, stats, useVac } from '../src/habit.ts';
import type { Habit, Log } from '../src/model.ts';
import { phase, sun } from '../src/sky.ts';
const H = (o: Partial<Habit> = {}): Habit => ({ t: 'x', e: '', c: '', type: 'build', per: 'day', goal: 1, unit: '', days: { k: 'all' }, range: 'any', memo: false, gest: 'done', add: 1, chart: 'bar', from: '2026-01-01', o: 0, ...o });
const V = (m: Record<string, number | Partial<Log>>) => (d: string): Log | undefined => { const x = m[d]; return x === undefined ? undefined : { h: 'h', d, v: 0, ...(typeof x === 'number' ? { v: x } : x) }; };
test('الأشهر تحفظ يومها الأصلي', () => { assert.equal(addMonths('2026-01-31', 1), '2026-02-28'); assert.equal(addMonths('2026-02-28', 1, 31), '2026-03-31'); assert.equal(addMonths('2026-12-15', 1), '2027-01-15'); assert.equal(addMonths('2028-02-29', 12), '2029-02-28'); });
test('الأيام', () => { assert.equal(add('2026-12-31', 1), '2027-01-01'); assert.equal(diff('2026-02-27', '2026-03-02'), 3); assert.equal(week('2026-12-25')[0], '2026-12-19'); assert.equal(daysN(2), 'يومان'); assert.equal(daysN(11), '11 يوماً'); });
test('سلسلة يومية: التخطي لا يقطعها واليوم الجاري لا يكسرها', () => {
  const t = today(), h = H({ from: add(t, -5) });
  assert.deepEqual({ ...stats(h, V({ [add(t, -5)]: 1, [add(t, -4)]: 1, [add(t, -3)]: { skip: true }, [add(t, -2)]: 1, [add(t, -1)]: 1 })) }, { streak: 4, best: 4, total: 4, rate: 1, sum: 4 });
  assert.equal(stats(h, V({ [add(t, -5)]: 1, [add(t, -3)]: 1 })).streak, 0);
});
test('كمية جزئية لا تُعد إنجازاً', () => { const h = H({ goal: 8 }); assert.equal(met(h, V({ '2026-01-02': 7 }), '2026-01-02'), false); assert.equal(dayRate([{ h, v: V({ '2026-01-02': 4 }) }], '2026-01-02'), 0.5); });
test('أيام محددة وأيام الشهر وكل س يوم', () => {
  assert.equal(due(H({ days: { k: 'wd', v: [5] } }), V({}), '2026-12-25'), true); assert.equal(due(H({ days: { k: 'wd', v: [5] } }), V({}), '2026-12-26'), false);
  assert.equal(due(H({ days: { k: 'md', v: [31] } }), V({}), '2026-02-28'), true); assert.equal(due(H({ days: { k: 'x', n: 3 } }), V({}), '2026-01-04'), true); assert.equal(due(H({ days: { k: 'x', n: 3 } }), V({}), '2026-01-05'), false);
});
test('ثلاث مرات في الأسبوع: تختفي بعد اكتمالها ولا تُحسب إلا حين يضيق الأسبوع', () => {
  const h = H({ days: { k: 'nw', n: 3 } }), v = V({ '2026-12-19': 1, '2026-12-20': 1, '2026-12-21': 1 });
  assert.equal(due(h, v, '2026-12-22'), false); assert.equal(due(h, v, '2026-12-21'), true); assert.equal(due(h, v, '2026-12-26'), true);
  assert.equal(must(h, V({}), '2026-12-20'), false); assert.equal(must(h, V({}), '2026-12-23'), true);
});
test('هدف أسبوعي يجمع أيامه', () => { const h = H({ per: 'week', goal: 10 }), v = V({ '2026-12-19': 4, '2026-12-21': 6 }); assert.equal(amount(h, v, '2026-12-21'), 10); assert.equal(due(h, v, '2026-12-22'), false); assert.equal(runs({ ...h, from: '2026-11-28' }, v, '2026-12-20').at(-2)?.ok, 0); });
test('الترك: ضمن الحد نجاح وفوقه لا', () => { const h = H({ type: 'quit', goal: 2 }); assert.equal(met(h, V({ '2026-01-02': 2 }), '2026-01-02'), true); assert.equal(met(h, V({ '2026-01-02': 3 }), '2026-01-02'), false); assert.equal(met(h, V({}), '2026-01-02'), false); });
test('مواقيت بغداد مرتبة وفي نطاقها', () => { process.env.TZ = 'Asia/Baghdad'; for (const d of ['2026-06-21', '2026-12-21', '2026-03-20']) { const s = sun({}, d); assert.ok(s.f < s.rise && s.rise < s.d && s.d < s.a && s.a < s.m && s.m < s.i, d); assert.ok(Math.abs(s.d - 725) < 20, `ظهر ${s.d}`); } const s = sun({}, '2026-12-21'); assert.equal(phase(s, 720), 'day'); assert.equal(phase(s, 120), 'night'); assert.equal(phase(s, s.m - 10), 'gold'); assert.equal(phase(s, s.m + 20), 'dusk'); });
test('عدد مرات في الشهر', () => { const h = H({ days: { k: 'nm', n: 2 } }), v = V({ '2026-03-04': 1, '2026-03-20': 1 }); assert.equal(due(h, v, '2026-03-25'), false); assert.equal(due(h, v, '2026-03-20'), true); assert.equal(must(h, V({}), '2026-03-29'), false); assert.equal(must(h, V({}), '2026-03-30'), true); assert.deepEqual(runs(h, v, '2026-04-02').map(r => r.ok), [0, 0, 1, 0]); });
test('مرات كل عدة أيام، وأيام من دورة', () => { const h = H({ days: { k: 'nx', n: 2, x: 10 } }), v = V({ '2026-01-02': 1, '2026-01-09': 1, '2026-01-12': 1 }); assert.equal(due(h, v, '2026-01-10'), false); assert.equal(due(h, v, '2026-01-11'), true); assert.deepEqual(runs(h, v, '2026-01-25').map(r => r.ok), [1, 0, 0]); const c = H({ days: { k: 'xd', v: [1, 2], x: 4 } }); assert.deepEqual(['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05'].map(d => due(c, V({}), d)), [true, true, false, false, true]); });
test('الإجازة تحفظ السلسلة ولا تُحسب', () => { const t = today(), h = H({ from: add(t, -6) }), v = V({ [add(t, -6)]: 1, [add(t, -5)]: 1, [add(t, -1)]: 1 }); assert.equal(stats(h, v).streak, 1); useVac(() => [{ a: add(t, -4), b: add(t, -2) }]); assert.equal(stats(h, v).streak, 3); assert.equal(must(h, v, add(t, -3)), false); assert.equal(dayRate([{ h, v }], add(t, -3)), null); useVac(() => []); });
