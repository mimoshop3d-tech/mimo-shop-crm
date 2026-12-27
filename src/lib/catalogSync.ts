import type { Product } from "@/lib/business";
import { requireCatalogSupabaseConfig, supabase } from "@/lib/supabase";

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

export async function listCatalogProducts(): Promise<PublicCatalogProduct[]> {
  requireCatalogSupabaseConfig();
  const { data, error } = await supabase
    .from("products")
    .select(
      "id,name,description,collection,category,kind,status,image_url,photo_urls,material,dimensions,sale_price,is_b2b,updated_at",
    )
    .eq("status", "published")
    .order("updated_at", { ascending: false });

  if (error)
    throw new Error(`Não foi possível carregar o catálogo: ${error.message}`);
  return data.map((product) => ({
    ...product,
    photo_urls: Array.isArray(product.photo_urls)
      ? product.photo_urls.filter(
          (image): image is string => typeof image === "string",
        )
      : [],
  }));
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
    .from("product-images")
    .upload(path, file, {
      cacheControl: "3600",
      contentType: file.type,
      upsert: false,
    });

  if (error)
    throw new Error(`Não foi possível enviar a imagem: ${error.message}`);
  return supabase.storage.from("product-images").getPublicUrl(path).data
    .publicUrl;
}

export async function upsertCatalogProduct(product: Product): Promise<Product> {
  requireCatalogSupabaseConfig();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError)
    throw new Error(
      `Não foi possível validar o acesso ao catálogo: ${userError.message}`,
    );
  if (!user)
    throw new Error("Entre na sua conta para salvar produtos no catálogo.");

  const images = product.images ?? [
    ...(product.image_url ? [product.image_url] : []),
    ...(product.photo_urls ?? []),
  ];
  const id = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i.test(product.id)
    ? product.id
    : crypto.randomUUID();
  const { data, error } = await supabase
    .from("products")
    .upsert(
      {
        id,
        user_id: user.id,
        template_id: product.template_id,
        name: product.name,
        description: product.description,
        collection: product.collection,
        category: product.category,
        kind: product.kind,
        status: product.status,
        product_type: product.product_type,
        image_url: images[0] ?? null,
        photo_urls: images.slice(1),
        material: product.material,
        color: product.color,
        filament_grams: product.filament_grams,
        print_minutes: product.print_minutes,
        piece_count: product.piece_count,
        manual_minutes: product.manual_minutes,
        component_notes: product.component_notes,
        material_cost: product.material_cost,
        finishing_cost: product.finishing_cost,
        packaging_cost: product.packaging_cost,
        other_cost: product.other_cost,
        measured_cost: product.measured_cost,
        sale_price: product.sale_price,
        individual_price: product.individual_price,
        variations: product.variations,
        personalization_fields: product.personalization_fields,
        dimensions: product.dimensions,
        production_time: product.production_time,
        usage_limits: product.usage_limits,
        safety_notes: product.safety_notes,
        pending_tests: product.pending_tests,
        kit_contents: product.kit_contents,
        is_b2b: product.is_b2b,
      },
      { onConflict: "id" },
    )
    .select("id")
    .single();

  if (error)
    throw new Error(
      `Não foi possível salvar o produto no catálogo: ${error.message}`,
    );
  return {
    ...product,
    id: data.id,
    image_url: images[0] ?? null,
    photo_urls: images.slice(1),
    images,
  };
}
