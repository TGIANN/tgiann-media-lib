import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { BoxOpenIcon, type IconComponent } from "@/components/icons";
import { useLang } from "@/hooks/useLang";

export interface EmptyStateProps {
  icon?: IconComponent;
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** Placeholder for empty lists: muted icon tile, title, optional hint and action */
export function EmptyState({ icon: Icon = BoxOpenIcon, title, description, action, className }: EmptyStateProps) {
  const t = useLang();
  return (
    <div className={cn("flex flex-col items-center justify-center gap-[1vh] px-[2vh] py-[3vh] text-center", className)}>
      <span className="flex size-[5.6vh] items-center justify-center rounded-input bg-hs-fill-03">
        <Icon className="size-[2.6vh] text-hs-text-30" />
      </span>
      <span className="text-hs-body font-medium text-hs-text-70">{title ?? t("UI_EMPTY")}</span>
      {description && <span className="max-w-[34vh] text-hs-label text-hs-text-50">{description}</span>}
      {action}
    </div>
  );
}
