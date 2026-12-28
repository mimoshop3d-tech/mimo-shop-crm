import {
  defaultEntrepreneursContent,
  defaultPublicMenu,
  defaultStoreContacts,
  DEFAULT_CATALOG_TITLE,
  type AssetPlan,
  type EntrepreneursContent,
  type PanelData,
  type PublicMenuItem,
  type StoreContacts,
} from "./business";
import { initialKits } from "./initial-kits";
import { initialProducts } from "./initial-products";
import { productImages } from "./media";
import { requireIsabelaProfile } from "./local-session";

const STORAGE_KEY = "mimo3d-panel-local-v1";
const CHANGE_EVENT = "mimo3d-panel-change";

function id(prefix: string) {
  return `${prefix}-${crypto.randomUUID()}`;
}

function normalizedEmail(value: unknown) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function normalizedCpf(value: unknown) {
  return String(value ?? "").replace(/\D/g, "");
}

function seed(): PanelData {
  const now = new Date().toISOString();
  return {
    mimoCatalogVersion: 1,
    catalogTitle: DEFAULT_CATALOG_TITLE,
    catalogCollections: ["Escolar", "Pet", "Avulsos", "Empreendedores"],
    entrepreneursContent: defaultEntrepreneursContent,
    publicMenu: defaultPublicMenu,
    storeContacts: defaultStoreContacts,
    profile: {
      id: "local-isabella",
      display_name: "Isabela",
      avatar_url: null,
      preferences: {},
      created_at: now,
      updated_at: now,
    } as PanelData["profile"],
    settings: {
      id: "local-settings",
      user_id: "local-isabella",
      opening_balance: 0,
      created_at: now,
      updated_at: now,
    } as unknown as PanelData["settings"],
    storefront: {
      id: "local-storefront",
      user_id: "local-isabella",
      brand_name: "Mimo Shop",
      store_status: "draft",
      tagline: "",
      intro_text: "",
      production_time_text: "",
      shipping_text: "",
      care_text: "",
      exchange_policy_text: "",
      privacy_policy_text: "",
      created_at: now,
      updated_at: now,
    } as PanelData["storefront"],
    templates: [],
    products: [
      ...initialKits.map((kit, index) => ({
        id: kit.id,
        user_id: "local-isabella",
        template_id: null,
        name: kit.name,
        description: kit.description,
        collection: kit.collection,
        category: kit.collection === "PETS" ? "Pet" : "Escolar",
        kind: "kit",
        status: "published",
        is_b2b: false,
        product_type: "printed_3d",
        image_url: kit.imageUrl,
        photo_urls: [...(kit.photoUrls ?? [])],
        images: [kit.imageUrl, ...(kit.photoUrls ?? [])],
        stock_quantity: null,
        material: null,
        color: null,
        filament_grams: null,
        print_minutes: null,
        piece_count: null,
        manual_minutes: null,
        component_notes: kit.components.join("; "),
        material_cost: (kit.costEstimate.min + kit.costEstimate.max) / 2,
        finishing_cost: null,
        packaging_cost: null,
        other_cost: null,
        measured_cost: null,
        sale_price: kit.price,
        individual_price: null,
        variations: [],
        personalization_fields: kit.collection === "VOLTA ÀS AULAS" ? ["Primeiro nome"] : [],
        dimensions: null,
        production_time: null,
        usage_limits: null,
        safety_notes: "pending" in kit ? kit.pending : null,
        pending_tests: "pending" in kit ? kit.pending : null,
        estimated_cost_min: kit.costEstimate.min,
        estimated_cost_max: kit.costEstimate.max,
        cost_estimate: true,
        packaging_notes: "Embalagem para presente incluída.",
        shipping_notes: "Frete cobrado à parte.",
        kit_contents: [...kit.components],
        mimo_disclaimers: { customizable: true, illustrative: true },
        created_at: now,
        updated_at: now,
      })),
      ...initialProducts.map((product, index) => ({
        id: product.id,
        user_id: "local-isabella",
        template_id: null,
        name: product.name,
        description: product.description,
        collection: product.collection,
        category: "Avulsos",
        kind: "product",
        status: "published",
        is_b2b: false,
        product_type: "printed_3d",
        image_url: product.imageUrl,
        photo_urls: [...(product.photoUrls ?? [])],
        images: [product.imageUrl, ...(product.photoUrls ?? [])],
        stock_quantity: null,
        material: null,
        color: null,
        filament_grams: null,
        print_minutes: null,
        piece_count: null,
        manual_minutes: null,
        component_notes: product.components.join("; "),
        material_cost: (product.costEstimate.min + product.costEstimate.max) / 2,
        finishing_cost: null,
        packaging_cost: null,
        other_cost: null,
        measured_cost: null,
        sale_price: product.price,
        individual_price: null,
        variations: [],
        personalization_fields:
          product.collection === "PETS"
            ? ["Nome do pet", "Cores", "Acessórios/ferragens"]
            : product.id === "identificadores-lapis"
              ? ["Tamanho do kit", "Nome ou lista de nomes", "Cores"]
              : product.id === "chaveiro-nome-personalizavel"
                ? ["Nome", "Cores"]
                : ["Primeiro nome", "Cores"],
        dimensions: null,
        production_time: null,
        usage_limits: null,
        safety_notes: null,
        pending_tests: "pending" in product ? product.pending : null,
        estimated_cost_min: product.costEstimate.min,
        estimated_cost_max: product.costEstimate.max,
        cost_estimate: true,
        packaging_notes: "Conferir embalagem específica do item.",
        shipping_notes: "Frete cobrado à parte.",
        kit_contents: [],
        mimo_disclaimers: { customizable: true, illustrative: true },
        created_at: now,
        updated_at: now,
      })),
    ] as unknown as PanelData["products"],
    finances: [],
    inventory: [],
    movements: [],
    clients: [],
    orders: [],
    orderItems: [],
    goals: [],
    requests: [],
    assetPlans: [
      {
        id: "printer-plan",
        name: "Impressora 3D",
        kind: "printer",
        total_amount: 0,
        payments: [],
        created_at: now,
        updated_at: now,
      },
    ],
  };
}

