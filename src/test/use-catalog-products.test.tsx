import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  listCatalogProducts: vi.fn(),
  channel: vi.fn(),
  on: vi.fn(),
  subscribe: vi.fn(),
  removeChannel: vi.fn(),
}));

vi.mock("@/lib/catalogSync", () => ({
  CATALOG_UPDATED_EVENT: "mimo:catalog-updated",
  listCatalogProducts: mocks.listCatalogProducts,
}));

vi.mock("@/lib/supabase", () => ({
  isCatalogSupabaseConfigured: true,
  supabase: {
    channel: mocks.channel,
    removeChannel: mocks.removeChannel,
  },
}));

import { useCatalogProducts } from "@/lib/useCatalogProducts";

describe("useCatalogProducts", () => {
  const realtimeChannel = {
    on: mocks.on,
    subscribe: mocks.subscribe,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mocks.listCatalogProducts.mockResolvedValue([]);
    mocks.channel.mockReturnValue(realtimeChannel);
    mocks.on.mockReturnValue(realtimeChannel);
    mocks.subscribe.mockReturnValue(realtimeChannel);
  });

  it("refetches on focus, visible-tab changes, and catalog-items realtime events", async () => {
    const originalVisibilityState = document.visibilityState;
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: "visible",
    });

    const { unmount } = renderHook(() => useCatalogProducts());
    await waitFor(() =>
      expect(mocks.listCatalogProducts).toHaveBeenCalledTimes(1),
    );
    expect(mocks.channel).toHaveBeenCalledWith("catalog-items-changes");
    expect(mocks.on).toHaveBeenCalledWith(
      "postgres_changes",
      { event: "*", schema: "public", table: "catalog_items" },
      expect.any(Function),
    );

    act(() => window.dispatchEvent(new Event("focus")));
    await waitFor(() =>
      expect(mocks.listCatalogProducts).toHaveBeenCalledTimes(2),
    );

    act(() => document.dispatchEvent(new Event("visibilitychange")));
    await waitFor(() =>
      expect(mocks.listCatalogProducts).toHaveBeenCalledTimes(3),
    );

    const onRealtimeChange = mocks.on.mock.calls[0]?.[2];
    expect(onRealtimeChange).toEqual(expect.any(Function));
    act(() => onRealtimeChange());
    await waitFor(() =>
      expect(mocks.listCatalogProducts).toHaveBeenCalledTimes(4),
    );

    unmount();
    Object.defineProperty(document, "visibilityState", {
      configurable: true,
      value: originalVisibilityState,
    });
    expect(mocks.removeChannel).toHaveBeenCalledWith(realtimeChannel);
  });
});
