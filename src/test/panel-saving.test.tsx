import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CatalogPage } from "@/components/panel/catalog";
import { PrinterPlanCard } from "@/components/panel/asset-plans";
import { EntrepreneursPage } from "@/components/panel/entrepreneurs";
import { CatalogSyncNotice } from "@/components/panel/common";
import { KitReturnsCostsTable, KitReviewPanel } from "@/components/kit-catalog";
import { localPanelActions, readPanelData, resetLocalPanel } from "@/lib/local-panel";
import { authorizeAdminSession } from "@/lib/local-session";

vi.mock("@/lib/catalogSync", () => ({
  CATALOG_SYNC_ERROR_EVENT: "mimo:catalog-sync-error",
  CATALOG_SYNC_SUCCESS_EVENT: "mimo:catalog-sync-success",
  CATALOG_UPDATED_EVENT: "mimo:catalog-updated",
  ensureCatalogImageUrl: vi.fn(async (image: string) => image),
  loadCatalogLayout: vi.fn(async () => null),
  saveCatalogProducts: vi.fn(async () => []),
  saveCatalogLayout: vi.fn(async () => {}),
  listCatalogProducts: vi.fn(async () => []),
  uploadProductImage: vi.fn(async (file: File) => `https://images.example/${file.name}`),
  upsertCatalogProduct: vi.fn(async (product: unknown) => product),
  syncCatalogProduct: vi.fn(async (product: unknown) => product),
}));

