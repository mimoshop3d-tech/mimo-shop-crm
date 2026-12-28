import type { Database } from "@/integrations/supabase/types";

export type Product = Database["public"]["Tables"]["products"]["Row"] & {
  images?: string[];
  home_slot?: string | null;
  is_active?: boolean;
  sort_order?: number;
  photo_urls?: string[];
  mimo_disclaimers?: { customizable?: boolean; illustrative?: boolean } | null;
  stock_quantity?: number | null;
  estimated_cost_min?: number | null;
  estimated_cost_max?: number | null;
  cost_estimate?: boolean;
  packaging_notes?: string | null;
  shipping_notes?: string | null;
};
export type CatalogTemplate =
  Database["public"]["Tables"]["catalog_templates"]["Row"];
export type FinancialEntry =
  Database["public"]["Tables"]["financial_entries"]["Row"] & {
    recurrence?: "none" | "monthly";
    source_key?: string | null;
  };
export type InventoryItem =
  Database["public"]["Tables"]["inventory_items"]["Row"];
export type InventoryMovement =
  Database["public"]["Tables"]["inventory_movements"]["Row"];
export type Client = Database["public"]["Tables"]["clients"]["Row"];
export type Order = Database["public"]["Tables"]["orders"]["Row"];
export type OrderItem = Database["public"]["Tables"]["order_items"]["Row"];
export type Goal = Database["public"]["Tables"]["goals"]["Row"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type AppSettings = Database["public"]["Tables"]["app_settings"]["Row"];
export type StorefrontContent =
  Database["public"]["Tables"]["storefront_content"]["Row"];
export type OrderRequest =
  Database["public"]["Tables"]["order_requests"]["Row"];

export type EntrepreneursContent = {
  heroTitle: string;
  heroSubtitle: string;
  heroDescription: string;
  heroImages: string[];
  benefitsTitle: string;
  benefitsDescription: string;
  occasions: string[];
  benefits: { title: string; description: string }[];
  items: {
    name: string;
    image: string;
    images?: string[];
    catalogProductId?: string;
    description: string;
    priceRange?: string;
    buttonText: string;
  }[];
  stepsTitle: string;
  steps: string[];
  quoteTitle: string;
  quoteDescription: string;
  whatsappNumber: string;
  whatsappCta: string;
  faq: { question: string; answer: string }[];
};

export type PublicMenuItem = {
  id: string;
  label: string;
  href: string;
  visible: boolean;
  protected?: boolean;
};

export type StoreContacts = {
  whatsappNumber: string;
  whatsappMessage: string;
  email: string;
  instagram: string;
};

export const defaultPublicMenu: PublicMenuItem[] = [
  { id: "home", label: "Início", href: "/", visible: true },
  {
    id: "school",
    label: "Linha Escolar",
    href: "/linha-escolar",
    visible: true,
  },
  { id: "pet", label: "Linha Pet", href: "/linha-pet", visible: true },
  { id: "singles", label: "Mimos Avulsos", href: "/produtos", visible: true },
  {
    id: "business",
    label: "Empreendedores",
    href: "/empreendedores",
    visible: true,
  },
  {
    id: "story",
    label: "Nossa História",
    href: "/nossa-historia",
    visible: true,
  },
  {
    id: "contact",
    label: "Fale com a gente",
    href: "/fale-com-a-gente",
    visible: true,
  },
  {
    id: "seller-panel",
    label: "Painel da Vendedora",
    href: "/painel",
    visible: false,
    protected: true,
  },
];

export const defaultStoreContacts: StoreContacts = {
  whatsappNumber: "",
  whatsappMessage: "Olá! Vim pelo site da Mimo Shop e gostaria de conversar.",
  email: "",
  instagram: "",
};

export const defaultEntrepreneursContent: EntrepreneursContent = {
  heroTitle: "Sua marca merece um mimo que fica.",
  heroSubtitle: "Mimo para marcas e negócios",
  heroDescription:
    "Projetos personalizados em impressão 3D, pensados junto com você e sujeitos à aprovação.",
  heroImages: [
    "/produtos/kits/Empreendedores/capacete.abridor.jpeg",
    "/produtos/kits/Empreendedores/fechatudo.jpeg",
    "/produtos/kits/Empreendedores/porta.anel.jpeg",
    "/produtos/kits/Empreendedores/porta.whey.jpeg",
  ],
  benefitsTitle: "Um ponto de partida para a sua ideia.",
  benefitsDescription:
    "Benefícios, ocasiões e opções que podem ser adaptadas ao projeto.",
  occasions: [
    "Nail designers",
    "Estúdios de beleza",
    "Lojas de moda",
    "Consultórios",
    "Marcas independentes",
  ],
  benefits: [
    {
      title: "Feito sob medida",
      description: "Uma conversa para alinhar a ideia à sua marca.",
    },
    {
      title: "Personalização cuidadosa",
      description: "Cores e aplicação da marca seguem avaliação do projeto.",
    },
    {
      title: "Produção em 3D",
      description: "Peças pensadas para materializar pequenos detalhes.",
    },
  ],
  items: [
    {
      name: "Flora Pocket — Chaveiro Porta-Anel",
      image: "/produtos/kits/Empreendedores/porta.anel.jpeg",
      description:
        "Chaveiro porta-anel para levar um detalhe da sua marca na rotina.",
      buttonText: "Quero conversar",
    },
    {
      name: "Nuvem de Afeto — Mini Bandeja Personalizada",
      image: "/produtos/kits/placeholder.svg",
      description:
        "Mini bandeja personalizada. Envie a foto real do produto antes de publicar.",
      buttonText: "Quero conversar",
    },
    {
      name: "SOS Unhas — Chaveiro Protetor de Unhas e Abridor de Lata",
      image: "/produtos/kits/Empreendedores/capacete.abridor.jpeg",
      description:
        "Chaveiro protetor de unhas e abridor de lata. Confirme o teste do produto antes da venda.",
      buttonText: "Quero conversar",
    },
    {
      name: "Projeto Sob Medida",
      image: "/produtos/kits/placeholder.svg",
      description:
        "Conte sua ideia; adicione fotos reais do projeto no painel antes de publicar.",
      buttonText: "Quero conversar",
    },
  ],
  stepsTitle: "Um caminho claro, do primeiro papo à peça.",
  steps: [
    "Você conta a ideia",
    "Alinhamos marca e detalhes",
    "Você aprova a proposta",
    "A produção é combinada",
  ],
  quoteTitle: "Vamos conversar sobre seu projeto?",
  quoteDescription:
    "Preencha os dados para registrar a solicitação. O envio não confirma uma compra.",
  whatsappNumber: "",
  whatsappCta: "Falar no WhatsApp",
  faq: [
    {
      question: "Como funciona o orçamento?",
      answer:
        "O orçamento é feito sob consulta, após entendermos os detalhes do projeto.",
    },
    {
      question: "Posso personalizar com minha marca?",
      answer:
        "Sim. A aplicação da marca e os detalhes são avaliados e aprovados antes da produção.",
    },
    {
      question: "Quais cores e materiais estão disponíveis?",
      answer:
        "As opções são confirmadas durante a conversa e dependem do projeto.",
    },
    {
      question: "A produção começa assim que envio o formulário?",
      answer:
        "Não. O envio registra o interesse; a arte final é aprovada antes da produção.",
    },
    {
      question: "Qual é o prazo de produção?",
      answer:
        "O prazo depende do projeto e é combinado após a aprovação da proposta.",
    },
  ],
};

export type AssetPayment = {
  id: string;
  payment_date: string;
  amount: number;
  note: string | null;
  parcel_id?: string;
  month_reference?: string;
};

export type AssetPlan = {
  id: string;
  name: string;
  kind: "printer" | "asset" | "goal";
  total_amount: number;
  installment_count?: number;
  installment_amount?: number;
  paid_installments?: number;
  due_day?: number;
  repeat_monthly?: boolean;
  payments: AssetPayment[];
  created_at: string;
  updated_at: string;
};

export type PanelData = {
  mimoCatalogVersion?: number;
  catalogUpdatedAt?: string;
  catalogTitle?: string;
  entrepreneursUpdatedAt?: string;
  catalogCollections?: string[];
  entrepreneursContent?: EntrepreneursContent;
  publicMenu?: PublicMenuItem[];
  storeContacts?: StoreContacts;
  profile: Profile | null;
  settings: AppSettings | null;
  storefront: StorefrontContent | null;
  templates: CatalogTemplate[];
  products: Product[];
  finances: FinancialEntry[];
  inventory: InventoryItem[];
  movements: InventoryMovement[];
  clients: Client[];
  orders: Order[];
  orderItems: OrderItem[];
  goals: Goal[];
  requests: OrderRequest[];
  assetPlans?: AssetPlan[];
};

export const DEFAULT_CATALOG_TITLE = "Catálogo em construção";

export const statusLabels: Record<string, string> = {
  idea: "Ideia",
  prototype: "Em protótipo",
  approved: "Aprovado",
  published: "Publicado",
  archived: "Arquivado",
  paused: "Pausado",
  draft: "Rascunho",
  active: "Ativa",
  cash_saved: "Dinheiro guardado em caixa",
  revenue: "Faturamento",
  profit: "Lucro",
};

export const orderStatusLabels: Record<string, string> = {
  new: "Novo",
  in_review: "Em análise",
  approved: "Aprovado",
  in_production: "Em produção",
  delivered: "Entregue",
  awaiting_proof: "Aguardando arte",
  awaiting_approval: "Aguardando aprovação",
  printing: "Na fila de impressão",
  finishing: "Acabamento",
  shipped: "Enviado",
  completed: "Concluído",
  cancelled: "Cancelado",
};

export const collectionLabels: Record<string, string> = {
  PETS: "Pets",
  "VOLTA ÀS AULAS": "Volta às aulas",
};

export function formatMoney(
  value: number | null | undefined,
  currency = "BRL",
) {
  if (value === null || value === undefined || Number.isNaN(value))
    return "Dados incompletos";
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(
    value,
  );
}

export function catalogPriceLabel(product: {
  is_b2b: boolean;
  sale_price: number | string | null | undefined;
}) {
  if (product.is_b2b) return "Orçamento sob consulta";
  if (
    typeof product.sale_price !== "number" ||
    !Number.isFinite(product.sale_price)
  ) {
    return "Dados incompletos";
  }
  return formatMoney(product.sale_price);
}

export function formatDate(value: string | null | undefined) {
  if (!value) return "Não informado";
  const date = value.includes("T")
    ? new Date(value)
    : new Date(`${value}T12:00:00`);
  return new Intl.DateTimeFormat("pt-BR").format(date);
}

export function calculateBalance(
  openingBalance: number,
  entries: Pick<FinancialEntry, "entry_type" | "amount">[],
) {
  return entries.reduce((balance, entry) => {
    if (entry.entry_type === "income") return balance + entry.amount;
    if (entry.entry_type === "expense") return balance - entry.amount;
    return balance;
  }, openingBalance);
}

export function sumEntries(
  entries: Pick<FinancialEntry, "entry_type" | "amount">[],
  type: "income" | "expense",
) {
  return entries
    .filter((entry) => entry.entry_type === type)
    .reduce((total, entry) => total + entry.amount, 0);
}

export function estimatedProductCost(
  product: Pick<
    Product,
    "material_cost" | "finishing_cost" | "packaging_cost" | "other_cost"
  >,
) {
  const values = [
    product.material_cost,
    product.finishing_cost,
    product.packaging_cost,
    product.other_cost,
  ];
  if (values.some((value) => value === null || value === undefined))
    return null;
  return values.reduce<number>((total, value) => total + (value ?? 0), 0);
}

export function goalProgress(
  goal: Pick<Goal, "confirmed" | "current_amount" | "target_amount">,
) {
  if (!goal.confirmed || goal.target_amount <= 0) return null;
  return Math.min(
    100,
    Math.max(0, (goal.current_amount / goal.target_amount) * 100),
  );
}

export function contributionPerOrder(
  total: number | null,
  costs: number | null,
  feePercentage: number | null,
  feeAmount: number | null,
) {
  if (total === null || costs === null) return null;
  const percentageFee =
    feePercentage === null ? null : total * (feePercentage / 100);
  if (feePercentage !== null && feeAmount !== null) return null;
  const fees = feeAmount ?? percentageFee ?? 0;
  return total - costs - fees;
}

export function templateContent(template: CatalogTemplate) {
  return (
    template.content &&
    typeof template.content === "object" &&
    !Array.isArray(template.content)
      ? template.content
      : {}
  ) as Record<string, unknown>;
}

export function stringList(value: unknown) {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === "string")
    : [];
}

export function productImageKey(product: Product | CatalogTemplate) {
  if ("content" in product) {
    const key = templateContent(product)["image_key"];
    return typeof key === "string" ? key : "hero";
  }
  const content = product.kit_contents;
  return product.collection === "PETS"
    ? product.kind === "kit" || (Array.isArray(content) && content.length > 0)
      ? "kit_pet"
      : "hero"
    : "escolar";
}

export function toLocalDateInput(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}
