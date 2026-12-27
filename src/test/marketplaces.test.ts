import { beforeEach, describe, expect, it } from "vitest";
import { readMarketplaceEntries } from "@/lib/marketplaces";

const STORAGE_KEY = "mimo3d-marketplace-entries-v1";

describe("dados locais de marketplaces", () => {
  beforeEach(() => window.localStorage.clear());

  it("usa uma lista vazia quando o armazenamento não contém uma lista", () => {
    window.localStorage.setItem(STORAGE_KEY, '{"unexpected":true}');
    expect(readMarketplaceEntries()).toEqual([]);
  });

  it("ignora entradas incompletas sem descartar entradas válidas", () => {
    const entry = {
      id: "order-1",
      channel: "Shopee",
      order_date: "2026-12-27",
      order_number: "123",
      gross_revenue: 25,
      fee_percentage: null,
      fixed_fee: null,
      shipping: 0,
      production_cost: 8,
      plan: null,
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify([null, { id: "incomplete" }, entry]));

    expect(readMarketplaceEntries()).toEqual([entry]);
  });
});
