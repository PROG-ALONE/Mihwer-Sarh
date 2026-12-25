/** مواقيت الصلاة وضوء اليوم. الحساب محلي بمكتبة adhan، ولا يُرسل الموقع إلى أحد. */
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import type { Pref } from './model.ts';
import { fromMins, L, mins, toDate } from './util.ts';
export const CITIES: Array<[string, string, number, number]> = [
  ['بغداد', 'Baghdad', 33.3152, 44.3661], ['البصرة', 'Basra', 30.5085, 47.7804], ['الموصل', 'Mosul', 36.34, 43.13], ['أربيل', 'Erbil', 36.1911, 44.0092], ['كركوك', 'Kirkuk', 35.4681, 44.3922], ['السليمانية', 'Sulaymaniyah', 35.5613, 45.4305], ['دهوك', 'Duhok', 36.8669, 42.9503],
  ['الرمادي', 'Ramadi', 33.4258, 43.2994], ['الفلوجة', 'Fallujah', 33.35, 43.7833], ['تكريت', 'Tikrit', 34.6071, 43.6782], ['سامراء', 'Samarra', 34.1959, 43.8857], ['بعقوبة', 'Baqubah', 33.75, 44.6333], ['النجف', 'Najaf', 32.0, 44.33], ['كربلاء', 'Karbala', 32.6149, 44.0245], ['الحلة', 'Hillah', 32.4637, 44.42], ['الديوانية', 'Diwaniyah', 31.99, 44.93], ['الكوت', 'Kut', 32.5128, 45.8182], ['العمارة', 'Amarah', 31.8356, 47.1448], ['الناصرية', 'Nasiriyah', 31.0439, 46.2575], ['السماوة', 'Samawah', 31.3097, 45.2803],
  ['مكة المكرمة', 'Makkah', 21.3891, 39.8579], ['المدينة المنورة', 'Madinah', 24.5247, 39.5692], ['الرياض', 'Riyadh', 24.7136, 46.6753], ['الكويت', 'Kuwait City', 29.3759, 47.9774], ['دبي', 'Dubai', 25.2048, 55.2708], ['الدوحة', 'Doha', 25.2854, 51.531], ['عمّان', 'Amman', 31.9539, 35.9106], ['دمشق', 'Damascus', 33.5138, 36.2765], ['بيروت', 'Beirut', 33.8938, 35.5018], ['القاهرة', 'Cairo', 30.0444, 31.2357], ['إسطنبول', 'Istanbul', 41.0082, 28.9784],
];
export const METHODS: Array<[string, string, string]> = [['MuslimWorldLeague', 'رابطة العالم الإسلامي', 'Muslim World League'], ['UmmAlQura', 'أم القرى', 'Umm al-Qura'], ['Egyptian', 'الهيئة المصرية', 'Egyptian Authority'], ['Karachi', 'جامعة كراتشي', 'Karachi'], ['Kuwait', 'الكويت', 'Kuwait'], ['Dubai', 'دبي', 'Dubai'], ['Turkey', 'تركيا', 'Turkey'], ['Tehran', 'جامعة طهران', 'Tehran']];
export const PRAYERS = ['f', 'd', 'a', 'm', 'i'] as const;
export type P5 = (typeof PRAYERS)[number];
export const pname = (k: string, friday = false): string => (k === 'd' && friday ? L('الجمعة', 'Jumuah') : { f: L('الفجر', 'Fajr'), d: L('الظهر', 'Dhuhr'), a: L('العصر', 'Asr'), m: L('المغرب', 'Maghrib'), i: L('العشاء', 'Isha') }[k as P5]);
export interface Sun { f: number; rise: number; d: number; a: number; m: number; i: number }
const M = CalculationMethod as unknown as Record<string, () => ReturnType<typeof CalculationMethod.Other>>;
/** بالدقائق من منتصف الليل بتوقيت الجهاز. العشاء قد يتجاوز منتصف الليل صيفاً في الشمال فيزيد على 1440. */
export function sun(p: Pref, date: string): Sun {
  const q = (M[p.method || 'MuslimWorldLeague'] || M.MuslimWorldLeague)(); q.madhab = p.asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  const t = new PrayerTimes(new Coordinates(p.lat ?? 33.3152, p.lng ?? 44.3661), toDate(date), q), base = toDate(date, '00:00').getTime();
  const m = (d: Date, k?: string): number => { const n = Math.round((d.getTime() - base) / 6e4) + (k ? p.adj?.[k] || 0 : 0); return Number.isFinite(n) ? n : NaN; };
  const s = { f: m(t.fajr, 'f'), rise: m(t.sunrise), d: m(t.dhuhr, 'd'), a: m(t.asr, 'a'), m: m(t.maghrib, 'm'), i: m(t.isha, 'i') };
  return Object.values(s).every(Number.isFinite) ? s : { f: 300, rise: 390, d: 725, a: 920, m: 1080, i: 1170 };
}
export type Phase = 'night' | 'dawn' | 'day' | 'gold' | 'dusk';
export function phase(s: Sun, now: number): Phase {
  return now < s.f ? 'night' : now < s.rise + 45 ? 'dawn' : now < s.m - 80 ? 'day' : now < s.m + 8 ? 'gold' : now < s.i ? 'dusk' : 'night';
}
/** موضع الشمس أو القمر في السماء: x من 0 (شروق) إلى 1 (غروب)، y ارتفاع 0..1 */
export function orb(s: Sun, now: number): { moon: boolean; x: number; y: number } {
  const day = now >= s.rise && now <= s.m, a = day ? (now - s.rise) / (s.m - s.rise) : ((now - s.m + 1440) % 1440) / (1440 - (s.m - s.rise));
  return { moon: !day, x: a, y: Math.sin(Math.PI * a) };
}
/** عمر القمر من 0 إلى 1 (محاق، بدر عند 0.5) */
export const moonAge = (d: Date): number => { const x = (d.getTime() - Date.UTC(2000, 0, 6, 18, 14)) / 864e5 / 29.530588853; return x - Math.floor(x); };
export function hello(s: Sun, now: number): string { return now < s.f ? L('ليلة هادئة', 'Quiet night') : now < s.d ? L('صباح الخير', 'Good morning') : now < s.m ? L('طاب يومك', 'Good afternoon') : L('مساء الخير', 'Good evening'); }
export const clock = (n: number): string => fromMins(n);
export { mins };
