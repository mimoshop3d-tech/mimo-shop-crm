import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download, Plus, Search, Upload, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { AreaField, Field, FormError, TextField } from "@/components/form-fields";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { downloadBlob } from "@/lib/download";
import {
  readCrmClients,
  sanitizeCrmClient,
  subscribeCrmClients,
  writeCrmClients,
  type CrmClient,
} from "@/lib/crm";
import { formatPhone } from "@/lib/customer";
import { monthReference, monthSlug, parseSemicolonCsv } from "@/lib/panel-backup";
import { localPanelActions } from "@/lib/local-panel";
import { PageHeader, PanelSection, usePanelData } from "./common";

const blank = {
  id: "",
  name: "",
  contact: "",
  email: "",
  phone: "",
  cpf: "",
  street: "",
  number: "",
  complement: "",
  neighborhood: "",
  city: "",
  state: "",
  postalCode: "",
  origin: "",
  notes: "",
  nextAction: "",
  status: "lead",
  consent: false,
  newsletterConsent: false,
};

const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const date = new Intl.DateTimeFormat("pt-BR", { dateStyle: "short" });

function cpfDigits(value: unknown) {
  return typeof value === "string" ? value.replace(/\D/g, "") : "";
}

function maskedCpf(value: unknown) {
  const digits = cpfDigits(value);
  if (digits.length !== 11) return typeof value === "string" && value ? value : "Não informado";
  return `***.***.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

function fullAddress(client: CrmClient) {
  const address = client.address && typeof client.address === "object" ? client.address : {};
  const parts = [
    address["street"],
    address["number"] ? `nº ${address["number"]}` : "",
    address["complement"],
    address["neighborhood"],
    [address["city"], address["state"]].filter(Boolean).join("/"),
  ].filter((value) => typeof value === "string" && value.trim());
  const postalCode = String(client.postal_code ?? address["postalCode"] ?? "").trim();
  if (postalCode) parts.push(`CEP ${postalCode}`);
  return parts.join(" · ") || "Endereço não informado";
}

function localPhone(value: unknown) {
  const digits = cpfDigits(value);
  return digits.startsWith("55") && digits.length > 11 ? digits.slice(2) : digits;
}

function whatsappUrl(value: unknown) {
  const digits = cpfDigits(value).replace(/^0+/, "");
  const international = digits.startsWith("55") && digits.length > 11 ? digits : `55${digits}`;
  return `https://wa.me/${international}`;
}

function getHistory(client: CrmClient) {
  return Array.isArray(client.purchase_history) ? client.purchase_history : [];
}

function registrationDate(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "Data não informada";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : date.format(parsed);
}

function csvCell(value: unknown) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

function exportCsv(clients: CrmClient[], reference: string) {
  const headers = [
    "Nome",
    "E-mail",
    "CPF",
    "Telefone",
    "Endereço",
    "Cadastro",
    "Origem",
    "Pedidos",
    "Total gasto",
    "Histórico",
    "Cartões salvos",
  ];
  const rows = clients.map((client) => [
    client.name,
    client.email,
    client.cpf,
    client.phone,
    fullAddress(client),
    client.registration_date,
    client.origin,
    client.order_count,
    client.total_spent,
    JSON.stringify(getHistory(client)),
    JSON.stringify(client.saved_cards ?? []),
  ]);
  return [
    `# Mês de referência: ${reference}`,
    headers.map(csvCell).join(";"),
    ...rows.map((row) => row.map(csvCell).join(";")),
  ].join("\r\n");
}

