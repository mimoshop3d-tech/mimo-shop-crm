import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Boxes,
  BriefcaseBusiness,
  Building2,
  ChartNoAxesCombined,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  House,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageOpen,
  Pin,
  Search,
  Settings,
  ShoppingBag,
  Store,
  Target,
  Bot,
  ListTodo,
  MessageCircle,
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
  DEV_BYPASS_EMAIL,
  readPanelProfile,
  readSellerSession,
  subscribeLocalSession,
} from "@/lib/local-session";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import {
  readCrmWorkspace,
  subscribeCrmWorkspace,
  type CrmWorkspaceData,
} from "@/lib/crm-workspace";

const PINNED_TABS_KEY = "mimo_pinned_tabs";
const SIDEBAR_COLLAPSED_KEY = "mimo_panel_sidebar_collapsed";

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
const consultations = {
  to: "/painel/$section",
  params: { section: "consultas" },
  path: "/painel/consultas",
  section: "consultas",
  label: "Consultas & Leads",
  icon: MessageCircle,
} as const;
const opportunities = {
  to: "/painel/$section",
  params: { section: "oportunidades" },
  path: "/painel/oportunidades",
  section: "oportunidades",
  label: "Orçamentos & Oportunidades",
  icon: Target,
} as const;
const finances = {
  to: "/painel/financas/empresa",
  path: "/painel/financas/empresa",
  section: "financas",
  label: "Finanças & Caixa",
  icon: WalletCards,
} as const;
const products = {
  to: "/painel/$section",
  params: { section: "produtos" },
  path: "/painel/produtos",
  section: "produtos",
  label: "Produtos, Kits & Catálogo",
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
  label: "Estoque & Materiais",
  icon: Boxes,
} as const;
const orders = {
  to: "/painel/$section",
  params: { section: "pedidos" },
  path: "/painel/pedidos",
  section: "pedidos",
  label: "Pedidos & Produção",
  icon: ClipboardList,
} as const;
const clients = {
  to: "/painel/$section",
  params: { section: "clientes" },
  path: "/painel/clientes",
  section: "clientes",
  label: "Clientes & Empresas",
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
const tasks = {
  to: "/painel/$section",
  params: { section: "tarefas" },
  path: "/painel/tarefas",
  section: "tarefas",
  label: "Tarefas & Retornos",
  icon: ListTodo,
} as const;
const automations = {
  to: "/painel/$section",
  params: { section: "automacoes" },
  path: "/painel/automacoes",
  section: "automacoes",
  label: "Automações & Regras",
  icon: Bot,
} as const;
const workspaceSettings = {
  ...settings,
  label: "Configurações & Prévia da Loja",
  icon: Building2,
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
    title: "Relacionamento e vendas",
    items: [consultations, opportunities, clients, orders],
  },
  { title: "Operação", items: [products, inventory, tasks, entrepreneurs] },
  {
    title: "Análise do negócio",
    items: [overview, finances, personalFinances, goals],
  },
  {
    title: "Configurações",
    items: [
      automations,
      workspaceSettings,
      marketplaces,
      publicMenu,
      storefront,
      simulations,
    ],
  },
];

