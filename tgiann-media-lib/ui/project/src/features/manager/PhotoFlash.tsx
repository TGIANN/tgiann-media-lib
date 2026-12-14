import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { CameraIcon, CheckIcon, TriangleExclamationIcon } from "@/components/icons";
import { useNuiMessage } from "@/hooks/useNuiMessage";
import { useLang } from "@/hooks/useLang";
import { SPRING } from "@/lib/motion";
import { cn } from "@/lib/utils";

interface PhotoFlashPayload {
  /** shot = the frame was captured (flash), saved / failed = the upload answer (thumbnail card) */
  stage: "shot" | "saved" | "failed";
  dataUri?: string;
}

interface PhotoCard {
  id: number;
  ok: boolean;
  dataUri?: string;
}

const CARD_MS = 2200;

/** Camera feedback of admin photos: a white flash when the frame is captured, then a small print of the photo in the corner */
export function PhotoFlash() {
  const t = useLang();
  const [flashId, setFlashId] = useState(0);
  const [card, setCard] = useState<PhotoCard | null>(null);
  const cardTimer = useRef<number | null>(null);
  const nextId = useRef(0);

  useNuiMessage<PhotoFlashPayload>("photoFlash", (data) => {
    if (!data) return;
    if (data.stage === "shot") {
      setFlashId((value) => value + 1);
      return;
    }
    nextId.current += 1;
    setCard({ id: nextId.current, ok: data.stage === "saved", dataUri: data.dataUri });
    if (cardTimer.current) window.clearTimeout(cardTimer.current);
    cardTimer.current = window.setTimeout(() => setCard(null), CARD_MS);
  });

  useEffect(
    () => () => {
      if (cardTimer.current) window.clearTimeout(cardTimer.current);
    },
    [],
  );

  return (
    <>
      <AnimatePresence>
        {flashId > 0 && (
          <motion.div
            key={flashId}
            className="pointer-events-none fixed inset-0 z-[80] bg-white"
            initial={{ opacity: 0.85 }}
            animate={{ opacity: 0 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          />
        )}
      </AnimatePresence>
      <AnimatePresence>
        {card && (
          <motion.div
            key={card.id}
            className="pointer-events-none fixed right-[2.8vh] bottom-[2.8vh] z-[81] flex w-[26vh] flex-col gap-[0.8vh] rounded-card border border-hs-border bg-hs-dialog p-[0.8vh] [box-shadow:0_2vh_5vh_rgba(0,0,0,0.55)]"
            initial={{ opacity: 0, y: 24, scale: 0.92, rotate: -3 }}
            animate={{ opacity: 1, y: 0, scale: 1, rotate: 0 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={SPRING}
          >
            <div className="relative flex aspect-video items-center justify-center overflow-hidden rounded-field bg-hs-well">
              {card.dataUri ? (
                <img src={card.dataUri} alt="" draggable={false} className="size-full object-cover" />
              ) : (
                <CameraIcon className="size-[3vh] text-hs-text-30" />
              )}
            </div>
            <span className={cn("flex items-center gap-[0.6vh] px-[0.3vh] text-hs-label font-semibold", card.ok ? "text-hs-accent" : "text-hs-danger")}>
              {card.ok ? <CheckIcon className="size-[1.2vh]" /> : <TriangleExclamationIcon className="size-[1.2vh]" />}
              {t(card.ok ? "UI_FLASH_SAVED" : "UI_FLASH_FAILED")}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
