import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const configuredUrl = import.meta.env["VITE_SUPABASE_URL"]?.trim();
const configuredAnonKey = import.meta.env["VITE_SUPABASE_ANON_KEY"]?.trim();

export const isCatalogSupabaseConfigured = Boolean(
  configuredUrl && configuredAnonKey,
);

export function requireCatalogSupabaseConfig() {
  if (!isCatalogSupabaseConfigured) {
    throw new Error(
      "Configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY para conectar o catálogo.",
    );
  }
}

export const supabase = createClient<Database>(
  configuredUrl || "http://127.0.0.1:54321",
  configuredAnonKey || "local-mode-no-supabase-connection",
);
