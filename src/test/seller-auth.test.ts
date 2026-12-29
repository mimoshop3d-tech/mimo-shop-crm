import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  authorizeIsabelaQuickSession,
  clearAdminSession,
  readPanelProfile,
  readSellerSession,
} from "@/lib/local-session";
import {
  isAuthorizedSellerEmail,
  isDevBypassAuthEnabled,
  isIsabelaQuickLoginEnabled,
  readAuthorizedSellerSession,
  startDevBypassLogin,
  startIsabelaQuickLogin,
} from "@/lib/sellerAuth";

describe("autorização da vendedora", () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.unstubAllEnvs();
    vi.stubEnv("VITE_DEV_BYPASS_AUTH", "");
  });

  it("não autoriza o painel por uma sessão local, mesmo com a flag de atalho", async () => {
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "true");

    expect(isIsabelaQuickLoginEnabled()).toBe(false);
    expect(() => startIsabelaQuickLogin()).toThrow("desativado");
    await expect(readAuthorizedSellerSession()).resolves.toBeNull();
    expect(readSellerSession()).toBeNull();
    expect(readPanelProfile()).toBe("Somente leitura");
  });

  it("bloqueia o atalho quando a flag está desligada", () => {
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "false");

    expect(isIsabelaQuickLoginEnabled()).toBe(false);
    expect(() => startIsabelaQuickLogin()).toThrow("desativado");
    expect(readSellerSession()).toBeNull();
  });

  it("mantém o painel fechado em produção quando o Supabase não está configurado", async () => {
    vi.stubEnv("MODE", "production");
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "");
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");

    expect(isIsabelaQuickLoginEnabled()).toBe(false);
    expect(() => startIsabelaQuickLogin()).toThrow("desativado");
    await expect(readAuthorizedSellerSession()).resolves.toBeNull();
    expect(readPanelProfile()).toBe("Somente leitura");
  });

  it("encerra um atalho local antigo quando o modo rápido é desligado", async () => {
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "true");
    authorizeIsabelaQuickSession();
    vi.stubEnv("VITE_ALLOW_ISABELA_QUICK_LOGIN", "false");
    vi.stubEnv("VITE_SUPABASE_URL", "");
    vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "");

    await expect(readAuthorizedSellerSession()).resolves.toBeNull();
    expect(readPanelProfile()).toBe("Somente leitura");
  });

  it("permite visualizar o painel com uma sessão mockada apenas em desenvolvimento", async () => {
    vi.stubEnv("DEV", true);
    vi.stubEnv("VITE_DEV_BYPASS_AUTH", "true");

    expect(isDevBypassAuthEnabled()).toBe(true);
    await expect(readAuthorizedSellerSession()).resolves.toMatchObject({
      role: "seller",
      owner: "isabela",
      email: "preview@mimoshop.local",
      isDevBypass: true,
    });
    expect(readPanelProfile()).toBe("Isabela");

    clearAdminSession();
    expect(startDevBypassLogin()).toMatchObject({
      email: "preview@mimoshop.local",
      isDevBypass: true,
    });
  });

  it("não habilita o modo Preview em produção, mesmo com a flag definida", async () => {
    vi.stubEnv("DEV", false);
    vi.stubEnv("VITE_DEV_BYPASS_AUTH", "true");

    expect(isDevBypassAuthEnabled()).toBe(false);
    expect(() => startDevBypassLogin()).toThrow("só pode ser usado");
    await expect(readAuthorizedSellerSession()).resolves.toBeNull();
  });

  it("normaliza e valida a lista configurada de e-mails da vendedora", () => {
    vi.stubEnv("VITE_SELLER_EMAILS", "isabela@example.com, dona@example.com");

    expect(isAuthorizedSellerEmail(" Isabela@Example.com ")).toBe(true);
    expect(isAuthorizedSellerEmail("cliente@example.com")).toBe(false);
  });
});
