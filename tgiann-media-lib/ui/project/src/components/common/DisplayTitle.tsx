import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface DisplayTitleProps {
  children: ReactNode;
  /** xl = page title (42px), lg = house name (22px), md = card title, sm = admin bar (14px) */
  size?: "xl" | "lg" | "md" | "sm";
  as?: "h1" | "h2" | "h3" | "span";
  className?: string;
}

const sizes = {
  xl: "text-hs-title",
  lg: "text-hs-name",
  md: "text-hs-subtitle",
  sm: "text-hs-label",
};

/** Agrandir uppercase display text */
export function DisplayTitle({ children, size = "xl", as: Tag = "h1", className }: DisplayTitleProps) {
  return <Tag className={cn("m-0 font-display leading-none text-hs-text uppercase", sizes[size], className)}>{children}</Tag>;
}
