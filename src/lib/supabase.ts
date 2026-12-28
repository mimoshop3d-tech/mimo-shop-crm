import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

const configuredUrl = import.meta.env["VITE_SUPABASE_URL"]?.trim();
const configuredAnonKey = import.meta.env["VITE_SUPABASE_ANON_KEY"]?.trim();

export function catalogImagePublicUrlPrefix() {
  const baseUrl = configuredUrl?.replace(/\/+$/, "");
  return baseUrl
    ? `${baseUrl}/storage/v1/object/public/mimo-catalog/`
    : undefined;
}

export const isCatalogSupabaseConfigured = Boolean(
  configuredUrl && configuredAnonKey,
);

export function catalogSupabaseConfigWarning() {
  const missing = [
    !configuredUrl && "VITE_SUPABASE_URL",
    !configuredAnonKey && "VITE_SUPABASE_ANON_KEY",
  ].filter((value): value is string => Boolean(value));

  return missing.length > 0
    ? `Integração do catálogo indisponível: configure ${missing.join(" e ")}.`
    : undefined;
}

export function requireCatalogSupabaseConfig() {
  const warning = catalogSupabaseConfigWarning();
  if (warning) throw new Error(warning);
}

export const supabase = createClient<Database>(
  configuredUrl || "http://127.0.0.1:54321",
  configuredAnonKey || "local-mode-no-supabase-connection",
);
