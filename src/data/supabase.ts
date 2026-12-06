import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readPublicConfig, type PublicConfig } from "../config";
import type { Database } from "../types/database";

let client: SupabaseClient<Database> | null = null;
let clientUrl: string | null = null;

export function getSupabaseClient(config: PublicConfig = readPublicConfig()): SupabaseClient<Database> {
  if (client && clientUrl === config.supabaseUrl) return client;
  client = createClient<Database>(config.supabaseUrl, config.supabaseAnonKey, {
    auth: {
      storageKey: "mihwar-independent-auth-v1",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      flowType: "pkce"
    }
  });
  clientUrl = config.supabaseUrl;
  return client;
}

export function resetSupabaseClientForTests(): void {
  client = null;
  clientUrl = null;
}