describe("salvamento do painel da vendedora", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    authorizeAdminSession();
    resetLocalPanel();
    const { listCatalogProducts } = await import("@/lib/catalogSync");
    vi.mocked(listCatalogProducts).mockImplementation(async () => readPanelData().products);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("salva alterações de Empreendedores e exibe a data persistida", async () => {
    vi.spyOn(Date.prototype, "toISOString").mockReturnValue("2026-12-24T12:00:00.000Z");
    render(<EntrepreneursPage />);

    fireEvent.change(screen.getByDisplayValue("Sua marca merece um mimo que fica."), {
      target: { value: "Mimos para sua marca" },
    });
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar mudanças" })[0]!);

    await waitFor(() => {
      expect(readPanelData().entrepreneursContent?.heroTitle).toBe("Mimos para sua marca");
    });
    expect(await screen.findByText("Atualização: 24/12/2026")).toBeInTheDocument();
    expect(window.localStorage.getItem("mimo3d-panel-local-v1")).toContain("Mimos para sua marca");
  });

  it("exibe a mensagem real de erro da sincronização do catálogo", async () => {
    render(<CatalogSyncNotice />);

    window.dispatchEvent(
      new CustomEvent("mimo:catalog-sync-error", {
        detail: { message: "row-level security policy bloqueou o upsert" },
      }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "row-level security policy bloqueou o upsert",
    );
  });

  it("abre os componentes do painel com formatos inválidos no armazenamento dos kits", () => {
    window.localStorage.setItem("mimo3d-kit-edits-v1", '{"unexpected":true}');
    window.localStorage.setItem("mimo3d-kit-review-v1", "null");

    render(
      <>
        <KitReturnsCostsTable />
        <KitReviewPanel />
      </>,
    );

    expect(screen.getByRole("table")).toBeInTheDocument();
    expect(screen.getAllByText("Sugestão aprovada")).not.toHaveLength(0);
  });

  it("abre o editor em uma página rolável e salva pelo botão destacado do topo", async () => {
    vi.spyOn(Date.prototype, "toISOString").mockReturnValue("2026-12-24T12:00:00.000Z");
    const queryClient = new QueryClient();
    render(
      <QueryClientProvider client={queryClient}>
        <CatalogPage collection="all" status="all" onFilters={() => {}} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Salvar tudo" }));
    expect(await screen.findByText("Atualização: 24/12/2026")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Novo produto ou kit/ }));
    const dialog = screen.getByRole("dialog");
    const fieldset = dialog.querySelector("fieldset");
    const footer = dialog.querySelector("form > div:last-child");
    expect(dialog).toHaveClass("fixed", "inset-0", "overflow-y-auto");
    expect(fieldset).toHaveClass("space-y-5", "px-5", "py-5");
    expect(fieldset).not.toHaveClass("overflow-y-auto");
    expect(footer).toHaveClass("sticky", "bottom-0");

    fireEvent.change(dialog.querySelector("input")!, {
      target: { value: "Produto salvo pelo topo" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar mudanças" }));

    await waitFor(() => {
      expect(
        readPanelData().products.some((product) => product.name === "Produto salvo pelo topo"),
      ).toBe(true);
    });
    const { syncCatalogProduct } = await import("@/lib/catalogSync");
    expect(syncCatalogProduct).toHaveBeenCalledWith(
      expect.objectContaining({ name: "Produto salvo pelo topo", id: expect.any(String) }),
    );
    expect(await screen.findByText("Atualização: 24/12/2026")).toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("não altera o espelho local quando a gravação no Supabase falha", async () => {
    const { syncCatalogProduct } = await import("@/lib/catalogSync");
    vi.mocked(syncCatalogProduct).mockRejectedValueOnce(
      new Error("Falha de gravação no Supabase"),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogPage collection="all" status="all" onFilters={() => {}} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Novo produto ou kit/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(dialog.querySelector("input")!, {
      target: { value: "Item sem gravação remota" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar mudanças" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Falha de gravação no Supabase",
    );
    expect(
      readPanelData().products.some(
        (item) => item.name === "Item sem gravação remota",
      ),
    ).toBe(false);
  });

  it("fecha o editor e descarta alterações que não foram salvas", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogPage collection="all" status="all" onFilters={() => {}} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Novo produto ou kit/ }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(dialog.querySelector("input")!, {
      target: { value: "Rascunho não salvo" },
    });

    fireEvent.click(within(dialog).getByRole("button", { name: "Voltar ao catálogo" }));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(readPanelData().products.some((product) => product.name === "Rascunho não salvo")).toBe(
      false,
    );
  });

  it("edita e persiste o título do catálogo com opção de restaurar o padrão", () => {
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogPage collection="all" status="all" onFilters={() => {}} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Editar título" }));
    const title = screen.getByRole("textbox", { name: "Título do catálogo" });
    fireEvent.change(title, { target: { value: "Catálogo" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar título do catálogo" }));

    expect(readPanelData().catalogTitle).toBe("Catálogo");
    expect(window.localStorage.getItem("mimo3d-panel-local-v1")).toContain(
      '"catalogTitle":"Catálogo"',
    );
    expect(screen.getByRole("heading", { name: "Catálogo" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Editar título" }));
    fireEvent.click(screen.getByRole("button", { name: "Restaurar título padrão" }));
    expect(readPanelData().catalogTitle).toBe("Catálogo em construção");
  });

  it("normaliza preço com vírgula em moeda BRL e salva o valor numérico", async () => {
    const view = render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogPage collection="all" status="all" onFilters={() => {}} />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Novo produto ou kit/ }));
    const dialog = screen.getByRole("dialog");
    const fields = dialog.querySelectorAll('input[inputmode="decimal"]');
    const price = fields[0]!;
    fireEvent.change(price, { target: { value: "109,9" } });
    fireEvent.blur(price);
    expect(price).toHaveValue("R$ 109,90");
    fireEvent.change(screen.getByText("Largura (cm)").parentElement!.querySelector("input")!, {
      target: { value: "10" },
    });
    fireEvent.change(screen.getByText("Altura (cm)").parentElement!.querySelector("input")!, {
      target: { value: "20" },
    });
    fireEvent.change(screen.getByText("Profundidade (cm)").parentElement!.querySelector("input")!, {
      target: { value: "5" },
    });

    fireEvent.change(dialog.querySelector("input")!, {
      target: { value: "Produto com preço formatado" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Salvar mudanças" }));

    await waitFor(() => {
      expect(
        readPanelData().products.find((product) => product.name === "Produto com preço formatado"),
      ).toMatchObject({
        sale_price: 109.9,
        dimensions: "Largura 10 · altura 20 · profundidade 5 cm",
      });
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

    view.unmount();
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CatalogPage collection="all" status="all" onFilters={() => {}} />
      </QueryClientProvider>,
    );
    const card = (
      await screen.findByRole("heading", { name: "Produto com preço formatado" })
    ).closest("article")!;
    fireEvent.click(within(card).getByRole("button", { name: "Editar" }));
    expect(screen.getByText("Largura (cm)").parentElement!.querySelector("input")).toHaveValue(10);
    expect(screen.getByText("Altura (cm)").parentElement!.querySelector("input")).toHaveValue(20);
    expect(screen.getByText("Profundidade (cm)").parentElement!.querySelector("input")).toHaveValue(
      5,
    );
  });

  it("adiciona e exclui várias fotos na galeria de Empreendedores e persiste a capa", async () => {
    vi.stubGlobal(
      "createImageBitmap",
      vi.fn(async () => ({ width: 40, height: 40, close: vi.fn() })),
    );
    const canvasContext = {
      fillStyle: "#FDFDC9",
      fillRect(_x: number, _y: number, _width: number, _height: number) {},
      drawImage(
        _image: CanvasImageSource,
        _x: number,
        _y: number,
        _width: number,
        _height: number,
      ) {},
    };
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      ...canvasContext,
    } as CanvasRenderingContext2D);
    vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((callback) => {
      callback(new Blob(["compactada"], { type: "image/jpeg" }));
    });

    render(<EntrepreneursPage />);
    const cardName = "Flora Pocket — Chaveiro Porta-Anel";
    const fileInput = screen.getByLabelText(`Enviar foto para ${cardName}`);
    fireEvent.change(fileInput, {
      target: {
        files: [
          new File(["foto 1"], "frente.png", { type: "image/png" }),
          new File(["foto 2"], "detalhe.png", { type: "image/png" }),
        ],
      },
    });

    await waitFor(() => {
      expect(screen.getByRole("img", { name: `Foto 3 de ${cardName}` })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: `Excluir foto 1 de ${cardName}` }));
    fireEvent.click(screen.getAllByRole("button", { name: "Salvar mudanças" })[0]!);

    await waitFor(() => {
      const saved = readPanelData().entrepreneursContent?.items[0];
      expect(saved?.images).toHaveLength(2);
      expect(saved?.image).toBe(saved?.images?.[0]);
    });
    expect(
      readPanelData().products.find((product) => product.category === "Empreendedores"),
    ).toMatchObject({
      is_b2b: true,
      sale_price: null,
      usage_limits: "Orçamento sob consulta.",
      safety_notes: "Arte e amostra devem ser aprovadas antes do início da produção.",
      pending_tests: "Imagens meramente ilustrativas.",
    });
    const { syncCatalogProduct } = await import("@/lib/catalogSync");
    expect(syncCatalogProduct).toHaveBeenCalledWith(
      expect.objectContaining({ category: "Empreendedores", is_b2b: true }),
    );
  });

  it("abre o registro de parcela sem sinal de mais duplicado e sincroniza o mês escolhido", async () => {
    await localPanelActions.saveAssetPlan({
      data: {
        id: "printer-plan",
        name: "Impressora 3D",
        kind: "printer",
        totalAmount: 5000,
        installmentCount: 10,
        installmentAmount: 400,
      },
    });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <PrinterPlanCard />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole("button", { name: "Registrar parcela paga" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(dialog.querySelector('input[type="number"]')!, {
      target: { value: "400" },
    });
    fireEvent.change(dialog.querySelector('input[type="month"]')!, {
      target: { value: "2026-12" },
    });
    fireEvent.change(dialog.querySelectorAll('input[type="number"]')[1]!, {
      target: { value: "24" },
    });
    fireEvent.click(within(dialog).getByRole("checkbox"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Registrar" }));

    await waitFor(() => {
      const data = readPanelData();
      expect(data.assetPlans?.[0]?.payments[0]).toMatchObject({
        amount: 400,
        payment_date: "2026-12-24",
      });
      expect(
        data.finances.find((entry) => entry.source_key?.startsWith("asset-parcela:")),
      ).toMatchObject({
        entry_date: "2026-12-24",
        amount: 400,
        recurrence: "monthly",
      });
    });
  });
});
