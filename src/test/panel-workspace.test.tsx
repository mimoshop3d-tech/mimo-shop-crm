import {
  createElement,
  type AnchorHTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PanelShell } from "@/components/panel/shell";
import { authorizeAdminSession } from "@/lib/local-session";

const routerState = vi.hoisted(() => {
  let pathname = "/painel/produtos";
  const listeners = new Set<() => void>();
  return {
    pathname: () => pathname,
    subscribe: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    navigate: (nextPath: string) => {
      pathname = nextPath;
      listeners.forEach((listener) => listener());
    },
    reset: (nextPath: string) => {
      pathname = nextPath;
    },
  };
});

vi.mock("@tanstack/react-router", async () => {
  const React = await vi.importActual<typeof import("react")>("react");
  function routePath(to: string, params?: { section: string }) {
    return to === "/painel/$section" ? `/painel/${params?.section ?? ""}` : to;
  }

  function LinkMock({
    to,
    params,
    onClick,
    children,
    ...anchorProps
  }: AnchorHTMLAttributes<HTMLAnchorElement> & {
    to: string;
    params?: { section: string };
    children: ReactNode;
  }) {
    const href = routePath(to, params);
    return createElement(
      "a",
      {
        ...anchorProps,
        href,
        onClick: (event: MouseEvent<HTMLAnchorElement>) => {
          event.preventDefault();
          onClick?.(event);
          routerState.navigate(href);
        },
      },
      children,
    );
  }

  return {
    Link: LinkMock,
    useNavigate:
      () =>
      async ({ to, params }: { to: string; params?: { section: string } }) => {
        routerState.navigate(routePath(to, params));
      },
    useRouterState: ({
      select,
    }: {
      select: (state: { location: { pathname: string } }) => unknown;
    }) =>
      select({
        location: {
          pathname: React.useSyncExternalStore(
            routerState.subscribe,
            routerState.pathname,
            routerState.pathname,
          ),
        },
      }),
  };
});

describe("abas do painel de trabalho", () => {
  beforeEach(() => {
    window.localStorage.clear();
    authorizeAdminSession();
    routerState.reset("/painel/produtos");
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("abre aplicativos, fixa uma aba e restaura a fixação após remontar", () => {
    const firstView = render(
      <PanelShell>
        <p>Conteúdo do painel</p>
      </PanelShell>,
    );

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir lançador de aplicativos" }),
    );
    const launcher = screen.getByRole("dialog", {
      name: "Lançador de aplicativos",
    });
    const launcherLabels = within(launcher)
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(launcherLabels).toEqual(
      expect.arrayContaining([
        "Visão geral",
        "Finanças & Caixa",
        "Produtos, Kits & Catálogo",
        "Empreendedores",
        "Estoque & Materiais",
        "Pedidos & Produção",
        "Clientes & Empresas",
        "Consultas & Leads",
        "Orçamentos & Oportunidades",
        "Metas",
        "Tarefas & Retornos",
        "Automações & Regras",
        "Marketplaces",
        "Configurações & Prévia da Loja",
        "Editar menu",
      ]),
    );

    fireEvent.click(
      within(launcher).getByRole("link", { name: /Produtos, Kits & Catálogo/ }),
    );
    fireEvent.click(
      within(screen.getByRole("main")).getByRole("button", {
        name: "Fixar Produtos, Kits & Catálogo",
      }),
    );
    expect(
      JSON.parse(window.localStorage.getItem("mimo_pinned_tabs") ?? "[]"),
    ).toEqual(["/painel/produtos"]);

    fireEvent.click(
      screen.getByRole("button", { name: "Abrir lançador de aplicativos" }),
    );
    const reopenedLauncher = screen.getByRole("dialog", {
      name: "Lançador de aplicativos",
    });
    fireEvent.click(
      within(reopenedLauncher).getByRole("link", {
        name: /Finanças & Caixa/,
      }),
    );
    expect(
      screen.getByRole("navigation", { name: "Abas de trabalho" }),
    ).toHaveTextContent("Finanças & Caixa");
    expect(
      screen.getByRole("navigation", { name: "Abas de trabalho" }),
    ).toHaveTextContent("Produtos, Kits & Catálogo");

    firstView.unmount();
    render(
      <PanelShell>
        <p>Conteúdo do painel</p>
      </PanelShell>,
    );
    expect(
      screen.getByRole("button", {
        name: "Desafixar Produtos, Kits & Catálogo",
      }),
    ).toBeInTheDocument();
  });
});
