import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearAdminSession,
  readPanelProfile,
  readSellerSession,
  SELLER_SESSION_KEY,
} from "@/lib/local-session";
import {
  isAuthorizedSellerEmail,
  isIsabelaQuickLoginEnabled,
  readAuthorizedSellerSession,
  startIsabelaQuickLogin,
} from "@/lib/sellerAuth";

describe("autorização da vendedora", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.unstubAllEnvs();
  });

  it("ativa a sessão temporária de Isabela e autoriza a rota do painel", async () => {
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "true");

    expect(isIsabelaQuickLoginEnabled()).toBe(true);
    const quickSession = startIsabelaQuickLogin();
    expect(quickSession).toEqual({
      role: "seller",
      owner: "isabela",
      isDevBypass: true,
    });
    await expect(readAuthorizedSellerSession()).resolves.toEqual(quickSession);
    expect(JSON.parse(window.localStorage.getItem(SELLER_SESSION_KEY) ?? "{}")).toMatchObject({
      role: "seller",
      owner: "isabela",
      isDevBypass: true,
    });
    expect(readPanelProfile()).toBe("Isabela");

    clearAdminSession();
    expect(readSellerSession()).toBeNull();
    expect(readPanelProfile()).toBe("Somente leitura");
  });

  it("bloqueia o atalho quando a flag está desligada", () => {
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "false");

    expect(isIsabelaQuickLoginEnabled()).toBe(false);
    expect(() => startIsabelaQuickLogin()).toThrow("desativado");
    expect(readSellerSession()).toBeNull();
  });

  it("habilita o atalho em produção quando o Supabase não está configurado", async () => {
    vi.stubEnv("MODE", "production");
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "");
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");

    expect(isIsabelaQuickLoginEnabled()).toBe(true);
    const session = startIsabelaQuickLogin();
    expect(session.isDevBypass).toBe(true);
    await expect(readAuthorizedSellerSession()).resolves.toEqual(session);
    expect(readPanelProfile()).toBe("Isabela");
  });

  it("encerra um atalho local antigo quando o modo rápido é desligado", async () => {
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "true");
    startIsabelaQuickLogin();
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "false");
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");

    await expect(readAuthorizedSellerSession()).resolves.toBeNull();
    expect(readPanelProfile()).toBe("Somente leitura");
  });

  it("normaliza e valida a lista configurada de e-mails da vendedora", () => {
    vi.stubEnv("VITE_SELLER_EMAILS", "isabela@example.com, dona@example.com");

    expect(isAuthorizedSellerEmail(" Isabela@Example.com ")).toBe(true);
    expect(isAuthorizedSellerEmail("cliente@example.com")).toBe(false);
  });
});
