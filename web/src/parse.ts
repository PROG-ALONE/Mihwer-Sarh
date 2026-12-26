/** كتابة سريعة: «راجع الطبيب غداً 5 م» و«حليب 2 كغم». */
import { add, dow, today, addMonths } from './util.ts';
const AR = '٠١٢٣٤٥٦٧٨٩', B = '(?<=^|\\s)', E = '(?=\\s|$|[،,.])';
export const digits = (s: string): string => s.replace(/[٠-٩]/g, c => String(AR.indexOf(c)));
const DAYS: Array<[string, number]> = [['الأحد|الاحد|sunday', 0], ['الإثنين|الاثنين|الأثنين|monday', 1], ['الثلاثاء|tuesday', 2], ['الأربعاء|الاربعاء|wednesday', 3], ['الخميس|thursday', 4], ['الجمعة|friday', 5], ['السبت|saturday', 6]];
export function parseTask(raw: string, base = today()): { t: string; d?: string; at?: string; to?: string; u?: string; p: number } {
  let s = ` ${digits(raw)} `.replace(/\s+/g, ' '), d: string | undefined, at: string | undefined, to: string | undefined, u: string | undefined, p = 0;
  const cut = (re: string, f: (m: RegExpMatchArray) => void | boolean): void => { const m = s.match(new RegExp(B + '(?:' + re + ')' + E, 'i')); if (m && f(m) !== false) s = s.replace(m[0], ' '); };
  // «حتى الخميس»: تمتد المهمة أياماً
  for (const [re, n] of DAYS) { cut(`(?:حتى|لغاية|الى يوم|إلى يوم|until) (?:يوم )?(?:${re})`, () => { u = add(base, (n - dow(base) + 7) % 7 || 7); }); if (u) break; }
  cut('بعد غد|بعد غدا|بعد غداً', () => { d = add(base, 2); }); if (!d) cut('غداً|غدا|غدًا|باچر|باجر|بكرة|tomorrow', () => { d = add(base, 1); }); if (!d) cut('اليوم|الليلة|today', () => { d = base; });
  if (!d) for (const [re, n] of DAYS) { cut(`(?<!صلاة |خطبة |سورة |غسل )(?:يوم )?(?:${re})`, () => { d = add(base, (n - dow(base) + 7) % 7 || 7); }); if (d) break; }
  if (!d) cut('الأسبوع القادم|next week', () => { d = add(base, 7); }); if (!d) cut('الشهر القادم|next month', () => { d = addMonths(base, 1); });
  const H = (h: number, m: number, k = ''): string | undefined => { if (h > 23 || m > 59) return; if (/^(م|مساء|مساءً|عصراً|عصرا|ليلاً|ليلا|pm)/i.test(k) && h < 12) h += 12; if (/^(ص|صباح|فجر|am)/i.test(k) && h === 12) h = 0; if (!k && h >= 1 && h <= 6) h += 12; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`; };
  const K = '(مساءً|مساء|م|صباحاً|صباحا|ص|عصراً|عصرا|ليلاً|ليلا|فجراً|فجرا|pm|am)';
  // «من 4 إلى 6 م» و«لمدة ساعتين»
  cut(`(?:من|from) (?:الساعة )?(\\d{1,2})(?::(\\d{2}))? ?${K}? ?(?:إلى|الى|حتى|to|-) ?(?:الساعة )?(\\d{1,2})(?::(\\d{2}))?(?: ?${K})?`, m => { const b = H(+m[4], +(m[5] || 0), m[6]); if (!b) return false; let a = H(+m[1], +(m[2] || 0), m[3] || m[6]); if (!a) return false; if (!m[3] && a > b && +a.slice(0, 2) >= 12) a = `${String(+a.slice(0, 2) - 12).padStart(2, '0')}${a.slice(2)}`; at = a; to = b; });
  let len = 0; cut('(?:لمدة|مدة|for) (?:(ساعتين|ساعة ونصف|ساعة|نصف ساعة|ربع ساعة)|(\\d{1,3}) ?(دقيقة|دقائق|د|ساعات|ساعة|min|minutes|hours?))', m => { len = m[1] ? { ساعتين: 120, 'ساعة ونصف': 90, ساعة: 60, 'نصف ساعة': 30, 'ربع ساعة': 15 }[m[1]]! : +m[2] * (/^(ساع|h)/.test(m[3]) ? 60 : 1); });
  cut(`(?:الساعة |ساعة |at )?(\\d{1,2})[:.](\\d{2})(?: ?${K})?`, m => { at = H(+m[1], +m[2], m[3]); return !!at; }); if (!at) cut(`(?:الساعة |ساعة |at )?(\\d{1,2}) ?${K}`, m => { at = H(+m[1], 0, m[2]); return !!at; }); if (!at) cut('(?:الساعة|ساعة|at) (\\d{1,2})', m => { at = H(+m[1], 0); return !!at; });
  cut('!!!|عاجل|urgent', () => { p = 3; }); if (!p) cut('!!|مهم|ضروري|ضرورية|important', () => { p = 2; }); if (!p) cut('يمكن تأجيلها|غير مستعجل|low priority', () => { p = 1; });
  if (at && !to && len) { const x = +at.slice(0, 2) * 60 + +at.slice(3) + len; to = `${String(Math.floor(x / 60) % 24).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; } if ((at || u) && !d) d = base; if (u && u <= d!) u = undefined; const t = s.replace(/\s+/g, ' ').replace(/^[\s،,.]+|[\s،,.]+$/g, ''); return { t: t || raw.trim(), d, at, ...(to && to !== at ? { to } : {}), ...(u ? { u } : {}), p };
}
export const SECS: Array<[string, string, string, string, string]> = [['veg', '🥬', 'خضار وفواكه', 'Produce', 'طماط|بندور|خيار|بصل|ثوم|بطاط|تفاح|موز|برتقال|ليمون|خس|جزر|باذنجان|فلفل|رمان|عنب|تمر|بطيخ|رقي|نعناع|كرفس|فاكه|خضار|خضر'], ['food', '🥫', 'بقالة', 'Grocery', 'رز|تمن|سكر|شاي|قهوة|زيت|طحين|ملح|معكرون|عدس|حمص|فاصول|صلص|معجون|بهار|حليب|لبن|جبن|زبد|بيض|خبز|صمون|كيك|بسكت|ماء|عصير|عسل|شوكولا|زبادي|قيمر'], ['meat', '🥩', 'لحوم وأسماك', 'Meat & fish', 'لحم|دجاج|سمك|كباب|نقانق|تونة|روبيان'], ['clean', '🧼', 'منظفات', 'Cleaning', 'صابون|شامبو|مسحوق|كلينكس|مناديل|معقم|قاصر|سائل|منظف|اسفنج|معجون اسنان|معجون أسنان|فرشاة|محارم'], ['med', '💊', 'صيدلية', 'Pharmacy', 'دواء|حبوب|بندول|فيتامين|شراب سعال|ضماد|لاصق|قطرة|مرهم'], ['home', '🏠', 'البيت', 'Home', 'مصباح|لمبة|بطاري|كهرب|مفرش|كرسي|ستار|قدر|صحن|ملعق|شاحن|سلك'], ['wear', '👕', 'ملابس', 'Clothes', 'قميص|بنطال|بنطلون|حذاء|جورب|جاكيت|دشداش|فستان|ملابس'], ['other', '🛍️', 'أخرى', 'Other', '']];
export function parseBuy(raw: string): { t: string; q?: string; s: string } {
  const x = digits(raw).trim().replace(/\s+/g, ' '), U = 'كغم|كيلو|كغ|غم|غرام|لتر|علبة|علب|كيس|أكياس|حبة|حبات|قطعة|قطع|طبقة|باكيت|كارتون|kg|g|l', m = x.match(new RegExp(`^(\\d+(?:\\.\\d+)?)(?: ?(${U}))? (.+)$`, 'i')) || x.match(new RegExp(`^(.+?) (\\d+(?:\\.\\d+)?)(?: ?(${U}))?$`, 'i'));
  let t = x, q: string | undefined; if (m) { if (/^\d/.test(m[1])) { t = m[3]; q = [m[1], m[2]].filter(Boolean).join(' '); } else { t = m[1]; q = [m[2], m[3]].filter(Boolean).join(' '); } }
  // الأطول أولاً: «معجون أسنان» منظفات و«معجون» بقالة
  let best = '', s = 'other'; for (const c of SECS) for (const w of c[4].split('|')) if (w && w.length > best.length && ` ${t}`.includes(' ' + w)) { best = w; s = c[0]; } if (s === 'other') for (const c of SECS) for (const w of c[4].split('|')) if (w.length > 2 && w.length > best.length && t.includes('ال' + w)) { best = w; s = c[0]; }
  return { t, q, s };
}
