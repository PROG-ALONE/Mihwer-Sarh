import { describe, expect, it } from "vitest";
import {
  assertBrowserSafeAnonKey,
  normalizeSupabaseUrl,
  readBootFlag,
  readPublicConfig
} from "../../src/config";

function jwt(payload: Record<string, unknown>): string {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");
  return `${encode({ alg: "HS256", typ: "JWT" })}.${encode(payload)}.signature`;
}

describe("public config", () => {
  it("normalizes a valid Supabase URL", () => {
    expect(normalizeSupabaseUrl("https://example.supabase.co/")).toBe("https://example.supabase.co");
    expect(() => normalizeSupabaseUrl("ftp://example.com")).toThrow("mihwar_config_invalid_supabase_url");
  });

  it("rejects service-role keys in the browser", () => {
    expect(() => assertBrowserSafeAnonKey("service_role")).toThrow("mihwar_config_service_role_forbidden");
    expect(() => assertBrowserSafeAnonKey(jwt({ role: "service_role" }))).toThrow("mihwar_config_service_role_forbidden");
    expect(assertBrowserSafeAnonKey(jwt({ role: "anon" }))).toContain(".");
  });

  it("reads enablement flags and rejects missing values", () => {
    const config = readPublicConfig({
      VITE_MIHWAR_SUPABASE_URL: "https://example.supabase.co",
      VITE_MIHWAR_SUPABASE_ANON_KEY: "public-anon-key",
      VITE_MIHWAR_AUTH_EMAIL_ENABLED: "false",
      VITE_MIHWAR_AUTH_PHONE_ENABLED: "1"
    });
    expect(config).toEqual({
      supabaseUrl: "https://example.supabase.co",
      supabaseAnonKey: "public-anon-key",
      emailAuthEnabled: false,
      phoneAuthEnabled: true
    });
    expect(() => readPublicConfig({})).toThrow("mihwar_config_missing_supabase_url");
  });

  it("only enables the guarded boot explicitly", () => {
    expect(readBootFlag("?mihwar_new=1")).toBe(true);
    expect(readBootFlag("?mihwar_new=true")).toBe(true);
    expect(readBootFlag("?mihwar_new=0")).toBe(false);
    expect(readBootFlag("")).toBe(false);
  });
});
