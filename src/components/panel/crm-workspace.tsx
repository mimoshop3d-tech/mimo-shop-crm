import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ArrowRight,
  Check,
  CirclePlus,
  MessageCircle,
  Plus,
  Search,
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
import { Field, TextField } from "@/components/form-fields";
import { formatDate, formatMoney } from "@/lib/business";
import { localPanelActions, readPanelData } from "@/lib/local-panel";
import {
  addCrmTask,
  convertLeadToOpportunity,
  convertRequestToOpportunity,
  createCrmLead,
  createCrmOpportunity,
  moveOpportunity,
  opportunityStages,
  readCrmWorkspace,
  subscribeCrmWorkspace,
  writeCrmWorkspace,
  type CrmOpportunity,
  type CrmWorkspaceData,
  type OpportunityStage,
} from "@/lib/crm-workspace";
import { PageHeader, PanelSection, usePanelData } from "./common";

type CrmSection = "consultas" | "oportunidades" | "tarefas" | "automacoes";

const blankLead = {
  name: "",
  contact: "",
  company: "",
  channel: "WhatsApp",
  interest: "",
  notes: "",
};

const blankOpportunity = {
  title: "",
  company: "",
  businessType: "",
  occasion: "",
  objective: "",
  productIdea: "",
  estimatedQuantity: null as number | null,
  personalization: "",
  channel: "WhatsApp",
  estimatedValue: null as number | null,
  probability: 10,
  expectedCloseDate: "",
};

