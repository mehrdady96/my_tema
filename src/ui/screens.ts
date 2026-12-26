import type { RaceResult, RaceSetup } from "../shared/types.ts";
import { el, showUntilPressed, ui } from "./dom.ts";
import { TEXT } from "./text.ts";
import { prepareCity } from "../world/index.ts";

export function showLoading(): void {
  ui().replaceChildren(el("div", "screen", el("p", "loading", TEXT.loading)));
}

export function showLoadFailed(): Promise<void> {
  const button = el("button", "go", TEXT.retry);
  return showUntilPressed(el("div", "screen", el("div", "sign", el("h1", "", TEXT.loadFailed), button)), button);
}

export function showStart(setup: RaceSetup): Promise<void> {
  const km = Math.round(setup.stations.at(-1)?.km ?? 0);
  const time = new Date(setup.fetchedAt).toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  const button = el("button", "go", TEXT.start);

  const sign = el("div", "sign",
    el("div", "sign-top",
      el("span", "shield", "E-5"),
      el("span", `badge ${setup.source}`, setup.source === "demo" ? TEXT.demo : `${setup.source === "live" ? TEXT.live : TEXT.recorded} ${time}`),
    ),
    el("h1", "", TEXT.headline),
    el("p", "destination", el("span", "", TEXT.destination), el("span", "", `${km} km`)),
    el("dl", "facts",
      fact(TEXT.rival, setup.rivalBus, `${setup.rivalStation} ${TEXT.near}`),
      fact(TEXT.trip, `${setup.estimatedMinutes} ${TEXT.minutes}`),
    ),
    el("div", "traffic",
      el("p", "", TEXT.traffic),
      meter(TEXT.europe, setup.trafficEurope),
      meter(TEXT.asia, setup.trafficAsia),
    ),
    button,
  );
  setTimeout(() => void prepareCity(setup.stations), 200); // after the screen has appeared
  return showUntilPressed(el("div", "screen", sign, el("p", "hint", TEXT.hint)), button);
}

export function showResult(result: RaceResult): Promise<void> {
  const button = el("button", "go", TEXT.again);
  const margin = Math.max(0, result.busSeconds - result.playerSeconds).toFixed(1).replace(".", ",");
  const facts = el("dl", "facts",
    fact(TEXT.crashes, String(result.crashes)),
    fact(TEXT.bestCombo, String(result.bestCombo)),
  );
  if (result.won) {
    facts.append(
      fact(TEXT.yourTime, `${Math.round(result.playerSeconds)} ${TEXT.seconds}`),
      fact(TEXT.busTime, `${Math.round(result.busSeconds)} ${TEXT.seconds}`),
    );
  }
  const sign = el("div", `sign ${result.won ? "won" : "lost"}`,
    el("h1", "", result.won ? TEXT.won : TEXT.lost),
    el("p", "summary", result.won ? TEXT.wonBy(margin) : TEXT.lostAt(result.reachedStation)),
    facts,
    button,
  );
  return showUntilPressed(el("div", "screen", sign), button);
}

function fact(label: string, value: string, note = ""): HTMLElement {
  const dd = el("dd", "", value);
  if (note) dd.append(el("small", "", note));
  return el("div", "", el("dt", "", label), dd);
}

function meter(label: string, value: number): HTMLElement {
  const fill = el("i");
  fill.style.width = `${Math.max(0, Math.min(100, value))}%`;
  fill.className = value > 60 ? "heavy" : value > 30 ? "medium" : "light";
  return el("div", "meter", el("span", "", label), el("b", "", fill), el("span", "value", String(value)));
}
