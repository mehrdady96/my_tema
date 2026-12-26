// Checks the written music for typing mistakes: full bars, known notes, one scale.
import assert from "node:assert/strict";
import { test } from "node:test";
import { CHORDS, MELODY, NOTES } from "../music.ts";

test("every bar has 8 places and uses only known notes", () => {
  for (const [part, bars] of Object.entries(MELODY)) {
    bars.forEach(([, line], i) => {
      const places = line.split(" ");
      assert.equal(places.length, 8, `${part} bar ${i + 1}`);
      for (const name of places) assert.ok(name === "-" || name in NOTES, `${part} bar ${i + 1}: ${name}`);
    });
  }
});

test("melody and chords stay in the Hicaz scale", () => {
  const scale = new Set([0, 1, 4, 5, 7, 8, 10]);
  for (const semitones of [...Object.values(NOTES), ...Object.values(CHORDS).flat()]) {
    assert.ok(scale.has(((semitones % 12) + 12) % 12), `${semitones}`);
  }
});
