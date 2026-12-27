import { readCurrentCustomer, readCustomers } from "./customer";
import { readPanelData, type PanelData } from "./local-panel";

const CRM_CLIENTS_KEY = "mimo_crm_clients";
const CRM_ORDERS_KEY = "mimo_orders";
const CRM_CHANGE_EVENT = "mimo-crm-change";

export type CrmClient = Record<string, unknown> & {
  id: string;
  name: string;
  email?: string;
  cpf?: string;
  phone?: string;
  contact?: string | null;
  origin?: string | null;
  address?: Record<string, unknown> | null;
  postal_code?: string;
  registration_date?: string;
  created_at?: string;
  total_spent?: number;
  order_count?: number;
  purchase_history?: unknown[];
  saved_cards?: { brand: string; last4: string; [key: string]: unknown }[];
};

function record(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function text(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function email(value: unknown) {
  return text(value).toLocaleLowerCase("pt-BR");
}

function digits(value: unknown) {
  return text(value).replace(/\D/g, "");
}

function records(value: unknown, keys: string[] = []): Record<string, unknown>[] {
  if (Array.isArray(value)) return value.map(record).filter((item) => item !== undefined);
  const root = record(value);
  if (!root) return [];
  for (const key of keys) {
    if (Array.isArray(root[key])) return records(root[key]);
  }
  return [root];
}

function readStoredRecords(key: string, wrappers: string[] = []) {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return [];
    return records(JSON.parse(raw) as unknown, wrappers);
  } catch (error) {
    console.error(`Não foi possível ler os dados CRM salvos em ${key}.`, error);
    return [];
  }
}

function normalizeOrigin(value: unknown) {
  const origin = text(value).toLocaleLowerCase("pt-BR");
  if (origin.includes("empreendedor")) return "Empreendedores";
  if (origin.includes("google")) return "Google";
  if (origin.includes("checkout") || origin.includes("pedido") || origin.includes("mimo shop")) {
    return "Checkout";
  }
  if (origin.includes("conta") || origin.includes("site")) {
    return "Conta site";
  }
  return text(value) || "Conta site";
}

function safeCards(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const card = record(entry);
    const brand = text(card?.["brand"]);
    const last4 = digits(card?.["last4"]).slice(-4);
    return brand && last4 ? [{ brand, last4 }] : [];
  });
}

function customerRecord(customer: Record<string, unknown>): Record<string, unknown> {
  const address = record(customer["address"]) ?? {};
  const firstName = text(customer["firstName"] ?? customer["first_name"]);
  const lastName = text(customer["lastName"] ?? customer["last_name"]);
  const safe = { ...customer };
  delete safe["savedCards"];
  delete safe["cardNumber"];
  delete safe["card_number"];
  delete safe["cvv"];
  delete safe["securityCode"];
  delete safe["security_code"];
  return {
    ...safe,
    name: text(customer["name"]) || `${firstName} ${lastName}`.trim(),
    email: text(customer["email"]),
    phone: text(customer["phone"]),
    cpf: text(customer["cpf"]),
    address,
    postal_code: text(customer["postal_code"] ?? address["postalCode"]),
    registration_date: text(customer["registration_date"] ?? customer["createdAt"]),
    total_spent: finiteNumber(customer["total_spent"] ?? customer["totalSpent"]),
    order_count: finiteNumber(customer["order_count"]),
    purchase_history: Array.isArray(customer["purchase_history"])
      ? customer["purchase_history"]
      : Array.isArray(customer["purchases"])
        ? customer["purchases"]
        : [],
    saved_cards: safeCards(customer["saved_cards"] ?? customer["savedCards"]),
    origin: normalizeOrigin(customer["origin"] ?? customer["source"]),
  };
}

