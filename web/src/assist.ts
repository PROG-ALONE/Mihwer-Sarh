/** عقل المساعد: يحوّل جملة عربية منطوقة أو مكتوبة إلى فعل. يعمل على الجهاز، بلا خادم وبلا ذكاء توليدي. */
import { digits, parseBuy, parseTask } from './parse.ts';
import { add, addMonths, dow, today } from './util.ts';
export interface TaskPlan { t: string; d?: string; at?: string; to?: string; u?: string; p: number; note?: string; sub?: string[]; rem?: number; rep?: 'd' | 'w' | 'm' }
export type Ask = 'day' | 'left' | 'pray' | 'score' | 'streak' | 'goals' | 'subs' | 'buy' | 'plan' | 'help' | 'late';
export type Intent =
  | { k: 'task'; x: TaskPlan; sure: boolean } | { k: 'buy'; xs: string[] } | { k: 'habit'; t: string; goal: number; unit?: string; days?: number; range?: 'am' | 'noon' | 'pm' }
  | { k: 'goal'; t: string; val?: number; unit?: string } | { k: 'log'; q: string; n?: number } | { k: 'pray'; p: string } | { k: 'move'; q: string; d?: string; at?: string } | { k: 'ask'; a: Ask; d?: string; p?: string } | { k: 'none' };
