type Listener = (data: unknown) => void;

const listeners = new Map<string, Set<Listener>>();

/** Browser-only stand-in for SendNUIMessage: fivem-nui-react ignores window messages outside the game */
export function emitNui(action: string, data?: unknown) {
  listeners.get(action)?.forEach((listener) => listener(data));
}

export function onDevNui(action: string, listener: Listener): () => void {
  let set = listeners.get(action);
  if (!set) {
    set = new Set();
    listeners.set(action, set);
  }
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}
