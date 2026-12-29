import { beforeEach, describe, expect, it, vi } from "vitest";
import { readPanelData } from "@/lib/local-panel";

const mocks = vi.hoisted(() => ({
  catalogUpsert: vi.fn(),
  catalogRows: [] as Record<string, unknown>[],
  layoutData: null as Record<string, unknown> | null,
  layoutCollectionsMissing: false,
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
            select: (columns?: string) => ({
              eq: () => ({
                maybeSingle: () =>
                  Promise.resolve(
                    mocks.layoutCollectionsMissing &&
                      columns?.split(",").includes("collections")
                      ? {
                          data: null,
                          error: {
                            message:
                              "Could not find the 'collections' column of 'site_layout' in the schema cache",
                          },
                        }
                      : { data: mocks.layoutData, error: null },
                  ),
              }),
            }),
            upsert: async (...args: unknown[]) => {
              mocks.layoutUpsert(...args);
              if (
                mocks.layoutCollectionsMissing &&
                "collections" in (args[0] as Record<string, unknown>)
              ) {
                return {
                  error: {
                    message:
                      "Could not find the 'collections' column of 'site_layout' in the schema cache",
                  },
                };
              }
              mocks.layoutData = args[0] as Record<string, unknown>;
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
    mocks.layoutData = null;
    mocks.layoutCollectionsMissing = false;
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
          is_kit: true,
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

  it("classifica itens por category, collection e is_kit sem depender de acentos ou caixa", async () => {
    const { listCatalogProducts } = await import("@/lib/catalogSync");
    const row = {
      description: "",
      home_slot: null,
      is_active: true,
      images: [],
      name: "Item de teste",
      price: null,
      sort_order: 0,
      status: "published",
      updated_at: "2026-12-28T00:00:00.000Z",
    };
    mocks.catalogRows = [
      {
        ...row,
        id: "pet",
        category: "Linha Pét",
        collection: "Pets",
        item_type: "product",
      },
      {
        ...row,
        id: "escolar",
        category: "Material Escolar",
        collection: "volta as aulas",
        item_type: "KIT",
      },
      {
        ...row,
        id: "avulso",
        category: "Mimos Avulsos",
        collection: "Avulsos",
        is_kit: true,
        item_type: "product",
      },
      {
        ...row,
        id: "empreendedor",
        category: "EMPREENDEDORES",
        collection: "Empresas",
        is_b2b: true,
        item_type: "product",
      },
      {
        ...row,
        id: "kit",
        collection: "Kits",
        item_type: "product",
      },
      {
        ...row,
        id: "pet-kit",
        category: "Kits",
        collection: "Linha Pet",
        item_type: "product",
      },
    ];

    const products = await listCatalogProducts({ includeUnpublished: true });
    expect(products).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: "pet",
          category: "Pet",
          collection: "PETS",
          kind: "product",
        }),
        expect.objectContaining({
          id: "escolar",
          category: "Escolar",
          collection: "VOLTA ÀS AULAS",
          kind: "kit",
        }),
        expect.objectContaining({
          id: "avulso",
          category: "Avulsos",
          kind: "kit",
        }),
        expect.objectContaining({
          id: "empreendedor",
          category: "Empreendedores",
          is_b2b: true,
        }),
        expect.objectContaining({
          id: "kit",
          category: "Kits",
          kind: "kit",
        }),
        expect.objectContaining({
          id: "pet-kit",
          category: "Pet",
          kind: "kit",
        }),
      ]),
    );
  });

  it("inclui categorias e destaques ausentes e persiste collections e home_highlights", async () => {
    const { loadCatalogLayout } = await import("@/lib/catalogSync");
    const products = readPanelData()
      .products.slice(0, 2)
      .map((product, index) => ({
        ...product,
        id: `product-${index}`,
        category: index === 0 ? "Kits" : "Linha Pet",
        home_slot: index === 0 ? "home" : null,
      }));
    mocks.layoutData = {
      collections: ["Escolar"],
      home_highlights: ["existing-highlight"],
    };

    const layout = await loadCatalogLayout(products);

    expect(layout).toEqual({
      collections: ["Escolar", "Kits", "Linha Pet"],
      homeHighlights: ["existing-highlight", "product-0"],
    });

    it("usa fallback sem collections quando a coluna ainda não existe em site_layout", async () => {
      const { loadCatalogLayout } = await import("@/lib/catalogSync");
      mocks.layoutCollectionsMissing = true;

      const layout = await loadCatalogLayout();

      expect(layout.collections).toEqual([
        "Escolar",
        "Pet",
        "Avulsos",
        "Empreendedores",
      ]);
      expect(mocks.layoutUpsert).toHaveBeenCalledTimes(2);
      expect(mocks.layoutUpsert.mock.calls[1]?.[0]).toMatchObject({
        id: "default",
        home_highlights: [],
      });
      expect(mocks.layoutUpsert.mock.calls[1]?.[0]).not.toHaveProperty(
        "collections",
      );
    });
    expect(mocks.layoutUpsert).toHaveBeenCalledWith(
      {
        id: "default",
        collections: ["Escolar", "Kits", "Linha Pet"],
        home_highlights: ["existing-highlight", "product-0"],
        updated_at: expect.any(String),
      },
      { onConflict: "id" },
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
