/** دليل محور: فيديو حقيقي لمستخدم من أول فتح إلى يوم كامل. يفتح بلا تسجيل دخول. */
import { getLang, L } from './util.ts';
import { $, ic } from './ui.ts';
declare const __GUIDE__: boolean;
/** لا يظهر زر الدليل ما لم يكن الفيديو منشوراً */
export const hasGuide = __GUIDE__;
/** kind: الدليل كاملاً، أو طريقة الدخول وحدها */
export function guide(kind: 'guide' | 'login' = 'guide'): void {
  if ($('#guide')) return; const e = document.createElement('div'), back = document.activeElement as HTMLElement | null, l = getLang() === 'ar' ? 'ar' : 'en', was = document.body.classList.contains('lock'); e.id = 'guide'; e.setAttribute('role', 'dialog'); e.setAttribute('aria-modal', 'true'); e.setAttribute('aria-label', kind === 'login' ? L('كيف أدخل؟', 'How to sign in') : L('دليل محور', 'Mihwer guide')); e.tabIndex = -1;
  e.innerHTML = `<video src="/${kind}-${l}.mp4" poster="/${kind}-${l}.jpg" controls autoplay playsinline preload="metadata"></video><button type="button" class="sty-x" aria-label="${L('إغلاق', 'Close')}">${ic('x')}</button><p hidden>${L('تعذّر تشغيل الفيديو. تحقق من الإنترنت.', 'Could not play the video. Check your connection.')}</p>`; if (kind === 'login') e.insertAdjacentHTML('beforeend', `<ol class="how"><li>${L('اكتب بريدك واضغط «أرسل رمز الدخول»، أو تابع بحساب Google.', 'Type your email and send the code, or continue with Google.')}</li><li>${L('انسخ الرمز من رسالتك واكتبه هنا.', 'Copy the code from your inbox.')}</li><li>${L('تدخل بلا كلمة سر.', 'You are in, no password.')}</li></ol>`); document.body.append(e); document.body.classList.add('lock'); e.focus();
  const v = $<HTMLVideoElement>('video', e)!; v.volume = 0.8; v.onerror = () => { $('.how', e)?.classList.add('on'); $('p', e)!.hidden = false; }; const close = (): void => { v.pause(); e.remove(); if (!was) document.body.classList.remove('lock'); removeEventListener('keydown', key, true); back?.focus?.(); }, key = (k: KeyboardEvent): void => { if (k.key === 'Escape') { k.stopPropagation(); close(); } }; addEventListener('keydown', key, true); $('.sty-x', e)!.onclick = close;
}
