/** ربط الحساب بصَرح: صفحة صَرح تفتح هذه النافذة وتمرر جلستها، وقاعدة نيسب تسأل خادم صَرح عن الترخيص بنفسها. الجلسة لا تُحفظ هنا. */
import { rpc } from './cloud.ts';
import { L } from './util.ts';
import { $, ic, sheet } from './ui.ts';
const FROM = ['https://sarh-site.vercel.app', ...(location.hostname === '127.0.0.1' ? ['http://127.0.0.1:4190'] : [])];
export const SARH = FROM[0] + '/account.html';
let token = '', from = '', wake: () => void = () => {};
const mode = (): boolean => { try { return sessionStorage.getItem('mh_sarh') === '1'; } catch { return false; } };
if (location.pathname === '/sarh-link.html') { try { sessionStorage.setItem('mh_sarh', '1'); } catch { /* */ } history.replaceState(null, '', '/' + location.search); }
addEventListener('message', e => { if (!mode() || !FROM.includes(e.origin) || !window.opener || e.source !== window.opener) return; const d = e.data as { type?: string; token?: unknown }; if (d?.type !== 'sarh:session' || typeof d.token !== 'string' || d.token.length > 8192) return; token = d.token; from = e.origin; wake(); });
const WHY: Record<string, string> = { session: L('انتهت جلسة صَرح. ارجع إلى صفحة حسابك هناك وأعد المحاولة.', 'Your Sarh session ended. Go back and try again.'), other: L('حسابك في نيسب مربوط بحساب آخر في صَرح.', 'This account is linked to another Sarh account.'), taken: L('حساب صَرح هذا مربوط بحساب آخر في نيسب.', 'That Sarh account is linked elsewhere.'), wait: L('محاولات كثيرة. حاول بعد ساعة.', 'Too many tries. Wait an hour.'), net: L('تعذّر الوصول إلى صَرح الآن. حاول بعد قليل.', 'Could not reach Sarh. Try soon.'), stopped: L('الحساب موقوف.', 'Account paused.') };
/** يعود true إن كانت النافذة مفتوحة للربط */
export function sarhLink(done: () => void): boolean {
  if (!mode()) return false; const body = (): string => `<p>${token ? L('سيتحقق نيسب من ترخيصك في صَرح ويفعّل حسابك هنا. لا تنتقل كلمة مرور ولا بيانات يومك.', 'Naysab will check your Sarh licence and activate this account. No password or personal data moves.') : L('بانتظار صفحة صَرح…', 'Waiting for Sarh…')}</p><button type="button" class="btn" data-a="ok" ${token ? '' : 'disabled'}>${L('ربط الحسابين', 'Link accounts')}</button>${token ? '' : `<p class="mut">${L('إن طال الانتظار فأغلق هذه النافذة، وافتح الربط من صفحة حسابك في صَرح.', 'If this takes long, close it and start again from Sarh.')}</p>`}<p class="err" role="alert"></p>`;
  const s = sheet({ title: L('ربط حسابك في صَرح', 'Link your Sarh account'), html: body(), closed: () => { wake = () => {}; try { sessionStorage.removeItem('mh_sarh'); } catch { /* */ } }, on: async (a, b) => { if (a === 'end') { s.close(); if (window.opener) window.close(); return; } (b as HTMLButtonElement).disabled = true; let r: { ok: boolean; why?: string; licence?: string; write?: boolean }; try { r = await rpc('mh_sarh_link', { p_token: token }); } catch { r = { ok: false, why: 'net' }; } token = '';
    if (!r.ok) { $('.err', s.el)!.textContent = WHY[r.why || 'net'] || WHY.net; return; } (window.opener as Window | null)?.postMessage({ type: 'mihwer:linked', licence: r.licence }, from); done(); wake = () => {};
    s.render(`<p class="cen">${ic('check')}</p><p><b>${r.licence === 'lifetime' ? L('ارتبط الحسابان، ونيسب مفعّل لك دائماً.', 'Linked. Naysab is yours for life.') : L('ارتبط الحسابان. لا يوجد ترخيص لنيسب في صَرح بعد، وعند شرائه أعد الربط ليُفعّل.', 'Linked. No Naysab licence at Sarh yet; link again after buying.')}</b></p><button type="button" class="btn" data-a="end">${L('تم', 'Done')}</button>`); } });
  let was = !!token; wake = () => { if (!was && token) { was = true; s.render(body()); } }; return true;
}