function localDateTime(value: string) {
  return new Date(value).toLocaleString("pt-BR", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

function crmError(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Não foi possível salvar os dados.";
}

export function CrmWorkspacePage({ section }: { section: CrmSection }) {
  const panelData = usePanelData();
  const [data, setData] = useState<CrmWorkspaceData>();
  const [loadError, setLoadError] = useState<string>();
  const [leadFormOpen, setLeadFormOpen] = useState(false);
  const [opportunityFormOpen, setOpportunityFormOpen] = useState(false);
  const [leadForm, setLeadForm] = useState(blankLead);
  const [opportunityForm, setOpportunityForm] = useState(blankOpportunity);
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDueAt, setTaskDueAt] = useState("");
  const [query, setQuery] = useState("");
  const [listView, setListView] = useState(false);
  const [selectedOpportunityId, setSelectedOpportunityId] = useState<string>();

  useEffect(() => {
    const refresh = () => {
      try {
        setData(readCrmWorkspace());
        setLoadError(undefined);
      } catch (error) {
        setLoadError(crmError(error));
      }
    };
    refresh();
    return subscribeCrmWorkspace(refresh);
  }, []);

  useEffect(() => {
    if (!data || section !== "automacoes") return;
    const rule = data.automationRules.find((item) => item.id === "follow-up");
    if (!rule?.active) return;
    const now = Date.now();
    const dueOpportunity = data.opportunities.find((opportunity) => {
      if (
        !["Orçamento enviado", "Aguardando resposta"].includes(
          opportunity.stage,
        )
      )
        return false;
      if (data.tasks.some((task) => task.opportunityId === opportunity.id))
        return false;
      const sentActivity = data.activities.find(
        (item) =>
          item.opportunityId === opportunity.id &&
          item.action === "Etapa alterada" &&
          item.detail.endsWith("→ Orçamento enviado"),
      );
      return Boolean(
        sentActivity &&
        now - new Date(sentActivity.createdAt).getTime() >=
          2 * 24 * 60 * 60 * 1000,
      );
    });
    if (!dueOpportunity) return;
    try {
      const withTask = addCrmTask(
        data,
        `Retornar sobre o orçamento: ${dueOpportunity.title}`,
        new Date().toISOString(),
        dueOpportunity.id,
      );
      const next = {
        ...withTask,
        automationRuns: [
          {
            id: crypto.randomUUID(),
            ruleId: rule.id,
            detail: `Tarefa interna criada para ${dueOpportunity.title}.`,
            createdAt: new Date().toISOString(),
          },
          ...withTask.automationRuns,
        ],
      };
      writeCrmWorkspace(next);
      setData(next);
      toast.info(
        "Uma tarefa interna de follow-up foi criada para um orçamento sem retorno.",
      );
    } catch (error) {
      toast.error(crmError(error));
    }
  }, [data, section]);

  function commit(next: CrmWorkspaceData, message?: string) {
    try {
      writeCrmWorkspace(next);
      setData(next);
      if (message) toast.success(message);
      setLoadError(undefined);
    } catch (error) {
      toast.error(crmError(error));
    }
  }

  const visibleOpportunities = useMemo(() => {
    if (!data) return [];
    const term = query.trim().toLocaleLowerCase("pt-BR");
    return data.opportunities.filter(
      (item) =>
        !term ||
        `${item.title} ${item.company} ${item.productIdea} ${item.channel}`
          .toLocaleLowerCase("pt-BR")
          .includes(term),
    );
  }, [data, query]);

  function submitLead(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    try {
      const next = createCrmLead(data, leadForm);
      commit(next, "Consulta salva.");
      setLeadForm(blankLead);
      setLeadFormOpen(false);
    } catch (error) {
      toast.error(crmError(error));
    }
  }

  function submitOpportunity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    try {
      const next = createCrmOpportunity(data, opportunityForm);
      commit(next, "Orçamento criado. O valor permanece como previsão.");
      setOpportunityForm(blankOpportunity);
      setOpportunityFormOpen(false);
    } catch (error) {
      toast.error(crmError(error));
    }
  }

  async function convertLead(leadId: string) {
    if (!data) return;
    try {
      const result = convertLeadToOpportunity(data, leadId);
      if (!result.created) {
        toast.info(
          "Esta consulta já foi convertida; nenhum registro duplicado foi criado.",
        );
        return;
      }
      const lead = data.leads.find((item) => item.id === leadId);
      if (!lead) throw new Error("A consulta não foi encontrada.");
      await localPanelActions.saveClient({
        data: {
          name: lead.name,
          contact: lead.contact,
          origin: lead.channel,
          notes: lead.notes,
        },
      });
      const client = readPanelData().clients.find(
        (item) =>
          item.contact?.trim().toLocaleLowerCase("pt-BR") ===
          lead.contact.trim().toLocaleLowerCase("pt-BR"),
      );
      const linked = client
        ? {
            ...result.data,
            opportunities: result.data.opportunities.map((item) =>
              item.id === result.opportunity.id
                ? { ...item, clientId: client.id }
                : item,
            ),
          }
        : result.data;
      commit(
        linked,
        "Consulta convertida em orçamento e vinculada ao cliente.",
      );
      setSelectedOpportunityId(result.opportunity.id);
    } catch (error) {
      toast.error(crmError(error));
    }
  }

  async function convertPublicRequest(requestId: string) {
    if (!data) return;
    const request = panelData.requests.find((item) => item.id === requestId);
    if (!request) {
      toast.error(
        "A consulta não foi encontrada. Atualize a página e tente novamente.",
      );
      return;
    }
    try {
      const result = convertRequestToOpportunity(data, {
        ...request,
        origin:
          "origin" in request && typeof request.origin === "string"
            ? request.origin
            : "Loja pública",
      });
      if (!result.created) {
        toast.info(
          "Esta consulta já foi convertida; nenhum registro duplicado foi criado.",
        );
        return;
      }
      await localPanelActions.saveClient({
        data: {
          name: request.customer_name,
          contact: request.contact,
          origin: "Loja pública",
          notes: request.notes ?? "",
        },
      });
      const client = readPanelData().clients.find(
        (item) => item.contact?.trim() === request.contact.trim(),
      );
      const withClient = client
        ? {
            ...result.data,
            opportunities: result.data.opportunities.map((item) =>
              item.id === result.opportunity.id
                ? { ...item, clientId: client.id }
                : item,
            ),
          }
        : result.data;
      await localPanelActions.updateRequestStatus({
        data: { id: request.id, status: "converted" },
      });
      commit(withClient);
      toast.success("Consulta convertida e vinculada ao cadastro existente.");
      setSelectedOpportunityId(result.opportunity.id);
    } catch (error) {
      toast.error(
        `${crmError(error)} A consulta continua disponível para tentar novamente.`,
      );
    }
  }

  function changeStage(opportunityId: string, stage: OpportunityStage) {
    if (!data) return;
    try {
      commit(
        moveOpportunity(data, opportunityId, stage),
        "Etapa e linha do tempo atualizadas.",
      );
    } catch (error) {
      toast.error(crmError(error));
    }
  }

  function submitTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!data) return;
    try {
      const next = addCrmTask(data, taskTitle, taskDueAt);
      commit(next, "Retorno agendado.");
      setTaskTitle("");
      setTaskDueAt("");
    } catch (error) {
      toast.error(crmError(error));
    }
  }

  function toggleRule(ruleId: string) {
    if (!data) return;
    const next = {
      ...data,
      automationRules: data.automationRules.map((rule) =>
        rule.id === ruleId ? { ...rule, active: !rule.active } : rule,
      ),
      automationRuns: [
        {
          id: crypto.randomUUID(),
          ruleId,
          detail: data.automationRules.find((rule) => rule.id === ruleId)
            ?.active
            ? "Regra pausada pela proprietária."
            : "Regra ativada pela proprietária.",
          createdAt: new Date().toISOString(),
        },
        ...data.automationRuns,
      ],
    };
    commit(next, "Preferência de automação salva.");
  }

  if (loadError) {
    return (
      <PanelSection title="Não foi possível abrir o workspace CRM">
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
        <p className="mt-2 text-sm text-muted-foreground">
          Os dados digitados não foram substituídos. Verifique o armazenamento
          do navegador e tente novamente.
        </p>
      </PanelSection>
    );
  }
  if (!data)
    return (
      <p className="text-sm text-muted-foreground">Carregando workspace...</p>
    );

  if (section === "consultas") {
    return (
      <>
        <PageHeader
          eyebrow="entrada comercial"
          title="Consultas & Leads"
          description="Registre contatos ainda em descoberta e converta para orçamento quando houver uma oportunidade concreta."
          action={
            <Button onClick={() => setLeadFormOpen((open) => !open)}>
              <Plus /> Nova consulta
            </Button>
          }
        />
        {leadFormOpen && (
          <PanelSection title="Nova consulta">
            <form onSubmit={submitLead} className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Nome do contato"
                required
                value={leadForm.name}
                onChange={(event) =>
                  setLeadForm({ ...leadForm, name: event.target.value })
                }
              />
              <TextField
                label="WhatsApp ou e-mail"
                required
                value={leadForm.contact}
                onChange={(event) =>
                  setLeadForm({ ...leadForm, contact: event.target.value })
                }
              />
              <TextField
                label="Empresa (opcional)"
                value={leadForm.company}
                onChange={(event) =>
                  setLeadForm({ ...leadForm, company: event.target.value })
                }
              />
              <TextField
                label="Canal de origem"
                required
                value={leadForm.channel}
                onChange={(event) =>
                  setLeadForm({ ...leadForm, channel: event.target.value })
                }
              />
              <TextField
                label="Ideia ou produto relacionado"
                value={leadForm.interest}
                onChange={(event) =>
                  setLeadForm({ ...leadForm, interest: event.target.value })
                }
              />
              <TextField
                label="Notas iniciais"
                value={leadForm.notes}
                onChange={(event) =>
                  setLeadForm({ ...leadForm, notes: event.target.value })
                }
              />
              <div className="flex gap-2 sm:col-span-2">
                <Button type="submit">Salvar consulta</Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLeadFormOpen(false)}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </PanelSection>
        )}
        <div className="mt-5 grid gap-5 xl:grid-cols-2">
          <PanelSection
            title="Leads registrados"
            description="Prospects ainda sem oportunidade confirmada."
          >
            {data.leads.length === 0 ? (
              <div className="py-8 text-center text-sm text-muted-foreground">
                <MessageCircle className="mx-auto mb-2 size-7" />
                Nenhuma consulta manual registrada.
              </div>
            ) : (
              <div className="space-y-3">
                {data.leads.map((lead) => (
                  <article
                    key={lead.id}
                    className="rounded-xl border bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="font-bold">{lead.name}</h3>
                        <p className="text-sm text-muted-foreground">
                          {lead.contact} · {lead.channel}
                        </p>
                        <p className="mt-2 text-sm">
                          {lead.interest || "Interesse ainda em descoberta"}
                        </p>
                        {lead.company && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {lead.company}
                          </p>
                        )}
                      </div>
                      {lead.opportunityId ? (
                        <span className="rounded-full bg-[#EFE4FA] px-3 py-1 text-xs font-semibold">
                          Convertida
                        </span>
                      ) : (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => void convertLead(lead.id)}
                        >
                          Converter em orçamento <ArrowRight />
                        </Button>
                      )}
                    </div>
                    {lead.notes && (
                      <p className="mt-3 text-sm text-muted-foreground">
                        {lead.notes}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </PanelSection>
          <PanelSection
            title="Solicitações da loja"
            description="Mensagens recebidas no formulário público."
          >
            {panelData.requests.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Nenhuma consulta recebida pelo site. Novas mensagens aparecerão
                aqui.
              </p>
            ) : (
              <div className="space-y-3">
                {panelData.requests.map((request) => {
                  const converted = data.opportunities.some(
                    (item) => item.leadId === request.id,
                  );
                  return (
                    <article
                      key={request.id}
                      className="rounded-xl border bg-white p-4"
                    >
                      <h3 className="font-bold">{request.customer_name}</h3>
                      <p className="text-sm text-muted-foreground">
                        {request.contact} · {formatDate(request.created_at)}
                      </p>
                      <p className="mt-2 text-sm">{request.product_name}</p>
                      {request.notes && (
                        <p className="mt-1 text-sm text-muted-foreground">
                          {request.notes}
                        </p>
                      )}
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs text-muted-foreground">
                          Status: {request.status}
                        </span>
                        {converted ? (
                          <span className="rounded-full bg-[#EFE4FA] px-3 py-1 text-xs font-semibold">
                            Orçamento criado
                          </span>
                        ) : (
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void convertPublicRequest(request.id)
                            }
                          >
                            Converter em orçamento <ArrowRight />
                          </Button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </PanelSection>
        </div>
      </>
    );
  }

  if (section === "oportunidades") {
    const potential = visibleOpportunities
      .filter((item) => !["Aprovada", "Perdida"].includes(item.stage))
      .reduce((sum, item) => sum + (item.estimatedValue ?? 0), 0);
    return (
      <>
        <PageHeader
          eyebrow="funil comercial"
          title="Orçamentos & Oportunidades"
          description="Acompanhe cada negociação. O potencial desta tela é previsão e nunca é somado ao faturamento."
          action={
            <Button onClick={() => setOpportunityFormOpen((open) => !open)}>
              <Plus /> Novo orçamento
            </Button>
          }
        />
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border bg-white p-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Potencial em aberto
            </p>
            <p className="mt-1 text-xl font-extrabold">
              {formatMoney(potential)}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
              <input
                className="h-10 w-56 rounded-lg border bg-white pl-9 pr-3 text-sm"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar orçamento"
                aria-label="Buscar orçamento"
              />
            </label>
            <Button
              variant={listView ? "secondary" : "outline"}
              onClick={() => setListView((value) => !value)}
            >
              {listView ? "Ver Kanban" : "Ver lista"}
            </Button>
          </div>
        </div>
        {opportunityFormOpen && (
          <PanelSection title="Novo orçamento">
            <form
              onSubmit={submitOpportunity}
              className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3"
            >
              <TextField
                label="Nome da oportunidade"
                required
                value={opportunityForm.title}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    title: event.target.value,
                  })
                }
              />
              <TextField
                label="Empresa (opcional)"
                value={opportunityForm.company}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    company: event.target.value,
                  })
                }
              />
              <TextField
                label="Tipo de negócio"
                value={opportunityForm.businessType}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    businessType: event.target.value,
                  })
                }
              />
              <TextField
                label="Ocasião"
                value={opportunityForm.occasion}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    occasion: event.target.value,
                  })
                }
              />
              <TextField
                label="Objetivo do brinde"
                value={opportunityForm.objective}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    objective: event.target.value,
                  })
                }
              />
              <TextField
                label="Ideia ou produto relacionado"
                value={opportunityForm.productIdea}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    productIdea: event.target.value,
                  })
                }
              />
              <TextField
                label="Quantidade estimada"
                type="number"
                min="0"
                value={opportunityForm.estimatedQuantity ?? ""}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    estimatedQuantity: event.target.value
                      ? Number(event.target.value)
                      : null,
                  })
                }
              />
              <TextField
                label="Personalização (nome, cor, QR, NFC, ferragens)"
                value={opportunityForm.personalization}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    personalization: event.target.value,
                  })
                }
              />
              <TextField
                label="Canal de origem"
                required
                value={opportunityForm.channel}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    channel: event.target.value,
                  })
                }
              />
              <TextField
                label="Valor potencial (R$)"
                type="number"
                min="0"
                step="0.01"
                value={opportunityForm.estimatedValue ?? ""}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    estimatedValue: event.target.value
                      ? Number(event.target.value)
                      : null,
                  })
                }
              />
              <TextField
                label="Probabilidade (%)"
                type="number"
                min="0"
                max="100"
                value={opportunityForm.probability}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    probability: Number(event.target.value),
                  })
                }
              />
              <TextField
                label="Fechamento previsto"
                type="date"
                value={opportunityForm.expectedCloseDate}
                onChange={(event) =>
                  setOpportunityForm({
                    ...opportunityForm,
                    expectedCloseDate: event.target.value,
                  })
                }
              />
              <div className="flex gap-2 sm:col-span-2 xl:col-span-3">
                <Button type="submit">Salvar orçamento</Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpportunityFormOpen(false)}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </PanelSection>
        )}
        <div
          className={`mt-5 ${listView ? "space-y-3" : "grid gap-3 xl:grid-cols-4"}`}
        >
          {(listView ? ["Todas as etapas"] : opportunityStages).map((stage) => {
            const items = listView
              ? visibleOpportunities
              : visibleOpportunities.filter((item) => item.stage === stage);
            return (
              <section
                key={stage}
                className="min-w-0 rounded-2xl border border-[#3B195B]/10 bg-white/70 p-3"
                onDragOver={(event) => {
                  if (!listView) event.preventDefault();
                }}
                onDrop={(event) => {
                  if (listView) return;
                  event.preventDefault();
                  const target = opportunityStages.find(
                    (candidate) => candidate === stage,
                  );
                  const opportunityId =
                    event.dataTransfer.getData("text/plain");
                  if (target && opportunityId)
                    changeStage(opportunityId, target);
                }}
              >
                <h2 className="mb-3 flex items-center justify-between gap-2 px-1 text-sm font-bold">
                  <span>{stage}</span>
                  <span className="rounded-full bg-[#EFE4FA] px-2 py-0.5 text-xs">
                    {items.length}
                  </span>
                </h2>
                <div
                  className={
                    listView
                      ? "grid gap-3 md:grid-cols-2 xl:grid-cols-3"
                      : "space-y-3"
                  }
                >
                  {items.map((item) => (
                    <OpportunityCard
                      key={item.id}
                      item={item}
                      allItems={visibleOpportunities}
                      onStage={(nextStage) => changeStage(item.id, nextStage)}
                      onSelect={() => setSelectedOpportunityId(item.id)}
                      listView={listView}
                    />
                  ))}
                </div>
                {items.length === 0 && !listView && (
                  <p className="px-1 py-4 text-xs text-muted-foreground">
                    Nenhuma oportunidade nesta etapa.
                  </p>
                )}
              </section>
            );
          })}
        </div>
        {selectedOpportunityId && (
          <OpportunityRecord
            opportunity={data.opportunities.find(
              (item) => item.id === selectedOpportunityId,
            )}
            data={data}
            panelData={panelData}
            onClose={() => setSelectedOpportunityId(undefined)}
          />
        )}
      </>
    );
  }

  if (section === "tarefas") {
    const openTasks = data.tasks.filter((task) => task.status === "open");
    return (
      <>
        <PageHeader
          eyebrow="rotina e relacionamento"
          title="Tarefas & Retornos"
          description="Organize os próximos passos e acompanhe os retornos sem perder o contexto da oportunidade."
        />
        <PanelSection title="Agendar retorno">
          <form
            onSubmit={submitTask}
            className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]"
          >
            <TextField
              label="Próxima ação"
              required
              value={taskTitle}
              onChange={(event) => setTaskTitle(event.target.value)}
              placeholder="Ex.: confirmar quantidade com a empresa"
            />
            <TextField
              label="Data do retorno"
              type="datetime-local"
              required
              value={taskDueAt}
              onChange={(event) => setTaskDueAt(event.target.value)}
            />
            <div className="flex items-end">
              <Button type="submit">
                <Plus /> Agendar
              </Button>
            </div>
          </form>
        </PanelSection>
        <PanelSection
          title={`Em aberto (${openTasks.length})`}
          description="Tarefas atrasadas aparecem primeiro."
        >
          {data.tasks.length === 0 ? (
            <div className="py-8 text-center text-sm text-muted-foreground">
              <CirclePlus className="mx-auto mb-2 size-7" />
              Nenhum retorno agendado. Crie uma tarefa para definir a próxima
              ação.
            </div>
          ) : (
            <div className="space-y-2">
              {[...data.tasks]
                .sort((a, b) => a.dueAt.localeCompare(b.dueAt))
                .map((task) => {
                  const overdue =
                    task.status === "open" &&
                    new Date(task.dueAt).getTime() < Date.now();
                  return (
                    <article
                      key={task.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border bg-white p-4"
                    >
                      <div>
                        <p
                          className={`font-semibold ${overdue ? "text-destructive" : ""}`}
                        >
                          {task.title}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Retorno: {localDateTime(task.dueAt)}
                          {task.opportunityId
                            ? ` · ${data.opportunities.find((item) => item.id === task.opportunityId)?.title ?? "Oportunidade"}`
                            : ""}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={
                          task.status === "done" ? "secondary" : "outline"
                        }
                        disabled={task.status === "done"}
                        onClick={() =>
                          commit(
                            {
                              ...data,
                              tasks: data.tasks.map((item) =>
                                item.id === task.id
                                  ? { ...item, status: "done" }
                                  : item,
                              ),
                            },
                            "Tarefa concluída.",
                          )
                        }
                      >
                        <Check />{" "}
                        {task.status === "done" ? "Concluída" : "Concluir"}
                      </Button>
                    </article>
                  );
                })}
            </div>
          )}
        </PanelSection>
      </>
    );
  }

  const lowStock = panelData.inventory.filter(
    (item) =>
      item.minimum_quantity !== null &&
      item.quantity_remaining <= item.minimum_quantity,
  );
  return (
    <>
      <PageHeader
        eyebrow="regras internas"
        title="Automações & Regras"
        description="Regras locais e auditáveis. Nenhuma automação envia mensagens, altera preços ou movimenta caixa/estoque."
      />
      {lowStock.length > 0 && (
        <PanelSection
          title="Alerta de estoque baixo"
          description="Alerta visual; nenhuma baixa ou compra é feita automaticamente."
        >
          <div className="space-y-2">
            {lowStock.map((item) => (
              <p
                key={item.id}
                className="rounded-lg bg-[#EFE4FA] px-3 py-2 text-sm font-medium"
              >
                {item.name}: {item.quantity_remaining} {item.unit} (mínimo{" "}
                {item.minimum_quantity} {item.unit})
              </p>
            ))}
          </div>
        </PanelSection>
      )}
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {data.automationRules.map((rule) => (
          <article key={rule.id} className="rounded-2xl border bg-white p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="font-bold">{rule.name}</h2>
                <p className="mt-3 text-xs font-semibold uppercase text-muted-foreground">
                  Gatilho
                </p>
                <p className="text-sm">{rule.trigger}</p>
                <p className="mt-2 text-xs font-semibold uppercase text-muted-foreground">
                  Condições
                </p>
                <p className="text-sm">{rule.conditions}</p>
                <p className="mt-2 text-xs font-semibold uppercase text-muted-foreground">
                  Ação
                </p>
                <p className="text-sm">{rule.action}</p>
              </div>
              <Button
                size="sm"
                variant={rule.active ? "secondary" : "outline"}
                onClick={() => toggleRule(rule.id)}
              >
                {rule.active ? "Ativa" : "Pausada"}
              </Button>
            </div>
          </article>
        ))}
      </div>
      <PanelSection
        title="Histórico de execução"
        description="Ações internas iniciadas ou pausadas pela proprietária."
      >
        {data.automationRuns.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">
            Nenhuma execução registrada.
          </p>
        ) : (
          <div className="divide-y">
            {data.automationRuns.map((run) => (
              <p key={run.id} className="py-3 text-sm">
                {localDateTime(run.createdAt)} ·{" "}
                {data.automationRules.find((rule) => rule.id === run.ruleId)
                  ?.name ?? "Regra"}{" "}
                · {run.detail}
              </p>
            ))}
          </div>
        )}
      </PanelSection>
    </>
  );
}

