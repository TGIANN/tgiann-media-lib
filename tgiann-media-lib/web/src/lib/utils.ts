import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/** tailwind-merge must know the custom text/radius scales, otherwise text-hs-* is read as a color and dropped */
const merge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["hs-caption", "hs-label", "hs-body", "hs-subtitle", "hs-name", "hs-title"],
      radius: ["card", "dialog", "input", "field", "avatar"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return merge(clsx(inputs));
}

/** vh value to CSS px (for JS APIs that need numbers: virtualizer sizes, offsets) */
export function vhPx(vh: number): number {
  return (window.innerHeight / 100) * vh;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/** Splits a flat list into rows of `size` items (one virtual row per grid row) */
export function chunkRows<T>(items: T[], size: number): T[][] {
  const perRow = Math.max(1, Math.floor(size));
  const rows: T[][] = [];
  for (let i = 0; i < items.length; i += perRow) rows.push(items.slice(i, i + perRow));
  return rows;
}
