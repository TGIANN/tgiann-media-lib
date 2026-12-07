import { useState } from "react";
import { cn } from "@/lib/utils";
import { firstPhoto, markPhotoFailed } from "@/lib/photo";
import { ImageIcon, type IconComponent } from "@/components/icons";

export interface ImageWithFallbackProps {
  /** One URL or an ordered candidate list; failed URLs are skipped for the whole session */
  src: string | null | undefined | (string | null | undefined)[];
  alt?: string;
  /** Wrapper classes (size, radius, background) */
  className?: string;
  imgClassName?: string;
  fit?: "cover" | "contain";
  placeholderIcon?: IconComponent;
}

/** Image that walks its candidate list and ends on a placeholder icon, never a broken img */
export function ImageWithFallback({
  src,
  alt = "",
  className,
  imgClassName,
  fit = "cover",
  placeholderIcon: Placeholder = ImageIcon,
}: ImageWithFallbackProps) {
  const [revision, setRevision] = useState(0);
  const candidates = Array.isArray(src) ? src : [src];
  const current = firstPhoto(candidates, revision);

  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden bg-hs-well", className)}>
      {current ? (
        <img
          key={current}
          src={current}
          alt={alt}
          draggable={false}
          onError={() => {
            markPhotoFailed(current);
            setRevision((value) => value + 1);
          }}
          className={cn("size-full", fit === "cover" ? "object-cover" : "object-contain", imgClassName)}
        />
      ) : (
        <Placeholder className="size-[36%] max-h-[5.8vh] max-w-[5.8vh] text-hs-text-30" />
      )}
    </div>
  );
}