const workspaceItems: readonly AppItem[] = [
  overview,
  consultations,
  opportunities,
  orders,
  clients,
  finances,
  personalFinances,
  products,
  inventory,
  tasks,
  automations,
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
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [search, setSearch] = useState("");
  const [globalSearch, setGlobalSearch] = useState("");
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [newMenuOpen, setNewMenuOpen] = useState(false);
  const [pinnedTabs, setPinnedTabs] = useState<string[]>([]);
  const [pinsLoaded, setPinsLoaded] = useState(false);
  const [activeProfile, setActiveProfile] = useState(readPanelProfile);
  const [sellerSession, setSellerSession] = useState(readSellerSession);
  const [crmWorkspace, setCrmWorkspace] = useState<CrmWorkspaceData>();
  const navigate = useNavigate();
  const pathname = useRouterState({
    select: (state) => normalizePath(state.location.pathname),
  });
  const panelData = usePanelData();
  const { requests } = panelData;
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
  const searchTerm = globalSearch.trim().toLocaleLowerCase("pt-BR");
  const globalResults =
    searchTerm.length < 2
      ? []
      : [
          ...panelData.clients.map((client) => ({
            label: client.name,
            detail: client.contact || client.origin || "Cliente",
            path: clients.path,
            haystack: `${client.name} ${client.contact ?? ""} ${client.origin ?? ""}`,
          })),
          ...panelData.orders.map((order) => {
            const client = panelData.clients.find(
              (item) => item.id === order.client_id,
            );
            const itemNames = panelData.orderItems
              .filter((item) => item.order_id === order.id)
              .map((item) => item.item_name)
              .join(" ");
            return {
              label: `Pedido #${order.order_number}`,
              detail: `${client?.name ?? "Cliente"} · ${itemNames || order.channel}`,
              path: orders.path,
              haystack: `${order.order_number} ${client?.name ?? ""} ${itemNames} ${order.channel}`,
            };
          }),
          ...panelData.products.map((product) => ({
            label: product.name,
            detail: `${product.category} · ${product.status}`,
            path: products.path,
            haystack: `${product.name} ${product.category} ${product.collection}`,
          })),
          ...panelData.requests.map((request) => ({
            label: request.customer_name,
            detail: `${request.product_name} · ${request.contact}`,
            path: consultations.path,
            haystack: `${request.customer_name} ${request.contact} ${request.product_name}`,
          })),
          ...(crmWorkspace?.companies ?? []).map((company) => ({
            label: company.name,
            detail: `${company.segment || "Empresa"} · ${company.contact || company.email}`,
            path: clients.path,
            haystack: `${company.name} ${company.segment} ${company.contact} ${company.email} ${company.cnpj}`,
          })),
          ...(crmWorkspace?.leads ?? []).map((lead) => ({
            label: lead.name,
            detail: `${lead.company || "Lead"} · ${lead.contact}`,
            path: consultations.path,
            haystack: `${lead.name} ${lead.company} ${lead.contact} ${lead.interest}`,
          })),
          ...(crmWorkspace?.opportunities ?? []).map((opportunity) => ({
            label: opportunity.title,
            detail: `${opportunity.company || "Oportunidade"} · ${opportunity.stage}`,
            path: opportunities.path,
            haystack: `${opportunity.title} ${opportunity.company} ${opportunity.channel} ${opportunity.productIdea}`,
          })),
        ]
          .filter((result) =>
            result.haystack.toLocaleLowerCase("pt-BR").includes(searchTerm),
          )
          .slice(0, 8);

  useEffect(() => {
    try {
      setSidebarCollapsed(
        window.localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === "true",
      );
    } catch (error) {
      console.error(
        "Não foi possível carregar a preferência da navegação.",
        error,
      );
      toast.error("Não foi possível carregar a preferência da navegação.");
    }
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

  useEffect(() => {
    const refreshCrm = () => {
      try {
        setCrmWorkspace(readCrmWorkspace());
      } catch (error) {
        console.error(
          "Não foi possível carregar os registros CRM para a busca.",
          error,
        );
        toast.error("A busca global não conseguiu carregar os registros CRM.");
      }
    };
    refreshCrm();
    return subscribeCrmWorkspace(refreshCrm);
  }, []);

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
    setSidebarOpen(false);
    setGlobalSearch("");
    setMobileSearchOpen(false);
  }

  function toggleSidebar() {
    const next = !sidebarCollapsed;
    try {
      window.localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      setSidebarCollapsed(next);
    } catch (error) {
      console.error(
        "Não foi possível salvar a preferência da navegação.",
        error,
      );
      toast.error("Não foi possível salvar a preferência da navegação.");
    }
  }

  function navigateToPath(path: string) {
    const item = workspaceItems.find((candidate) => candidate.path === path);
    if (!item) return;
    void navigate({
      to: item.to,
      params: "params" in item ? item.params : {},
    });
    setGlobalSearch("");
    setSidebarOpen(false);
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
    if (sellerSession?.email !== DEV_BYPASS_EMAIL) {
      const { error } = await supabase.auth.signOut();
      if (error) toast.error("Não foi possível encerrar a sessão remota.");
    }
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

  const sidebar = (
    <aside
      aria-label="Navegação do painel"
      className={`panel-sidebar ${sidebarCollapsed ? "w-[76px]" : "w-[240px]"}`}
    >
      <div className="flex items-center justify-between gap-2 px-3 pb-4">
        {!sidebarCollapsed && (
          <Brand to="/painel" className="min-w-0 [&_span]:truncate" />
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          onClick={toggleSidebar}
          aria-label={
            sidebarCollapsed ? "Expandir menu lateral" : "Recolher menu lateral"
          }
          title={sidebarCollapsed ? "Expandir menu" : "Recolher menu"}
        >
          {sidebarCollapsed ? (
            <ChevronRight className="size-4" />
          ) : (
            <ChevronLeft className="size-4" />
          )}
        </Button>
      </div>
      <nav className="space-y-5" aria-label="Áreas de trabalho">
        {appGroups.map((group) => (
          <section key={group.title} aria-label={group.title}>
            {!sidebarCollapsed && (
              <h2 className="px-4 pb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#74677E]">
                {group.title}
              </h2>
            )}
            <div className="space-y-1 px-2">
              {group.items.map((item) => {
                const active = item.path === pathname;
                return (
                  <Link
                    key={item.path}
                    to={item.to}
                    params={"params" in item ? item.params : {}}
                    onClick={() => selectSection(item.section)}
                    aria-current={active ? "page" : undefined}
                    title={sidebarCollapsed ? item.label : undefined}
                    className={`panel-sidebar-link ${
                      active ? "panel-sidebar-link-active" : ""
                    } ${sidebarCollapsed ? "justify-center px-0" : ""}`}
                  >
                    <item.icon
                      className="size-[18px] shrink-0"
                      strokeWidth={1.8}
                    />
                    {!sidebarCollapsed && (
                      <span className="truncate">{item.label}</span>
                    )}
                    {item.path === orders.path &&
                      newRequests > 0 &&
                      !sidebarCollapsed && (
                        <span className="ml-auto rounded-full bg-[#EFE4FA] px-2 py-0.5 text-[10px] font-bold text-[#3B195B]">
                          {newRequests}
                        </span>
                      )}
                  </Link>
                );
              })}
            </div>
          </section>
        ))}
      </nav>
    </aside>
  );

  return (
    <div className="panel-shell min-h-screen bg-background">
      <header className="sticky top-0 z-40 flex min-h-16 items-center gap-2 border-b border-[#E6E0EE] bg-white px-3 sm:gap-3 sm:px-5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="xl:hidden"
          aria-label="Abrir navegação do painel"
          onClick={() => setSidebarOpen(true)}
        >
          <Menu />
        </Button>
        {launcher}
        <div className="min-w-0 shrink-0">
          <Brand compact to="/painel" className="md:hidden" />
          <Brand to="/painel" className="hidden md:inline-flex" />
        </div>
        <div
          className={`relative ml-auto min-w-0 flex-1 px-2 md:block md:max-w-[420px] ${mobileSearchOpen ? "absolute left-0 right-0 top-16 z-50 block bg-white px-3 py-3 shadow-lg" : "hidden md:block"}`}
        >
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#74677E]" />
            <input
              type="search"
              value={globalSearch}
              onChange={(event) => setGlobalSearch(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && globalResults[0]) {
                  navigateToPath(globalResults[0].path);
                }
                if (event.key === "Escape") setGlobalSearch("");
              }}
              placeholder="Buscar cliente, WhatsApp, produto ou pedido..."
              aria-label="Busca global"
              className="h-10 w-full rounded-xl border border-[#E6E0EE] bg-[#FAF9F5] pl-10 pr-3 text-sm outline-none placeholder:text-[#74677E] focus:border-[#D8B9F2] focus:ring-2 focus:ring-[#D8B9F2]/40"
            />
          </label>
          {searchTerm.length >= 2 && (
            <div className="absolute left-2 right-2 top-12 z-50 overflow-hidden rounded-xl border border-[#3B195B]/10 bg-white p-1 shadow-xl">
              {globalResults.length > 0 ? (
                globalResults.map((result, index) => (
                  <button
                    key={`${result.path}-${result.label}-${index}`}
                    type="button"
                    onClick={() => navigateToPath(result.path)}
                    className="block w-full rounded-lg px-3 py-2 text-left hover:bg-[#EFE4FA]"
                  >
                    <span className="block truncate text-sm font-semibold text-[#3B195B]">
                      {result.label}
                    </span>
                    <span className="block truncate text-xs text-[#74677E]">
                      {result.detail}
                    </span>
                  </button>
                ))
              ) : (
                <p className="px-3 py-4 text-center text-sm text-[#74677E]">
                  Nenhum registro encontrado.
                </p>
              )}
            </div>
          )}
        </div>
        <div className="ml-auto flex min-w-0 items-center gap-1.5 sm:gap-3 md:ml-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label="Abrir busca global"
            onClick={() => setMobileSearchOpen((open) => !open)}
          >
            <Search />
          </Button>
          <div className="relative">
            <Button
              type="button"
              size="sm"
              className="bg-[#3B195B] text-white hover:bg-[#3B195B]/90"
              aria-expanded={newMenuOpen}
              onClick={() => setNewMenuOpen((open) => !open)}
            >
              <span className="text-base leading-none">+</span>
              <span className="hidden sm:inline">Novo</span>
            </Button>
            {newMenuOpen && (
              <div className="absolute right-0 top-11 z-50 w-56 rounded-xl border border-[#3B195B]/10 bg-white p-1 shadow-xl">
                {[
                  [consultations, "Nova Consulta"],
                  [opportunities, "Novo Orçamento"],
                  [orders, "Novo Pedido"],
                  [clients, "Novo Cliente"],
                  [tasks, "Nova Tarefa"],
                  [finances, "Novo Lançamento"],
                ].map(([item, label]) => {
                  const target = item as AppItem;
                  return (
                    <button
                      key={target.path}
                      type="button"
                      onClick={() => {
                        navigateToPath(target.path);
                        setNewMenuOpen(false);
                      }}
                      className="flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm font-medium text-[#3B195B] hover:bg-[#EFE4FA]"
                    >
                      <target.icon className="size-4" />
                      {label as string}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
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
            <a href="/loja" target="_blank" rel="noopener noreferrer">
              <span className="sm:hidden">Site</span>
              <span className="hidden sm:inline">Ver loja</span>
            </a>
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

      <div className="flex min-h-[calc(100vh-7rem)]">
        <div className="hidden shrink-0 xl:block">{sidebar}</div>
        {sidebarOpen && (
          <div
            className="fixed inset-0 z-[60] bg-[#251138]/35 xl:hidden"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setSidebarOpen(false);
            }}
          >
            <div className="h-full max-w-[min(86vw,320px)] overflow-y-auto bg-white p-3 shadow-2xl">
              <div className="mb-3 flex justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Fechar navegação"
                  onClick={() => setSidebarOpen(false)}
                >
                  <X />
                </Button>
              </div>
              {sidebar}
            </div>
          </div>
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
        <main className="mx-auto min-w-0 max-w-[1500px] flex-1 p-4 pb-16 sm:p-6 lg:p-8 xl:p-10">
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
    </div>
  );
}
