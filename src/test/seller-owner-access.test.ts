import { beforeEach, describe, expect, it, vi } from "vitest";
import { clearAdminSession } from "@/lib/local-session";

const { getSessionMock, rpcMock } = vi.hoisted(() => ({
  getSessionMock: vi.fn(),
  rpcMock: vi.fn(),
}));

vi.mock("@/integrations/supabase/client", () => ({
  isSupabaseConfigured: () => true,
  supabase: {
    auth: { getSession: getSessionMock },
    rpc: rpcMock,
  },
}));

import { readAuthorizedSellerSession } from "@/lib/sellerAuth";

describe("acesso ao painel administrativo", () => {
  beforeEach(() => {
    clearAdminSession();
    vi.stubEnv("VITE_DEV_BYPASS_AUTH", "");
    getSessionMock.mockReset();
    rpcMock.mockReset();
    getSessionMock.mockResolvedValue({
      data: {
        session: {
          user: {
            email: "someone@example.com",
            app_metadata: { role: "admin" },
            user_metadata: { isabela_admin: true },
          },
        },
      },
      error: null,
    });
  });

  it("nega acesso por metadados de função sem vínculo de proprietária no Supabase", async () => {
    rpcMock.mockResolvedValue({ data: false, error: null });

    await expect(readAuthorizedSellerSession()).resolves.toBeNull();
    expect(rpcMock).toHaveBeenCalledWith("claim_owner_access");
  });

  it("autoriza somente quando o Supabase confirma a conta proprietária", async () => {
    rpcMock.mockResolvedValue({ data: true, error: null });

    await expect(readAuthorizedSellerSession()).resolves.toMatchObject({
      role: "seller",
      owner: "isabela",
      email: "someone@example.com",
      isDevBypass: false,
    });
  });
});
