import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Boxes,
  BriefcaseBusiness,
  ChartNoAxesCombined,
  ClipboardList,
  House,
  LayoutDashboard,
  LogOut,
  PackageOpen,
  Pin,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Target,
  UsersRound,
  WalletCards,
  X,
  type LucideIcon,
} from "lucide-react";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { usePanelData } from "./common";
import {
  clearAdminSession,
  readPanelProfile,
  readSellerSession,
  subscribeLocalSession,
} from "@/lib/local-session";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

const PINNED_TABS_KEY = "mimo_pinned_tabs";

type AppItem = {
  to:
    | "/painel"
    | "/painel/$section"
    | "/painel/financas/empresa"
    | "/painel/financas/pessoal"
    | "/painel/simulacoes";
  params?: { section: string };
  path: string;
  section: string;
  label: string;
  icon: LucideIcon;
};

const overview = {
  to: "/painel",
  path: "/painel",
  section: "overview",
  label: "Visão geral",
  icon: LayoutDashboard,
} as const;
const finances = {
  to: "/painel/financas/empresa",
  path: "/painel/financas/empresa",
  section: "financas",
  label: "Finanças da empresa",
  icon: WalletCards,
} as const;
const products = {
  to: "/painel/$section",
  params: { section: "produtos" },
  path: "/painel/produtos",
  section: "produtos",
  label: "Produtos e kits",
  icon: PackageOpen,
} as const;
const entrepreneurs = {
  to: "/painel/$section",
  params: { section: "empreendedores" },
  path: "/painel/empreendedores",
  section: "empreendedores",
  label: "Empreendedores",
  icon: BriefcaseBusiness,
} as const;
const inventory = {
  to: "/painel/$section",
  params: { section: "estoque" },
  path: "/painel/estoque",
  section: "estoque",
  label: "Estoque e materiais",
  icon: Boxes,
} as const;
const orders = {
  to: "/painel/$section",
  params: { section: "pedidos" },
  path: "/painel/pedidos",
  section: "pedidos",
  label: "Pedidos",
  icon: ClipboardList,
} as const;
const clients = {
  to: "/painel/$section",
  params: { section: "clientes" },
  path: "/painel/clientes",
  section: "clientes",
  label: "Clientes / CRM",
  icon: UsersRound,
} as const;
const goals = {
  to: "/painel/$section",
  params: { section: "metas" },
  path: "/painel/metas",
  section: "metas",
  label: "Metas",
  icon: Target,
} as const;
const marketplaces = {
  to: "/painel/$section",
  params: { section: "marketplaces" },
  path: "/painel/marketplaces",
  section: "marketplaces",
  label: "Marketplaces",
  icon: ShoppingBag,
} as const;
const settings = {
  to: "/painel/$section",
  params: { section: "configuracoes" },
  path: "/painel/configuracoes",
  section: "configuracoes",
  label: "Configurações",
  icon: Settings,
} as const;
const publicMenu = {
  to: "/painel/$section",
  params: { section: "menu-publico" },
  path: "/painel/menu-publico",
  section: "menu-publico",
  label: "Editar menu",
  icon: ClipboardList,
} as const;
const personalFinances = {
  to: "/painel/financas/pessoal",
  path: "/painel/financas/pessoal",
  section: "financas-pessoais",
  label: "Finanças pessoais",
  icon: ChartNoAxesCombined,
} as const;
const storefront = {
  to: "/painel/$section",
  params: { section: "site" },
  path: "/painel/site",
  section: "site",
  label: "Vitrine da loja",
  icon: Store,
} as const;
const simulations = {
  to: "/painel/simulacoes",
  path: "/painel/simulacoes",
  section: "simulacoes",
  label: "Simulações",
  icon: ChartNoAxesCombined,
} as const;

const appGroups: { title: string; items: readonly AppItem[] }[] = [
  {
    title: "Visão do negócio",
    items: [overview, finances, personalFinances, goals],
  },
  { title: "Operação", items: [products, entrepreneurs, inventory, orders] },
  {
    title: "Relacionamento e vendas",
    items: [clients, marketplaces, storefront],
  },
  { title: "Configurações", items: [settings, publicMenu, simulations] },
];

