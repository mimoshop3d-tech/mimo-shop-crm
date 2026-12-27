import { normalizeEmail } from "./auth";
export { normalizeEmail } from "./auth";

export type CustomerAddress = {
  postalCode: string;
  street: string;
  neighborhood: string;
  city: string;
  state: string;
  number: string;
  complement: string;
};

export type SavedCard = {
  id: string;
  brand: string;
  last4: string;
  expiry: string;
  holder: string;
  nickname: string;
};

export type CustomerPurchase = {
  id: string;
  date: string;
  total: number;
  items: string[];
};

export type CustomerAccount = {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  cpf: string;
  address: CustomerAddress;
  cart: unknown[];
  purchases: CustomerPurchase[];
  savedCards: SavedCard[];
  createdAt: string;
  totalSpent: number;
  origin?: string;
};

const CUSTOMERS_KEY = "mimo_customers";
const CURRENT_CUSTOMER_KEY = "mimo_current_customer";

export const emptyAddress: CustomerAddress = {
  postalCode: "",
  street: "",
  neighborhood: "",
  city: "",
  state: "",
  number: "",
  complement: "",
};

export function formatPhone(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length < 3) return digits;
  if (digits.length < 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return digits.length === 11
    ? `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`
    : `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
}

export function formatCpf(value: string) {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/^(\d{3})(\d)/, "$1.$2")
    .replace(/^(\d{3})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1-$2");
}

export function isValidCpf(value: string) {
  const digits = value.replace(/\D/g, "");
  if (!/^\d{11}$/.test(digits) || /^(\d)\1{10}$/.test(digits)) return false;
  const digitAt = (length: number) => {
    const sum = digits
      .slice(0, length)
      .split("")
      .reduce((total, digit, index) => total + Number(digit) * (length + 1 - index), 0);
    const result = (sum * 10) % 11;
    return result === 10 ? 0 : result;
  };
  return digitAt(9) === Number(digits[9]) && digitAt(10) === Number(digits[10]);
}

export function readCustomers(): CustomerAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const data: unknown = JSON.parse(window.localStorage.getItem(CUSTOMERS_KEY) ?? "[]");
    return Array.isArray(data)
      ? data.filter(
          (customer): customer is CustomerAccount =>
            Boolean(customer) &&
            typeof customer === "object" &&
            typeof customer.email === "string" &&
            typeof customer.firstName === "string",
        )
      : [];
  } catch (error) {
    console.error("Não foi possível ler as contas de cliente salvas.", error);
    return [];
  }
}

export function readCurrentCustomer(): CustomerAccount | null {
  if (typeof window === "undefined") return null;
  try {
    const current: unknown = JSON.parse(
      window.localStorage.getItem(CURRENT_CUSTOMER_KEY) ?? "null",
    );
    if (!current || typeof current !== "object" || !("email" in current)) return null;
    const email = (current as { email: unknown }).email;
    if (typeof email !== "string") return null;
    return (
      readCustomers().find(
        (customer) => normalizeEmail(customer.email) === normalizeEmail(email),
      ) ?? null
    );
  } catch (error) {
    console.error("Não foi possível ler a conta de cliente atual.", error);
    return null;
  }
}

export function saveCustomer(customer: CustomerAccount) {
  const customers = readCustomers();
  const email = normalizeEmail(customer.email);
  const existing = customers.find((item) => normalizeEmail(item.email) === email);
  const saved = {
    ...existing,
    ...customer,
    email,
    createdAt: existing?.createdAt ?? customer.createdAt ?? new Date().toISOString(),
    cart: customer.cart ?? existing?.cart ?? [],
    purchases: customer.purchases ?? existing?.purchases ?? [],
    savedCards: (customer.savedCards ?? existing?.savedCards ?? []).map((card) => ({
      id: card.id,
      brand: card.brand,
      last4: card.last4.replace(/\D/g, "").slice(-4),
      expiry: card.expiry,
      holder: card.holder,
      nickname: card.nickname,
    })),
    totalSpent: customer.totalSpent ?? existing?.totalSpent ?? 0,
  };
  const next = [...customers.filter((item) => normalizeEmail(item.email) !== email), saved];
  window.localStorage.setItem(CUSTOMERS_KEY, JSON.stringify(next));
  window.localStorage.setItem(CURRENT_CUSTOMER_KEY, JSON.stringify({ email }));
  return saved;
}

export function signOutCustomer() {
  window.localStorage.removeItem(CURRENT_CUSTOMER_KEY);
}
