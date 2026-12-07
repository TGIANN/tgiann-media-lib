import { useState } from "react";
import { CheckIcon, CircleNotchIcon, CloudArrowUpIcon, TriangleExclamationIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { showToast } from "@/components/common/toastBus";
import { useLang } from "@/hooks/useLang";
import { useNuiMessage } from "@/hooks/useNuiMessage";
import { callNui, translateError } from "@/lib/nui";
import { cn } from "@/lib/utils";
import type { MigrationInfo, MigrationState } from "@/types/media";
import { useManagerContainer } from "./managerContainer";

type StepStatus = "waiting" | "running" | "done" | "error";

/** One row of the step list: status glyph, title, detail on the right */
function StepRow({ status, title, detail }: { status: StepStatus; title: string; detail?: string }) {
  const Icon = status === "done" ? CheckIcon : status === "error" ? TriangleExclamationIcon : status === "running" ? CircleNotchIcon : null;
  return (
    <div className="flex items-center gap-[1vh]">
      <span
        className={cn(
          "flex size-[2.4vh] shrink-0 items-center justify-center rounded-full border",
          status === "done" && "border-transparent bg-hs-accent text-hs-on-accent",
          status === "running" && "border-hs-accent-50 text-hs-accent",
          status === "error" && "border-transparent bg-hs-danger-15 text-hs-danger",
          status === "waiting" && "border-hs-border-soft text-hs-text-30"
        )}
      >
        {Icon && <Icon className={cn("size-[1.1vh]", status === "running" && "animate-spin")} />}
      </span>
      <span className={cn("min-w-0 flex-1 truncate text-hs-label", status === "waiting" ? "text-hs-text-40" : "text-hs-text")}>{title}</span>
      {detail && <span className="shrink-0 text-hs-caption text-hs-text-50 tabular-nums">{detail}</span>}
    </div>
  );
}

/** Move the images/ gallery photos of every script to Fivemanage: only with provider "fivemanage" and something to move (or a run on screen) */
export function MigrationCard({ info }: { info: MigrationInfo }) {
  const t = useLang();
  const container = useManagerContainer();
  const [state, setState] = useState<MigrationState | null>(info.state ?? null);
  const [confirming, setConfirming] = useState(false);

  useNuiMessage<MigrationState>("migrateState", (data) => {
    if (data) setState(data);
  });

  const running = state?.stage === "scan" || state?.stage === "upload";
  const finished = state?.stage === "done";
  if (!info.available || (!running && !finished && (info.pending ?? 0) === 0)) return null;

  const start = async () => {
    setConfirming(false);
    const res = (await callNui("managerMigrateStart").catch(() => null)) as { ok?: boolean; errKey?: string } | null;
    if (!res?.ok) showToast({ text: translateError(res?.errKey ?? "ERR_INVALID_REQUEST"), type: "error" });
  };

  const total = state?.total ?? info.pending ?? 0;
  const done = state?.done ?? 0;
  const percent = total > 0 ? Math.round((done / total) * 100) : finished ? 100 : 0;
  const stage = state?.stage ?? "idle";
  const scanStatus: StepStatus = stage === "idle" ? "waiting" : stage === "scan" ? "running" : "done";
  const uploadStatus: StepStatus = stage === "upload" ? "running" : stage === "done" ? ((state?.failed ?? 0) > 0 ? "error" : "done") : "waiting";

  return (
    <div className="flex shrink-0 flex-col gap-[1.2vh] rounded-field border border-hs-border-soft bg-hs-fill-03 p-[1.4vh]">
      <div className="flex items-center gap-[1.2vh]">
        <span className="flex size-[3.4vh] shrink-0 items-center justify-center rounded-md bg-hs-accent-15 text-hs-accent">
          <CloudArrowUpIcon className="size-[1.5vh]" />
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-[0.3vh]">
          <span className="text-hs-label font-bold text-hs-text uppercase">{t("UI_MIGRATE_TITLE")}</span>
          <span className="text-hs-caption text-hs-text-50">{t("UI_MIGRATE_DESC", info.pending ?? 0, info.unused ?? 0)}</span>
        </div>
        <Button shape="rect" size="md" icon={CloudArrowUpIcon} disabled={running || (info.pending ?? 0) === 0} onClick={() => setConfirming(true)}>
          {t(finished ? "UI_MIGRATE_AGAIN" : "UI_MIGRATE_START")}
        </Button>
      </div>
      {state && stage !== "idle" && (
        <div className="flex flex-col gap-[0.9vh] rounded-input bg-hs-ink-30 p-[1.2vh]">
          <StepRow status={scanStatus} title={t("UI_MIGRATE_STEP_SCAN")} detail={scanStatus === "done" ? t("UI_MIGRATE_FOUND", total) : undefined} />
          <StepRow status={uploadStatus} title={t("UI_MIGRATE_STEP_UPLOAD")} detail={stage === "scan" ? undefined : `${done} / ${total}`} />
          {stage === "upload" && (
            <div className="flex flex-col gap-[0.5vh] pl-[3.4vh]">
              <div className="h-[0.6vh] overflow-hidden rounded-full bg-hs-fill-08">
                <div className="h-full rounded-full bg-hs-accent transition-[width] duration-300" style={{ width: `${percent}%` }} />
              </div>
              {state.current && <span className="truncate font-mono text-hs-caption text-hs-text-50">{state.current}</span>}
            </div>
          )}
          <StepRow
            status={finished ? ((state.failed ?? 0) > 0 ? "error" : "done") : "waiting"}
            title={t("UI_MIGRATE_STEP_DONE")}
            detail={finished ? t("UI_MIGRATE_RESULT", state.moved, state.failed, state.unused) : undefined}
          />
        </div>
      )}
      <ConfirmDialog
        open={confirming}
        scrim="admin"
        container={container}
        tone="accent"
        icon={CloudArrowUpIcon}
        title={t("UI_MIGRATE_TITLE")}
        message={t("UI_MIGRATE_CONFIRM", info.pending ?? 0)}
        confirmLabel={t("UI_MIGRATE_START")}
        onCancel={() => setConfirming(false)}
        onConfirm={start}
      />
    </div>
  );
}
