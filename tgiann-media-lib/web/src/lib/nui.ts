import { fetchNui as baseFetchNui, isEnvBrowser } from "fivem-nui-react";
import type { ActionResult } from "@/types/media";
import type { NuiCallbackName, NuiReq, NuiRes } from "@/types/nuiCallbacks";
import { showToast } from "@/components/common/toastBus";
import { translate, type LangArg } from "@/lib/lang";

type MockFn = (data: unknown) => unknown;

const mocks = new Map<string, MockFn>();

export const isBrowser = isEnvBrowser;

/** Dev-only response for a NUI callback; unregistered callbacks answer `{ ok: true }` in the browser */
export function registerMock<K extends NuiCallbackName>(name: K, fn: (data: NuiReq<K>) => NuiRes<K> | Promise<NuiRes<K>>): void;
export function registerMock(name: string, fn: MockFn): void;
export function registerMock(name: string, fn: MockFn) {
  mocks.set(name, fn);
}

/** Typed NUI callback; in the browser it resolves from the mock registry after a short delay */
export async function fetchNui<T = ActionResult, D = unknown>(name: string, data?: D): Promise<T> {
  if (isEnvBrowser()) {
    await new Promise((resolve) => setTimeout(resolve, 120));
    const mock = mocks.get(name);
    return (mock ? await mock(data) : { ok: true }) as T;
  }
  return baseFetchNui<T, D>(name, data);
}

/** fetchNui typed by the CONTRACTS §9 callback map */
export function callNui<K extends NuiCallbackName>(name: K, data?: NuiReq<K>): Promise<NuiRes<K>> {
  return fetchNui<NuiRes<K>, NuiReq<K> | undefined>(name, data);
}

/** Translates a Lua error key with its `errArgs` */
export function translateError(errKey: string, errArgs?: LangArg[]): string {
  return translate(errKey, ...(Array.isArray(errArgs) ? errArgs : []));
}

/** Action callback that toasts `errKey` (+ `errArgs`) on `{ ok: false }`; resolves null when the request itself failed */
export async function nuiAction<K extends NuiCallbackName>(name: K, data?: NuiReq<K>): Promise<NuiRes<K> | null> {
  const result = await callNui(name, data).catch(() => null);
  if (!result) return null;
  const action = result as Partial<ActionResult>;
  if (action.ok === false && action.errKey) showToast({ text: translateError(action.errKey, action.errArgs), type: "error" });
  return result;
}

/** Fire-and-forget handshake that retries every 500 ms until Lua has registered the callback */
export function fetchNuiRetry(name: string, data?: unknown, attempts = 40): void {
  fetchNui(name, data).catch(() => {
    if (attempts <= 1) return;
    setTimeout(() => fetchNuiRetry(name, data, attempts - 1), 500);
  });
}
