import type { Product } from "@/lib/business";
import type { Database } from "@/integrations/supabase/types";
import {
  catalogImagePublicUrlPrefix,
  requireCatalogSupabaseConfig,
  supabase,
} from "@/lib/supabase";

export const CATALOG_UPDATED_EVENT = "mimo:catalog-updated";
export const CATALOG_SYNC_ERROR_EVENT = "mimo:catalog-sync-error";
export const CATALOG_SYNC_SUCCESS_EVENT = "mimo:catalog-sync-success";

export function notifyCatalogUpdated() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CATALOG_UPDATED_EVENT));
  }
}

function notifyCatalogSyncError(error: unknown) {
  if (typeof window !== "undefined") {
    const message =
      error instanceof Error
        ? error.message
        : "Não foi possível sincronizar o catálogo.";
    window.dispatchEvent(
      new CustomEvent(CATALOG_SYNC_ERROR_EVENT, { detail: { message } }),
    );
  }
}

export type PublicCatalogProduct = Pick<
  Product,
  | "id"
  | "name"
  | "description"
  | "collection"
  | "category"
  | "kind"
  | "status"
  | "image_url"
  | "photo_urls"
  | "material"
  | "dimensions"
  | "sale_price"
  | "is_b2b"
>;

export type CatalogLayout = {
  collections: string[];
  homeHighlights: string[];
};

const defaultCatalogCollections = [
  "Escolar",
  "Pet",
  "Avulsos",
  "Empreendedores",
];

function imageList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((image): image is string => typeof image === "string")
    : [];
}

