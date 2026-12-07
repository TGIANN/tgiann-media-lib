import { useEffect, useEffectEvent } from "react";
import { isEnvBrowser, useNuiEvent } from "fivem-nui-react";
import { onDevNui } from "@/lib/devBus";

/** Typed Lua -> NUI message listener; in the browser it also receives dev switcher messages */
export function useNuiMessage<T>(action: string, handler: (data: T) => void) {
  useNuiEvent<T>(action, handler);

  const onDevMessage = useEffectEvent((data: T) => handler(data));
  useEffect(() => {
    if (!isEnvBrowser()) return;
    return onDevNui(action, (data) => onDevMessage(data as T));
  }, [action]);
}