function OpportunityCard({
  item,
  allItems,
  onStage,
  onSelect,
  listView,
}: {
  item: CrmOpportunity;
  allItems: CrmOpportunity[];
  onStage: (stage: OpportunityStage) => void;
  onSelect: () => void;
  listView: boolean;
}) {
  return (
    <article
      draggable={!listView}
      onDragStart={(event) => {
        event.dataTransfer.setData("text/plain", item.id);
        event.dataTransfer.effectAllowed = "move";
      }}
      className={`rounded-xl border border-[#3B195B]/10 bg-white p-3 ${listView ? "md:flex md:items-center md:justify-between md:gap-4" : "cursor-grab active:cursor-grabbing"}`}
    >
      <button
        type="button"
        onClick={onSelect}
        className="block min-w-0 text-left"
      >
        <h3 className="truncate text-sm font-bold text-[#3B195B]">
          {item.title}
        </h3>
        {item.company && (
          <p className="mt-1 text-xs text-muted-foreground">{item.company}</p>
        )}
        <p className="mt-2 text-xs text-muted-foreground">
          {item.channel} · {item.probability}%
        </p>
        <p className="mt-1 text-sm font-semibold">
          {formatMoney(item.estimatedValue)}
        </p>
      </button>
      <label className="mt-3 block text-xs font-medium text-muted-foreground">
        Etapa
        <select
          aria-label={`Etapa de ${item.title}`}
          className="mt-1 h-9 w-full rounded-lg border bg-white px-2 text-xs text-foreground"
          value={item.stage}
          onChange={(event) => onStage(event.target.value as OpportunityStage)}
        >
          {opportunityStages.map((stage) => (
            <option key={stage} value={stage}>
              {stage}
            </option>
          ))}
        </select>
      </label>
      <p className="sr-only">{allItems.length} oportunidades visíveis</p>
    </article>
  );
}

