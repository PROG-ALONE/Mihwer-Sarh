/** بيانات المستخدم: على الجهاز أولاً، ثم تُزامَن. كل سجل مستقل والأحدث وقتاً يفوز. */
import type { Data, Item, Kind, Log, Pref } from './model.ts';
import { rpc } from './cloud.ts';
import { ymd } from './util.ts';
interface Saved { items: Item[]; rev: number; dirty: string[] }
export type SyncState = 'ok' | 'wait' | 'off' | 'err' | 'demo';
const items = new Map<string, Item>(), dirty = new Set<string>(), subs = new Set<() => void>();
let owner = '', rev = 0, write = true, demo = false, saveT = 0, syncT = 0, busy = false, again = false, fails = 0;
export let state: SyncState = 'ok';
export let locked: () => void = () => {};
export let full: () => void = () => {};
export const onLocked = (f: () => void): void => { locked = f; }, onFull = (f: () => void): void => { full = f; };
export const onChange = (f: () => void): void => { subs.add(f); };
const tell = (): void => { cache.clear(); subs.forEach(f => f()); };
const cache = new Map<string, unknown>();
let onState: () => void = () => {};
/** تغيّر حالة الحفظ لا يعيد رسم الشاشة، حتى لا يقاطع المستخدم */
export const onSync = (f: () => void): void => { onState = f; };
const mark = (s: SyncState): void => { if (state !== s) { state = s; onState(); } };
/** نتيجة محسوبة تبقى صالحة حتى أول تغيير */
export function memo<T>(k: string, f: () => T): T { if (!cache.has(k)) cache.set(k, f()); return cache.get(k) as T; }

function save(now = false): void {
  if (demo || !owner) return; clearTimeout(saveT);
  const go = (): void => { try { localStorage.setItem('mh:' + owner, JSON.stringify({ items: [...items.values()], rev, dirty: [...dirty] } satisfies Saved)); } catch { full(); } };
  if (now) go(); else saveT = window.setTimeout(go, 120);
}
function load(): void { try { const s = JSON.parse(localStorage.getItem('mh:' + owner) || 'null') as Saved | null; if (!s) return; for (const i of s.items) { const o = items.get(i.id); if (!o || i.mtime >= o.mtime) items.set(i.id, i); } rev = Math.max(rev, s.rev); s.dirty.forEach(d => dirty.add(d)); } catch { /* نسخة تالفة: تُجلب من الخادم */ } }
export function open(user: string, canWrite: boolean): void { items.clear(); dirty.clear(); rev = 0; fails = 0; owner = user; demo = false; write = canWrite; state = 'ok'; load(); tell(); }
export function openDemo(seed: Item[]): void { items.clear(); dirty.clear(); owner = 'demo'; demo = true; write = true; state = 'demo'; seed.forEach(i => items.set(i.id, i)); tell(); }
export const isDemo = (): boolean => demo, canWrite = (): boolean => write, pending = (): number => dirty.size;
export const setWrite = (w: boolean): void => { write = w; };
export function close(wipe: boolean): void { clearTimeout(saveT); clearTimeout(syncT); if (wipe && owner && !demo) try { localStorage.removeItem('mh:' + owner); } catch { /* */ } items.clear(); dirty.clear(); owner = ''; demo = false; cache.clear(); }
if (typeof window !== 'undefined') {
  addEventListener('pagehide', () => save(true));
  addEventListener('storage', e => { if (owner && !demo && e.key === 'mh:' + owner && e.newValue) { load(); tell(); } });
  addEventListener('online', () => sync()); addEventListener('offline', () => { if (owner && !demo) mark('off'); });
}

