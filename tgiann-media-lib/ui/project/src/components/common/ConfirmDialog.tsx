import type { ReactNode } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { cn } from "@/lib/utils";
import { TrashIcon, type IconComponent } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { portalContainer } from "@/components/ui/portal";
import { useLang } from "@/hooks/useLang";

export interface ConfirmDialogProps {
  open: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  title: ReactNode;
  message?: ReactNode;
  confirmLabel?: ReactNode;
  cancelLabel?: ReactNode;
  /** danger = red icon + red confirm (delete), accent = accent confirm */
  tone?: "danger" | "accent";
  icon?: IconComponent;
  /** Disables both buttons while the action runs */
  busy?: boolean;
  /** Optional visual between the title and the message (item image, price) */
  children?: ReactNode;
  scrim?: "modal" | "admin";
  container?: HTMLElement | null;
}

/** Figma delete confirm: centered icon tile, title, message, pill Cancel + confirm */
export function ConfirmDialog({
  open,
  onCancel,
  onConfirm,
  title,
  message,
  confirmLabel,
  cancelLabel,
  tone = "danger",
  icon: Icon = TrashIcon,
  busy,
  children,
  scrim = "modal",
  container,
}: ConfirmDialogProps) {
  const t = useLang();
  return (
    <DialogPrimitive.Root open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogPrimitive.Portal container={container ?? portalContainer()}>
        <DialogPrimitive.Overlay
          className={cn(
            "hs-active inset-0 z-50 flex items-center justify-center data-[state=closed]:animate-hs-fade-out data-[state=open]:animate-hs-fade",
            container ? "absolute" : "fixed",
            scrim === "admin" ? "bg-hs-scrim-admin" : "bg-hs-scrim-modal"
          )}
        >
          <DialogPrimitive.Content
            onOpenAutoFocus={(event) => event.preventDefault()}
            className="flex w-[32.2vh] flex-col items-center gap-[1.1vh] rounded-dialog bg-hs-dialog px-[1.1vh] pt-[2.4vh] pb-[1.1vh] text-center text-hs-text outline-none [box-shadow:0_2.4vh_6vh_rgba(0,0,0,0.55)] data-[state=closed]:animate-hs-pop-out data-[state=open]:animate-hs-pop">
            <span className="flex size-[5.6vh] items-center justify-center rounded-input bg-hs-fill-03">
              <Icon className={cn("size-[2.8vh]", tone === "danger" ? "text-hs-danger" : "text-hs-accent")} />
            </span>
            <DialogPrimitive.Title className="mt-[0.4vh] text-hs-body font-medium">{title}</DialogPrimitive.Title>
            {children}
            <DialogPrimitive.Description className={cn("max-w-[30vh] text-hs-label text-hs-text-70", !message && "sr-only")}>
              {message ?? title}
            </DialogPrimitive.Description>
            <div className="mt-[1vh] flex w-full items-center justify-center gap-[0.8vh]">
              <Button variant="grey" size="sm" className="min-w-[10.6vh]" disabled={busy} onClick={onCancel}>
                {cancelLabel ?? t("UI_CANCEL")}
              </Button>
              <Button variant={tone === "danger" ? "danger" : "accent"} size="sm" className="min-w-[10.6vh]" disabled={busy} onClick={onConfirm}>
                {confirmLabel ?? t("UI_CONFIRM")}
              </Button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Overlay>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
