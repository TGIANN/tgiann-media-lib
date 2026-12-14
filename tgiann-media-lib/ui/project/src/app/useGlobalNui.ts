import { startTransition, useEffect } from "react";
import { useAppDispatch } from "@/app/hooks";
import { closeAll } from "@/app/actions";
import { setLang } from "@/store/langSlice";
import { useNuiMessage } from "@/hooks/useNuiMessage";
import { applyThemePayload } from "@/lib/themeColor";
import { fetchNuiRetry } from "@/lib/nui";
import { addLocalPhoto, openManager, setHidden } from "@/features/manager/managerSlice";
import type { ChangeLanguagePayload, ManagerOpenPayload, ThemeColor, UiData } from "@/types/media";

/** Global Lua messages (loadUiData, changeLanguage, setLumiHudColor, manager*) + the uiLoaded handshake */
export function useGlobalNui() {
  const dispatch = useAppDispatch();

  useNuiMessage<UiData>("loadUiData", (data) => {
    if (!data) return;
    if (data.lang) dispatch(setLang({ dict: data.lang, currentLang: data.currentLang ?? null }));
    applyThemePayload(data.defaultColor);
  });

  useNuiMessage<ChangeLanguagePayload>("changeLanguage", (data) => {
    if (data?.lang) dispatch(setLang({ dict: data.lang, currentLang: data.currentLang ?? null }));
  });

  useNuiMessage<ThemeColor | string>("setLumiHudColor", (data) => {
    applyThemePayload(data);
  });

  useNuiMessage<ManagerOpenPayload>("managerOpen", (data) => {
    if (data) startTransition(() => {
      dispatch(openManager(data));
    });
  });

  useNuiMessage<boolean>("managerHidden", (data) => {
    dispatch(setHidden(data === true));
  });

  useNuiMessage<unknown>("managerClose", () => {
    dispatch(closeAll());
  });

  useNuiMessage<{ path?: string; dataUri?: string }>("catalogPhotoLocal", (data) => {
    if (data?.path && data.dataUri) dispatch(addLocalPhoto({ path: data.path, dataUri: data.dataUri }));
  });

  useEffect(() => {
    fetchNuiRetry("uiLoaded");
  }, []);
}
