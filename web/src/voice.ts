/** التعرف على الكلام من المتصفح نفسه. محور لا يستلم الصوت ولا يحفظه. */
import { getLang, L } from './util.ts';
interface SR extends EventTarget { lang: string; interimResults: boolean; continuous: boolean; maxAlternatives: number; start(): void; stop(): void; abort(): void; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onerror: ((e: { error: string }) => void) | null; onend: (() => void) | null }
const Rec = (): (new () => SR) | undefined => (window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR }).SpeechRecognition || (window as unknown as { webkitSpeechRecognition?: new () => SR }).webkitSpeechRecognition;
export const canListen = (): boolean => !!Rec();
export interface Ear { stop: () => void; cancel: () => void }
export function listen(o: { live: (t: string) => void; done: (t: string) => void; fail: (why: string) => void }): Ear | null {
  const R = Rec(); if (!R) { o.fail(L('متصفحك لا يحوّل الصوت إلى نص. اضغط ميكروفون لوحة المفاتيح وتكلم، وسأفهم المكتوب.', 'This browser cannot turn speech into text. Use the keyboard microphone instead.')); return null; }
  const r = new R(); let text = '', live = '', dead = false, idle = 0; const quiet = (ms: number): void => { clearTimeout(idle); idle = window.setTimeout(() => { try { r.stop(); } catch { /* */ } }, ms); };
  r.lang = getLang() === 'ar' ? 'ar-IQ' : 'en-US'; r.interimResults = true; r.continuous = true; r.maxAlternatives = 1;
  r.onresult = e => { text = ''; live = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) text += ' ' + x[0].transcript; else live += ' ' + x[0].transcript; } o.live((text + live).replace(/\s+/g, ' ').trim()); quiet(2200); };
  r.onerror = e => { if (dead || e.error === 'aborted') return; dead = true; clearTimeout(idle); o.fail(e.error === 'not-allowed' || e.error === 'service-not-allowed' ? L('الميكروفون غير مسموح. فعّله لمحور من إعدادات المتصفح، أو اكتب.', 'Microphone is blocked. Allow it in the browser settings, or type.') : e.error === 'no-speech' ? L('لم أسمع شيئاً. حاول ثانية.', 'I heard nothing. Try again.') : e.error === 'network' ? L('تحويل الصوت يحتاج إلى إنترنت.', 'Speech needs a connection.') : L('تعذّر سماعك. حاول ثانية أو اكتب.', 'Could not hear you. Try again or type.')); };
  r.onend = () => { clearTimeout(idle); if (dead) return; dead = true; const t = (text + live).replace(/\s+/g, ' ').trim(); if (t) o.done(t); else o.fail(L('لم أسمع شيئاً. حاول ثانية.', 'I heard nothing. Try again.')); };
  try { r.start(); quiet(8000); } catch { o.fail(L('تعذّر فتح الميكروفون.', 'Could not open the microphone.')); return null; }
  return { stop: () => { try { r.stop(); } catch { /* */ } }, cancel: () => { dead = true; clearTimeout(idle); try { r.abort(); } catch { /* */ } } };
}
