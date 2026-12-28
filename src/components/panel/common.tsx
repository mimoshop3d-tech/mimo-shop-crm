import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { readPanelData, subscribePanelData } from "@/lib/local-panel";
import { cn } from "@/lib/utils";
import { statusLabels } from "@/lib/business";
import { readPanelProfile, subscribeLocalSession } from "@/lib/local-session";
import {
  CATALOG_SYNC_ERROR_EVENT,
  CATALOG_SYNC_SUCCESS_EVENT,
} from "@/lib/catalogSync";
import { catalogSupabaseConfigWarning } from "@/lib/supabase";

export function usePanelData() {
  const [data, setData] = useState(readPanelData);
  useEffect(() => subscribePanelData(() => setData(readPanelData())), []);
  return data;
}

export function usePanelAccess() {
  const [profile, setProfile] = useState(readPanelProfile);
  useEffect(
    () => subscribeLocalSession(() => setProfile(readPanelProfile())),
    [],
  );
  return { profile, canEdit: profile === "Isabela" };
}

export function usePanelRefresh() {
  return async () => {};
}

export function CatalogSyncNotice({
  loadError,
}: {
  loadError?: string | undefined;
} = {}) {
  const [syncError, setSyncError] = useState<string>();
  const configWarning = catalogSupabaseConfigWarning();

  useEffect(() => {
    const onSyncError = (event: Event) => {
      const detail = (event as CustomEvent<{ message?: string }>).detail;
      if (detail?.message) setSyncError(detail.message);
    };
    const clearSyncError = () => setSyncError(undefined);
    window.addEventListener(CATALOG_SYNC_ERROR_EVENT, onSyncError);
    window.addEventListener(CATALOG_SYNC_SUCCESS_EVENT, clearSyncError);
    return () => {
      window.removeEventListener(CATALOG_SYNC_ERROR_EVENT, onSyncError);
      window.removeEventListener(CATALOG_SYNC_SUCCESS_EVENT, clearSyncError);
    };
  }, []);

  const message = syncError ?? loadError ?? configWarning;
  if (!message) return null;

  return (
    <p
      role={syncError || loadError ? "alert" : "status"}
      className="mb-5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950"
    >
      {message}
    </p>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mb-8 grid grid-cols-1 items-end gap-4 sm:grid-cols-[minmax(0,1fr)_auto]">
      <div className="min-w-0">
        {eyebrow && (
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-primary">
            {eyebrow}
          </p>
        )}
        <h1 className="text-balance text-3xl font-extrabold tracking-tight sm:text-4xl">
          {title}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
          {description}
        </p>
      </div>
      {action && <div className="w-full sm:w-auto sm:shrink-0">{action}</div>}
    </div>
  );
}

export function StatCard({
  label,
  value,
  detail,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  detail?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "sage" | "caramel";
}) {
  return (
    <div
      className={cn(
        "rounded-3xl border bg-card p-5 card-shadow",
        tone === "sage" && "bg-secondary",
        tone === "caramel" && "bg-caramel text-caramel-foreground",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={cn(
            "text-sm font-semibold text-muted-foreground",
            tone === "caramel" && "text-caramel-foreground/80",
          )}
        >
          {label}
        </p>
        {icon && (
          <span
            className={cn(
              "grid size-9 place-items-center rounded-xl bg-muted text-muted-foreground",
              tone === "sage" && "bg-card/50 text-secondary-foreground",
              tone === "caramel" && "bg-card/20 text-caramel-foreground",
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="mt-4 font-display text-2xl font-extrabold tracking-tight">
        {value}
      </div>
      {detail && (
        <div
          className={cn(
            "mt-1 text-xs leading-relaxed text-muted-foreground",
            tone === "caramel" && "text-caramel-foreground/80",
          )}
        >
          {detail}
        </div>
      )}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full bg-muted px-2.5 py-1 text-xs font-bold text-muted-foreground",
        status === "published" && "bg-secondary text-secondary-foreground",
        status === "idea" && "bg-warning text-warning-foreground",
      )}
    >
      {statusLabels[status] ?? status}
    </span>
  );
}

export function PanelSection({
  title,
  description,
  action,
  children,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section className="rounded-3xl border bg-card p-5 card-shadow sm:p-6">
      <div className="mb-5 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="min-w-0">
          <h2 className="text-xl font-bold">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
      {children}
    </section>
  );
}
