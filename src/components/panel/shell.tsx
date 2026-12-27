import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import {
  LayoutDashboard,
  WalletCards,
  PackageOpen,
  Boxes,
  ClipboardList,
  UsersRound,
  Target,
  Settings,
  ShoppingBag,
  Menu,
  X,
  LogOut,
  Sparkles,
  ListChecks,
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

const navigation = [
  { to: "/painel", label: "Visão geral", icon: LayoutDashboard, end: true },
  {
    to: "/painel/financas/empresa",
    label: "Finanças da empresa",
    icon: WalletCards,
  },
  {
    to: "/painel/$section",
    params: { section: "produtos" },
    label: "Produtos e kits",
    icon: PackageOpen,
  },
  {
    to: "/painel/$section",
    params: { section: "empreendedores" },
    label: "Empreendedores",
    icon: Sparkles,
  },
  {
    to: "/painel/$section",
    params: { section: "estoque" },
    label: "Estoque e materiais",
    icon: Boxes,
  },
  { to: "/painel/$section", params: { section: "pedidos" }, label: "Pedidos", icon: ClipboardList },
  {
    to: "/painel/$section",
    params: { section: "clientes" },
    label: "Clientes / CRM",
    icon: UsersRound,
  },
  { to: "/painel/$section", params: { section: "metas" }, label: "Metas", icon: Target },
  {
    to: "/painel/$section",
    params: { section: "marketplaces" },
    label: "Marketplaces",
    icon: ShoppingBag,
  },
  {
    to: "/painel/$section",
    params: { section: "menu-publico" },
    label: "Editar Menu",
    icon: ListChecks,
  },
  {
    to: "/painel/$section",
    params: { section: "configuracoes" },
    label: "Configurações",
    icon: Settings,
  },
] as const;

export function PanelShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [activeProfile, setActiveProfile] = useState(readPanelProfile);
  const [sellerSession, setSellerSession] = useState(readSellerSession);
  const navigate = useNavigate();
  const { requests } = usePanelData();
  const newRequests = requests.filter((request) => request.status === "new").length;

  useEffect(
    () =>
      subscribeLocalSession(() => {
        setActiveProfile(readPanelProfile());
        setSellerSession(readSellerSession());
      }),
    [],
  );

  function selectSection(section: string) {
    window.localStorage.setItem("mimo3d-panel-section-v1", section);
    setOpen(false);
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

  const nav = (
    <>
      <div className="px-5 pb-6 pt-5">
        <Brand to="/painel" />
      </div>
      <nav className="flex-1 space-y-1 overflow-y-auto px-3 pb-5" aria-label="Menu do painel">
        {navigation.map((item) => (
          <Link
            key={item.label}
            to={item.to}
            params={"params" in item ? item.params : {}}
            activeOptions={{ exact: "end" in item && item.end }}
            activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
            onClick={() => selectSection("params" in item ? item.params.section : "overview")}
            className="flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm font-semibold text-sidebar-foreground transition-colors hover:bg-sidebar-accent/70"
          >
            <item.icon className="size-4 shrink-0" strokeWidth={1.8} />
            <span className="min-w-0 flex-1 truncate">{item.label}</span>
            {"params" in item && item.params.section === "pedidos" && newRequests > 0 && (
              <span className="grid size-5 place-items-center rounded-full bg-primary text-[10px] text-primary-foreground">
                {newRequests}
              </span>
            )}
          </Link>
        ))}
      </nav>
      <div className="border-t p-4">
        <button
          onClick={signOut}
          className="mt-2 flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-muted-foreground hover:bg-muted"
        >
          <LogOut className="size-4" />
          Sair do painel
        </button>
      </div>
    </>
  );

  return (
    <div className="min-h-screen bg-background lg:grid lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-[260px] flex-col border-r bg-sidebar lg:flex">
        {nav}
      </aside>
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            className="absolute inset-0 bg-foreground/30"
            onClick={() => setOpen(false)}
            aria-label="Fechar menu"
          />
          <aside className="relative flex h-full w-[86%] max-w-[320px] flex-col bg-sidebar shadow-xl">
            {nav}
          </aside>
        </div>
      )}
      <div className="min-w-0 lg:col-start-2">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setOpen(true)}
            aria-label="Abrir menu"
            className="lg:hidden"
          >
            <Menu />
            <span>Menu</span>
          </Button>
          <Brand compact to="/painel" />
          <div className="ml-auto flex items-center gap-1">
            <Button asChild variant="outline" size="sm" className="px-2 sm:px-3">
              <Link to="/">
                <span className="sm:hidden">Site</span>
                <span className="hidden sm:inline">Site público</span>
              </Link>
            </Button>
          </div>
        </header>
        {sellerSession?.isDevBypass ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3B2054]/15 bg-[#FDFDC9] px-5 py-3 text-sm text-[#3B2054]">
            <span className="font-semibold">Modo edição: Isabela</span>
            <Button
              variant="outline"
              size="sm"
              className="border-[#3B2054]/30 text-[#3B2054]"
              onClick={exitDevEditMode}
            >
              Sair do modo edição
            </Button>
          </div>
        ) : activeProfile !== "Isabela" ? (
          <div
            className="border-b border-[#3B2054]/15 bg-[#C69FD5]/30 px-5 py-3 text-sm font-semibold text-[#3B2054]"
            role="status"
          >
            Perfil somente leitura: entre como Isabela para editar produtos, coleções, finanças,
            vitrine e aprovações de fotos.
          </div>
        ) : null}
        <main className="mx-auto max-w-[1500px] p-4 pb-16 sm:p-6 lg:p-8 xl:p-10">
          <div className="mb-6 hidden items-center justify-end gap-2 text-sm text-muted-foreground lg:flex">
            <span className="font-semibold text-foreground">Área privada</span>
          </div>
          <div inert={activeProfile !== "Isabela"} aria-disabled={activeProfile !== "Isabela"}>
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
