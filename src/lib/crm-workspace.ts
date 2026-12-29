import { requireIsabelaProfile } from "./local-session";
import type { OrderRequest } from "./business";

const STORAGE_KEY = "mimo_crm_workspace_v1";
export const CRM_WORKSPACE_CHANGE = "mimo-crm-workspace-change";

export const opportunityStages = [
  "Consulta recebida",
  "Entender necessidade",
  "Ideia em avaliação",
  "Orçamento enviado",
  "Aguardando resposta",
  "Aprovada",
  "Perdida",
] as const;

export type OpportunityStage = (typeof opportunityStages)[number];

export type CrmLead = {
  id: string;
  name: string;
  contact: string;
  company: string;
  channel: string;
  interest: string;
  notes: string;
  opportunityId: string | null;
  createdAt: string;
};

export type CrmCompany = {
  id: string;
  name: string;
  segment: string;
  contact: string;
  email: string;
  cnpj: string;
  notes: string;
  createdAt: string;
};

export type CrmOpportunity = {
  id: string;
  leadId: string | null;
  clientId: string | null;
  title: string;
  company: string;
  businessType: string;
  occasion: string;
  objective: string;
  productIdea: string;
  estimatedQuantity: number | null;
  personalization: string;
  channel: string;
  estimatedValue: number | null;
  probability: number;
  expectedCloseDate: string;
  stage: OpportunityStage;
  createdAt: string;
  updatedAt: string;
};

export type CrmActivity = {
  id: string;
  opportunityId: string;
  action: string;
  detail: string;
  createdAt: string;
  channel: string;
};

export type CrmTask = {
  id: string;
  title: string;
  dueAt: string;
  opportunityId: string | null;
  status: "open" | "done";
  createdAt: string;
};

export type AutomationRule = {
  id: string;
  name: string;
  trigger: string;
  conditions: string;
  action: string;
  active: boolean;
};

export type AutomationRun = {
  id: string;
  ruleId: string;
  detail: string;
  createdAt: string;
};

export type CrmWorkspaceData = {
  companies: CrmCompany[];
  leads: CrmLead[];
  opportunities: CrmOpportunity[];
  activities: CrmActivity[];
  tasks: CrmTask[];
  automationRules: AutomationRule[];
  automationRuns: AutomationRun[];
};

const defaultWorkspace: CrmWorkspaceData = {
  companies: [],
  leads: [],
  opportunities: [],
  activities: [],
  tasks: [],
  automationRules: [
    {
      id: "follow-up",
      name: "Retorno após envio de orçamento",
      trigger: "Orçamento enviado há 2 dias",
      conditions: "Oportunidade ainda aberta e sem retorno registrado",
      action: "Criar tarefa interna de follow-up",
      active: true,
    },
    {
      id: "low-stock",
      name: "Alerta de estoque mínimo",
      trigger: "Estoque atual atinge o mínimo",
      conditions: "Item possui quantidade mínima configurada",
      action: "Exibir alerta visual no painel",
      active: true,
    },
  ],
  automationRuns: [],
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isOpportunityStage(value: unknown): value is OpportunityStage {
  return opportunityStages.some((stage) => stage === value);
}

function validWorkspace(value: unknown): value is CrmWorkspaceData {
  if (!isRecord(value)) return false;
  return (
    Array.isArray(value["companies"]) &&
    Array.isArray(value["leads"]) &&
    Array.isArray(value["opportunities"]) &&
    value["opportunities"].every((entry) => {
      if (!isRecord(entry)) return false;
      return (
        typeof entry["id"] === "string" &&
        typeof entry["title"] === "string" &&
        isOpportunityStage(entry["stage"])
      );
    }) &&
    Array.isArray(value["activities"]) &&
    Array.isArray(value["tasks"]) &&
    Array.isArray(value["automationRules"]) &&
    Array.isArray(value["automationRuns"])
  );
}

export function readCrmWorkspace(): CrmWorkspaceData {
  if (typeof window === "undefined") return defaultWorkspace;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) return defaultWorkspace;
  const parsed: unknown = JSON.parse(raw);
  if (!validWorkspace(parsed)) {
    throw new Error("Os dados do workspace CRM têm um formato inválido.");
  }
  return parsed;
}

