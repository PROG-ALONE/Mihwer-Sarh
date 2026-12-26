import test from 'node:test'; import assert from 'node:assert/strict'; import { parseBuy, parseTask } from '../src/parse.ts';
const B = '2026-12-25'; // جمعة
const T = (s: string) => { const r = parseTask(s, B); return [r.t, r.d, r.at, r.p]; };
test('كتابة المهام', () => {
  assert.deepEqual(T('راجع الطبيب غداً 5 م'), ['راجع الطبيب', '2026-12-26', '17:00', 0]); assert.deepEqual(T('اجتماع الأحد الساعة 10:30'), ['اجتماع', '2026-12-27', '10:30', 0]); assert.deepEqual(T('اتصل بأمي ٨ مساءً'), ['اتصل بأمي', B, '20:00', 0]); assert.deepEqual(T('دفع الفاتورة مهم'), ['دفع الفاتورة', undefined, undefined, 2]); assert.deepEqual(T('صلاة الجمعة'), ['صلاة الجمعة', undefined, undefined, 0]);
  assert.deepEqual(T('شراء 3 كتب'), ['شراء 3 كتب', undefined, undefined, 0]); assert.deepEqual(T('غداً'), ['غداً', '2026-12-26', undefined, 0]); assert.deepEqual(T('نوم 12 ص'), ['نوم', B, '00:00', 0]); assert.deepEqual(T('call dad tomorrow 5 pm'), ['call dad', '2026-12-26', '17:00', 0]); assert.deepEqual(T('محاضرة 25:80'), ['محاضرة 25:80', undefined, undefined, 0]);
});
test('كتابة المشتريات وأقسامها', () => { assert.deepEqual(parseBuy('حليب 2'), { t: 'حليب', q: '2', s: 'food' }); assert.deepEqual(parseBuy('2 كغم طماطم'), { t: 'طماطم', q: '2 كغم', s: 'veg' }); assert.deepEqual(parseBuy('معجون أسنان'), { t: 'معجون أسنان', q: undefined, s: 'clean' }); assert.equal(parseBuy('هدية').s, 'other'); assert.equal(parseBuy('بندول').s, 'med'); });

test('مهمة تمتد: من وإلى، ومدة، وحتى يوم', () => {
  const R = (x: string) => { const r = parseTask(x, B); return [r.t, r.at, r.to, r.u, r.p]; };
  assert.deepEqual(R('اجتماع من 4 إلى 6 م'), ['اجتماع', '16:00', '18:00', undefined, 0]); assert.deepEqual(R('دراسة من 9 إلى 1'), ['دراسة', '09:00', '13:00', undefined, 0]); assert.deepEqual(R('مراجعة 5 م لمدة ساعتين عاجل'), ['مراجعة', '17:00', '19:00', undefined, 3]);
  assert.deepEqual(R('تسليم المشروع حتى الخميس ضروري'), ['تسليم المشروع', undefined, undefined, '2026-12-31', 2]); assert.deepEqual(R('سفر من بغداد إلى البصرة'), ['سفر من بغداد إلى البصرة', undefined, undefined, undefined, 0]); assert.deepEqual(R('قراءة من 25 إلى 40'), ['قراءة من 25 إلى 40', undefined, undefined, undefined, 0]);
});
