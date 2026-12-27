import type { SyntheticEvent } from "react";

export const MEDIA_FALLBACK = "/produtos/kits/placeholder.svg";

export async function readImageFiles(files: FileList | File[]) {
  return Promise.all(
    Array.from(files).map(async (file) => {
      if (!file.type.startsWith("image/")) {
        throw new Error(`${file.name} não é uma imagem válida.`);
      }
      const bitmap = await createImageBitmap(file);
      const scale = Math.min(1, 1000 / Math.max(bitmap.width, bitmap.height));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        bitmap.close();
        throw new Error("Não foi possível processar as imagens neste navegador.");
      }
      context.fillStyle = "#FDFDC9";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      bitmap.close();
      const compressed = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => (blob ? resolve(blob) : reject(new Error(`Falha ao processar ${file.name}.`))),
          "image/jpeg",
          0.82,
        );
      });
      canvas.width = 0;
      canvas.height = 0;
      return new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
          typeof reader.result === "string"
            ? resolve(reader.result)
            : reject(new Error(`Não foi possível ler ${file.name}.`));
        reader.onerror = () => reject(reader.error ?? new Error(`Falha ao ler ${file.name}.`));
        reader.readAsDataURL(compressed);
      });
    }),
  );
}

export function clipboardImageFiles(clipboard: DataTransfer) {
  const files = Array.from(clipboard.files).filter((file) => file.type.startsWith("image/"));
  if (files.length > 0) return files;
  return Array.from(clipboard.items)
    .filter((item) => item.kind === "file" && item.type.startsWith("image/"))
    .map((item) => item.getAsFile())
    .filter((file): file is File => file !== null);
}

export function productImages(product: {
  images?: unknown;
  image?: unknown;
  image_url?: unknown;
  coverImage?: unknown;
  photoUrls?: unknown;
  photo_urls?: unknown;
}) {
  if (Array.isArray(product.images)) {
    return product.images.filter((image): image is string => typeof image === "string" && !!image);
  }
  const cover = [product.image_url, product.coverImage, product.image].find(
    (image): image is string => typeof image === "string" && !!image,
  );
  const remaining = Array.isArray(product.photo_urls)
    ? product.photo_urls
    : Array.isArray(product.photoUrls)
      ? product.photoUrls
      : [];
  return [
    ...(cover ? [cover] : []),
    ...remaining.filter((image): image is string => typeof image === "string" && !!image),
  ];
}

export function mediaPath(path: string) {
  if (!path.startsWith("/") || path.startsWith("//")) {
    throw new Error("O caminho da mídia deve começar com uma única barra.");
  }
  return encodeURI(path).replaceAll("&", "%26").replaceAll("#", "%23").replaceAll("?", "%3F");
}

export function mediaSource(source: string) {
  if (source.startsWith("data:image/")) return source;
  if (source.startsWith("https://") || source.startsWith("http://")) {
    const url = new URL(source);
    if (url.protocol !== "https:" && url.protocol !== "http:") {
      throw new Error("A imagem deve usar HTTP ou HTTPS.");
    }
    return source;
  }
  return mediaPath(source);
}

export const media = {
  logo: mediaPath("/Logo mimo/logo.mimo.png"),
  favicon: `${mediaPath("/ref/FIVECON.png")}?v=2`,
  hero: mediaPath("/KITS/estudiokit.jpeg"),
  homeCollage: [
    mediaPath("/KITS/estudiokit.jpeg"),
    mediaPath("/KITS/mimoderuakit.jpeg"),
    mediaPath("/KITS/dia&noitekit.jpeg"),
    mediaPath("/produtos/kits/Identificadores.lápis.jpeg"),
  ] as const,
  escolar: mediaPath("/KITS/estudiokit.jpeg"),
  kit_pet: mediaPath("/KITS/mimoderuakit.jpeg"),
  empreendedores: [
    mediaPath("/produtos/kits/Empreendedores/capacete.abridor.jpeg"),
    mediaPath("/produtos/kits/Empreendedores/fechatudo.jpeg"),
    mediaPath("/produtos/kits/Empreendedores/porta.anel.jpeg"),
    mediaPath("/produtos/kits/Empreendedores/porta.whey.jpeg"),
    mediaPath("/produtos/kits/Empreendedores/portaremedio.jpeg"),
  ] as const,
  references: [
    mediaPath("/ref/homepage.jpeg"),
    mediaPath("/ref/empreendpage.jpeg"),
    mediaPath("/ref/box.jpeg"),
    mediaPath("/ref/Gemini_Generated_Image (19).jpeg"),
    mediaPath("/ref/refcollor.png"),
  ] as const,
};

export function conceptImage(key: string) {
  if (key === "escolar") return media.escolar;
  if (key === "kit_pet") return media.kit_pet;
  return media.hero;
}

export function applyMediaFallback(event: SyntheticEvent<HTMLImageElement>) {
  const image = event.currentTarget;
  if (image.dataset["fallbackApplied"] === "true") {
    image.hidden = true;
    return;
  }
  image.dataset["fallbackApplied"] = "true";
  image.src = MEDIA_FALLBACK;
}
