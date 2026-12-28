import { useEffect, useRef, useState, type DragEvent, type FormEvent } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  Archive,
  ArrowLeft,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Copy,
  ImageIcon,
  PackageOpen,
  Pause,
  Pencil,
  Play,
  Plus,
  Star,
  Trash2,
  Download,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ImageCarousel } from "@/components/image-carousel";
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
import { AreaField, Field, FormError, NumberField, TextField } from "@/components/form-fields";
import { Checkbox } from "@/components/ui/checkbox";
import { localPanelActions, readPanelData, updatePanelData } from "@/lib/local-panel";
import { initialKits } from "@/lib/initial-kits";
import { initialProducts } from "@/lib/initial-products";
import {
  collectionLabels,
  DEFAULT_CATALOG_TITLE,
  formatDate,
  formatMoney,
  catalogPriceLabel,
  productImageKey,
  statusLabels,
  stringList,
  templateContent,
  type CatalogTemplate,
  type PanelData,
  type Product,
} from "@/lib/business";
import {
  applyMediaFallback,
  clipboardImageFiles,
  conceptImage,
  media,
  mediaSource,
  productImages,
  readImageFiles,
} from "@/lib/media";
import { PageHeader, StatusBadge, usePanelAccess, usePanelData, usePanelRefresh } from "./common";
import { ReferenceLibrary } from "./reference-library";
import { MonthPicker } from "./month-picker";
import {
  ensureCatalogImageUrl,
  loadCatalogLayout,
  saveCatalogProducts,
  saveCatalogLayout,
  syncCatalogProduct,
  type CatalogLayout,
} from "@/lib/catalogSync";
import { EntrepreneursPage } from "./entrepreneurs";
import { useCatalogProducts } from "@/lib/useCatalogProducts";
import { isCatalogSupabaseConfigured } from "@/lib/supabase";
import { CatalogSyncNotice } from "./common";

type CatalogItem =
  | { key: string; product: Product; template?: never }
  | { key: string; template: CatalogTemplate; product?: never };
type FormState = {
  id?: string;
  templateId?: string;
  name: string;
  description: string;
  collection: "PETS" | "VOLTA ÀS AULAS";
  category: string;
  kind: "product" | "kit";
  status: "idea" | "prototype" | "approved" | "published" | "paused" | "archived" | "draft";
  productType: "printed_3d";
  images: string[];
  homeSlot: string | null;
  isB2b: boolean;
  material: string;
  color: string;
  filamentGrams: string;
  printMinutes: string;
  pieceCount: string;
  manualMinutes: string;
  componentNotes: string;
  materialCost: string;
  finishingCost: string;
  packagingCost: string;
  otherCost: string;
  measuredCost: string;
  salePrice: string;
  stockQuantity: string;
  individualPrice: string;
  variations: string;
  personalizationFields: string;
  dimensions: string;
  width: string;
  height: string;
  depth: string;
  productionTime: string;
  usageLimits: string;
  safetyNotes: string;
  pendingTests: string;
  kitContents: string;
  packagingNotes: string;
  shippingNotes: string;
  disclaimerCustomizable: boolean;
  disclaimerIllustrative: boolean;
};

const blank: FormState = {
  name: "",
  description: "",
  collection: "PETS",
  category: "Escolar",
  kind: "product",
  status: "idea",
  productType: "printed_3d",
  images: [],
  homeSlot: null,
  isB2b: false,
  material: "",
  color: "",
  filamentGrams: "",
  printMinutes: "",
  pieceCount: "",
  manualMinutes: "",
  componentNotes: "",
  materialCost: "",
  finishingCost: "",
  packagingCost: "",
  otherCost: "",
  measuredCost: "",
  salePrice: "",
  stockQuantity: "",
  individualPrice: "",
  variations: "",
  personalizationFields: "Primeiro nome\nEscolha de cor",
  dimensions: "",
  width: "",
  height: "",
  depth: "",
  productionTime: "",
  usageLimits: "",
  safetyNotes: "",
  pendingTests: "",
  kitContents: "",
  packagingNotes: "",
  shippingNotes: "",
  disclaimerCustomizable: true,
  disclaimerIllustrative: true,
};
const publicImagePaths = [
  ...initialKits.map((item) => item.imageUrl),
  ...initialProducts.map((item) => item.imageUrl),
  "/produtos/kits/Empreendedores/capacete.abridor.jpeg",
  "/produtos/kits/Empreendedores/fechatudo.jpeg",
  "/produtos/kits/Empreendedores/porta.anel.jpeg",
  "/produtos/kits/Empreendedores/porta.whey.jpeg",
  "/produtos/kits/Empreendedores/portaremedio.jpeg",
];

function contentString(content: Record<string, unknown>, key: string) {
  const value = content[key];
  return typeof value === "string" ? value : "";
}

function collectionName(item: CatalogItem) {
  const source = item.product ?? item.template;
  const category =
    item.product?.category ||
    (source.kind === "kit" ? (source.collection === "PETS" ? "Pet" : "Escolar") : "Avulsos");
  if (category === "Escolar") return "Kit Volta às Aulas";
  if (category === "Pet") return "Linha Pet";
  return category;
}

function fromTemplate(template: CatalogTemplate): FormState {
  const content = templateContent(template);
  return {
    ...blank,
    templateId: template.id,
    name: template.name,
    description: template.description,
    collection: template.collection as FormState["collection"],
    kind: template.kind as FormState["kind"],
    status: template.status as FormState["status"],
    category: "Escolar",
    productType: "printed_3d",
    usageLimits: contentString(content, "usage_limits"),
    pendingTests: contentString(content, "pending_tests"),
    kitContents: stringList(content["kit_contents"]).join("\n"),
  };
}

function dimensionParts(value: string) {
  const parts = value.match(/\d+(?:[.,]\d+)?/g) ?? [];
  return {
    width: parts[0] ?? "",
    height: parts[1] ?? "",
    depth: parts[2] ?? "",
  };
}

function dimensionsValue(form: FormState) {
  const parts = [
    form.width.trim() ? `Largura ${form.width.trim()}` : "",
    form.height.trim() ? `altura ${form.height.trim()}` : "",
    form.depth.trim() ? `profundidade ${form.depth.trim()}` : "",
  ].filter(Boolean);
  return parts.length > 0 ? `${parts.join(" · ")} cm` : form.dimensions.trim() || null;
}

