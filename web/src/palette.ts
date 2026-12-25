/** باليتات الألوان المشتركة بين العادات والأهداف. اختيرت بحيث يبقى النص الداكن مقروءاً فوقها. */
import { L } from './util.ts';
import { ic, sheet } from './ui.ts';
export const COLORS = ['#4C9BE8', '#2FA7A0', '#5FB36A', '#A8B83A', '#F0B23C', '#F08A3C', '#E5604D', '#E56A9A', '#B07BDA', '#7C83D6', '#8A97A3', '#A9805C'];
export const PALETTES: Array<[string, string[]]> = [
  [L('الأساسية', 'Core'), COLORS],
  [L('زاهية', 'Vivid'), ['#FF5A5F', '#FF7A2F', '#FFA51F', '#FFD02E', '#C3DE2C', '#4FD66B', '#19D3A2', '#1FC7E6', '#3FA0FF', '#7C8CFF', '#B878FF', '#FF6AC1']],
  [L('هادئة', 'Soft'), ['#F4A9A8', '#F7BE9A', '#F6D58E', '#D9E29A', '#AEDDA8', '#9ADBC5', '#98D7E6', '#A5C6F2', '#B9B8F0', '#D3B2EC', '#EDB0D3', '#D9C3B0']],
  [L('ترابية', 'Earth'), ['#C98A6B', '#D6A15C', '#C9B458', '#A3AE62', '#7FA97A', '#6FA79B', '#7FA3B0', '#8F9DB8', '#A493B5', '#B98CA0', '#C58583', '#A89A88']],
  [L('ليل ونجوم', 'Night sky'), ['#7F9CF0', '#6FB0E8', '#5FC2D6', '#66C9AE', '#9CC77B', '#DDBB5A', '#E89B62', '#E07F86', '#CF82B8', '#A98BE0', '#8E94C8', '#94A6B8']],
];
export function colorSheet(cur: string, done: (c: string) => void): void {
  const s = sheet({ title: L('اللون', 'Color'), color: cur, html: PALETTES.map(([n, cs]) => `<h3 class="uh">${n}</h3><div class="cols" role="group" aria-label="${n}">${cs.map(c => `<button type="button" data-a="col" data-v="${c}" style="--c:${c}" aria-pressed="${c === cur}" aria-label="${n} ${c}">${ic('check')}</button>`).join('')}</div>`).join(''), on: (_, b) => { s.close(); done(b.dataset.v!); } });
}
