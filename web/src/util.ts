/** أدوات صغيرة مشتركة: اللغة والتاريخ والنص. لا تعتمد على المتصفح إلا في اللغة. */
export type Lang = 'ar' | 'en';
let lang: Lang = 'ar';
try { if (globalThis.localStorage?.getItem('mh_lang') === 'en') lang = 'en'; } catch { /* تصفح خاص */ }
export const getLang = (): Lang => lang;
export const setLang = (l: Lang): void => { lang = l; try { localStorage.setItem('mh_lang', l); } catch { /* تصفح خاص */ } };
export const L = (ar: string, en: string): string => (lang === 'ar' ? ar : en);
export const esc = (s: unknown): string => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
export const num = (n: number): string => n.toLocaleString('en-US', { maximumFractionDigits: 1 });
export const uid = (): string => crypto.randomUUID().replace(/-/g, '').slice(0, 20);
export const clamp = (n: number, a: number, b: number): number => Math.min(b, Math.max(a, n));

/** التاريخ نص YYYY-MM-DD بتوقيت الجهاز. الحساب عند الظهر حتى لا يؤثر التوقيت الصيفي. */
const p2 = (n: number): string => String(n).padStart(2, '0');
export const ymd = (d: Date): string => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const toDate = (s: string, hm = '12:00'): Date => new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), +hm.slice(0, 2), +hm.slice(3, 5));
export const today = (): string => ymd(new Date());
export const add = (s: string, n: number): string => { const d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); };
export const diff = (a: string, b: string): number => Math.round((toDate(b).getTime() - toDate(a).getTime()) / 864e5);
export const dow = (s: string): number => toDate(s).getDay();
let first = 6;
export const setWeekStart = (n: number): void => { first = n; };
export const weekStart = (s: string): string => add(s, -((dow(s) - first + 7) % 7));
export const week = (s: string): string[] => { const a = weekStart(s); return Array.from({ length: 7 }, (_, i) => add(a, i)); };
export const monthDays = (y: number, m: number): number => new Date(y, m + 1, 0).getDate();
export const ym = (y: number, m: number, d = 1): string => `${y}-${p2(m + 1)}-${p2(d)}`;
/** يزيد أشهراً مع الحفاظ على يوم الشهر الأصلي: 31 كانون ثم 28 شباط ثم 31 آذار */
export const addMonths = (s: string, n: number, anchor = +s.slice(8, 10)): string => { const t = +s.slice(0, 4) * 12 + (+s.slice(5, 7) - 1) + n, y = Math.floor(t / 12), m = t % 12; return ym(y, m, Math.min(anchor, monthDays(y, m))); };
export const hm = (d: Date): string => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const mins = (s: string): number => +s.slice(0, 2) * 60 + +s.slice(3, 5);
export const fromMins = (n: number): string => { const x = ((Math.round(n) % 1440) + 1440) % 1440; return `${p2(Math.floor(x / 60))}:${p2(x % 60)}`; };

const loc = (): string => (lang === 'ar' ? 'ar-IQ-u-nu-latn' : 'en-GB');
export const fmt = (s: string, o: Intl.DateTimeFormatOptions): string => toDate(s).toLocaleDateString(loc(), o);
export const dayName = (s: string): string => fmt(s, { weekday: 'long' });
export const dayShort = (s: string): string => (lang === 'ar' ? ['أحد', 'إثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'][dow(s)] : fmt(s, { weekday: 'short' }));
export const monthName = (m: number): string => (lang === 'ar' ? ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'][m] : new Date(2024, m, 1).toLocaleDateString('en-GB', { month: 'long' }));
export const longDay = (s: string): string => `${dayName(s)} ${+s.slice(8)} ${monthName(+s.slice(5, 7) - 1)}`;
/** التاريخ الهجري بتقويم أم القرى، والفرق يوم أو يومان بحسب رؤية بلدك من الإعدادات */
export const hijri = (s: string, off = 0): string => { try { return new Intl.DateTimeFormat(`${lang === 'ar' ? 'ar' : 'en'}-u-ca-islamic-umalqura-nu-latn`, { day: 'numeric', month: 'long', year: 'numeric' }).format(toDate(add(s, off))).replace(/\s*AH$/, ' AH'); } catch { return ''; } };
/** 12 ساعة بلا أصفار زائدة: 5:07 م */
export const t12 = (s: string): string => { const h = +s.slice(0, 2); return `${h % 12 || 12}:${s.slice(3, 5)} ${h < 12 ? L('ص', 'AM') : L('م', 'PM')}`; };
export const near = (s: string): string => { const n = diff(today(), s); return n === 0 ? L('اليوم', 'Today') : n === 1 ? L('غداً', 'Tomorrow') : n === -1 ? L('أمس', 'Yesterday') : n === 2 ? L('بعد غد', 'In 2 days') : n > 2 && n < 7 ? dayName(s) : `${+s.slice(8)} ${monthName(+s.slice(5, 7) - 1)}${s.slice(0, 4) !== today().slice(0, 4) ? ' ' + s.slice(0, 4) : ''}`; };
/** جمع عربي صحيح: يوم، يومان، 3 أيام، 11 يوماً */
export const count = (n: number, one: string, two: string, few: string, many: string, en: string): string => (lang === 'en' ? `${num(n)} ${en}${n === 1 ? '' : 's'}` : n === 1 ? one : n === 2 ? two : n % 100 >= 3 && n % 100 <= 10 ? `${num(n)} ${few}` : `${num(n)} ${many}`);
export const daysN = (n: number): string => (n === 0 ? L('0 يوم', '0 days') : count(n, 'يوم واحد', 'يومان', 'أيام', 'يوماً', 'day'));
export const minsN = (n: number): string => { const h = Math.floor(n / 60), m = Math.round(n % 60); return lang === 'ar' ? [h ? count(h, 'ساعة', 'ساعتين', 'ساعات', 'ساعة', '') : '', m || !h ? `${m} د` : ''].filter(Boolean).join(' و') : `${h ? h + 'h ' : ''}${m || !h ? m + 'm' : ''}`.trim(); };
/** بعد «كل» و«قبل» و«بعد»: يومين لا يومان */
export const daysG = (n: number): string => daysN(n).replace('يومان', 'يومين').replace('يوم واحد', 'يوم');
