import { useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Download,
  Pencil,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  Upload,
  WalletCards,
} from "lucide-react";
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
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Field, FormError, NumberField, TextField, AreaField } from "@/components/form-fields";
import {
  calculateBalance,
  formatDate,
  formatMoney,
  sumEntries,
  toLocalDateInput,
  type FinancialEntry,
} from "@/lib/business";
import { localPanelActions } from "@/lib/local-panel";
import { deliverFile, downloadBlob } from "@/lib/download";
import { monthReference, monthSlug, parseSemicolonCsv, readMonthHeader } from "@/lib/panel-backup";
import { PageHeader, PanelSection, StatCard, usePanelData, usePanelRefresh } from "./common";
import { AssetPlansSection } from "./asset-plans";
import { FinancialQuickActions } from "./financial-actions";

type FormState = {
  id?: string;
  description: string;
  entryDate: string;
  entryType: "income" | "expense";
  category: string;
  amount: string;
  channel: string;
  notes: string;
  recurrence: "none" | "monthly";
  sourceKey: string;
};
const blank: FormState = {
  description: "",
  entryDate: toLocalDateInput(),
  entryType: "expense",
  category: "",
  amount: "",
  channel: "",
  notes: "",
  recurrence: "none",
  sourceKey: "",
};

export function FinancesPage({
  period,
  category,
  onFilters,
}: {
  period: string;
  category: string;
  onFilters: (period: string, category: string) => void;
}) {
  const data = usePanelData();
  const refresh = usePanelRefresh();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(blank);
  const [error, setError] = useState<string>();
  const importInput = useRef<HTMLInputElement>(null);
  const save = useMutation({
    mutationFn: localPanelActions.saveFinancialEntry,
    onSuccess: async () => {
      setOpen(false);
      await refresh();
      toast.success("Lançamento salvo.");
    },
    onError: () =>
      setError("Não foi possível salvar. Confira os campos; o que você digitou continua aqui."),
  });
  const remove = useMutation({
    mutationFn: localPanelActions.deleteFinancialEntry,
    onSuccess: async () => {
      await refresh();
      toast.success("Lançamento excluído.");
    },
    onError: () => toast.error("Não foi possível excluir."),
  });

  const currentMonth = toLocalDateInput().slice(0, 7);
  const previousMonthDate = new Date();
  previousMonthDate.setDate(0);
  const previousMonth = toLocalDateInput(previousMonthDate).slice(0, 7);
  const filtered = data.finances.filter((entry) => {
    const entryMonth = entry.entry_date.slice(0, 7);
    const periodMatch =
      period === "all" ||
      (period === "month" && entryMonth === currentMonth) ||
      (period === "previous-month" && entryMonth === previousMonth) ||
      (["30", "90"].includes(period) &&
        new Date(`${entry.entry_date}T12:00:00`) >=
          new Date(Date.now() - Number(period) * 86400000));
    return periodMatch && (category === "all" || entry.category === category);
  });
  const categories = [...new Set(data.finances.map((entry) => entry.category))].sort();
  const income = sumEntries(filtered, "income");
  const expenses = sumEntries(filtered, "expense");
  const balance = calculateBalance(data.settings?.opening_balance ?? 0, data.finances);

  function edit(entry: FinancialEntry) {
    setForm({
      id: entry.id,
      description: entry.description,
      entryDate: entry.entry_date,
      entryType: entry.entry_type as "income" | "expense",
      category: entry.category,
      amount: String(entry.amount),
      channel: entry.channel ?? "",
      notes: entry.notes ?? "",
      recurrence: entry.recurrence ?? "none",
      sourceKey: entry.source_key ?? "",
    });
    setError(undefined);
    setOpen(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    const amount = Number(form.amount);
    if (
      !form.description.trim() ||
      !form.category.trim() ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      setError("Preencha descrição, categoria e um valor maior que zero.");
      return;
    }
    if (
      form.sourceKey.trim() &&
      data.finances.some(
        (entry) => entry.source_key === form.sourceKey.trim() && entry.id !== form.id,
      )
    ) {
      setError("Esse identificador já foi lançado. O mesmo movimento não será contado duas vezes.");
      return;
    }
    save.mutate({
      data: {
        ...(form.id ? { id: form.id } : {}),
        description: form.description,
        entryDate: form.entryDate,
        entryType: form.entryType,
        category: form.category,
        amount,
        channel: form.channel || null,
        notes: form.notes || null,
        recurrence: form.recurrence,
        sourceKey: form.sourceKey.trim() || null,
      },
    });
  }

  function exportCsv() {
    const reference = exportMonthReference();
    const escape = (value: unknown) => `"${String(value ?? "").replaceAll('"', '""')}"`;
    const rows = [
      [`# Mês de referência: ${reference}`],
      ["Data", "Descrição", "Tipo", "Categoria", "Canal", "Valor (BRL)", "Observações"],
      ...filtered.map((entry) => [
        entry.entry_date,
        entry.description,
        entry.entry_type === "income" ? "Entrada" : "Saída",
        entry.category,
        entry.channel,
        entry.amount.toFixed(2).replace(".", ","),
        entry.notes,
      ]),
    ];
    const csv = `\uFEFF${rows.map((row) => row.map(escape).join(";")).join("\r\n")}`;
    void deliverFile(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      `mimo-shop-financas-${monthSlug(reference)}.csv`,
    );
  }

  function exportMonthReference() {
    const referenceDate = new Date();
    if (period === "previous-month") referenceDate.setMonth(referenceDate.getMonth() - 1);
    return monthReference(referenceDate);
  }

  function exportJson() {
    const reference = exportMonthReference();
    downloadBlob(
      new Blob(
        [
          JSON.stringify(
            {
              mesReferencia: reference,
              geradoEm: new Date().toISOString(),
              lancamentos: filtered,
            },
            null,
            2,
          ),
        ],
        { type: "application/json" },
      ),
      `mimo-shop-financas-${monthSlug(reference)}.json`,
    );
  }

  async function importFinanceFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    try {
      const content = await file.text();
      let reference = readMonthHeader(content);
      let entries: Record<string, unknown>[];
      if (file.name.toLowerCase().endsWith(".csv")) {
        const rows = parseSemicolonCsv(content).filter((row) => !row[0]?.trim().startsWith("#"));
        const [headers, ...records] = rows;
        if (!headers) throw new Error("O CSV não contém cabeçalho.");
        const indexes = new Map(
          headers.map((header, index) => [header.trim().toLowerCase(), index]),
        );
        const field = (row: string[], ...names: string[]) =>
          row[indexes.get(names.find((name) => indexes.has(name)) ?? "") ?? -1] ?? "";
        entries = records.map((row) => {
          const rawDate = field(row, "data");
          const dateMatch = rawDate.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
          const date = dateMatch ? `${dateMatch[3]}-${dateMatch[2]}-${dateMatch[1]}` : rawDate;
          const rawAmount = field(row, "valor (brl)", "valor").replace(/\./g, "").replace(",", ".");
          const type = field(row, "tipo").toLocaleLowerCase("pt-BR");
          return {
            entryDate: date,
            description: field(row, "descrição", "descricao"),
            entryType:
              type === "entrada" || type === "income"
                ? "income"
                : type === "saída" || type === "saida" || type === "expense"
                  ? "expense"
                  : "",
            category: field(row, "categoria"),
            channel: field(row, "canal"),
            amount: Number(rawAmount),
            notes: field(row, "observações", "observacoes"),
          };
        });
      } else {
        const parsed: unknown = JSON.parse(content);
        if (!parsed || typeof parsed !== "object")
          throw new Error("O JSON não contém um objeto válido.");
        const backup = parsed as Record<string, unknown>;
        reference =
          typeof backup["mesReferencia"] === "string" ? backup["mesReferencia"] : reference;
        const rows = backup["lancamentos"] ?? backup["finances"];
        if (!Array.isArray(rows))
          throw new Error("O JSON não contém a lista de lançamentos financeiros.");
        entries = rows.map((value) => {
          if (!value || typeof value !== "object") return {};
          const row = value as Record<string, unknown>;
          return {
            id: row["id"],
            entryDate: row["entryDate"] ?? row["entry_date"],
            description: row["description"],
            entryType: row["entryType"] ?? row["entry_type"],
            category: row["category"],
            amount: row["amount"],
            channel: row["channel"],
            notes: row["notes"],
            recurrence: row["recurrence"],
            sourceKey: row["sourceKey"] ?? row["source_key"],
          };
        });
      }
      if (
        entries.length === 0 ||
        entries.some(
          (entry) =>
            typeof entry["description"] !== "string" ||
            typeof entry["entryDate"] !== "string" ||
            !/^\d{4}-\d{2}-\d{2}$/.test(entry["entryDate"]) ||
            typeof entry["category"] !== "string" ||
            !["income", "expense"].includes(String(entry["entryType"])) ||
            typeof entry["amount"] !== "number" ||
            !Number.isFinite(entry["amount"]) ||
            entry["amount"] <= 0,
        )
      ) {
        throw new Error(
          "Há lançamentos inválidos. Confira data, descrição, tipo, categoria e valor.",
        );
      }
      let imported = 0;
      for (const entry of entries) {
        const sourceKey = typeof entry["sourceKey"] === "string" ? entry["sourceKey"] : null;
        if (
          sourceKey &&
          data.finances.some((saved) => saved.source_key === sourceKey && saved.id !== entry["id"])
        )
          continue;
        await localPanelActions.saveFinancialEntry({
          data: {
            ...entry,
            entryType: entry["entryType"],
            entryDate: entry["entryDate"],
            sourceKey,
            recurrence: entry["recurrence"] === "monthly" ? "monthly" : "none",
          },
        });
        imported += 1;
      }
      await refresh();
      toast.success(`${imported} lançamento(s) importado(s) · referência ${reference}.`);
    } catch (importError) {
      toast.error(
        importError instanceof Error ? importError.message : "Não foi possível importar o arquivo.",
      );
    } finally {
      event.currentTarget.value = "";
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="finanças"
        title="Entradas, saídas e caixa"
        description="Registre manualmente o que aconteceu. O saldo não é apresentado como lucro."
        action={
          <div className="flex flex-wrap justify-end gap-2">
            <FinancialQuickActions />
            <Button variant="outline" onClick={exportJson}>
              <Download />
              <span className="hidden sm:inline">Backup JSON</span>
            </Button>
            <Button variant="outline" onClick={exportCsv}>
              <Download />
              <span className="hidden sm:inline">Backup CSV</span>
            </Button>
            <Button variant="outline" onClick={() => importInput.current?.click()}>
              <Upload />
              <span className="hidden sm:inline">Importar</span>
            </Button>
            <input
              ref={importInput}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="sr-only"
              onChange={(event) => void importFinanceFile(event)}
            />
            <Button
              onClick={() => {
                setForm(blank);
                setError(undefined);
                setOpen(true);
              }}
            >
              <Plus />
              <span className="hidden sm:inline">Novo lançamento</span>
            </Button>
          </div>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Saldo atual"
          value={formatMoney(balance)}
          detail="Saldo inicial + todas as entradas − todas as saídas"
          icon={<WalletCards />}
        />
        <StatCard
          label="Receitas no filtro"
          value={formatMoney(income)}
          detail={`${filtered.filter((entry) => entry.entry_type === "income").length} lançamentos`}
          icon={<TrendingUp />}
          tone="sage"
        />
        <StatCard
          label="Despesas no filtro"
          value={formatMoney(expenses)}
          detail={`${filtered.filter((entry) => entry.entry_type === "expense").length} lançamentos`}
          icon={<TrendingDown />}
        />
        <StatCard
          label="Margem do filtro"
          value={`${income > 0 ? (((income - expenses) / income) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) : "—"}${income > 0 ? "%" : ""}`}
          detail={`${formatMoney(income - expenses)} após as despesas registradas`}
          icon={<WalletCards />}
          tone="sage"
        />
      </div>
      <div className="my-6 rounded-2xl bg-muted p-4 text-sm text-muted-foreground">
        <strong className="text-foreground">Resultado do filtro:</strong> {formatMoney(income)} −{" "}
        {formatMoney(expenses)} ={" "}
        <strong className="text-foreground">{formatMoney(income - expenses)}</strong>. Este
        resultado não inclui saldo inicial e não deve ser chamado de lucro.
      </div>
      <PanelSection
        title="Lançamentos"
        description={`${filtered.length} registros no filtro atual`}
        action={
          <div className="flex flex-col gap-2 sm:flex-row">
            <Select value={period} onValueChange={(value) => onFilters(value, category)}>
              <SelectTrigger className="w-[145px] bg-background" aria-label="Filtrar período">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="month">Este mês</SelectItem>
                <SelectItem value="previous-month">Mês anterior</SelectItem>
                <SelectItem value="30">30 dias</SelectItem>
                <SelectItem value="90">90 dias</SelectItem>
                <SelectItem value="all">Todo o período</SelectItem>
              </SelectContent>
            </Select>
            <Select value={category} onValueChange={(value) => onFilters(period, value)}>
              <SelectTrigger className="w-[160px] bg-background" aria-label="Filtrar categoria">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as categorias</SelectItem>
                {categories.map((item) => (
                  <SelectItem key={item} value={item}>
                    {item}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        }
      >
        {filtered.length === 0 ? (
          <div className="py-10 text-center">
            <WalletCards className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="font-semibold">Nenhum lançamento neste filtro</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Ajuste os filtros ou registre uma entrada ou saída.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data</TableHead>
                  <TableHead>Descrição</TableHead>
                  <TableHead>Categoria</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Recorrência</TableHead>
                  <TableHead className="text-right">Valor</TableHead>
                  <TableHead className="w-[100px]">
                    <span className="sr-only">Ações</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((entry) => (
                  <TableRow key={entry.id}>
                    <TableCell className="whitespace-nowrap">
                      {formatDate(entry.entry_date)}
                    </TableCell>
                    <TableCell className="min-w-[180px] font-semibold">
                      {entry.description}
                    </TableCell>
                    <TableCell>{entry.category}</TableCell>
                    <TableCell>
                      <span
                        className={
                          entry.entry_type === "income"
                            ? "rounded-full bg-secondary px-2 py-1 text-xs font-bold"
                            : "rounded-full bg-muted px-2 py-1 text-xs font-bold"
                        }
                      >
                        {entry.entry_type === "income" ? "Entrada" : "Saída"}
                      </span>
                    </TableCell>
                    <TableCell>{entry.recurrence === "monthly" ? "Mensal" : "Única"}</TableCell>
                    <TableCell className="text-right font-bold">
                      {formatMoney(entry.amount)}
                    </TableCell>
                    <TableCell>
                      <div className="flex justify-end">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => edit(entry)}
                          aria-label={`Editar ${entry.description}`}
                        >
                          <Pencil />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => {
                            if (
                              window.confirm(
                                `Excluir “${entry.description}”? Esta ação não pode ser desfeita.`,
                              )
                            )
                              remove.mutate({ data: { id: entry.id } });
                          }}
                          aria-label={`Excluir ${entry.description}`}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </PanelSection>
      <div className="mt-6">
        <AssetPlansSection />
      </div>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar lançamento" : "Novo lançamento"}</DialogTitle>
            <DialogDescription>
              Registre um valor real. Nenhum custo é deduzido automaticamente.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <TextField
              label="Descrição"
              required
              maxLength={160}
              value={form.description}
              onChange={(event) => setForm({ ...form, description: event.target.value })}
              placeholder="Ex.: compra de filamento"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tipo">
                <Select
                  value={form.entryType}
                  onValueChange={(value: "income" | "expense") =>
                    setForm({ ...form, entryType: value })
                  }
                >
                  <SelectTrigger className="min-h-11 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="income">Entrada</SelectItem>
                    <SelectItem value="expense">Saída</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <TextField
                label="Data"
                type="date"
                required
                value={form.entryDate}
                onChange={(event) => setForm({ ...form, entryDate: event.target.value })}
              />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Categoria"
                required
                value={form.category}
                onChange={(event) => setForm({ ...form, category: event.target.value })}
                placeholder="Ex.: filamentos"
              />
              <NumberField
                label="Valor em R$"
                required
                min="0.01"
                value={form.amount}
                onChange={(event) => setForm({ ...form, amount: event.target.value })}
                placeholder="0,00"
              />
            </div>
            <TextField
              label="Canal (opcional)"
              value={form.channel}
              onChange={(event) => setForm({ ...form, channel: event.target.value })}
              placeholder="Ex.: venda direta"
            />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Recorrência">
                <Select
                  value={form.recurrence}
                  onValueChange={(recurrence: "none" | "monthly") =>
                    setForm({ ...form, recurrence })
                  }
                >
                  <SelectTrigger className="min-h-11 bg-card">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Movimento único</SelectItem>
                    <SelectItem value="monthly">Mensal recorrente</SelectItem>
                  </SelectContent>
                </Select>
              </Field>
              <TextField
                label="Identificador anti-dupla contagem"
                hint="Use o número do pedido ou uma chave única."
                value={form.sourceKey}
                onChange={(event) => setForm({ ...form, sourceKey: event.target.value })}
              />
            </div>
            <AreaField
              label="Observações (opcional)"
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={save.isPending}>
                {save.isPending ? "Salvando…" : "Salvar lançamento"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
