import { useState, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { ArrowLeft, Pencil, Plus, Search, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  AreaField,
  FormError,
  NumberField,
  TextField,
} from "@/components/form-fields";
import { formatDate, formatMoney, type FinancialEntry } from "@/lib/business";
import {
  expenseCategories,
  expenseCategory,
  type ExpenseCategory,
} from "@/lib/finance-categories";
import { localPanelActions } from "@/lib/local-panel";
import {
  PageHeader,
  PanelSection,
  StatCard,
  usePanelAccess,
  usePanelData,
} from "./common";

type ExpenseForm = {
  id?: string;
  date: string;
  description: string;
  category: ExpenseCategory;
  amount: string;
  notes: string;
  channel: string;
  recurrence: "none" | "monthly";
  sourceKey: string;
};

function monthName(month: string) {
  return new Date(`${month}-01T12:00:00`).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
}

function firstDateOfMonth(month: string) {
  return `${month}-01`;
}

function formFor(
  entry: FinancialEntry | undefined,
  month: string,
): ExpenseForm {
  return entry
    ? {
        id: entry.id,
        date: entry.entry_date,
        description: entry.description,
        category: expenseCategory(entry.category),
        amount: String(entry.amount),
        notes: entry.notes ?? "",
        channel: entry.channel ?? "",
        recurrence: entry.recurrence ?? "none",
        sourceKey: entry.source_key ?? "",
      }
    : {
        date: firstDateOfMonth(month),
        description: "",
        category: "Outros",
        amount: "",
        notes: "",
        channel: "",
        recurrence: "none",
        sourceKey: "",
      };
}

export function ExpensesDashboard({
  month,
  onMonthChange,
  onBack,
}: {
  month: string;
  onMonthChange: (month: string) => void;
  onBack: () => void;
}) {
  const data = usePanelData();
  const { canEdit } = usePanelAccess();
  const expenses = data.finances
    .filter(
      (entry) =>
        entry.entry_type === "expense" &&
        entry.entry_date.slice(0, 7) === month,
    )
    .sort((left, right) => right.entry_date.localeCompare(left.entry_date));
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<ExpenseForm>(() =>
    formFor(undefined, month),
  );
  const [error, setError] = useState<string>();
  const totals = expenseCategories.map((category) => ({
    category,
    amount: expenses
      .filter((entry) => expenseCategory(entry.category) === category)
      .reduce((total, entry) => total + entry.amount, 0),
  }));
  const filtered = expenses.filter((entry) => {
    const matchesCategory =
      categoryFilter === "all" ||
      expenseCategory(entry.category) === categoryFilter;
    const term = search.trim().toLocaleLowerCase("pt-BR");
    const matchesSearch =
      !term ||
      [entry.description, entry.category, entry.notes ?? ""].some((value) =>
        value.toLocaleLowerCase("pt-BR").includes(term),
      );
    return matchesCategory && matchesSearch;
  });
  const save = useMutation({
    mutationFn: localPanelActions.saveFinancialEntry,
    onSuccess: () => {
      setOpen(false);
      setError(undefined);
      toast.success("Despesa salva.");
    },
    onError: (saveError) => {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Não foi possível salvar a despesa.";
      setError(message);
      toast.error(message);
    },
  });
  const remove = useMutation({
    mutationFn: localPanelActions.deleteFinancialEntry,
    onSuccess: () => toast.success("Despesa excluída."),
    onError: (removeError) => {
      toast.error(
        removeError instanceof Error
          ? removeError.message
          : "Não foi possível excluir a despesa.",
      );
    },
  });

  function startNewExpense() {
    setForm(formFor(undefined, month));
    setError(undefined);
    setOpen(true);
  }

  function editExpense(entry: FinancialEntry) {
    setForm(formFor(entry, month));
    setError(undefined);
    setOpen(true);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amount = Number(form.amount.replace(",", "."));
    if (
      !form.date ||
      !form.description.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError("Preencha data, descrição e um valor maior que zero.");
      return;
    }
    setError(undefined);
    save.mutate({
      data: {
        ...(form.id ? { id: form.id } : {}),
        description: form.description.trim(),
        entryDate: form.date,
        entryType: "expense",
        category: form.category,
        amount,
        notes: form.notes.trim() || null,
        channel: form.channel || null,
        recurrence: form.recurrence,
        sourceKey: form.sourceKey || null,
      },
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="despesas do mês"
        title={`Despesas — ${monthName(month)}`}
        description="Confira os gastos por categoria e mantenha os lançamentos atualizados."
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button type="button" variant="outline" onClick={onBack}>
              <ArrowLeft />
              Visão Geral
            </Button>
            <label className="sr-only" htmlFor="expenses-month">
              Mês das despesas
            </label>
            <input
              id="expenses-month"
              type="month"
              value={month}
              onChange={(event) =>
                event.currentTarget.value &&
                onMonthChange(event.currentTarget.value)
              }
              className="h-10 rounded-md border border-input bg-card px-3 text-sm font-semibold text-foreground"
            />
            <Button type="button" onClick={startNewExpense} disabled={!canEdit}>
              <Plus />
              Nova despesa
            </Button>
          </div>
        }
      />
      {!canEdit && (
        <p className="mb-5 rounded-2xl border border-[#3B2054]/15 bg-[#C69FD5]/30 p-4 text-sm font-semibold">
          Modo somente leitura. Entre como Isabela para adicionar, editar ou
          excluir despesas.
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Total gasto no mês"
          value={formatMoney(
            expenses.reduce((sum, entry) => sum + entry.amount, 0),
          )}
        />
        <StatCard label="Lançamentos" value={expenses.length} />
        <StatCard
          label="Categorias com gastos"
          value={totals.filter((item) => item.amount > 0).length}
        />
      </div>
      <div className="mt-6">
        <PanelSection
          title="Rateio por categoria"
          description="Despesas lançadas no mês selecionado."
        >
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {totals.map(({ category, amount }) => (
              <button
                type="button"
                key={category}
                onClick={() =>
                  setCategoryFilter(
                    categoryFilter === category ? "all" : category,
                  )
                }
                aria-pressed={categoryFilter === category}
                className={`rounded-2xl border p-4 text-left transition hover:border-[#3B2054] ${
                  categoryFilter === category
                    ? "border-[#3B2054] bg-[#C69FD5]/35"
                    : "border-[#C69FD5]/40 bg-[#FDFDC9]"
                }`}
              >
                <p className="text-xs font-semibold text-[#3B2054]/70">
                  {category}
                </p>
                <p className="mt-2 text-lg font-extrabold text-[#3B2054]">
                  {formatMoney(amount)}
                </p>
              </button>
            ))}
          </div>
        </PanelSection>
      </div>
      <div className="mt-6">
        <PanelSection
          title="Lançamentos do mês"
          description={`${filtered.length} de ${expenses.length} despesas`}
          action={
            <div className="flex flex-wrap gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  aria-label="Buscar despesas"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Buscar descrição..."
                  className="h-10 w-full rounded-md border border-input bg-background pl-9 pr-3 text-sm sm:w-52"
                />
              </div>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger
                  className="w-[190px] bg-background"
                  aria-label="Filtrar categoria"
                >
                  <SelectValue placeholder="Todas as categorias" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as categorias</SelectItem>
                  {expenseCategories.map((category) => (
                    <SelectItem key={category} value={category}>
                      {category}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          }
        >
          {filtered.length === 0 ? (
            <div className="rounded-2xl bg-muted/60 p-8 text-center text-sm text-muted-foreground">
              Nenhuma despesa encontrada neste mês.
            </div>
          ) : (
            <div className="divide-y">
              {filtered.map((entry) => (
                <article
                  key={entry.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-4"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">{entry.description}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatDate(entry.entry_date)} ·{" "}
                      {expenseCategory(entry.category)}
                    </p>
                    {entry.notes && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        {entry.notes}
                      </p>
                    )}
                  </div>
                  <p className="font-extrabold text-[#3B2054]">
                    {formatMoney(entry.amount)}
                  </p>
                  <div className="flex gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={!canEdit}
                      onClick={() => editExpense(entry)}
                      aria-label={`Editar ${entry.description}`}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      disabled={!canEdit || remove.isPending}
                      onClick={() => {
                        if (window.confirm(`Excluir “${entry.description}”?`)) {
                          remove.mutate({ data: { id: entry.id } });
                        }
                      }}
                      aria-label={`Excluir ${entry.description}`}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </PanelSection>
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {form.id ? "Editar despesa" : "Nova despesa"}
            </DialogTitle>
            <DialogDescription>
              Informe os dados do gasto para atualizar seu caixa.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <TextField
              label="Descrição"
              required
              maxLength={160}
              value={form.description}
              onChange={(event) =>
                setForm({ ...form, description: event.target.value })
              }
              placeholder="Ex.: Filamento PLA Lilás 1kg"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Data"
                type="date"
                required
                value={form.date}
                onChange={(event) =>
                  setForm({ ...form, date: event.target.value })
                }
              />
              <div className="space-y-2">
                <label
                  htmlFor="expense-category"
                  className="text-sm font-semibold"
                >
                  Categoria
                </label>
                <select
                  id="expense-category"
                  value={form.category}
                  onChange={(event) => {
                    const category = expenseCategories.find(
                      (option) => option === event.currentTarget.value,
                    );
                    if (category) setForm({ ...form, category });
                  }}
                  className="min-h-11 w-full rounded-md border border-input bg-card px-3 text-sm"
                >
                  {expenseCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <NumberField
              label="Valor em R$"
              required
              min="0.01"
              step="0.01"
              value={form.amount}
              onChange={(event) =>
                setForm({ ...form, amount: event.target.value })
              }
              placeholder="0,00"
            />
            <AreaField
              label="Observação"
              value={form.notes}
              onChange={(event) =>
                setForm({ ...form, notes: event.target.value })
              }
            />
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={save.isPending || !canEdit}>
                {save.isPending ? "Salvando…" : "Salvar despesa"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
