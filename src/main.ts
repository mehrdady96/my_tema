// Moves between the screens: load data, start, race, result, and round again.
import "./ui/style.css";
import { runRace } from "./game/index.ts";
import type { RaceSetup } from "./shared/types.ts";
import { createHud } from "./ui/hud.ts";
import { showLoadFailed, showLoading, showResult, showStart } from "./ui/screens.ts";

const stage = document.querySelector<HTMLElement>("#stage")!;

async function loadRace(): Promise<RaceSetup> {
  for (;;) {
    showLoading();
    try {
      const res = await fetch("/api/race");
      if (res.ok) return await res.json();
    } catch (err) {
      console.error(err);
    }
    await showLoadFailed();
  }
}

let setup = await loadRace();
await showStart(setup);
for (;;) {
  const hud = createHud(setup);
  const result = await runRace(stage, setup, hud);
  hud.remove();
  await showResult(result);
  setup = await loadRace();
}
