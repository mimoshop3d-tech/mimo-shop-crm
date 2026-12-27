import { useEffect, useState } from "react";
import {
  listCatalogProducts,
  type PublicCatalogProduct,
} from "@/lib/catalogSync";
import {
  isCatalogSupabaseConfigured,
  supabase,
} from "@/lib/supabase";

export function useCatalogProducts() {
  const [products, setProducts] = useState<PublicCatalogProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    let requestNumber = 0;

    async function refresh() {
      const currentRequest = ++requestNumber;
      try {
        const nextProducts = await listCatalogProducts();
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

    void refresh();
    if (!isCatalogSupabaseConfigured) {
      return () => {
        active = false;
      };
    }

    const channel = supabase
      .channel("products-changes")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "products" },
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
      void supabase.removeChannel(channel);
    };
  }, []);

  return { products, isLoading, error };
}
