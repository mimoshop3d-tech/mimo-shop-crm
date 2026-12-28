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

function fromCatalogItem(
  item: Database["public"]["Tables"]["catalog_items"]["Row"],
): Product {
  const images = imageList(item.images);
  const collection =
    item.collection === "Pets" || item.collection === "Pet"
      ? "PETS"
      : item.collection === "Escolar" || item.collection === "Volta às aulas"
        ? "VOLTA ÀS AULAS"
        : item.collection;
  return {
    id: item.id,
    user_id: "",
    template_id: null,
    name: item.name,
    description: item.description,
    collection,
    category: item.collection,
    kind: item.item_type,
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
    is_b2b: false,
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
          updated_at: now,
        };
      }),
    );
    if (payload.length > 0) {
      const { error } = await supabase
        .from("catalog_items")
        .upsert(payload, { onConflict: "id" });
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

export async function loadCatalogLayout(): Promise<CatalogLayout | null> {
  requireCatalogSupabaseConfig();
  const { data, error } = await supabase
    .from("site_layout")
    .select("collections,home_highlights")
    .eq("id", "default")
    .maybeSingle();
  if (error) {
    const message = `Não foi possível carregar as configurações do layout: ${error.message}`;
    notifyCatalogSyncError(new Error(message));
    throw new Error(message);
  }
  if (!data) return null;
  return {
    collections: stringArray(data.collections),
    homeHighlights: stringArray(data.home_highlights),
  };
}

export async function saveCatalogLayout(layout: CatalogLayout): Promise<void> {
  requireCatalogSupabaseConfig();
  const { error } = await supabase.from("site_layout").upsert(
    {
      id: "default",
      collections: layout.collections,
      home_highlights: layout.homeHighlights,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "id" },
  );
  if (error) {
    const message = `Não foi possível salvar as configurações do layout: ${error.message}`;
    notifyCatalogSyncError(new Error(message));
    throw new Error(message);
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(CATALOG_SYNC_SUCCESS_EVENT));
  }
}

export async function syncCatalogProduct(product: Product): Promise<Product> {
  return upsertCatalogProduct(product);
}
