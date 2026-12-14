import type { NotifyPayload } from "@/types/media";

type ToastListener = (toast: NotifyPayload) => void;

const listeners = new Set<ToastListener>();

/** Shows a toast in ToastHost (notify mirror, action errors). Text is already translated */
export function showToast(toast: NotifyPayload | string) {
  const payload = typeof toast === "string" ? { text: toast } : toast;
  listeners.forEach((listener) => listener(payload));
}

export function onToast(listener: ToastListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
