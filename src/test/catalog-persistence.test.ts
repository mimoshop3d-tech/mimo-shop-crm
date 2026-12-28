import { beforeEach, describe, expect, it, vi } from "vitest";
import { readPanelData } from "@/lib/local-panel";

const mocks = vi.hoisted(() => ({
  catalogUpsert: vi.fn(),
  catalogRows: [] as Record<string, unknown>[],
  layoutUpsert: vi.fn(),
  storageUpload: vi.fn(),
  getPublicUrl: vi.fn(),
}));

vi.mock("@/lib/supabase", () => ({
  catalogImagePublicUrlPrefix: () =>
    "https://supabase.example/storage/v1/object/public/mimo-catalog/",
  requireCatalogSupabaseConfig: vi.fn(),
  supabase: {
    from: (table: string) =>
      table === "catalog_items"
        ? {
            upsert: async (...args: unknown[]) => {
              const result = await mocks.catalogUpsert(...args);
              if (!result.error) {
                mocks.catalogRows = args[0] as Record<string, unknown>[];
              }
              return result;
            },
            select: () => {
              const query = {
                order: (column: string) => {
                  if (column === "sort_order") return query;
                  return Promise.resolve({
                    data: mocks.catalogRows,
                    error: null,
                  });
                },
              };
              return query;
            },
          }
        : {
            upsert: (...args: unknown[]) => {
              mocks.layoutUpsert(...args);
              return Promise.resolve({ error: null });
            },
          },
    storage: {
      from: (bucket: string) => ({
        upload: (...args: unknown[]) => {
          mocks.storageUpload(bucket, ...args);
          return Promise.resolve({ error: null });
        },
        getPublicUrl: (path: string) => {
          mocks.getPublicUrl(bucket, path);
          return {
            data: {
              publicUrl: `https://supabase.example/storage/v1/object/public/mimo-catalog/${path}`,
            },
          };
        },
      }),
    },
  },
}));

describe("persistência direta do catálogo", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.catalogRows = [];
    mocks.catalogUpsert.mockResolvedValue({ error: null });
  });

  it("salva os campos do catálogo, as imagens e os destaques do layout", async () => {
    const { saveCatalogLayout, upsertCatalogProduct } =
      await import("@/lib/catalogSync");
    const source = readPanelData().products[0]!;
    const product = {
      ...source,
      id: "1a6e9a37-27af-454f-a840-a92c3924a694",
      category: "Pet",
      description: "Descrição do produto",
      home_slot: "home",
      sort_order: 4,
      images: [
        "https://supabase.example/storage/v1/object/public/mimo-catalog/cover.jpg",
        "https://supabase.example/storage/v1/object/public/mimo-catalog/detail.jpg",
      ],
      kind: "kit",
      name: "Kit de teste",
      sale_price: 49.9,
      status: "published",
    };

    await upsertCatalogProduct(product);
    await saveCatalogLayout({
      collections: ["Pet", "Escolar"],
      homeHighlights: [product.id],
    });

    expect(mocks.catalogUpsert).toHaveBeenCalledWith(
      [
        {
          id: product.id,
          name: "Kit de teste",
          description: "Descrição do produto",
          collection: "Pet",
          item_type: "kit",
          status: "published",
          is_active: true,
          price: 49.9,
          home_slot: "home",
          sort_order: 4,
          images: product.images,
          updated_at: expect.any(String),
        },
      ],
      { onConflict: "id" },
    );
    expect(mocks.catalogRows[0]).toMatchObject({
      images: product.images,
      is_active: true,
      sort_order: 4,
    });
    expect(mocks.layoutUpsert).toHaveBeenCalledWith(
      {
        id: "default",
        collections: ["Pet", "Escolar"],
        home_highlights: [product.id],
        updated_at: expect.any(String),
      },
      { onConflict: "id" },
    );
  });

  it("envia o lote em uma gravação e retorna os itens da leitura de confirmação", async () => {
    const { saveCatalogProducts } = await import("@/lib/catalogSync");
    const [first, second] = readPanelData().products;
    if (!first || !second) throw new Error("Produtos de teste indisponíveis.");
    const products = [
      {
        ...first,
        id: "1a6e9a37-27af-454f-a840-a92c3924a694",
        images: [],
        status: "published",
      },
      {
        ...second,
        id: "2b7f0b48-38bf-4650-b951-b03a3b5d5b05",
        images: [],
        status: "paused",
      },
    ];

    const saved = await saveCatalogProducts(products);

    expect(mocks.catalogUpsert).toHaveBeenCalledTimes(1);
    expect(mocks.catalogUpsert.mock.calls[0]?.[0]).toHaveLength(2);
    expect(mocks.catalogRows.map((row) => row["sort_order"])).toEqual([0, 1]);
    expect(mocks.catalogRows.map((row) => row["is_active"])).toEqual([
      true,
      false,
    ]);
    expect(saved.map((product) => product.id)).toEqual(
      products.map((product) => product.id),
    );
  });

  it("informa qual coluna está ausente no schema ao falhar a gravação", async () => {
    const { upsertCatalogProduct } = await import("@/lib/catalogSync");
    const product = { ...readPanelData().products[0]!, images: [] };
    mocks.catalogUpsert.mockResolvedValueOnce({
      error: {
        message:
          "Could not find the 'is_active' column of 'catalog_items' in the schema cache",
      },
    });

    await expect(upsertCatalogProduct(product)).rejects.toThrow(
      'a coluna "is_active" não existe na tabela catalog_items',
    );
  });

  it("envia imagens ao bucket público mimo-catalog e retorna a URL pública", async () => {
    const { uploadProductImage, upsertCatalogProduct } =
      await import("@/lib/catalogSync");
    const url = await uploadProductImage(
      new File(["image"], "produto.png", { type: "image/png" }),
    );

    expect(mocks.storageUpload).toHaveBeenCalledWith(
      "mimo-catalog",
      expect.stringMatching(/\.png$/),
      expect.any(File),
      expect.objectContaining({ contentType: "image/png" }),
    );
    expect(mocks.getPublicUrl).toHaveBeenCalledWith(
      "mimo-catalog",
      expect.stringMatching(/\.png$/),
    );
    expect(url).toMatch(
      /^https:\/\/supabase\.example\/storage\/v1\/object\/public\/mimo-catalog\//,
    );
    const source = readPanelData().products[0]!;
    await upsertCatalogProduct({
      ...source,
      id: "3c8a1c59-49c0-4761-a062-c14b4c6e6c16",
      images: [url],
    });
    expect(mocks.catalogRows[0]).toMatchObject({ images: [url] });
  });
});
