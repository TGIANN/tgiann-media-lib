import { readState } from "@/lib/storeRef";

export type LangArg = string | number;

/** Replaces {0}, {1}... (UI keys) and sequential %s (Lua keys) in the dict entry; missing keys render as [KEY] */
export function formatLang(dict: Record<string, string>, key: string, args: LangArg[]): string {
  let text = dict[key];
  if (text === undefined) return `[${key}]`;
  if (args.length === 0) return text;
  args.forEach((arg, index) => {
    text = text.split(`{${index}}`).join(String(arg));
  });
  let next = 0;
  return text.replace(/%[sd]/g, (match) => (next < args.length ? String(args[next++]) : match));
}

/** Non-hook translate for helpers and toasts (components use useLang) */
export function translate(key: string, ...args: LangArg[]): string {
  return formatLang(readState()?.lang.dict ?? {}, key, args);
}
