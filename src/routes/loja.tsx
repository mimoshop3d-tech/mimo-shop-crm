import { createFileRoute } from "@tanstack/react-router";
import { ImageCarousel } from "@/components/image-carousel";
import { Brand } from "@/components/brand";
import { catalogPriceLabel } from "@/lib/business";
import { productImages } from "@/lib/media";
import { usePanelData } from "@/components/panel/common";
import { useCatalogProducts } from "@/lib/useCatalogProducts";

export const Route = createFileRoute("/loja")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Vitrine — Mimo Shop — Impressão 3D" },
      {
        name: "description",
        content: "Produtos e kits personalizáveis da Mimo Shop.",
      },
    ],
  }),
  component: PublicStorePage,
});

function publicCollection(product: ReturnType<typeof useCatalogProducts>["products"][number]) {
  if (product.category === "Escolar") return "Kit Volta às Aulas";
  if (product.category === "Pet") return "Linha Pet";
  return product.category || "Avulsos";
}

function PublicStorePage() {
  const { storefront } = usePanelData();
  const { products: published, isLoading, error } = useCatalogProducts();
  const groups = [...new Set(published.map(publicCollection))];

  return (
    <main className="min-h-screen bg-[#FDFDC9] text-[#3B2054]">
      <header className="border-b border-[#C69FD5]/40 bg-white/70 px-4 py-4 sm:px-8">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Brand to="/loja" />
          <a
            href="/painel"
            className="rounded-full border border-[#C69FD5] px-4 py-2 text-sm font-bold hover:bg-[#C69FD5]/20"
          >
            Acessar painel
          </a>
        </div>
      </header>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-8">
        <section className="mb-10 rounded-3xl bg-[#C69FD5]/30 p-6 sm:p-10">
          <p className="text-xs font-extrabold uppercase tracking-[0.16em]">
            Mimo Shop · Impressão 3D
          </p>
          <h1 className="mt-3 text-3xl font-extrabold sm:text-5xl">
            {storefront?.brand_name || "Produtos feitos para você"}
          </h1>
          {storefront?.tagline && (
            <p className="mt-3 max-w-2xl text-lg">{storefront.tagline}</p>
          )}
          {storefront?.intro_text && (
            <p className="mt-2 max-w-2xl">{storefront.intro_text}</p>
          )}
        </section>
        {error ? (
          <p role="alert" className="rounded-2xl border border-[#C69FD5]/40 bg-white/70 p-8 text-center">
            {error}
          </p>
        ) : isLoading ? (
          <p className="rounded-2xl border border-[#C69FD5]/40 bg-white/70 p-8 text-center">
            Carregando produtos...
          </p>
        ) : published.length === 0 ? (
          <p className="rounded-2xl border border-[#C69FD5]/40 bg-white/70 p-8 text-center">
            A vitrine está sendo preparada. Volte em breve!
          </p>
        ) : (
          <div className="space-y-12">
            {groups.map((group) => (
              <section
                key={group}
                aria-labelledby={`public-collection-${group}`}
              >
                <h2
                  id={`public-collection-${group}`}
                  className="mb-5 text-2xl font-extrabold"
                >
                  {group}
                </h2>
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                  {published
                    .filter((product) => publicCollection(product) === group)
                    .map((product) => (
                      <article
                        key={product.id}
                        className="overflow-hidden rounded-3xl border border-[#C69FD5]/40 bg-white shadow-sm"
                      >
                        <ImageCarousel
                          images={productImages(product)}
                          alt={product.name}
                          className="aspect-square"
                          imageClassName="size-full object-cover"
                        />
                        <div className="p-5">
                          <h3 className="text-lg font-extrabold">
                            {product.name}
                          </h3>
                          <p className="mt-2 line-clamp-3 min-h-14 text-sm text-[#3B2054]/75">
                            {product.description}
                          </p>
                          <p className="mt-3 font-bold">{catalogPriceLabel(product)}</p>
                          <p className="mt-2 text-xs text-[#3B2054]/70">
                            Imagem meramente ilustrativa. Cores e detalhes combinados com o cliente.
                          </p>
                          {product.is_b2b && (
                            <p className="mt-2 text-xs text-[#3B2054]/70">
                              Arte e amostra devem ser aprovadas antes do início da produção.
                            </p>
                          )}
                          <a
                            href={`/produto/${encodeURIComponent(product.id)}`}
                            className="mt-4 inline-flex rounded-xl bg-[#3B2054] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#3B2054]/90"
                          >
                            Ver produto
                          </a>
                        </div>
                      </article>
                    ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
      <footer className="border-t border-[#C69FD5]/40 px-4 py-6 text-center text-sm text-[#3B2054]/70">
        Mimo Shop — Impressão 3D
      </footer>
    </main>
  );
}
