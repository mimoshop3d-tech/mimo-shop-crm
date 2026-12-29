export const LOCAL_SESSION_CHANGE = "mimo3d-local-session-change";
export const PANEL_PROFILE_KEY = "mimo-shop-panel-profile-v1";
export const ADMIN_AUTH_KEY = "mimo-shop-admin-auth-v1";
export const SELLER_SESSION_KEY = "mimo-shop-seller-session-v1";
export const DEV_BYPASS_EMAIL = "preview@mimoshop.local";

export type PanelProfile = "Isabela" | "Somente leitura";
export type SellerSession = {
  role: "seller";
  owner: "isabela";
  isDevBypass: boolean;
  email?: string;
};

export function readSellerSession(): SellerSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(SELLER_SESSION_KEY);
    if (raw) {
      const session: unknown = JSON.parse(raw);
      if (
        session &&
        typeof session === "object" &&
        "role" in session &&
        session.role === "seller" &&
        "owner" in session &&
        session.owner === "isabela" &&
        "isDevBypass" in session &&
        typeof session.isDevBypass === "boolean"
      ) {
        return session as SellerSession;
      }
    }
    if (
      window.localStorage.getItem(ADMIN_AUTH_KEY) === "Isabela" &&
      window.localStorage.getItem(PANEL_PROFILE_KEY) === "Isabela"
    ) {
      return { role: "seller", owner: "isabela", isDevBypass: true };
    }
    return null;
  } catch (error) {
    console.error("Não foi possível ler a sessão da vendedora.", error);
    return null;
  }
}

export function readPanelProfile(): PanelProfile {
  if (typeof window === "undefined") return "Somente leitura";
  try {
    return window.localStorage.getItem(ADMIN_AUTH_KEY) === "Isabela" &&
      window.localStorage.getItem(PANEL_PROFILE_KEY) === "Isabela"
      ? "Isabela"
      : "Somente leitura";
  } catch (error) {
    console.error("Não foi possível ler o perfil local do painel.", error);
    return "Somente leitura";
  }
}

export function writePanelProfile(profile: PanelProfile) {
  if (typeof window === "undefined") return;
  if (profile === "Isabela")
    throw new Error("O perfil administrativo deve ser confirmado pelo login.");
  window.localStorage.setItem(PANEL_PROFILE_KEY, profile);
  window.dispatchEvent(new Event(LOCAL_SESSION_CHANGE));
}

export function authorizeAdminSession(email?: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ADMIN_AUTH_KEY, "Isabela");
  window.localStorage.setItem(PANEL_PROFILE_KEY, "Isabela");
  window.localStorage.setItem(
    SELLER_SESSION_KEY,
    JSON.stringify({
      role: "seller",
      owner: "isabela",
      isDevBypass: false,
      ...(email ? { email } : {}),
    } satisfies SellerSession),
  );
  window.dispatchEvent(new Event(LOCAL_SESSION_CHANGE));
}

export function authorizeIsabelaQuickSession() {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(ADMIN_AUTH_KEY, "Isabela");
  window.localStorage.setItem(PANEL_PROFILE_KEY, "Isabela");
  window.localStorage.setItem(
    SELLER_SESSION_KEY,
    JSON.stringify({
      role: "seller",
      owner: "isabela",
      isDevBypass: true,
    } satisfies SellerSession),
  );
  window.dispatchEvent(new Event(LOCAL_SESSION_CHANGE));
}

export function authorizeDevBypassSession(): SellerSession {
  const session: SellerSession = {
    role: "seller",
    owner: "isabela",
    isDevBypass: true,
    email: DEV_BYPASS_EMAIL,
  };
  if (typeof window === "undefined") return session;
  window.localStorage.setItem(ADMIN_AUTH_KEY, "Isabela");
  window.localStorage.setItem(PANEL_PROFILE_KEY, "Isabela");
  window.localStorage.setItem(SELLER_SESSION_KEY, JSON.stringify(session));
  window.dispatchEvent(new Event(LOCAL_SESSION_CHANGE));
  return session;
}

export function clearAdminSession() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(ADMIN_AUTH_KEY);
  window.localStorage.removeItem(SELLER_SESSION_KEY);
  window.localStorage.setItem(PANEL_PROFILE_KEY, "Somente leitura");
  window.dispatchEvent(new Event(LOCAL_SESSION_CHANGE));
}

export function requireIsabelaProfile() {
  if (readPanelProfile() !== "Isabela") {
    throw new Error("Somente o perfil Isabela pode alterar estes dados.");
  }
}

export function readLocalSession<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw === null ? fallback : (JSON.parse(raw) as T);
  } catch {
    return fallback;
  }
}

export function writeLocalSession<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(key, JSON.stringify(value));
  window.dispatchEvent(new Event(LOCAL_SESSION_CHANGE));
}

export function removeLocalSession(key: string) {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(key);
  window.dispatchEvent(new Event(LOCAL_SESSION_CHANGE));
}

export function subscribeLocalSession(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(LOCAL_SESSION_CHANGE, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(LOCAL_SESSION_CHANGE, listener);
    window.removeEventListener("storage", listener);
  };
}
