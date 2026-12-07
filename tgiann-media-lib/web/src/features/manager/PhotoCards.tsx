import { CameraIcon, CouchIcon, CubeIcon, TriangleExclamationIcon } from "@/components/icons";
import { IconAction } from "@/components/common/IconAction";
import { ImageWithFallback } from "@/components/common/ImageWithFallback";
import { TagPill } from "@/components/common/TagPill";
import { useLang } from "@/hooks/useLang";
import type { CatalogItem, CatalogKind } from "@/types/media";

interface PhotoCardProps {
  kind: CatalogKind;
  item: CatalogItem;
  photo?: string;
  hasPhoto: boolean;
  /** The photo list of this kind arrived (before that nothing is requested and no badge shows) */
  loaded: boolean;
  onShoot: () => void;
}

/** Studio grid card: photo well with the capture action, name and model */
export function PhotoCard({ kind, item, photo, hasPhoto, loaded, onShoot }: PhotoCardProps) {
  const t = useLang();
  return (
    <div className="flex min-w-0 flex-col gap-[0.7vh] rounded-card border border-hs-border-soft bg-hs-fill-03 p-[0.7vh]">
      <div className="relative h-[12vh] overflow-hidden rounded-field bg-hs-well">
        <ImageWithFallback
          src={[photo]}
          fit={kind === "furniture" ? "contain" : "cover"}
          className="size-full"
          placeholderIcon={kind === "furniture" ? CouchIcon : CubeIcon}
        />
        <IconAction size="md" icon={CameraIcon} label={t("UI_CAPTURE_ONE")} onClick={onShoot} className="absolute top-[0.6vh] right-[0.6vh] bg-hs-circle hover:bg-hs-circle-hover" />
        {!hasPhoto && loaded && (
          <TagPill size="sm" variant="muted" className="absolute bottom-[0.6vh] left-[0.6vh] bg-hs-surface">
            {t("UI_NO_PHOTO")}
          </TagPill>
        )}
      </div>
      <div className="flex min-w-0 flex-col gap-[0.2vh] px-[0.3vh]">
        <span className="truncate text-hs-label font-semibold text-hs-text">{item.label}</span>
        <span className="truncate font-mono text-hs-caption text-hs-text-50">{item.model}</span>
      </div>
    </div>
  );
}

/** Model that is not streamed: red card, no photo and no capture action */
export function MissingCard({ item }: { item: CatalogItem }) {
  const t = useLang();
  return (
    <div aria-disabled className="flex min-w-0 cursor-not-allowed flex-col gap-[0.7vh] rounded-card border border-hs-danger-60 bg-hs-danger-10 p-[0.7vh]">
      <div className="flex h-[12vh] flex-col items-center justify-center gap-[0.8vh] rounded-field bg-hs-danger-15 text-hs-danger">
        <TriangleExclamationIcon className="size-[2.4vh]" />
        <TagPill size="sm" variant="danger">
          {t("UI_NOT_STREAMED")}
        </TagPill>
      </div>
      <div className="flex min-w-0 flex-col gap-[0.2vh] px-[0.3vh]">
        <span className="truncate text-hs-label font-semibold text-hs-danger">{item.label}</span>
        <span className="truncate font-mono text-hs-caption text-hs-danger-80">{item.model}</span>
      </div>
    </div>
  );
}
