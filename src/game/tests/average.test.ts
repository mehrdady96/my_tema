// Plays whole races as an average player, to check that the race is close and that roofs matter.
import assert from "node:assert/strict";
import { test } from "node:test";
import { createTraffic, seeded } from "../traffic.ts";
import { averagePlayer, setupWith } from "./helpers.ts";

test("races are close, usually won on the roofs and lost by avoiding them", () => {
  const setup = setupWith(180);
  let roofWins = 0;
  let groundWins = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const vehicles = createTraffic(seeded(seed), [15, 45, 70, 95][seed % 4]);
    const roofs = averagePlayer(vehicles, setup, true);
    const ground = averagePlayer(vehicles, setup, false);
    if (roofs.won) roofWins++;
    if (ground.won) groundWins++;
    if (seed <= 8) {
      console.log(
        `road ${seed}: roofs ${roofs.won ? "won" : "lost"} ${roofs.seconds.toFixed(0)} s, end gap ${roofs.endGap.toFixed(0)} m, ` +
          `largest ${roofs.largestGap.toFixed(0)} m, ${roofs.crashes} crashes, combo ${roofs.combo} | ` +
          `ground ${ground.won ? "won" : "lost"}, end gap ${ground.endGap.toFixed(0)} m`,
      );
    }
    assert.ok(roofs.largestGap < 80, `road ${seed}: gap grew to ${roofs.largestGap}`);
  }
  console.log(`average player on roofs wins ${roofWins} of 20, avoiding roofs ${groundWins} of 20`);
  assert.ok(roofWins >= 14);
  assert.ok(groundWins <= 2);
});
