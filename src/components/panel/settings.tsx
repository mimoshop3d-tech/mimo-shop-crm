import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import { Download, Settings, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { NumberField, TextField, FormError } from "@/components/form-fields";
import { defaultStoreContacts, type StoreContacts } from "@/lib/business";
import {
  isPanelDataBackup,
  localPanelActions,
  readPanelData,
  resetLocalPanel,
  writePanelData,
} from "@/lib/local-panel";
import { downloadBlob } from "@/lib/download";
import { monthReference, monthSlug } from "@/lib/panel-backup";
import { PageHeader, PanelSection, usePanelAccess, usePanelData } from "./common";
import { PersonalFinancesPage } from "./personal-finances";

export function SettingsPage() {
  const data = usePanelData();
  const { canEdit } = usePanelAccess();
  const [form, setForm] = useState({
    openingBalance: String(data.settings?.opening_balance ?? 0),
    displayName: data.profile?.display_name ?? "Isabela",
  });
  const [contacts, setContacts] = useState<StoreContacts>(
    data.storeContacts ?? defaultStoreContacts,
  );
  const [contactsSaving, setContactsSaving] = useState(false);
  const backupInput = useRef<HTMLInputElement>(null);
  const backupMonth = monthReference();
  useEffect(() => {
    setContacts(data.storeContacts ?? defaultStoreContacts);
  }, [data.storeContacts]);
  const [error, setError] = useState<string>();
  const save = useMutation({
    mutationFn: localPanelActions.saveSettings,
    onSuccess: () => toast.success("Configurações salvas."),
  });
  function submit(event: FormEvent) {
    event.preventDefault();
    const openingBalance = Number(form.openingBalance);
    if (!form.displayName.trim() || !Number.isFinite(openingBalance)) {
      setError("Informe nome e saldo inicial válido.");
      return;
    }
    save.mutate({ data: { openingBalance, displayName: form.displayName, preferences: {} } });
  }
  async function saveContacts(event: FormEvent) {
    event.preventDefault();
    if (contacts.whatsappNumber.trim() && contacts.whatsappNumber.replace(/\D/g, "").length < 10) {
      toast.error("Informe um WhatsApp com DDD ou deixe o campo em branco.");
      return;
    }
    function exportBackup() {
      const filename = `mimo-shop-backup-${monthSlug(backupMonth)}-${new Date().toISOString().slice(0, 10)}.json`;
      downloadBlob(
        new Blob([JSON.stringify(readPanelData(), null, 2)], { type: "application/json" }),
        filename,
      );
    }
    async function importBackup(event: ChangeEvent<HTMLInputElement>) {
      const file = event.currentTarget.files?.[0];
      if (!file) return;
      try {
        if (!canEdit) throw new Error("Entre como Isabela para importar um backup.");
        const backup: unknown = JSON.parse(await file.text());
        if (!isPanelDataBackup(backup)) {
          throw new Error("O arquivo não contém os dados de backup da Mimo Shop.");
        }
        writePanelData(backup);
        toast.success("Backup importado.");
      } catch (cause) {
        toast.error(cause instanceof Error ? cause.message : "Não foi possível importar o backup.");
      } finally {
        event.currentTarget.value = "";
      }
    }
    setContactsSaving(true);
    try {
      await localPanelActions.saveStoreContacts({
        data: {
          ...contacts,
          whatsappNumber: contacts.whatsappNumber.trim(),
          email: contacts.email.trim(),
          instagram: contacts.instagram.trim().replace(/^@/, ""),
        },
      });
      toast.success("Contatos da loja salvos.");
    } catch (saveError) {
      toast.error(
        saveError instanceof Error ? saveError.message : "Não foi possível salvar os contatos.",
      );
    } finally {
      setContactsSaving(false);
    }
  }
  return (
    <>
      <PageHeader
        eyebrow="configurações"
        title="Perfil Isabela e caixa"
        description="Modo local/sessão ativo. Os dados ficam neste navegador e o Supabase continua pronto para ativação externa."
      />
      <form onSubmit={submit}>
        <PanelSection title="Dados da vendedora">
          <div className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="Nome exibido"
              value={form.displayName}
              onChange={(event) => setForm({ ...form, displayName: event.target.value })}
            />
            <NumberField
              label="Saldo inicial do caixa (R$)"
              value={form.openingBalance}
              onChange={(event) => setForm({ ...form, openingBalance: event.target.value })}
            />
          </div>
          <FormError message={error} />
          <Button type="submit" className="mt-5">
            Salvar configurações
          </Button>
        </PanelSection>
      </form>
      <form className="mt-6" onSubmit={saveContacts}>
        <PanelSection title="Contatos da Loja">
          <p className="mb-4 text-sm text-muted-foreground">
            Estes dados aparecem no rodapé público. Enquanto estiverem vazios, o site mostra
            indicações para solicitar o contato sem inventar informações.
          </p>
          <fieldset disabled={!canEdit} className="grid gap-4 sm:grid-cols-2">
            <TextField
              label="WhatsApp oficial com DDD"
              type="tel"
              autoComplete="tel"
              placeholder="Ainda não informado"
              value={contacts.whatsappNumber}
              onChange={(event) => setContacts({ ...contacts, whatsappNumber: event.target.value })}
            />
            <TextField
              label="E-mail de atendimento"
              type="email"
              autoComplete="email"
              placeholder="Ainda não informado"
              value={contacts.email}
              onChange={(event) => setContacts({ ...contacts, email: event.target.value })}
            />
            <TextField
              className="sm:col-span-2"
              label="Mensagem inicial do WhatsApp"
              placeholder="Olá! Vim pelo site da Mimo Shop e gostaria de conversar."
              value={contacts.whatsappMessage}
              onChange={(event) =>
                setContacts({ ...contacts, whatsappMessage: event.target.value })
              }
            />
            <TextField
              label="@ do Instagram (opcional)"
              placeholder="Ainda não informado"
              value={contacts.instagram}
              onChange={(event) => setContacts({ ...contacts, instagram: event.target.value })}
            />
          </fieldset>
          <Button type="submit" className="mt-5" disabled={!canEdit || contactsSaving}>
            {contactsSaving ? "Salvando…" : "Salvar contatos"}
          </Button>
        </PanelSection>
      </form>
      <div className="mt-6">
        <PanelSection
          title="Backup do painel"
          description={`Importe ou exporte os dados · ${backupMonth}.`}
        >
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={exportBackup}>
              <Download />
              Exportar backup · {backupMonth.split("/")[0]}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={!canEdit}
              onClick={() => backupInput.current?.click()}
            >
              <Upload />
              Importar backup · {backupMonth.split("/")[0]}
            </Button>
            <input
              ref={backupInput}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={importBackup}
            />
          </div>
        </PanelSection>
      </div>
      <div className="mt-6">
        <PanelSection title="Sessão local">
          <div className="flex items-center gap-3">
            <Settings className="size-5 text-muted-foreground" />
            <p className="text-sm text-muted-foreground">
              A sessão local mantém o acesso imediato sem publicar ou compartilhar dados.
            </p>
          </div>
          <div className="mt-10">
            <PersonalFinancesPage />
          </div>
          <Button
            variant="outline"
            className="mt-4"
            onClick={() => {
              if (window.confirm("Reiniciar todos os dados locais?")) resetLocalPanel();
            }}
          >
            Reiniciar dados locais
          </Button>
        </PanelSection>
      </div>
    </>
  );
}
