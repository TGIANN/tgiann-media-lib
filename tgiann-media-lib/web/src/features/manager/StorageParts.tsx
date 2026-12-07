import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { IconComponent } from "@/components/icons";
import { useLang } from "@/hooks/useLang";
import type { ScriptStorage } from "@/types/media";

/** Small uppercase heading above a group of cards */
export function GroupTitle({ children }: { children: ReactNode }) {
  return <span className="px-[0.4vh] text-hs-caption font-semibold text-hs-text-50 uppercase">{children}</span>;
}

interface ProviderCardProps {
  icon: IconComponent;
  title: string;
  description: string;
  active: boolean;
}

/** One storage option; the configured one carries the accent border and the active pill */
export function ProviderCard({ icon: Icon, title, description, active }: ProviderCardProps) {
  const t = useLang();
  return (
    <div
      className={cn(
        "flex min-w-0 flex-col gap-[1vh] rounded-card border p-[1.4vh]",
        active ? "border-hs-accent-50 bg-hs-accent-15" : "border-hs-border-soft bg-hs-fill-03"
      )}
    >
      <div className="flex items-center justify-between gap-[1vh]">
        <span className={cn("flex size-[3.4vh] items-center justify-center rounded-md", active ? "bg-hs-accent text-hs-on-accent" : "bg-hs-fill-06 text-hs-text-50")}>
          <Icon className="size-[1.5vh]" />
        </span>
        {active && (
          <span className="flex h-[2.2vh] items-center rounded-full bg-hs-accent px-[0.9vh] text-hs-caption font-bold text-hs-on-accent uppercase">
            {t("UI_STORAGE_ACTIVE")}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-[0.4vh]">
        <span className={cn("text-hs-label font-bold", active ? "text-hs-text" : "text-hs-text-60")}>{title}</span>
        <span className="text-hs-caption leading-snug text-hs-text-50">{description}</span>
      </div>
    </div>
  );
}

interface ScriptStorageListProps {
  /** null while the info loads */
  scripts: ScriptStorage[] | null;
  labels: Record<string, { icon: IconComponent; label: string }>;
}

/** Every script of config.mediaStorage.scripts: its name, where it saves and the folder of an upload provider */
export function ScriptStorageList({ scripts, labels }: ScriptStorageListProps) {
  const t = useLang();

  if (scripts === null) {
    return <div className="h-[9vh] animate-pulse rounded-card border border-hs-border-soft bg-hs-fill-03" />;
  }
  if (scripts.length === 0) {
    return <span className="rounded-card border border-hs-border-soft bg-hs-fill-03 p-[1.4vh] text-hs-caption text-hs-text-50">{t("UI_STORAGE_NO_SCRIPTS")}</span>;
  }

  return (
    <div className="flex flex-col overflow-hidden rounded-card border border-hs-border-soft bg-hs-fill-03">
      {scripts.map((script, index) => {
        const provider = labels[script.provider];
        const Icon = provider?.icon;
        return (
          <div key={script.resource} className={cn("flex h-[4.4vh] items-center gap-[1.2vh] px-[1.4vh]", index > 0 && "border-t border-hs-border-soft")}>
            <span className="min-w-0 flex-1 truncate font-mono text-hs-label text-hs-text" title={script.resource}>
              {script.resource}
            </span>
            {script.provider !== "server" && script.path !== "" && (
              <span className="max-w-[30vh] shrink-0 truncate text-hs-caption text-hs-text-50" title={script.path}>
                {t("UI_STORAGE_PATH", script.path)}
              </span>
            )}
            <span className="flex h-[2.4vh] shrink-0 items-center gap-[0.6vh] rounded-full bg-hs-fill-06 px-[0.9vh] text-hs-caption text-hs-text-60">
              {Icon && <Icon className="size-[1.1vh]" />}
              {provider?.label ?? script.provider}
            </span>
          </div>
        );
      })}
    </div>
  );
}

interface StatTileProps {
  icon: IconComponent;
  value: number | null;
  label: string;
  hint: string;
  tone?: "default" | "warning";
}

/** Count tile: big number, what it counts and where it comes from */
export function StatTile({ icon: Icon, value, label, hint, tone = "default" }: StatTileProps) {
  return (
    <div className="flex min-w-0 items-center gap-[1.2vh] rounded-card border border-hs-border-soft bg-hs-fill-03 p-[1.4vh]">
      <span className={cn("flex size-[4vh] shrink-0 items-center justify-center rounded-md bg-hs-fill-06", tone === "warning" && (value ?? 0) > 0 ? "text-hs-warning" : "text-hs-text-50")}>
        <Icon className="size-[1.7vh]" />
      </span>
      <div className="flex min-w-0 flex-col gap-[0.3vh]">
        <span className="text-hs-subtitle font-bold text-hs-text tabular-nums">{value ?? "-"}</span>
        <span className="truncate text-hs-label text-hs-text">{label}</span>
        <span className="truncate text-hs-caption text-hs-text-50">{hint}</span>
      </div>
    </div>
  );
}
