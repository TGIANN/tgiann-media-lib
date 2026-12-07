import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import { portalContainer } from "@/components/ui/portal";
import { SIDE_GAP } from "@/components/ui/sideGap";

export function TooltipProvider(props: ComponentProps<typeof TooltipPrimitive.Provider>) {
  return <TooltipPrimitive.Provider {...props} />;
}

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  /** Hide without unmounting the trigger */
  disabled?: boolean;
  className?: string;
}

/** Small dark label on hover (350 ms delay via TooltipProvider in App) */
export function Tooltip({ content, children, side = "top", disabled, className }: TooltipProps) {
  if (disabled || content === null || content === undefined || content === "") return <>{children}</>;
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal container={portalContainer()}>
        <TooltipPrimitive.Content
          side={side}
          sideOffset={0}
          collisionPadding={8}
          className={cn(
            SIDE_GAP,
            "hs-active z-50 max-w-[32vh] rounded-input border border-hs-fill-08 bg-hs-control px-[0.9vh] py-[0.5vh] text-hs-caption text-hs-text data-[state=closed]:animate-hs-fade-out data-[state=delayed-open]:animate-hs-fade data-[state=instant-open]:animate-hs-fade",
            className
          )}
        >
          {content}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}
