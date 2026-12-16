import { useEffect, useRef, type ReactNode, type RefObject, type UIEvent } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { cn, vhPx } from "@/lib/utils";

export interface VirtualListProps<T> {
  items: T[];
  renderItem: (item: T, index: number) => ReactNode;
  /** Estimated row height in vh; rows self-measure after mount */
  estimateSize: number;
  /** Row gap in vh */
  gap?: number;
  /** Scroll content insets in vh (use instead of container pt/pb) */
  paddingStart?: number;
  paddingEnd?: number;
  overscan?: number;
  /** Stable identity so measurements follow rows on insert/reorder */
  getItemKey?: (item: T, index: number) => string | number;
  /** Rendered instead of the list when there are no items */
  empty?: ReactNode;
  scrollElRef?: RefObject<HTMLDivElement | null>;
  /** Imperative jump: scrollToIndexRef.current?.(index) */
  scrollToIndexRef?: RefObject<((index: number) => void) | null>;
  /** Horizontal list (carousels) */
  horizontal?: boolean;
  /** Scroll container classes (size, padding-x) */
  className?: string;
  onScroll?: (event: UIEvent<HTMLDivElement>) => void;
}

/** Virtualized scroll list (TanStack Virtual). Every scrolling list goes through this */
export function VirtualList<T>({
  items,
  renderItem,
  estimateSize,
  gap = 0,
  paddingStart = 0,
  paddingEnd = 0,
  overscan = 4,
  getItemKey,
  empty,
  scrollElRef,
  scrollToIndexRef,
  horizontal,
  className,
  onScroll,
}: VirtualListProps<T>) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Virtual is not memo-safe; the lint ignores the "use no memo" opt-out
  const virtualizer = useVirtualizer({
    count: items.length,
    horizontal,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => vhPx(estimateSize),
    overscan,
    gap: vhPx(gap),
    paddingStart: vhPx(paddingStart),
    paddingEnd: vhPx(paddingEnd),
    getItemKey: (index) => getItemKey?.(items[index], index) ?? index,
  });

  useEffect(() => {
    if (!scrollToIndexRef) return;
    scrollToIndexRef.current = (index) => virtualizer.scrollToIndex(index, { align: "auto" });
    return () => {
      scrollToIndexRef.current = null;
    };
  }, [scrollToIndexRef, virtualizer]);

  const total = virtualizer.getTotalSize();

  return (
    <div
      ref={(el) => {
        scrollRef.current = el;
        if (scrollElRef) scrollElRef.current = el;
      }}
      onScroll={onScroll}
      className={cn(horizontal ? "hs-scroll-x" : "hs-scroll", "min-h-0", className)}
    >
      {items.length === 0 ? (
        empty
      ) : (
        <div className="relative" style={horizontal ? { width: total, height: "100%" } : { height: total, width: "100%" }}>
          {virtualizer.getVirtualItems().map((row) => (
            <div
              key={row.key}
              data-index={row.index}
              ref={virtualizer.measureElement}
              className={cn("absolute top-0 left-0", horizontal ? "h-full" : "w-full")}
              // Whole pixels: fractional offsets render jagged text in the old CEF
              style={{ transform: horizontal ? `translateX(${Math.round(row.start)}px)` : `translateY(${Math.round(row.start)}px)` }}
            >
              {renderItem(items[row.index], row.index)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
