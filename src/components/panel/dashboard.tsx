import { useEffect, useState, type ReactNode } from "react";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Plus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { calculateBalance, formatMoney, sumEntries } from "@/lib/business";
import { expenseCategory, expenseCategories } from "@/lib/finance-categories";
import { readCrmWorkspace } from "@/lib/crm-workspace";
import { ExpensesDashboard } from "./expenses-dashboard";
import { PageHeader, PanelSection, StatCard, usePanelData } from "./common";
import { toast } from "sonner";

type DashboardWidgetId =
  | "balance"
  | "income"
  | "expenses"
  | "net"
  | "pipeline"
  | "orders"
  | "consultations"
  | "low-stock"
  | "cashflow"
  | "expense-breakdown";

type DashboardWidget = { id: DashboardWidgetId; wide: boolean };
type DashboardView = { name: string; widgets: DashboardWidget[] };
type DashboardLayouts = Record<string, DashboardView>;
type Drilldown = { title: string; records: string[] };

const widgetLabels: Record<DashboardWidgetId, string> = {
  balance: "Saldo atual",
  income: "Dinheiro recebido",
  expenses: "Despesas registradas",
  net: "Resultado do período",
  pipeline: "Potencial em orçamentos",
  orders: "Faturamento confirmado",
  consultations: "Consultas recebidas",
  "low-stock": "Materiais com estoque baixo",
  cashflow: "Fluxo de caixa",
  "expense-breakdown": "Despesas por categoria",
};

const initialLayouts: DashboardLayouts = {
  overview: {
    name: "Visão Geral",
    widgets: [
      { id: "balance", wide: false },
      { id: "income", wide: false },
      { id: "expenses", wide: false },
      { id: "net", wide: false },
      { id: "pipeline", wide: false },
      { id: "orders", wide: false },
      { id: "cashflow", wide: true },
      { id: "expense-breakdown", wide: true },
    ],
  },
  sales: {
    name: "Vendas & Funil",
    widgets: [
      { id: "pipeline", wide: false },
      { id: "consultations", wide: false },
      { id: "orders", wide: false },
    ],
  },
  finance: {
    name: "Financeiro",
    widgets: [
      { id: "balance", wide: false },
      { id: "income", wide: false },
      { id: "expenses", wide: false },
      { id: "net", wide: false },
      { id: "cashflow", wide: true },
      { id: "expense-breakdown", wide: true },
    ],
  },
  production: {
    name: "Estoque & Produção",
    widgets: [
      { id: "low-stock", wide: false },
      { id: "orders", wide: false },
      { id: "consultations", wide: false },
    ],
  },
};

const DASHBOARD_LAYOUTS_KEY = "mimo_dashboard_layouts_v1";

function isWidgetId(value: unknown): value is DashboardWidgetId {
  return typeof value === "string" && value in widgetLabels;
}

function safeLayouts(value: unknown): DashboardLayouts | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value))
    return undefined;
  const layouts: DashboardLayouts = {};
  for (const [id, candidate] of Object.entries(value)) {
    if (!candidate || typeof candidate !== "object" || Array.isArray(candidate))
      continue;
    const view = candidate as Record<string, unknown>;
    if (typeof view["name"] !== "string" || !Array.isArray(view["widgets"]))
      continue;
    const widgets = view["widgets"].flatMap((widget) => {
      if (!widget || typeof widget !== "object" || Array.isArray(widget))
        return [];
      const item = widget as Record<string, unknown>;
      return isWidgetId(item["id"])
        ? [{ id: item["id"], wide: item["wide"] === true }]
        : [];
    });
    layouts[id] = { name: view["name"], widgets };
  }
  return Object.keys(layouts).length > 0 ? layouts : undefined;
}

function monthLabel(
  month: string,
  options: Intl.DateTimeFormatOptions = { month: "long" },
) {
  return new Date(`${month}-01T12:00:00`).toLocaleDateString("pt-BR", options);
}

