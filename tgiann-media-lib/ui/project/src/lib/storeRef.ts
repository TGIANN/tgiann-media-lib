import type { LangState } from "@/store/langSlice";

interface CoreState {
  lang: LangState;
}

let getState: (() => CoreState) | null = null;

/** Lets non-React helpers (translate) read the store without an import cycle */
export function bindStore(store: { getState: () => CoreState }) {
  getState = store.getState;
}

export function readState(): CoreState | null {
  return getState ? getState() : null;
}
