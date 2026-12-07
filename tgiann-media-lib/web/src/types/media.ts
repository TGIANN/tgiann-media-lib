export interface ActionResult {
  ok: boolean;
  errKey?: string;
  /** Arguments of a Lua (`%s`) lang key */
  errArgs?: (string | number)[];
}

export interface ThemeColor {
  background?: string;
  color?: string;
}

export type NotifyType = "success" | "error" | "info" | "primary" | "warning" | (string & {});

export interface NotifyPayload {
  text: string;
  type?: NotifyType;
  time?: number;
}

export interface UiData {
  lang?: Record<string, string>;
  currentLang?: string | null;
  defaultColor?: ThemeColor | string;
}

export interface ChangeLanguagePayload {
  lang?: Record<string, string>;
  currentLang?: string | null;
}

export type CatalogKind = "furniture" | "shellmodel";

export type ShootMode = "missing" | "all" | "one";

export interface CatalogItem {
  model: string;
  label: string;
  /** The model is not streamed on this client */
  missing?: boolean;
}

export interface CatalogCategory {
  key: string;
  label: string;
  items: CatalogItem[];
}

export interface ManagerCatalog {
  kind: CatalogKind;
  label?: string;
  categories: CatalogCategory[];
}

export interface ManagerOpenPayload {
  title?: string;
  catalogs: ManagerCatalog[];
}

export interface ShootProgress {
  done: number;
  total: number;
  model: string;
  /** Shell models wait for Enter on each shot */
  manual?: boolean;
}

export type StorageProvider = "server" | "fivemstats" | "fivemanage" | "discord" | "custom";

export interface MigrationState {
  stage: "idle" | "scan" | "upload" | "done";
  total: number;
  done: number;
  moved: number;
  failed: number;
  unused: number;
  current?: string;
}

/** One line of config.mediaStorage.scripts */
export interface ScriptStorage {
  resource: string;
  provider: StorageProvider;
  path: string;
}

export interface MigrationInfo extends Partial<ActionResult> {
  scripts?: ScriptStorage[];
  available?: boolean;
  pending?: number;
  unused?: number;
  /** Photos uploaded to Fivemanage or the custom service */
  uploaded?: number;
  state?: MigrationState;
}