function importRows(content: string, fileName: string): Record<string, unknown>[] {
  if (fileName.toLocaleLowerCase("pt-BR").endsWith(".json")) {
    const parsed: unknown = JSON.parse(content);
    if (Array.isArray(parsed)) return parsed.filter(isRecord);
    if (!isRecord(parsed)) throw new Error("O arquivo JSON não contém uma base de clientes.");
    const clients = parsed["clients"] ?? parsed["customers"] ?? parsed["records"];
    if (!Array.isArray(clients)) throw new Error("A base JSON precisa conter a lista clients.");
    return clients.filter(isRecord);
  }

  const rows = parseSemicolonCsv(content);
  const headerIndex = rows.findIndex((row) =>
    row.some((cell) => cell.toLocaleLowerCase("pt-BR").includes("nome")),
  );
  if (headerIndex < 0) throw new Error("O CSV precisa conter cabeçalhos e uma coluna Nome.");
  const headers = rows[headerIndex]!.map((header) => header.trim().toLocaleLowerCase("pt-BR"));
  const column = (...names: string[]) =>
    headers.findIndex((header) => names.some((name) => header === name));
  const nameColumn = column("nome", "name");
  const emailColumn = column("e-mail", "email");
  const cpfColumn = column("cpf");
  const phoneColumn = column("telefone", "whatsapp", "phone");
  const addressColumn = column("endereço", "endereco", "address");
  const originColumn = column("origem", "origin");
  const dateColumn = column("cadastro", "data de cadastro", "registration_date");
  const orderCountColumn = column("pedidos", "order_count");
  const totalColumn = column("total gasto", "total_spent");
  const historyColumn = column("histórico", "purchase_history");
  const cardsColumn = column("cartões salvos", "saved_cards");
  return rows.slice(headerIndex + 1).flatMap((row) => {
    const name = row[nameColumn]?.trim();
    if (!name) return [];
    const address = row[addressColumn]?.trim();
    let purchaseHistory: unknown[] = [];
    let savedCards: unknown[] = [];
    try {
      if (historyColumn >= 0 && row[historyColumn]) {
        const parsed: unknown = JSON.parse(row[historyColumn]!);
        if (Array.isArray(parsed)) purchaseHistory = parsed;
      }
      if (cardsColumn >= 0 && row[cardsColumn]) {
        const parsed: unknown = JSON.parse(row[cardsColumn]!);
        if (Array.isArray(parsed)) savedCards = parsed;
      }
    } catch {
      throw new Error("O CSV contém histórico ou cartões salvos em formato inválido.");
    }
    return [
      {
        name,
        email: emailColumn >= 0 ? row[emailColumn] : "",
        cpf: cpfColumn >= 0 ? row[cpfColumn] : "",
        phone: phoneColumn >= 0 ? row[phoneColumn] : "",
        address: address ? { street: address } : {},
        origin: originColumn >= 0 ? row[originColumn] : "Conta site",
        registration_date: dateColumn >= 0 ? row[dateColumn] : "",
        order_count: orderCountColumn >= 0 ? Number(row[orderCountColumn] || 0) : 0,
        total_spent: totalColumn >= 0 ? Number(row[totalColumn] || 0) : 0,
        purchase_history: purchaseHistory,
        saved_cards: savedCards,
      },
    ];
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function matchesSearch(client: CrmClient, query: string) {
  const normalized = query.trim().toLocaleLowerCase("pt-BR");
  if (!normalized) return true;
  const queryDigits = normalized.replace(/\D/g, "");
  const textMatch = [client.name, client.email, client.cpf, client.phone, client.contact]
    .filter((value) => typeof value === "string")
    .join(" ")
    .toLocaleLowerCase("pt-BR")
    .includes(normalized);
  const digitsMatch =
    queryDigits.length > 0 &&
    [client.cpf, client.phone, client.contact].some(
      (value) => typeof value === "string" && cpfDigits(value).includes(queryDigits),
    );
  return textMatch || digitsMatch;
}

export function ClientsPage() {
  const data = usePanelData();
  const [clients, setClients] = useState(readCrmClients);
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<CrmClient | null>(null);
  const [form, setForm] = useState(blank);
  const [search, setSearch] = useState("");
  const [newsletterOnly, setNewsletterOnly] = useState(false);
  const [error, setError] = useState<string>();
  const importInput = useRef<HTMLInputElement>(null);
  const reference = monthReference();
  const save = useMutation({
    mutationFn: localPanelActions.saveClient,
    onSuccess: () => {
      setOpen(false);
      setClients(readCrmClients());
      toast.success("Cliente ou lead salvo.");
    },
    onError: (cause) =>
      setError(cause instanceof Error ? cause.message : "Não foi possível salvar."),
  });

  useEffect(() => {
    const refresh = () => setClients(readCrmClients());
    return subscribeCrmClients(refresh);
  }, []);

  useEffect(() => setClients(readCrmClients()), [data.clients]);

  const filtered = useMemo(
    () =>
      clients.filter(
        (client) =>
          matchesSearch(client, search) && (!newsletterOnly || Boolean(client.newsletter_consent)),
      ),
    [clients, search, newsletterOnly],
  );

  function exportBase(format: "json" | "csv") {
    const filename = `mimo-shop-crm-${monthSlug(reference)}.${format}`;
    const content =
      format === "json"
        ? JSON.stringify(
            {
              mesReferencia: reference,
              clients: clients.map(sanitizeCrmClient),
            },
            null,
            2,
          )
        : exportCsv(clients, reference);
    downloadBlob(
      new Blob([content], {
        type: format === "json" ? "application/json" : "text/csv;charset=utf-8",
      }),
      filename,
    );
    toast.success(`Base CRM exportada · ${reference}.`);
  }

  async function importBase(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    if (!file) return;
    try {
      const rows = importRows(await file.text(), file.name);
      const validRows = rows.filter(
        (row) => typeof row["name"] === "string" || typeof row["email"] === "string",
      );
      if (!validRows.length) throw new Error("O arquivo não contém clientes válidos.");
      const existing = readCrmClients();
      const merged = [...existing];
      for (const row of validRows) {
        const incoming = row as CrmClient;
        const keyEmail = String(incoming.email ?? "")
          .trim()
          .toLocaleLowerCase("pt-BR");
        const keyCpf = cpfDigits(incoming.cpf);
        const index = merged.findIndex(
          (client) =>
            (keyEmail &&
              String(client.email ?? "")
                .trim()
                .toLocaleLowerCase("pt-BR") === keyEmail) ||
            (keyCpf.length === 11 && cpfDigits(client.cpf) === keyCpf),
        );
        if (index === -1) {
          merged.push(incoming);
        } else {
          merged[index] = {
            ...merged[index],
            ...incoming,
            id: merged[index]!.id,
            purchase_history: incoming.purchase_history ?? merged[index]!.purchase_history ?? [],
            saved_cards: incoming.saved_cards ?? merged[index]!.saved_cards ?? [],
          };
        }
      }
      writeCrmClients(merged);
      setClients(readCrmClients());
      toast.success(`${validRows.length} registro(s) importado(s) · ${reference}.`);
    } catch (cause) {
      toast.error(cause instanceof Error ? cause.message : "Não foi possível importar a base CRM.");
    } finally {
      event.currentTarget.value = "";
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (!form.name.trim()) {
      setError("Informe o nome.");
      return;
    }
    setError(undefined);
    save.mutate({
      data: {
        ...form,
        id: form.id || undefined,
        address: {
          street: form.street,
          number: form.number,
          complement: form.complement,
          neighborhood: form.neighborhood,
          city: form.city,
          state: form.state,
          postalCode: form.postalCode,
        },
      },
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="crm"
        title="Clientes / CRM"
        description="Cadastros, conversas e histórico de compras da loja pública e dos empreendedores."
        action={
          <Button
            onClick={() => {
              setForm(blank);
              setError(undefined);
              setOpen(true);
            }}
          >
            <Plus />
            Novo cliente
          </Button>
        }
      />
      <PanelSection
        title="Carteira de clientes"
        description={`${filtered.length} registro(s) · Base ${reference}`}
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportBase("json")}
              title={`Exportar base CRM JSON · ${reference}`}
            >
              <Download />
              JSON · {reference.split("/")[0]}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => exportBase("csv")}
              title={`Exportar base CRM CSV · ${reference}`}
            >
              <Download />
              CSV · {reference.split("/")[0]}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => importInput.current?.click()}
              title={`Importar base CRM · ${reference}`}
            >
              <Upload />
              Importar · {reference.split("/")[0]}
            </Button>
            <input
              ref={importInput}
              type="file"
              accept=".json,.csv,application/json,text/csv"
              className="sr-only"
              onChange={importBase}
            />
          </div>
        }
      >
        <div className="mb-5 flex flex-col gap-2 sm:flex-row">
          <div className="relative min-w-0 flex-1">
            <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
            <input
              aria-label="Buscar cliente"
              className="min-h-10 w-full rounded-xl border bg-background pl-9 pr-3 text-sm"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar nome, e-mail, CPF ou telefone"
            />
          </div>
          <Button
            variant={newsletterOnly ? "default" : "outline"}
            size="sm"
            onClick={() => setNewsletterOnly((value) => !value)}
          >
            Novidades por e-mail
          </Button>
        </div>
        {filtered.length === 0 ? (
          <div className="py-10 text-center">
            <UsersRound className="mx-auto mb-3 size-8 text-muted-foreground" />
            <p className="font-semibold">Nenhum cliente encontrado</p>
            <p className="mt-1 text-sm text-muted-foreground">
              Contas e compras da loja serão sincronizadas automaticamente com o CRM.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[940px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="px-3 py-3">Cliente</th>
                  <th className="px-3 py-3">CPF · WhatsApp</th>
                  <th className="px-3 py-3">Endereço</th>
                  <th className="px-3 py-3">Cadastro · origem</th>
                  <th className="px-3 py-3">Compras</th>
                  <th className="px-3 py-3">Histórico</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((client) => (
                  <tr key={client.id} className="border-b last:border-0">
                    <td className="px-3 py-4">
                      <p className="font-bold">{client.name}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {client.email || (client.contact as string) || "E-mail não informado"}
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      <p>{maskedCpf(client.cpf)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {client.phone
                          ? formatPhone(localPhone(client.phone))
                          : "Telefone não informado"}
                      </p>
                    </td>
                    <td className="max-w-64 px-3 py-4 text-xs">{fullAddress(client)}</td>
                    <td className="px-3 py-4">
                      <p>{registrationDate(client.registration_date)}</p>
                      <p className="mt-1 text-xs text-muted-foreground">{client.origin}</p>
                    </td>
                    <td className="px-3 py-4">
                      <p>{client.order_count ?? 0} pedido(s)</p>
                      <p className="mt-1 text-xs font-semibold">
                        {money.format(client.total_spent ?? 0)}
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      <Button size="sm" variant="outline" onClick={() => setSelected(client)}>
                        Ver detalhes ({getHistory(client).length})
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </PanelSection>

      <Dialog open={Boolean(selected)} onOpenChange={(isOpen) => !isOpen && setSelected(null)}>
        <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-2xl">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{selected.name}</DialogTitle>
                <DialogDescription>
                  {selected.email || "E-mail não informado"} · {selected.origin}
                </DialogDescription>
              </DialogHeader>
              <div className="grid gap-3 text-sm sm:grid-cols-2">
                <p>
                  <strong>CPF:</strong> {maskedCpf(selected.cpf)}
                </p>
                <p>
                  <strong>WhatsApp:</strong>{" "}
                  {selected.phone ? formatPhone(localPhone(selected.phone)) : "Não informado"}
                </p>
                <p className="sm:col-span-2">
                  <strong>Endereço:</strong> {fullAddress(selected)}
                </p>
                <p>
                  <strong>Cadastro:</strong> {selected.registration_date || "Não informado"}
                </p>
                <p>
                  <strong>Compras:</strong> {selected.order_count ?? 0} ·{" "}
                  {money.format(selected.total_spent ?? 0)}
                </p>
              </div>
              {selected.phone && (
                <a
                  className="inline-flex w-fit items-center rounded-xl border px-4 py-2 text-sm font-bold"
                  href={whatsappUrl(selected.phone)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Abrir conversa no WhatsApp
                </a>
              )}
              <section>
                <h3 className="font-bold">Histórico de compras</h3>
                {getHistory(selected).length ? (
                  <ul className="mt-2 space-y-2">
                    {getHistory(selected).map((entry, index) => {
                      const purchase = isRecord(entry) ? entry : {};
                      const items = Array.isArray(purchase["items"])
                        ? purchase["items"].map(String).join(", ")
                        : "";
                      return (
                        <li
                          key={`${String(purchase["orderNumber"] ?? purchase["id"] ?? "pedido")}-${index}`}
                          className="rounded-xl border p-3"
                        >
                          <p className="font-semibold">
                            {String(
                              purchase["orderNumber"] ??
                                purchase["order_number"] ??
                                purchase["id"] ??
                                "Pedido",
                            )}
                            {" · "}
                            {money.format(
                              Number(purchase["total"] ?? purchase["total_amount"] ?? 0),
                            )}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {String(purchase["date"] ?? purchase["order_date"] ?? "")}
                            {items ? ` · ${items}` : ""}
                          </p>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">Nenhuma compra registrada.</p>
                )}
              </section>
              <Button
                type="button"
                variant="outline"
                className="w-fit"
                onClick={() => {
                  const rawContact = typeof selected.contact === "string" ? selected.contact : "";
                  setForm({
                    id: selected.id,
                    name: selected.name,
                    contact: rawContact || selected.email || selected.phone || "",
                    email: String(selected.email ?? ""),
                    phone: String(selected.phone ?? ""),
                    cpf: String(selected.cpf ?? ""),
                    street: String(selected.address?.["street"] ?? ""),
                    number: String(selected.address?.["number"] ?? ""),
                    complement: String(selected.address?.["complement"] ?? ""),
                    neighborhood: String(selected.address?.["neighborhood"] ?? ""),
                    city: String(selected.address?.["city"] ?? ""),
                    state: String(selected.address?.["state"] ?? ""),
                    postalCode: String(
                      selected.postal_code ?? selected.address?.["postalCode"] ?? "",
                    ),
                    origin: String(selected.origin ?? ""),
                    notes: String(selected.notes ?? ""),
                    nextAction: String(selected.next_action ?? ""),
                    status: String(selected.status ?? "customer"),
                    consent: Boolean(selected.consent),
                    newsletterConsent: Boolean(selected.newsletter_consent),
                  });
                  setError(undefined);
                  setSelected(null);
                  setOpen(true);
                }}
              >
                Editar cadastro
              </Button>
              <section>
                <h3 className="font-bold">Cartões salvos</h3>
                {(selected.saved_cards ?? []).length ? (
                  <ul className="mt-2 space-y-1 text-sm">
                    {selected.saved_cards?.map((card, index) => (
                      <li key={`${card.brand}-${card.last4}-${index}`}>
                        {card.brand} · final {card.last4}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">Nenhum cartão salvo.</p>
                )}
              </section>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form.id ? "Editar cliente" : "Novo cliente"}</DialogTitle>
            <DialogDescription>
              Use apenas dados necessários e registre o consentimento quando houver.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={submit} className="space-y-4">
            <TextField
              label="Nome"
              required
              value={form.name}
              onChange={(event) => setForm({ ...form, name: event.target.value })}
            />
            <TextField
              label="Contato"
              value={form.contact}
              onChange={(event) => setForm({ ...form, contact: event.target.value })}
            />
            <TextField
              label="E-mail"
              type="email"
              value={form.email}
              onChange={(event) => setForm({ ...form, email: event.target.value })}
            />
            <TextField
              label="Telefone / WhatsApp"
              type="tel"
              value={form.phone}
              onChange={(event) => setForm({ ...form, phone: event.target.value })}
            />
            <TextField
              label="CPF"
              inputMode="numeric"
              value={form.cpf}
              onChange={(event) => setForm({ ...form, cpf: event.target.value })}
            />
            <TextField
              label="Rua / avenida"
              value={form.street}
              onChange={(event) => setForm({ ...form, street: event.target.value })}
            />
            <div className="grid grid-cols-2 gap-3">
              <TextField
                label="Número"
                value={form.number}
                onChange={(event) => setForm({ ...form, number: event.target.value })}
              />
              <TextField
                label="Complemento"
                value={form.complement}
                onChange={(event) => setForm({ ...form, complement: event.target.value })}
              />
              <TextField
                label="Bairro"
                value={form.neighborhood}
                onChange={(event) => setForm({ ...form, neighborhood: event.target.value })}
              />
              <TextField
                label="CEP"
                inputMode="numeric"
                value={form.postalCode}
                onChange={(event) => setForm({ ...form, postalCode: event.target.value })}
              />
              <TextField
                label="Cidade"
                value={form.city}
                onChange={(event) => setForm({ ...form, city: event.target.value })}
              />
              <TextField
                label="UF"
                value={form.state}
                onChange={(event) => setForm({ ...form, state: event.target.value })}
              />
            </div>
            <TextField
              label="Origem"
              value={form.origin}
              onChange={(event) => setForm({ ...form, origin: event.target.value })}
            />
            <Field label="Status">
              <Select value={form.status} onValueChange={(status) => setForm({ ...form, status })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="lead">Lead</SelectItem>
                  <SelectItem value="contacted">Em atendimento</SelectItem>
                  <SelectItem value="customer">Cliente</SelectItem>
                  <SelectItem value="inactive">Inativo</SelectItem>
                </SelectContent>
              </Select>
            </Field>
            <TextField
              label="Próxima ação"
              value={form.nextAction}
              onChange={(event) => setForm({ ...form, nextAction: event.target.value })}
            />
            <AreaField
              label="Notas"
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
            <div className="flex items-center gap-2">
              <Checkbox
                id="consent"
                checked={form.consent}
                onCheckedChange={(checked) => setForm({ ...form, consent: checked === true })}
              />
              <label htmlFor="consent" className="text-sm">
                Consentimento LGPD registrado
              </label>
            </div>
            <div className="flex items-start gap-2">
              <Checkbox
                id="newsletter-consent"
                checked={form.newsletterConsent}
                onCheckedChange={(checked) =>
                  setForm({ ...form, newsletterConsent: checked === true })
                }
              />
              <label htmlFor="newsletter-consent" className="text-sm">
                Inscrito para novidades, lançamentos e promoções por e-mail
              </label>
            </div>
            <FormError message={error} />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancelar
              </Button>
              <Button type="submit" disabled={save.isPending}>
                Salvar
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
