export type KitCollection = "PETS" | "VOLTA ÀS AULAS";

export type InitialKit = {
  id: string;
  name: string;
  collection: KitCollection;
  imageUrl: string;
  description: string;
  components: readonly string[];
  price: number | null;
  costEstimate: { min: number; max: number };
  tags: readonly string[];
  status: "published" | "draft";
  pending?: string;
  personalization?: "petName" | "firstName";
  photoUrls?: readonly string[];
  colorImages?: Readonly<Partial<Record<string, string>>>;
};

const customizable =
  "Tudo é 100% personalizável. A imagem é meramente ilustrativa; cores e detalhes são definidos com você.";

export const initialKits = [
  {
    id: "box-estudio-ceu",
    name: "Box Estúdio — Edição Céu",
    collection: "VOLTA ÀS AULAS",
    imageUrl: "/KITS/estudiokit.jpeg",
    description: `${customizable} Linha Material Escolar.`,
    components: [
      "1 porta-treco escolar",
      "1 plaquinha com nome",
      "3 chaveiros do Modelo 2",
      "10 identificadores de lápis",
    ],
    price: null,
    costEstimate: { min: 50, max: 75 },
    tags: ["Kits", "Escolar"],
    status: "published",
    personalization: "firstName",
  },
  {
    id: "racao-em-dia-passeio-mesa",
    name: "Ração em Dia — Kit Passeio & Mesa",
    collection: "PETS",
    imageUrl: "/KITS/dia&noitekit.jpeg",
    description: `${customizable} Linha Pet.`,
    components: ["Kit Pet personalizável"],
    price: null,
    costEstimate: { min: 42, max: 64 },
    tags: ["Kits", "PET"],
    status: "published",
    personalization: "petName",
  },
  {
    id: "mimo-de-rua-pocket",
    name: "Mimo de Rua — Edição Pocket",
    collection: "PETS",
    imageUrl: "/KITS/mimoderuakit.jpeg",
    description: `${customizable} Linha Pet.`,
    components: ["Kit Pet personalizável"],
    price: null,
    costEstimate: { min: 24, max: 38 },
    tags: ["Kits", "PET"],
    status: "published",
    personalization: "petName",
  },
  {
    id: "hall-do-tutor-casa-rango",
    name: "Hall do Tutor — Casa & Rango",
    collection: "PETS",
    imageUrl: "/KITS/Gemini_Generated_Image (21).jpeg",
    description: `${customizable} Linha Pet.`,
    components: ["Kit Pet personalizável"],
    price: null,
    costEstimate: { min: 42, max: 64 },
    tags: ["Kits", "PET"],
    status: "published",
    personalization: "petName",
  },
  {
    id: "cronos-rex-kit-escolar",
    name: "Cronos Rex — Kit Escolar",
    collection: "VOLTA ÀS AULAS",
    imageUrl: "/KITS/Gemini_Generated_Image (21).jpeg",
    description: `${customizable} Linha Material Escolar.`,
    components: [
      "1 porta-treco escolar",
      "1 plaquinha com nome",
      "3 chaveiros Dino articulado",
      "10 identificadores de lápis",
    ],
    price: null,
    costEstimate: { min: 50, max: 75 },
    tags: ["Kits", "Escolar"],
    status: "published",
    personalization: "firstName",
    pending:
      "Adicionar fotos reais da composição do Cronos Rex e confirmar modelos antes de divulgar.",
  },
  {
    id: "coleira-companhia-box-completo",
    name: "Coleira & Companhia — Box Completo",
    collection: "PETS",
    imageUrl: "/KITS/coleira&companhiakit.jpeg",
    description: `${customizable} Linha Pet.`,
    components: ["Kit Pet personalizável"],
    price: null,
    costEstimate: { min: 42, max: 64 },
    tags: ["Kits", "PET"],
    status: "published",
    personalization: "petName",
  },
] as const satisfies readonly InitialKit[];
