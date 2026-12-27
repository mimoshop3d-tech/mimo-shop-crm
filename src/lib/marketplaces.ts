export type MarketplaceEntry = {
  id: string;
  channel: "Mercado Livre" | "Shopee" | "TikTok Shop";
  order_date: string;
  order_number: string;
  gross_revenue: number;
  fee_percentage: number | null;
  fixed_fee: number | null;
  shipping: number;
  production_cost: number;
  plan: "Clássico" | "Premium" | null;
  test?: boolean;
};

const KEY = "mimo3d-marketplace-entries-v1";

function isMarketplaceEntry(value: unknown): value is MarketplaceEntry {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.id === "string" &&
    ["Mercado Livre", "Shopee", "TikTok Shop"].includes(String(entry.channel)) &&
    typeof entry.order_date === "string" &&
    typeof entry.order_number === "string" &&
    typeof entry.gross_revenue === "number" &&
    Number.isFinite(entry.gross_revenue) &&
    (entry.fee_percentage === null ||
      (typeof entry.fee_percentage === "number" && Number.isFinite(entry.fee_percentage))) &&
    (entry.fixed_fee === null ||
      (typeof entry.fixed_fee === "number" && Number.isFinite(entry.fixed_fee))) &&
    typeof entry.shipping === "number" &&
    Number.isFinite(entry.shipping) &&
    typeof entry.production_cost === "number" &&
    Number.isFinite(entry.production_cost) &&
    (entry.plan === null || entry.plan === "Clássico" || entry.plan === "Premium")
  );
}

export function readMarketplaceEntries(): MarketplaceEntry[] {
  if (typeof window === "undefined") return [];
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(saved) ? saved.filter(isMarketplaceEntry) : [];
  } catch {
    return [];
  }
}

export function saveMarketplaceEntry(entry: Omit<MarketplaceEntry, "id">) {
  const saved = { ...entry, id: crypto.randomUUID() };
  const entries = [saved, ...readMarketplaceEntries()];
  localStorage.setItem(KEY, JSON.stringify(entries));
  return saved;
}

export function clearMarketplaceTestData() {
  const entries = readMarketplaceEntries().filter((entry) => !entry.test);
  localStorage.setItem(KEY, JSON.stringify(entries));
}
