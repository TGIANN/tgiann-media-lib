import { useEffect, useEffectEvent, useState } from "react";
import { cn } from "@/lib/utils";
import { CameraRetroIcon, CouchIcon, CubeIcon, ServerIcon, type IconComponent } from "@/components/icons";
import { DisplayTitle } from "@/components/common/DisplayTitle";
import { useAppDispatch, useAppSelector } from "@/app/hooks";
import { useLang } from "@/hooks/useLang";
import { pushEscape } from "@/lib/escapeStack";
import type { CatalogKind } from "@/types/media";
import { CatalogView } from "./CatalogView";
import { ManagerContainerContext } from "./managerContainer";
import { setTab, type ManagerTab } from "./managerSlice";
import { StorageView } from "./StorageView";
import { useCloseManager } from "./useCloseManager";

interface NavItem {
  key: ManagerTab;
  icon: IconComponent;
  label: string;
  count?: number;
}

const KIND_ICON: Record<CatalogKind, IconComponent> = { furniture: CouchIcon, shellmodel: CubeIcon };
const KIND_LABEL: Record<CatalogKind, string> = { furniture: "UI_TAB_FURNITURE", shellmodel: "UI_TAB_SHELLMODEL" };

function NavButton({ item, active, onClick }: { item: NavItem; active: boolean; onClick: () => void }) {
  const Icon = item.icon;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "relative flex h-[4.2vh] w-full cursor-pointer items-center gap-[1.1vh] rounded-input px-[1.2vh] text-left text-hs-label transition-[background-color,color,transform,translate,scale,rotate] duration-150 active:scale-98 focus-visible:[box-shadow:0_0_0_0.2vh_var(--accent-a50)]",
        active ? "bg-hs-fill-06 font-semibold text-hs-text" : "text-hs-text-60 hover:bg-hs-fill-03 hover:text-hs-text"
      )}
    >
      {active && <span className="absolute top-[1vh] bottom-[1vh] left-0 w-[0.3vh] rounded-full bg-hs-accent" />}
      <Icon className={cn("size-[1.5vh] shrink-0", active ? "text-hs-accent" : "")} />
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.count !== undefined && <span className="shrink-0 text-hs-caption text-hs-text-40 tabular-nums">{item.count}</span>}
    </button>
  );
}

/** 165x88vh photo manager (same frame as the housing admin window): left nav rail (catalogs + storage) and the active view; hidden with CSS while the studio runs */
export function ManagerWindow() {
  const t = useLang();
  const dispatch = useAppDispatch();
  const close = useCloseManager();
  const title = useAppSelector((s) => s.manager.title);
  const catalogs = useAppSelector((s) => s.manager.catalogs);
  const tab = useAppSelector((s) => s.manager.tab);
  const hidden = useAppSelector((s) => s.manager.hidden);
  const [container, setContainer] = useState<HTMLDivElement | null>(null);
  const onEscape = useEffectEvent(() => close());

  useEffect(() => {
    if (hidden) return;
    return pushEscape("surface", () => onEscape());
  }, [hidden]);

  const items: NavItem[] = [
    ...catalogs.map((catalog) => ({
      key: catalog.kind,
      icon: KIND_ICON[catalog.kind],
      label: catalog.label ?? t(KIND_LABEL[catalog.kind]),
      count: catalog.categories.reduce((sum, category) => sum + category.items.length, 0),
    })),
    { key: "storage", icon: ServerIcon, label: t("UI_TAB_STORAGE") },
  ];
  const catalog = catalogs.find((entry) => entry.kind === tab);

  return (
    <div className={cn("absolute inset-0 flex items-center justify-center", hidden ? "pointer-events-none invisible" : "hs-active")}>
      <div
        ref={setContainer}
        className="relative flex h-[88vh] w-[165vh] animate-hs-fade overflow-hidden rounded-field border border-hs-border-soft bg-hs-bg text-hs-text [box-shadow:0_2.4vh_6vh_rgba(0,0,0,0.55)]"
      >
        <ManagerContainerContext.Provider value={container}>
          <aside className="flex w-[24vh] shrink-0 flex-col border-r border-hs-border-soft bg-hs-surface">
            <div className="flex h-[6vh] shrink-0 items-center gap-[1vh] border-b border-hs-border-soft px-[1.8vh]">
              <span className="flex size-[3.2vh] shrink-0 items-center justify-center rounded-input bg-hs-accent text-hs-on-accent">
                <CameraRetroIcon className="size-[1.6vh]" />
              </span>
              <div className="flex min-w-0 flex-col justify-center gap-[0.5vh]">
                <DisplayTitle size="sm" as="span" className="truncate">
                  {t("UI_BRAND")}
                </DisplayTitle>
                <span className="truncate text-hs-caption leading-none text-hs-text-50">{title ?? t("UI_BRAND_SUB")}</span>
              </div>
            </div>
            <nav className="flex flex-col gap-[0.4vh] p-[1.2vh]">
              {items.map((item) => (
                <NavButton key={item.key} item={item} active={tab === item.key} onClick={() => dispatch(setTab(item.key))} />
              ))}
            </nav>
          </aside>
          <main key={tab} className="flex min-w-0 flex-1 flex-col">
            {catalog ? <CatalogView catalog={catalog} /> : <StorageView />}
          </main>
        </ManagerContainerContext.Provider>
      </div>
    </div>
  );
}
