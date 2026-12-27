import { isCustomerGoogleOAuthConfigured, normalizeEmail } from "./auth";
import {
  authorizeAdminSession,
  authorizeIsabelaQuickSession,
  clearAdminSession,
  readSellerSession,
  type SellerSession,
} from "./local-session";

export type { SellerSession } from "./local-session";

export function isIsabelaQuickLoginEnabled() {
  const configured = String(import.meta.env.VITE_ALLOW_ISABELA_QUICK_LOGIN ?? "")
    .trim()
    .toLowerCase();
  if (configured === "true") return true;
  if (configured === "false") return false;
  return (
    !isCustomerGoogleOAuthConfigured() ||
    import.meta.env.DEV ||
    import.meta.env.MODE === "preview"
  );
}

export function isAuthorizedSellerEmail(value: string) {
  const normalized = normalizeEmail(value);
  const configured = String(
    import.meta.env.VITE_SELLER_EMAILS || import.meta.env.VITE_ADMIN_EMAILS || "",
  )
    .split(",")
    .map(normalizeEmail)
    .filter(Boolean);
  return Boolean(normalized && configured.includes(normalized));
}

export function startIsabelaQuickLogin(): SellerSession {
  if (!isIsabelaQuickLoginEnabled()) {
    throw new Error("O acesso rápido de edição está desativado neste ambiente.");
  }
  authorizeIsabelaQuickSession();
  const session = readSellerSession();
  if (!session) throw new Error("Não foi possível iniciar a sessão local da vendedora.");
  return session;
}

export async function readAuthorizedSellerSession(): Promise<SellerSession | null> {
  const localSession = readSellerSession();
  if (localSession?.isDevBypass) {
    if (isIsabelaQuickLoginEnabled()) return localSession;
    clearAdminSession();
  }

  if (!isCustomerGoogleOAuthConfigured()) return null;
  const { supabase } = await import("@/integrations/supabase/client");
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const user = data.session?.user;
  if (!user?.email) return null;
  const appMetadata = user.app_metadata as Record<string, unknown> | undefined;
  const userMetadata = user.user_metadata as Record<string, unknown> | undefined;
  const roleAuthorized =
    appMetadata?.role === "admin" ||
    appMetadata?.role === "isabela" ||
    userMetadata?.isabela_admin === true;
  if (!isAuthorizedSellerEmail(user.email) && !roleAuthorized) return null;

  const email = normalizeEmail(user.email);
  authorizeAdminSession(email);
  return { role: "seller", owner: "isabela", isDevBypass: false, email };
}
