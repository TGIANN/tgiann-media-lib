export type EscapeLayer = "modal" | "surface";

const stacks: Record<EscapeLayer, (() => void)[]> = { modal: [], surface: [] };
let listening = false;

/** Bubble phase: Radix layers (dialog, select, popover) handle Escape first and mark it defaultPrevented */
function onKey(event: KeyboardEvent) {
  if (event.key !== "Escape" || event.defaultPrevented) return;
  const top = stacks.modal[stacks.modal.length - 1] ?? stacks.surface[stacks.surface.length - 1];
  if (!top) return;
  event.preventDefault();
  top();
}

/** Modals always close before surfaces; inside a layer the most recent entry wins */
export function pushEscape(layer: EscapeLayer, close: () => void): () => void {
  if (!listening) {
    window.addEventListener("keydown", onKey);
    listening = true;
  }
  stacks[layer].push(close);
  return () => {
    const index = stacks[layer].indexOf(close);
    if (index !== -1) stacks[layer].splice(index, 1);
  };
}
