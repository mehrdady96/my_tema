import assert from "node:assert/strict";
import { test } from "node:test";
import { listen } from "../input.ts";

test("swipes: four directions, one action per touch, taps ignored, stops after the race", () => {
  const page = new EventTarget();
  Object.assign(globalThis, { addEventListener: page.addEventListener.bind(page) });
  const send = (type: string, clientX: number, clientY: number, pointerId = 1) =>
    page.dispatchEvent(Object.assign(new Event(type), { clientX, clientY, pointerId }));
  const swipe = (dx: number, dy: number) => {
    send("pointerdown", 100, 100);
    for (let i = 1; i <= 5; i++) send("pointermove", 100 + (dx * i) / 5, 100 + (dy * i) / 5);
    send("pointerup", 100 + dx, 100 + dy);
  };

  const actions: string[] = [];
  const stop = listen((action) => actions.push(action));
  swipe(-150, 20);
  swipe(150, -20);
  swipe(10, -150);
  swipe(-10, 150);
  assert.deepEqual(actions, ["left", "right", "jump", "down"]);

  swipe(6, 6); // a tap
  send("pointermove", 300, 300); // a mouse moving without a button
  assert.equal(actions.length, 4);

  stop();
  swipe(-150, 0);
  assert.equal(actions.length, 4);
});
