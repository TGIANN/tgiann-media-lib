import type { MouseEvent } from "react";
import { cn } from "@/lib/utils";
import type { IconComponent } from "@/components/icons";
import { Tooltip } from "@/components/ui/tooltip";

export interface IconActionProps {
  icon: IconComponent;
  label: string;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
  tone?: "default" | "accent" | "danger";
  size?: "sm" | "md";
  disabled?: boolean;
  active?: boolean;
  className?: string;
}

const tones = {
  default: "text-hs-text-60 hover:text-hs-text",
  accent: "text-hs-accent",
  danger: "text-hs-danger",
};

/** Figma admin square action (26px, fill .06) with a tooltip */
export function IconAction({ icon: Icon, label, onClick, tone = "default", size = "sm", disabled, active, className }: IconActionProps) {
  return (
    <Tooltip content={label}>
      <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={(event) => {
          event.stopPropagation();
          onClick(event);
        }}
        className={cn(
          "flex shrink-0 cursor-pointer items-center justify-center rounded-input bg-hs-fill-06 transition-[background-color,color,transform,translate,scale,rotate] duration-150 hover:bg-hs-fill-12 active:scale-94 focus-visible:[box-shadow:0_0_0_0.2vh_var(--accent-a50)] disabled:pointer-events-none disabled:opacity-40",
          size === "sm" ? "size-[2.6vh]" : "size-[3.5vh]",
          active ? "bg-hs-accent-15 text-hs-accent" : tones[tone],
          className
        )}
      >
        <Icon className={size === "sm" ? "size-[1.3vh]" : "size-[1.5vh]"} />
      </button>
    </Tooltip>
  );
}
