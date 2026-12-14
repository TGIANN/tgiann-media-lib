import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { cn } from "@/lib/utils";
import { SPRING } from "@/lib/motion";
import { CircleCheckIcon, CircleExclamationIcon, CircleInfoIcon, TriangleExclamationIcon, type IconComponent } from "@/components/icons";
import { onToast } from "@/components/common/toastBus";
import type { NotifyType } from "@/types/media";

interface ToastItem {
  id: number;
  text: string;
  type: NotifyType;
}

const MAX_TOASTS = 5;
const DEFAULT_TIME = 4000;

let nextId = 1;

/** Type = edge color + icon, never color alone */
const TONES: Record<string, { edge: string; icon: IconComponent; iconColor: string }> = {
  success: {
    edge: "border-l-hs-accent",
    icon: CircleCheckIcon,
    iconColor: "text-hs-accent",
  },
  error: {
    edge: "border-l-hs-danger",
    icon: CircleExclamationIcon,
    iconColor: "text-hs-danger",
  },
  warning: {
    edge: "border-l-hs-warning",
    icon: TriangleExclamationIcon,
    iconColor: "text-hs-warning",
  },
  info: {
    edge: "border-l-hs-text-40",
    icon: CircleInfoIcon,
    iconColor: "text-hs-text-60",
  },
};

/** Top-center toasts: core notify mirror while a housing surface is open + action errors */
export function ToastHost() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    const timers = new Set<number>();
    const off = onToast((toast) => {
      if (!toast.text) return;
      const id = nextId++;
      setToasts((prev) => [...prev.slice(-(MAX_TOASTS - 1)), { id, text: toast.text, type: toast.type ?? "info" }]);
      const timer = window.setTimeout(() => {
        timers.delete(timer);
        setToasts((prev) => prev.filter((item) => item.id !== id));
      }, toast.time ?? DEFAULT_TIME);
      timers.add(timer);
    });
    return () => {
      off();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-[9vh] z-[70] flex flex-col items-center gap-[0.8vh]">
      <AnimatePresence initial={false}>
        {toasts.map((toast) => {
          const tone = TONES[toast.type] ?? TONES.info;
          const Icon = tone.icon;
          return (
            <motion.div
              key={toast.id}
              layout="position"
              initial={{ opacity: 0, y: -16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{
                opacity: 0,
                y: -10,
                scale: 0.97,
                transition: { duration: 0.15 },
              }}
              transition={SPRING}
              className={cn(
                "flex max-w-[44vh] items-start gap-[0.9vh] rounded-input border-l-[0.4vh] bg-hs-dialog px-[1.5vh] py-[1vh] text-hs-label text-hs-text [box-shadow:0_1vh_2.4vh_rgba(0,0,0,0.45),inset_0_0.1vh_0_rgba(255,255,255,0.06)]",
                tone.edge,
              )}
            >
              <Icon className={cn("mt-[0.15vh] size-[1.4vh] shrink-0", tone.iconColor)} />
              <span className="min-w-0">{toast.text}</span>
            </motion.div>
          );
        })}
      </AnimatePresence>
    </div>
  );
}
