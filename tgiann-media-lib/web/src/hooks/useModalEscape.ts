import { useEffect, useEffectEvent } from "react";
import { pushEscape } from "@/lib/escapeStack";

/** Escape closes the most recently opened modal first (Radix dialogs handle their own Escape) */
export function useModalEscape(open: boolean, onClose: () => void) {
  const close = useEffectEvent(onClose);
  useEffect(() => {
    if (!open) return;
    return pushEscape("modal", () => close());
  }, [open]);
}