function stringArray(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

function normalizedLabel(value: unknown) {
  return typeof value === "string"
    ? value
        .normalize("NFD")
        .replace(/\p{Diacritic}/gu, "")
        .toLocaleLowerCase("pt-BR")
        .replace(/[^a-z0-9]+/g, " ")
        .trim()
    : "";
}

function canonicalCategory(value: unknown) {
  const label = normalizedLabel(value);
  if (/\b(pet|pets)\b/.test(label)) return "Pet";
  if (label.includes("escolar") || label.includes("volta as aulas"))
    return "Escolar";
  if (label.includes("avulso") || label.includes("mimo avulso"))
    return "Avulsos";
  if (
    label.includes("empreendedor") ||
    label.includes("empresa") ||
    label.includes("b2b")
  ) {
    return "Empreendedores";
  }
  if (/\bkits?\b/.test(label)) return "Kits";
  return undefined;
}

function isTrue(value: unknown) {
  return (
    value === true ||
    value === 1 ||
    (typeof value === "string" &&
      ["true", "1", "sim", "yes"].includes(normalizedLabel(value)))
  );
}

function isKitLabel(value: unknown) {
  return /\bkits?\b/.test(normalizedLabel(value));
}

export function catalogCollectionIdentity(value: string) {
  return canonicalCategory(value) ?? normalizedLabel(value);
}

type CatalogItemRow = Database["public"]["Tables"]["catalog_items"]["Row"] & {
  category?: unknown;
  is_kit?: unknown;
  is_b2b?: unknown;
};

function fromCatalogItem(item: CatalogItemRow): Product {
  const images = imageList(item.images);
  const categoryHints = [item.category, item.collection];
  const matchedCategories = categoryHints.map(canonicalCategory);
  const category =
    matchedCategories.find((value) => value && value !== "Kits") ??
    (matchedCategories.includes("Kits") || isTrue(item.is_kit)
      ? "Kits"
      : undefined) ??
    (typeof item.category === "string" && item.category.trim()
      ? item.category.trim()
      : item.collection);
  const collection =
    category === "Pet"
      ? "PETS"
      : category === "Escolar"
        ? "VOLTA ÀS AULAS"
        : category;
  const itemType = normalizedLabel(item.item_type);
  const isKit =
    isTrue(item.is_kit) ||
    itemType.includes("kit") ||
    categoryHints.some(isKitLabel);
  return {
    id: item.id,
    user_id: "",
    template_id: null,
    name: item.name,
    description: item.description,
    collection,
    category,
    kind: isKit ? "kit" : item.item_type,
    status: item.status,
    product_type: "printed_3d",
    image_url: images[0] ?? null,
    photo_urls: images.slice(1),
    images,
    home_slot: item.home_slot,
    material: null,
    color: null,
    filament_grams: null,
    print_minutes: null,
    piece_count: null,
    manual_minutes: null,
    component_notes: null,
    material_cost: null,
    finishing_cost: null,
    packaging_cost: null,
    other_cost: null,
    measured_cost: null,
    sale_price: item.price,
    individual_price: null,
    is_active: item.is_active,
    sort_order: item.sort_order,
    variations: [],
    personalization_fields: [],
    dimensions: null,
    production_time: null,
    usage_limits: null,
    safety_notes: null,
    pending_tests: null,
    kit_contents: [],
    is_b2b: isTrue(item.is_b2b) || category === "Empreendedores",
    created_at: item.updated_at,
    updated_at: item.updated_at,
  };
}

async function readCatalogItems() {
  const { data, error } = await supabase
    .from("catalog_items")
    .select("*")
    .order("sort_order", { ascending: true })
    .order("updated_at", { ascending: false });
  if (error) {
    throw catalogOperationError(error, "carregar o catálogo");
  }
  return data;
}

function catalogOperationError(error: unknown, operation: string): Error {
  const details =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : "Erro desconhecido.";
  const missingColumn =
    details.match(/Could not find the ['"]([^'"]+)['"] column/i)?.[1] ??
    details.match(
      /column\s+(?:["']?[\w]+["']?\.)?["']?([a-zA-Z_][\w]*)["']?\s+(?:of relation|does not exist)/i,
    )?.[1];
  if (missingColumn) {
    return new Error(
      `Não foi possível ${operation}: a coluna "${missingColumn}" não existe na tabela catalog_items. Atualize o schema do Supabase. Detalhe: ${details}`,
    );
  }
  return new Error(`Não foi possível ${operation}: ${details}`);
}

export function listCatalogProducts(options: {
  includeUnpublished: true;
}): Promise<Product[]>;
export function listCatalogProducts(options?: {
  includeUnpublished?: false;
}): Promise<PublicCatalogProduct[]>;
export async function listCatalogProducts({
  includeUnpublished = false,
}: {
  includeUnpublished?: boolean;
} = {}): Promise<Product[] | PublicCatalogProduct[]> {
  requireCatalogSupabaseConfig();
  const items = await readCatalogItems();
  const products = items
    .filter(
      (item) =>
        includeUnpublished ||
        (item.status === "published" && item.is_active !== false),
    )
    .map(fromCatalogItem);
  return products;
}

function sameStringArray(left: string[], right: string[]) {
  return (
    left.length === right.length &&
    left.every((value, index) => value === right[index])
  );
}

function mergeCatalogLayout(
  layout: CatalogLayout | null,
  products: Product[],
): CatalogLayout {
  const collections = [...(layout?.collections ?? defaultCatalogCollections)];
  const identities = new Set(collections.map(catalogCollectionIdentity));
  for (const product of products) {
    const category = product.category.trim();
    const identity = catalogCollectionIdentity(category);
    if (category && !identities.has(identity)) {
      collections.push(category);
      identities.add(identity);
    }
  }

  const homeHighlights = [...(layout?.homeHighlights ?? [])];
  const highlights = new Set(homeHighlights);
  for (const product of products) {
    if (product.home_slot && !highlights.has(product.id)) {
      homeHighlights.push(product.id);
      highlights.add(product.id);
    }
  }
  return { collections, homeHighlights };
}

export async function uploadProductImage(file: File): Promise<string> {
  requireCatalogSupabaseConfig();
  if (!file.type.startsWith("image/")) {
    throw new Error("O arquivo enviado precisa ser uma imagem.");
  }

  const extension =
    file.name
      .split(".")
      .pop()
      ?.replace(/[^a-zA-Z0-9]/g, "") || "img";
  const path = `${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("mimo-catalog")
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (error)
    throw new Error(`Não foi possível enviar a imagem: ${error.message}`);
  return supabase.storage.from("mimo-catalog").getPublicUrl(path).data
    .publicUrl;
}

export async function ensureCatalogImageUrl(image: string): Promise<string> {
  requireCatalogSupabaseConfig();
  const publicUrlPrefix = catalogImagePublicUrlPrefix();
  if (publicUrlPrefix && image.startsWith(publicUrlPrefix)) return image;

  let response: Response;
  try {
    response = await fetch(image);
  } catch (error) {
    const detail = error instanceof Error ? ` ${error.message}` : "";
    throw new Error(
      `Não foi possível acessar a imagem para enviá-la ao bucket mimo-catalog.${detail}`,
    );
  }
  if (!response.ok) {
    throw new Error(
      `Não foi possível carregar a imagem para enviá-la ao bucket mimo-catalog (HTTP ${response.status}).`,
    );
  }
  const file = await response.blob();
  if (!file.type.startsWith("image/")) {
    throw new Error("O arquivo selecionado não contém uma imagem válida.");
  }
  const extension =
    file.type
      .split("/")[1]
      ?.split("+")[0]
      ?.replace(/[^a-zA-Z0-9]/g, "") || "img";
  return uploadProductImage(
    new File([file], `catalog-${crypto.randomUUID()}.${extension}`, {
      type: file.type,
    }),
  );
}

function catalogItemId(id: string) {
  return /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(id)
    ? id
    : crypto.randomUUID();
}

export async function saveCatalogProducts(
  products: Product[],
): Promise<Product[]> {
  requireCatalogSupabaseConfig();
  try {
    const now = new Date().toISOString();
    const payload = await Promise.all(
      products.map(async (product, index) => {
        const sourceImages = product.images ?? [
          ...(product.image_url ? [product.image_url] : []),
          ...(product.photo_urls ?? []),
        ];
        const images = await Promise.all(
          sourceImages.map((image) => ensureCatalogImageUrl(image)),
        );
        return {
          id: catalogItemId(product.id),
          name: product.name,
          description: product.description,
          collection: product.category,
          item_type: product.kind,
          status: product.status,
          is_active: product.status === "published",
          price: product.sale_price,
          home_slot: product.home_slot ?? null,
          sort_order: product.sort_order ?? index,
          images,
          is_kit: product.kind === "kit",
          updated_at: now,
        };
      }),
    );
    if (payload.length > 0) {
      let { error } = await supabase
        .from("catalog_items")
        .upsert(payload, { onConflict: "id" });
      if (error && isMissingColumn(error, "is_kit")) {
        const legacyPayload = payload.map(
          ({ is_kit: _isKit, ...item }) => item,
        );
        ({ error } = await supabase
          .from("catalog_items")
          .upsert(legacyPayload, { onConflict: "id" }));
      }
      if (error) throw catalogOperationError(error, "salvar o catálogo");
    }

    const reloaded = await listCatalogProducts({ includeUnpublished: true });
    const savedById = new Map(reloaded.map((product) => [product.id, product]));
    const missingIds = payload
      .filter((item) => !savedById.has(item.id))
      .map((item) => item.id);
    if (missingIds.length > 0) {
      throw new Error(
        `O Supabase aceitou a gravação, mas ${missingIds.length} item(ns) não apareceram na lista recarregada. Verifique as políticas de acesso e tente novamente.`,
      );
    }

    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent(CATALOG_SYNC_SUCCESS_EVENT));
    }
    notifyCatalogUpdated();
    const confirmedProducts: Product[] = [];
    for (const item of payload) {
      const savedProduct = savedById.get(item.id);
      if (!savedProduct) {
        throw new Error(
          `O item "${item.id}" não apareceu na lista recarregada do Supabase.`,
        );
      }
      confirmedProducts.push(savedProduct);
    }
    return confirmedProducts;
  } catch (error) {
    notifyCatalogSyncError(error);
    throw error;
  }
}

export async function upsertCatalogProduct(product: Product): Promise<Product> {
  const [savedProduct] = await saveCatalogProducts([product]);
  if (!savedProduct)
    throw new Error("O produto não foi retornado após a gravação.");
  return savedProduct;
}

export async function loadCatalogLayout(
  products: Product[] = [],
): Promise<CatalogLayout> {
  requireCatalogSupabaseConfig();
  const { data, error } = await supabase
    .from("site_layout")
    .select("collections,home_highlights")
    .eq("id", "default")
    .maybeSingle();
  let currentLayout: CatalogLayout | null;
  if (error && isMissingColumn(error, "collections")) {
    const fallback = await supabase
      .from("site_layout")
      .select("home_highlights")
      .eq("id", "default")
      .maybeSingle();
    if (fallback.error) {
      const message = `Não foi possível carregar as configurações do layout: ${fallback.error.message}`;
      notifyCatalogSyncError(new Error(message));
      throw new Error(message);
    }
    currentLayout = fallback.data
      ? {
          collections: [],
          homeHighlights: stringArray(fallback.data.home_highlights),
        }
      : null;
  } else if (error) {
    const message = `Não foi possível carregar as configurações do layout: ${error.message}`;
    notifyCatalogSyncError(new Error(message));
    throw new Error(message);
  } else {
    currentLayout = data
      ? {
          collections: stringArray(data.collections),
          homeHighlights: stringArray(data.home_highlights),
        }
      : null;
  }
  const nextLayout = mergeCatalogLayout(currentLayout, products);
  if (
    !currentLayout ||
    !sameStringArray(currentLayout.collections, nextLayout.collections) ||
    !sameStringArray(currentLayout.homeHighlights, nextLayout.homeHighlights)
  ) {
    await saveCatalogLayout(nextLayout);
  }
  return nextLayout;
}

export async function saveCatalogLayout(layout: CatalogLayout): Promise<void> {
  requireCatalogSupabaseConfig();
  const payload = {
    id: "default",
    collections: layout.collections,
    home_highlights: layout.homeHighlights,
    updated_at: new Date().toISOString(),
  };
  let { error } = await supabase
    .from("site_layout")
    .upsert(payload, { onConflict: "id" });
  if (error && isMissingColumn(error, "collections")) {
    ({ error } = await supabase
      .from("site_layout")
      .upsert(
        {
          id: "default",
          home_highlights: layout.homeHighlights,
          updated_at: payload.updated_at,
        },
        { onConflict: "id" },
      ));
  }
  if (error) {
    const message = `Não foi possível salvar as configurações do layout: ${error.message}`;
    notifyCatalogSyncError(new Error(message));
    throw new Error(message);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CATALOG_SYNC_SUCCESS_EVENT));
  }
}

function isMissingColumn(error: unknown, column: string) {
  const message =
    error && typeof error === "object" && "message" in error
      ? String(error.message)
      : "";
  return (
    new RegExp(`Could not find the ['"]${column}['"] column`, "i").test(
      message,
    ) ||
    new RegExp(`column\\s+(?:["']?[\\w]+["']?\\.)?["']?${column}["']?\\s+(?:of relation|does not exist)`, "i").test(
      message,
    )
  );
}

export async function syncCatalogProduct(product: Product): Promise<Product> {
  return upsertCatalogProduct(product);
}
