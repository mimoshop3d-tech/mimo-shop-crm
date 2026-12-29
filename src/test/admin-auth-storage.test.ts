import { beforeEach, describe, expect, it } from "vitest";
import {
  createAdminAuthStorage,
  getRememberedAdminEmail,
  saveAdminLoginPreference,
  shouldRememberAdminSession,
} from "@/integrations/supabase/adminAuthStorage";

describe("armazenamento da sessão administrativa", () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  it("mantém a sessão e o e-mail no armazenamento persistente por padrão", async () => {
    const storage = createAdminAuthStorage();

    expect(shouldRememberAdminSession()).toBe(true);
    saveAdminLoginPreference("dona@example.com", true);
    await storage.setItem("session", "persistent-session");

    expect(window.localStorage.getItem("session")).toBe("persistent-session");
    expect(window.sessionStorage.getItem("session")).toBeNull();
    expect(getRememberedAdminEmail()).toBe("dona@example.com");
  });

  it("mantém a sessão apenas nesta janela quando o usuário desmarca a opção", async () => {
    const storage = createAdminAuthStorage();
    saveAdminLoginPreference("dona@example.com", true);

    saveAdminLoginPreference("dona@example.com", false);
    await storage.setItem("session", "temporary-session");

    expect(shouldRememberAdminSession()).toBe(false);
    expect(window.sessionStorage.getItem("session")).toBe("temporary-session");
    expect(window.localStorage.getItem("session")).toBeNull();
    expect(getRememberedAdminEmail()).toBe("");
  });

  it("remove a sessão tanto do armazenamento persistente quanto do temporário", async () => {
    const storage = createAdminAuthStorage();
    window.localStorage.setItem("session", "persistent-session");
    window.sessionStorage.setItem("session", "temporary-session");

    await storage.removeItem("session");

    expect(window.localStorage.getItem("session")).toBeNull();
    expect(window.sessionStorage.getItem("session")).toBeNull();
  });
});
