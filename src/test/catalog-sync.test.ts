import { beforeEach, describe, expect, it, vi } from "vitest";
import { readPanelData, resetLocalPanel } from "@/lib/local-panel";
import { authorizeAdminSession } from "@/lib/local-session";

vi.mock("@/lib/supabase", () => ({
  isCatalogSupabaseConfigured: false,
  requireCatalogSupabaseConfig: () => {
    throw new Error(
      "Integração do catálogo indisponível: configure VITE_SUPABASE_URL e VITE_SUPABASE_ANON_KEY.",
    );
  },
  supabase: {},
}));

describe("sincronização do catálogo", () => {
  beforeEach(() => {
    window.localStorage.clear();
    authorizeAdminSession();
    resetLocalPanel();
  });

  it("não usa dados locais como fallback e informa quando o Supabase não está configurado", async () => {
    const { CATALOG_UPDATED_EVENT, listCatalogProducts, syncCatalogProduct } =
      await import("@/lib/catalogSync");
    const listener = vi.fn();
    const product = readPanelData().products[0]!;
    window.addEventListener(CATALOG_UPDATED_EVENT, listener);

    await expect(listCatalogProducts()).rejects.toThrow("VITE_SUPABASE_URL");
    await expect(syncCatalogProduct(product)).rejects.toThrow(
      "VITE_SUPABASE_URL",
    );
    expect(listener).not.toHaveBeenCalled();

    window.removeEventListener(CATALOG_UPDATED_EVENT, listener);
  });
});
