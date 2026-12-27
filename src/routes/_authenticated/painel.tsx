import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { readAuthorizedSellerSession } from "@/lib/sellerAuth";
import { clearAdminSession } from "@/lib/local-session";

export const Route = createFileRoute("/_authenticated/painel")({
  ssr: false,
  beforeLoad: async () => {
    const seller = await readAuthorizedSellerSession();
    if (!seller) {
      clearAdminSession();
      throw redirect({ to: "/entrar", search: { access: "denied" } });
    }
  },
  component: () => <Outlet />,
});
