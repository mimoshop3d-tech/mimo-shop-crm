import { useState } from "react";
import {
  Banknote,
  ChevronLeft,
  ChevronRight,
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
import { calculateBalance, formatMoney, sumEntries } from "@/lib/business";
import { expenseCategory, expenseCategories } from "@/lib/finance-categories";
import { ExpensesDashboard } from "./expenses-dashboard";
import { PageHeader, PanelSection, StatCard, usePanelData } from "./common";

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
  const now = new Date();
  const selectedMonth =
    month ||
    `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const monthName = monthLabel(selectedMonth);
  const monthEntries = data.finances.filter(
    (entry) => entry.entry_date.slice(0, 7) === selectedMonth,
  );
  const entriesThroughMonth = data.finances.filter(
    (entry) => entry.entry_date.slice(0, 7) <= selectedMonth,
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
      receita: sumEntries(entries, "income"),
      despesas: sumEntries(entries, "expense"),
    };
  });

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
        eyebrow="visão geral financeira"
        title="Visão Geral"
        description="Acompanhe caixa, receitas e despesas mês a mês."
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
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Saldo atual"
          value={formatMoney(balance)}
          detail={`Saldo acumulado até ${monthName} de ${selectedMonth.slice(0, 4)}`}
          icon={<Banknote />}
        />
        <StatCard
          label={`Receita Bruta — ${monthName}`}
          value={formatMoney(income)}
          detail={`${monthEntries.filter((entry) => entry.entry_type === "income").length} entradas no mês`}
          icon={<TrendingUp />}
          tone="sage"
        />
        <StatCard
          label={`Receita Líquida — ${monthName}`}
          value={formatMoney(netRevenue)}
          detail="Receitas menos despesas registradas no mês"
          icon={<TrendingUp />}
        />
        <button
          type="button"
          onClick={() => setShowExpenses(true)}
          className="rounded-3xl border-2 border-[#C69FD5] bg-[#FDFDC9] p-5 text-left text-[#3B2054] shadow-sm transition hover:-translate-y-0.5 hover:border-[#3B2054] hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#3B2054] focus-visible:ring-offset-2"
          aria-label={`Despesas de ${monthName}: ${formatMoney(expenses)}. Clique para detalhar.`}
        >
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-semibold text-[#3B2054]/70">{`Despesas — ${monthName}`}</p>
            <span className="grid size-9 place-items-center rounded-xl bg-[#C69FD5]/40">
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
      </div>
      <div className="mt-6">
        <PanelSection
          title="Fluxo de Caixa Mensal"
          description={`Entradas e saídas dos seis meses até ${monthName} de ${selectedMonth.slice(0, 4)}.`}
        >
          <div
            className="h-[300px]"
            role="img"
            aria-label="Gráfico mensal de receitas e despesas"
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
      </div>
      <div className="mt-6">
        <PanelSection
          title={`Detalhamento de Despesas — ${monthName}`}
          description={`${monthlyExpenses.length} lançamentos no mês selecionado.`}
          action={
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowExpenses(true)}
            >
              Abrir despesas
            </Button>
          }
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
                  onClick={() => setShowExpenses(true)}
                  className="flex w-full items-center justify-between gap-3 py-3 text-left text-sm hover:text-[#3B2054]"
                >
                  <span>{category}</span>
                  <span className="font-bold">{formatMoney(amount)}</span>
                </button>
              ))}
            </div>
          )}
        </PanelSection>
      </div>
    </>
  );
}
