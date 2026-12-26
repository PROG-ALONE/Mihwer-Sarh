/** أشكال السجلات كما تُخزَّن. الأسماء قصيرة لأنها تتكرر آلاف المرات في السنة. */
export type Kind = 'task' | 'habit' | 'log' | 'goal' | 'buy' | 'sub' | 'sleep' | 'pray' | 'pref';
export interface Sub { t: string; x?: number }
export interface Task { t: string; d?: string; at?: string; to?: string; u?: string; p: number; sub?: Sub[]; done?: number; note?: string; rem?: number; rep?: 'd' | 'w' | 'm'; day?: number; goal?: string; step?: string; o: number }
export type DayRule = { k: 'all' } | { k: 'wd'; v: number[] } | { k: 'nw'; n: number } | { k: 'md'; v: number[] } | { k: 'x'; n: number } | { k: 'nm'; n: number } | { k: 'nx'; n: number; x: number } | { k: 'xd'; v: number[]; x: number };
export interface Habit { t: string; desc?: string; e: string; c: string; type: 'build' | 'quit'; per: 'day' | 'week' | 'month'; goal: number; unit: string; days: DayRule; range: 'any' | 'am' | 'noon' | 'pm'; at?: string; rem?: string[]; msg?: string; memo: boolean; gest: 'done' | 'pad' | 'add'; add: number; chart: 'bar' | 'line'; from: string; to?: string; off?: number; g?: string; sh?: string; o: number }
/** سجل يوم. h معرّف العادة، أو معرّف هدف رقمي، أو mood لمزاج اليوم */
export interface Log { h: string; d: string; v: number; skip?: boolean; memo?: string; mood?: string; at?: number }
export interface Step { i: string; t: string; m: number; x?: number; task?: string }
export interface Goal { y: number; t: string; e: string; c: string; why?: string; val?: number; unit?: string; hab?: string; by?: 'sum' | 'days'; a: number; b: number; steps: Step[]; done?: number; o: number }
export interface Buy { t: string; q?: string; s: string; rem?: string; x?: number; o: number }
export interface Renew { t: string; e: string; c: string; next: string; day: number; k: 'w' | 'm' | 'y'; n: number; rem: number; at: string; note?: string; off?: number }
export interface Sleep { d: string; bed?: number; wake?: number; nap?: number }
export interface Pray { d: string; x: Record<string, number> }
export interface Who { g: 'm' | 'f'; y?: number; sk?: number; col?: string; fit?: 'a' | 'b' }
export interface Pref { who?: Who; wudu?: boolean; dhkRem?: boolean; deen?: Record<string, boolean>; up?: Record<string, string>; lv?: string; miss?: Record<string, boolean>; qiyam?: 'isha' | 'late'; board?: string; morn?: boolean; hj?: number; city?: string; lat?: number; lng?: number; method?: string; asr?: 'std' | 'hanafi'; adj?: Record<string, number>; bed?: string; wake?: string; theme?: 'light' | 'auto' | 'dark'; ws?: number; pray?: boolean; prayRem?: boolean; bedRem?: boolean; keep?: boolean; hello?: boolean; vac?: Array<{ a: string; b?: string }>; strip?: 'week' | 'last'; stk?: 'cur' | 'total' | 'off'; snd?: boolean; fun?: boolean; badge?: boolean; sum?: string; pre?: Record<string, number[]> }
export interface Data { task: Task; habit: Habit; log: Log; goal: Goal; buy: Buy; sub: Renew; sleep: Sleep; pray: Pray; pref: Pref }
export interface Item<K extends Kind = Kind> { id: string; kind: K; data: Data[K]; gone: boolean; mtime: number }
