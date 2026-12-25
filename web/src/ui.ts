/** قطع الواجهة المشتركة: أيقونات، لوحة سفلية، تنبيه مع تراجع، لوحة أرقام، حلقة، وسحب الأشرطة. */
import { clamp, esc, getLang, L, num } from './util.ts';
const P: Record<string, string> = {
  mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5.500 11.500a6.500 6.500 0 0 0 13 0M12 18v3"/>', send: '<path d="M21 3 10 14M21 3l-6.500 18-4.500-7L3 9.500 21 3Z"/>', pair: '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>', smile: '<circle cx="12" cy="12" r="9"/><path d="M8.500 14.500c1.800 2.300 5.200 2.300 7 0M9 9.500v.5M15 9.500v.5"/>', road: '<path d="M8 21 10.5 3M16 21 13.5 3M12 6v2M12 11.500v2.500M12 17.500V20"/>', task: '<rect x="4" y="4" width="16" height="16" rx="5"/><path d="m8.500 12 2.500 2.500 4.500-5"/>', habit: '<path d="M12 21a7 7 0 0 0 7-7c0-5-4-6.500-5-11-3 1.500-4.500 4-4.300 6.500C8 9 7.500 8 7.300 7 5.800 9 5 11.500 5 14a7 7 0 0 0 7 7Z"/>',
  vision: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.200"/><path d="M12 3v6.800M19.800 16.500 13.900 13M4.200 16.500l5.900-3.500"/>', bell: '<path d="M6 10a6 6 0 1 1 12 0c0 5 2 6 2 7H4c0-1 2-2 2-7ZM10 20.500a2.200 2.200 0 0 0 4 0"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="m6 6 12 12M18 6 6 18"/>', check: '<path d="m5 12.500 4.500 4.500L19 7.500"/>', back: '<path d="m9 5 7 7-7 7"/>', fwd: '<path d="m15 5-7 7 7 7"/>', down: '<path d="m6 9 6 6 6-6"/>',
  play: '<path d="M8 5v14l11-7Z"/>', pause: '<path d="M8 5v14M16 5v14"/>', person: '<circle cx="12" cy="7.500" r="3.500"/><path d="M5 20c1-5 4-6.500 7-6.500s6 1.500 7 6.500"/>', gear: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>', edit: '<path d="M4 20h4L19 9l-4-4L4 16v4Z"/>', trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>', undo: '<path d="M8 5 4 9l4 4"/><path d="M4 9h9a6 6 0 0 1 0 12h-3"/>', skip: '<path d="m5 6 7 6-7 6V6ZM13 6l7 6-7 6V6Z"/>', memo: '<path d="M6 3h9l4 4v14H6V3ZM9 11h7M9 15h5"/>', stat: '<path d="M5 20v-7M12 20V5M19 20v-10"/>', flag: '<path d="M6 21V4h12l-3 4.500 3 4.500H6"/>', moon: '<path d="M20 14.500A8.500 8.500 0 0 1 9.500 4a8.500 8.500 0 1 0 10.500 10.500Z"/>', sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400"/>', cart: '<path d="M3 4h2.500l2 11h10l2-8H6.200"/><circle cx="9" cy="19" r="1.300"/><circle cx="16" cy="19" r="1.300"/>', renew: '<path d="M4 12a8 8 0 0 1 13.500-5.800L20 8.500M20 4v4.500h-4.500M20 12a8 8 0 0 1-13.500 5.800L4 15.500M4 20v-4.500h4.500"/>', pin: '<path d="M12 21c4-4.500 6.500-7.700 6.500-11a6.500 6.500 0 1 0-13 0c0 3.300 2.500 6.500 6.500 11Z"/><circle cx="12" cy="10" r="2.300"/>', order: '<path d="M5 8h14M5 12h14M5 16h14"/>', cal: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3v4M15 3v4"/>', out: '<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>', user: '<circle cx="12" cy="8" r="4"/><path d="M4.500 20.500c1-4 4-6 7.500-6s6.500 2 7.500 6"/>', down2: '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="3"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
};
export const ic = (n: string, c = ''): string => `<svg class="ic ${c}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[n] || ''}</svg>`;
export const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T | null => r.querySelector<T>(s);
export const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document): T[] => [...r.querySelectorAll<T>(s)];
export const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const ring = (v: number, size = 44, w = 5, inner = '', c = 'var(--ac)', cls = ''): string => { const r = (size - w) / 2, len = 2 * Math.PI * r, k = clamp(v, 0, 1); return `<span class="ring ${cls}" style="width:${size}px;height:${size}px"><svg viewBox="0 0 ${size} ${size}" aria-hidden="true"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="var(--rt, rgba(120,130,140,.22))" stroke-width="${w}"/>${k > 0 ? `<circle class="rv" cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-dasharray="${len}" stroke-dashoffset="${len * (1 - k)}" transform="rotate(-90 ${size / 2} ${size / 2})"/>` : ''}</svg><span>${inner}</span></span>`; };
export const sw = (a: string, on: boolean, label: string): string => `<button type="button" class="sw" role="switch" aria-checked="${on}" data-a="${a}" aria-label="${esc(label)}"><i></i></button>`;
export const chips = (a: string, xs: Array<[string, string]>, cur: string, cls = ''): string => `<div class="chips ${cls}" role="group">${xs.map(([k, t]) => `<button type="button" data-a="${a}" data-v="${esc(k)}" aria-pressed="${k === cur}">${t}</button>`).join('')}</div>`;

