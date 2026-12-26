// Keyboard and swipe controls.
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

const SWIPE_PIXELS = 24; // how far a finger moves before it counts

/** Calls onAction for every key press and swipe. Returns a function that stops listening. */
export function listen(onAction: (action: Action) => void): () => void {
  const onKey = (event: KeyboardEvent) => {
    const action = KEYS[event.code];
    if (!action || event.ctrlKey || event.metaKey || event.altKey) return;
    event.preventDefault(); // stops the page from scrolling
    if (!event.repeat) onAction(action);
  };

  // One action per touch. It happens while the finger is still moving, so it feels immediate.
  let touch: { id: number; x: number; y: number } | undefined;
  const onDown = (event: PointerEvent) => {
    touch = { id: event.pointerId, x: event.clientX, y: event.clientY };
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerId !== touch?.id) return;
    const dx = event.clientX - touch.x;
    const dy = event.clientY - touch.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_PIXELS) return;
    touch = undefined;
    if (Math.abs(dx) > Math.abs(dy)) onAction(dx < 0 ? "left" : "right");
    else onAction(dy < 0 ? "jump" : "down");
  };
  const onUp = (event: PointerEvent) => {
    if (event.pointerId === touch?.id) touch = undefined;
  };

  const stop = new AbortController();
  const { signal } = stop;
  addEventListener("keydown", onKey, { signal });
  addEventListener("pointerdown", onDown, { signal });
  addEventListener("pointermove", onMove, { signal });
  addEventListener("pointerup", onUp, { signal });
  addEventListener("pointercancel", onUp, { signal });
  return () => stop.abort();
}
