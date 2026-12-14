import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";
import { CameraRetroIcon, CouchIcon, RotateIcon } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { SearchInput } from "@/components/ui/input";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { EmptyState } from "@/components/common/EmptyState";
import { VirtualList } from "@/components/common/VirtualList";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { useLang } from "@/hooks/useLang";
import { callNui, nuiAction } from "@/lib/nui";
import { catalogPhotoPath, catalogPhotoUrl } from "@/lib/photo";
import type { CatalogItem, CatalogKind, ManagerCatalog, ShootMode } from "@/types/media";
import { setExisting } from "./managerSlice";
import { CatalogStats } from "./CatalogStats";
import { MissingCard, PhotoCard } from "./PhotoCards";
import { TopBar } from "./TopBar";
import { useManagerContainer } from "./managerContainer";

type Row = { type: "header"; key: string; label: string; count: number; missing?: boolean } | { type: "items"; key: string; items: CatalogItem[] };

const COLUMNS = 6;

/** Category header followed by its items chunked into grid rows */
function pushGroup(out: Row[], key: string, label: string, items: CatalogItem[], missing?: boolean) {
  out.push({ type: "header", key, label, count: items.length, missing });
  for (let i = 0; i < items.length; i += COLUMNS) out.push({ type: "items", key: `${key}:${i}`, items: items.slice(i, i + COLUMNS) });
}

const TAB_TITLE: Record<CatalogKind, string> = { furniture: "UI_TAB_FURNITURE", shellmodel: "UI_TAB_SHELLMODEL" };
const TAB_DESC: Record<CatalogKind, string> = { furniture: "UI_DESC_FURNITURE", shellmodel: "UI_DESC_SHELLMODEL" };

/** Catalog photo grid of one kind: capture missing, recapture all or one model (studio shoot in game) */
export function CatalogView({ catalog }: { catalog: ManagerCatalog }) {
  const t = useLang();
  const dispatch = useAppDispatch();
  const container = useManagerContainer();
  const { kind } = catalog;
  const existing = useAppSelector((s) => s.manager.existing[kind]);
  const localPhotos = useAppSelector((s) => s.manager.localPhotos);
  const hidden = useAppSelector((s) => s.manager.hidden);
  const [search, setSearch] = useState("");
  const [confirmAll, setConfirmAll] = useState(false);

  useEffect(() => {
    if (hidden) return;
    callNui("managerListPhotos", { kind })
      .then((res) => {
        if (res?.ok && res.files) dispatch(setExisting({ kind, files: res.files }));
      })
      .catch(() => {});
  }, [kind, hidden, dispatch]);

  const rows = useMemo<Row[]>(() => {
    const query = search.trim().toLowerCase();
    const out: Row[] = [];
    const notStreamed: CatalogItem[] = [];
    catalog.categories.forEach((category) => {
      const streamed: CatalogItem[] = [];
      category.items.forEach((item) => {
        if (query && !`${item.model} ${item.label}`.toLowerCase().includes(query)) return;
        (item.missing ? notStreamed : streamed).push(item);
      });
      if (streamed.length > 0) pushGroup(out, category.key, category.label, streamed);
    });
    if (notStreamed.length > 0) pushGroup(out, "__missing", t("UI_NOT_STREAMED_GROUP"), notStreamed, true);
    return out;
  }, [catalog, search, t]);

  const shoot = (mode: ShootMode, model?: string) => nuiAction("managerShoot", { kind, mode, model });
  const streamedModels = useMemo(() => {
    const models = new Set<string>();
    catalog.categories.forEach((category) => category.items.forEach((item) => !item.missing && models.add(item.model)));
    return [...models];
  }, [catalog]);
  const total = streamedModels.length;
  const withPhoto = useMemo(() => {
    if (!existing) return null;
    return streamedModels.filter((model) => {
      const path = catalogPhotoPath(kind, model);
      return !!localPhotos[path] || existing[path.slice("images/".length)] === true;
    }).length;
  }, [existing, localPhotos, streamedModels, kind]);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <TopBar title={catalog.label ?? t(TAB_TITLE[kind])}>
        <SearchInput className="w-[26vh]" value={search} onValueChange={setSearch} placeholder={t("UI_SEARCH")} />
        <Button shape="rect" variant="grey" size="md" icon={RotateIcon} onClick={() => setConfirmAll(true)}>
          {t("UI_CAPTURE_ALL")}
        </Button>
        <Button shape="rect" size="md" icon={CameraRetroIcon} onClick={() => shoot("missing")}>
          {t("UI_CAPTURE_MISSING")}
        </Button>
      </TopBar>
      <CatalogStats description={t(TAB_DESC[kind])} total={total} withPhoto={withPhoto} />
      <VirtualList
        className="flex-1 px-[1.5vh]"
        items={rows}
        estimateSize={21}
        overscan={1}
        gap={0.9}
        paddingStart={1}
        paddingEnd={1.5}
        getItemKey={(row) => (row.type === "header" ? `__${row.key}` : row.key)}
        empty={<EmptyState icon={CouchIcon} title={t(search ? "UI_NO_RESULTS" : "UI_EMPTY_CATALOG")} />}
        renderItem={(row) =>
          row.type === "header" ? (
            <div className={cn("flex items-center justify-between px-[0.4vh] pt-[1vh] text-hs-caption font-semibold uppercase", row.missing ? "text-hs-danger" : "text-hs-text-50")}>
              <span>{row.label}</span>
              <span className="tabular-nums">{row.count}</span>
            </div>
          ) : (
            <div className="grid gap-[0.9vh]" style={{ gridTemplateColumns: `repeat(${COLUMNS}, minmax(0, 1fr))` }}>
              {row.items.map((item) => {
                if (item.missing) return <MissingCard key={item.model} item={item} />;
                const path = catalogPhotoPath(kind, item.model);
                const local = localPhotos[path];
                const hasPhoto = !!local || existing?.[path.slice("images/".length)] === true;
                return (
                  <PhotoCard
                    key={item.model}
                    kind={kind}
                    item={item}
                    photo={local ?? (hasPhoto ? catalogPhotoUrl(kind, item.model) : undefined)}
                    hasPhoto={hasPhoto}
                    loaded={existing !== undefined}
                    onShoot={() => shoot("one", item.model)}
                  />
                );
              })}
            </div>
          )
        }
      />
      <ConfirmDialog
        open={confirmAll}
        scrim="admin"
        container={container}
        tone="accent"
        icon={CameraRetroIcon}
        title={t("UI_CAPTURE_ALL")}
        message={t(kind === "shellmodel" ? "UI_CAPTURE_ALL_MESSAGE_MANUAL" : "UI_CAPTURE_ALL_MESSAGE", total)}
        confirmLabel={t("UI_START")}
        onCancel={() => setConfirmAll(false)}
        onConfirm={() => {
          setConfirmAll(false);
          shoot("all");
        }}
      />
    </div>
  );
}