export const get = <K extends Kind>(kind: K, id: string): Data[K] | undefined => { const i = items.get(id); return i && !i.gone && i.kind === kind ? (i.data as Data[K]) : undefined; };
export const all = <K extends Kind>(kind: K): Array<{ id: string; d: Data[K] }> => memo('all:' + kind, () => [...items.values()].filter(i => i.kind === kind && !i.gone).map(i => ({ id: i.id, d: i.data as Data[K] })));
export function put<K extends Kind>(kind: K, id: string, data: Data[K]): boolean { return set({ id, kind, data, gone: false, mtime: Date.now() }); }
export function patch<K extends Kind>(kind: K, id: string, p: Partial<Data[K]>): boolean { const o = get(kind, id); return o ? put(kind, id, { ...o, ...p }) : false; }
export function del(kind: Kind, id: string): boolean { return items.has(id) ? set({ id, kind, data: {} as Data[Kind], gone: true, mtime: Date.now() }) : false; }
function set(i: Item): boolean {
  if (!write) { locked(); return false; }
  const old = items.get(i.id); if (old && i.mtime <= old.mtime) i.mtime = old.mtime + 1;
  // حقول undefined لا تُرسل، فنحذفها هنا حتى يتطابق المحلي مع الخادم
  i.data = JSON.parse(JSON.stringify(i.data)); items.set(i.id, i); if (!demo) { dirty.add(i.id); if (state !== 'err') mark(navigator.onLine ? 'wait' : 'off'); save(); clearTimeout(syncT); syncT = window.setTimeout(() => sync(), 900); }
  tell(); return true;
}
/** يعيد السجل كما كان، للتراجع */
export function snapshot(ids: string[]): () => void { const s = ids.map(id => [id, items.get(id)] as const); return () => { for (const [id, i] of s) { const now = items.get(id); if (i) set({ ...i, mtime: Date.now() }); else if (now) set({ ...now, gone: true, data: {} as Data[Kind], mtime: Date.now() }); } }; }

export async function sync(): Promise<void> {
  if (demo || !owner) return; if (!navigator.onLine) return mark('off');
  if (busy) { again = true; return; } busy = true; const me = owner; let changed = false;
  try {
    for (;;) {
      const send = [...dirty].slice(0, 400).map(id => items.get(id)!).filter(Boolean);
      const r = await rpc<{ items: Item[]; rev: number; more: boolean; write: boolean }>('mh_sync', { p_since: rev, p_items: send }); if (me !== owner) return;
      if (r.write) for (const s of send) if (items.get(s.id)?.mtime === s.mtime) dirty.delete(s.id);
      if (write !== r.write) { write = r.write; changed = true; }
      for (const i of r.items) { const o = items.get(i.id); if (!o || i.mtime > o.mtime || (i.mtime === o.mtime && !dirty.has(i.id) && i.gone !== o.gone)) { items.set(i.id, i); dirty.delete(i.id); changed = true; } }
      // ساعة الخادم أسبق من ساعة الجهاز: نعتمد الوقت الذي ثبّته الخادم
      rev = r.rev; if (!r.more && !(r.write && dirty.size)) break;
    }
    fails = 0; mark('ok'); save();
  } catch { fails++; mark(navigator.onLine ? 'err' : 'off'); if (fails < 8) { clearTimeout(syncT); syncT = window.setTimeout(() => sync(), Math.min(60000, 2000 * 2 ** fails)); } }
  finally { busy = false; if (changed && me === owner) tell(); if (again) { again = false; void sync(); } }
}

/* ---------- سجلات بمفاتيح ثابتة ---------- */
export const pref = (): Pref => get('pref', 'pref') || {};
export const setPref = (p: Partial<Pref>): boolean => put('pref', 'pref', { ...pref(), ...p });
export const logId = (h: string, d: string): string => `l:${h}:${d}`;
export const log = (h: string, d: string): Log | undefined => get('log', logId(h, d));
export const reader = (h: string) => (d: string): Log | undefined => log(h, d);
export function setLog(h: string, d: string, p: Partial<Log>): boolean { const o = log(h, d); return put('log', logId(h, d), { h, d, v: 0, ...o, ...p, at: Date.now() }); }
export const exportAll = (): string => JSON.stringify({ app: 'mihwer', v: 3, at: new Date().toISOString(), items: [...items.values()].filter(i => !i.gone) }, null, 1);
export function importAll(text: string): number {
  const j = JSON.parse(text) as { app?: string; items?: Item[] }; if (j.app !== 'mihwer' || !Array.isArray(j.items)) throw new Error('bad_file'); if (!write) { locked(); return 0; }
  const kinds = ['task', 'habit', 'log', 'goal', 'buy', 'sub', 'sleep', 'pray', 'pref']; let n = 0;
  for (const i of j.items) { if (typeof i?.id !== 'string' || !/^[\w:-]{2,90}$/.test(i.id) || !kinds.includes(i.kind) || typeof i.data !== 'object' || !i.data || JSON.stringify(i.data).length > 15000) continue; const o = items.get(i.id); if (o && !o.gone && o.mtime >= i.mtime) continue; items.set(i.id, { id: i.id, kind: i.kind, data: i.data, gone: false, mtime: Date.now() }); dirty.add(i.id); n++; }
  save(); tell(); void sync(); return n;
}
export const fileName = (): string => `mihwer-${ymd(new Date())}.json`;