/* ---------- لوحات ---------- */
type Act = (a: string, el: HTMLElement, ev: Event) => void;
interface Sheet { el: HTMLElement; close: () => void; render: (h: string) => void }
const stack: Array<Sheet & { back: Element | null }> = [];
export const sheetOpen = (): boolean => stack.length > 0;
export const closeAll = (): void => { while (stack.length) stack[stack.length - 1].close(); };
export function sheet(o: { title: string; html: string; on?: Act; full?: boolean; cls?: string; color?: string; left?: string; closed?: () => void; input?: (e: Event) => void }): Sheet {
  const el = document.createElement('div'); el.className = `sh ${o.full ? 'full' : ''} ${o.cls || ''}`; if (o.color) el.style.setProperty('--c', o.color);
  el.innerHTML = `<div class="sh-bg" data-x></div><section role="dialog" aria-modal="true" aria-label="${esc(o.title.replace(/<[^>]+>/g, ''))}" tabindex="-1"><header><button type="button" class="rb" data-x aria-label="${L('إغلاق', 'Close')}">${ic('x')}</button><h2>${o.title}</h2><span class="sh-l">${o.left || ''}</span></header><div class="sh-b">${o.html}</div></section>`;
  document.body.append(el); const s = { el, back: document.activeElement, render: (h: string) => { const b = $('.sh-b', el)!, t = b.scrollTop; b.innerHTML = h; b.scrollTop = t; }, close: () => { const i = stack.indexOf(s); if (i < 0) return; stack.splice(i, 1); el.classList.remove('in'); if (!stack.length) document.body.classList.remove('lock'); setTimeout(() => el.remove(), calm() ? 0 : 260); if (s.back instanceof HTMLElement && s.back.isConnected) s.back.focus({ preventScroll: true }); o.closed?.(); } };
  stack.push(s); document.body.classList.add('lock');
  el.addEventListener('click', ev => { const t = ev.target as Element; if (t.closest('[data-x]')) return s.close(); const b = t.closest<HTMLElement>('[data-a]'); if (b) o.on?.(b.dataset.a!, b, ev); });
  if (o.input) { el.addEventListener('input', o.input); el.addEventListener('change', o.input); }
  // سحب المقبض للأسفل يغلق اللوحة
  const hd = $('header', el)!, box = $('section', el)!; let y0 = 0, dy = 0, on = false; if (!o.full) { hd.addEventListener('pointerdown', e => { if ((e.target as Element).closest('button')) return; on = true; y0 = e.clientY; dy = 0; hd.setPointerCapture(e.pointerId); }); hd.addEventListener('pointermove', e => { if (!on) return; dy = Math.max(0, e.clientY - y0); box.style.transform = `translateY(${dy}px)`; }); const up = (): void => { if (!on) return; on = false; box.style.transform = ''; if (dy > 90) s.close(); }; hd.addEventListener('pointerup', up); hd.addEventListener('pointercancel', up); }
  requestAnimationFrame(() => { el.classList.add('in'); box.focus({ preventScroll: true }); }); return s;
}
addEventListener('keydown', e => { const s = stack[stack.length - 1]; if (!s) return; if (e.key === 'Escape') { e.preventDefault(); s.close(); } if (e.key === 'Tab') { const f = $$<HTMLElement>('button:not([hidden]):not(:disabled),input,select,textarea,a[href]', s.el).filter(x => x.offsetParent); if (!f.length) return; const a = f[0], z = f[f.length - 1]; if (e.shiftKey && (document.activeElement === a || document.activeElement === $('section', s.el))) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } } });
/** سؤال تأكيد يعيد وعداً */
export const ask = (title: string, body: string, yes: string, bad = false): Promise<boolean> => new Promise(res => { let v = false; const s = sheet({ title, cls: 'ask', html: `<p>${body}</p><div class="row2"><button type="button" class="btn ghost" data-x>${L('إلغاء', 'Cancel')}</button><button type="button" class="btn ${bad ? 'bad' : ''}" data-a="yes">${yes}</button></div>`, on: () => { v = true; s.close(); }, closed: () => res(v) }); });
let tT = 0;
export function toast(text: string, undo?: () => void): void {
  let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; t.setAttribute('role', 'status'); document.body.append(t); }
  t.innerHTML = `<span>${esc(text)}</span>${undo ? `<button type="button">${L('تراجع', 'Undo')}</button>` : ''}`; t.classList.add('on'); clearTimeout(tT); $('button', t)?.addEventListener('click', () => { undo!(); t!.classList.remove('on'); }); tT = window.setTimeout(() => t!.classList.remove('on'), undo ? 5000 : 2600);
}
/** لوحة أرقام كما في الفيديو */
export function keypad(title: string, unit: string, start: number | '', done: (n: number) => void, color?: string): void {
  let v = start === '' ? '' : String(start), fresh = true;
  const s = sheet({ title, color, cls: 'pad', html: `<output class="pad-v"><b>${v || 0}</b> <small>${esc(unit)}</small></output><div class="pres"></div><div class="keys">${['1', '2', '3', 'C', '4', '5', '6', '⌫', '7', '8', '9', '', '.', '0', '00', 'ok'].map(k => (k ? `<button type="button" data-a="k" data-v="${k}" ${k === 'ok' ? `class="ok" aria-label="${L('تم', 'Done')}"` : k === '⌫' ? `aria-label="${L('حذف رقم', 'Delete digit')}"` : k === 'C' ? `aria-label="${L('مسح', 'Clear')}"` : ''}>${k === 'ok' ? ic('check') : k}</button>` : '<span></span>')).join('')}</div>`, on: (a, b) => { if (a === 'pn') { v = b.dataset.v!; press('ok'); } else if (a === 'ps') { if (Number(v) > 0) { fx.keep(unit, Number(v)); pres(); } } else press(b.dataset.v!); } });
  const pres = (): void => { const xs = fx.pre(unit); $('.pres', s.el)!.innerHTML = xs.map(n => `<button type="button" data-a="pn" data-v="${n}">${num(n)}</button>`).join('') + (Number(v) > 0 && !xs.includes(Number(v)) && !fresh ? `<button type="button" class="ps" data-a="ps">${ic('plus')}${L(`احفظ ${num(Number(v))}`, `Keep ${num(Number(v))}`)}</button>` : ''); }; setTimeout(pres);
  const press = (k: string): void => { if (k === 'ok') { const n = Number(v || 0); s.close(); if (Number.isFinite(n)) done(n); return; } if (k === 'C') v = ''; else if (k === '⌫') v = v.slice(0, -1); else { if (fresh) v = ''; if (k === '.' && v.includes('.')) return; if (v.replace('.', '').length < 7) v = (v + k).replace(/^0+(?=\d)/, ''); if (v === '.') v = '0.'; } fresh = false; $('.pad-v b', s.el)!.textContent = v || '0'; pres(); };
  s.el.addEventListener('keydown', e => { const k = e.key === 'Enter' ? 'ok' : e.key === 'Backspace' ? '⌫' : e.key; if (/^(\d|\.|ok|⌫)$/.test(k)) { e.preventDefault(); press(k); } });
}
/** يختار من قائمة صغيرة */
export function pick(title: string, xs: Array<[string, string]>, cur: string, done: (k: string) => void, color?: string): void { const s = sheet({ title, color, html: `<div class="opts">${xs.map(([k, t]) => `<button type="button" data-a="o" data-v="${esc(k)}" aria-pressed="${k === cur}"><span>${t}</span><i>${ic('check')}</i></button>`).join('')}</div>`, on: (_, b) => { s.close(); done(b.dataset.v!); } }); }
/** ملاحظة بعد الإنجاز، مع تعبير */
export const MOODS = ['😀', '🙂', '😌', '💪', '🔥', '🤲', '😴', '😐', '😣', '😢'];
export function memoSheet(title: string, text: string, mood: string, done: (t: string, m: string) => void, color?: string, extra = ''): void { let m = mood; const s = sheet({ title, color, html: `<textarea id="memo" rows="5" maxlength="1000" placeholder="${L('اكتب ملاحظتك هنا', 'Write your memo here')}">${esc(text)}</textarea><div class="moods" role="group" aria-label="${L('التعبير', 'Mood')}">${MOODS.map(x => `<button type="button" data-a="m" data-v="${x}" aria-pressed="${x === m}">${x}</button>`).join('')}</div>${extra}<button type="button" class="btn" data-a="ok">${L('حفظ', 'Save')}</button>`, on: (a, b) => { if (a === 'm') { m = m === b.dataset.v ? '' : b.dataset.v!; $$('.moods button', s.el).forEach(x => x.setAttribute('aria-pressed', String(x.dataset.v === m))); } else if (a === 'ok') { const v = $<HTMLTextAreaElement>('#memo', s.el)!.value.trim(); s.close(); done(v, m); } else if (a === 'never') { s.close(); done(' never', ''); } } }); }