function normalize(data: PanelData): PanelData {
  const fallback = seed();
  const products = Array.isArray(data["products"]) ? data["products"] : [];
  const needsCatalogSeed = (data.mimoCatalogVersion ?? 0) < 1;
  return {
    ...fallback,
    ...data,
    mimoCatalogVersion: 1,
    catalogTitle:
      typeof data.catalogTitle === "string"
        ? data.catalogTitle
        : (fallback.catalogTitle ?? DEFAULT_CATALOG_TITLE),
    catalogCollections: Array.isArray(data.catalogCollections)
      ? [
          ...new Set([
            ...(fallback.catalogCollections ?? []),
            ...data.catalogCollections.filter(
              (value): value is string => typeof value === "string" && !!value.trim(),
            ),
          ]),
        ]
      : [...(fallback.catalogCollections ?? [])],
    entrepreneursContent: data.entrepreneursContent ?? fallback.entrepreneursContent,
    publicMenu: Array.isArray(data.publicMenu) ? data.publicMenu : fallback.publicMenu,
    storeContacts: data.storeContacts ?? fallback.storeContacts,
    products: [
      ...products.map((product) => ({
        ...product,
        images: productImages(product),
      })),
      ...(needsCatalogSeed
        ? fallback.products.filter((product) => !products.some((saved) => saved.id === product.id))
        : []),
    ],
    assetPlans: Array.isArray(data["assetPlans"])
      ? data["assetPlans"]
      : (fallback.assetPlans ?? []),
  };
}

export function readPanelData(): PanelData {
  if (typeof window === "undefined") return seed();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw ? normalize(JSON.parse(raw) as PanelData) : seed();
  } catch {
    return seed();
  }
}

export function writePanelData(data: PanelData) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === "QuotaExceededError" || error.name === "NS_ERROR_DOM_QUOTA_REACHED")
    ) {
      throw new Error(
        "O armazenamento deste navegador está cheio. Reduza o tamanho ou a quantidade de fotos e tente novamente.",
      );
    }
    throw error;
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function isPanelDataBackup(value: unknown): value is PanelData {
  if (!value || typeof value !== "object") return false;
  const data = value as Record<string, unknown>;
  return ["products", "finances", "requests", "orders", "orderItems", "clients"].every((key) =>
    Array.isArray(data[key]),
  );
}