function fromProduct(product: Product, collections: string[]): FormState {
  const photos = product as Product & { photo_urls?: string[] };
  const dimensions = product.dimensions ?? "";
  return {
    id: product.id,
    ...(product.template_id ? { templateId: product.template_id } : {}),
    name: product.name,
    description: product.description,
    collection: product.collection as FormState["collection"],
    category: collections.includes(product.category)
      ? product.category
      : product.category === "Empresas"
        ? "Empreendedores"
        : product.kind === "kit"
          ? product.collection === "PETS"
            ? "Pet"
            : "Escolar"
          : "Avulsos",
    kind: product.kind as FormState["kind"],
    status: product.status as FormState["status"],
    productType: "printed_3d",
    images: productImages(photos),
    homeSlot: product.home_slot ?? null,
    isB2b: product.is_b2b ?? false,
    material: product.material ?? "",
    color: product.color ?? "",
    filamentGrams: product.filament_grams?.toString() ?? "",
    printMinutes: product.print_minutes?.toString() ?? "",
    pieceCount: product.piece_count?.toString() ?? "",
    manualMinutes: product.manual_minutes?.toString() ?? "",
    componentNotes: product.component_notes ?? "",
    materialCost: product.material_cost?.toString() ?? "",
    finishingCost: product.finishing_cost?.toString() ?? "",
    packagingCost: product.packaging_cost?.toString() ?? "",
    otherCost: product.other_cost?.toString() ?? "",
    measuredCost: product.measured_cost?.toString() ?? "",
    salePrice: formatPrice(product.sale_price),
    stockQuantity: product.stock_quantity?.toString() ?? "",
    individualPrice: formatPrice(product.individual_price),
    variations: stringList(product.variations).join("\n"),
    personalizationFields: stringList(product.personalization_fields).join("\n"),
    dimensions,
    ...dimensionParts(dimensions),
    productionTime: product.production_time ?? "",
    usageLimits: product.usage_limits ?? "",
    safetyNotes: product.safety_notes ?? "",
    pendingTests: product.pending_tests ?? "",
    kitContents: stringList(product.kit_contents).join("\n"),
    packagingNotes: product.packaging_notes ?? "",
    shippingNotes: product.shipping_notes ?? "",
    disclaimerCustomizable:
      (product.mimo_disclaimers as { customizable?: boolean } | null)?.customizable ?? true,
    disclaimerIllustrative:
      (product.mimo_disclaimers as { illustrative?: boolean } | null)?.illustrative ?? true,
  };
}
function nullableNumber(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return null;
  const numeric = trimmed.replace(/[R$\s]/g, "");
  const comma = numeric.lastIndexOf(",");
  const dot = numeric.lastIndexOf(".");
  let normalized = numeric;
  if (comma >= 0 && dot >= 0) {
    const decimalSeparator = comma > dot ? "," : ".";
    const groupingSeparator = decimalSeparator === "," ? "." : ",";
    normalized = numeric.split(groupingSeparator).join("");
    if (decimalSeparator === ",") normalized = normalized.replace(",", ".");
  } else if (comma >= 0) {
    normalized = numeric.replace(/\./g, "").replace(",", ".");
  } else if ((numeric.match(/\./g) ?? []).length > 1) {
    const lastDot = numeric.lastIndexOf(".");
    normalized = `${numeric.slice(0, lastDot).replace(/\./g, "")}${numeric.slice(lastDot)}`;
  }
  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function formatPrice(value: number | null | undefined) {
  return value == null ? "" : formatMoney(value).replaceAll("\u00a0", " ");
}

function escapeHtml(value: unknown) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function catalogPrintHtml(data: PanelData, collections: string[], months: string[]) {
  const products = data.products.filter((product) => product.status !== "deleted");
  const activeLines = [
    ...new Set(
      products
        .filter((product) => product.status === "published")
        .map((product) => product.category || collectionLabels[product.collection]),
    ),
  ];
  const title = data.catalogTitle ?? DEFAULT_CATALOG_TITLE;
  const productCards = products
    .map((product) => {
      const image = productImages(product)[0];
      const imageHtml = image
        ? `<img class="thumbnail" src="${escapeHtml(mediaSource(image))}" alt="">`
        : '<div class="thumbnail placeholder">Sem foto</div>';
      const kitContents = stringList(product.kit_contents);
      const production = [
        product.material && `Material/filamento: ${product.material}`,
        product.color && `Cor: ${product.color}`,
        product.filament_grams != null && `Filamento: ${product.filament_grams} g`,
        product.print_minutes != null && `Impressão: ${product.print_minutes} min`,
        product.piece_count != null && `Peças: ${product.piece_count}`,
        product.manual_minutes != null && `Trabalho manual: ${product.manual_minutes} min`,
        product.component_notes,
        kitContents.length && `Conteúdo do kit: ${kitContents.join(", ")}`,
      ].filter(Boolean);
      const packaging = [
        product.packaging_notes && `Embalagem: ${product.packaging_notes}`,
        product.shipping_notes && `Envio: ${product.shipping_notes}`,
      ].filter(Boolean);
      return `<article class="product-card">
        ${imageHtml}
        <div class="product-info">
          <div class="product-heading">
            <h2>${escapeHtml(product.name)}</h2>
            <strong>${escapeHtml(catalogPriceLabel(product))}</strong>
          </div>
          <p class="meta">${escapeHtml(product.category || "Sem linha")} · ${escapeHtml(collectionLabels[product.collection] ?? product.collection)} · ${escapeHtml(statusLabels[product.status] ?? product.status)}</p>
          <p>${escapeHtml(product.description || "Sem descrição.")}</p>
          ${packaging.length ? `<p class="detail">${packaging.map(escapeHtml).join(" · ")}</p>` : ""}
          ${production.length ? `<p class="detail">Produção 3D: ${production.map(escapeHtml).join(" · ")}</p>` : ""}
        </div>
      </article>`;
    })
    .join("");
  const logo = mediaSource(media.logo);
  const linesText = activeLines.length
    ? activeLines.map(escapeHtml).join(" · ")
    : "Nenhuma linha ativa";
  const productRows = Math.max(1, Math.ceil(products.length / 2));
  const cardHeight = Math.max(7, Math.min(28, 200 / productRows));
  const thumbnailSize = Math.max(5, cardHeight - 4);
  const cardFontSize = Math.max(4, Math.min(8, cardHeight * 0.27));
  const monthlySections = months
    .map((month) => {
      const [year, monthNumber] = month.split("-").map(Number);
      const monthLabel = new Intl.DateTimeFormat("pt-BR", {
        month: "long",
        year: "numeric",
      }).format(new Date(year!, monthNumber! - 1, 1));
      return `<section class="month-page">
        <header><img src="${escapeHtml(logo)}" alt="Mimo Shop"><div><h1>${escapeHtml(title)}</h1><p>Extrato de catálogo · ${escapeHtml(monthLabel)}</p></div></header>
        <section class="summary"><p><strong>Última atualização:</strong> ${escapeHtml(data.catalogUpdatedAt ? formatDate(data.catalogUpdatedAt) : "não registrada")}</p><p><strong>Linhas ativas:</strong> ${linesText}</p><p><strong>Itens listados:</strong> ${products.length} · <strong>Opções de linha:</strong> ${escapeHtml(collections.join(", "))}</p></section>
        <div class="product-grid">${productCards || "<p>Nenhum produto ou kit cadastrado.</p>"}</div>
        <footer class="compliance">Mimo Shop — Impressão 3D · Extrato informativo do catálogo · Valores e disponibilidade sujeitos à confirmação.</footer>
      </section>`;
    })
    .join("");
  return `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} — Extrato de catálogo</title>
  <style>
    @page { size: A4 portrait; margin: 10mm 14mm; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #3B2054; font: 10pt/1.45 Arial, sans-serif; }
    .month-page { position: relative; min-height: 277mm; break-after: page; page-break-after: always; }
    .month-page:last-child { break-after: auto; page-break-after: auto; }
    header { display: flex; align-items: center; gap: 10px; height: 24mm; padding: 4mm; color: #FDFDC9; background: #3B2054; border-radius: 3mm; }
    header img { width: 16mm; height: 16mm; object-fit: contain; border-radius: 2mm; background: #FDFDC9; }
    header h1 { margin: 0; color: #FDFDC9; font-size: 16pt; }
    header p { margin: 2px 0 0; color: #FDFDC9; }
    .summary { height: 22mm; margin: 4mm 0; padding: 2mm 3mm; background: #FDFDC9; border-left: 1.2mm solid #C69FD5; border-radius: 2mm; font-size: 8pt; }
    .summary p { margin: 1mm 0; }
    .product-grid { display: grid; grid-template-columns: 1fr 1fr; grid-auto-rows: ${cardHeight}mm; gap: 1mm; overflow: hidden; }
    .product-card { display: grid; grid-template-columns: ${thumbnailSize}mm minmax(0, 1fr); gap: 2mm; height: ${cardHeight}mm; overflow: hidden; padding: 1mm; border: 0.3mm solid #C69FD5; border-radius: 2mm; break-inside: avoid; page-break-inside: avoid; }
    .thumbnail { width: ${thumbnailSize}mm; height: ${thumbnailSize}mm; object-fit: cover; border-radius: 1mm; background: #FDFDC9; }
    .placeholder { display: grid; place-items: center; color: #3B2054; font-size: 8pt; }
    .product-info { min-width: 0; }
    .product-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; }
    .product-heading h2 { margin: 0; overflow: hidden; font-size: ${cardFontSize}pt; white-space: nowrap; }
    .product-heading strong { overflow: hidden; color: #3B2054; font-size: ${cardFontSize}pt; white-space: nowrap; }
    .meta { margin: 1px 0; overflow: hidden; color: #714D89; font-size: ${Math.max(4, cardFontSize - 1)}pt; font-weight: 700; white-space: nowrap; }
    .product-info p { display: -webkit-box; margin: 1px 0; overflow: hidden; font-size: ${Math.max(4, cardFontSize - 0.5)}pt; -webkit-box-orient: vertical; -webkit-line-clamp: 2; }
    .detail { display: none !important; }
    .compliance { display: none; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      .compliance { display: block; position: absolute; right: 0; bottom: 0; left: 0; padding-top: 3px; border-top: 1px solid #C69FD5; color: #3B2054; text-align: center; font-size: 7pt; }
    }
    @media screen {
      body { max-width: 210mm; margin: 20px auto; padding: 14mm; background: white; box-shadow: 0 2px 18px #3B205422; }
      .month-page { min-height: 277mm; margin-bottom: 14mm; border-bottom: 1px dashed #C69FD5; }
    }
  </style>
</head>
<body>
  ${monthlySections}
</body>
</html>`;
}
function lines(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

export function CatalogPage({
  collection,
  status,
  onFilters,
}: {
  collection: string;
  status: string;
  onFilters: (collection: string, status: string) => void;
}) {
  const data = usePanelData();
  const {
    products: syncedProducts,
    isLoading: catalogLoading,
    error: catalogError,
  } = useCatalogProducts({ includeUnpublished: true });
  const { canEdit } = usePanelAccess();
  const refresh = usePanelRefresh();
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState<FormState>(blank);
  const [error, setError] = useState<string>();
  const [photoError, setPhotoError] = useState<string>();
  const [collectionDraft, setCollectionDraft] = useState("");
  const [layout, setLayout] = useState<CatalogLayout | null>(null);
  const [layoutError, setLayoutError] = useState<string>();
  const [titleEditing, setTitleEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(data.catalogTitle ?? DEFAULT_CATALOG_TITLE);
  const [pdfDialogOpen, setPdfDialogOpen] = useState(false);
  const [pdfMonths, setPdfMonths] = useState(() => {
    const now = new Date();
    return [`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`];
  });
  const draggedPhoto = useRef<number | null>(null);
  const initialForm = useRef<FormState>(blank);
  const collections =
    layout?.collections ?? data.catalogCollections ?? ["Escolar", "Pet", "Avulsos", "Empreendedores"];
  const homeHighlights =
    layout?.homeHighlights ??
    syncedProducts.filter((product) => product.home_slot).map((product) => product.id);
  useEffect(() => {
    let active = true;
    if (isCatalogSupabaseConfigured) {
      void loadCatalogLayout()
        .then((savedLayout) => {
          if (active && savedLayout) setLayout(savedLayout);
        })
        .catch((loadError: unknown) => {
          if (active) {
            setLayoutError(
              loadError instanceof Error
                ? loadError.message
                : "Não foi possível carregar as configurações do layout.",
            );
          }
        });
    }
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    setTitleDraft(data.catalogTitle ?? DEFAULT_CATALOG_TITLE);
  }, [data.catalogTitle]);
  const savedProducts = isCatalogSupabaseConfigured ? syncedProducts : data.products;

  async function persistProductStatus(id: string, status: string) {
    const product = savedProducts.find((item) => item.id === id);
    if (!product) throw new Error("O item não foi encontrado no catálogo do Supabase.");
    await syncCatalogProduct({ ...product, status });
  }

  function closeEditor() {
    setOpen(false);
    setForm(blank);
    initialForm.current = blank;
    setError(undefined);
    setPhotoError(undefined);
  }

  const save = useMutation({
    mutationFn: async ({ data }: { data: Record<string, unknown> }) => {
      const originalId = typeof data["id"] === "string" ? data["id"] : undefined;
      const productId =
        originalId && /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(originalId)
          ? originalId
          : crypto.randomUUID();
      const images = await Promise.all(
        (Array.isArray(data["images"]) ? data["images"] : []).map(async (image) => {
          return typeof image === "string"
            ? ensureCatalogImageUrl(image)
            : image;
        }),
      );
      const savedImages = images.filter(
        (image): image is string => typeof image === "string",
      );
      setForm((current) =>
        current.id === originalId
          ? { ...current, id: productId, images: savedImages }
          : current,
      );
      const currentProduct = savedProducts.find(
        (item) => item.id === originalId || item.id === productId,
      );
      const nextSortOrder =
        savedProducts.reduce(
          (highest, item) => Math.max(highest, item.sort_order ?? -1),
          -1,
        ) + 1;
      const localProducts = readPanelData().products;
      const source =
        currentProduct ??
        localProducts.find((item) => item.id === originalId) ??
        localProducts[0];
      if (!source) throw new Error("Não foi possível preparar o item para salvar.");
      const product: Product = {
        ...source,
        id: productId,
        name: String(data["name"] ?? ""),
        description: String(data["description"] ?? ""),
        collection:
          typeof data["collection"] === "string"
            ? data["collection"]
            : source.collection,
        category: String(data["category"] ?? ""),
        kind: String(data["kind"] ?? "product"),
        status: String(data["status"] ?? "draft"),
        sale_price:
          typeof data["salePrice"] === "number" ? data["salePrice"] : null,
        images: savedImages,
        image_url: savedImages[0] ?? null,
        photo_urls: savedImages.slice(1),
        home_slot:
          typeof data["homeSlot"] === "string" ? data["homeSlot"] : null,
        is_b2b: data["isB2b"] === true,
        sort_order: currentProduct?.sort_order ?? nextSortOrder,
      };
      await syncCatalogProduct(product);
      await localPanelActions.saveProduct({
        data: {
          ...data,
          id: productId,
          ...(originalId ? { localId: originalId } : {}),
          images: savedImages,
        },
      });
      const nextHighlights = form.homeSlot
        ? [...new Set([...homeHighlights, product.id])]
        : homeHighlights.filter((id) => id !== product.id);
      const nextLayout = { collections, homeHighlights: nextHighlights };
      await saveCatalogLayout(nextLayout);
      setLayout(nextLayout);
    },
    onSuccess: async () => {
      closeEditor();
      await refresh();
      toast.success("Item salvo e confirmado no Supabase.");
    },
    onError: (saveError) => {
      const message =
        saveError instanceof Error
          ? saveError.message
          : "Não foi possível salvar. Os dados digitados continuam no formulário.";
      setError(message);
      toast.error(message);
    },
  });
  const archive = useMutation({
    mutationFn: async ({ data: input }: { data: { id: string } }) => {
      await persistProductStatus(input.id, "archived");
      await localPanelActions.archiveProduct({ data: input });
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Item arquivado no Supabase.");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível arquivar o item."),
  });
  const remove = useMutation({
    mutationFn: async ({ data: input }: { data: { id: string } }) => {
      await persistProductStatus(input.id, "deleted");
      await localPanelActions.deleteProduct({ data: input });
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Item excluído do catálogo no Supabase.");
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : "Não foi possível excluir o item."),
  });
  const changeStatus = useMutation({
    mutationFn: async ({ data: input }: { data: { id: string; status: string } }) => {
      await persistProductStatus(input.id, input.status);
      await localPanelActions.updateProductStatus({ data: input });
    },
    onSuccess: async () => {
      await refresh();
      toast.success("Status do item atualizado no Supabase.");
    },
    onError: (error) =>
      toast.error(
        error instanceof Error ? error.message : "Não foi possível alterar o status do item.",
      ),
  });
  const saveAll = useMutation({
    mutationFn: async () => {
      await saveCatalogProducts(savedProducts);
      updatePanelData((current) => ({
        ...current,
        catalogUpdatedAt: new Date().toISOString(),
      }));
    },
    onSuccess: () => toast.success("Catálogo salvo e confirmado no Supabase."),
    onError: (saveError) =>
      toast.error(
        saveError instanceof Error
          ? saveError.message
          : "Não foi possível salvar o catálogo no Supabase.",
      ),
  });
  const items: CatalogItem[] = [
    ...savedProducts
      .filter((product) => product.status !== "deleted")
      .map((product) => ({ key: `product-${product.id}`, product }) as CatalogItem),
    ...data.templates
      .filter(
        (template) =>
          !savedProducts.some((product) => product.template_id === template.id),
      )
      .map((template) => ({ key: `template-${template.id}`, template }) as CatalogItem),
  ];
  const filtered = items.filter((item) => {
    const source = item.product ?? item.template;
    return (
      (collection === "all" ||
        (collection === "Empreendedores"
          ? item.product?.category === "Empreendedores" && item.product.is_b2b
          : collection === "Avulsos"
            ? item.product?.category === "Avulsos"
          : source.collection === collection)) &&
      (status === "all" || source.status === status)
    );
  });
  const photos = form.images;
  const hasPendingChanges = open && JSON.stringify(form) !== JSON.stringify(initialForm.current);

  async function addPhotos(files: FileList | File[]) {
    if (files.length === 0) return;
    try {
      const images = await readImageFiles(files);
      setPhotoError(undefined);
      setForm((current) => {
        return { ...current, images: [...current.images, ...images] };
      });
    } catch (uploadError) {
      const message =
        uploadError instanceof Error ? uploadError.message : "Não foi possível carregar as fotos.";
      setPhotoError(message);
      toast.error(message);
    }
  }

  function reorderPhotos(from: number, to: number) {
    setForm((current) => {
      const currentPhotos = [...current.images];
      const [moved] = currentPhotos.splice(from, 1);
      if (!moved) return current;
      currentPhotos.splice(to, 0, moved);
      return {
        ...current,
        images: currentPhotos,
      };
    });
  }

  function removePhoto(index: number) {
    setForm((current) => ({
      ...current,
      images: current.images.filter((_, photoIndex) => photoIndex !== index),
    }));
  }

  async function addCollection() {
    const value = collectionDraft.trim();
    if (!value) return;
    const next = [...new Set([...collections, value])];
    try {
      const nextLayout = { collections: next, homeHighlights };
      await saveCatalogLayout(nextLayout);
      await localPanelActions.saveCatalogCollections({
        data: { collections: next },
      });
      setLayout(nextLayout);
      setForm({ ...form, category: value });
      setCollectionDraft("");
      toast.success("Linha adicionada.");
    } catch (saveError) {
      toast.error(
        saveError instanceof Error ? saveError.message : "Não foi possível criar a linha.",
      );
    }
  }

  async function renameCollection() {
    const value = window.prompt("Novo nome para esta linha:", form.category)?.trim();
    if (!value || value === form.category) return;
    try {
      const nextLayout = {
        collections: [...new Set(collections.map((item) => (item === form.category ? value : item)))],
        homeHighlights,
      };
      await saveCatalogLayout(nextLayout);
      await localPanelActions.renameCatalogCollection({
        data: { from: form.category, to: value },
      });
      setLayout(nextLayout);
      setForm({ ...form, category: value });
      toast.success("Linha renomeada.");
    } catch (saveError) {
      toast.error(saveError instanceof Error ? saveError.message : "Não foi possível renomear.");
    }
  }

  function edit(item: CatalogItem) {
    const nextForm = item.product
      ? fromProduct(item.product, collections)
      : fromTemplate(item.template);
    initialForm.current = nextForm;
    setForm(nextForm);
    setError(undefined);
    setPhotoError(undefined);
    setOpen(true);
  }
  function duplicate(item: CatalogItem) {
    const source = item.product
      ? fromProduct(item.product, collections)
      : fromTemplate(item.template);
    const { id: _id, templateId: _templateId, ...rest } = source;
    const nextForm = {
      ...rest,
      name: `${source.name} (cópia)`,
      status: "idea" as const,
    };
    initialForm.current = nextForm;
    setForm(nextForm);
    setPhotoError(undefined);
    setOpen(true);
  }
  function exportCatalogPdf() {
    if (pdfMonths.length === 0) {
      toast.error("Selecione pelo menos um mês para exportar o catálogo.");
      return;
    }
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      toast.error("Permita a abertura da janela para exportar o catálogo em PDF.");
      return;
    }
    try {
      printWindow.document.open();
      printWindow.document.write(catalogPrintHtml(data, collections, [...pdfMonths].sort()));
      printWindow.document.close();
      void (async () => {
        try {
          const imageLoads = Array.from(printWindow.document.images).map((image) =>
            image.complete
              ? Promise.resolve()
              : new Promise<void>((resolve) => {
                  image.addEventListener("load", () => resolve(), {
                    once: true,
                  });
                  image.addEventListener("error", () => resolve(), {
                    once: true,
                  });
                }),
          );
          await Promise.race([
            Promise.all(imageLoads),
            new Promise<void>((resolve) => window.setTimeout(resolve, 4000)),
          ]);
          printWindow.focus();
          printWindow.print();
          toast.success("Extrato pronto. Escolha “Salvar como PDF” no diálogo de impressão.");
        } catch (printError) {
          toast.error(
            printError instanceof Error
              ? printError.message
              : "Não foi possível abrir a impressão do catálogo.",
          );
        }
      })();
    } catch (exportError) {
      printWindow.close();
      toast.error(
        exportError instanceof Error
          ? exportError.message
          : "Não foi possível preparar o extrato em PDF.",
      );
    }
  }

  function saveCatalogTitle() {
    if (!canEdit) {
      toast.error("Entre como Isabela para editar o título do catálogo.");
      return;
    }
    try {
      const nextTitle = titleDraft.trim() || DEFAULT_CATALOG_TITLE;
      updatePanelData((current) => ({
        ...current,
        catalogTitle: nextTitle,
        catalogUpdatedAt: new Date().toISOString(),
      }));
      setTitleEditing(false);
      toast.success("Título do catálogo salvo.");
    } catch (saveError) {
      toast.error(
        saveError instanceof Error ? saveError.message : "Não foi possível salvar o título.",
      );
    }
  }

  function restoreCatalogTitle() {
    if (!canEdit) {
      toast.error("Entre como Isabela para editar o título do catálogo.");
      return;
    }
    setTitleDraft(DEFAULT_CATALOG_TITLE);
    try {
      updatePanelData((current) => ({
        ...current,
        catalogTitle: DEFAULT_CATALOG_TITLE,
        catalogUpdatedAt: new Date().toISOString(),
      }));
      setTitleEditing(false);
      toast.success("Título padrão restaurado.");
    } catch (saveError) {
      toast.error(
        saveError instanceof Error ? saveError.message : "Não foi possível restaurar o título.",
      );
    }
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    if (!form.name.trim() || !form.category.trim()) {
      setError("Preencha pelo menos nome e categoria.");
      return;
    }
    if (
      [form.salePrice, form.individualPrice].some(
        (value) => value.trim() !== "" && !Number.isFinite(nullableNumber(value)),
      )
    ) {
      setError("Informe preços válidos, usando vírgula ou ponto nos centavos.");
      return;
    }
    if (
      form.images.some(
        (image) =>
          !image.startsWith("/") &&
          !image.startsWith("data:image/") &&
          !image.startsWith("https://"),
      )
    ) {
      setError("Use o caminho exato de um arquivo em public/ ou envie uma imagem.");
      return;
    }
    save.mutate({
      data: {
        ...(form.id ? { id: form.id } : {}),
        templateId: form.templateId ?? null,
        name: form.name,
        description: form.description,
        collection: form.collection,
        category: form.category,
        kind: form.kind,
        status: form.status,
        isB2b: form.isB2b,
        homeSlot: form.homeSlot,
        productType: form.productType,
        images: [...form.images],
        material: form.material || null,
        color: form.color || null,
        filamentGrams: nullableNumber(form.filamentGrams),
        printMinutes:
          nullableNumber(form.printMinutes) === null ? null : Math.round(Number(form.printMinutes)),
        pieceCount:
          nullableNumber(form.pieceCount) === null ? null : Math.round(Number(form.pieceCount)),
        manualMinutes:
          nullableNumber(form.manualMinutes) === null
            ? null
            : Math.round(Number(form.manualMinutes)),
        componentNotes: form.componentNotes || null,
        materialCost: nullableNumber(form.materialCost),
        finishingCost: nullableNumber(form.finishingCost),
        packagingCost: nullableNumber(form.packagingCost),
        otherCost: nullableNumber(form.otherCost),
        measuredCost: nullableNumber(form.measuredCost),
        estimatedCostMin: null,
        estimatedCostMax: null,
        costEstimate: false,
        salePrice: nullableNumber(form.salePrice),
        stockQuantity:
          nullableNumber(form.stockQuantity) === null
            ? null
            : Math.max(0, Math.floor(Number(form.stockQuantity))),
        individualPrice: nullableNumber(form.individualPrice),
        variations: lines(form.variations),
        personalizationFields: lines(form.personalizationFields),
        dimensions: dimensionsValue(form),
        productionTime: form.productionTime || null,
        usageLimits: form.usageLimits || null,
        safetyNotes: form.safetyNotes || null,
        pendingTests: form.pendingTests || null,
        kitContents: lines(form.kitContents),
        packagingNotes: form.packagingNotes,
        shippingNotes: form.shippingNotes,
        mimoDisclaimers: {
          customizable: form.disclaimerCustomizable,
          illustrative: form.disclaimerIllustrative,
        },
      },
    });
  }

  return (
    <>
      <PageHeader
        eyebrow="produtos e kits"
        title={
          <span className="inline-flex flex-wrap items-center gap-2">
            {titleEditing ? (
              <>
                <input
                  aria-label="Título do catálogo"
                  autoFocus
                  disabled={!canEdit}
                  value={titleDraft}
                  onChange={(event) => setTitleDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") saveCatalogTitle();
                    if (event.key === "Escape") {
                      setTitleDraft(data.catalogTitle ?? DEFAULT_CATALOG_TITLE);
                      setTitleEditing(false);
                    }
                  }}
                  className="w-[min(22ch,70vw)] min-w-[8ch] rounded-md border border-[#C69FD5] bg-white/80 px-2 py-1 text-3xl font-extrabold tracking-tight outline-none focus:ring-2 focus:ring-[#3B2054] sm:text-4xl"
                />
                <CatalogSyncNotice loadError={catalogError ?? layoutError} />
                <Button
                  type="button"
                  size="sm"
                  disabled={!canEdit}
                  onClick={saveCatalogTitle}
                  aria-label="Salvar título do catálogo"
                >
                  Salvar
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={!canEdit}
                  onClick={restoreCatalogTitle}
                  aria-label="Restaurar título padrão"
                >
                  Restaurar padrão
                </Button>
              </>
            ) : (
              <>
                <span>{data.catalogTitle ?? DEFAULT_CATALOG_TITLE}</span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={!canEdit}
                  onClick={() => setTitleEditing(true)}
                  aria-label="Editar título"
                  title="Editar título"
                >
                  <Pencil />
                </Button>
              </>
            )}
          </span>
        }
        description={
          collection === "Empreendedores"
            ? "Sugestões B2B com orçamento sob consulta e aprovação antes da produção."
            : "As ideias do briefing começam como rascunho. Edite, duplique e publique somente depois dos testes."
        }
        action={
          collection === "Empreendedores" ? null : (
            <div className="flex flex-wrap items-center justify-end gap-2">
            <Button
              type="button"
              variant={hasPendingChanges ? "default" : "outline"}
              disabled={!canEdit || saveAll.isPending}
              onClick={() => saveAll.mutate()}
            >
              <CalendarDays />
              <span>Salvar tudo</span>
            </Button>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C69FD5]/50 bg-white/80 px-3 py-2 text-xs font-semibold">
              <CalendarDays className="size-4" />
              Atualização:{" "}
              {data.catalogUpdatedAt ? formatDate(data.catalogUpdatedAt) : "não registrada"}
            </span>
            <Button variant="outline" onClick={() => setPdfDialogOpen(true)}>
              <Download />
              <span>Exportar PDF</span>
            </Button>
            <Button
              disabled={!canEdit}
              onClick={() => {
                initialForm.current = blank;
                setForm(blank);
                setError(undefined);
                setOpen(true);
              }}
            >
              <Plus />
              <span className="hidden sm:inline">Novo produto ou kit</span>
            </Button>
            </div>
          )
        }
      />
      <div
        className="mb-5 flex flex-wrap gap-2"
        role="tablist"
        aria-label="Coleções de produtos e kits"
      >
        {(
          [
            ["all", "Todos"],
            ["PETS", "Pets"],
            ["VOLTA ÀS AULAS", "Volta às aulas"],
            ["Avulsos", "Avulsos"],
            ["Empreendedores", "Empreendedores"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={collection === value}
            onClick={() => onFilters(value, status)}
            className={`rounded-xl border px-4 py-2 text-sm font-semibold transition-colors ${
              collection === value
                ? "border-[#C69FD5] bg-[#C69FD5] text-[#3B2054]"
                : "border-[#E6E0EE] bg-white text-[#3B2054] hover:bg-[#FAF9FC]"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className={collection === "Empreendedores" ? "hidden" : undefined}>
      {!canEdit && (
        <p className="mb-5 rounded-2xl border border-[#3B2054]/15 bg-[#C69FD5]/30 p-4 text-sm font-semibold">
          Modo somente leitura. Entre como Isabela no seletor de perfil para criar, editar ou
          excluir produtos, kits e coleções.
        </p>
      )}
      <div className="mb-6 flex flex-col gap-3 rounded-3xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted-foreground">
          <strong className="text-foreground">{filtered.length}</strong> itens exibidos · nenhum
          preço ou prazo foi preenchido automaticamente
        </p>
        <div className="flex gap-2">
          <Select value={status} onValueChange={(value) => onFilters(collection, value)}>
            <SelectTrigger className="w-[150px] bg-background" aria-label="Filtrar status">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os status</SelectItem>
              {Object.entries(statusLabels)
                .filter(([key]) =>
                  ["idea", "prototype", "approved", "published", "draft", "archived"].includes(key),
                )
                .map(([key, label]) => (
                  <SelectItem key={key} value={key}>
                    {label}
                  </SelectItem>
                ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      <div className="space-y-8">
        {[...new Set(filtered.map(collectionName))].map((group) => (
          <section key={group} aria-labelledby={`catalog-group-${group}`}>
            <h2
              id={`catalog-group-${group}`}
              className="mb-4 border-b border-[#C69FD5]/40 pb-2 text-xl font-extrabold text-[#3B2054]"
            >
              {group}
            </h2>
            <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
              {filtered
                .filter((item) => collectionName(item) === group)
                .map((item) => {
                  const source = item.product ?? item.template;
                  const isTemplate = !item.product;
                  const itemImages = item.product ? productImages(item.product) : [];
                  const coverImage = itemImages[0] ?? null;
                  return (
                    <article
                      key={item.key}
                      className="group overflow-hidden rounded-3xl border bg-card card-shadow"
                    >
                      <div className="relative aspect-[4/3] overflow-hidden bg-muted">
                        {coverImage ? (
                          <ImageCarousel
                            images={itemImages}
                            alt={source.name}
                            className="size-full"
                            imageClassName="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                          />
                        ) : item.product?.pending_tests ? (
                          <div className="grid size-full place-items-center bg-muted p-6 text-center">
                            <div>
                              <ImageIcon className="mx-auto size-8 text-muted-foreground" />
                              <p className="mt-3 text-sm font-semibold">Foto própria pendente</p>
                            </div>
                          </div>
                        ) : (
                          <img
                            src={conceptImage(productImageKey(source))}
                            alt={`Conceito visual de ${source.name}`}
                            className="size-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                            loading="lazy"
                            onError={applyMediaFallback}
                          />
                        )}
                        <span className="absolute left-3 top-3 rounded-full bg-card/90 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide">
                          {coverImage
                            ? "Imagem cadastrada"
                            : item.product?.pending_tests
                              ? "Foto pendente"
                              : "Imagem de conceito"}
                        </span>
                      </div>
                      <div className="p-5">
                        <div className="flex items-center justify-between gap-2">
                          <StatusBadge status={source.status} />
                          <span className="text-xs font-semibold text-muted-foreground">
                            {item.product?.category ??
                              (source.kind === "kit" ? "Kit" : collectionLabels[source.collection])}
                          </span>
                        </div>
                        <h2 className="mt-3 text-xl font-extrabold">{source.name}</h2>
                        <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-relaxed text-muted-foreground">
                          {source.description}
                        </p>
                        <div className="mt-4 flex items-end justify-between gap-3">
                          <div>
                            <p className="text-xs text-muted-foreground">Preço de venda</p>
                            <p className="font-bold">
                              {item.product ? catalogPriceLabel(item.product) : "Dados incompletos"}
                            </p>
                          </div>
                          {isTemplate && (
                            <span className="text-xs text-muted-foreground">Ideia do briefing</span>
                          )}
                        </div>
                        <div className="mt-5 flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="flex-1"
                            disabled={!canEdit}
                            onClick={() => edit(item)}
                          >
                            <Pencil />
                            Editar
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            disabled={!canEdit}
                            onClick={() => duplicate(item)}
                            aria-label={`Duplicar ${source.name}`}
                          >
                            <Copy />
                          </Button>
                          {item.product && (
                            <Button
                              variant="outline"
                              size="icon-sm"
                              disabled={!canEdit}
                              onClick={() =>
                                changeStatus.mutate({
                                  data: {
                                    id: source.id,
                                    status: source.status === "published" ? "paused" : "published",
                                  },
                                })
                              }
                              aria-label={
                                source.status === "published"
                                  ? `Pausar ${source.name}`
                                  : `Reativar ${source.name}`
                              }
                              title={
                                source.status === "published"
                                  ? "Pausar na loja"
                                  : "Reativar na loja"
                              }
                            >
                              {source.status === "published" ? <Pause /> : <Play />}
                            </Button>
                          )}
                          {item.product && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={!canEdit}
                              onClick={() => {
                                if (window.confirm(`Arquivar “${source.name}”?`))
                                  archive.mutate({ data: { id: source.id } });
                              }}
                              aria-label={`Arquivar ${source.name}`}
                            >
                              <Archive />
                            </Button>
                          )}
                          {item.product && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              disabled={!canEdit}
                              onClick={() => {
                                if (window.confirm(`Excluir “${source.name}” do catálogo?`))
                                  remove.mutate({ data: { id: source.id } });
                              }}
                              aria-label={`Excluir ${source.name}`}
                            >
                              <Trash2 />
                            </Button>
                          )}
                        </div>
                        {item.product && (
                          <p className="mt-3 text-[11px] text-muted-foreground">
                            Atualizado em {formatDate(item.product.updated_at)}
                          </p>
                        )}
                      </div>
                    </article>
                  );
                })}
            </div>
          </section>
        ))}
      </div>
      {open && (
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby="catalog-editor-title"
          className="fixed inset-0 z-50 overflow-y-auto bg-[#FAF9FC] px-4 py-4 text-[#3B2054] sm:px-6 sm:py-6"
          onPaste={(event) => {
            const files = clipboardImageFiles(event.clipboardData);
            if (files.length > 0) {
              event.preventDefault();
              void addPhotos(files);
            }
          }}
        >
          <div className="mx-auto max-w-5xl rounded-2xl border border-[#E6E0EE] bg-white text-[#3B2054] shadow-lg">
            <header className="sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 border-b border-[#E6E0EE] bg-white/95 px-5 py-4 backdrop-blur sm:px-8">
              <div>
                <h2 id="catalog-editor-title" className="text-xl font-extrabold">
                  {form.id ? "Editar produto ou kit" : "Cadastrar produto ou kit"}
                </h2>
                <p className="mt-1 text-sm text-[#3B2054]/70">
                  Campos sem informação ficam como “Dados incompletos”. Nada é calculado com valores
                  inventados.
                </p>
              </div>
              <Button type="button" variant="outline" onClick={closeEditor}>
                <ArrowLeft />
                Voltar ao catálogo
              </Button>
            </header>
            <form id="catalog-item-form" onSubmit={submit} className="flex flex-col">
              <fieldset disabled={!canEdit} className="space-y-5 px-5 py-5 sm:px-8">
                <nav className="sticky top-0 z-10 flex gap-2 overflow-x-auto bg-white py-1 text-xs font-bold">
                  {[
                    ["#fotos", "Fotos e capa"],
                    ["#dados", "Dados e preço"],
                    ["#envio", "Embalagem e envio"],
                    ["#producao", "Produção e 3D"],
                  ].map(([href, label]) => (
                    <a
                      className="shrink-0 rounded-full border border-[#C69FD5]/50 bg-white/80 px-3 py-2"
                      href={href}
                      key={href}
                    >
                      {label}
                    </a>
                  ))}
                </nav>
                <section
                  id="dados"
                  className="grid scroll-mt-16 gap-4 rounded-2xl border border-[#C69FD5]/30 bg-white/45 p-4 sm:grid-cols-2"
                >
                  <h3 className="font-extrabold sm:col-span-2">Dados e preço</h3>
                  <div className="grid gap-4 sm:col-span-2 sm:grid-cols-2">
                    <TextField
                      label="Nome"
                      required
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                    <Field label="Linha do catálogo / Coleção">
                      <div className="flex gap-2">
                        <Select
                          value={form.category}
                          onValueChange={(value) =>
                            setForm({
                              ...form,
                              category: value,
                              ...(value === "Escolar"
                                ? { collection: "VOLTA ÀS AULAS" as const }
                                : {}),
                              ...(value === "Pet" ? { collection: "PETS" as const } : {}),
                            })
                          }
                        >
                          <SelectTrigger className="min-h-11 flex-1">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {collections.map((value) => (
                              <SelectItem key={value} value={value}>
                                {value}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={renameCollection}
                          aria-label="Renomear linha selecionada"
                        >
                          <Pencil />
                        </Button>
                      </div>
                      <div className="mt-2 flex gap-2">
                        <input
                          value={collectionDraft}
                          onChange={(event) => setCollectionDraft(event.target.value)}
                          placeholder="Nova linha"
                          className="min-h-10 min-w-0 flex-1 rounded-md border bg-background px-3 text-sm"
                          aria-label="Nome da nova linha"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          onClick={() => void addCollection()}
                          aria-label="Criar linha"
                        >
                          <Plus />
                        </Button>
                      </div>
                    </Field>
                    <Field label="Coleção">
                      <Select
                        value={form.collection}
                        onValueChange={(value: FormState["collection"]) =>
                          setForm({ ...form, collection: value })
                        }
                      >
                        <SelectTrigger className="min-h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="PETS">Pets</SelectItem>
                          <SelectItem value="VOLTA ÀS AULAS">Volta às aulas</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Status">
                      <Select
                        value={form.status}
                        onValueChange={(value: FormState["status"]) =>
                          setForm({ ...form, status: value })
                        }
                      >
                        <SelectTrigger className="min-h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {[
                            "idea",
                            "prototype",
                            "approved",
                            "published",
                            "draft",
                            "paused",
                            "archived",
                          ].map((key) => (
                            <SelectItem key={key} value={key}>
                              {statusLabels[key]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </Field>
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <Checkbox
                        checked={form.homeSlot === "home"}
                        onCheckedChange={(checked) =>
                          setForm({ ...form, homeSlot: checked === true ? "home" : null })
                        }
                      />
                      Destacar na Home
                    </label>
                    <Field label="Tipo de item">
                      <Select
                        value={form.kind}
                        onValueChange={(value: FormState["kind"]) =>
                          setForm({ ...form, kind: value })
                        }
                      >
                        <SelectTrigger className="min-h-11">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="product">Produto</SelectItem>
                          <SelectItem value="kit">Kit</SelectItem>
                        </SelectContent>
                      </Select>
                    </Field>
                    <Field label="Composição">
                      <div className="flex min-h-11 items-center rounded-md border bg-muted px-3 text-sm font-semibold">
                        Impresso em 3D
                      </div>
                    </Field>
                    <AreaField
                      className="sm:col-span-2"
                      label="Descrição"
                      value={form.description}
                      onChange={(e) => setForm({ ...form, description: e.target.value })}
                    />
                    <TextField
                      label="Preço de venda (R$)"
                      inputMode="decimal"
                      value={form.salePrice}
                      onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                      onBlur={() =>
                        setForm((current) => ({
                          ...current,
                          salePrice: Number.isFinite(nullableNumber(current.salePrice))
                            ? formatPrice(nullableNumber(current.salePrice))
                            : current.salePrice,
                        }))
                      }
                    />
                    <label className="flex items-center gap-2 text-sm font-semibold">
                      <Checkbox
                        checked={form.isB2b}
                        onCheckedChange={(checked) =>
                          setForm({ ...form, isB2b: checked === true })
                        }
                      />
                      Preço B2B: orçamento sob consulta
                    </label>
                    {form.kind === "kit" && (
                      <TextField
                        label="Soma avulsa do kit (R$)"
                        inputMode="decimal"
                        value={form.individualPrice}
                        onChange={(e) => setForm({ ...form, individualPrice: e.target.value })}
                        onBlur={() =>
                          setForm((current) => ({
                            ...current,
                            individualPrice: Number.isFinite(
                              nullableNumber(current.individualPrice),
                            )
                              ? formatPrice(nullableNumber(current.individualPrice))
                              : current.individualPrice,
                          }))
                        }
                      />
                    )}
                  </div>
                </section>
                <section
                  id="fotos"
                  className="grid scroll-mt-16 gap-4 rounded-2xl border border-[#C69FD5]/30 bg-white/45 p-4 sm:grid-cols-2"
                >
                  <h3 className="font-extrabold sm:col-span-2">Fotos e capa</h3>
                  <Field label="Selecionar imagem existente em public/">
                    <Select
                      value={publicImagePaths.includes(form.images[0] ?? "") ? form.images[0] : ""}
                      onValueChange={(value) =>
                        setForm((current) => ({
                          ...current,
                          images: [value, ...current.images.filter((image) => image !== value)],
                        }))
                      }
                    >
                      <SelectTrigger className="min-h-11">
                        <SelectValue placeholder="Escolha um arquivo existente" />
                      </SelectTrigger>
                      <SelectContent>
                        {[...new Set(publicImagePaths)].map((path) => (
                          <SelectItem key={path} value={path}>
                            {path
                              .split("/")
                              .at(-1)
                              ?.replace(/\.[^.]+$/, "")
                              .replace(/[._&-]+/g, " ")}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </Field>
                  <div className="sm:col-span-2 grid gap-3 rounded-2xl border border-[#3B2054]/15 bg-[#C69FD5]/20 p-4 text-sm font-semibold">
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={form.disclaimerCustomizable}
                        onCheckedChange={(checked) =>
                          setForm({
                            ...form,
                            disclaimerCustomizable: checked === true,
                          })
                        }
                      />
                      Informar que o produto é personalizável
                    </label>
                    <label className="flex items-center gap-2">
                      <Checkbox
                        checked={form.disclaimerIllustrative}
                        onCheckedChange={(checked) =>
                          setForm({
                            ...form,
                            disclaimerIllustrative: checked === true,
                          })
                        }
                      />
                      Informar que a imagem é meramente ilustrativa
                    </label>
                  </div>
                  <div className="sm:col-span-2">
                    <Field label="Galeria de fotos do produto ou kit">
                      <div
                        className="rounded-2xl border-2 border-dashed border-[#3B2054]/30 bg-[#FAF9FC] p-5 text-center"
                        onDragOver={(event: DragEvent<HTMLDivElement>) => event.preventDefault()}
                        onDrop={(event: DragEvent<HTMLDivElement>) => {
                          event.preventDefault();
                          void addPhotos(event.dataTransfer.files);
                        }}
                      >
                        <p className="font-bold">Arraste e solte suas fotos aqui</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          Arraste, cole com Ctrl+V ou selecione várias fotos. As imagens são
                          redimensionadas para economizar espaço; você pode adicionar seis ou mais,
                          definir a capa e arrastar para reordenar.
                        </p>
                        <p className="mt-2 text-xs font-bold">{photos.length} fotos selecionadas</p>
                        <label className="mt-4 inline-flex min-h-12 cursor-pointer items-center justify-center rounded-xl bg-[#3B2054] px-6 py-3 font-bold text-white transition hover:bg-[#3B2054]/90">
                          <Plus className="mr-2 size-5" />
                          + Adicionar fotos
                          <input
                            className="sr-only"
                            type="file"
                            accept="image/*"
                            multiple
                            onChange={(event) => {
                              if (event.currentTarget.files?.length)
                                void addPhotos(event.currentTarget.files);
                              event.currentTarget.value = "";
                            }}
                          />
                        </label>
                      </div>
                      {photoError && (
                        <p
                          role="alert"
                          className="mt-2 rounded-xl border border-destructive/40 bg-destructive/10 p-3 text-sm font-semibold text-destructive"
                        >
                          {photoError}
                        </p>
                      )}
                      {photos.length > 0 && (
                        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                          {photos.map((photo, index) => (
                            <div
                              key={`${photo.slice(0, 80)}-${index}`}
                              className="overflow-hidden rounded-xl border bg-background p-2"
                              draggable
                              onDragStart={() => {
                                draggedPhoto.current = index;
                              }}
                              onDragOver={(event) => event.preventDefault()}
                              onDrop={(event) => {
                                event.preventDefault();
                                if (draggedPhoto.current !== null) {
                                  reorderPhotos(draggedPhoto.current, index);
                                  draggedPhoto.current = null;
                                }
                              }}
                            >
                              <img
                                src={mediaSource(photo)}
                                alt={`Foto ${index + 1} de ${form.name || "produto"}`}
                                className="aspect-square w-full rounded-lg object-cover"
                                onError={applyMediaFallback}
                              />
                              <div className="mt-2 flex items-center justify-between gap-1">
                                <Button
                                  type="button"
                                  variant={index === 0 ? "default" : "outline"}
                                  size="sm"
                                  onClick={() => reorderPhotos(index, 0)}
                                >
                                  <Star />
                                  {index === 0 ? "Capa" : "Definir como capa"}
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  disabled={index === 0}
                                  aria-label={`Mover foto ${index + 1} para a esquerda`}
                                  onClick={() => reorderPhotos(index, index - 1)}
                                >
                                  <ChevronLeft />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  disabled={index === photos.length - 1}
                                  aria-label={`Mover foto ${index + 1} para a direita`}
                                  onClick={() => reorderPhotos(index, index + 1)}
                                >
                                  <ChevronRight />
                                </Button>
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="icon-sm"
                                  aria-label={`Excluir foto ${index + 1}`}
                                  title="Excluir foto"
                                  onClick={() => removePhoto(index)}
                                >
                                  <Trash2 />
                                </Button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </Field>
                  </div>
                </section>
                <section
                  id="envio"
                  className="scroll-mt-16 rounded-2xl border border-[#C69FD5]/30 bg-white/45 p-4"
                >
                  <h3 className="mb-4 font-bold">Embalagem e envio</h3>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <AreaField
                      label="Embalagem"
                      hint="Informe tipo, tamanho, itens inclusos e quando é para presente."
                      value={form.packagingNotes}
                      onChange={(e) => setForm({ ...form, packagingNotes: e.target.value })}
                    />
                    <AreaField
                      label="Envio"
                      hint="Frete cobrado à parte; informe prazo, embalagem e condições."
                      value={form.shippingNotes}
                      onChange={(e) => setForm({ ...form, shippingNotes: e.target.value })}
                    />
                  </div>
                </section>
                <section
                  id="producao"
                  className="scroll-mt-16 rounded-2xl border border-[#C69FD5]/30 bg-white/45 p-4"
                >
                  <h3 className="mb-4 font-bold">Produção e personalização</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <TextField
                      label="Material / filamento"
                      value={form.material}
                      onChange={(e) => setForm({ ...form, material: e.target.value })}
                    />
                    <TextField
                      label="Cor"
                      value={form.color}
                      onChange={(e) => setForm({ ...form, color: e.target.value })}
                    />
                    <NumberField
                      label="Filamento (g)"
                      value={form.filamentGrams}
                      onChange={(e) => setForm({ ...form, filamentGrams: e.target.value })}
                    />
                    <NumberField
                      label="Tempo de impressão (min)"
                      value={form.printMinutes}
                      onChange={(e) => setForm({ ...form, printMinutes: e.target.value })}
                    />
                    <NumberField
                      label="Quantidade de peças"
                      value={form.pieceCount}
                      onChange={(e) => setForm({ ...form, pieceCount: e.target.value })}
                    />
                    <NumberField
                      label="Trabalho manual (min)"
                      value={form.manualMinutes}
                      onChange={(e) => setForm({ ...form, manualMinutes: e.target.value })}
                    />
                    <TextField
                      className="sm:col-span-3"
                      label="Componentes comprados"
                      value={form.componentNotes}
                      onChange={(e) => setForm({ ...form, componentNotes: e.target.value })}
                    />
                    <AreaField
                      label="Variações (uma por linha)"
                      value={form.variations}
                      onChange={(e) => setForm({ ...form, variations: e.target.value })}
                    />
                    <AreaField
                      label="Campos de personalização"
                      value={form.personalizationFields}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          personalizationFields: e.target.value,
                        })
                      }
                    />
                    <AreaField
                      label="Conteúdo do kit (um por linha)"
                      value={form.kitContents}
                      onChange={(e) => setForm({ ...form, kitContents: e.target.value })}
                    />
                  </div>
                </section>
                <section className="rounded-2xl border border-[#C69FD5]/30 bg-white/45 p-4">
                  <h3 className="mb-4 font-bold">Custos e estoque</h3>
                  <div className="grid gap-4 sm:grid-cols-3">
                    <NumberField
                      label="Custo de material (R$)"
                      value={form.materialCost}
                      onChange={(e) => setForm({ ...form, materialCost: e.target.value })}
                    />
                    <NumberField
                      label="Acabamento (R$)"
                      value={form.finishingCost}
                      onChange={(e) => setForm({ ...form, finishingCost: e.target.value })}
                    />
                    <NumberField
                      label="Embalagem (R$)"
                      value={form.packagingCost}
                      onChange={(e) => setForm({ ...form, packagingCost: e.target.value })}
                    />
                    <NumberField
                      label="Outros custos (R$)"
                      value={form.otherCost}
                      onChange={(e) => setForm({ ...form, otherCost: e.target.value })}
                    />
                    <NumberField
                      label="Custo medido (R$)"
                      value={form.measuredCost}
                      onChange={(e) => setForm({ ...form, measuredCost: e.target.value })}
                    />
                    <NumberField
                      label="Estoque disponível"
                      hint="Informe uma quantidade positiva para habilitar a compra na loja."
                      min="0"
                      value={form.stockQuantity}
                      onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                    />
                  </div>
                  <div className="mt-4 grid gap-3 sm:grid-cols-3">
                    <div className="rounded-xl bg-muted p-3 text-sm">
                      Custo medido
                      <br />
                      <strong>{formatMoney(nullableNumber(form.measuredCost))}</strong>
                    </div>
                    <div className="rounded-xl bg-muted p-3 text-sm">
                      Preço de venda
                      <br />
                      <strong>{formatMoney(nullableNumber(form.salePrice))}</strong>
                    </div>
                  </div>
                </section>
                <section className="grid gap-4 rounded-2xl border border-[#C69FD5]/30 bg-white/45 p-4 sm:grid-cols-2">
                  <h3 className="font-bold sm:col-span-2">Medidas e prazo</h3>
                  <NumberField
                    label="Largura (cm)"
                    value={form.width}
                    onChange={(e) => setForm({ ...form, width: e.target.value })}
                  />
                  <NumberField
                    label="Altura (cm)"
                    value={form.height}
                    onChange={(e) => setForm({ ...form, height: e.target.value })}
                  />
                  <NumberField
                    label="Profundidade (cm)"
                    value={form.depth}
                    onChange={(e) => setForm({ ...form, depth: e.target.value })}
                  />
                  <TextField
                    label="Prazo de produção"
                    value={form.productionTime}
                    onChange={(e) => setForm({ ...form, productionTime: e.target.value })}
                  />
                  <AreaField
                    label="Limites de uso"
                    value={form.usageLimits}
                    onChange={(e) => setForm({ ...form, usageLimits: e.target.value })}
                  />
                  <AreaField
                    label="Segurança e observações"
                    value={form.safetyNotes}
                    onChange={(e) => setForm({ ...form, safetyNotes: e.target.value })}
                  />
                  <AreaField
                    className="sm:col-span-2"
                    label="Testes pendentes"
                    value={form.pendingTests}
                    onChange={(e) => setForm({ ...form, pendingTests: e.target.value })}
                  />
                </section>
                <FormError message={error} />
              </fieldset>
              <div className="sticky bottom-0 flex justify-end gap-2 border-t border-[#C69FD5]/30 bg-white/95 px-5 py-4 backdrop-blur sm:px-8">
                <Button type="button" variant="outline" onClick={closeEditor}>
                  Cancelar
                </Button>
                <Button type="submit" disabled={save.isPending}>
                  {save.isPending ? "Salvando…" : "Salvar mudanças"}
                </Button>
              </div>
            </form>
          </div>
        </section>
      )}
      <Dialog open={pdfDialogOpen} onOpenChange={setPdfDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Exportar catálogo em PDF</DialogTitle>
            <DialogDescription>
              Escolha um ou mais meses para criar uma página de catálogo por competência.
            </DialogDescription>
          </DialogHeader>
          <MonthPicker selectedMonths={pdfMonths} onChange={setPdfMonths} />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setPdfDialogOpen(false)}>
              Cancelar
            </Button>
            <Button
              disabled={pdfMonths.length === 0}
              onClick={() => {
                setPdfDialogOpen(false);
                exportCatalogPdf();
              }}
            >
              <Download />
              Gerar PDF
            </Button>
          </div>
        </DialogContent>
      </Dialog>
      <div className="mt-8">
        <ReferenceLibrary />
      </div>
      </div>
      {collection === "Empreendedores" && (
        <EntrepreneursPage
          catalogProducts={syncedProducts}
          catalogLoading={catalogLoading}
          catalogError={catalogError}
        />
      )}
    </>
  );
}
