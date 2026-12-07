/** Radix portals render into #root so they share the vh scale and pointer-events rules */
export function portalContainer(): HTMLElement | undefined {
  return document.getElementById("root") ?? undefined;
}
