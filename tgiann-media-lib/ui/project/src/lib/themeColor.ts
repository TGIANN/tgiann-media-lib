import type { ThemeColor } from "@/types/media";

export const DEFAULT_ACCENT = "#36FF9F";
export const DEFAULT_ON_ACCENT = "#262626";

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const clean = hex.replace("#", "").trim();
  const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return {
    r: parseInt(full.slice(0, 2), 16),
    g: parseInt(full.slice(2, 4), 16),
    b: parseInt(full.slice(4, 6), 16),
  };
}

const mix = (from: number, to: number, t: number) => Math.round(from + (to - from) * t);

/** Rewrites the accent CSS vars (solid, strong, a15, a20, a50, glow, on-accent) */
export function applyThemeColor(hex: string, onAccentHex?: string): boolean {
  const rgb = hexToRgb(hex);
  if (!rgb) return false;
  const { r, g, b } = rgb;
  const root = document.documentElement.style;

  root.setProperty("--accent", `rgb(${r}, ${g}, ${b})`);
  root.setProperty("--accent-strong", `rgb(${mix(r, 0, 0.2)}, ${mix(g, 0, 0.2)}, ${mix(b, 0, 0.2)})`);
  root.setProperty("--accent-a15", `rgba(${r}, ${g}, ${b}, 0.15)`);
  root.setProperty("--accent-a20", `rgba(${r}, ${g}, ${b}, 0.2)`);
  root.setProperty("--accent-a50", `rgba(${r}, ${g}, ${b}, 0.5)`);
  root.setProperty("--accent-glow", `rgba(${r}, ${g}, ${b}, 0.35)`);

  if (onAccentHex && hexToRgb(onAccentHex)) {
    root.setProperty("--on-accent", onAccentHex);
  } else {
    const luminance = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    root.setProperty("--on-accent", luminance > 0.55 ? DEFAULT_ON_ACCENT : "#ffffff");
  }
  return true;
}

/** Accepts the lumihud payload ({background, color}) or a bare hex string */
export function applyThemePayload(payload: ThemeColor | string | null | undefined): string | null {
  if (!payload) return null;
  if (typeof payload === "string") return applyThemeColor(payload) ? payload : null;
  if (payload.background && applyThemeColor(payload.background, payload.color)) return payload.background;
  return null;
}
