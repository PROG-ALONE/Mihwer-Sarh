import test from 'node:test'; import assert from 'node:assert/strict'; import { parseBuy, parseTask } from '../src/parse.ts';
const B = '2026-12-25'; // جمعة
const T = (s: string) => { const r = parseTask(s, B); return [r.t, r.d, r.at, r.p]; };
test('كتابة المهام', () => {
  assert.deepEqual(T('راجع الطبيب غداً 5 م'), ['راجع الطبيب', '2026-12-26', '17:00', 0]); assert.deepEqual(T('اجتماع الأحد الساعة 10:30'), ['اجتماع', '2026-12-27', '10:30', 0]); assert.deepEqual(T('اتصل بأمي ٨ مساءً'), ['اتصل بأمي', B, '20:00', 0]); assert.deepEqual(T('دفع الفاتورة مهم'), ['دفع الفاتورة', undefined, undefined, 2]); assert.deepEqual(T('صلاة الجمعة'), ['صلاة الجمعة', undefined, undefined, 0]);
  assert.deepEqual(T('شراء 3 كتب'), ['شراء 3 كتب', undefined, undefined, 0]); assert.deepEqual(T('غداً'), ['غداً', '2026-12-26', undefined, 0]); assert.deepEqual(T('نوم 12 ص'), ['نوم', B, '00:00', 0]); assert.deepEqual(T('call dad tomorrow 5 pm'), ['call dad', '2026-12-26', '17:00', 0]); assert.deepEqual(T('محاضرة 25:80'), ['محاضرة 25:80', undefined, undefined, 0]);
});
test('كتابة المشتريات وأقسامها', () => { assert.deepEqual(parseBuy('حليب 2'), { t: 'حليب', q: '2', s: 'food' }); assert.deepEqual(parseBuy('2 كغم طماطم'), { t: 'طماطم', q: '2 كغم', s: 'veg' }); assert.deepEqual(parseBuy('معجون أسنان'), { t: 'معجون أسنان', q: undefined, s: 'clean' }); assert.equal(parseBuy('هدية').s, 'other'); assert.equal(parseBuy('بندول').s, 'med'); });
