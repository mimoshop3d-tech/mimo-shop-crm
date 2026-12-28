import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PageHeader, PanelSection } from "./common";

function configuredCrmUrl() {
  const value = import.meta.env["VITE_CRM_URL"]?.trim();
  if (!value) return undefined;

  try {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:"
      ? url.href
      : undefined;
  } catch {
    return undefined;
  }
}

export function ClientsPage() {
  const crmUrl = configuredCrmUrl();

  return (
    <>
      <PageHeader
        eyebrow="clientes"
        title="CRM"
        description="O relacionamento com clientes é gerenciado em um sistema externo, separado do painel da loja."
      />
      <PanelSection title="CRM externo">
        {crmUrl ? (
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6E0EE] bg-white p-5">
            <p className="text-sm text-[#3B2054]">
              Abra o CRM para consultar e atualizar os dados de clientes.
            </p>
            <Button asChild>
              <a href={crmUrl} target="_blank" rel="noopener noreferrer">
                Abrir CRM
                <ExternalLink />
              </a>
            </Button>
          </div>
        ) : (
          <p
            role="alert"
            className="rounded-2xl border border-[#E6E0EE] bg-[#FAF9FC] p-5 text-sm text-[#3B2054]"
          >
            CRM externo não configurado. Defina uma URL HTTP(S) válida em{" "}
            <code className="font-bold">VITE_CRM_URL</code>.
          </p>
        )}
      </PanelSection>
    </>
  );
}
