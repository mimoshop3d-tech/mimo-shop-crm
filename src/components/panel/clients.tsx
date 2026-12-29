import { useEffect, useState, type FormEvent } from "react";
import { Building2, MessageCircle, Plus, UsersRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/form-fields";
import { readCrmClients, type CrmClient } from "@/lib/crm";
import {
  createCrmCompany,
  readCrmWorkspace,
  subscribeCrmWorkspace,
  writeCrmWorkspace,
  type CrmCompany,
  type CrmWorkspaceData,
} from "@/lib/crm-workspace";
import { localPanelActions } from "@/lib/local-panel";
import { formatMoney } from "@/lib/business";
import { PageHeader, PanelSection } from "./common";

const blankPerson = { name: "", email: "", phone: "", origin: "WhatsApp" };
const blankCompany = {
  name: "",
  segment: "",
  contact: "",
  email: "",
  cnpj: "",
  notes: "",
};

function message(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Não foi possível salvar o cadastro.";
}

function whatsappUrl(phone: string) {
  const digits = phone.replace(/\D/g, "");
  const number = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${number}`;
}

export function ClientsPage() {
  const [activeTab, setActiveTab] = useState<"people" | "companies">("people");
  const [people, setPeople] = useState<CrmClient[]>([]);
  const [workspace, setWorkspace] = useState<CrmWorkspaceData>();
  const [personForm, setPersonForm] = useState(blankPerson);
  const [companyForm, setCompanyForm] = useState(blankCompany);
  const [personFormOpen, setPersonFormOpen] = useState(false);
  const [companyFormOpen, setCompanyFormOpen] = useState(false);
  const [loadError, setLoadError] = useState<string>();

  useEffect(() => {
    function refresh() {
      try {
        setPeople(readCrmClients());
        setWorkspace(readCrmWorkspace());
        setLoadError(undefined);
      } catch (error) {
        setLoadError(message(error));
      }
    }
    refresh();
    return subscribeCrmWorkspace(refresh);
  }, []);

  async function savePerson(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!personForm.phone.trim() && !personForm.email.trim()) {
      toast.error(
        "Informe um WhatsApp ou e-mail para localizar e evitar duplicidade.",
      );
      return;
    }
    try {
      await localPanelActions.saveClient({
        data: {
          name: personForm.name,
          email: personForm.email,
          phone: personForm.phone,
          contact: personForm.phone || personForm.email,
          origin: personForm.origin,
        },
      });
      setPeople(readCrmClients());
      setPersonForm(blankPerson);
      setPersonFormOpen(false);
      toast.success(
        "Cliente salvo. Cadastros duplicados por contato são reutilizados.",
      );
    } catch (error) {
      toast.error(message(error));
    }
  }

  function saveCompany(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspace) return;
    try {
      const next = createCrmCompany(workspace, companyForm);
      writeCrmWorkspace(next);
      setWorkspace(next);
      setCompanyForm(blankCompany);
      setCompanyFormOpen(false);
      toast.success("Empresa cadastrada.");
    } catch (error) {
      toast.error(message(error));
    }
  }

  if (loadError) {
    return (
      <PanelSection title="Não foi possível carregar clientes e empresas">
        <p role="alert" className="text-sm text-destructive">
          {loadError}
        </p>
      </PanelSection>
    );
  }

  const companies = workspace?.companies ?? [];
  return (
    <>
      <PageHeader
        eyebrow="relacionamento"
        title="Clientes & Empresas"
        description="Cadastros de pessoas físicas e contas B2B organizados separadamente."
        action={
          <Button
            onClick={() =>
              activeTab === "people"
                ? setPersonFormOpen((open) => !open)
                : setCompanyFormOpen((open) => !open)
            }
          >
            <Plus /> {activeTab === "people" ? "Novo cliente" : "Nova empresa"}
          </Button>
        }
      />
      <div className="mb-5 flex gap-2 rounded-xl bg-[#EFE4FA] p-1">
        <button
          type="button"
          className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold ${activeTab === "people" ? "bg-white text-[#3B195B] shadow-sm" : "text-[#5D4C6B]"}`}
          onClick={() => setActiveTab("people")}
        >
          <UsersRound className="size-4" /> Pessoa física ({people.length})
        </button>
        <button
          type="button"
          className={`flex min-h-10 flex-1 items-center justify-center gap-2 rounded-lg px-3 text-sm font-semibold ${activeTab === "companies" ? "bg-white text-[#3B195B] shadow-sm" : "text-[#5D4C6B]"}`}
          onClick={() => setActiveTab("companies")}
        >
          <Building2 className="size-4" /> Empresas / contas ({companies.length}
          )
        </button>
      </div>
      {activeTab === "people" ? (
        <>
          {personFormOpen && (
            <PanelSection title="Novo cliente">
              <form onSubmit={savePerson} className="grid gap-4 sm:grid-cols-2">
                <TextField
                  label="Nome completo"
                  required
                  value={personForm.name}
                  onChange={(event) =>
                    setPersonForm({ ...personForm, name: event.target.value })
                  }
                />
                <TextField
                  label="WhatsApp"
                  type="tel"
                  value={personForm.phone}
                  onChange={(event) =>
                    setPersonForm({ ...personForm, phone: event.target.value })
                  }
                />
                <TextField
                  label="E-mail"
                  type="email"
                  value={personForm.email}
                  onChange={(event) =>
                    setPersonForm({ ...personForm, email: event.target.value })
                  }
                />
                <TextField
                  label="Canal de origem"
                  value={personForm.origin}
                  onChange={(event) =>
                    setPersonForm({ ...personForm, origin: event.target.value })
                  }
                />
                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit">Salvar cliente</Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setPersonFormOpen(false)}
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            </PanelSection>
          )}
          <PanelSection
            title="Pessoas físicas"
            description="Dados de clientes existentes, pedidos e cadastros manuais."
          >
            {people.length === 0 ? (
              <div className="py-10 text-center">
                <UsersRound className="mx-auto mb-3 size-8 text-muted-foreground" />
                <p className="font-semibold">Nenhum cliente cadastrado</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cadastre um cliente ou converta uma consulta para iniciar o
                  relacionamento.
                </p>
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={() => setPersonFormOpen(true)}
                >
                  <Plus /> Novo cliente
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {people.map((person) => (
                  <article
                    key={person.id}
                    className="min-w-0 rounded-xl border bg-white p-4"
                  >
                    <h3 className="truncate font-bold text-[#3B195B]">
                      {person.name}
                    </h3>
                    <p className="mt-1 truncate text-sm text-muted-foreground">
                      {person.phone ||
                        person.email ||
                        person.contact ||
                        "Contato não informado"}
                    </p>
                    <p className="mt-3 text-xs text-muted-foreground">
                      {person.origin || "Origem não informada"} ·{" "}
                      {person.order_count ?? 0} pedidos
                    </p>
                    <p className="mt-1 text-sm font-semibold">
                      {formatMoney(person.total_spent ?? 0)} em compras
                      registradas
                    </p>
                    {person.phone && (
                      <a
                        className="mt-3 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#3B195B] underline"
                        href={whatsappUrl(person.phone)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <MessageCircle className="size-4" /> WhatsApp
                      </a>
                    )}
                  </article>
                ))}
              </div>
            )}
          </PanelSection>
        </>
      ) : (
        <>
          {companyFormOpen && (
            <PanelSection title="Nova conta empresarial">
              <form
                onSubmit={saveCompany}
                className="grid gap-4 sm:grid-cols-2"
              >
                <TextField
                  label="Nome da empresa"
                  required
                  value={companyForm.name}
                  onChange={(event) =>
                    setCompanyForm({ ...companyForm, name: event.target.value })
                  }
                />
                <TextField
                  label="Segmento"
                  value={companyForm.segment}
                  onChange={(event) =>
                    setCompanyForm({
                      ...companyForm,
                      segment: event.target.value,
                    })
                  }
                  placeholder="Salão, clínica, loja, evento..."
                />
                <TextField
                  label="WhatsApp / telefone"
                  value={companyForm.contact}
                  onChange={(event) =>
                    setCompanyForm({
                      ...companyForm,
                      contact: event.target.value,
                    })
                  }
                />
                <TextField
                  label="E-mail"
                  type="email"
                  value={companyForm.email}
                  onChange={(event) =>
                    setCompanyForm({
                      ...companyForm,
                      email: event.target.value,
                    })
                  }
                />
                <TextField
                  label="CNPJ (opcional)"
                  value={companyForm.cnpj}
                  onChange={(event) =>
                    setCompanyForm({ ...companyForm, cnpj: event.target.value })
                  }
                />
                <TextField
                  label="Notas internas"
                  value={companyForm.notes}
                  onChange={(event) =>
                    setCompanyForm({
                      ...companyForm,
                      notes: event.target.value,
                    })
                  }
                />
                <div className="flex gap-2 sm:col-span-2">
                  <Button type="submit">Salvar empresa</Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setCompanyFormOpen(false)}
                  >
                    Cancelar
                  </Button>
                </div>
              </form>
            </PanelSection>
          )}
          <PanelSection
            title="Empresas / contas B2B"
            description="Contas comerciais distintas dos contatos pessoa física."
          >
            {companies.length === 0 ? (
              <div className="py-10 text-center">
                <Building2 className="mx-auto mb-3 size-8 text-muted-foreground" />
                <p className="font-semibold">Nenhuma empresa cadastrada</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Cadastre salões, lojas, clínicas ou empresas de eventos para
                  acompanhar oportunidades B2B.
                </p>
                <Button
                  className="mt-4"
                  variant="outline"
                  onClick={() => setCompanyFormOpen(true)}
                >
                  <Plus /> Nova empresa
                </Button>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {companies.map((company: CrmCompany) => (
                  <article
                    key={company.id}
                    className="min-w-0 rounded-xl border bg-white p-4"
                  >
                    <h3 className="truncate font-bold text-[#3B195B]">
                      {company.name}
                    </h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {company.segment || "Segmento não informado"}
                    </p>
                    <p className="mt-3 text-sm">
                      {company.contact ||
                        company.email ||
                        "Contato não informado"}
                    </p>
                    {company.cnpj && (
                      <p className="mt-1 text-xs text-muted-foreground">
                        CNPJ: {company.cnpj}
                      </p>
                    )}
                    {company.notes && (
                      <p className="mt-3 text-sm text-muted-foreground">
                        {company.notes}
                      </p>
                    )}
                  </article>
                ))}
              </div>
            )}
          </PanelSection>
        </>
      )}
    </>
  );
}
