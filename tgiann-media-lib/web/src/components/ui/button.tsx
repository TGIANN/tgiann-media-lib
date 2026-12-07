import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { SpinnerIcon, type IconComponent } from "@/components/icons";
import { Tooltip } from "@/components/ui/tooltip";

export type ButtonVariant = "accent" | "grey" | "outline" | "danger" | "ghost-icon";
export type ButtonSize = "sm" | "md" | "lg" | "icon";
export type ButtonShape = "pill" | "rect";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  /** pill = Figma page buttons, rect = dialog footer buttons (r .4vh) */
  shape?: ButtonShape;
  icon?: IconComponent;
  iconEnd?: IconComponent;
  /** Hover label; icon-only buttons (size "icon") fall back to their aria-label so a glyph is never unexplained */
  tooltip?: ReactNode;
  /** Action in flight: the icon turns into a spinner and the button is disabled */
  busy?: boolean;
  children?: ReactNode;
}

const base =
  "inline-flex shrink-0 cursor-pointer items-center justify-center gap-[0.8vh] whitespace-nowrap uppercase select-none transition-[background-color,color,border-color,opacity,transform,translate,scale,rotate] duration-150 active:scale-96 focus-visible:[box-shadow:0_0_0_0.2vh_var(--accent-a50)] disabled:pointer-events-none disabled:opacity-50";

const variants: Record<ButtonVariant, string> = {
  accent: "bg-hs-accent font-bold text-hs-on-accent hover:bg-hs-accent-strong",
  grey: "bg-hs-fill-20 font-bold text-hs-text-60 hover:bg-hs-fill-26 hover:text-hs-text",
  outline: "border border-hs-border-strong bg-transparent font-medium text-hs-text hover:bg-hs-fill-06",
  danger: "bg-hs-danger font-bold text-hs-text hover:bg-hs-danger-strong",
  "ghost-icon": "bg-hs-fill-06 text-hs-text-50 hover:bg-hs-fill-12 hover:text-hs-text",
};

const rectVariants: Partial<Record<ButtonVariant, string>> = {
  grey: "bg-hs-control font-medium text-hs-text-50 hover:bg-hs-control-hover hover:text-hs-text",
  accent: "bg-hs-accent font-medium text-hs-ink hover:bg-hs-accent-strong",
  danger: "bg-hs-danger font-medium text-hs-text hover:bg-hs-danger-strong",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-[3.1vh] px-[1.4vh] text-hs-caption",
  md: "h-[3.8vh] px-[1.5vh] text-hs-label",
  lg: "h-[4.6vh] px-[2.4vh] text-hs-body",
  icon: "size-[2.8vh] p-0 text-hs-label",
};

const iconSizes: Record<ButtonSize, string> = {
  sm: "size-[1.3vh]",
  md: "size-[1.5vh]",
  lg: "size-[1.8vh]",
  icon: "size-[1.5vh]",
};

/** Figma button: accent pill (dark text), grey pill, outline, danger, square ghost icon button */
export function Button({
  variant = "accent",
  size = "md",
  shape = "pill",
  icon: Icon,
  iconEnd: IconEnd,
  tooltip,
  busy,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  const rect = shape === "rect" || variant === "ghost-icon";
  const hint = tooltip ?? (size === "icon" ? rest["aria-label"] : undefined);
  const button = (
    <button
      type={type}
      className={cn(
        base,
        (rect && rectVariants[variant]) || variants[variant],
        sizes[size],
        rect ? "rounded-input" : "rounded-full",
        className
      )}
      disabled={disabled || busy}
      aria-busy={busy || undefined}
      {...rest}
    >
      {busy ? <SpinnerIcon spin className={iconSizes[size]} /> : Icon && <Icon className={iconSizes[size]} />}
      {children}
      {IconEnd && <IconEnd className={iconSizes[size]} />}
    </button>
  );
  return hint ? <Tooltip content={hint}>{button}</Tooltip> : button;
}
