import { useEffect, useState } from "react";
import {
  listCatalogProducts,
  CATALOG_UPDATED_EVENT,
  type PublicCatalogProduct,
} from "@/lib/catalogSync";
import type { Product } from "@/lib/business";
import { isCatalogSupabaseConfigured, supabase } from "@/lib/supabase";

type CatalogProductsResult<IncludeUnpublished extends boolean> = {
  products: IncludeUnpublished extends true
    ? Product[]
    : PublicCatalogProduct[];
  isLoading: boolean;
  error: string | undefined;
};

export function useCatalogProducts(options: {
  includeUnpublished: true;
}): CatalogProductsResult<true>;
export function useCatalogProducts(options?: {
  includeUnpublished?: false;
}): CatalogProductsResult<false>;
export function useCatalogProducts({
  includeUnpublished = false,
}: {
  includeUnpublished?: boolean;
} = {}): CatalogProductsResult<boolean> {
  const [products, setProducts] = useState<Product[] | PublicCatalogProduct[]>(
    [],
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    let requestNumber = 0;

    async function refresh() {
      const currentRequest = ++requestNumber;
      try {
        const nextProducts = includeUnpublished
          ? await listCatalogProducts({ includeUnpublished: true })
          : await listCatalogProducts();
        if (active && currentRequest === requestNumber) {
          setProducts(nextProducts);
          setError(undefined);
        }
      } catch (loadError) {
        if (active && currentRequest === requestNumber) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Não foi possível carregar o catálogo.",
          );
        }
      } finally {
        if (active && currentRequest === requestNumber) setIsLoading(false);
      }
    }

    window.addEventListener(CATALOG_UPDATED_EVENT, refresh);
    const refreshVisibleTab = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refreshVisibleTab);
    void refresh();
    if (!isCatalogSupabaseConfigured) {
      return () => {
        active = false;
        window.removeEventListener(CATALOG_UPDATED_EVENT, refresh);
        window.removeEventListener("focus", refresh);
        document.removeEventListener("visibilitychange", refreshVisibleTab);
      };
    }

    const channel = supabase
      .channel("catalog-items-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "catalog_items" },
        () => void refresh(),
      )
      .subscribe((_status, subscriptionError) => {
        if (active && subscriptionError) {
          setError(
            `Não foi possível acompanhar atualizações do catálogo: ${subscriptionError.message}`,
          );
        }
      });

    return () => {
      active = false;
      window.removeEventListener(CATALOG_UPDATED_EVENT, refresh);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refreshVisibleTab);
      void supabase.removeChannel(channel);
    };
  }, [includeUnpublished]);

  return { products, isLoading, error };
}