function OpportunityRecord({
  opportunity,
  data,
  panelData,
  onClose,
}: {
  opportunity: CrmOpportunity | undefined;
  data: CrmWorkspaceData;
  panelData: ReturnType<typeof usePanelData>;
  onClose: () => void;
}) {
  const [tab, setTab] = useState("Detalhes");
  const [note, setNote] = useState("");
  const [orderConfirmOpen, setOrderConfirmOpen] = useState(false);
  const [orderCreating, setOrderCreating] = useState(false);
  const record = opportunity;
  if (!record) return null;
  const recordId = record.id;
  const recordChannel = record.channel;
  const recordStage = record.stage;
  const recordEstimatedValue = record.estimatedValue;
  const recordEstimatedQuantity = record.estimatedQuantity;
  const recordClientId = record.clientId;
  const recordProductIdea = record.productIdea;
  const recordTitle = record.title;
  const recordPersonalization = record.personalization;
  const tabs = [
    "Detalhes",
    "Linha do tempo",
    "Pedidos & Orçamentos",
    "Arquivos/Referências",
  ];
  const activities = data.activities.filter(
    (item) => item.opportunityId === record.id,
  );
  const linkedOrders = panelData.orders.filter(
    (order) => order.client_id === record.clientId,
  );
  const opportunityOrders = panelData.orders.filter((order) =>
    order.notes?.includes(`CRM opportunity: ${record.id}`),
  );

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!note.trim()) return;
    try {
      writeCrmWorkspace({
        ...data,
        activities: [
          {
            id: crypto.randomUUID(),
            opportunityId: recordId,
            action: "Nota registrada",
            detail: note.trim(),
            createdAt: new Date().toISOString(),
            channel: recordChannel,
          },
          ...data.activities,
        ],
      });
      toast.success("Nota adicionada à linha do tempo.");
      setNote("");
    } catch (error) {
      toast.error(crmError(error));
    }
  }

  async function createOrder() {
    if (recordStage !== "Aprovada" || !recordEstimatedValue) {
      toast.error(
        "Aprove a oportunidade e confirme o valor antes de criar o pedido.",
      );
      return;
    }
    setOrderCreating(true);
    try {
      const quantity = Math.max(1, recordEstimatedQuantity ?? 1);
      await localPanelActions.saveOrder({
        data: {
          orderNumber: `OPP-${Date.now()}`,
          orderDate: new Date().toISOString().slice(0, 10),
          channel: recordChannel,
          clientId: recordClientId,
          productId: null,
          itemName: recordProductIdea || recordTitle,
          quantity,
          unitPrice: recordEstimatedValue / quantity,
          totalAmount: recordEstimatedValue,
          status: "awaiting_proof",
          marketplaceFeePercentage: null,
          marketplaceFeeAmount: null,
          firstName: "",
          proofStatus: "pending",
          freeRevisionUsed: false,
          photoConsent: false,
          photoRetentionUntil: null,
          notes: `CRM opportunity: ${recordId}. Personalização: ${recordPersonalization || "a definir"}`,
        },
      });
      writeCrmWorkspace({
        ...data,
        activities: [
          {
            id: crypto.randomUUID(),
            opportunityId: recordId,
            action: "Pedido criado",
            detail: "A oportunidade aprovada foi aberta na fila de produção.",
            createdAt: new Date().toISOString(),
            channel: recordChannel,
          },
          ...data.activities,
        ],
      });
      toast.success("Pedido criado na fila de produção.");
      setOrderConfirmOpen(false);
    } catch (error) {
      toast.error(`${crmError(error)} A oportunidade continua preservada.`);
    } finally {
      setOrderCreating(false);
    }
  }

  return (
    <section
      className="fixed inset-0 z-[70] overflow-y-auto bg-[#251138]/35 p-3 sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-label={`Registro da oportunidade ${record.title}`}
    >
      <div className="mx-auto max-w-4xl rounded-2xl bg-[#FAF9F5] p-4 shadow-2xl sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              Oportunidade · {record.stage}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-[#3B195B]">
              {record.title}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {record.channel}
              {record.company ? ` · ${record.company}` : ""}
            </p>
          </div>
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
        </div>
        <div className="mt-5 flex gap-1 overflow-x-auto border-b">
          {tabs.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTab(item)}
              className={`shrink-0 border-b-2 px-3 py-2 text-sm font-semibold ${tab === item ? "border-[#3B195B] text-[#3B195B]" : "border-transparent text-muted-foreground"}`}
            >
              {item}
            </button>
          ))}
        </div>
        {tab === "Detalhes" && (
          <div className="grid gap-3 py-5 sm:grid-cols-2">
            <Field label="Valor potencial">
              <p>{formatMoney(record.estimatedValue)}</p>
            </Field>
            <Field label="Probabilidade">
              <p>{record.probability}%</p>
            </Field>
            <Field label="Quantidade estimada">
              <p>{record.estimatedQuantity ?? "A definir"}</p>
            </Field>
            <Field label="Fechamento previsto">
              <p>{record.expectedCloseDate || "A definir"}</p>
            </Field>
            <Field label="Ocasião">
              <p>{record.occasion || "A definir"}</p>
            </Field>
            <Field label="Objetivo">
              <p>{record.objective || "A definir"}</p>
            </Field>
            <Field label="Personalização">
              <p>{record.personalization || "A definir"}</p>
            </Field>
            <Field label="Empresa">
              <p>{record.company || "Pessoa física / não informada"}</p>
            </Field>
          </div>
        )}
        {tab === "Linha do tempo" && (
          <div className="py-5">
            <form onSubmit={saveNote} className="mb-5 flex gap-2">
              <input
                className="h-10 min-w-0 flex-1 rounded-lg border bg-white px-3 text-sm"
                aria-label="Nova nota"
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Registrar conversa ou próximo passo..."
              />
              <Button type="submit">Nova nota</Button>
            </form>
            {activities.length === 0 ? (
              <p className="py-5 text-center text-sm text-muted-foreground">
                Nenhuma atividade registrada ainda.
              </p>
            ) : (
              <ol className="space-y-3">
                {activities.map((item) => (
                  <li
                    key={item.id}
                    className="border-l-2 border-[#D8B9F2] pl-4"
                  >
                    <p className="text-xs text-muted-foreground">
                      {localDateTime(item.createdAt)} · {item.channel}
                    </p>
                    <p className="font-semibold">{item.action}</p>
                    <p className="text-sm">{item.detail}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        )}
        {tab === "Pedidos & Orçamentos" && (
          <div className="py-5">
            <p className="mb-3 rounded-xl bg-[#EFE4FA] p-3 text-sm">
              Potencial do orçamento: {formatMoney(record.estimatedValue)}. Este
              valor não é receita realizada.
            </p>
            {record.stage === "Aprovada" && opportunityOrders.length === 0 && (
              <Button
                className="mb-4"
                onClick={() => setOrderConfirmOpen(true)}
              >
                Abrir pedido de produção
              </Button>
            )}
            {opportunityOrders.length > 0 && (
              <p className="mb-3 text-sm font-semibold text-[#3B195B]">
                Pedido de produção já criado para esta oportunidade.
              </p>
            )}
            {linkedOrders.length === 0 ? (
              <p className="py-5 text-center text-sm text-muted-foreground">
                Nenhum pedido confirmado vinculado.
              </p>
            ) : (
              linkedOrders.map((order) => (
                <p key={order.id} className="border-b py-3 text-sm">
                  Pedido #{order.order_number} · {order.status} ·{" "}
                  {formatMoney(order.total_amount)}
                </p>
              ))
            )}
          </div>
        )}
        {tab === "Arquivos/Referências" && (
          <div className="py-6 text-sm text-muted-foreground">
            {record.personalization ||
              "Nenhuma referência ou detalhe de personalização anexado."}
          </div>
        )}
      </div>
      <Dialog open={orderConfirmOpen} onOpenChange={setOrderConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar abertura do pedido?</DialogTitle>
            <DialogDescription>
              Esta oportunidade aprovada será registrada como pedido na fila de
              produção por {formatMoney(record.estimatedValue)}. O valor deixará
              de ser previsão e passará a constar nos pedidos.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setOrderConfirmOpen(false)}
              disabled={orderCreating}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              onClick={() => void createOrder()}
              disabled={orderCreating}
            >
              {orderCreating ? "Criando..." : "Confirmar e abrir pedido"}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </section>
  );
}
