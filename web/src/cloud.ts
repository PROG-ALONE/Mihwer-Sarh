/** الاتصال بالخادم: الجلسة والدوال. المفتاح هنا عام بطبيعته، والحماية كلها في القاعدة. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
const URL_ = import.meta.env.VITE_SUPABASE_URL as string | undefined, KEY = import.meta.env.VITE_SUPABASE_KEY as string | undefined;
export const sb: SupabaseClient | null = URL_ && KEY ? createClient(URL_, KEY, { auth: { storageKey: 'mh_auth', flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true } }) : null;
export interface Me { admin: boolean; name: string; plan: 'trial' | 'paid' | 'stopped'; write: boolean; until: string | null; vapid: string | null; sarh?: boolean }
export async function rpc<T>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  if (!sb) throw new Error('no_server');
  const { data, error } = await sb.rpc(fn, args); if (error) throw Object.assign(new Error(error.message), { code: error.code });
  return data as T;
}
export const platform = (): string => { const u = navigator.userAgent; return /iPhone/.test(u) ? 'iPhone' : /iPad/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 1) ? 'iPad' : /Android/.test(u) ? 'Android' : /Mac/.test(u) ? 'Mac' : /Windows/.test(u) ? 'Windows' : /Linux/.test(u) ? 'Linux' : 'Other'; };
export const installed = (): boolean => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
/** يُظهر زر Google فقط إن كان مفعّلاً في المشروع */
export async function hasGoogle(): Promise<boolean> { if (!URL_ || !KEY) return false; try { const r = await fetch(`${URL_}/auth/v1/settings`, { headers: { apikey: KEY } }); return ((await r.json()) as { external?: { google?: boolean } }).external?.google === true; } catch { return false; } }
