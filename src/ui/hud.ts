import type { Hud, RaceSetup, RaceState } from "../shared/types.ts";
import { el, ui } from "./dom.ts";
import { TEXT } from "./text.ts";

/** The display during a race: both runners on the real line, station, time and combo. */
export function createHud(setup: RaceSetup): Hud {
  const totalKm = setup.stations.at(-1)?.km ?? 1;
  const player = el("i", "dot player");
  const bus = el("i", "dot bus");
  const line = el("div", "line");
  for (const s of setup.stations) {
    const tick = el("i", "tick");
    tick.style.left = `${(s.km / totalKm) * 100}%`;
    line.append(tick);
  }
  line.append(bus, player);

  const station = el("span", "station");
  const time = el("span", "time");
  const gap = el("span", "gap");
  const combo = el("div", "combo");
  const root = el("div", "hud", el("div", "hud-top", station, time), line, el("div", "hud-bottom", gap), combo);
  ui().replaceChildren(root);

  let shownCombo = 0;
  return {
    update(state: RaceState) {
      player.style.left = `${state.playerProgress * 100}%`;
      bus.style.left = `${state.busProgress * 100}%`;
      const km = state.playerProgress * totalKm;
      station.textContent = setup.stations.findLast((s) => s.km <= km + 0.01)?.name ?? "";
      const left = Math.max(0, Math.ceil(state.secondsLeft));
      time.textContent = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
      time.classList.toggle("hurry", left <= 20);

      const ahead = (state.playerProgress - state.busProgress) * totalKm;
      gap.textContent = `${ahead >= 0 ? TEXT.you : TEXT.bus} +${Math.abs(ahead).toFixed(1).replace(".", ",")} km`;
      gap.classList.toggle("behind", ahead < 0);

      root.classList.toggle("on-roof", state.onRoof);
      if (state.combo !== shownCombo) {
        shownCombo = state.combo;
        combo.textContent = state.combo > 1 ? `${state.combo}× ${TEXT.combo}` : "";
        combo.classList.remove("pop");
        void combo.offsetWidth; // restarts the animation
        combo.classList.add("pop");
      }
    },
    remove: () => root.remove(),
  };
}
