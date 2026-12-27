import { afterEach, describe, expect, it, vi } from "vitest";
import type { FinancialEntry, InventoryItem, InventoryMovement, Order } from "@/lib/business";
import { createMonthlyOverviewStatements, createOverviewPdf } from "@/lib/overview-pdf";
import { readPanelData } from "@/lib/local-panel";

function financeEntry(
  id: string,
  date: string,
  type: "income" | "expense",
  amount: number,
): FinancialEntry {
  return {
    id,
    user_id: "test",
    description: `Movimento ${id}`,
    entry_date: date,
    entry_type: type,
    category: type === "income" ? "Venda" : "Material",
    amount,
    channel: "Loja própria",
    notes: null,
    created_at: `${date}T12:00:00.000Z`,
    updated_at: `${date}T12:00:00.000Z`,
  };
}

function order(id: string, date: string, status: string): Order {
  return {
    id,
    user_id: "test",
    order_number: id,
    order_date: date,
    channel: "Mimo Shop",
    client_id: null,
    status,
    total_amount: 100,
    marketplace_fee_percentage: null,
    marketplace_fee_amount: null,
    personalization: {},
    proof_status: "pending",
    free_revision_used: false,
    photo_consent: false,
    photo_retention_until: null,
    notes: null,
    created_at: `${date}T12:00:00.000Z`,
    updated_at: `${date}T12:00:00.000Z`,
  };
}

function makePanelData() {
  const data = readPanelData();
  data.settings = { ...data.settings!, opening_balance: 1000 };
  data.finances = [
    financeEntry("sep-income", "2026-09-10", "income", 100),
    financeEntry("oct-expense", "2026-10-10", "expense", 20),
    financeEntry("nov-income", "2026-11-10", "income", 200),
    financeEntry("dec-income", "2026-12-10", "income", 300),
    financeEntry("dec-expense", "2026-12-11", "expense", 50),
  ];
  data.orders = [
    order("oct-order", "2026-10-05", "completed"),
    order("nov-order", "2026-11-05", "approved"),
    order("dec-order", "2026-12-05", "completed"),
  ];
  data.inventory = [
    {
      id: "filament",
      user_id: "test",
      name: "PLA branco",
      category: "filament",
      material_type: "PLA",
      color: "Branco",
      manufacturer: null,
      unit: "g",
      quantity_purchased: 1000,
      quantity_remaining: 900,
      minimum_quantity: null,
      total_cost: 100,
      notes: null,
      created_at: "2026-12-10T12:00:00.000Z",
      updated_at: "2026-12-10T12:00:00.000Z",
    } satisfies InventoryItem,
  ];
  data.movements = [
    {
      id: "consumption",
      user_id: "test",
      item_id: "filament",
      movement_type: "consumption",
      quantity: 100,
      reason: "Produção",
      created_at: "2026-12-12T12:00:00.000Z",
    } satisfies InventoryMovement,
  ];
  return data;
}

function readPdfText(blob: Blob) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result !== "string") {
        reject(new Error("O PDF não pôde ser lido."));
        return;
      }
      resolve(reader.result);
    };
    reader.onerror = () => reject(reader.error ?? new Error("Falha ao ler o PDF."));
    reader.readAsText(blob, "latin1");
  });
}

describe("exportação PDF da Visão Geral", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("consolida saldos, vendas e materiais por mês em folhas independentes", () => {
    const statements = createMonthlyOverviewStatements(
      makePanelData(),
      "last-three-months",
      new Date(2026, 11, 25, 12),
    );

    expect(statements.map(({ competence }) => competence)).toEqual([
      "Outubro/2026",
      "Novembro/2026",
      "Dezembro/2026",
    ]);
    expect(
      statements.map(({ openingBalance, closingBalance }) => [openingBalance, closingBalance]),
    ).toEqual([
      [1100, 1080],
      [1080, 1280],
      [1280, 1530],
    ]);
    expect(statements[2]).toMatchObject({
      income: 300,
      expenses: 50,
      netProfit: 250,
      orderCount: 1,
      completedSales: 1,
    });
    expect(statements[2]?.materials).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          name: "PLA branco",
          activity: "Compra registrada",
          quantity: 1000,
          amount: 100,
        }),
        expect.objectContaining({
          name: "PLA branco",
          activity: "Consumo",
          quantity: 100,
          amount: 10,
        }),
      ]),
    );
  });

  it("gera PDFs reais com uma folha no mês atual e três nos últimos meses", async () => {
    const data = makePanelData();
    const issuedAt = new Date(2026, 11, 25, 12);
    const logoDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=";

    const currentMonth = await readPdfText(
      createOverviewPdf(data, "current-month", issuedAt, logoDataUrl),
    );
    const lastThreeMonths = await readPdfText(
      createOverviewPdf(data, "last-three-months", issuedAt, logoDataUrl),
    );

    expect(currentMonth.startsWith("%PDF-")).toBe(true);
    expect(currentMonth.match(/\/Type \/Page\b/g)).toHaveLength(1);
    expect(lastThreeMonths.match(/\/Type \/Page\b/g)).toHaveLength(3);
    expect(currentMonth).toContain("Demonstrativo Mensal");
    expect(currentMonth).toContain("Dezembro/2026");
    expect(currentMonth).toContain("Saldo anterior");
    expect(currentMonth).toContain("HISTÓRICO DE MOVIMENTAÇÕES");
    expect(lastThreeMonths).toContain("Outubro/2026");
    expect(lastThreeMonths).toContain("Novembro/2026");
    expect(lastThreeMonths).toContain("Dezembro/2026");
    expect(currentMonth).not.toContain("Referência de custo");
  }, 15_000);

  it("gera uma página para cada mês escolhido, incluindo competências de anos diferentes", async () => {
    const data = makePanelData();
    const issuedAt = new Date(2026, 11, 25, 12);
    const logoDataUrl =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAAC0lEQVR4nGP4DwQACfsD/fteaysAAAAASUVORK5CYII=";

    const statements = createMonthlyOverviewStatements(data, ["2027-01", "2026-12"], issuedAt);
    const pdf = await readPdfText(
      createOverviewPdf(data, ["2027-01", "2026-12"], issuedAt, logoDataUrl),
    );

    expect(statements.map(({ competence }) => competence)).toEqual([
      "Dezembro/2026",
      "Janeiro/2027",
    ]);
    expect(pdf.match(/\/Type \/Page\b/g)).toHaveLength(2);
    expect(pdf).toContain("Dezembro/2026");
    expect(pdf).toContain("Janeiro/2027");
  }, 15_000);
});