const workspaceItems: readonly AppItem[] = [
  overview,
  finances,
  personalFinances,
  products,
  inventory,
  orders,
  clients,
  goals,
  marketplaces,
  settings,
  publicMenu,
  storefront,
  simulations,
];

function normalizePath(path: string) {
  return path.length > 1 ? path.replace(/\/+$/, "") : path;
}

function isAppItem(value: unknown): value is string {
  return (
    typeof value === "string" &&
    workspaceItems.some((item) => item.path === value)
  );
}

export function PanelShell({ children }: { children: ReactNode }) {
  const [launcherOpen, setLauncherOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [pinnedTabs, setPinnedTabs] = useState<string[]>([]);
  const [pinsLoaded, setPinsLoaded] = useState(false);
  const [activeProfile, setActiveProfile] = useState(readPanelProfile);
  const [sellerSession, setSellerSession] = useState(readSellerSession);
  const navigate = useNavigate();
  const pathname = useRouterState({
    select: (state) => normalizePath(state.location.pathname),
  });
  const { requests } = usePanelData();
  const newRequests = requests.filter(
    (request) => request.status === "new",
  ).length;
  const activeItem = workspaceItems.find((item) => item.path === pathname);
  const pinnedItems = useMemo(
    () =>
      pinnedTabs.flatMap((path) => {
        const item = workspaceItems.find(
          (workspaceItem) => workspaceItem.path === path,
        );
        return item ? [item] : [];
      }),
    [pinnedTabs],
  );
  const visibleTabs =
    activeItem && !pinnedTabs.includes(activeItem.path)
      ? [...pinnedItems, activeItem]
      : pinnedItems;
  const filteredGroups = appGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) =>
        `${item.label} ${group.title}`
          .toLocaleLowerCase("pt-BR")
          .includes(search.trim().toLocaleLowerCase("pt-BR")),
      ),
    }))
    .filter((group) => group.items.length > 0);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(PINNED_TABS_KEY);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (!Array.isArray(parsed) || !parsed.every(isAppItem)) {
          throw new Error("A lista de abas fixadas tem um formato inválido.");
        }
        setPinnedTabs([...new Set(parsed)]);
      }
    } catch (error) {
      console.error("Não foi possível carregar as abas fixadas.", error);
      toast.error("Não foi possível carregar as abas fixadas.");
    } finally {
      setPinsLoaded(true);
    }
  }, []);

  useEffect(
    () =>
      subscribeLocalSession(() => {
        setActiveProfile(readPanelProfile());
        setSellerSession(readSellerSession());
      }),
    [],
  );

  function savePinnedTabs(nextTabs: string[]) {
    try {
      window.localStorage.setItem(PINNED_TABS_KEY, JSON.stringify(nextTabs));
      setPinnedTabs(nextTabs);
    } catch (error) {
      console.error("Não foi possível salvar as abas fixadas.", error);
      toast.error("Não foi possível salvar as abas fixadas.");
    }
  }

  function togglePinned(item: AppItem) {
    const nextTabs = pinnedTabs.includes(item.path)
      ? pinnedTabs.filter((path) => path !== item.path)
      : [...pinnedTabs, item.path];
    savePinnedTabs(nextTabs);
  }

  function selectSection(section: string) {
    window.localStorage.setItem("mimo3d-panel-section-v1", section);
    setLauncherOpen(false);
    setSearch("");
  }

  function closeActiveTab() {
    const nextItem = [...pinnedItems]
      .reverse()
      .find((item) => item.path !== activeItem?.path);
    if (nextItem) {
      void navigate({
        to: nextItem.to,
        params: "params" in nextItem ? nextItem.params : {},
      });
    } else {
      void navigate({ to: overview.to });
    }
  }

  async function signOut() {
    clearAdminSession();
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Não foi possível encerrar a sessão remota.");
    await navigate({ to: "/loja" });
  }

  async function exitDevEditMode() {
    clearAdminSession();
    const { error } = await supabase.auth.signOut();
    if (error) toast.error("Não foi possível encerrar a sessão remota.");
    await navigate({ to: "/entrar", search: { access: "denied" } });
  }

  const launcher = (
    <button
      type="button"
      aria-label={
        launcherOpen
          ? "Fechar lançador de aplicativos"
          : "Abrir lançador de aplicativos"
      }
      aria-expanded={launcherOpen}
      aria-haspopup="dialog"
      onClick={() => setLauncherOpen((open) => !open)}
      className="grid size-10 shrink-0 place-items-center rounded-lg text-[#3B2054] transition hover:bg-[#F2EDF5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B2054]"
    >
      <House className="size-5" strokeWidth={1.9} />
    </button>
  );

  return (
    <div className="panel-shell min-h-screen bg-background">
      <header className="sticky top-0 z-40 flex min-h-16 items-center gap-2 border-b border-[#E6E0EE] bg-white px-3 sm:gap-3 sm:px-5">
        {launcher}
        <div className="min-w-0 shrink-0">
          <Brand compact to="/painel" className="md:hidden" />
          <Brand to="/painel" className="hidden md:inline-flex" />
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-3">
          <span
            title={
              activeProfile === "Isabela"
                ? "Modo edição: Isabela"
                : `Perfil: ${activeProfile}`
            }
            className="max-w-16 truncate rounded-full bg-[#F2EDF5] px-2 py-1.5 text-[10px] font-semibold text-[#3B2054] sm:max-w-none sm:px-3 sm:text-xs"
          >
            <span className="sm:hidden">
              {activeProfile === "Isabela" ? "Isabela" : "Leitura"}
            </span>
            <span className="hidden sm:inline">
              {activeProfile === "Isabela"
                ? "Modo edição: Isabela"
                : `Perfil: ${activeProfile}`}
            </span>
          </span>
          <Button asChild variant="ghost" size="sm" className="px-2 sm:px-3">
            <Link to="/">
              <span className="sm:hidden">Site</span>
              <span className="hidden sm:inline">Site público</span>
            </Link>
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className="px-2 sm:px-3"
            onClick={sellerSession?.isDevBypass ? exitDevEditMode : signOut}
            aria-label={
              sellerSession?.isDevBypass ? "Sair do modo edição" : "Sair"
            }
          >
            <LogOut className="size-4" />
            <span className="hidden sm:inline">Sair</span>
          </Button>
        </div>
      </header>

      {pinsLoaded && (
        <nav
          aria-label="Abas de trabalho"
          className="sticky top-16 z-30 flex h-12 items-stretch gap-1 overflow-x-auto border-b border-[#E6E0EE] bg-white px-3 [scrollbar-width:thin] sm:px-5"
        >
          {visibleTabs.map((item) => {
            const isPinned = pinnedTabs.includes(item.path);
            const isActive = item.path === pathname;
            return (
              <div
                key={item.path}
                className={`group flex h-full shrink-0 items-center gap-1 border-b-2 px-2 ${
                  isActive
                    ? "border-[#C69FD5] bg-[#C69FD5]/15 text-[#3B2054]"
                    : isPinned
                      ? "border-transparent text-[#3B2054] hover:bg-[#F2EDF5]"
                      : "border-transparent text-[#665475] hover:bg-[#F8F5FA]"
                }`}
              >
                <Link
                  to={item.to}
                  params={"params" in item ? item.params : {}}
                  onClick={() => selectSection(item.section)}
                  aria-current={isActive ? "page" : undefined}
                  className="flex h-full max-w-48 items-center gap-2 text-sm font-semibold"
                >
                  <item.icon className="size-4 shrink-0" strokeWidth={1.8} />
                  <span className="max-w-36 truncate">{item.label}</span>
                </Link>
                <Button
                  type="button"
                  variant="ghost"
                  size="xs"
                  className={
                    isPinned ? "text-[#3B2054]" : "text-muted-foreground"
                  }
                  aria-label={
                    isPinned ? `Desafixar ${item.label}` : `Fixar ${item.label}`
                  }
                  title={isPinned ? "Desafixar" : "Fixar"}
                  onClick={() => togglePinned(item)}
                >
                  <Pin
                    className={`size-3 ${isPinned ? "fill-[#C69FD5]" : ""}`}
                  />
                  <span className="text-[10px]">
                    {isPinned ? "Fixado" : "Fixar"}
                  </span>
                </Button>
                {!isPinned && isActive && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label={`Fechar aba ${item.label}`}
                    onClick={closeActiveTab}
                  >
                    <X className="size-3" />
                  </Button>
                )}
              </div>
            );
          })}
        </nav>
      )}

      {launcherOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#3B2054]/20"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setLauncherOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-label="Lançador de aplicativos"
            className="absolute left-3 right-3 top-[4.25rem] max-h-[calc(100dvh-5rem)] overflow-y-auto rounded-2xl border border-[#E6E0EE] bg-white p-4 shadow-2xl sm:left-5 sm:right-auto sm:w-[min(44rem,calc(100vw-2.5rem))] sm:p-6"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-xl font-extrabold text-[#3B2054]">
                  Aplicativos
                </h2>
                <p className="mt-1 text-sm text-[#665475]">
                  Acesse as áreas do seu negócio.
                </p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                aria-label="Fechar lançador de aplicativos"
                onClick={() => setLauncherOpen(false)}
              >
                <X />
              </Button>
            </div>
            <label className="relative mb-5 block">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#665475]" />
              <input
                autoFocus
                type="search"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Buscar aplicativo..."
                aria-label="Buscar aplicativo"
                className="h-11 w-full rounded-lg border border-[#E6E0EE] bg-white pl-10 pr-3 text-sm outline-none placeholder:text-[#847791] focus:border-[#C69FD5] focus:ring-2 focus:ring-[#C69FD5]/30"
              />
            </label>
            <div className="space-y-5">
              {filteredGroups.map((group) => (
                <section key={group.title} aria-label={group.title}>
                  <h3 className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-[#665475]">
                    {group.title}
                  </h3>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {group.items.map((item) => (
                      <Link
                        key={item.path}
                        to={item.to}
                        params={"params" in item ? item.params : {}}
                        onClick={() => selectSection(item.section)}
                        className="flex min-h-14 items-center gap-3 rounded-xl border border-[#E6E0EE] bg-white p-3 text-left text-[#3B2054] transition hover:border-[#C69FD5] hover:bg-[#FAF9FC] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C69FD5]"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#C69FD5]/25 text-[#3B2054]">
                          <item.icon className="size-4" strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-semibold">
                            {item.label}
                          </span>
                          {item.path === orders.path && newRequests > 0 && (
                            <span className="mt-0.5 block text-xs text-[#665475]">
                              {newRequests}{" "}
                              {newRequests === 1
                                ? "pedido novo"
                                : "pedidos novos"}
                            </span>
                          )}
                        </span>
                      </Link>
                    ))}
                  </div>
                </section>
              ))}
              {filteredGroups.length === 0 && (
                <p className="rounded-lg bg-[#FAF9FC] px-4 py-6 text-center text-sm text-[#665475]">
                  Nenhum aplicativo encontrado.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {sellerSession?.isDevBypass ? (
        <div className="border-b border-[#E6E0EE] bg-[#F2EDF5] px-5 py-3 text-sm text-[#3B2054]">
          <span className="font-semibold">Modo edição ativo: Isabela</span>
        </div>
      ) : activeProfile !== "Isabela" ? (
        <div
          className="border-b border-[#E6E0EE] bg-white px-5 py-3 text-sm font-semibold text-[#3B2054]"
          role="status"
        >
          Perfil somente leitura: entre como Isabela para editar produtos,
          coleções, finanças, vitrine e aprovações de fotos.
        </div>
      ) : null}
      <main className="mx-auto max-w-[1500px] p-4 pb-16 sm:p-6 lg:p-8 xl:p-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6E0EE] bg-white px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#665475]">
              Painel de trabalho
            </p>
            <p className="mt-0.5 truncate font-display text-lg font-extrabold text-[#3B2054]">
              {activeItem?.label ?? "Painel"}
            </p>
          </div>
          {activeItem && (
            <Button
              type="button"
              variant={
                pinnedTabs.includes(activeItem.path) ? "secondary" : "outline"
              }
              size="sm"
              onClick={() => togglePinned(activeItem)}
              aria-label={
                pinnedTabs.includes(activeItem.path)
                  ? `Desafixar ${activeItem.label}`
                  : `Fixar ${activeItem.label}`
              }
            >
              <Pin
                className={
                  pinnedTabs.includes(activeItem.path) ? "fill-[#C69FD5]" : ""
                }
              />
              {pinnedTabs.includes(activeItem.path) ? "Fixado" : "Fixar"}
            </Button>
          )}
        </div>
        <div
          inert={activeProfile !== "Isabela"}
          aria-disabled={activeProfile !== "Isabela"}
        >
          {children}
        </div>
      </main>
    </div>
  );
}
