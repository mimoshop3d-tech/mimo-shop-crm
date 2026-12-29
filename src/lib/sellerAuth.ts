import { normalizeEmail } from "./auth";
import { isSupabaseConfigured, supabase } from "@/integrations/supabase/client";
import {
  authorizeAdminSession,
  authorizeDevBypassSession,
  clearAdminSession,
  readSellerSession,
  type SellerSession,
} from "./local-session";

export type { SellerSession } from "./local-session";

export function isIsabelaQuickLoginEnabled() {
  return false;
}

export function isDevBypassAuthEnabled() {
  return (
    import.meta.env.DEV && import.meta.env["VITE_DEV_BYPASS_AUTH"] === "true"
  );
}

export function isAuthorizedSellerEmail(value: string) {
  const normalized = normalizeEmail(value);
  const configured = String(
    import.meta.env["VITE_SELLER_EMAILS"] ||
      import.meta.env["VITE_ADMIN_EMAILS"] ||
      "",
  )
    .split(",")
    .map(normalizeEmail)
    .filter(Boolean);
  return Boolean(normalized && configured.includes(normalized));
}

export function startIsabelaQuickLogin(): SellerSession {
  throw new Error(
    "O acesso rápido foi desativado. Entre com a conta administradora.",
  );
}

export function startDevBypassLogin(): SellerSession {
  if (!isDevBypassAuthEnabled()) {
    throw new Error(
      "O modo Preview só pode ser usado com a flag de desenvolvimento.",
    );
  }
  return authorizeDevBypassSession();
}

export async function readAuthorizedSellerSession(): Promise<SellerSession | null> {
  if (isDevBypassAuthEnabled()) {
    const session = readSellerSession();
    if (session?.isDevBypass) return session;
    return authorizeDevBypassSession();
  }

  const localSession = readSellerSession();
  if (localSession?.isDevBypass) {
    if (isIsabelaQuickLoginEnabled()) return localSession;
    clearAdminSession();
  }

  if (!isSupabaseConfigured()) return null;
  const { data, error } = await supabase.auth.getSession();
  if (error) throw error;

  const user = data.session?.user;
  if (!user?.email) return null;
  const { data: isOwner, error: ownerError } =
    await supabase.rpc("claim_owner_access");
  if (ownerError) throw ownerError;
  if (isOwner !== true) return null;

  const email = normalizeEmail(user.email);
  authorizeAdminSession(email);
  return { role: "seller", owner: "isabela", isDevBypass: false, email };
}
