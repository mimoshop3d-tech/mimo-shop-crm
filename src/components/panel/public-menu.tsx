import { useEffect, useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Field, TextField } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { defaultPublicMenu, type PublicMenuItem } from "@/lib/business";
import { localPanelActions } from "@/lib/local-panel";
import { PageHeader, PanelSection, usePanelAccess, usePanelData } from "./common";

export function PublicMenuPage() {
  const data = usePanelData();
  const { canEdit } = usePanelAccess();
  const [items, setItems] = useState<PublicMenuItem[]>(data.publicMenu ?? defaultPublicMenu);
  const [saving, setSaving] = useState(false);

  useEffect(() => setItems(data.publicMenu ?? defaultPublicMenu), [data.publicMenu]);

  function updateItem(index: number, patch: Partial<PublicMenuItem>) {
    setItems((current) =>
      current.map((item, itemIndex) => (itemIndex === index ? { ...item, ...patch } : item)),
    );
  }

  function moveItem(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target]!, next[index]!];
    setItems(next);
  }

  function addItem() {
    setItems((current) => [
      ...current,
      {
        id: crypto.randomUUID(),
        label: "Novo item",
        href: "/",
        visible: true,
      },
    ]);
  }

  async function save(event: FormEvent) {
    event.preventDefault();
    for (const item of items) {
      if (!item.label.trim() || !item.href.startsWith("/") || item.href.startsWith("//")) {
        toast.error("Informe um rótulo e uma rota local iniciada por / para cada link.");
        return;
      }
    }
    setSaving(true);
    try {
      await localPanelActions.savePublicMenu({ data: items });
      toast.success("Menu público atualizado.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o menu.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <PageHeader
        eyebrow="site público"
        title="Editar Menu"
        description="Organize os links exibidos no drawer Menu do site. O atalho do painel permanece privado e não aparece na navegação pública."
      />
      {!canEdit && (
        <p className="mb-5 rounded-2xl border border-[#3B2054]/15 bg-[#C69FD5]/30 p-4 text-sm font-semibold">
          Modo somente leitura. Entre como Isabela para editar o menu.
        </p>
      )}
      <form className="space-y-6" onSubmit={save}>
        <fieldset disabled={!canEdit} className="space-y-4">
          <PanelSection
            title="Links e ordem"
            description="Use uma rota local, por exemplo /linha-escolar ou /colecoes/nome."
          >
            <div className="space-y-3">
              {items.map((item, index) => (
                <article
                  key={item.id}
                  className="grid gap-3 rounded-2xl border border-[#3B2054]/15 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]"
                >
                  <TextField
                    label="Rótulo"
                    value={item.label}
                    disabled={item.protected}
                    onChange={(event) => updateItem(index, { label: event.target.value })}
                  />
                  <TextField
                    label="Destino / rota"
                    value={item.href}
                    disabled={item.protected}
                    onChange={(event) => updateItem(index, { href: event.target.value })}
                  />
                  <div className="flex items-end gap-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Mover ${item.label} para cima`}
                      disabled={index === 0 || item.protected}
                      onClick={() => moveItem(index, -1)}
                    >
                      <ArrowUp />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`Mover ${item.label} para baixo`}
                      disabled={index === items.length - 1 || item.protected}
                      onClick={() => moveItem(index, 1)}
                    >
                      <ArrowDown />
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      aria-label={`${item.visible ? "Ocultar" : "Exibir"} ${item.label}`}
                      disabled={item.protected}
                      onClick={() => updateItem(index, { visible: !item.visible })}
                    >
                      {item.visible ? <Eye /> : <EyeOff />}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir ${item.label}`}
                      disabled={item.protected}
                      onClick={() => setItems((current) => current.filter((_, i) => i !== index))}
                    >
                      <Trash2 />
                    </Button>
                  </div>
                  <Field label="Visibilidade" className="sm:col-span-3">
                    <span className="text-sm">
                      {item.protected
                        ? "Atalho privado · acesso dedicado ao painel"
                        : item.visible
                          ? "Exibido no menu público"
                          : "Oculto do menu público"}
                    </span>
                  </Field>
                </article>
              ))}
            </div>
            <Button type="button" variant="outline" className="mt-4" onClick={addItem}>
              <Plus />
              Adicionar item
            </Button>
          </PanelSection>
        </fieldset>
        <div className="flex justify-end">
          <Button type="submit" disabled={!canEdit || saving}>
            {saving ? "Salvando…" : "Salvar menu"}
          </Button>
        </div>
      </form>
    </>
  );
}
