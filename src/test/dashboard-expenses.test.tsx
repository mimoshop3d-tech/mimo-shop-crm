import { useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "@/components/panel/dashboard";
import { formatMoney } from "@/lib/business";
import { expenseCategory } from "@/lib/finance-categories";
import {
  localPanelActions,
  readPanelData,
  resetLocalPanel,
  updatePanelData,
} from "@/lib/local-panel";
import { authorizeAdminSession } from "@/lib/local-session";

function expectCardValue(label: string, amount: number) {
  const labelElement = screen.getByText(label);
  const cardText = labelElement.parentElement?.parentElement?.textContent ?? "";
  expect(cardText.replace(/\s/g, "")).toContain(
    formatMoney(amount).replace(/\s/g, ""),
  );
}

async function addEntry(
  date: string,
  description: string,
  type: "income" | "expense",
  category: string,
  amount: number,
) {
  await localPanelActions.saveFinancialEntry({
    data: {
      description,
      entryDate: date,
      entryType: type,
      category,
      amount,
      notes: null,
    },
  });
}

describe("visão geral e detalhamento de despesas", () => {
  beforeEach(async () => {
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    window.localStorage.clear();
    authorizeAdminSession();
    resetLocalPanel();
    updatePanelData((current) => ({
      ...current,
      settings: { ...current.settings!, opening_balance: 500 },
    }));
    await addEntry("2026-11-12", "Venda de novembro", "income", "Venda", 100);
    await addEntry("2026-11-15", "Frete de novembro", "expense", "Frete", 20);
    await addEntry("2026-12-02", "Venda de dezembro", "income", "Venda", 250);
    await addEntry(
      "2026-12-04",
      "Filamento PLA Lilás 1kg",
      "expense",
      "Filamento",
      10,
    );
    await addEntry("2026-12-08", "Ferramentas", "expense", "Ferramentas", 30);
  });

  it("recalcula o mês selecionado e reflete inclusão e edição das despesas no caixa", async () => {
    function MonthHarness() {
      const [month, setMonth] = useState("2026-11");
      return <DashboardPage month={month} onMonthChange={setMonth} />;
    }

    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <MonthHarness />
      </QueryClientProvider>,
    );
    expectCardValue("Saldo atual", 580);
    expectCardValue("Receita Líquida — novembro", 80);

    fireEvent.change(screen.getByLabelText("Mês da visão geral"), {
      target: { value: "2026-12" },
    });
    await waitFor(() => expectCardValue("Saldo atual", 790));
    expectCardValue("Receita Bruta — dezembro", 250);
    expectCardValue("Receita Líquida — dezembro", 210);

    fireEvent.click(
      screen.getByRole("button", { name: /Despesas de dezembro/i }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Nova despesa" }));
    fireEvent.change(
      screen.getByPlaceholderText("Ex.: Filamento PLA Lilás 1kg"),
      {
        target: { value: "Caixas de envio kraft" },
      },
    );
    fireEvent.change(screen.getByPlaceholderText("0,00"), {
      target: { value: "12" },
    });
    fireEvent.change(screen.getByLabelText("Categoria"), {
      target: { value: "Embalagem" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar despesa" }));
    await screen.findByText("Caixas de envio kraft");
    expectCardValue("Total gasto no mês", 52);

    fireEvent.click(
      screen.getByRole("button", { name: "Editar Filamento PLA Lilás 1kg" }),
    );
    fireEvent.change(screen.getByPlaceholderText("0,00"), {
      target: { value: "15" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Salvar despesa" }));
    await waitFor(() => expectCardValue("Total gasto no mês", 57));

    fireEvent.click(screen.getByRole("button", { name: /Visão Geral/i }));
    await waitFor(() => expectCardValue("Saldo atual", 773));
    expectCardValue("Receita Líquida — dezembro", 193);
    expectCardValue("Despesas — dezembro", 57);
    expect(
      readPanelData().finances.some(
        (entry) => entry.description === "Caixas de envio kraft",
      ),
    ).toBe(true);
  });

  it("mapeia categorias antigas para o rateio financeiro padrão", () => {
    expect(expenseCategory("frete de envio")).toBe("Frete / Logística");
    expect(expenseCategory("manutenção de ferramentas")).toBe(
      "Ferramentas / Manutenção",
    );
    expect(expenseCategory("categoria não padronizada")).toBe("Outros");
  });
});
