import { describe, expect, it } from "vitest";
import {
  calculateBalance,
  catalogPriceLabel,
  contributionPerOrder,
  estimatedProductCost,
  goalProgress,
} from "@/lib/business";

describe("Regras financeiras", () => {
  it("mostra somente orçamento B2B ou o preço confirmado", () => {
    expect(catalogPriceLabel({ is_b2b: true, sale_price: null })).toBe(
      "Orçamento sob consulta",
    );
    expect(catalogPriceLabel({ is_b2b: false, sale_price: null })).toBe(
      "Dados incompletos",
    );
    expect(catalogPriceLabel({ is_b2b: false, sale_price: "" })).toBe(
      "Dados incompletos",
    );
    expect(catalogPriceLabel({ is_b2b: false, sale_price: 0 })).toContain(
      "0,00",
    );
  });

  it("calcula saldo inicial + entradas - saídas sem confundir com lucro", () => {
    expect(
      calculateBalance(100, [
        { entry_type: "income", amount: 50 },
        { entry_type: "expense", amount: 20 },
        { entry_type: "income", amount: 25 },
      ]),
    ).toBe(155);
  });

  it("não calcula custo estimado quando algum custo está ausente", () => {
    expect(
      estimatedProductCost({
        material_cost: 10,
        finishing_cost: null,
        packaging_cost: 2,
        other_cost: 0,
      }),
    ).toBeNull();
    expect(
      estimatedProductCost({
        material_cost: 10,
        finishing_cost: 1,
        packaging_cost: 2,
        other_cost: 0,
      }),
    ).toBe(13);
  });

  it("só mostra progresso da meta depois da confirmação", () => {
    expect(
      goalProgress({
        confirmed: false,
        current_amount: 10000,
        target_amount: 100000,
      }),
    ).toBeNull();
    expect(
      goalProgress({
        confirmed: true,
        current_amount: 10000,
        target_amount: 100000,
      }),
    ).toBe(10);
  });

  it("calcula contribuição apenas com dados completos e sem duplicar taxas", () => {
    expect(contributionPerOrder(100, 30, 10, null)).toBe(60);
    expect(contributionPerOrder(100, null, 10, null)).toBeNull();
    expect(contributionPerOrder(100, 30, 10, 5)).toBeNull();
  });
});
