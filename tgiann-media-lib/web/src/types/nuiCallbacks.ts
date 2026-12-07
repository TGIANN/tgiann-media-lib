import type { ActionResult, CatalogKind, MigrationInfo, ShootMode } from "./media";

/** NUI callback name -> request / response */
export interface NuiCallbacks {
  uiLoaded: { req: undefined; res: string };
  managerClose: { req: undefined; res: string };
  managerListPhotos: { req: { kind: CatalogKind }; res: ActionResult & { files?: Record<string, boolean> } };
  managerShoot: { req: { kind: CatalogKind; mode: ShootMode; model?: string }; res: ActionResult };
  managerMigrateInfo: { req: undefined; res: MigrationInfo };
  managerMigrateStart: { req: undefined; res: ActionResult };
}

export type NuiCallbackName = keyof NuiCallbacks;
export type NuiReq<K extends NuiCallbackName> = NuiCallbacks[K]["req"];
export type NuiRes<K extends NuiCallbackName> = NuiCallbacks[K]["res"];