export function writeCrmWorkspace(data: CrmWorkspaceData) {
  if (typeof window === "undefined") return;
  requireIsabelaProfile();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  window.dispatchEvent(new Event(CRM_WORKSPACE_CHANGE));
}

function activity(
  opportunityId: string,
  action: string,
  detail: string,
  channel: string,
): CrmActivity {
  return {
    id: crypto.randomUUID(),
    opportunityId,
    action,
    detail,
    createdAt: new Date().toISOString(),
    channel,
  };
}

export function convertRequestToOpportunity(
  data: CrmWorkspaceData,
  lead: Pick<
    OrderRequest,
    "id" | "customer_name" | "product_name" | "contact" | "notes" | "created_at"
  > & {
    origin?: string;
  },
): { data: CrmWorkspaceData; opportunity: CrmOpportunity; created: boolean } {
  const existing = data.opportunities.find((item) => item.leadId === lead.id);
  if (existing) return { data, opportunity: existing, created: false };

  const now = new Date().toISOString();
  const opportunity: CrmOpportunity = {
    id: crypto.randomUUID(),
    leadId: lead.id,
    clientId: null,
    title: `${lead.product_name} · ${lead.customer_name}`,
    company: "",
    businessType: "Personalizado",
    occasion: "",
    objective: "",
    productIdea: lead.product_name,
    estimatedQuantity: null,
    personalization: lead.notes ?? "",
    channel: lead.origin || "Loja pública",
    estimatedValue: null,
    probability: 10,
    expectedCloseDate: "",
    stage: "Consulta recebida",
    createdAt: now,
    updatedAt: now,
  };
  const next = {
    ...data,
    opportunities: [opportunity, ...data.opportunities],
    activities: [
      activity(
        opportunity.id,
        "Lead convertido",
        `Contato vinculado: ${lead.customer_name} · ${lead.contact}`,
        opportunity.channel,
      ),
      ...data.activities,
    ],
  };
  return { data: next, opportunity, created: true };
}

export function moveOpportunity(
  data: CrmWorkspaceData,
  opportunityId: string,
  stage: OpportunityStage,
): CrmWorkspaceData {
  const current = data.opportunities.find((item) => item.id === opportunityId);
  if (!current) throw new Error("O orçamento não foi encontrado.");
  if (
    ["Orçamento enviado", "Aguardando resposta", "Aprovada"].includes(stage) &&
    (!current.estimatedValue || current.estimatedValue <= 0)
  ) {
    throw new Error(
      "Informe um valor estimado antes de avançar para esta etapa.",
    );
  }
  if (stage === "Aprovada" && current.probability !== 100) {
    throw new Error("Ajuste a probabilidade para 100% antes de aprovar.");
  }

  const now = new Date().toISOString();
  return {
    ...data,
    opportunities: data.opportunities.map((item) =>
      item.id === opportunityId ? { ...item, stage, updatedAt: now } : item,
    ),
    activities: [
      activity(
        opportunityId,
        "Etapa alterada",
        `${current.stage} → ${stage}`,
        current.channel,
      ),
      ...data.activities,
    ],
  };
}

export function subscribeCrmWorkspace(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CRM_WORKSPACE_CHANGE, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CRM_WORKSPACE_CHANGE, listener);
    window.removeEventListener("storage", listener);
  };
}

export function createCrmOpportunity(
  data: CrmWorkspaceData,
  input: Omit<
    CrmOpportunity,
    "id" | "createdAt" | "updatedAt" | "leadId" | "clientId" | "stage"
  >,
): CrmWorkspaceData {
  if (!input.title.trim()) throw new Error("Informe o nome do orçamento.");
  if (!input.channel.trim()) throw new Error("Informe o canal de origem.");
  if (
    !Number.isInteger(input.probability) ||
    input.probability < 0 ||
    input.probability > 100
  ) {
    throw new Error("A probabilidade deve estar entre 0% e 100%.");
  }
  if (
    input.estimatedValue !== null &&
    (!Number.isFinite(input.estimatedValue) || input.estimatedValue < 0)
  ) {
    throw new Error("Informe um valor estimado válido.");
  }
  const now = new Date().toISOString();
  const opportunity: CrmOpportunity = {
    ...input,
    id: crypto.randomUUID(),
    leadId: null,
    clientId: null,
    stage: "Consulta recebida",
    createdAt: now,
    updatedAt: now,
  };
  return {
    ...data,
    opportunities: [opportunity, ...data.opportunities],
    activities: [
      activity(
        opportunity.id,
        "Orçamento criado",
        opportunity.title,
        opportunity.channel,
      ),
      ...data.activities,
    ],
  };
}

