// Checks that a very good player can win on every road, even against the fastest bus.
// Slow, so best-2.test.ts checks the other half at the same time.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTraffic, seeded } from "../traffic.ts";
import { bestPlayer, setupWith } from "./helpers.ts";

test("even the hardest race can be won on roads 1 to 5", () => {
  const setup = setupWith(170);
  const results = Array.from({ length: 5 }, (_, i) => bestPlayer(createTraffic(seeded(i + 1), [15, 45, 70, 95][i % 4]), setup));
  console.log(`very good player: ${results.map((r) => `${r.won ? "won" : "LOST"} ${r.seconds.toFixed(0)}`).join(", ")}`);
  assert.ok(results.every((r) => r.won));
});
