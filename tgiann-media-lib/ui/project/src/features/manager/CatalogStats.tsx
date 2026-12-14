import { CameraIcon } from "@/components/icons";
import { useLang } from "@/hooks/useLang";
import { cn } from "@/lib/utils";

interface CatalogStatsProps {
  description: string;
  total: number;
  /** null until the photo list of this kind arrives */
  withPhoto: number | null;
}

/** Band under the top bar: what the view is for, then photo coverage (done / total, missing) with a thin bar */
export function CatalogStats({ description, total, withPhoto }: CatalogStatsProps) {
  const t = useLang();
  const missing = withPhoto === null ? null : Math.max(total - withPhoto, 0);
  const percent = withPhoto === null || total === 0 ? 0 : Math.round((withPhoto / total) * 100);

  return (
    <div className="flex h-[5.2vh] shrink-0 items-center gap-[2vh] border-b border-hs-border-soft bg-hs-surface px-[1.5vh]">
      <span className="flex min-w-0 flex-1 items-center gap-[0.8vh] text-hs-caption text-hs-text-50">
        <CameraIcon className="size-[1.3vh] shrink-0" />
        <span className="truncate">{description}</span>
      </span>
      <div className="flex shrink-0 items-center gap-[1.4vh]">
        <div className="flex w-[22vh] flex-col gap-[0.5vh]">
          <div className="flex items-baseline justify-between text-hs-caption">
            <span className="text-hs-text-50">{t("UI_STAT_PHOTOS")}</span>
            <span className="font-semibold text-hs-text tabular-nums">{withPhoto === null ? "-" : t("UI_STAT_PHOTOS_VALUE", withPhoto, total)}</span>
          </div>
          <div className="h-[0.5vh] overflow-hidden rounded-full bg-hs-fill-08">
            <div className="h-full rounded-full bg-hs-accent transition-[width] duration-300" style={{ width: `${percent}%` }} />
          </div>
        </div>
        {missing !== null && (
          <span
            className={cn(
              "flex h-[2.6vh] items-center rounded-full border px-[1vh] text-hs-caption font-semibold tabular-nums",
              missing > 0 ? "border-hs-warning text-hs-warning" : "border-hs-accent-50 text-hs-accent"
            )}
          >
            {missing > 0 ? t("UI_STAT_MISSING", missing) : t("UI_STAT_COMPLETE")}
          </span>
        )}
      </div>
    </div>
  );
}
