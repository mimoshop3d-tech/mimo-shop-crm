export const expenseCategories = [
  "Filamento",
  "Embalagem",
  "Frete / Logística",
  "Ferramentas / Manutenção",
  "Outros",
] as const;

export type ExpenseCategory = (typeof expenseCategories)[number];

export function expenseCategory(value: string): ExpenseCategory {
  const normalized = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("pt-BR");

  if (normalized.includes("filamento") || normalized.includes("filament"))
    return "Filamento";
  if (normalized.includes("embal")) return "Embalagem";
  if (
    normalized.includes("frete") ||
    normalized.includes("logist") ||
    normalized.includes("envio")
  ) {
    return "Frete / Logística";
  }
  if (
    normalized.includes("ferrament") ||
    normalized.includes("manutenc") ||
    normalized.includes("tool")
  ) {
    return "Ferramentas / Manutenção";
  }
  return "Outros";
}
