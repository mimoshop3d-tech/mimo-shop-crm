import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { PanelShell } from "@/components/panel/shell";
import { DashboardPage } from "@/components/panel/dashboard";

export const Route = createFileRoute("/_authenticated/painel/")({
  head: () => ({
    meta: [
      { title: "Painel da vendedora — Mimo Shop — Impressão 3D" },
      { name: "description", content: "Visão geral privada do negócio de impressão 3D." },
      { property: "og:title", content: "Painel da vendedora — Mimo Shop — Impressão 3D" },
      { property: "og:description", content: "Visão geral privada do negócio de impressão 3D." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PanelOverview,
});

function PanelOverview() {
  const [month, setMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  });

  return (
    <PanelShell>
      <DashboardPage month={month} onMonthChange={setMonth} />
    </PanelShell>
  );
}
