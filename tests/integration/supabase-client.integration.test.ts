import { describe, expect, it } from "vitest";
import { readPublicConfig } from "../../src/config";
import { getSupabaseClient, resetSupabaseClientForTests } from "../../src/data/supabase";

const supabaseUrl = process.env.MIHWAR_TEST_SUPABASE_URL ?? "";
const supabaseAnonKey = process.env.MIHWAR_TEST_SUPABASE_ANON_KEY ?? "";
const hasLocalStack = Boolean(supabaseUrl && supabaseAnonKey);

describe.skipIf(!hasLocalStack)("local Supabase client", () => {
  const config = readPublicConfig({
    VITE_MIHWAR_SUPABASE_URL: supabaseUrl,
    VITE_MIHWAR_SUPABASE_ANON_KEY: supabaseAnonKey
  });

  it("reads a browser-safe anon config from the isolated stack", () => {
    expect(config.supabaseUrl).toMatch(/^http:\/\/127\.0\.0\.1:\d+$/);
    expect(config.supabaseAnonKey.length).toBeGreaterThan(0);
  });

  it("reaches the local auth service and starts without a session", async () => {
    const response = await fetch(`${config.supabaseUrl}/auth/v1/health`, {
      headers: { apikey: config.supabaseAnonKey }
    });
    expect(response.ok).toBe(true);

    resetSupabaseClientForTests();
    const client = getSupabaseClient(config);
    const { data, error } = await client.auth.getSession();
    expect(error).toBeNull();
    expect(data.session).toBeNull();
  });

  it("returns an RLS-safe response for an anonymous table read", async () => {
    resetSupabaseClientForTests();
    const client = getSupabaseClient(config);
    const { data, error } = await client.from("tasks").select("id").limit(1);
    if (error) {
      expect(["42501", "PGRST301", "PGRST116"]).toContain(error.code);
      return;
    }
    expect(Array.isArray(data)).toBe(true);
    expect(data).toHaveLength(0);
  });
});
