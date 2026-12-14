import type { CatalogKind } from "@/types/media";

/** Catalog and local gallery photos are files of tgiann-property-images */
export const MEDIA_ORIGIN = "https://cfx-nui-tgiann-property-images";

const failed = new Set<string>();

export function sanitizeModel(model: string): string {
  return String(model).replace(/[^\w-]/g, "_");
}

/** images/ path of a catalog photo */
export function catalogPhotoPath(kind: CatalogKind, model: string): string {
  return `images/${kind}_${sanitizeModel(model)}.webp`;
}

export function catalogPhotoUrl(kind: CatalogKind, model: string): string {
  return `${MEDIA_ORIGIN}/${catalogPhotoPath(kind, model)}`;
}

export function isPhotoFailed(src: string): boolean {
  return failed.has(src);
}

/** Remembers a src that failed to load so no component requests it again this session */
export function markPhotoFailed(src: string) {
  failed.add(src);
}

/** First candidate that has not failed yet; pass a revision that changes after each failure so memoized callers recompute */
export function firstPhoto(candidates: (string | null | undefined)[], _revision = 0): string | null {
  for (const candidate of candidates) {
    if (candidate && !failed.has(candidate)) return candidate;
  }
  return null;
}
