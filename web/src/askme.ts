/** أسئلة تنتظر جواباً: الوضوء، ثم الصلاة، ثم الأذكار. اللوحة لا تُغلق إلا بجواب، ولو كان «ذكّرني بعد قليل». */
import { canWrite, isDemo, pref } from './store.ts';
import { deenOn, sunOf } from './day.ts';
import { prayed } from './rise.ts';
import { pname, PRAYERS } from './sky.ts';
import { deenMark, deenOpen, dname } from './deen.ts';
import { answer, jumuaToday, pray, prayTap } from './worship.ts';
import { L, mins, t12, fromMins, today } from './util.ts';
import { $, ic, sheet, sheetOpen, type Sheet } from './ui.ts';
import { play } from './sound.ts';
export type Q = { k: 'wudu' | 'pray'; p: string } | { k: 'dhk'; p: 'am' | 'pm' | 'sl' };
const nowM = (): number => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
/** تأجيل على هذا الجهاز وحده: مفتاح السؤال ووقت عودته */
const snoozes = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem('mh_zz') || '{}') as Record<string, number>; } catch { return {}; } };
const keyOf = (q: Q): string => `${today()}:${q.k}:${q.p}`;
const snooze = (q: Q, min: number): void => { const t = today(), z = Object.fromEntries(Object.entries(snoozes()).filter(([k]) => k.startsWith(t))); z[keyOf(q)] = Date.now() + min * 6e4; try { localStorage.setItem('mh_zz', JSON.stringify(z)); } catch { /* */ } };
export const unsnooze = (): void => { try { localStorage.removeItem('mh_zz'); } catch { /* */ } };
/** السؤال الأول المستحق الآن. all: يتجاهل التأجيل، لأنه جاء من إشعار */
export function nextQ(all = false): Q | null {
  const p = pref(); if (p.pray === false) return null; const t = today(), x = prayed(t), s = sunOf(t), m = nowM(), z = snoozes(), free = (q: Q): boolean => all || (z[keyOf(q)] || 0) <= Date.now(), ends = [s.rise, s.a, s.m, s.i, 1440], out: Q[] = [];
  if (!x.ex) { const i = PRAYERS.findIndex((k, j) => m >= s[k] && m < ends[j]), k = PRAYERS[i]; if (k && !x[k]) { if (p.wudu !== false && !x['w' + k]) out.push({ k: 'wudu', p: k }); else out.push({ k: 'pray', p: k }); } }
  if (p.dhkRem !== false) { const b = mins(p.bed || '23:00'), bm = (b < 720 ? b + 1440 : b) - 15; if (deenOn('am') && !x.am && m >= s.f + 20 && m < s.d) out.push({ k: 'dhk', p: 'am' }); if (deenOn('pm') && !x.pm && m >= s.a + 25 && m < s.i) out.push({ k: 'dhk', p: 'pm' }); if (deenOn('sl') && !x.sl && (m >= bm && m < 1440)) out.push({ k: 'dhk', p: 'sl' }); }
  return out.find(free) || null;
}
let cur: Sheet | null = null;
const B = (a: string, t: string, cls = '', i = ''): string => `<button type="button" class="btn ${cls}" data-a="${a}">${i ? ic(i) + ' ' : ''}${t}</button>`;
export function askNow(all = false): boolean {
  if (isDemo() || !canWrite() || sheetOpen()) return false; const q = nextQ(all); if (!q) return false; const t = today(), name = q.k === 'dhk' ? dname(q.p) : pname(q.p, jumuaToday()), at = q.k === 'dhk' ? '' : t12(fromMins(sunOf(t)[q.p as 'f']));
  const [title, line, icon, btns] = q.k === 'wudu' ? [L('هل أنت على وضوء؟', 'Do you have wudu?'), L(`دخل وقت ${name}، ${at}`, `${name} time, ${at}`), 'drop', B('w1', L('توضأت الآن', 'I just made it'), 'blu', 'drop') + B('w2', L('نعم، على وضوء', 'Yes, I have it'), 'blu2') + B('go', L('سأتوضأ الآن، اسألني بعد 5 دقائق', 'Going now, ask me in 5 minutes'), 'ghost')]
    : q.k === 'pray' ? [L(`هل صليت ${name}؟`, `Did you pray ${name}?`), L(`وقتها منذ ${at}`, `Since ${at}`), 'mosque', B('p1', L('نعم، صليت', 'Yes, I prayed'), 'grn', 'check') + B('p0', L('ليس بعد، اسألني بعد ربع ساعة', 'Not yet, ask in 15 minutes'), 'ghost') + (pref().who?.g === 'f' ? B('ex', L('عندي عذر اليوم', 'Excused today'), 'ghost') : '')]
    : [L(`هل قرأت ${name}؟`, `Did you read ${name}?`), L('دقائق قليلة تحفظ يومك', 'It takes a few minutes'), q.p === 'am' ? 'sun' : q.p === 'pm' ? 'dusk' : 'moon', B('d1', L('نعم، قرأتها', 'Yes, I read them'), 'grn', 'check') + B('do', L('أقرؤها الآن', 'Read them now'), 'blu2') + B('d0', L('اسألني بعد نصف ساعة', 'Ask in 30 minutes'), 'ghost')];
  const s = (cur = sheet({ title, cls: `must m-${q.k}`, html: `<div class="mq"><i>${ic(icon)}</i><p>${line}</p>${btns}</div>`, closed: () => { cur = null; }, on: a => {
    s.close(); if (a === 'w1' || a === 'w2') { answer(q.p, a === 'w1' ? 1 : 2); snooze({ k: 'pray', p: q.p }, 12); } else if (a === 'go') snooze(q, 5); else if (a === 'p1') prayTap(t, q.p); else if (a === 'p0') snooze(q, 15); else if (a === 'ex') answer('ex', 1); else if (a === 'd1') deenMark(t, q.p, true); else if (a === 'do') { snooze(q, 20); deenOpen(q.p, t); return; } else snooze(q, 30);
    setTimeout(() => askNow(), 900); } }));
  s.el.querySelectorAll('[data-x]').forEach(e => e.removeAttribute('data-x')); $('header .rb', s.el)?.remove(); play('open'); return true;
}
export const asking = (): boolean => !!cur;
/** زر داخل الإشعار نفسه: #do=w1:2026-12-26:a */
export function doHash(): boolean {
  const m = location.hash.match(/^#do=(w1|w2|p1|d1):(\d{4}-\d\d-\d\d):(f|d|a|m|i|am|pm|sl)$/); if (!m) { if (location.hash === '#ask') { history.replaceState(null, '', '/'); unsnooze(); return askNow(true); } return false; } history.replaceState(null, '', '/'); if (isDemo() || !canWrite() || m[2] !== today()) return false;
  if (m[1] === 'd1' && m[3].length === 2) deenMark(m[2], m[3], true); else if (m[3].length === 1) { if (m[1] === 'p1') { if (!prayed(m[2])[m[3]]) pray(m[2], m[3]); } else if (!prayed(m[2])['w' + m[3]]) answer(m[3], m[1] === 'w1' ? 1 : 2); } return true;
}
