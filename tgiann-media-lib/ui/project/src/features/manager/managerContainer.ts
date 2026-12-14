import { createContext, useContext } from "react";

/** Manager window element: window-scoped dialogs portal here so the scrim covers only the window */
export const ManagerContainerContext = createContext<HTMLElement | null>(null);

export function useManagerContainer(): HTMLElement | null {
  return useContext(ManagerContainerContext);
}
