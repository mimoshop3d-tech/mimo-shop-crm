import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { CalendarDays, ExternalLink, ImagePlus, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AreaField, Field, TextField } from "@/components/form-fields";
import { Button } from "@/components/ui/button";
import { defaultEntrepreneursContent, formatDate } from "@/lib/business";
import { applyMediaFallback, clipboardImageFiles, mediaSource, readImageFiles } from "@/lib/media";
import { localPanelActions, readPanelData } from "@/lib/local-panel";
import { isCatalogSupabaseConfigured } from "@/lib/supabase";
import { syncCatalogProduct, uploadProductImage } from "@/lib/catalogSync";
import {
  CatalogSyncNotice,
  PageHeader,
  PanelSection,
  usePanelAccess,
  usePanelData,
} from "./common";
import type { Product } from "@/lib/business";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { EntrepreneursContent } from "@/lib/business";

const publicEntrepreneurImages = [
  "/produtos/kits/Empreendedores/capacete.abridor.jpeg",
  "/produtos/kits/Empreendedores/fechatudo.jpeg",
  "/produtos/kits/Empreendedores/porta.anel.jpeg",
  "/produtos/kits/Empreendedores/porta.whey.jpeg",
  "/produtos/kits/Empreendedores/portaremedio.jpeg",
  "/KITS/Gemini_Generated_Image (21).jpeg",
  "/KITS/estudiokit.jpeg",
  "/KITS/mimoderuakit.jpeg",
  "/produtos/kits/placeholder.svg",
];

function lines(value: string) {
  return value
    .split("\n")
    .map((item) => item.trim())
    .filter(Boolean);
}

function itemImages(item: EntrepreneursContent["items"][number]) {
  return item.images?.length ? item.images : item.image ? [item.image] : [];
}

async function uploadCatalogImages(images: string[], prefix: string) {
  return Promise.all(
    images.map(async (image) => {
      if (!image.startsWith("data:image/")) return image;
      const response = await fetch(image);
      if (!response.ok) throw new Error("Não foi possível preparar a foto para envio.");
      const file = await response.blob();
      const extension = file.type.split("/")[1]?.replace(/[^a-z0-9]/gi, "") || "img";
      return uploadProductImage(
        new File([file], `${prefix}-${crypto.randomUUID()}.${extension}`, {
          type: file.type,
        }),
      );
    }),
  );
}

