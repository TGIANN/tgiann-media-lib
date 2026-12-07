/** Figma Set light swatches (613:6067) */
export const FIGMA_SWATCHES = [
  "#FFFFFF", "#424242", "#35BF93", "#55B2F3", "#B2F22A", "#E03737", "#E6126B", "#9747FF", "#FFDD55", "#FAB432",
  "#74674D", "#939393", "#000000", "#43944C", "#5865F2", "#72E548", "#FE004F", "#FF5EF4", "#895BA5", "#FFD27D",
];

/** "#abc" / "aabbcc" -> "#AABBCC", null when invalid */
export function normalizeHex(input: string): string | null {
  const clean = input.trim().replace(/^#/, "");
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  return /^[0-9a-fA-F]{6}$/.test(full) ? `#${full.toUpperCase()}` : null;
}