/** للمقارنة فقط: بلا تشكيل ولا همزات ولا «ال» */
export const norm = (s: string): string => digits(s).toLowerCase().replace(/[\u064b-\u0652\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[؟?!.،,:«»"]/g, ' ').replace(/(^|\s)(?:وال|بال|لل|ال)(?=\S{2})/g, '$1').replace(/\s+/g, ' ').trim();
const STOP = new Set('من في على الي عن مع ان هذا هذه لي يا انا قد اليوم'.split(' '));
const stem = (w: string): string => w.replace(/^(?:و|ب|ل|ف)(?=\S{3})/, '').replace(/(?:ات|ين|ون|ها|هم|ي|ه)$/, '').slice(0, 4);
/** تشابه جملتين من 0 إلى 1 */
export function like(q: string, title: string): number { const a = norm(q).split(' ').filter(w => w.length > 1 && !STOP.has(w)), b = norm(title).split(' ').filter(w => w.length > 1 && !STOP.has(w)); if (!a.length || !b.length) return 0; const B = b.map(stem), hit = a.filter(w => { const s = stem(w); return B.some(x => x === s || (s.length > 2 && x.length > 2 && (x.startsWith(s) || s.startsWith(x)))); }).length; return hit / Math.max(1, Math.min(a.length, b.length)) * (0.7 + 0.3 * (hit / Math.max(a.length, b.length))); }
export function best<T>(q: string, xs: T[], f: (x: T) => string): T | null { let m = 0.5, r: T | null = null; for (const x of xs) { const s = like(q, f(x)); if (s > m) { m = s; r = x; } } return r; }

const HOURS: Array<[string, number]> = [['الواحدة|واحدة|وحدة|واحده|وحده', 1], ['الثانية عشرة|اثنا عشر|اثنتا عشرة|اثنعش|اطنعش|الثانية عشر', 12], ['الحادية عشرة|احدى عشر|إحدى عشرة|احدعش|الحادية عشر', 11], ['الثانية|اثنين|ثنتين|اثنتين|ثنين', 2], ['الثالثة|ثلاثة|ثلاث|تلاته', 3], ['الرابعة|أربعة|اربعة|أربع|اربع', 4], ['الخامسة|خمسة|خمس', 5], ['السادسة|ستة|ست', 6], ['السابعة|سبعة|سبع', 7], ['الثامنة|ثمانية|ثمان|ثمانيه', 8], ['التاسعة|تسعة|تسع', 9], ['العاشرة|عشرة|عشر', 10]];
const NUMS: Record<string, number> = { 'أحد عشر': 11, 'إحدى عشرة': 11, 'اثني عشر': 12, 'اثنتي عشرة': 12, 'ثلاثة عشر': 13, 'ثلاث عشرة': 13, 'أربعة عشر': 14, 'أربع عشرة': 14, 'خمسة عشر': 15, 'خمس عشرة': 15, 'ستة عشر': 16, 'ست عشرة': 16, 'سبعة عشر': 17, 'سبع عشرة': 17, 'ثمانية عشر': 18, 'ثماني عشرة': 18, 'تسعة عشر': 19, 'تسع عشرة': 19, 'اثنا عشر': 12, 'اثنتا عشرة': 12, 'احد عشر': 11, 'اربعة عشر': 14, 'اربع عشرة': 14, اثنعش: 12, خمسطعش: 15, ستين: 60, سبعين: 70, ثمانين: 80, تسعين: 90, مئة: 100, مائة: 100, مية: 100, واحد: 1, واحدة: 1, اثنين: 2, ثلاث: 3, ثلاثة: 3, اربع: 4, أربع: 4, اربعة: 4, أربعة: 4, خمس: 5, خمسة: 5, ست: 6, ستة: 6, سبع: 7, سبعة: 7, ثمان: 8, ثماني: 8, ثمانية: 8, تسع: 9, تسعة: 9, عشر: 10, عشرة: 10, عشرين: 20, ثلاثين: 30, أربعين: 40, اربعين: 40, خمسين: 50 };
const AM = 'صباحاً|صباحا|الصبح|الصباح|صباح|الفجر|فجراً|فجرا|ص|am', PM = 'مساءً|مساء|المساء|العصر|عصراً|عصرا|المغرب|الليل|بالليل|ليلاً|ليلا|العشاء|الظهر|ظهراً|ظهرا|م|pm';
const W = '(?<=^|\\s)', Z = '(?=\\s|$|[،,.؟?])';
/** «خمسة ونص العصر» و«ثلاثة إلا ربع» تصير وقتاً مكتوباً يفهمه محلل المهام */
export function spoken(raw: string): string {
  let s = ` ${digits(raw)} `.replace(/[\u064b\u064c\u064d\u064e\u064f\u0650\u0652]/g, m => (m === '\u064b' ? m : '')).replace(/\s+/g, ' ');
  for (const [re, n] of HOURS) s = s.replace(new RegExp(`${W}(الساعة|الساعه|ساعة) (?:${re})${Z}`, 'g'), `$1 ${n}`).replace(new RegExp(`${W}(?:${re})(?= (?:ونصف|ونص|وربع|وثلث|إلا ربع|الا ربع|إلا ثلث|الا ثلث)?\\s?(?:${AM}|${PM})${Z})`, 'g'), String(n));
  s = s.replace(/الساعه/g, 'الساعة');
  const fr: Record<string, number> = { ونصف: 30, ونص: 30, وربع: 15, وثلث: 20, 'إلا ربع': -15, 'الا ربع': -15, 'إلا ثلث': -20, 'الا ثلث': -20 };
  return s.replace(new RegExp(`${W}(الساعة )?(\\d{1,2})(?::(\\d{2}))?(?: (ونصف|ونص|وربع|وثلث|إلا ربع|الا ربع|إلا ثلث|الا ثلث))?(?: ?(${AM}|${PM}))?${Z}`, 'g'), (all, sa, h, m, f, p) => {
    if (!sa && !m && !p && !f) return all; let H = +h, M = +(m || 0); if (H > 24 || M > 59) return all; if (f) { const x = H * 60 + M + fr[f]; H = Math.floor(((x + 1440) % 1440) / 60); M = ((x % 60) + 60) % 60; }
    if (H > 12 || H === 0) return `الساعة ${String(H % 24).padStart(2, '0')}:${String(M).padStart(2, '0')}`;
    const noon = p && /الظهر|ظهر/.test(p), am = p ? new RegExp(`^(?:${AM})$`).test(p) || (noon && H === 11) : false, pm = p ? !am : H <= 6 || H === 12; return `الساعة ${H}:${String(M).padStart(2, '0')} ${am ? 'ص' : pm ? 'م' : 'ص'}`; }).trim();
}
const hhmm = (n: number): string => { const x = ((n % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
const word = (s: string): number | undefined => (/^\d+(\.\d+)?$/.test(s) ? +s : NUMS[s]);
const NK = Object.keys(NUMS).sort((a, b) => b.length - a.length).join('|');
const NW = `\\d+(?:\\.\\d+)?|${NK}`;
export interface Ctx { base?: string; now?: number; pray?: Record<string, number>; bed?: number }
const PR: Array<[string, string]> = [['الفجر', 'f'], ['الظهر', 'd'], ['العصر', 'a'], ['المغرب', 'm'], ['العشاء', 'i']];
export const prayerIn = (s: string): string | undefined => PR.find(([n]) => new RegExp(`${W}(?:و|ب|ل)?${n}${Z}`).test(s))?.[1];
/** يستخرج المهمة وتفاصيلها ووقتها */
export function taskFrom(raw: string, c: Ctx = {}): TaskPlan {
  const base = c.base || today(); let s = ` ${raw.replace(/\s+/g, ' ').trim()} `, d: string | undefined, at: string | undefined, rem: number | undefined, rep: TaskPlan['rep'], note: string | undefined, sub: string[] | undefined;
  const cut = (re: string, f: (m: RegExpMatchArray) => boolean | void): void => { const m = s.match(new RegExp(W + '(?:' + re + ')' + Z, 'i')); if (m && f(m) !== false) s = s.replace(m[0], ' '); };
  // الخطوات والتفاصيل في آخر الجملة غالباً
  s = s.replace(/\s(?:و?خطواتها|و?الخطوات|بخطوات|و?خطواته)[:،]?\s(.+?)(?=\s(?:و?(?:ال)?تفاصيل|و?ملاحظة)|\s*$)/, (_, x: string) => { sub = x.split(/\s*(?:،|,|\sثم\s|\sوبعدها\s|\sوبعدين\s)\s*/).flatMap((y, _i, A) => (A.length === 1 ? y.split(/\sو(?=\S{3})/) : [y])).map(y => y.replace(/^و(?=ا)/, '').trim()).filter(Boolean).slice(0, 20); return ' '; });
  s = s.replace(/\s(?:و?(?:ال)?تفاصيلها|و?(?:ال)?تفاصيل|و?ملاحظة|و?الملاحظة|details?)[:،]?\s(.+)$/, (_, x: string) => { note = x.trim(); return ' '; });
  cut(`(?:و?ذكرني|و?ذكّرني|ونبهني|و?نبّهني) (?:قبلها |قبله )?(?:ب|قبل )(?:ها |ه )?(يومين|يوم|ساعتين|ساعة|نصف ساعة|نص ساعة|ربع ساعة|(${NW}) ?(?:دقيقة|دقائق|دقايق|ساعات|ساعة|أيام|ايام))`, m => { const x = m[1], n = m[2] ? word(m[2]) || 0 : 0; rem = x === 'يومين' ? 2880 : x === 'يوم' ? 1440 : x === 'ساعتين' ? 120 : x === 'ساعة' ? 60 : /^نص/.test(x) ? 30 : /^ربع/.test(x) ? 15 : /ساع/.test(x) ? n * 60 : /يام/.test(x) ? n * 1440 : n; });
  const lead = /^\s*(?:من فضلك |لو سمحت |نيسب |يا نيسب |محور )?(?:(?:أضف|اضف|ضيف|ضف|سجل|سجّل|اكتب|أنشئ|حط)(?: لي)?(?: (?:مهمة|مهمه|موعد|موعداً|تذكير|تذكيراً))?(?: جديدة| جديد)?(?: (?:باسم|بعنوان|اسمها))?|(?:ذكرني|ذكّرني|نبهني|نبّهني|فكرني)(?: (?:أن|ان|بأن|إني|اني))?|(?:مهمة|مهمه)(?: جديدة)?|(?:لازم|يجب أن|أريد أن|اريد ان|أريد|اريد|عندي|علي أن|عليّ أن))\s+/;
  const told = /^\s*(?:ذكرني|ذكّرني|نبهني|نبّهني|فكرني)/.test(s); for (let i = 0; i < 2; i++) s = ` ${s.replace(lead, '')}`;
  // نسبياً من الآن
  const now = c.now ?? new Date().getHours() * 60 + new Date().getMinutes(), from = (m: number): void => { const x = now + m; d = add(base, Math.floor(x / 1440)); at = hhmm(x); };
  cut(`بعد (نصف ساعة|نص ساعة|ربع ساعة|ساعتين|ساعة|(${NW}) (?:دقيقة|دقائق|دقايق|ساعات|ساعة))`, m => { const x = m[1], n = m[2] ? word(m[2]) || 0 : 0; from(x === 'ساعتين' ? 120 : x === 'ساعة' ? 60 : /^نص/.test(x) ? 30 : /^ربع/.test(x) ? 15 : /ساع/.test(x) ? n * 60 : n); });
  if (!at) cut(`بعد (يومين|أسبوعين|اسبوعين|أسبوع|اسبوع|شهر|(${NW}) (?:أيام|ايام|يوم|أسابيع|اسابيع))`, m => { const x = m[1], n = m[2] ? word(m[2]) || 1 : 1; d = x === 'يومين' ? add(base, 2) : /سبوعين/.test(x) ? add(base, 14) : /^.?سبوع$/.test(x) ? add(base, 7) : x === 'شهر' ? addMonths(base, 1) : /سابيع/.test(x) ? add(base, 7 * n) : add(base, n); });
  if (!at && c.pray) cut('(بعد|قبل|عند|وقت) (?:صلاة |أذان |اذان )?(الفجر|الظهر|العصر|المغرب|العشاء)', m => { const k = PR.find(x => x[0] === m[2])![1], t = c.pray![k]; if (t === undefined) return false; at = hhmm(Math.round((t + (m[1] === 'بعد' ? 20 : m[1] === 'قبل' ? -30 : 0)) / 5) * 5); });
  if (!at) cut('قبل النوم', () => { at = hhmm((c.bed ?? 1380) - 30); });
  cut('كل يوم|يومياً|يوميا', () => { rep = 'd'; }); if (!rep) cut('كل أسبوع|كل اسبوع|أسبوعياً|اسبوعيا', () => { rep = 'w'; }); if (!rep) cut('كل شهر|شهرياً|شهريا', () => { rep = 'm'; });
  if (!rep) { const m = s.match(new RegExp(`${W}كل (?=(?:يوم )?(?:الأحد|الاحد|أحد|احد|الإثنين|الاثنين|اثنين|إثنين|الثلاثاء|ثلاثاء|الأربعاء|الاربعاء|أربعاء|اربعاء|الخميس|خميس|الجمعة|جمعة|السبت|سبت)${Z})`)); if (m) { rep = 'w'; s = s.replace(m[0], '').replace(/(?<=\s)(أحد|احد|إثنين|اثنين|ثلاثاء|أربعاء|اربعاء|خميس|جمعة|سبت)(?=\s|$)/, 'ال$1'); } }
  s = s.replace(/\s(?:في|على|عند) (?=الساعة|تمام|يوم|غد|اليوم|بكرة|باچر|الأحد|الاحد|الإثنين|الاثنين|الثلاثاء|الأربعاء|الاربعاء|الخميس|الجمعة|السبت)/g, ' ').replace(/\sتمام (?=الساعة)/g, ' ').replace(/\s(مهمة جداً|مهم جداً|ضروري جداً|بأهمية عالية)(?=\s|$)/, ' عاجل');
  const sp = spoken(s), p = parseTask(sp, base); p.d = parseTask(sp.replace(/(?:من|from) .{1,14}(?:إلى|الى|حتى|to) (?:الساعة )?\d{1,2}(?::\d{2})?(?: ?[صم])?/g, ' ').replace(/الساعة \d{1,2}:\d{2}(?: [صم])?/g, ' '), base).d; if (p.d) d = d && at && !p.at ? d : p.d; if (p.at && !at) at = p.at; if (rep && !d) d = base; if (at && !d) d = c.now !== undefined && +at.slice(0, 2) * 60 + +at.slice(3) <= now && base === (c.base || today()) ? add(base, 1) : base;
  if (at && !p.d && !rep && d === base && +at.slice(0, 2) * 60 + +at.slice(3) <= now) d = add(base, 1);
  if (rep === 'w' && p.d === undefined && !d) d = base; if (told && at && rem === undefined) rem = 0;
  let t = p.t.replace(/^(?:أن|ان|ب|في|على|و|موعد مع)\s+/, m => (m.startsWith('موعد') ? m : '')).replace(/\s(?:في|على|عند|و|يوم|الساعة)$/, '').trim(); if (told) t = t.replace(/^ب(?=ال|\S{4})/, '');
  return { t: t || raw.trim(), d, at, ...(p.to && at === p.at ? { to: p.to } : {}), ...(p.u ? { u: p.u } : {}), p: p.p, ...(note ? { note } : {}), ...(sub?.length ? { sub } : {}), ...(rem !== undefined && at ? { rem } : {}), ...(rep ? { rep } : {}) };
}
const UNIT = 'أكواب|اكواب|كوب|كاسات|صفحات|صفحة|دقيقة|دقائق|دقايق|ساعات|ساعة|خطوة|خطوات|كم|كيلومتر|كيلو|مرات|مرة|لتر|كتب|كتاب|كتابا|كتاباً|سورة|أيام|يوم';
export const unitOf = (u: string): string => (/^[أا]?كواب$|كاس/.test(u) || u === 'كوب' ? 'كوب' : /صفح/.test(u) ? 'صفحة' : /دق/.test(u) ? 'دقيقة' : /ساع/.test(u) ? 'ساعة' : /خطو/.test(u) ? 'خطوة' : /كيلو|كم/.test(u) ? 'كم' : /مر/.test(u) ? 'مرة' : /كت/.test(u) ? 'كتاب' : /يوم|أيام/.test(u) ? 'يوم' : u);
export function understand(raw: string, c: Ctx = {}): Intent {
  const s = digits(raw).replace(/\s+/g, ' ').trim(), n = norm(s), q = /[؟?]\s*$/.test(s) || /^(?:و?(?:ماذا|ما|شنو|شكو|ايش|إيش|وش|متى|متي|كم|كيف|هل|أين|اين|وين|شلون|اعرض|أرني|ارني|قل لي|what|when|how))(?:\s|$)/i.test(s), day = (): string | undefined => parseTask(s.replace(/[؟?]/g, ' '), c.base || today()).d;
  if (!n) return { k: 'none' };
  if (/^(?:مساعده|ساعدني|help|ماذا تستطيع|ماذا تفعل|شنو تسوي|كيف استخدمك|كيف استعملك)/.test(n)) return { k: 'ask', a: 'help' };
  if (/(?:رتب|نظم|خطط|جدول)(?: لي)? (?:يوم|ليوم|مهام)|plan my day/.test(n)) return { k: 'ask', a: 'plan', d: day() };
  if (q || /^(?:مهامي|عاداتي|اهدافي|جدولي|يومي|صلاه|مواقيت|انجازي|نسبتي|سلسلتي|مشترياتي|اشتراكاتي)/.test(n)) {
    const p = prayerIn(s); if (/صلا|اذان|موقيت|مواقيت/.test(n) || (p && /متي/.test(n))) return { k: 'ask', a: 'pray', p, d: day() };
    if (/سلسل/.test(n)) return { k: 'ask', a: 'streak' }; if (/هدف|اهداف/.test(n)) return { k: 'ask', a: 'goals' }; if (/اشتراك|يتجدد|تجديد/.test(n)) return { k: 'ask', a: 'subs' }; if (/اشتري|مشتريات|تسوق|شراء/.test(n)) return { k: 'ask', a: 'buy' };
    if (/متاخر|فات|فاتني/.test(n)) return { k: 'ask', a: 'late' }; if (/انجز|انجاز|نسب|تقدم|اداء/.test(n)) return { k: 'ask', a: 'score' }; if (/بقي|باقي|تبقي|متبقي/.test(n)) return { k: 'ask', a: 'left' }; if (/عند|مهام|جدول|يوم|غد|عليّ|علي|مواعيد|موعد|today|tomorrow/.test(n)) return { k: 'ask', a: 'day', d: day() }; if (q) return { k: 'none' };
  }
  let m = s.match(/^(?:صليت|صلّيت|أديت صلاة)\s+(.+)$/); if (m) { const p = prayerIn(m[1]); if (p) return { k: 'pray', p }; }
  if ((m = s.match(/^(?:أجل|اجل|أجّل|اجّل|أخر|اخر|أخّر|انقل|حوّل|حول)\s+(?:مهمة |مهمه |موعد )?(.+?)\s+(?:إلى|الى|لـ|ل)\s?(.+)$/))) { const x = parseTask(spoken(`x ${m[2].replace(/^(?:يوم|ال?ى)\s/, '')}`), c.base || today()), y = m[2].startsWith('غد') ? add(c.base || today(), 1) : x.d; if (y || x.at) return { k: 'move', q: m[1], d: y, at: x.at }; }
  if ((m = s.match(/^(?:أضف|اضف|ضيف|ضف|سجل|أريد|اريد|أنشئ)?\s?(?:لي )?عادة(?: جديدة)?(?: (?:اسمها|باسم))?\s+(.+)$/))) {
    let t = ` ${m[1]} `, goal = 1, unit: string | undefined, days: number | undefined, range: 'am' | 'noon' | 'pm' | undefined; t = t.replace(new RegExp(`\\s(${NW})\\s(?:مرات|مرة|أيام|ايام)\\s(?:في الأسبوع|في الاسبوع|بالأسبوع|بالاسبوع|كل أسبوع|كل اسبوع|أسبوعياً|اسبوعيا)(?=\\s)`), (_, x: string) => { days = Math.min(7, Math.max(1, word(x) || 1)); return ' '; }).replace(/\s(?:كل يوم|يومياً|يوميا|في اليوم|باليوم)(?=\s)/g, ' ').replace(new RegExp(`\\s(${NW})\\s(${UNIT})(?=\\s)`), (_, x: string, u: string) => { goal = word(x) || 1; unit = unitOf(u); return ' '; }).replace(/\s(صباحاً|صباحا|الصبح|في الصباح)(?=\s)/, () => { range = 'am'; return ' '; }).replace(/\s(مساءً|مساء|في المساء|بالليل|ليلاً|ليلا)(?=\s)/, () => { range = 'pm'; return ' '; }).replace(/\s(ظهراً|ظهرا|بعد الظهر|العصر)(?=\s)/, () => { range = 'noon'; return ' '; });
    return { k: 'habit', t: t.trim().replace(/^(?:أن|ان)\s/, ''), goal, unit, days: days === 7 ? undefined : days, range }; }
  if ((m = s.match(/^(?:أضف|اضف|ضيف|سجل|أريد|اريد)?\s?(?:لي )?هدف(?:اً|ا)?(?: (?:جديد|جديداً|السنة|سنوي|سنوياً|هذه السنة|لهذه السنة))*[:،]?\s+(.+)$/))) { const x = m[1].match(new RegExp(`(?:^|\\s)(${NW})\\s(${UNIT})`)); return { k: 'goal', t: m[1], val: x ? word(x[1]) : undefined, unit: x ? unitOf(x[2]) : undefined }; }
  if ((m = s.match(/^(?:و?(?:أريد أن |اريد ان |لازم |ذكرني |ذكّرني )?(?:أن )?(?:اشتر|اشتري|أشتري|نشتري|شراء)|(?:أضف|اضف|ضيف|حط)\s(.+?)\s(?:إلى|الى|في|ل|على)\s?(?:قائمة )?(?:ال|ل)?(?:مشتريات|تسوق|التسوق|المشتريات|لمشتريات|لتسوق))(?:\s+(.+))?$/)) && !/الساعة|غداً|غدا|بكرة/.test(s)) { const xs = (m[1] || m[2] || '').split(/\s*[،,]\s*|\s+و\s?(?=\S{2})/).map(x => x.trim()).filter(Boolean); if (xs.length) return { k: 'buy', xs: xs.map(x => x.replace(new RegExp(`^(${NK})\\s`), (_, y: string) => `${NUMS[y]} `)) }; }
  if ((m = s.match(/^(?:لقد |قد )?(?:خلصت|خلّصت|أنجزت|انجزت|أكملت|اكملت|كملت|كمّلت|أنهيت|انهيت|انتهيت من|سويت|عملت|تم|تمت|شربت|قرأت|قريت|مشيت|جريت|ركضت|تمرنت|درست|حفظت|نظفت|تصدقت|done)(?:\s+(.+))?$/i))) {
    const v = s.split(' ')[0], root: Record<string, string> = { شربت: 'شرب', قرأت: 'قراءة', قريت: 'قراءة', مشيت: 'المشي', جريت: 'الجري', ركضت: 'الجري', تمرنت: 'تمرين', درست: 'دراسة', حفظت: 'حفظ', نظفت: 'تنظيف', تصدقت: 'صدقة' }; let t = ` ${m[1] || ''} `, k: number | undefined; t = t.replace(new RegExp(`\\s(${NW}|كوبين|صفحتين|ساعتين|كوب|ساعة|نصف ساعة)(?:\\s(?:${UNIT}))?(?=\\s)`), (_, x: string) => { k = /ين$/.test(x) && !NUMS[x] ? 2 : x === 'نصف ساعة' ? 30 : word(x) ?? 1; return ' '; }).replace(/\s(?:من|مهمة|عادة)(?=\s)/g, ' ');
    return { k: 'log', q: `${root[v] || ''} ${t}`.replace(/\s+/g, ' ').trim(), n: k }; }
  const sure = /^\s*(?:أضف|اضف|ضيف|ضف|سجل|سجّل|ذكرني|ذكّرني|نبهني|نبّهني|فكرني|مهمة|مهمه|عندي|لازم|حط|اكتب|add|remind)/i.test(s), x = taskFrom(s, c); if (x.t.length < 2) return { k: 'none' };
  return { k: 'task', x, sure: sure || !!x.d || !!x.at };
}
/** «أضف كذا، وأيضاً ذكرني بكذا»: أكثر من طلب في جملة */
export const split = (raw: string): string[] => raw.split(/\n|\s+(?:وأيضاً|وأيضا|وايضا|وكمان|وبعدين أضف|ثم أضف|ثم ذكرني)\s+/).map((x, i) => (i && !/^(?:أضف|ذكرني|اشتر)/.test(x) ? x : x)).map(x => x.trim()).filter(Boolean).slice(0, 6);
export { parseBuy, dow };
