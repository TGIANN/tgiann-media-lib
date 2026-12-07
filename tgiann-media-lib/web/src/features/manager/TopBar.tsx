import type { ReactNode } from "react";
import { DoorOpenIcon } from "@/components/icons";
import { DisplayTitle } from "@/components/common/DisplayTitle";
import { IconAction } from "@/components/common/IconAction";
import { useLang } from "@/hooks/useLang";
import { useCloseManager } from "./useCloseManager";

/** View header: display title left, view actions + close right */
export function TopBar({ title, children }: { title: ReactNode; children?: ReactNode }) {
  const t = useLang();
  const close = useCloseManager();
  return (
    <header className="flex h-[6vh] shrink-0 items-center gap-[1vh] border-b border-hs-border-soft bg-hs-surface px-[1.2vh]">
      <DisplayTitle size="sm" as="h2" className="min-w-0 flex-1 truncate">
        {title}
      </DisplayTitle>
      {children}
      <IconAction size="md" icon={DoorOpenIcon} label={t("UI_CLOSE")} onClick={close} />
    </header>
  );
}