export function subscribePanelData(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  return () => {
    window.removeEventListener(CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
  };
}

export function updatePanelData(update: (data: PanelData) => PanelData) {
  writePanelData(update(readPanelData()));
}

export function resetLocalPanel() {
  requireIsabelaProfile();
  writePanelData(seed());
}

export const localPanelActions = {
  async saveCatalogCollections({ data }: { data: { collections: string[] } }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const nextCollections = [
        ...new Set([
          ...(current.catalogCollections ?? []),
          ...data.collections.map((value) => value.trim()).filter(Boolean),
        ]),
      ];
      return {
        ...current,
        catalogCollections: nextCollections,
        catalogUpdatedAt: new Date().toISOString(),
      };
    });
  },
  async renameCatalogCollection({ data }: { data: { from: string; to: string } }) {
    requireIsabelaProfile();
    const from = data.from.trim();
    const to = data.to.trim();
    if (!from || !to) throw new Error("Informe nomes válidos para a linha.");
    updatePanelData((current) => ({
      ...current,
      catalogCollections: [
        ...new Set(
          [...(current.catalogCollections ?? []).filter((value) => value !== from), to].filter(
            Boolean,
          ),
        ),
      ],
      catalogUpdatedAt: new Date().toISOString(),
      products: current.products.map((product) =>
        product.category === from ? { ...product, category: to } : product,
      ),
    }));
  },
  async saveEntrepreneursContent({ data }: { data: EntrepreneursContent }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      entrepreneursContent: data,
      entrepreneursUpdatedAt: new Date().toISOString(),
    }));
  },
  async savePublicMenu({ data }: { data: PublicMenuItem[] }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({ ...current, publicMenu: data }));
  },
  async saveStoreContacts({ data }: { data: StoreContacts }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({ ...current, storeContacts: data }));
  },
  async saveFinancialEntry({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const row = {
        id: (data["id"] as string) || id("finance"),
        user_id: "local-isabella",
        description: data["description"] as string,
        entry_date: data["entryDate"] as string,
        entry_type: data["entryType"] as string,
        category: data["category"] as string,
        amount: data["amount"] as number,
        channel: (data["channel"] as string) ?? null,
        notes: (data["notes"] as string) ?? null,
        recurrence: (data["recurrence"] as "none" | "monthly") ?? "none",
        source_key: (data["sourceKey"] as string) || null,
        created_at: new Date().toISOString(),
      };
      const exists = current.finances.some((entry) => entry.id === row.id);
      return {
        ...current,
        finances: exists
          ? current.finances.map((entry) => (entry.id === row.id ? (row as never) : entry))
          : [row as never, ...current.finances],
      };
    });
  },
  async deleteFinancialEntry({ data }: { data: { id: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      finances: current.finances.filter((entry) => entry.id !== data["id"]),
    }));
  },
  async saveProduct({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const now = new Date().toISOString();
      const row = {
        id: (data["id"] as string) || id("product"),
        user_id: "local-isabella",
        template_id: (data["templateId"] as string) ?? null,
        name: data["name"],
        description: data["description"],
        collection: data["collection"],
        category: data["category"],
        kind: data["kind"],
        status: data["status"],
        home_slot: (data["homeSlot"] as string) || null,
        is_b2b: data["isB2b"] === true,
        product_type: "printed_3d",
        image_url: (Array.isArray(data["images"]) ? data["images"][0] : data["imageUrl"]) || null,
        photo_urls: Array.isArray(data["images"]) ? data["images"].slice(1) : data["photoUrls"],
        images: Array.isArray(data["images"])
          ? data["images"].filter((image): image is string => typeof image === "string")
          : [
              ...(typeof data["imageUrl"] === "string" && data["imageUrl"]
                ? [data["imageUrl"]]
                : []),
              ...(Array.isArray(data["photoUrls"])
                ? data["photoUrls"].filter((image): image is string => typeof image === "string")
                : []),
            ],
        stock_quantity: data["stockQuantity"] ?? null,
        material: (data["material"] as string) || null,
        color: (data["color"] as string) || null,
        filament_grams: data["filamentGrams"] ?? null,
        print_minutes: data["printMinutes"] ?? null,
        piece_count: data["pieceCount"] ?? null,
        manual_minutes: data["manualMinutes"] ?? null,
        component_notes: (data["componentNotes"] as string) || null,
        material_cost: data["materialCost"] ?? null,
        finishing_cost: data["finishingCost"] ?? null,
        packaging_cost: data["packagingCost"] ?? null,
        other_cost: data["otherCost"] ?? null,
        measured_cost: data["measuredCost"] ?? null,
        estimated_cost_min: data["estimatedCostMin"] ?? null,
        estimated_cost_max: data["estimatedCostMax"] ?? null,
        cost_estimate: data["costEstimate"] ?? true,
        packaging_notes: (data["packagingNotes"] as string) || null,
        shipping_notes: (data["shippingNotes"] as string) || null,
        sale_price: data["salePrice"] ?? null,
        individual_price: data["individualPrice"] ?? null,
        variations: data["variations"],
        personalization_fields: data["personalizationFields"],
        dimensions: (data["dimensions"] as string) || null,
        production_time: (data["productionTime"] as string) || null,
        usage_limits: (data["usageLimits"] as string) || null,
        safety_notes: (data["safetyNotes"] as string) || null,
        mimo_disclaimers: data["mimoDisclaimers"] ?? {
          customizable: false,
          illustrative: false,
        },
        pending_tests: (data["pendingTests"] as string) || null,
        kit_contents: data["kitContents"],
        created_at: now,
        updated_at: now,
      };
      const previousId = typeof data["localId"] === "string" ? data["localId"] : row.id;
      const exists = current.products.some((item) => item.id === previousId);
      return {
        ...current,
        catalogUpdatedAt: now,
        products: exists
          ? current.products.map((item) => (item.id === previousId ? (row as never) : item))
          : [row as never, ...current.products],
      };
    });
  },
  async archiveProduct({ data }: { data: { id: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      catalogUpdatedAt: new Date().toISOString(),
      products: current.products.map((item) =>
        item.id === data["id"] ? { ...item, status: "archived" } : item,
      ),
    }));
  },
  async deleteProduct({ data }: { data: { id: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      catalogUpdatedAt: new Date().toISOString(),
      products: current.products.map((item) =>
        item.id === data["id"] ? { ...item, status: "deleted" } : item,
      ),
    }));
  },
  async updateProductStatus({ data }: { data: { id: string; status: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      catalogUpdatedAt: new Date().toISOString(),
      products: current.products.map((item) =>
        item.id === data.id ? { ...item, status: data.status } : item,
      ),
    }));
  },
  async saveInventoryItem({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const row = {
        id: (data["id"] as string) || id("stock"),
        user_id: "local-isabella",
        name: data["name"],
        category: data["category"],
        material_type: data["materialType"] ?? null,
        color: data["color"] ?? null,
        manufacturer: data["manufacturer"] ?? null,
        unit: data["unit"],
        quantity_purchased: data["quantityPurchased"],
        quantity_remaining: data["quantityRemaining"],
        minimum_quantity: data["minimumQuantity"] ?? null,
        total_cost: data["totalCost"] ?? null,
        notes: data["notes"] ?? null,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const exists = current.inventory.some((item) => item.id === row.id);
      return {
        ...current,
        inventory: exists
          ? current.inventory.map((item) => (item.id === row.id ? (row as never) : item))
          : [row as never, ...current.inventory],
      };
    });
  },
  async addInventoryMovement({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const item = current.inventory.find((candidate) => candidate.id === data["itemId"]);
      if (!item) return current;
      const quantity = data["quantity"] as number;
      const next =
        data["movementType"] === "entry" || data["movementType"] === "adjustment"
          ? item.quantity_remaining + quantity
          : item.quantity_remaining - quantity;
      if (next < 0) return current;
      const movement = {
        id: id("movement"),
        user_id: "local-isabella",
        item_id: data["itemId"],
        movement_type: data["movementType"],
        quantity,
        reason: data["reason"],
        created_at: new Date().toISOString(),
      };
      return {
        ...current,
        inventory: current.inventory.map((candidate) =>
          candidate.id === data["itemId"] ? { ...candidate, quantity_remaining: next } : candidate,
        ),
        movements: [movement as never, ...current.movements],
      };
    });
  },
  async saveOrder({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const now = new Date().toISOString();
      const order = {
        id: id("order"),
        user_id: "local-isabella",
        order_number: data["orderNumber"],
        order_date: data["orderDate"],
        channel: data["channel"],
        client_id: data["clientId"] ?? null,
        status: data["status"],
        total_amount: data["totalAmount"] ?? null,
        marketplace_fee_percentage: data["marketplaceFeePercentage"] ?? null,
        marketplace_fee_amount: data["marketplaceFeeAmount"] ?? null,
        personalization: { first_name: data["firstName"] },
        proof_status: data["proofStatus"],
        free_revision_used: data["freeRevisionUsed"],
        photo_consent: data["photoConsent"],
        photo_retention_until: data["photoRetentionUntil"] ?? null,
        notes: data["notes"] ?? null,
        created_at: now,
        updated_at: now,
      };
      const item = {
        id: id("order-item"),
        user_id: "local-isabella",
        order_id: order.id,
        product_id: data["productId"] ?? null,
        item_name: data["itemName"],
        quantity: data["quantity"],
        unit_price: data["unitPrice"] ?? null,
        personalization: { first_name: data["firstName"] },
        created_at: now,
      };
      return {
        ...current,
        orders: [order as never, ...current.orders],
        orderItems: [item as never, ...current.orderItems],
      };
    });
  },
  async saveStoreOrder({ data }: { data: Record<string, unknown> }) {
    const customerName = String(data["customerName"] ?? "").trim();
    const whatsapp = String(data["whatsapp"] ?? "").trim();
    const email = normalizedEmail(data["email"]);
    const cpf = normalizedCpf(data["cpf"]);
    const items = data["items"];
    if (!customerName || !whatsapp || !Array.isArray(items) || items.length === 0) {
      throw new Error("Nome, WhatsApp e pelo menos um item são necessários para salvar o pedido.");
    }
    const orderId = id("order");
    const orderNumber = String(data["orderNumber"] ?? `WEB-${Date.now()}`);
    updatePanelData((current) => {
      const now = new Date().toISOString();
      const existingClient = current.clients.find((client) => {
        const saved = client as typeof client & { email?: string; cpf?: string };
        return (
          (email && normalizedEmail(saved.email) === email) ||
          (cpf.length === 11 && normalizedCpf(saved.cpf) === cpf)
        );
      });
      const clientId = existingClient?.id ?? id("client");
      const addressData =
        data["address"] && typeof data["address"] === "object"
          ? (data["address"] as Record<string, unknown>)
          : {};
      const existingCustomer = existingClient as
        | (typeof existingClient & {
            cpf?: string;
            address?: Record<string, unknown>;
            postal_code?: string;
          })
        | undefined;
      const order = {
        id: orderId,
        user_id: "local-isabella",
        order_number: orderNumber,
        order_date: now.slice(0, 10),
        channel: "Mimo Shop",
        client_id: clientId,
        status: "awaiting_proof",
        total_amount: Number(data["totalAmount"] ?? 0),
        marketplace_fee_percentage: null,
        marketplace_fee_amount: null,
        personalization: { payment_method: data["paymentMethod"] ?? "whatsapp" },
        proof_status: "pending",
        free_revision_used: false,
        photo_consent: false,
        photo_retention_until: null,
        notes: String(data["notes"] ?? ""),
        created_at: now,
        updated_at: now,
      };
      const client = {
        id: clientId,
        user_id: "local-isabella",
        name: customerName,
        contact: email ? `${whatsapp} · ${email}` : whatsapp,
        origin: existingClient?.origin ?? "Mimo Shop",
        notes: String(data["addressSummary"] ?? "Pedido iniciado pelo carrinho da loja"),
        consent: false,
        newsletter_consent: false,
        next_action: null,
        status: "customer",
        email,
        phone: whatsapp,
        cpf: String(data["cpf"] ?? existingCustomer?.cpf ?? ""),
        address: data["address"] ?? existingCustomer?.address ?? null,
        postal_code: String(
          data["postalCode"] ?? addressData["postalCode"] ?? existingCustomer?.postal_code ?? "",
        ),
        registration_date: existingClient
          ? String(
              (existingClient as typeof existingClient & { registration_date?: string })
                .registration_date ?? existingClient.created_at,
            )
          : now,
        total_spent:
          Number(
            (existingClient as (typeof existingClient & { total_spent?: number }) | undefined)
              ?.total_spent ?? 0,
          ) + Math.max(0, Number(data["totalAmount"] ?? 0)),
        order_count:
          Number(
            (existingClient as (typeof existingClient & { order_count?: number }) | undefined)
              ?.order_count ?? 0,
          ) + 1,
        purchase_history: [
          ...((
            existingClient as (typeof existingClient & { purchase_history?: unknown[] }) | undefined
          )?.purchase_history ?? []),
          { orderId, orderNumber, date: now, total: Number(data["totalAmount"] ?? 0) },
        ],
        created_at: existingClient?.created_at ?? now,
        updated_at: now,
      };
      const orderItems = items.map((value) => {
        const item = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
        return {
          id: id("order-item"),
          user_id: "local-isabella",
          order_id: orderId,
          product_id: typeof item["itemId"] === "string" ? item["itemId"] : null,
          item_name: String(item["name"] ?? "Produto"),
          quantity: Math.max(1, Number(item["quantity"] ?? 1)),
          unit_price:
            typeof item["unitPrice"] === "number"
              ? item["unitPrice"]
              : typeof item["price"] === "number"
                ? item["price"]
                : null,
          personalization: {
            first_name: String(item["firstName"] ?? ""),
            color: String(item["color"] ?? ""),
            notes: String(item["notes"] ?? ""),
          },
          created_at: now,
        };
      });
      return {
        ...current,
        clients: existingClient
          ? current.clients.map((saved) => (saved.id === clientId ? (client as never) : saved))
          : [client as never, ...current.clients],
        orders: [order as never, ...current.orders],
        orderItems: [...(orderItems as never[]), ...current.orderItems],
        finances:
          Number(data["totalAmount"] ?? 0) > 0
            ? [
                {
                  id: id("finance"),
                  user_id: "local-isabella",
                  description: `Venda Mimo Shop ${orderNumber}`,
                  entry_date: now.slice(0, 10),
                  entry_type: "income",
                  category: "Venda",
                  amount: Number(data["totalAmount"]),
                  channel: "Mimo Shop",
                  notes: String(data["paymentMethod"] ?? "Pedido online"),
                  recurrence: "none",
                  source_key: orderNumber,
                  created_at: now,
                } as never,
                ...current.finances,
              ]
            : current.finances,
      };
    });
    return { orderId, orderNumber };
  },
  async updateOrderStatus({ data }: { data: { id: string; status: string; proofStatus: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      orders: current.orders.map((order) =>
        order.id === data["id"]
          ? { ...order, status: data["status"], proof_status: data["proofStatus"] }
          : order,
      ),
    }));
  },
  async updateRequestStatus({ data }: { data: { id: string; status: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      requests: current.requests.map((request) =>
        request.id === data["id"] ? { ...request, status: data["status"] } : request,
      ),
    }));
  },
  async saveRequest({ data }: { data: Record<string, unknown> }) {
    updatePanelData((current) => {
      const now = new Date().toISOString();
      const request = {
        id: id("request"),
        collection: data["collection"] as string,
        color_choice: (data["colorChoice"] as string) || null,
        contact: data["contact"] as string,
        created_at: now,
        customer_name: data["customerName"] as string,
        first_name: data["firstName"] as string,
        notes: (data["notes"] as string) || null,
        origin: (data["origin"] as string) || "Loja pública",
        personalization_level: data["personalizationLevel"] as string,
        photo_consent: data["photoConsent"] as boolean,
        photo_path: (data["photoPath"] as string) || null,
        product_id: null,
        product_name: data["productName"] as string,
        status: "new",
      };
      return { ...current, requests: [request as never, ...current.requests] };
    });
  },
  async saveClient({ data }: { data: Record<string, unknown> }) {
    updatePanelData((current) => {
      const requestedId = typeof data["id"] === "string" ? data["id"] : "";
      const existing = requestedId
        ? current.clients.find((client) => client.id === requestedId)
        : undefined;
      const contact = String(data["contact"] ?? "").trim();
      const normalizedContact = normalizedEmail(contact);
      const requestedEmail = normalizedEmail(data["email"]);
      const requestedCpf = normalizedCpf(data["cpf"]);
      const duplicate = existing
        ? undefined
        : current.clients.find((client) => {
            const saved = client as typeof client & {
              email?: string;
              phone?: string;
              cpf?: string;
            };
            return (
              (requestedEmail && normalizedEmail(saved.email) === requestedEmail) ||
              (requestedCpf.length === 11 && normalizedCpf(saved.cpf) === requestedCpf) ||
              (normalizedContact &&
                (normalizedEmail(saved.email) === normalizedContact ||
                  normalizedEmail(saved.contact) === normalizedContact)) ||
              (normalizedCpf(saved.cpf).length === 11 &&
                normalizedCpf(saved.cpf) === normalizedCpf(contact))
            );
          });
      const target = existing ?? duplicate;
      const row = {
        ...(target ?? {}),
        id: target?.id ?? (requestedId || id("client")),
        user_id: "local-isabella",
        name: data["name"],
        contact: contact || null,
        origin:
          data["origin"] ||
          (target as (typeof target & { origin?: string }) | undefined)?.origin ||
          null,
        notes:
          data["notes"] ||
          (target as (typeof target & { notes?: string }) | undefined)?.notes ||
          null,
        consent:
          data["consent"] ??
          (target as (typeof target & { consent?: boolean }) | undefined)?.consent ??
          false,
        newsletter_consent:
          data["newsletterConsent"] ??
          (target as (typeof target & { newsletter_consent?: boolean }) | undefined)
            ?.newsletter_consent ??
          false,
        email: String(
          data["email"] ||
            (target as (typeof target & { email?: string }) | undefined)?.email ||
            "",
        ),
        phone: String(
          data["phone"] ||
            (target as (typeof target & { phone?: string }) | undefined)?.phone ||
            "",
        ),
        cpf: String(
          data["cpf"] || (target as (typeof target & { cpf?: string }) | undefined)?.cpf || "",
        ),
        address:
          data["address"] ??
          (target as (typeof target & { address?: unknown }) | undefined)?.address ??
          null,
        postal_code: String(
          data["postalCode"] ||
            (target as (typeof target & { postal_code?: string }) | undefined)?.postal_code ||
            "",
        ),
        registration_date: String(
          data["registrationDate"] ||
            (target as (typeof target & { registration_date?: string }) | undefined)
              ?.registration_date ||
            target?.created_at ||
            new Date().toISOString(),
        ),
        total_spent:
          data["totalSpent"] ??
          (target as (typeof target & { total_spent?: number }) | undefined)?.total_spent ??
          0,
        order_count:
          data["orderCount"] ??
          (target as (typeof target & { order_count?: number }) | undefined)?.order_count ??
          0,
        purchase_history:
          data["purchaseHistory"] ??
          (target as (typeof target & { purchase_history?: unknown[] }) | undefined)
            ?.purchase_history ??
          [],
        saved_cards:
          data["savedCards"] ??
          (target as (typeof target & { saved_cards?: unknown[] }) | undefined)?.saved_cards ??
          [],
        next_action: data["nextAction"] ?? null,
        status: data["status"] ?? "lead",
        created_at: target?.created_at ?? new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      return {
        ...current,
        clients: target
          ? current.clients.map((client) => (client.id === target.id ? (row as never) : client))
          : [row as never, ...current.clients],
      };
    });
  },
  async syncShopCustomer({ data }: { data: { customer: Record<string, unknown> } }) {
    const customer = data.customer;
    const email = normalizedEmail(customer["email"]);
    const cpf = normalizedCpf(customer["cpf"]);
    if (!email) throw new Error("O e-mail é necessário para sincronizar o cliente.");
    updatePanelData((current) => {
      const now = new Date().toISOString();
      const address =
        customer["address"] && typeof customer["address"] === "object"
          ? (customer["address"] as Record<string, unknown>)
          : {};
      const existing = current.clients.find((client) => {
        const saved = client as typeof client & { email?: string; cpf?: string };
        return (
          normalizedEmail(saved.email) === email ||
          (cpf.length === 11 && normalizedCpf(saved.cpf) === cpf)
        );
      });
      const existingRecord = existing as
        | (typeof existing & {
            purchase_history?: unknown[];
            total_spent?: number;
            order_count?: number;
          })
        | undefined;
      const previousHistory = existingRecord?.purchase_history ?? [];
      const customerHistory = Array.isArray(customer["purchases"])
        ? (customer["purchases"] as unknown[])
        : [];
      const purchaseHistory = [
        ...previousHistory,
        ...customerHistory.filter((purchase) => {
          if (!purchase || typeof purchase !== "object") return true;
          const item = purchase as Record<string, unknown>;
          const key = String(item["orderNumber"] ?? item["id"] ?? "");
          return (
            !key ||
            !previousHistory.some((savedPurchase) => {
              if (!savedPurchase || typeof savedPurchase !== "object") return false;
              const saved = savedPurchase as Record<string, unknown>;
              return String(saved["orderNumber"] ?? saved["id"] ?? "") === key;
            })
          );
        }),
      ];
      const existingClientData = existing as
        | (typeof existing & {
            phone?: string;
            cpf?: string;
            address?: Record<string, unknown>;
            postal_code?: string;
            origin?: string | null;
            consent?: boolean;
            newsletter_consent?: boolean;
            notes?: string | null;
          })
        | undefined;
      const hasAddress = Object.values(address).some((value) => String(value ?? "").trim());
      const savedAddress = hasAddress ? address : (existingClientData?.address ?? address);
      const row = {
        ...(existing ?? {}),
        id: existing?.id ?? id("client"),
        user_id: "local-isabella",
        name:
          `${String(customer["firstName"] ?? "")} ${String(customer["lastName"] ?? "")}`.trim() ||
          existing?.name ||
          "",
        contact: `${String(customer["phone"] ?? existingClientData?.phone ?? "")} · ${email}`,
        email,
        phone: String(customer["phone"] ?? existingClientData?.phone ?? ""),
        cpf: String(customer["cpf"] ?? existingClientData?.cpf ?? ""),
        address: savedAddress,
        postal_code: String(savedAddress["postalCode"] ?? existingClientData?.postal_code ?? ""),
        origin: String(customer["origin"] ?? existingClientData?.origin ?? "Mimo Shop"),
        notes: existingClientData?.notes ?? "Conta cadastrada no site público.",
        consent: existingClientData?.consent ?? false,
        newsletter_consent: existingClientData?.newsletter_consent ?? false,
        next_action: null,
        status: "customer",
        registration_date: String(customer["createdAt"] ?? existing?.created_at ?? now),
        total_spent: Math.max(
          Number(customer["totalSpent"] ?? 0),
          Number(existingRecord?.total_spent ?? 0),
        ),
        order_count: purchaseHistory.length || Number(existingRecord?.order_count ?? 0),
        purchase_history: purchaseHistory,
        created_at: existing?.created_at ?? now,
        updated_at: now,
      };
      return {
        ...current,
        clients: existing
          ? current.clients.map((client) => (client.id === existing.id ? (row as never) : client))
          : [row as never, ...current.clients],
      };
    });
  },
  async saveGoal({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const row = {
        id: (data["id"] as string) || id("goal"),
        user_id: "local-isabella",
        description: data["description"],
        target_amount: data["targetAmount"],
        current_amount: data["currentAmount"],
        start_date: data["startDate"],
        target_date: data["targetDate"],
        goal_type: data["goalType"],
        currency: data["currency"],
        status: data["status"],
        confirmed: data["confirmed"],
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
      const exists = current.goals.some((goal) => goal.id === row.id);
      return {
        ...current,
        goals: exists
          ? current.goals.map((goal) => (goal.id === row.id ? (row as never) : goal))
          : [row as never, ...current.goals],
      };
    });
  },
  async saveAssetPlan({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const now = new Date().toISOString();
      const planId = (data["id"] as string) || id("asset-plan");
      const existing = (current.assetPlans ?? []).find((plan) => plan.id === planId);
      const row: AssetPlan = {
        id: planId,
        name: data["name"] as string,
        kind: data["kind"] as AssetPlan["kind"],
        total_amount: data["totalAmount"] as number,
        installment_count: data["installmentCount"] as number,
        installment_amount: data["installmentAmount"] as number,
        paid_installments: data["paidInstallments"] as number,
        due_day: typeof data["dueDay"] === "number" ? data["dueDay"] : existing?.due_day,
        repeat_monthly:
          typeof data["repeatMonthly"] === "boolean"
            ? data["repeatMonthly"]
            : existing?.repeat_monthly,
        payments: existing?.payments ?? [],
        created_at: existing?.created_at ?? now,
        updated_at: now,
      };
      const plans = current.assetPlans ?? [];
      return {
        ...current,
        assetPlans: existing
          ? plans.map((plan) => (plan.id === planId ? row : plan))
          : [row, ...plans],
      };
    });
  },
  async deleteAssetPlan({ data }: { data: { id: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const plan = (current.assetPlans ?? []).find((item) => item.id === data["id"]);
      const linkedEntries = new Set(
        (plan?.payments ?? [])
          .filter((payment) => payment.parcel_id && payment.month_reference)
          .map((payment) => `asset-parcela:${payment.parcel_id}:${payment.month_reference}`),
      );
      return {
        ...current,
        assetPlans: (current.assetPlans ?? []).filter((item) => item.id !== data["id"]),
        finances: current.finances.filter(
          (entry) => !entry.source_key || !linkedEntries.has(entry.source_key),
        ),
      };
    });
  },
  async addAssetPayment({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const plan = (current.assetPlans ?? []).find((item) => item.id === data["planId"]);
      if (!plan) throw new Error("O bem ou meta informado não foi encontrado.");

      const monthReference = String(data["monthReference"] ?? data["paymentDate"]).slice(0, 7);
      const parcelId =
        typeof data["parcelId"] === "string" && data["parcelId"]
          ? data["parcelId"]
          : `${plan.id}-${monthReference}`;
      const sourceKey = `asset-parcela:${parcelId}:${monthReference}`;
      const existingPayment = plan.payments.find(
        (payment) => payment.parcel_id === parcelId && payment.month_reference === monthReference,
      );
      const payment = {
        id: existingPayment?.id ?? id("asset-payment"),
        parcel_id: parcelId,
        month_reference: monthReference,
        payment_date: data["paymentDate"] as string,
        amount: data["amount"] as number,
        note: (data["note"] as string) || null,
      };
      const nextPayments = existingPayment
        ? plan.payments.map((item) => (item.id === existingPayment.id ? payment : item))
        : [...plan.payments, payment];
      const financialEntry = {
        id: current.finances.find((entry) => entry.source_key === sourceKey)?.id ?? id("finance"),
        user_id: "local-isabella",
        description: `Parcela paga — ${plan.name}`,
        entry_date: payment.payment_date,
        entry_type: "expense",
        category: "Bem / Meta",
        amount: payment.amount,
        channel: "Painel da Vendedora",
        notes: payment.note,
        recurrence: data["repeatMonthly"] === true ? "monthly" : "none",
        source_key: sourceKey,
        created_at: new Date().toISOString(),
      };

      return {
        ...current,
        assetPlans: (current.assetPlans ?? []).map((item) =>
          item.id === plan.id
            ? {
                ...item,
                payments: nextPayments,
                paid_installments:
                  (item.paid_installments ?? item.payments.length) + (existingPayment ? 0 : 1),
                due_day: typeof data["dueDay"] === "number" ? data["dueDay"] : item.due_day,
                repeat_monthly:
                  typeof data["repeatMonthly"] === "boolean"
                    ? data["repeatMonthly"]
                    : item.repeat_monthly,
                updated_at: new Date().toISOString(),
              }
            : item,
        ),
        finances: current.finances.some((entry) => entry.source_key === sourceKey)
          ? current.finances.map((entry) =>
              entry.source_key === sourceKey ? (financialEntry as never) : entry,
            )
          : [financialEntry as never, ...current.finances],
      };
    });
  },
  async deleteAssetPayment({ data }: { data: { planId: string; paymentId: string } }) {
    requireIsabelaProfile();
    updatePanelData((current) => {
      const plan = (current.assetPlans ?? []).find((item) => item.id === data["planId"]);
      const payment = plan?.payments.find((item) => item.id === data["paymentId"]);
      const sourceKey =
        payment?.parcel_id && payment.month_reference
          ? `asset-parcela:${payment.parcel_id}:${payment.month_reference}`
          : undefined;
      return {
        ...current,
        assetPlans: (current.assetPlans ?? []).map((item) =>
          item.id === data["planId"]
            ? {
                ...item,
                payments: item.payments.filter((entry) => entry.id !== data["paymentId"]),
                paid_installments: Math.max(
                  0,
                  (item.paid_installments ?? item.payments.length) - 1,
                ),
                updated_at: new Date().toISOString(),
              }
            : item,
        ),
        finances: sourceKey
          ? current.finances.filter((entry) => entry.source_key !== sourceKey)
          : current.finances,
      };
    });
  },
  async saveSettings({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      settings: { ...current.settings, opening_balance: data["openingBalance"] } as never,
      profile: {
        ...current.profile,
        display_name: data["displayName"],
        preferences: data["preferences"],
      } as never,
    }));
  },
  async saveStorefront({ data }: { data: Record<string, unknown> }) {
    requireIsabelaProfile();
    updatePanelData((current) => ({
      ...current,
      storefront: {
        ...current.storefront,
        brand_name: data["brandName"],
        store_status: data["storeStatus"],
        tagline: data["tagline"],
        intro_text: data["introText"],
        production_time_text: data["productionTimeText"],
        shipping_text: data["shippingText"],
        care_text: data["careText"],
        exchange_policy_text: data["exchangePolicyText"],
        privacy_policy_text: data["privacyPolicyText"],
      } as never,
    }));
  },
};
