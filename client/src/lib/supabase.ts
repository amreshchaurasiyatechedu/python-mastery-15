import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";

export const missingSupabaseVariables = [
  ...(!supabaseUrl ? ["VITE_SUPABASE_URL"] : []),
  ...(!supabaseAnonKey ? ["VITE_SUPABASE_ANON_KEY"] : []),
];
export const invalidSupabaseUrl = Boolean(supabaseUrl && !isSupabaseBaseUrl(supabaseUrl));
export const supabaseConfigured = missingSupabaseVariables.length === 0 && !invalidSupabaseUrl;

export const supabase = supabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

function isSupabaseBaseUrl(value: string) {
  try {
    const url = new URL(value);
    return url.protocol === "https:"
      && /^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname)
      && url.pathname === "/"
      && !value.endsWith("/")
      && !url.search
      && !url.hash;
  } catch {
    return false;
  }
}
