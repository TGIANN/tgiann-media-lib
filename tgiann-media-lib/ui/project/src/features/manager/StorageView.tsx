import { useEffect, useState } from "react";
import { ChartSimpleIcon, CircleInfoIcon, CommentsIcon, CloudArrowUpIcon, FolderOpenIcon, ImagesIcon, ServerIcon, TrashIcon, type IconComponent } from "@/components/icons";
import { useLang } from "@/hooks/useLang";
import { callNui } from "@/lib/nui";
import type { MigrationInfo, StorageProvider } from "@/types/media";
import { MigrationCard } from "./MigrationCard";
import { GroupTitle, ProviderCard, ScriptStorageList, StatTile } from "./StorageParts";
import { TopBar } from "./TopBar";

const PROVIDERS: { key: StorageProvider; icon: IconComponent; label: string; desc: string }[] = [
  { key: "fivemstats", icon: ChartSimpleIcon, label: "UI_PROVIDER_FIVEMSTATS", desc: "UI_PROVIDER_FIVEMSTATS_DESC" },
  { key: "server", icon: FolderOpenIcon, label: "UI_PROVIDER_SERVER", desc: "UI_PROVIDER_SERVER_DESC" },
  { key: "fivemanage", icon: CloudArrowUpIcon, label: "UI_PROVIDER_FIVEMANAGE", desc: "UI_PROVIDER_FIVEMANAGE_DESC" },
  { key: "discord", icon: CommentsIcon, label: "UI_PROVIDER_DISCORD", desc: "UI_PROVIDER_DISCORD_DESC" },
  { key: "custom", icon: ServerIcon, label: "UI_PROVIDER_CUSTOM", desc: "UI_PROVIDER_CUSTOM_DESC" },
];

/** Where every script saves (config.mediaStorage.scripts), what is stored and the move to Fivemanage */
export function StorageView() {
  const t = useLang();
  const [info, setInfo] = useState<MigrationInfo | null>(null);

  useEffect(() => {
    callNui("managerMigrateInfo")
      .then((res) => setInfo(res ?? null))
      .catch(() => {});
  }, []);

  const scripts = info?.scripts ?? [];
  const inUse = (provider: StorageProvider) => scripts.some((script) => script.provider === provider);
  const providerLabels = Object.fromEntries(PROVIDERS.map((provider) => [provider.key, { icon: provider.icon, label: t(provider.label) }]));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TopBar title={t("UI_TAB_STORAGE")} />
      <div className="flex h-[5.2vh] shrink-0 items-center gap-[2vh] border-b border-hs-border-soft bg-hs-surface px-[1.5vh]">
        <span className="flex min-w-0 flex-1 items-center gap-[0.8vh] text-hs-caption text-hs-text-50">
          <ServerIcon className="size-[1.3vh] shrink-0" />
          <span className="truncate">{t("UI_STORAGE_DESC")}</span>
        </span>
        <span className="flex shrink-0 items-center gap-[0.8vh] text-hs-caption text-hs-text-50">
          {t("UI_STORAGE_CONFIG_LABEL")}
          <span className="rounded-input bg-hs-control px-[0.8vh] py-[0.3vh] font-mono text-hs-text-60">{t("UI_STORAGE_CONFIG")}</span>
        </span>
      </div>
      <div className="hs-scroll flex min-h-0 flex-1 flex-col gap-[1.2vh] p-[1.5vh]">
        <GroupTitle>{t("UI_STORAGE_PROVIDER_TITLE")}</GroupTitle>
        <div className="grid grid-cols-2 gap-[1vh]">
          {PROVIDERS.map((provider) => (
            <ProviderCard key={provider.key} icon={provider.icon} title={t(provider.label)} description={t(provider.desc)} active={inUse(provider.key)} />
          ))}
        </div>
        <GroupTitle>{t("UI_STORAGE_SCRIPTS_TITLE")}</GroupTitle>
        <ScriptStorageList scripts={info ? scripts : null} labels={providerLabels} />
        <GroupTitle>{t("UI_STORAGE_STATS_TITLE")}</GroupTitle>
        <div className="grid grid-cols-3 gap-[1vh]">
          <StatTile icon={ImagesIcon} value={info?.pending ?? null} label={t("UI_STAT_LOCAL")} hint={t("UI_STAT_LOCAL_HINT")} />
          <StatTile icon={TrashIcon} value={info?.unused ?? null} label={t("UI_STAT_UNUSED")} hint={t("UI_STAT_UNUSED_HINT")} tone="warning" />
          <StatTile icon={CloudArrowUpIcon} value={info?.uploaded ?? null} label={t("UI_STAT_UPLOADED")} hint={t("UI_STAT_UPLOADED_HINT")} />
        </div>
        {info?.available ? (
          <MigrationCard info={info} />
        ) : (
          info && (
            <div className="flex items-center gap-[1.2vh] rounded-card border border-hs-border-soft bg-hs-fill-03 p-[1.4vh]">
              <span className="flex size-[3.4vh] shrink-0 items-center justify-center rounded-md bg-hs-fill-06 text-hs-text-50">
                <CircleInfoIcon className="size-[1.5vh]" />
              </span>
              <div className="flex min-w-0 flex-col gap-[0.3vh]">
                <span className="text-hs-label font-bold text-hs-text uppercase">{t("UI_MIGRATE_TITLE")}</span>
                <span className="text-hs-caption text-hs-text-50">{t("UI_MIGRATE_UNAVAILABLE")}</span>
              </div>
            </div>
          )
        )}
      </div>
    </div>
  );
}
