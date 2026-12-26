// Keyboard controls. Swipes come later.
import type { Action } from "./player.ts";

const KEYS: Record<string, Action> = {
  ArrowLeft: "left",
  KeyA: "left",
  ArrowRight: "right",
  KeyD: "right",
  ArrowUp: "jump",
  KeyW: "jump",
  Space: "jump",
  ArrowDown: "down",
  KeyS: "down",
};

/** Calls onAction for every key press. Returns a function that stops listening. */
export function listen(onAction: (action: Action) => void): () => void {
  const onKey = (event: KeyboardEvent) => {
    const action = KEYS[event.code];
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault(); // stops the page from scrolling
    if (!event.repeat) onAction(action);
  };
  addEventListener("keydown", onKey);
  return () => removeEventListener("keydown", onKey);
}
