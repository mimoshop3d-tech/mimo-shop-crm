import { describe, expect, it } from "vitest";
import {
  convertLeadToOpportunity,
  createCrmLead,
  createCrmOpportunity,
  moveOpportunity,
  type CrmWorkspaceData,
} from "@/lib/crm-workspace";

const emptyWorkspace: CrmWorkspaceData = {
  companies: [],
  leads: [],
  opportunities: [],
  activities: [],
  tasks: [],
  automationRules: [],
  automationRuns: [],
};

describe("workspace CRM", () => {
  it("converts a lead once and reuses its opportunity on retry", () => {
    const withLead = createCrmLead(emptyWorkspace, {
      name: "Ana Lima",
      contact: "11999999999",
      company: "Ateliê Ana",
      channel: "WhatsApp",
      interest: "Chaveiros personalizados",
      notes: "",
    });

    const first = convertLeadToOpportunity(withLead, withLead.leads[0]!.id);
    const retry = convertLeadToOpportunity(first.data, withLead.leads[0]!.id);

    expect(first.created).toBe(true);
    expect(retry.created).toBe(false);
    expect(retry.opportunity.id).toBe(first.opportunity.id);
    expect(retry.data.opportunities).toHaveLength(1);
    expect(retry.data.leads[0]?.opportunityId).toBe(first.opportunity.id);
  });

  it("requires a forecast amount and 100% probability before approval", () => {
    const withOpportunity = createCrmOpportunity(emptyWorkspace, {
      title: "Kits para evento",
      company: "",
      businessType: "Evento",
      occasion: "",
      objective: "",
      productIdea: "Kit personalizado",
      estimatedQuantity: 30,
      personalization: "",
      channel: "Instagram",
      estimatedValue: 450,
      probability: 70,
      expectedCloseDate: "",
    });
    const opportunityId = withOpportunity.opportunities[0]!.id;
    const sent = moveOpportunity(
      withOpportunity,
      opportunityId,
      "Orçamento enviado",
    );

    expect(sent.opportunities[0]?.stage).toBe("Orçamento enviado");
    expect(sent.activities[0]?.action).toBe("Etapa alterada");
    expect(() => moveOpportunity(sent, opportunityId, "Aprovada")).toThrow(
      "probabilidade para 100%",
    );
    expect(sent.opportunities[0]?.stage).toBe("Orçamento enviado");
  });

  it("does not permit sending an estimate without a value", () => {
    const withOpportunity = createCrmOpportunity(emptyWorkspace, {
      title: "Lembranças",
      company: "",
      businessType: "",
      occasion: "",
      objective: "",
      productIdea: "",
      estimatedQuantity: null,
      personalization: "",
      channel: "Site",
      estimatedValue: null,
      probability: 10,
      expectedCloseDate: "",
    });

    expect(() =>
      moveOpportunity(
        withOpportunity,
        withOpportunity.opportunities[0]!.id,
        "Orçamento enviado",
      ),
    ).toThrow("valor estimado");
    expect(withOpportunity.opportunities[0]?.stage).toBe("Consulta recebida");
  });
});
