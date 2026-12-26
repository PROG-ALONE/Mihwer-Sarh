/** أصوات محور: نغمات خشبية ناعمة تُولَّد على الجهاز، خافتة وقصيرة. تُطفأ من الإعدادات. */
import { pref } from './store.ts';
export type Snd = 'tap' | 'nav' | 'open' | 'close' | 'tick' | 'pop' | 'add' | 'done' | 'day' | 'rec' | 'recoff' | 'star' | 'err';
let tape: MediaStreamAudioDestinationNode | null = null;
/** مسار الصوت نفسه لتسجيل القصة فيديو */
export const soundTrack = (): MediaStreamTrack[] => { if (pref().snd === false || !dev()) return []; tape ??= ax!.createMediaStreamDestination(); lpf?.connect(tape); return tape.stream.getAudioTracks(); };
let lpf: BiquadFilterNode | null = null, ax: AudioContext | null = null, out: GainNode | null = null, last = 0;
function dev(): AudioContext | null {
  if (ax) return ax; try { ax = new AudioContext(); } catch { return null; } out = ax.createGain(); out.gain.value = 0.55; const lp = ax.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; const d = ax.createDelay(0.5), fb = ax.createGain(), wet = ax.createGain(); d.delayTime.value = 0.11; fb.gain.value = 0.24; wet.gain.value = 0.2; out.connect(lp).connect(ax.destination); lpf = lp; lp.connect(d); d.connect(fb).connect(d); d.connect(wet).connect(ax.destination); return ax;
}
/** ضربة كاليمبا: أساس مع توافقي سريع الخفوت */
function note(f: number, at: number, v: number, len = 0.42): void { const a = ax!, t = a.currentTime + at; for (const [m, g, l] of [[1, 1, len], [2.01, 0.22, len * 0.5], [5.4, 0.1, 0.06]]) { const o = a.createOscillator(), k = a.createGain(); o.type = 'sine'; o.frequency.value = f * m; k.gain.setValueAtTime(0, t); k.gain.linearRampToValueAtTime(v * g, t + 0.006); k.gain.exponentialRampToValueAtTime(0.0006, t + l); o.connect(k).connect(out!); o.start(t); o.stop(t + l + 0.03); } }
function air(at: number, v: number, a0: number, a1: number, len: number): void { const a = ax!, t = a.currentTime + at, n = a.createBuffer(1, a.sampleRate * len, a.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / d.length); const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; b.type = 'bandpass'; b.Q.value = 1.1; b.frequency.setValueAtTime(a0, t); b.frequency.exponentialRampToValueAtTime(a1, t + len); g.gain.value = v; s.connect(b).connect(g).connect(out!); s.start(t); }
// سلّم خماسي على ري: لا نغمتين فيه تتنافران
const P5 = [293.7, 329.6, 392, 440, 523.3, 587.3, 659.3, 784];
export function play(s: Snd, i = 0): void {
  if (pref().snd === false || document.hidden) return; const n = performance.now(); if ((s === 'tap' || s === 'nav') && n - last < 60) return; last = n; if (!dev()) return; void ax!.resume();
  if (s === 'tap') note(P5[1], 0, 0.045, 0.09); else if (s === 'nav') note(P5[(i % 5) + 1], 0, 0.07, 0.2); else if (s === 'open') { air(0, 0.05, 500, 1500, 0.16); note(P5[3], 0.02, 0.035, 0.18); } else if (s === 'close') air(0, 0.04, 1300, 420, 0.14);
  else if (s === 'tick') note(P5[4], 0, 0.05, 0.08); else if (s === 'pop') note(P5[6], 0, 0.08, 0.2); else if (s === 'add') { note(P5[2], 0, 0.09, 0.26); note(P5[4], 0.07, 0.09, 0.32); } else if (s === 'done') { note(P5[4], 0, 0.12, 0.34); note(P5[7], 0.085, 0.11, 0.55); }
  else if (s === 'day') [2, 4, 5, 7].forEach((k, j) => note(P5[k], j * 0.1, 0.11, 0.8)); else if (s === 'star') { note(P5[7] * 1.5, 0, 0.05, 0.7); note(P5[7] * 2, 0.12, 0.035, 0.9); } else if (s === 'rec') { note(P5[3], 0, 0.1, 0.18); note(P5[6], 0.09, 0.1, 0.3); } else if (s === 'recoff') { note(P5[6], 0, 0.09, 0.18); note(P5[3], 0.09, 0.09, 0.3); } else note(P5[0] * 0.75, 0, 0.09, 0.22);
}
