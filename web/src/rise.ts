/** التدرّج في العبادة: الصلوات أولاً، ثم السنن الرواتب، ثم أذكار الصباح والمساء، ثم أذكار النوم، ثم الضحى والوتر والقيام.
 * كل درجة تظهر أسبوعاً للتعوّد بلا حساب، ثم تدخل في نسبة اليوم. لا شيء هنا يغيّر حكماً شرعياً: السنة تبقى سنة. */
import { all, memo, pref } from './store.ts';
import { add, dow, today } from './util.ts';
import { PRAYERS } from './sky.ts';
export type X = Record<string, number>;
const days = (): Map<string, X> => memo('pmap', () => new Map(all('pray').map(p => [p.d.d, p.d.x || {}])));
export const prayed = (d: string): X => days().get(d) || {};
/** أول يوم سُجلت فيه صلاة: قبله لا يُحسب شيء على أحد */
export const since = (): string => memo('psince', () => { let m = '9999'; for (const [d, x] of days()) if (d < m && PRAYERS.some(k => x[k])) m = d; return m; });
/* ---------- الركعات ---------- */
export interface Sun0 { k: string; w: 'b' | 'a'; n: number[]; s: string; src: string; x?: boolean }
const UMM = 'سنن الترمذي 415، وقال: حسن صحيح';
/** الثابت من السنن مع كل صلاة. x: سنة غير راتبة، تُسجَّل ولا تدخل في الاثنتي عشرة */
export const SUNAN: Record<string, Sun0[]> = {
  f: [{ k: 'r1', w: 'b', n: [0, 2], s: 'ركعتا الفجر خير من الدنيا وما فيها', src: 'صحيح مسلم 725' }],
  d: [{ k: 'r2', w: 'b', n: [0, 2, 4], s: 'كان لا يدع أربعا قبل الظهر', src: 'صحيح البخاري 1182' }, { k: 'r3', w: 'a', n: [0, 2, 4], s: 'أربعا قبل الظهر وركعتين بعدها', src: UMM }],
  j: [{ k: 'r6', w: 'a', n: [0, 2, 4], s: 'من كان منكم مصليا بعد الجمعة فليصل أربعا', src: 'صحيح مسلم 881' }],
  a: [{ k: 'e2', w: 'b', n: [0, 2, 4], s: 'رحم الله امرأ صلى قبل العصر أربعا', src: 'سنن الترمذي 430، وقال: غريب حسن', x: true }],
  m: [{ k: 'e3', w: 'b', n: [0, 2], s: 'صلوا قبل صلاة المغرب', src: 'صحيح البخاري 1183، وفيه: لمن شاء', x: true }, { k: 'r4', w: 'a', n: [0, 2], s: 'وركعتين بعد المغرب', src: UMM }],
  i: [{ k: 'e5', w: 'b', n: [0, 2], s: 'بين كل أذانين صلاة', src: 'صحيح البخاري 624، وفيه: لمن شاء', x: true }, { k: 'r5', w: 'a', n: [0, 2], s: 'وركعتين بعد العشاء', src: UMM }],
};
/** الجمعة ركعتان، ومن صلاها ظهراً (كالمرأة في بيتها والمسافر) فأربع */
export const jumua = (d: string): boolean => { const v = prayed(d).jz; return dow(d) === 5 && (v ? v === 2 : pref().who?.g !== 'f'); };
export const sunanOf = (k: string, d: string): Sun0[] => SUNAN[k === 'd' && jumua(d) ? 'j' : k] || [];
/** ركعات الفرض. والقصر في السفر للرباعية */
export const fard = (k: string, d: string): number => (k === 'd' && jumua(d) ? 2 : (['d', 'a', 'i'].includes(k) && prayed(d).qs ? 2 : { f: 2, d: 4, a: 4, m: 3, i: 4 }[k] || 0));
export const fardAll = (d: string): number => PRAYERS.reduce((s, k) => s + (prayed(d)[k] ? fard(k, d) : 0), 0);
/** الرواتب: كم صلى من الاثنتي عشرة. يوم الجمعة ثمان: لا راتبة قبلها */
export const raw = (d: string): { v: number; of: number } => { const x = prayed(d), j = jumua(d), c = (k: string, m: number): number => Math.min(m, x[k] || 0); return j ? { v: c('r1', 2) + c('r6', 2) + c('r4', 2) + c('r5', 2), of: 8 } : { v: c('r1', 2) + c('r2', 4) + c('r3', 2) + c('r4', 2) + c('r5', 2), of: 12 }; };
export const SK = ['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'e2', 'e3', 'e5'];
/** كل ما صلى من النوافل بالركعات، ومعها الضحى والليل */
export const nafl = (d: string): number => { const x = prayed(d); return SK.reduce((s, k) => s + (x[k] || 0), 0) + (x.duha ? x.dn || 2 : 0) + (x.qiyam ? x.qn || 2 : 0) + (x.shaf ? 2 : 0) + (x.witr ? 1 : 0); };
/* ---------- الدرجات ---------- */
export const LV = ['raw', 'dhk', 'sl', 'duha', 'witr', 'qiyam'] as const;
export type Lv = (typeof LV)[number];
export const NEED = 7;
export const did = (k: Lv, d: string): boolean => { const x = prayed(d); return k === 'raw' ? raw(d).v >= 2 : k === 'dhk' ? !!x.am && !!x.pm : !!x[k]; };
/** أخفاها من الإعدادات: نتجاوزها إلى التي بعدها */
const off = (k: Lv): boolean => { const D = pref().deen || {}; return k === 'raw' ? D.raw === false : k === 'dhk' ? D.am === false && D.pm === false : k === 'witr' || k === 'qiyam' ? D.night === false : D[k] === false; };
export interface Rise { open: Partial<Record<Lv, string>>; count: Partial<Record<Lv, string>>; at: Lv | 'pray' | 'done'; n: number }
export const full5 = (d: string): boolean => PRAYERS.every(k => prayed(d)[k]);
export function rise(): Rise {
  return memo('rise', () => {
    const r: Rise = { open: {}, count: {}, at: 'pray', n: 0 }, up = (pref().up || {}) as Record<string, string>, t = today(), ks = LV.filter(k => !off(k)); for (const k of ks) if (up[k]) r.open[k] = r.count[k] = up[k];
    const q = ks.filter(k => !up[k]); let i = -1, n = 0; const s = since();
    for (let d = s; d <= t && s !== '9999'; d = add(d, 1)) { if (i >= q.length) break; const x = prayed(d), k = q[i], good = i < 0 ? full5(d) : (x.ex ? k === 'dhk' || k === 'sl' : full5(d)) && did(k, d); if (!good) continue; if (++n < NEED) continue; n = 0; if (i >= 0) r.count[k] = add(d, 1); i++; if (i < q.length) r.open[q[i]] = add(d, 1); }
    r.at = i < 0 ? 'pray' : i < q.length ? q[i] : 'done'; r.n = n; return r;
  });
}
export const shown = (k: Lv, d: string): boolean => { if (pref().pray === false || off(k)) return false; const o = rise().open[k]; return (!!o && d >= o) || did(k, d) || (k === 'dhk' && !!(prayed(d).am || prayed(d).pm)); };
export const counted = (k: Lv, d: string): boolean => { if (pref().pray === false || off(k)) return false; const c = rise().count[k]; return !!c && d >= c && !(prayed(d).ex && k !== 'dhk' && k !== 'sl'); };

/* ---------- الوضوء ---------- */
/** w+الصلاة: 1 توضأ لها، 2 كان على وضوء. wx: وضوء في غير وقت صلاة. نقاط تشجيع فقط، لا تدخل في نسبة اليوم */
export const wudu = (d: string): number => { const x = prayed(d); return PRAYERS.filter(k => x['w' + k] === 1).length + (x.wx || 0); };
export const wuduPts = (d: string): number => { const x = prayed(d); return PRAYERS.reduce((s, k) => s + (x['w' + k] === 1 ? 3 : x['w' + k] === 2 ? 2 : 0), 0) + Math.min(5, x.wx || 0) * 3; };