/* ---------- سحب الشريط: باتجاه القراءة يُنجز، وعكسه يفتح الأزرار ---------- */
export interface Swipe { quick: (id: string) => void; slow: (id: string, share: number) => void; tap: (id: string) => void }
export function swipes(root: HTMLElement, sel: string, act: Swipe): void {
  let el: HTMLElement | null = null, x0 = 0, y0 = 0, t0 = 0, dx = 0, mode = 0, from = 0, open: HTMLElement | null = null;
  const sign = (): number => (getLang() === 'ar' ? -1 : 1), W = 150;
  const shut = (): void => { if (open) { open.classList.remove('open'); $('.bar-f', open)!.style.transform = ''; open = null; } };
  root.addEventListener('pointerdown', e => { if (e.button) return; const b = (e.target as Element).closest<HTMLElement>(sel); if (open && open !== b) shut(); if (!b || (e.target as Element).closest('.bar-x,.bar-c')) return; el = b; x0 = e.clientX; y0 = e.clientY; t0 = e.timeStamp; dx = 0; mode = 0; from = Number(b.dataset.r) || 0; });
  root.addEventListener('pointermove', e => {
    if (!el) return; const mx = (e.clientX - x0) * sign(), my = e.clientY - y0;
    if (!mode) { if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { el = null; return; } if (Math.abs(mx) < 9) return; mode = mx > 0 ? 1 : 2; el.setPointerCapture(e.pointerId); el.classList.add('drag'); }
    dx = mx; const f = $('.bar-f', el)!;
    if (mode === 1 && !el.classList.contains('open')) { const s = clamp(from + Math.max(0, dx) / el.offsetWidth, 0, 1); f.style.setProperty('--r', String(s)); const o = $('[data-live]', el); if (o && el.dataset.g) { const g = Number(el.dataset.g); o.textContent = num(snap(s * g, g)); } }
    else f.style.transform = `translateX(${clamp(dx + (el.classList.contains('open') ? -W : 0), -W, 0) * sign()}px)`;
  });
  const end = (e: PointerEvent): void => {
    if (!el) return; const b = el, id = b.dataset.id!, f = $('.bar-f', b)!; el = null; b.classList.remove('drag');
    if (!mode) { if (e.type === 'pointerup') { if (b.classList.contains('open')) shut(); else act.tap(id); } return; }
    if (e.type === 'pointercancel') { f.style.setProperty('--r', String(from)); f.style.transform = ''; return; }
    if (mode === 1 && !b.classList.contains('open')) { const v = dx / Math.max(1, e.timeStamp - t0); if (dx > 34 && (v > 0.45 || !b.dataset.g || Number(b.dataset.g) <= 1) && (v > 0.45 || dx > b.offsetWidth * 0.35)) act.quick(id); else if (b.dataset.g && Number(b.dataset.g) > 1 && dx > 14) act.slow(id, clamp(from + dx / b.offsetWidth, 0, 1)); else f.style.setProperty('--r', String(from)); }
    else { f.style.transform = ''; if (dx < -40 && !b.classList.contains('open')) { b.classList.add('open'); open = b; } else shut(); }
  };
  root.addEventListener('pointerup', end); root.addEventListener('pointercancel', end);
}
/** يقرّب القيمة إلى خطوة مفهومة: 8000 خطوة تتحرك مئة مئة، و8 أكواب كوباً كوباً */
export const snap = (v: number, goal: number): number => { const s = goal >= 2000 ? 100 : goal >= 200 ? 10 : goal >= 60 ? 5 : 1; return Math.round(v / s) * s; };
/** تفضيلات تأتي من الإعدادات، وأرقام محفوظة للوحة الأرقام */
export const fx = { snd: () => true, fun: () => true, pre: (_u: string): number[] => [], keep: (_u: string, _n: number): void => {} };
let ax: AudioContext | null = null;
/** نغمة قصيرة: صاعدة عند الإتمام */
export function chime(up = false): void { if (!fx.snd()) return; try { ax ??= new AudioContext(); void ax.resume(); (up ? [523, 659, 784] : [659]).forEach((f, i) => { const o = ax!.createOscillator(), g = ax!.createGain(), t = ax!.currentTime + i * 0.09; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.26); o.connect(g).connect(ax!.destination); o.start(t); o.stop(t + 0.28); }); } catch { /* */ } }
export const vibe = (n: number | number[] = 12): void => { chime(Array.isArray(n)); try { navigator.vibrate?.(n); } catch { /* */ } };
/** احتفال قصير عند إتمام اليوم */
export function confetti(): void {
  if (calm() || !fx.fun()) return; const c = document.createElement('canvas'); c.className = 'cf'; c.width = innerWidth; c.height = innerHeight; document.body.append(c); const g = c.getContext('2d')!, cs = ['#F0A92B', '#0E7C86', '#E4572E', '#5B8DEF', '#7BC47F', '#B784E0'], ps = Array.from({ length: 90 }, (_, i) => ({ x: innerWidth / 2, y: innerHeight * 0.42, a: Math.random() * 6.3, s: 4 + Math.random() * 9, c: cs[i % 6], r: Math.random() * 6 })); let n = 0;
  const f = (): void => { g.clearRect(0, 0, c.width, c.height); n++; for (const p of ps) { p.x += Math.cos(p.a) * p.s; p.y += Math.sin(p.a) * p.s + n * 0.13; p.s *= 0.965; p.r += 0.15; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.globalAlpha = Math.max(0, 1 - n / 85); g.fillStyle = p.c; g.fillRect(-4, -2.5, 8, 5); g.restore(); } if (n < 85) requestAnimationFrame(f); else c.remove(); }; f();
}