function shiftMonth(month: string, offset: number) {
  const date = new Date(`${month}-01T12:00:00`);
  date.setMonth(date.getMonth() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export function DashboardPage({
  month,
  onMonthChange,
}: {
  month: string;
  onMonthChange: (month: string) => void;
}) {
  const data = usePanelData();
  const [showExpenses, setShowExpenses] = useState(false);
  const [layouts, setLayouts] = useState<DashboardLayouts>(initialLayouts);
  const [dashboardId, setDashboardId] = useState("overview");
  const [editing, setEditing] = useState(false);
  const [newDashboardName, setNewDashboardName] = useState("");
  const [widgetToAdd, setWidgetToAdd] = useState<DashboardWidgetId>("pipeline");
  const [drilldown, setDrilldown] = useState<Drilldown>();
  const [channelFilter, setChannelFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [collectionFilter, setCollectionFilter] = useState("all");
  const [crmOpportunities, setCrmOpportunities] = useState<
    {
      id: string;
      title: string;
      stage: string;
      estimatedValue: number | null;
      channel: string;
      productIdea: string;
    }[]
  >([]);
  const [crmLoadError, setCrmLoadError] = useState<string>();

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(DASHBOARD_LAYOUTS_KEY);
      if (raw) {
        const loaded = safeLayouts(JSON.parse(raw) as unknown);
        if (!loaded)
          throw new Error("O formato dos dashboards salvos é inválido.");
        setLayouts({ ...initialLayouts, ...loaded });
      }
    } catch (error) {
      console.error("Não foi possível carregar os dashboards salvos.", error);
      toast.error("Não foi possível carregar os dashboards salvos.");
    }
    try {
      const crm = readCrmWorkspace();
      setCrmOpportunities(
        crm.opportunities.map(
          ({ id, title, stage, estimatedValue, channel, productIdea }) => ({
            id,
            title,
            stage,
            estimatedValue,
            channel,
            productIdea,
          }),
        ),
      );
      setCrmLoadError(undefined);
    } catch (error) {
      setCrmLoadError(
        error instanceof Error ? error.message : "Erro ao carregar o pipeline.",
      );
    }
  }, []);

  const now = new Date();
  const selectedMonth =
    month ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthName = monthLabel(selectedMonth);
  const monthEntries = data.finances.filter(
    (entry) =>
      entry.entry_date.slice(0, 7) === selectedMonth &&
      (channelFilter === "all" || entry.channel === channelFilter),
  );
  const entriesThroughMonth = data.finances.filter(
    (entry) =>
      entry.entry_date.slice(0, 7) <= selectedMonth &&
      (channelFilter === "all" || entry.channel === channelFilter),
  );
  const openingBalance = data.settings?.opening_balance ?? 0;
  const balance = calculateBalance(openingBalance, entriesThroughMonth);
  const income = sumEntries(monthEntries, "income");
  const expenses = sumEntries(monthEntries, "expense");
  const netRevenue = income - expenses;
  const monthlyExpenses = monthEntries.filter(
    (entry) => entry.entry_type === "expense",
  );
  const expenseTotals = expenseCategories
    .map((category) => ({
      category,
      amount: monthlyExpenses
        .filter((entry) => expenseCategory(entry.category) === category)
        .reduce((total, entry) => total + entry.amount, 0),
    }))
    .filter((entry) => entry.amount > 0)
    .sort((left, right) => right.amount - left.amount);
  const history = Array.from({ length: 6 }, (_, index) => {
    const monthKey = shiftMonth(selectedMonth, index - 5);
    const entries = data.finances.filter(
      (entry) => entry.entry_date.slice(0, 7) === monthKey,
    );
    return {
      month: monthLabel(monthKey, { month: "short", year: "2-digit" }),
      monthKey,
      receita: sumEntries(entries, "income"),
      despesas: sumEntries(entries, "expense"),
    };
  });
  const dashboard = layouts[dashboardId] ?? Object.values(layouts)[0]!;
  const pipelineRecords = crmOpportunities.filter(
    (opportunity) =>
      !["Aprovada", "Perdida"].includes(opportunity.stage) &&
      (channelFilter === "all" || opportunity.channel === channelFilter) &&
      (statusFilter === "all" || opportunity.stage === statusFilter) &&
      (collectionFilter === "all" ||
        opportunity.productIdea
          .toLocaleLowerCase("pt-BR")
          .includes(collectionFilter.toLocaleLowerCase("pt-BR"))),
  );
  const pipelinePotential = pipelineRecords.reduce(
    (total, opportunity) => total + (opportunity.estimatedValue ?? 0),
    0,
  );
  const confirmedOrders = data.orders
    .filter(
      (order) =>
        order.order_date.slice(0, 7) === selectedMonth &&
        order.status !== "cancelled",
    )
    .filter(
      (order) =>
        (channelFilter === "all" || order.channel === channelFilter) &&
        (statusFilter === "all" || order.status === statusFilter) &&
        (collectionFilter === "all" ||
          data.orderItems.some(
            (item) =>
              item.order_id === order.id &&
              (item.item_name
                .toLocaleLowerCase("pt-BR")
                .includes(collectionFilter.toLocaleLowerCase("pt-BR")) ||
                data.products.some(
                  (product) =>
                    product.id === item.product_id &&
                    product.category === collectionFilter,
                )),
          )),
    );
  const confirmedOrderAmount = confirmedOrders.reduce(
    (total, order) => total + (order.total_amount ?? 0),
    0,
  );
  const monthConsultations = data.requests
    .filter((request) => request.created_at.slice(0, 7) === selectedMonth)
    .filter(
      (request) =>
        (channelFilter === "all" ||
          ("origin" in request && request.origin === channelFilter)) &&
        (statusFilter === "all" || request.status === statusFilter) &&
        (collectionFilter === "all" || request.collection === collectionFilter),
    );
  const lowStockItems = data.inventory.filter(
    (item) =>
      item.minimum_quantity !== null &&
      item.quantity_remaining <= item.minimum_quantity &&
      (collectionFilter === "all" || item.category === collectionFilter),
  );
  const availableWidgets = Object.keys(widgetLabels) as DashboardWidgetId[];
  const channelOptions = [
    ...new Set([
      ...data.finances
        .map((entry) => entry.channel)
        .filter((value): value is string => Boolean(value)),
      ...data.orders.map((order) => order.channel),
      ...data.requests.flatMap((request) =>
        "origin" in request && typeof request.origin === "string"
          ? [request.origin]
          : [],
      ),
      ...crmOpportunities.map((opportunity) => opportunity.channel),
    ]),
  ].sort();
  const statusOptions = [
    ...new Set([
      ...data.orders.map((order) => order.status),
      ...data.requests.map((request) => request.status),
      ...crmOpportunities.map((opportunity) => opportunity.stage),
    ]),
  ].sort();
  const collectionOptions = [
    ...new Set([
      ...data.products.map((product) => product.category),
      ...data.requests.map((request) => request.collection),
      ...data.inventory.map((item) => item.category),
    ]),
  ].sort();

  function saveLayouts(next: DashboardLayouts, successMessage?: string) {
    try {
      window.localStorage.setItem(DASHBOARD_LAYOUTS_KEY, JSON.stringify(next));
      setLayouts(next);
      if (successMessage) toast.success(successMessage);
    } catch (error) {
      console.error("Não foi possível salvar o dashboard.", error);
      toast.error("Não foi possível salvar o dashboard.");
    }
  }

  function updateWidgets(widgets: DashboardWidget[]) {
    saveLayouts({
      ...layouts,
      [dashboardId]: { ...dashboard, widgets },
    });
  }

  function openDrilldown(title: string, records: string[]) {
    setDrilldown({ title, records });
  }

  function drilldownFor(widget: DashboardWidgetId) {
    switch (widget) {
      case "balance":
        return openDrilldown(
          "Movimentações até o mês selecionado",
          entriesThroughMonth.map(
            (entry) =>
              `${entry.entry_date} · ${entry.description} · ${formatMoney(entry.amount)}`,
          ),
        );
      case "income":
        return openDrilldown(
          "Entradas registradas no mês",
          monthEntries
            .filter((entry) => entry.entry_type === "income")
            .map(
              (entry) =>
                `${entry.entry_date} · ${entry.description} · ${formatMoney(entry.amount)}`,
            ),
        );
      case "net":
        return openDrilldown(
          "Entradas e despesas do mês",
          monthEntries.map(
            (entry) =>
              `${entry.entry_date} · ${entry.description} · ${formatMoney(entry.amount)}`,
          ),
        );
      case "pipeline":
        return openDrilldown(
          "Orçamentos em aberto (previsão)",
          pipelineRecords.map(
            (item) =>
              `${item.title} · ${item.stage} · ${formatMoney(item.estimatedValue)}`,
          ),
        );
      case "orders":
        return openDrilldown(
          "Pedidos confirmados no mês",
          confirmedOrders.map(
            (order) =>
              `#${order.order_number} · ${order.status} · ${formatMoney(order.total_amount)}`,
          ),
        );
      case "consultations":
        return openDrilldown(
          "Consultas recebidas no mês",
          monthConsultations.map(
            (request) =>
              `${request.created_at.slice(0, 10)} · ${request.customer_name} · ${request.product_name}`,
          ),
        );
      case "low-stock":
        return openDrilldown(
          "Materiais com estoque baixo",
          lowStockItems.map(
            (item) =>
              `${item.name} · ${item.quantity_remaining} ${item.unit} (mínimo ${item.minimum_quantity} ${item.unit})`,
          ),
        );
      case "expenses":
        setShowExpenses(true);
        return;
      case "cashflow":
        return openDrilldown(
          "Lançamentos dos seis meses do gráfico",
          data.finances
            .filter(
              (entry) =>
                entry.entry_date.slice(0, 7) >= history[0]!.monthKey &&
                entry.entry_date.slice(0, 7) <= selectedMonth,
            )
            .map(
              (entry) =>
                `${entry.entry_date} · ${entry.description} · ${formatMoney(entry.amount)}`,
            ),
        );
      case "expense-breakdown":
        return openDrilldown(
          "Despesas por categoria",
          monthlyExpenses.map(
            (entry) =>
              `${expenseCategory(entry.category)} · ${entry.description} · ${formatMoney(entry.amount)}`,
          ),
        );
    }
  }

  function renderWidget(widget: DashboardWidgetId): ReactNode {
    switch (widget) {
      case "balance":
        return (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => drilldownFor(widget)}
          >
            <StatCard
              label="Saldo atual"
              value={formatMoney(balance)}
              detail={`Saldo acumulado até ${monthName} de ${selectedMonth.slice(0, 4)}`}
              icon={<Banknote />}
            />
          </button>
        );
      case "income":
        return (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => drilldownFor(widget)}
          >
            <StatCard
              label={`Receita Bruta — ${monthName}`}
              value={formatMoney(income)}
              detail={`${monthEntries.filter((entry) => entry.entry_type === "income").length} entradas registradas`}
              icon={<TrendingUp />}
              tone="sage"
            />
          </button>
        );
      case "expenses":
        return (
          <button
            type="button"
            onClick={() => drilldownFor(widget)}
            className="w-full rounded-3xl border-2 border-[#D8B9F2] bg-white p-5 text-left text-[#3B195B] shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
            aria-label={`Despesas de ${monthName}: ${formatMoney(expenses)}. Clique para detalhar.`}
          >
            <div className="flex items-start justify-between gap-3">
              <p className="text-sm font-semibold text-[#3B195B]/70">{`Despesas — ${monthName}`}</p>
              <span className="grid size-9 place-items-center rounded-xl bg-[#D8B9F2]/40">
                <TrendingDown className="size-5" />
              </span>
            </div>
            <div className="mt-4 font-display text-2xl font-extrabold tracking-tight">
              {formatMoney(expenses)}
            </div>
            <p className="mt-1 text-xs font-semibold">
              Clique para detalhar · {monthlyExpenses.length} lançamentos
            </p>
          </button>
        );
      case "net":
        return (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => drilldownFor(widget)}
          >
            <StatCard
              label={`Receita Líquida — ${monthName}`}
              value={formatMoney(netRevenue)}
              detail="Receitas menos despesas registradas no mês"
              icon={<TrendingUp />}
            />
          </button>
        );
      case "pipeline":
        return (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => drilldownFor(widget)}
          >
            <StatCard
              label="Potencial em orçamentos"
              value={formatMoney(pipelinePotential)}
              detail={
                crmLoadError ??
                `${pipelineRecords.length} oportunidades abertas · previsão, não receita`
              }
              icon={<TrendingUp />}
              tone="sage"
            />
          </button>
        );
      case "orders":
        return (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => drilldownFor(widget)}
          >
            <StatCard
              label={`Faturamento confirmado — ${monthName}`}
              value={formatMoney(confirmedOrderAmount)}
              detail={`${confirmedOrders.length} pedidos não cancelados`}
              icon={<Banknote />}
            />
          </button>
        );
      case "consultations":
        return (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => drilldownFor(widget)}
          >
            <StatCard
              label={`Consultas — ${monthName}`}
              value={monthConsultations.length}
              detail="Solicitações recebidas pelo site"
              icon={<TrendingUp />}
            />
          </button>
        );
      case "low-stock":
        return (
          <button
            type="button"
            className="w-full text-left"
            onClick={() => drilldownFor(widget)}
          >
            <StatCard
              label="Materiais com estoque baixo"
              value={lowStockItems.length}
              detail="Itens no mínimo configurado ou abaixo dele"
              icon={<TrendingDown />}
            />
          </button>
        );
      case "cashflow":
        return (
          <PanelSection
            title="Fluxo de Caixa Mensal"
            description={`Entradas e saídas dos seis meses até ${monthName} de ${selectedMonth.slice(0, 4)}.`}
          >
            <div
              className="h-[300px] cursor-pointer"
              role="button"
              tabIndex={0}
              aria-label="Abrir lançamentos do gráfico de fluxo de caixa"
              onClick={() => drilldownFor(widget)}
              onKeyDown={(event) =>
                event.key === "Enter" && drilldownFor(widget)
              }
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={history}>
                  <XAxis dataKey="month" />
                  <YAxis tickFormatter={(value) => `R$ ${value}`} />
                  <Tooltip formatter={(value) => formatMoney(Number(value))} />
                  <Bar
                    dataKey="receita"
                    name="Receitas"
                    fill="var(--color-sage)"
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar
                    dataKey="despesas"
                    name="Despesas"
                    fill="var(--color-primary)"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </PanelSection>
        );
      case "expense-breakdown":
        return (
          <PanelSection
            title={`Despesas por categoria — ${monthName}`}
            description={`${monthlyExpenses.length} registros no mês selecionado.`}
          >
            {expenseTotals.length === 0 ? (
              <p className="rounded-2xl bg-muted/60 p-6 text-center text-sm text-muted-foreground">
                Nenhuma despesa registrada neste mês.
              </p>
            ) : (
              <div className="divide-y">
                {expenseTotals.map(({ category, amount }) => (
                  <button
                    type="button"
                    key={category}
                    onClick={() =>
                      openDrilldown(
                        `Despesas · ${category}`,
                        monthlyExpenses
                          .filter(
                            (entry) =>
                              expenseCategory(entry.category) === category,
                          )
                          .map(
                            (entry) =>
                              `${entry.entry_date} · ${entry.description} · ${formatMoney(entry.amount)}`,
                          ),
                      )
                    }
                    className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm hover:text-[#3B195B]"
                  >
                    <span>{category}</span>
                    <span className="font-bold">{formatMoney(amount)}</span>
                  </button>
                ))}
              </div>
            )}
          </PanelSection>
        );
    }
  }

  if (showExpenses) {
    return (
      <ExpensesDashboard
        month={selectedMonth}
        onMonthChange={onMonthChange}
        onBack={() => setShowExpenses(false)}
      />
    );
  }

  return (
    <>
      <PageHeader
        eyebrow="dashboards editáveis"
        title={dashboard.name}
        description="Acompanhe registros reais; previsões comerciais ficam separadas de valores confirmados."
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Mês anterior"
              onClick={() => onMonthChange(shiftMonth(selectedMonth, -1))}
            >
              <ChevronLeft />
            </Button>
            <label className="sr-only" htmlFor="overview-month">
              Mês da visão geral
            </label>
            <input
              id="overview-month"
              type="month"
              value={selectedMonth}
              onChange={(event) =>
                event.currentTarget.value &&
                onMonthChange(event.currentTarget.value)
              }
              className="h-10 rounded-md border border-input bg-card px-3 text-sm font-semibold text-foreground"
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              aria-label="Próximo mês"
              onClick={() => onMonthChange(shiftMonth(selectedMonth, 1))}
            >
              <ChevronRight />
            </Button>
            <Button asChild variant="outline">
              <a href="/painel/financas/empresa">Lançamentos</a>
            </Button>
          </div>
        }
      />
      <div
        className="mb-5 flex flex-wrap gap-2"
        role="tablist"
        aria-label="Dashboards salvos"
      >
        {Object.entries(layouts).map(([id, view]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === dashboardId}
            onClick={() => setDashboardId(id)}
            className={`min-h-10 rounded-xl px-4 text-sm font-semibold ${id === dashboardId ? "bg-[#3B195B] text-white" : "border bg-white text-[#3B195B] hover:bg-[#EFE4FA]"}`}
          >
            {view.name}
          </button>
        ))}
        <Button
          type="button"
          variant={editing ? "secondary" : "outline"}
          onClick={() => setEditing((value) => !value)}
        >
          {editing ? "Concluir edição" : "Editar dashboard"}
        </Button>
      </div>
      <div className="mb-5 flex flex-wrap items-end gap-3 rounded-2xl border bg-white p-4">
        <label className="grid gap-1 text-xs font-semibold">
          Canal
          <select
            aria-label="Filtro global de canal"
            value={channelFilter}
            onChange={(event) => setChannelFilter(event.target.value)}
            className="h-10 min-w-40 rounded-lg border bg-white px-3 text-sm"
          >
            <option value="all">Todos os canais</option>
            {channelOptions.map((channel) => (
              <option key={channel} value={channel}>
                {channel}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Status
          <select
            aria-label="Filtro global de status"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-10 min-w-40 rounded-lg border bg-white px-3 text-sm"
          >
            <option value="all">Todos os status</option>
            {statusOptions.map((status) => (
              <option key={status} value={status}>
                {status}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-semibold">
          Coleção / categoria
          <select
            aria-label="Filtro global de coleção"
            value={collectionFilter}
            onChange={(event) => setCollectionFilter(event.target.value)}
            className="h-10 min-w-40 rounded-lg border bg-white px-3 text-sm"
          >
            <option value="all">Todas as coleções</option>
            {collectionOptions.map((collection) => (
              <option key={collection} value={collection}>
                {collection}
              </option>
            ))}
          </select>
        </label>
        {(channelFilter !== "all" ||
          statusFilter !== "all" ||
          collectionFilter !== "all") && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setChannelFilter("all");
              setStatusFilter("all");
              setCollectionFilter("all");
            }}
          >
            Limpar filtros
          </Button>
        )}
      </div>
      {editing && (
        <PanelSection
          title="Personalizar esta visão"
          description="Adicione, remova, reordene e redimensione widgets. As mudanças são salvas neste navegador."
        >
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1 text-xs font-semibold">
              Widget
              <select
                aria-label="Widget para adicionar"
                value={widgetToAdd}
                onChange={(event) =>
                  setWidgetToAdd(event.target.value as DashboardWidgetId)
                }
                className="h-10 rounded-lg border bg-white px-3 text-sm"
              >
                {availableWidgets.map((widget) => (
                  <option key={widget} value={widget}>
                    {widgetLabels[widget]}
                  </option>
                ))}
              </select>
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                if (
                  dashboard.widgets.some((widget) => widget.id === widgetToAdd)
                ) {
                  toast.info("Este widget já está nesta visão.");
                  return;
                }
                updateWidgets([
                  ...dashboard.widgets,
                  { id: widgetToAdd, wide: false },
                ]);
              }}
            >
              <Plus /> Adicionar widget
            </Button>
            <label className="grid gap-1 text-xs font-semibold">
              Nova visão salva
              <input
                aria-label="Nome da nova visão"
                className="h-10 rounded-lg border bg-white px-3 text-sm"
                value={newDashboardName}
                onChange={(event) => setNewDashboardName(event.target.value)}
                placeholder="Ex.: Campanha de fim de ano"
              />
            </label>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                const name = newDashboardName.trim();
                if (!name) {
                  toast.error("Informe um nome para a nova visão.");
                  return;
                }
                const id = `dashboard-${crypto.randomUUID()}`;
                saveLayouts(
                  { ...layouts, [id]: { name, widgets: [] } },
                  "Nova visão salva.",
                );
                setDashboardId(id);
                setNewDashboardName("");
              }}
            >
              Criar visão
            </Button>
          </div>
        </PanelSection>
      )}
      {dashboard.widgets.length === 0 ? (
        <div className="mt-5 rounded-2xl border border-dashed border-[#3B195B]/20 bg-white p-10 text-center">
          <p className="font-semibold">Esta visão ainda não tem widgets.</p>
          <p className="mt-1 text-sm text-muted-foreground">
            Entre em “Editar dashboard” para adicionar indicadores reais.
          </p>
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {dashboard.widgets.map((widget, index) => (
            <article
              key={`${dashboardId}-${widget.id}`}
              className={widget.wide ? "sm:col-span-2 xl:col-span-2" : ""}
            >
              {editing && (
                <div className="mb-1 flex items-center justify-between rounded-t-lg border border-b-0 bg-white px-2 py-1">
                  <span className="truncate text-xs font-semibold">
                    {widgetLabels[widget.id]}
                  </span>
                  <div className="flex items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Mover ${widgetLabels[widget.id]} para cima`}
                      disabled={index === 0}
                      onClick={() => {
                        const widgets = [...dashboard.widgets];
                        [widgets[index - 1], widgets[index]] = [
                          widgets[index]!,
                          widgets[index - 1]!,
                        ];
                        updateWidgets(widgets);
                      }}
                    >
                      <ChevronUp />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      aria-label={`Mover ${widgetLabels[widget.id]} para baixo`}
                      disabled={index === dashboard.widgets.length - 1}
                      onClick={() => {
                        const widgets = [...dashboard.widgets];
                        [widgets[index], widgets[index + 1]] = [
                          widgets[index + 1]!,
                          widgets[index]!,
                        ];
                        updateWidgets(widgets);
                      }}
                    >
                      <ChevronDown />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        updateWidgets(
                          dashboard.widgets.map((item, itemIndex) =>
                            itemIndex === index
                              ? { ...item, wide: !item.wide }
                              : item,
                          ),
                        )
                      }
                    >
                      {widget.wide ? "Encolher" : "Ampliar"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="xs"
                      onClick={() =>
                        updateWidgets(
                          dashboard.widgets.filter(
                            (_, itemIndex) => itemIndex !== index,
                          ),
                        )
                      }
                    >
                      Remover
                    </Button>
                  </div>
                </div>
              )}
              {renderWidget(widget.id)}
            </article>
          ))}
        </div>
      )}
      <Dialog
        open={Boolean(drilldown)}
        onOpenChange={(open) => !open && setDrilldown(undefined)}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{drilldown?.title}</DialogTitle>
            <DialogDescription>
              Registros que compõem este indicador no período selecionado.
            </DialogDescription>
          </DialogHeader>
          {drilldown?.records.length ? (
            <ol className="divide-y">
              {drilldown.records.map((record, index) => (
                <li key={`${record}-${index}`} className="py-3 text-sm">
                  {record}
                </li>
              ))}
            </ol>
          ) : (
            <p className="rounded-xl bg-muted p-5 text-center text-sm text-muted-foreground">
              Nenhum registro compõe este indicador no período selecionado.
            </p>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
