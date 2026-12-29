import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardPage } from "@/components/panel/dashboard";
import { localPanelActions, resetLocalPanel } from "@/lib/local-panel";
import { authorizeAdminSession } from "@/lib/local-session";

function renderDashboard() {
  const queryClient = new QueryClient();
  return render(
    <QueryClientProvider client={queryClient}>
      <DashboardPage month="2026-12" onMonthChange={() => {}} />
    </QueryClientProvider>,
  );
}

describe("dashboards editáveis", () => {
  beforeEach(() => {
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
  });

  it("salva uma nova visão e persiste widgets redimensionáveis", async () => {
    renderDashboard();
    fireEvent.click(screen.getByRole("button", { name: "Editar dashboard" }));
    fireEvent.change(screen.getByLabelText("Nome da nova visão"), {
      target: { value: "Acompanhamento de campanhas" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Criar visão" }));
    fireEvent.change(screen.getByLabelText("Widget para adicionar"), {
      target: { value: "pipeline" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Adicionar widget" }));
    fireEvent.click(screen.getByRole("button", { name: "Ampliar" }));

    const saved = JSON.parse(
      window.localStorage.getItem("mimo_dashboard_layouts_v1") ?? "{}",
    ) as Record<
      string,
      { name: string; widgets: { id: string; wide: boolean }[] }
    >;
    const createdView = Object.values(saved).find(
      (view) => view.name === "Acompanhamento de campanhas",
    );

    expect(createdView?.widgets).toEqual([{ id: "pipeline", wide: true }]);
    expect(
      screen.getAllByText("Potencial em orçamentos").length,
    ).toBeGreaterThan(0);
  });

  it("abre a lista dos lançamentos que compõem um indicador", async () => {
    await localPanelActions.saveFinancialEntry({
      data: {
        description: "Venda de dezembro",
        entryDate: "2026-12-02",
        entryType: "income",
        category: "Venda",
        amount: 250,
        notes: null,
      },
    });
    renderDashboard();

    fireEvent.click(screen.getByRole("button", { name: /Saldo atual/i }));

    expect(
      await screen.findByText("Movimentações até o mês selecionado"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Venda de dezembro/)).toBeInTheDocument();
  });
});