function imageLabel(path: string) {
  const name =
    path
      .split("/")
      .at(-1)
      ?.replace(/\.[^.]+$/, "") ?? "Foto";
  return name
    .replace(/[._&-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function EntrepreneursPage({
  catalogProducts,
  catalogLoading = false,
  catalogError,
}: {
  catalogProducts?: Product[];
  catalogLoading?: boolean;
  catalogError?: string | undefined;
} = {}) {
  const data = usePanelData();
  const { canEdit } = usePanelAccess();
  const [content, setContent] = useState<EntrepreneursContent>(
    data.entrepreneursContent ?? defaultEntrepreneursContent,
  );
  const [previewOpen, setPreviewOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savingItem, setSavingItem] = useState<number | null>(null);
  const draggedPhotos = useRef(new Map<number, number>());
  const hasPendingChanges =
    JSON.stringify(content) !==
    JSON.stringify(data.entrepreneursContent ?? defaultEntrepreneursContent);

  useEffect(() => {
    setContent(data.entrepreneursContent ?? defaultEntrepreneursContent);
  }, [data.entrepreneursContent]);

  useEffect(() => {
    if (
      !isCatalogSupabaseConfigured ||
      catalogLoading ||
      catalogError ||
      !catalogProducts
    )
      return;
    setContent((current) => ({
      ...current,
      items: catalogProducts
        .filter(
          (product) =>
            product.category === "Empreendedores" &&
            product.is_b2b &&
            product.status !== "deleted",
        )
        .map((product) => {
          const existing = current.items.find(
            (item) =>
              item.catalogProductId === product.id || item.name === product.name,
          );
          const images = [
            ...(product.image_url ? [product.image_url] : []),
            ...(product.photo_urls ?? []),
          ];
          return {
            ...existing,
            name: product.name,
            image: images[0] ?? "",
            images,
            catalogProductId: product.id,
            description: product.description,
            buttonText: existing?.buttonText ?? "Quero conversar",
          };
        }),
    }));
  }, [catalogError, catalogLoading, catalogProducts]);

  function update<K extends keyof EntrepreneursContent>(key: K, value: EntrepreneursContent[K]) {
    setContent((current) => ({ ...current, [key]: value }));
  }

  async function addHeroImages(files: FileList | File[]) {
    if (files.length === 0) return;
    try {
      const images = await readImageFiles(files);
      setContent((current) => ({ ...current, heroImages: [...current.heroImages, ...images] }));
    } catch (uploadError) {
      toast.error(
        uploadError instanceof Error ? uploadError.message : "Não foi possível carregar as fotos.",
      );
    }
  }

  async function replaceCover(index: number, files: FileList | File[]) {
    if (files.length === 0) return;
    try {
      const nextImages = await readImageFiles([files[0]!]);
      setContent((current) => {
        const items = [...current.items];
        const item = items[index];
        if (!item || !nextImages[0]) return current;
        const images = [nextImages[0], ...itemImages(item).slice(1)];
        items[index] = { ...item, image: images[0]!, images };
        return { ...current, items };
      });
    } catch (uploadError) {
      toast.error(
        uploadError instanceof Error ? uploadError.message : "Não foi possível trocar a capa.",
      );
    }
  }

  async function saveCatalogSuggestion(item: EntrepreneursContent["items"][number]) {
    const images = itemImages(item);
    if (!item.name.trim() || images.length === 0) {
      throw new Error("Preencha o nome e adicione uma foto para salvar o item.");
    }
    const products =
      isCatalogSupabaseConfigured && catalogProducts
        ? catalogProducts
        : readPanelData().products;
    const matchesItem = (product: Product) =>
      product.id === item.catalogProductId ||
      (product.category === "Empreendedores" &&
        product.is_b2b &&
        product.name === item.name.trim());
    const existing =
      products.find(matchesItem) ??
      readPanelData().products.find(matchesItem);
    const isUuid = (value: string) =>
      /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(value);
    const id = existing && isUuid(existing.id) ? existing.id : crypto.randomUUID();
    const savedImages = await uploadCatalogImages(images, "empreendedor");
    await localPanelActions.saveProduct({
      data: {
        id,
        ...(existing && existing.id !== id ? { localId: existing.id } : {}),
        name: item.name.trim(),
        description: item.description.trim(),
        collection: "VOLTA ÀS AULAS",
        category: "Empreendedores",
        kind: "product",
        status: existing?.status ?? "idea",
        productType: "printed_3d",
        images: savedImages,
        isB2b: true,
        salePrice: null,
        individualPrice: null,
        variations: [],
        personalizationFields: [],
        usageLimits: "Orçamento sob consulta.",
        safetyNotes: "Arte e amostra devem ser aprovadas antes do início da produção.",
        pendingTests: "Imagens meramente ilustrativas.",
        mimoDisclaimers: { customizable: true, illustrative: true },
      },
    });
    const product = readPanelData().products.find((savedProduct) => savedProduct.id === id);
    if (!product) throw new Error("O item B2B salvo não foi encontrado no catálogo.");
    await syncCatalogProduct(product);
    return {
      ...item,
      image: savedImages[0] ?? "",
      images: savedImages,
      catalogProductId: id,
    };
  }

  async function saveItem(index: number) {
    const item = content.items[index];
    if (!item) return;
    setSavingItem(index);
    try {
      const savedItem = await saveCatalogSuggestion(item);
      const persisted = readPanelData().entrepreneursContent ?? defaultEntrepreneursContent;
      const items = [...persisted.items];
      items[index] = savedItem;
      const nextContent = { ...persisted, items };
      await localPanelActions.saveEntrepreneursContent({ data: nextContent });
      setContent((current) => {
        const currentItems = [...current.items];
        currentItems[index] = savedItem;
        return { ...current, items: currentItems };
      });
      toast.success("Item salvo.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar o item.");
    } finally {
      setSavingItem(null);
    }
  }

  async function addItemImages(index: number, files: FileList | File[]) {
    if (files.length === 0) return;
    try {
      const nextImages = await readImageFiles(files);
      setContent((current) => {
        const items = [...current.items];
        const item = items[index];
        if (!item) return current;
        const images = [...itemImages(item), ...nextImages];
        items[index] = { ...item, image: images[0] ?? "", images };
        return { ...current, items };
      });
    } catch (uploadError) {
      toast.error(
        uploadError instanceof Error ? uploadError.message : "Não foi possível carregar a foto.",
      );
    }
  }

  function updateItemImages(index: number, images: string[]) {
    const items = [...content.items];
    const item = items[index];
    if (!item) return;
    items[index] = { ...item, image: images[0] ?? "", images };
    update("items", items);
  }

  function reorderItemImage(itemIndex: number, from: number, to: number) {
    const currentItem = content.items[itemIndex];
    if (!currentItem) return;
    const images = [...itemImages(currentItem)];
    const [moved] = images.splice(from, 1);
    if (!moved) return;
    images.splice(to, 0, moved);
    updateItemImages(itemIndex, images);
  }

  async function save() {
    setSaving(true);
    try {
      if (content.whatsappNumber.trim() && content.whatsappNumber.replace(/\D/g, "").length < 10) {
        throw new Error("Informe um WhatsApp com DDD ou deixe o campo em branco.");
      }
      const heroImages = await uploadCatalogImages(content.heroImages, "empreendedor-hero");
      const items: EntrepreneursContent["items"] = [];
      for (let index = 0; index < content.items.length; index += 1) {
        const item = content.items[index];
        if (!item) continue;
        items.push(await saveCatalogSuggestion(item));
      }
      const nextContent = { ...content, heroImages, items };
      await localPanelActions.saveEntrepreneursContent({ data: nextContent });
      setContent(nextContent);
      toast.success("Vitrine de Empreendedores salva.");
      return true;
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível salvar a vitrine.");
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function preview() {
    if (await save()) setPreviewOpen(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    void save();
  }

  return (
    <>
      <PageHeader
        eyebrow="vitrine pública"
        title="Empreendedores"
        description="Organize as sugestões para negócios, as fotos e as informações que aparecem na vitrine pública."
        action={
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant={hasPendingChanges ? "default" : "outline"}
              disabled={!canEdit || !hasPendingChanges || saving}
              onClick={() => void save()}
            >
              <CalendarDays />
              Salvar mudanças
            </Button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C69FD5]/50 bg-white/80 px-3 py-2 text-xs font-semibold">
              <CalendarDays className="size-4" />
              Atualização:{" "}
              {data.entrepreneursUpdatedAt
                ? formatDate(data.entrepreneursUpdatedAt)
                : "não registrada"}
            </span>
            <Button
              type="button"
              variant="outline"
              disabled={!canEdit}
              onClick={() => void preview()}
            >
              <ExternalLink />
              Pré-visualizar no site (4 containers)
            </Button>
          </div>
        }
      />
      <CatalogSyncNotice loadError={catalogError} />
      {!canEdit && (
        <p className="mb-5 rounded-2xl border border-[#3B2054]/15 bg-[#C69FD5]/30 p-4 text-sm font-semibold">
          Modo somente leitura. Entre como Isabela para alterar a vitrine de Empreendedores.
        </p>
      )}
      <form
        className="space-y-6"
        onSubmit={submit}
        onPaste={(event) => {
          const files = clipboardImageFiles(event.clipboardData);
          const target = event.target;
          if (
            files.length > 0 &&
            !(target instanceof Element && target.closest("[data-item-gallery]"))
          ) {
            event.preventDefault();
            void addHeroImages(files);
          }
        }}
      >
        <fieldset disabled={!canEdit} className="space-y-6">
          <PanelSection
            title="Container 1 · Hero"
            description="Título, apoio e composição fotográfica."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Subtítulo"
                value={content.heroSubtitle}
                onChange={(event) => update("heroSubtitle", event.target.value)}
              />
              <TextField
                label="Título do Hero"
                value={content.heroTitle}
                onChange={(event) => update("heroTitle", event.target.value)}
              />
              <AreaField
                className="sm:col-span-2"
                label="Descrição"
                value={content.heroDescription}
                onChange={(event) => update("heroDescription", event.target.value)}
              />
              <Field label="Fotos do Hero B2B">
                <div
                  className="grid gap-3"
                  onDragOver={(event: DragEvent<HTMLDivElement>) => event.preventDefault()}
                  onDrop={(event: DragEvent<HTMLDivElement>) => {
                    event.preventDefault();
                    void addHeroImages(event.dataTransfer.files);
                  }}
                >
                  <p className="rounded-xl border-2 border-dashed border-[#3B2054]/30 p-4 text-sm">
                    Arraste ou cole fotos aqui, ou selecione vários arquivos.
                  </p>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    aria-label="Enviar fotos para a composição do Hero B2B"
                    onChange={(event) => {
                      if (event.currentTarget.files?.length)
                        void addHeroImages(event.currentTarget.files);
                      event.currentTarget.value = "";
                    }}
                  />
                  <div className="flex flex-wrap gap-2">
                    <select
                      aria-label="Selecionar imagem existente para o Hero B2B"
                      className="min-h-10 min-w-0 flex-1 rounded-xl border bg-background px-3 text-sm"
                      value=""
                      onChange={(event) => {
                        if (event.target.value)
                          update("heroImages", [...content.heroImages, event.target.value]);
                      }}
                    >
                      <option value="">Adicionar foto da biblioteca</option>
                      {publicEntrepreneurImages.map((path) => (
                        <option key={path} value={path}>
                          {imageLabel(path)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {content.heroImages.map((image, index) => (
                      <div className="relative" key={`${image.slice(0, 80)}-${index}`}>
                        <img
                          src={mediaSource(image)}
                          alt={`Foto ${index + 1} da composição do Hero`}
                          className="aspect-square w-full rounded-xl object-cover"
                          onError={applyMediaFallback}
                        />
                        <Button
                          type="button"
                          variant="destructive"
                          size="sm"
                          className="absolute bottom-2 right-2"
                          aria-label={`Excluir foto ${index + 1} do Hero`}
                          onClick={() =>
                            update(
                              "heroImages",
                              content.heroImages.filter((_, photoIndex) => photoIndex !== index),
                            )
                          }
                        >
                          Excluir foto
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </Field>
            </div>
          </PanelSection>

          <PanelSection title="Container 2 · Benefícios e vitrine">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Título da vitrine"
                value={content.benefitsTitle}
                onChange={(event) => update("benefitsTitle", event.target.value)}
              />
              <AreaField
                label="Descrição da vitrine"
                value={content.benefitsDescription}
                onChange={(event) => update("benefitsDescription", event.target.value)}
              />
              <AreaField
                label="Chips de ocasiões (um por linha)"
                value={content.occasions.join("\n")}
                onChange={(event) => update("occasions", lines(event.target.value))}
              />
              {content.benefits.map((benefit, index) => (
                <div className="grid gap-3 rounded-2xl border p-4" key={`benefit-${index}`}>
                  <TextField
                    label={`Benefício ${index + 1}`}
                    value={benefit.title}
                    onChange={(event) => {
                      const benefits = [...content.benefits];
                      benefits[index] = { ...benefit, title: event.target.value };
                      update("benefits", benefits);
                    }}
                  />
                  <AreaField
                    label="Descrição curta"
                    value={benefit.description}
                    onChange={(event) => {
                      const benefits = [...content.benefits];
                      benefits[index] = { ...benefit, description: event.target.value };
                      update("benefits", benefits);
                    }}
                  />
                </div>
              ))}
              {content.items.map((item, index) => {
                const images = itemImages(item);
                const persistedItem = (
                  data.entrepreneursContent ?? defaultEntrepreneursContent
                ).items[index];
                const isIncomplete = !item.name.trim() || images.length === 0;
                const hasItemChanges = JSON.stringify(item) !== JSON.stringify(persistedItem);
                const itemStatus = isIncomplete
                  ? "Dados incompletos"
                  : hasItemChanges
                    ? "Alterações pendentes"
                    : "Salvo";
                return (
                  <article
                    className="flex flex-col gap-4 rounded-2xl border border-[#E6E0EE] bg-white p-4 shadow-sm"
                    key={`item-${index}`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <span className="rounded-full bg-[#C69FD5]/30 px-3 py-1 text-xs font-bold text-[#3B2054]">
                        B2B
                      </span>
                      <div className="flex items-center gap-2 text-sm font-semibold text-[#3B2054]">
                        <button
                          type="button"
                          role="switch"
                          aria-label={`Orçamento sob consulta para ${item.name}`}
                          aria-checked="true"
                          disabled
                          className="relative h-6 w-11 rounded-full bg-[#3B2054] opacity-100"
                        >
                          <span className="absolute right-1 top-1 size-4 rounded-full bg-white" />
                        </button>
                        <span>Orçamento sob consulta</span>
                      </div>
                    </div>
                    <TextField
                      className="rounded-xl border-[#E6E0EE] bg-white"
                      label="Nome do item"
                      value={item.name}
                      onChange={(event) => {
                        const items = [...content.items];
                        items[index] = { ...item, name: event.target.value };
                        update("items", items);
                      }}
                    />
                    <AreaField
                      className="min-h-24 rounded-xl border-[#E6E0EE] bg-white"
                      label="Resumo"
                      value={item.description}
                      onChange={(event) => {
                        const items = [...content.items];
                        items[index] = { ...item, description: event.target.value };
                        update("items", items);
                      }}
                    />
                    <div
                      data-item-gallery
                      tabIndex={0}
                      className="grid gap-3 rounded-2xl border border-[#E6E0EE] bg-[#FAF9FC] p-3 outline-none focus:ring-2 focus:ring-[#3B2054]"
                      onPaste={(event) => {
                        const files = clipboardImageFiles(event.clipboardData);
                        if (files.length > 0) {
                          event.preventDefault();
                          void addItemImages(index, files);
                        }
                      }}
                      onDragOver={(event: DragEvent<HTMLDivElement>) => event.preventDefault()}
                      onDrop={(event: DragEvent<HTMLDivElement>) => {
                        event.preventDefault();
                        void addItemImages(index, event.dataTransfer.files);
                      }}
                    >
                      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
                        <div className="relative overflow-hidden rounded-xl border border-[#E6E0EE] bg-white">
                          {images[0] ? (
                            <img
                              src={mediaSource(images[0])}
                              alt={`Capa de ${item.name}`}
                              className="aspect-[16/9] w-full object-cover"
                              onError={applyMediaFallback}
                            />
                          ) : (
                            <div className="grid aspect-[16/9] place-items-center text-sm text-muted-foreground">
                              Adicione uma capa
                            </div>
                          )}
                          <label className="absolute bottom-3 left-3 inline-flex min-h-9 cursor-pointer items-center rounded-lg bg-[#3B2054] px-3 text-xs font-bold text-white">
                            Trocar capa
                            <input
                              className="sr-only"
                              type="file"
                              accept="image/*"
                              aria-label={`Trocar capa de ${item.name}`}
                              onChange={(event) => {
                                if (event.currentTarget.files?.length)
                                  void replaceCover(index, event.currentTarget.files);
                                event.currentTarget.value = "";
                              }}
                            />
                          </label>
                        </div>
                        <div className="flex flex-wrap gap-2 sm:flex-col">
                          <label className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-xl border border-[#E6E0EE] bg-white px-3 text-sm font-semibold text-[#3B2054]">
                            <ImagePlus className="size-4" />
                            + Adicionar fotos
                            <input
                              className="sr-only"
                              type="file"
                              accept="image/*"
                              multiple
                              aria-label={`Enviar foto para ${item.name}`}
                              onChange={(event) => {
                                if (event.currentTarget.files?.length)
                                  void addItemImages(index, event.currentTarget.files);
                                event.currentTarget.value = "";
                              }}
                            />
                          </label>
                          <p
                            className="text-xs text-muted-foreground"
                            title="Arraste fotos para cá ou cole da área de transferência. A primeira miniatura é a capa."
                          >
                            Fotos · dicas ⓘ
                          </p>
                        </div>
                      </div>
                      {images.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {images.map((image, photoIndex) => (
                            <div
                              key={`${image.slice(0, 60)}-${photoIndex}`}
                              className="relative size-14"
                              draggable
                              onDragStart={() => draggedPhotos.current.set(index, photoIndex)}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                event.preventDefault();
                                const from = draggedPhotos.current.get(index);
                                if (from !== undefined) reorderItemImage(index, from, photoIndex);
                                draggedPhotos.current.delete(index);
                              }}
                            >
                              <img
                                src={mediaSource(image)}
                                alt={`${photoIndex === 0 ? "Capa" : `Foto ${photoIndex + 1}`} de ${item.name}`}
                                className="size-14 rounded-lg border border-[#E6E0EE] object-cover"
                                onError={applyMediaFallback}
                              />
                              <Button
                                type="button"
                                variant="destructive"
                                size="icon-xs"
                                className="absolute -right-1 -top-1"
                                aria-label={`Excluir foto ${photoIndex + 1} de ${item.name}`}
                                title="Excluir foto"
                                onClick={() =>
                                  updateItemImages(
                                    index,
                                    images.filter((_, current) => current !== photoIndex),
                                  )
                                }
                              >
                                <Trash2 />
                              </Button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="justify-self-start"
                      onClick={() =>
                        update(
                          "items",
                          content.items.filter((_, itemIndex) => itemIndex !== index),
                        )
                      }
                    >
                      <Trash2 />
                      Remover sugestão
                    </Button>
                    <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-[#E6E0EE] pt-3">
                      <span className="text-xs font-semibold text-[#3B2054]" role="status">
                        {itemStatus}
                      </span>
                      <Button
                        type="button"
                        disabled={!canEdit || savingItem !== null}
                        onClick={() => void saveItem(index)}
                      >
                        {savingItem === index ? "Salvando…" : "Salvar item"}
                      </Button>
                    </div>
                  </article>
                );
              })}
              <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                onClick={() =>
                  update("items", [
                    ...content.items,
                    {
                      name: "Novo mimo",
                      image: "",
                      images: [],
                      description: "",
                      priceRange: "",
                      buttonText: "Quero conversar",
                    },
                  ])
                }
              >
                <Plus />
                Adicionar card
              </Button>
            </div>
            <p className="mt-4 rounded-xl bg-[#FAF9FC] p-3 text-sm font-semibold text-[#3B2054]">
              Em todos os itens: orçamento sob consulta, arte e amostra aprovadas antes da produção; imagens meramente ilustrativas.
            </p>
          </PanelSection>

          <PanelSection title="Container 3 · Personalização">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                className="sm:col-span-2"
                label="Título da faixa"
                value={content.stepsTitle}
                onChange={(event) => update("stepsTitle", event.target.value)}
              />
              {content.steps.map((step, index) => (
                <TextField
                  key={`step-${index}`}
                  label={`Passo ${index + 1}`}
                  value={step}
                  onChange={(event) => {
                    const steps = [...content.steps];
                    steps[index] = event.target.value;
                    update("steps", steps);
                  }}
                />
              ))}
            </div>
          </PanelSection>

          <PanelSection title="Container 4 · Orçamento, FAQ e CTA">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                label="Título do orçamento e CTA"
                value={content.quoteTitle}
                onChange={(event) => update("quoteTitle", event.target.value)}
              />
              <TextField
                label="Texto do botão WhatsApp"
                value={content.whatsappCta}
                onChange={(event) => update("whatsappCta", event.target.value)}
              />
              <TextField
                label="WhatsApp com DDD (opcional)"
                value={content.whatsappNumber}
                onChange={(event) => update("whatsappNumber", event.target.value)}
              />
              <AreaField
                className="sm:col-span-2"
                label="Descrição do orçamento"
                value={content.quoteDescription}
                onChange={(event) => update("quoteDescription", event.target.value)}
              />
              {content.faq.map((item, index) => (
                <div className="grid gap-3 rounded-2xl border p-4" key={`faq-${index}`}>
                  <TextField
                    label={`Pergunta ${index + 1}`}
                    value={item.question}
                    onChange={(event) => {
                      const faq = [...content.faq];
                      faq[index] = { ...item, question: event.target.value };
                      update("faq", faq);
                    }}
                  />
                  <AreaField
                    label="Resposta"
                    value={item.answer}
                    onChange={(event) => {
                      const faq = [...content.faq];
                      faq[index] = { ...item, answer: event.target.value };
                      update("faq", faq);
                    }}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    className="justify-self-start"
                    onClick={() =>
                      update(
                        "faq",
                        content.faq.filter((_, faqIndex) => faqIndex !== index),
                      )
                    }
                  >
                    <Trash2 />
                    Remover pergunta
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                className="justify-self-start"
                onClick={() => update("faq", [...content.faq, { question: "", answer: "" }])}
              >
                <Plus />
                Adicionar pergunta
              </Button>
              <Field label="Avisos obrigatórios">
                <p className="rounded-xl border bg-white p-3 text-sm font-semibold">
                  Orçamento sob consulta. Personalização sujeita à aprovação do projeto. O envio da
                  solicitação não confirma compra fechada.
                </p>
              </Field>
            </div>
          </PanelSection>
        </fieldset>
        <div className="flex justify-end">
          <Button type="submit" disabled={!canEdit || saving || !hasPendingChanges}>
            {saving ? "Salvando…" : "Salvar mudanças"}
          </Button>
        </div>
      </form>
      <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
        <DialogContent className="h-[94vh] max-w-7xl overflow-hidden p-3">
          <DialogHeader>
            <DialogTitle>Prévia de Empreendedores</DialogTitle>
            <DialogDescription>Visualização dos quatro containers públicos.</DialogDescription>
          </DialogHeader>
          <iframe
            title="Pré-visualização pública de Empreendedores"
            src="/empreendedores"
            className="h-[78vh] w-full rounded-xl border"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
