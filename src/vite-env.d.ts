/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_MIHWAR_SUPABASE_URL?: string;
  readonly VITE_MIHWAR_SUPABASE_ANON_KEY?: string;
  readonly VITE_MIHWAR_AUTH_EMAIL_ENABLED?: string;
  readonly VITE_MIHWAR_AUTH_PHONE_ENABLED?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
