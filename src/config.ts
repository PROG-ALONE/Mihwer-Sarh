export type PublicConfig = {
  supabaseUrl: string;
  supabaseAnonKey: string;
  emailAuthEnabled: boolean;
  phoneAuthEnabled: boolean;
};

export type EnvLike = Record<string, string | boolean | undefined>;

function readBoolean(value: string | boolean | undefined, fallback: boolean): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value !== "string") return fallback;
  const normalized = value.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(normalized)) return true;
  if (["0", "false", "no", "off"].includes(normalized)) return false;
  return fallback;
}

function decodeJwtRole(key: string): string | null {
  const parts = key.split(".");
  if (parts.length !== 3) return null;
  try {
    const payload = JSON.parse(globalThis.atob(parts[1].replace(/-/g, "+").replace(/_/g, "/"))) as {
      role?: unknown;
    };
    return typeof payload.role === "string" ? payload.role : null;
  } catch {
    return null;
  }
}

export function assertBrowserSafeAnonKey(key: string): string {
  const trimmed = key.trim();
  if (!trimmed) throw new Error("mihwar_config_missing_anon_key");
  if (trimmed.includes("service_role")) throw new Error("mihwar_config_service_role_forbidden");
  if (decodeJwtRole(trimmed) === "service_role") throw new Error("mihwar_config_service_role_forbidden");
  return trimmed;
}

export function normalizeSupabaseUrl(value: string): string {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new Error("mihwar_config_invalid_supabase_url");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("mihwar_config_invalid_supabase_url");
  }
  return url.origin;
}

export function readPublicConfig(env: EnvLike = import.meta.env as unknown as EnvLike): PublicConfig {
  const supabaseUrl = env.VITE_MIHWAR_SUPABASE_URL;
  const supabaseAnonKey = env.VITE_MIHWAR_SUPABASE_ANON_KEY;
  if (typeof supabaseUrl !== "string" || !supabaseUrl.trim()) {
    throw new Error("mihwar_config_missing_supabase_url");
  }
  if (typeof supabaseAnonKey !== "string" || !supabaseAnonKey.trim()) {
    throw new Error("mihwar_config_missing_anon_key");
  }
  return {
    supabaseUrl: normalizeSupabaseUrl(supabaseUrl),
    supabaseAnonKey: assertBrowserSafeAnonKey(supabaseAnonKey),
    emailAuthEnabled: readBoolean(env.VITE_MIHWAR_AUTH_EMAIL_ENABLED, true),
    phoneAuthEnabled: readBoolean(env.VITE_MIHWAR_AUTH_PHONE_ENABLED, false)
  };
}

export function readBootFlag(search: string = globalThis.location?.search ?? ""): boolean {
  const value = new URLSearchParams(search).get("mihwar_new");
  return value === "1" || value === "true";
}