export function createCrmLead(
  data: CrmWorkspaceData,
  input: Omit<CrmLead, "id" | "opportunityId" | "createdAt">,
): CrmWorkspaceData {
  if (!input.name.trim()) throw new Error("Informe o nome do contato.");
  if (!input.contact.trim()) throw new Error("Informe um telefone ou e-mail.");
  if (!input.channel.trim()) throw new Error("Informe o canal de origem.");
  const lead: CrmLead = {
    ...input,
    id: crypto.randomUUID(),
    opportunityId: null,
    createdAt: new Date().toISOString(),
  };
  return { ...data, leads: [lead, ...data.leads] };
}

export function createCrmCompany(
  data: CrmWorkspaceData,
  input: Omit<CrmCompany, "id" | "createdAt">,
): CrmWorkspaceData {
  if (!input.name.trim()) throw new Error("Informe o nome da empresa.");
  if (!input.contact.trim() && !input.email.trim()) {
    throw new Error("Informe um telefone ou e-mail para contato.");
  }
  const duplicate = data.companies.some(
    (company) =>
      company.name.trim().toLocaleLowerCase("pt-BR") ===
      input.name.trim().toLocaleLowerCase("pt-BR"),
  );
  if (duplicate) throw new Error("Já existe uma empresa com esse nome.");
  return {
    ...data,
    companies: [
      {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
      },
      ...data.companies,
    ],
  };
}

export function convertLeadToOpportunity(
  data: CrmWorkspaceData,
  leadId: string,
): { data: CrmWorkspaceData; opportunity: CrmOpportunity; created: boolean } {
  const lead = data.leads.find((item) => item.id === leadId);
  if (!lead) throw new Error("A consulta não foi encontrada.");
  const existing = data.opportunities.find(
    (item) => item.leadId === leadId || item.id === lead.opportunityId,
  );
  if (existing) return { data, opportunity: existing, created: false };

  const now = new Date().toISOString();
  const opportunity: CrmOpportunity = {
    id: crypto.randomUUID(),
    leadId,
    clientId: null,
    title: `${lead.interest || "Novo projeto"} · ${lead.name}`,
    company: lead.company,
    businessType: "",
    occasion: "",
    objective: "",
    productIdea: lead.interest,
    estimatedQuantity: null,
    personalization: lead.notes,
    channel: lead.channel,
    estimatedValue: null,
    probability: 10,
    expectedCloseDate: "",
    stage: "Consulta recebida",
    createdAt: now,
    updatedAt: now,
  };
  const next: CrmWorkspaceData = {
    ...data,
    leads: data.leads.map((item) =>
      item.id === leadId ? { ...item, opportunityId: opportunity.id } : item,
    ),
    opportunities: [opportunity, ...data.opportunities],
    activities: [
      activity(
        opportunity.id,
        "Lead convertido",
        `${lead.name} · ${lead.contact}`,
        lead.channel,
      ),
      ...data.activities,
    ],
  };
  return { data: next, opportunity, created: true };
}

export function addCrmTask(
  data: CrmWorkspaceData,
  title: string,
  dueAt: string,
  opportunityId: string | null = null,
): CrmWorkspaceData {
  if (!title.trim() || !dueAt)
    throw new Error("Informe a tarefa e a data do retorno.");
  const task: CrmTask = {
    id: crypto.randomUUID(),
    title: title.trim(),
    dueAt,
    opportunityId,
    status: "open",
    createdAt: new Date().toISOString(),
  };
  return { ...data, tasks: [task, ...data.tasks] };
}
