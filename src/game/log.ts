// Writes what happens in a race to the browser console (F12), so problems can be found and repeated.
// Every line starts with "[game]". In the console, type gameLog() to copy out the whole last race.
const lines: string[] = [];

export function clearLog(): void {
  lines.length = 0;
}

export function log(seconds: number, what: string): void {
  const line = `[game] ${seconds.toFixed(1)}s ${what}`;
  lines.push(line);
  if (lines.length > 2000) lines.shift();
  console.info(line);
}

if (typeof window !== "undefined") Object.assign(window, { gameLog: () => lines.join("\n") });
