import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DoorOpenIcon } from "@/components/icons";
import { Button, type ButtonVariant } from "@/components/ui/button";
import { portalContainer } from "@/components/ui/portal";
import { useLang } from "@/hooks/useLang";

export type DialogSize = "sm" | "md" | "lg";

export interface DialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: ReactNode;
  description?: ReactNode;
  /** sm 348px confirm, md 456px form, lg 705px with an aside column */
  size?: DialogSize;
  /** modal = page scrim .6, admin = panel scrim .5, none = no scrim */
  scrim?: "modal" | "admin" | "none";
  /** Portal target; when set the scrim covers only that element (admin panel-scoped dialogs) */
  container?: HTMLElement | null;
  /** Left column of the lg layout (image well) */
  aside?: ReactNode;
  footer?: ReactNode;
  hideClose?: boolean;
  children?: ReactNode;
  className?: string;
}

const widths: Record<DialogSize, string> = {
  sm: "w-[32.2vh]",
  md: "w-[42.2vh]",
  lg: "w-[65.3vh]",
};

const scrims = {
  modal: "bg-hs-scrim-modal",
  admin: "bg-hs-scrim-admin",
  none: "bg-transparent",
};

/** Figma dialog: #1B1B1B, r .8vh, padding 1.1vh, Agrandir title, exit button top-right. Escape/outside click close via Radix */
export function Dialog({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  scrim = "modal",
  container,
  aside,
  footer,
  hideClose,
  children,
  className,
}: DialogProps) {
  const t = useLang();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal container={container ?? portalContainer()}>
        <DialogPrimitive.Overlay
          className={cn(
            "hs-active inset-0 z-40 flex items-center justify-center data-[state=closed]:animate-hs-fade-out data-[state=open]:animate-hs-fade",
            container ? "absolute" : "fixed",
            scrims[scrim]
          )}
        >
          <DialogPrimitive.Content
            onOpenAutoFocus={(event) => event.preventDefault()}
            className={cn(
              "flex max-h-[92vh] gap-[1.1vh] rounded-dialog bg-hs-dialog p-[1.1vh] text-hs-text outline-none [box-shadow:0_2.4vh_6vh_rgba(0,0,0,0.55)] data-[state=closed]:animate-hs-pop-out data-[state=open]:animate-hs-pop",
              widths[size],
              className
            )}
          >
            {aside && <div className="flex w-[22vh] shrink-0 overflow-hidden rounded-xs">{aside}</div>}
            <div className="flex min-w-0 flex-1 flex-col gap-[1.4vh]">
              <div className="flex items-start gap-[1vh]">
                <div className="flex min-w-0 flex-1 flex-col gap-[0.6vh] pt-[0.6vh]">
                  <DialogPrimitive.Title className="font-display text-hs-body leading-none uppercase">{title}</DialogPrimitive.Title>
                  {description ? (
                    <DialogPrimitive.Description className="max-w-[30vh] text-hs-caption text-hs-text-60">{description}</DialogPrimitive.Description>
                  ) : (
                    <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
                  )}
                </div>
                {!hideClose && (
                  <DialogPrimitive.Close asChild>
                    <Button variant="ghost-icon" size="icon" icon={DoorOpenIcon} aria-label={t("UI_CLOSE")} />
                  </DialogPrimitive.Close>
                )}
              </div>
              {children && <div className="flex min-h-0 flex-1 flex-col gap-[1vh]">{children}</div>}
              {footer}
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export interface DialogFooterProps {
  onCancel: () => void;
  onConfirm?: () => void;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  confirmVariant?: ButtonVariant;
  confirmDisabled?: boolean;
  /** Extra content between the two buttons (price, hint) */
  children?: ReactNode;
}

/** Figma dialog footer: CANCEL (grey rect) left, primary (accent rect) right */
export function DialogFooter({
  onCancel,
  onConfirm,
  confirmLabel,
  cancelLabel,
  confirmVariant = "accent",
  confirmDisabled,
  children,
}: DialogFooterProps) {
  const t = useLang();
  return (
    <div className="mt-auto flex items-center gap-[1vh]">
      <Button shape="rect" variant="grey" size="md" className="min-w-[7.9vh]" onClick={onCancel}>
        {cancelLabel ?? t("UI_CANCEL")}
      </Button>
      <div className="flex min-w-0 flex-1 items-center justify-center">{children}</div>
      {onConfirm && (
        <Button shape="rect" variant={confirmVariant} size="md" className="min-w-[7.9vh]" disabled={confirmDisabled} onClick={onConfirm}>
          {confirmLabel ?? t("UI_SAVE")}
        </Button>
      )}
    </div>
  );
}
