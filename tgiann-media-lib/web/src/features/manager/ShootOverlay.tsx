import { useState } from "react";
import { CameraRetroIcon } from "@/components/icons";
import { useLang } from "@/hooks/useLang";
import { useNuiMessage } from "@/hooks/useNuiMessage";
import type { ShootProgress } from "@/types/media";

/** Passive progress card while the studio shoot runs (Backspace stops it in game) */
export function ShootOverlay() {
  const t = useLang();
  const [progress, setProgress] = useState<ShootProgress | null>(null);

  useNuiMessage<ShootProgress | null>("shootProgress", (data) => {
    if (!data || typeof data.total !== "number") {
      setProgress(null);
      return;
    }
    setProgress({ done: Number(data.done) || 0, total: data.total, model: String(data.model ?? ""), manual: data.manual === true });
  });

  if (!progress) return null;
  const percent = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-[4vh] flex justify-center">
      <div className="flex w-[52vh] animate-hs-rise flex-col gap-[1vh] rounded-dialog border border-hs-border-soft bg-hs-surface p-[1.5vh] text-hs-text [box-shadow:0_1.2vh_3vh_rgba(0,0,0,0.5)]">
        <div className="flex items-center justify-between gap-[1vh]">
          <span className="flex items-center gap-[0.8vh] text-hs-label font-bold">
            <CameraRetroIcon className="size-[1.5vh] text-hs-accent" />
            {t("UI_SHOOT_PROGRESS", progress.done, progress.total)}
          </span>
          <span className="text-hs-caption text-hs-text-50">{t(progress.manual ? "UI_SHOOT_MANUAL_HINT" : "UI_SHOOT_CANCEL_HINT")}</span>
        </div>
        <div className="h-[0.8vh] overflow-hidden rounded-full bg-hs-control">
          <div className="h-full rounded-full bg-hs-accent transition-[width] duration-200" style={{ width: `${percent}%` }} />
        </div>
        <span className="truncate font-mono text-hs-caption text-hs-text-50">{progress.model}</span>
      </div>
    </div>
  );
}
