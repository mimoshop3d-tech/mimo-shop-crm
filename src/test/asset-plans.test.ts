import { beforeEach, describe, expect, it } from "vitest";
import { localPanelActions, readPanelData, resetLocalPanel } from "@/lib/local-panel";
import { authorizeAdminSession } from "@/lib/local-session";

describe("asset plans persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
    authorizeAdminSession();
    resetLocalPanel();
  });

  it("persists plan edits and manual payments", async () => {
    await localPanelActions.saveAssetPlan({
      data: {
        id: "printer-plan",
        name: "Impressora 3D",
        kind: "printer",
        totalAmount: 5000,
      },
    });
    await localPanelActions.addAssetPayment({
      data: {
        planId: "printer-plan",
        paymentDate: "2026-12-19",
        amount: 1250,
        note: "Entrada",
      },
    });

    const plan = readPanelData().assetPlans?.find((item) => item.id === "printer-plan");
    expect(plan?.total_amount).toBe(5000);
    expect(plan?.payments).toHaveLength(1);
    expect(plan?.payments[0]?.amount).toBe(1250);
  });

  it("deletes a manual payment without changing the plan total", async () => {
    await localPanelActions.addAssetPayment({
      data: {
        planId: "printer-plan",
        paymentDate: "2026-12-19",
        amount: 500,
        note: null,
      },
    });
    const payment = readPanelData().assetPlans?.[0]?.payments[0];
    expect(payment).toBeDefined();

    await localPanelActions.deleteAssetPayment({
      data: { planId: "printer-plan", paymentId: payment!.id },
    });

    const plan = readPanelData().assetPlans?.find((item) => item.id === "printer-plan");
    expect(plan?.payments).toEqual([]);
    expect(plan?.total_amount).toBe(0);
  });

  it("sincroniza uma parcela editável com Finanças sem duplicar o mesmo mês", async () => {
    await localPanelActions.saveAssetPlan({
      data: {
        id: "printer-plan",
        name: "Impressora 3D",
        kind: "printer",
        totalAmount: 5000,
        installmentAmount: 400,
      },
    });
    const payment = {
      planId: "printer-plan",
      monthReference: "2026-12",
      paymentDate: "2026-12-24",
      dueDay: 24,
      repeatMonthly: true,
      amount: 400,
      note: "Parcela da impressora",
    };

    await localPanelActions.addAssetPayment({ data: payment });
    await localPanelActions.addAssetPayment({ data: { ...payment, amount: 350 } });

    const data = readPanelData();
    const plan = data.assetPlans?.find((item) => item.id === "printer-plan");
    const linkedEntries = data.finances.filter((entry) =>
      entry.source_key?.startsWith("asset-parcela:printer-plan-2026-12:2026-12"),
    );
    expect(plan?.payments).toHaveLength(1);
    expect(plan?.payments[0]).toMatchObject({
      amount: 350,
      payment_date: "2026-12-24",
      parcel_id: "printer-plan-2026-12",
      month_reference: "2026-12",
    });
    expect(plan?.paid_installments).toBe(1);
    expect(plan?.due_day).toBe(24);
    expect(plan?.repeat_monthly).toBe(true);
    expect(linkedEntries).toHaveLength(1);
    expect(linkedEntries[0]).toMatchObject({
      entry_date: "2026-12-24",
      entry_type: "expense",
      amount: 350,
      recurrence: "monthly",
    });
  });
});
