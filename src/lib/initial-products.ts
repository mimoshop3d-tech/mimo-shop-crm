export type InitialProduct = {
  id: string;
  name: string;
  collection: "PETS" | "VOLTA ÀS AULAS";
  imageUrl: string;
  description: string;
  components: readonly string[];
  price: number | null;
  costEstimate: { min: number; max: number };
  tags: readonly string[];
  status: "published" | "draft";
  pending?: string;
  requiresPetName?: boolean;
  personalization?: "petName" | "firstName";
  photoUrls?: readonly string[];
  colorImages?: Readonly<Partial<Record<string, string>>>;
  packageOptions?: readonly PackageOption[];
};

export type PackageOption = {
  label: string;
  quantity: number;
  price: number | null;
  budgetOnly?: boolean;
};

const customizable =
  "Tudo é 100% personalizável. A imagem é meramente ilustrativa; cores e detalhes são definidos com você.";

export const initialProducts = [
  {
    id: "chaveiro-nome-personalizavel",
    name: "Chaveiro Nome Personalizável",
    collection: "VOLTA ÀS AULAS",
    imageUrl: "/produtos/kits/chaveiroceu.jpeg",
    description: `${customizable} Mimo avulso personalizável com nome.`,
    components: ["Chaveiro personalizado"],
    price: null,
    costEstimate: { min: 12, max: 18 },
    tags: ["Avulsos", "Escolar"],
    status: "published",
    personalization: "firstName",
  },
  {
    id: "chaveiro-estrela-pingente",
    name: "Chaveiro Estrela / Pingente",
    collection: "VOLTA ÀS AULAS",
    imageUrl: "/produtos/kits/Chaveirostar.jpeg",
    description: `${customizable} Chaveiro ou pingente avulso.`,
    components: ["Chaveiro ou pingente"],
    price: null,
    costEstimate: { min: 6, max: 10 },
    tags: ["Avulsos", "Escolar"],
    status: "published",
    personalization: "firstName",
  },
  {
    id: "identificadores-lapis",
    name: "Identificadores de Lápis Personalizáveis",
    collection: "VOLTA ÀS AULAS",
    imageUrl: "/produtos/kits/Identificadores.lápis.jpeg",
    description: `${customizable} Informe o nome ou a lista de nomes desejada.`,
    components: ["Identificadores de lápis"],
    price: null,
    costEstimate: { min: 10, max: 16 },
    tags: ["Avulsos", "Escolar"],
    status: "published",
    personalization: "firstName",
    packageOptions: [
      { label: "Kit com 10 unidades", quantity: 10, price: null },
      { label: "Kit com 20 unidades", quantity: 20, price: null },
    ],
  },
  {
    id: "indicador-refeicao-pet",
    name: "Indicador de Refeição Pet — Almoço & Janta",
    collection: "PETS",
    imageUrl: "/produtos/kits/refeiçaopet.jpeg",
    description: `${customizable} Indicador visual para a rotina de refeição do pet.`,
    components: ["Indicador de refeição"],
    price: null,
    costEstimate: { min: 7, max: 12 },
    tags: ["Avulsos", "PET"],
    status: "published",
    personalization: "petName",
  },
  {
    id: "ganchos-parede-pet",
    name: "Ganchos de Parede Pet",
    collection: "PETS",
    imageUrl: "/produtos/kits/Gancho.parede.jpeg",
    description: `${customizable} Ganchos avulsos para acessórios do pet.`,
    components: ["Ganchos de parede"],
    price: null,
    costEstimate: { min: 18, max: 28 },
    tags: ["Avulsos", "PET"],
    status: "published",
  },
  {
    id: "porta-treco-escolar-personalizado",
    name: "Porta-Treco Escolar Personalizado",
    collection: "VOLTA ÀS AULAS",
    imageUrl: "/produtos/kits/placeholder.svg",
    description: `${customizable} Envie uma foto real deste produto pelo painel antes de publicar a vitrine.`,
    components: ["Porta-treco escolar personalizado"],
    price: null,
    costEstimate: { min: 12, max: 20 },
    tags: ["Avulsos", "Escolar"],
    status: "published",
    personalization: "firstName",
  },
  {
    id: "chaveiros-identificadores-trio",
    name: "Chaveiros Identificadores — trio",
    collection: "VOLTA ÀS AULAS",
    imageUrl: "/produtos/kits/chaveiroceu.jpeg",
    description: `${customizable} Trio com as opções Dinossauro Articulado, Modelo 2 e Modelo 3. Fotos e identificação dos modelos precisam ser confirmadas no painel.`,
    components: ["3 chaveiros identificadores: Dinossauro Articulado, Modelo 2 e Modelo 3"],
    price: null,
    costEstimate: { min: 12, max: 20 },
    tags: ["Avulsos", "Escolar"],
    status: "published",
    personalization: "firstName",
  },
  {
    id: "chaveiro-nome-pet-trio",
    name: "Chaveiro Nome Personalizável — trio",
    collection: "PETS",
    imageUrl: "/produtos/kits/chaveiroceu.jpeg",
    description: `${customizable} Informe o nome do pet, a cor e o modelo desejado. Fotos e identificação dos modelos podem ser atualizadas no painel.`,
    components: ["Trio de chaveiros com nome do pet"],
    price: null,
    costEstimate: { min: 12, max: 20 },
    tags: ["Avulsos", "PET"],
    status: "published",
    personalization: "petName",
  },
] as const satisfies readonly InitialProduct[];
