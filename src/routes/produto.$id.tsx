import { createFileRoute } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { ImageCarousel } from "@/components/image-carousel";
import { Brand } from "@/components/brand";
import { Button } from "@/components/ui/button";
import { catalogPriceLabel } from "@/lib/business";
import { productImages } from "@/lib/media";
import { useCatalogProducts } from "@/lib/useCatalogProducts";

export const Route = createFileRoute("/produto/$id")({
  ssr: false,
  component: PublicProductPage,
});

function PublicProductPage() {
  const { id } = Route.useParams();
  const { products, isLoading, error } = useCatalogProducts();
  const product = products.find((item) => item.id === id);

  if (error) {
    return (
      <main role="alert" className="grid min-h-screen place-items-center bg-[#FDFDC9] px-4 text-[#3B2054]">
        <p>{error}</p>
      </main>
    );
  }

  if (isLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#FDFDC9] px-4 text-[#3B2054]">
        <p>Carregando produto...</p>
      </main>
    );
  }

  if (!product) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#FDFDC9] px-4 text-[#3B2054]">
        <div className="text-center">
          <p className="text-xl font-extrabold">Produto não encontrado</p>
          <a href="/loja" className="mt-4 inline-block underline">
            Voltar à vitrine
          </a>
        </div>
      </main>
    );
  }

  const images = productImages(product);

  return (
    <main className="min-h-screen bg-[#FDFDC9] text-[#3B2054]">
      <header className="border-b border-[#C69FD5]/40 bg-white/70 px-4 py-4 sm:px-8">
        <div className="mx-auto max-w-6xl">
          <Brand to="/loja" />
        </div>
      </header>
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-8 sm:px-8 lg:grid-cols-2 lg:py-12">
        <ImageCarousel
          images={images}
          alt={product.name}
          className="aspect-square overflow-hidden rounded-3xl border border-[#C69FD5]/40 bg-white"
          imageClassName="size-full object-cover"
        />
        <section className="self-center">
          <a
            href="/loja"
            className="mb-6 inline-flex items-center gap-2 text-sm font-bold hover:underline"
          >
            <ArrowLeft className="size-4" />
            Voltar à vitrine
          </a>
          <h1 className="text-3xl font-extrabold sm:text-4xl">
            {product.name}
          </h1>
          <p className="mt-4 text-2xl font-extrabold">{catalogPriceLabel(product)}</p>
          <p className="mt-3 text-sm text-[#3B2054]/70">
            Imagem meramente ilustrativa. Cores e detalhes combinados com o cliente.
          </p>
          {product.is_b2b && (
            <p className="mt-2 text-sm text-[#3B2054]/70">
              Arte e amostra devem ser aprovadas antes do início da produção.
            </p>
          )}
          <p className="mt-6 whitespace-pre-line leading-relaxed text-[#3B2054]/80">
            {product.description}
          </p>
          {product.dimensions && (
            <p className="mt-4 text-sm">
              <strong>Medidas:</strong> {product.dimensions}
            </p>
          )}
          {product.material && (
            <p className="mt-2 text-sm">
              <strong>Material:</strong> {product.material}
            </p>
          )}
          <Button
            asChild
            className="mt-8 bg-[#3B2054] text-white hover:bg-[#3B2054]/90"
          >
            <a href="/loja">Continuar comprando</a>
          </Button>
        </section>
      </div>
    </main>
  );
}