function finiteNumber(value: unknown) {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

function identity(client: Record<string, unknown>) {
  const clientEmail = email(client["email"]);
  if (clientEmail) return `email:${clientEmail}`;
  const cpf = digits(client["cpf"]);
  if (cpf.length === 11) return `cpf:${cpf}`;
  const id = text(client["id"]);
  if (id) return `id:${id}`;
  const phone = digits(client["phone"] ?? client["contact"]);
  if (phone.length >= 10) return `phone:${phone}`;
  return "";
}

function historyKey(item: unknown) {
  const purchase = record(item);
  if (!purchase) return JSON.stringify(item);
  return text(
    purchase["orderNumber"] ??
      purchase["order_number"] ??
      purchase["orderId"] ??
      purchase["order_id"] ??
      purchase["id"],
  );
}

function mergeClient(
  existing: Record<string, unknown>,
  incoming: Record<string, unknown>,
): Record<string, unknown> {
  const leftAddress = record(existing["address"]) ?? {};
  const rightAddress = record(incoming["address"]) ?? {};
  const history = [
    ...(Array.isArray(existing["purchase_history"]) ? existing["purchase_history"] : []),
  ];
  for (const purchase of Array.isArray(incoming["purchase_history"])
    ? incoming["purchase_history"]
    : []) {
    const key = historyKey(purchase);
    if (!key || !history.some((saved) => historyKey(saved) === key)) history.push(purchase);
  }
  const cards = safeCards(existing["saved_cards"] ?? existing["savedCards"]);
  for (const card of safeCards(incoming["saved_cards"] ?? incoming["savedCards"])) {
    if (!cards.some((saved) => saved.brand === card.brand && saved.last4 === card.last4)) {
      cards.push(card);
    }
  }
  const combined = { ...existing };
  for (const [key, value] of Object.entries(incoming)) {
    if (typeof value === "string" && !value.trim()) continue;
    if (value === null || value === undefined) continue;
    combined[key] = value;
  }
  return {
    ...combined,
    total_spent: Math.max(
      finiteNumber(existing["total_spent"]),
      finiteNumber(incoming["total_spent"]),
    ),
    order_count: Math.max(
      finiteNumber(existing["order_count"]),
      finiteNumber(incoming["order_count"]),
    ),
    address: { ...rightAddress, ...leftAddress },
    purchase_history: history,
    saved_cards: cards,
  };
}

function mergeRecords(clients: Record<string, unknown>[], incoming: Record<string, unknown>) {
  const key = identity(incoming);
  const index = key ? clients.findIndex((client) => identity(client) === key) : -1;
  if (index < 0) {
    clients.push(incoming);
    return clients.length - 1;
  }
  clients[index] = mergeClient(clients[index]!, incoming);
  return index;
}

function purchaseFromOrder(
  order: Record<string, unknown>,
  panelData: PanelData,
): Record<string, unknown> {
  const orderId = text(order["id"] ?? order["orderId"] ?? order["order_id"]);
  const items = [
    ...(Array.isArray(order["items"]) ? order["items"] : []),
    ...panelData.orderItems
      .filter((item) => item.order_id === orderId)
      .map((item) => ({
        name: item.item_name,
        quantity: item.quantity,
      })),
  ];
  const names = items.flatMap((value) => {
    if (typeof value === "string") return [value];
    const item = record(value);
    if (!item) return [];
    const name = text(item["name"] ?? item["item_name"]);
    if (!name) return [];
    const quantity = Number(item["quantity"] ?? 1);
    return [`${quantity > 1 ? `${quantity}x ` : ""}${name}`];
  });
  return {
    id: orderId,
    orderNumber: text(order["orderNumber"] ?? order["order_number"]) || orderId,
    date: text(order["date"] ?? order["order_date"] ?? order["created_at"]),
    total: Number(order["total"] ?? order["total_amount"] ?? order["totalAmount"] ?? 0),
    items: names,
  };
}

export function readCrmClients(): CrmClient[] {
  if (typeof window === "undefined") return [];
  const panelData = readPanelData();
  const clients: Record<string, unknown>[] = [];
  const accounts = readCustomers().map((customer) =>
    customerRecord(customer as unknown as Record<string, unknown>),
  );
  const current = readCurrentCustomer();
  const sources = [
    ...accounts,
    ...(current ? [customerRecord(current as unknown as Record<string, unknown>)] : []),
    ...readStoredRecords(CRM_CLIENTS_KEY, ["clients", "customers", "records"]).map(customerRecord),
    ...panelData.clients.map((client) =>
      customerRecord(client as unknown as Record<string, unknown>),
    ),
  ];
  for (const source of sources) mergeRecords(clients, source);

  const panelClients = panelData.clients.map((client) =>
    customerRecord(client as unknown as Record<string, unknown>),
  );
  const orders = [
    ...panelData.orders.map((order) => order as unknown as Record<string, unknown>),
    ...readStoredRecords(CRM_ORDERS_KEY, ["orders", "items", "records"]),
  ];
  for (const order of orders) {
    const orderClientId = text(order["client_id"] ?? order["clientId"]);
    const orderEmail = email(
      order["email"] ?? record(order["customer"])?.["email"] ?? order["customer_email"],
    );
    const orderCpf = digits(
      order["cpf"] ?? record(order["customer"])?.["cpf"] ?? order["customer_cpf"],
    );
    let clientIndex = clients.findIndex((client) => {
      const matchEmail = orderEmail && email(client["email"]) === orderEmail;
      const matchCpf = orderCpf.length === 11 && digits(client["cpf"]) === orderCpf;
      const matchId = orderClientId && text(client["id"]) === orderClientId;
      return Boolean(matchEmail || matchCpf || matchId);
    });
    const directCustomer = record(order["customer"]) ?? {};
    if (clientIndex < 0) {
      const name = text(
        order["customer_name"] ??
          order["customerName"] ??
          directCustomer["name"] ??
          [directCustomer["firstName"], directCustomer["lastName"]].filter(Boolean).join(" "),
      );
      if (!name && !orderEmail && orderCpf.length !== 11) continue;
      clientIndex = mergeRecords(
        clients,
        customerRecord({
          ...directCustomer,
          id: orderClientId || `order-customer-${orderEmail || orderCpf}`,
          name: name || "Cliente",
          email: orderEmail,
          cpf: orderCpf,
          phone: text(
            order["phone"] ?? order["whatsapp"] ?? directCustomer["phone"] ?? order["contact"],
          ),
          origin: "Checkout",
          created_at: order["created_at"] ?? order["order_date"],
          purchase_history: [],
        }),
      );
    }
    const client = clients[clientIndex]!;
    const purchase = purchaseFromOrder(order, panelData);
    const history = Array.isArray(client["purchase_history"])
      ? [...client["purchase_history"]]
      : [];
    const key = historyKey(purchase);
    if (!key || !history.some((saved) => historyKey(saved) === key)) history.push(purchase);
    const total = finiteNumber(purchase["total"]);
    clients[clientIndex] = {
      ...client,
      origin: normalizeOrigin(
        client["origin"] === "Mimo Shop" && history.length
          ? "Checkout"
          : (client["origin"] ?? "Checkout"),
      ),
      purchase_history: history,
      order_count: Math.max(Number(client["order_count"] ?? 0), history.length),
      total_spent: Math.max(
        finiteNumber(client["total_spent"]),
        history.reduce((sum, item) => sum + finiteNumber(record(item)?.["total"]), 0),
        total,
      ),
    };
  }

  return clients.map((client, index) => {
    const normalized = customerRecord(client);
    const safeId = text(normalized["id"]) || identity(normalized) || `crm-client-${index}`;
    const emailValue = text(normalized["email"]);
    const phone = text(normalized["phone"]);
    const createdAt = text(
      normalized["registration_date"] ?? normalized["created_at"] ?? normalized["createdAt"],
    );
    return {
      ...normalized,
      id: safeId,
      name: text(normalized["name"]) || "Cliente sem nome",
      email: emailValue,
      phone,
      origin: normalizeOrigin(normalized["origin"]),
      registration_date: createdAt,
      total_spent: Math.max(0, finiteNumber(normalized["total_spent"])),
      order_count: Math.max(
        finiteNumber(normalized["order_count"]),
        Array.isArray(normalized["purchase_history"]) ? normalized["purchase_history"].length : 0,
      ),
      purchase_history: Array.isArray(normalized["purchase_history"])
        ? normalized["purchase_history"]
        : [],
      saved_cards: safeCards(normalized["saved_cards"] ?? normalized["savedCards"]),
      postal_code: text(normalized["postal_code"] ?? record(normalized["address"])?.["postalCode"]),
    };
  });
}

export function sanitizeCrmClient(client: CrmClient): CrmClient {
  const safe = { ...client };
  delete safe["savedCards"];
  delete safe["cardNumber"];
  delete safe["card_number"];
  delete safe["cvv"];
  delete safe["securityCode"];
  delete safe["security_code"];
  safe["saved_cards"] = safeCards(client["saved_cards"] ?? client["savedCards"]);
  return safe;
}

export function writeCrmClients(clients: CrmClient[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(CRM_CLIENTS_KEY, JSON.stringify(clients.map(sanitizeCrmClient)));
  window.dispatchEvent(new Event(CRM_CHANGE_EVENT));
}

export function subscribeCrmClients(listener: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(CRM_CHANGE_EVENT, listener);
  window.addEventListener("storage", listener);
  window.addEventListener("mimo3d-panel-change", listener);
  return () => {
    window.removeEventListener(CRM_CHANGE_EVENT, listener);
    window.removeEventListener("storage", listener);
    window.removeEventListener("mimo3d-panel-change", listener);
  };
}
