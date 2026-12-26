// Checks that a very good player can win on every road, even against the fastest bus.
// The other half of best.test.ts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTraffic, seeded } from "../traffic.ts";
import { bestPlayer, setupWith } from "./helpers.ts";

test("even the hardest race can be won on roads 6 to 10", () => {
  const setup = setupWith(170);
  const results = Array.from({ length: 5 }, (_, i) => bestPlayer(createTraffic(seeded(i + 6), [15, 45, 70, 95][(i + 5) % 4]), setup));
  console.log(`very good player: ${results.map((r) => `${r.won ? "won" : "LOST"} ${r.seconds.toFixed(0)}`).join(", ")}`);
  assert.ok(results.every((r) => r.won));
});
