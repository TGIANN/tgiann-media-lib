import { useCallback } from "react";
import { useAppSelector } from "@/app/hooks";
import { formatLang, type LangArg } from "@/lib/lang";

/** `const t = useLang(); t("UI_LIMIT", used, max)` replaces {0}, {1}... */
export function useLang() {
  const dict = useAppSelector((s) => s.lang.dict);
  return useCallback((key: string, ...args: LangArg[]) => formatLang(dict, key, args), [dict]);
}
