import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { IconComponent } from "@/components/icons";

export type TagPillVariant = "default" | "muted" | "accent" | "onAccent" | "danger";

export interface TagPillProps {
  children: ReactNode;
  variant?: TagPillVariant;
  icon?: IconComponent;
  size?: "sm" | "md";
  className?: string;
}

const variants: Record<TagPillVariant, string> = {
  default: "border-hs-border-strong text-hs-text",
  muted: "border-hs-border-strong text-hs-text-50",
  accent: "border-transparent bg-hs-accent text-hs-ink",
  onAccent: "border-hs-ink-30 text-hs-ink",
  danger: "border-hs-danger text-hs-danger",
};

/** Figma outline pill (MLO / PRIVATE / Owner / price tag) */
export function TagPill({ children, variant = "default", icon: Icon, size = "md", className }: TagPillProps) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center gap-[0.5vh] rounded-full border font-medium whitespace-nowrap uppercase",
        size === "md" ? "h-[2.8vh] px-[1.3vh] text-hs-label" : "h-[2.2vh] px-[0.9vh] text-hs-caption",
        Icon && "pl-[0.6vh]",
        variants[variant],
        className
      )}
    >
      {Icon && <Icon className={size === "md" ? "size-[1.6vh]" : "size-[1.2vh]"} />}
      {children}
    </span>
  );
}
