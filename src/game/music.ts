// The race music: an original tune in the Turkish Hicaz scale, played by code. No audio files.
// It reacts to the race: extra notes and claps on the roofs, faster near the finish.
// To change the tune, edit MELODY. Each bar has 8 places; "-" lets the last note ring.

const BEATS_PER_MINUTE = 132;
const SPRINT_FROM = 0.88; // of the race
const SPRINT_TEMPO = 1.1;

/** Semitones above D4. These are the only notes used: D Eb F# G A Bb C. */
export const NOTES: Record<string, number> = {
  D4: 0, Eb4: 1, "F#4": 4, G4: 5, A4: 7, Bb4: 8, C5: 10, D5: 12, Eb5: 13, "F#5": 16, G5: 17,
};
const D4 = 293.66;
const pitch = (semitones: number) => D4 * 2 ** (semitones / 12);

/** Bass note and chord notes, in semitones above D4. */
export const CHORDS = {
  D: [-12, 0, 4, 7],
  Gm: [-19, -7, 5, 8],
  Cm: [-14, -2, 1, 5],
  Eb: [-11, 1, 5, 8],
};
type Chord = keyof typeof CHORDS;

type Bar = [chord: Chord, notes: string];

export const MELODY: Record<"intro" | "verse" | "chorus" | "break", Bar[]> = {
  intro: [
    ["D", "- - - - - - - -"],
    ["D", "- - - - - - - -"],
    ["D", "D4 - D4 Eb4 D4 - - -"],
    ["D", "D4 Eb4 F#4 G4 A4 Bb4 C5 -"],
  ],
  verse: [
    ["D", "D5 - C5 Bb4 A4 - Bb4 A4"],
    ["D", "G4 A4 Bb4 A4 G4 F#4 Eb4 D4"],
    ["Gm", "G4 - Bb4 - A4 G4 F#4 G4"],
    ["D", "A4 - - - F#4 A4 D5 -"],
    ["D", "D5 - C5 Bb4 A4 - Bb4 A4"],
    ["Cm", "C5 Bb4 A4 G4 C5 Bb4 A4 G4"],
    ["Eb", "Eb4 G4 Bb4 A4 G4 F#4 Eb4 F#4"],
    ["D", "D4 - D4 Eb4 D4 - - -"],
  ],
  chorus: [
    ["D", "A4 D5 - D5 Eb5 D5 C5 D5"],
    ["Gm", "Eb5 - D5 C5 Bb4 A4 Bb4 -"],
    ["Cm", "G4 C5 - C5 D5 C5 Bb4 C5"],
    ["D", "D5 - C5 Bb4 A4 - - -"],
    ["D", "A4 D5 - D5 F#5 Eb5 D5 Eb5"],
    ["Gm", "G5 F#5 Eb5 D5 C5 Bb4 A4 G4"],
    ["Eb", "Eb5 D5 C5 Bb4 A4 G4 F#4 Eb4"],
    ["D", "D4 F#4 A4 D5 D5 - - -"],
  ],
  break: [
    ["D", "D4 - - Eb4 F#4 - - -"],
    ["Eb", "G4 - - F#4 Eb4 - - -"],
    ["Cm", "Eb4 - - G4 C5 - - -"],
    ["D", "Bb4 A4 G4 F#4 A4 - - -"],
  ],
};

const ORDER = ["intro", "verse", "chorus", "break", "verse", "chorus"] as const;
const SONG = ORDER.flatMap((part, i) =>
  MELODY[part].map(([chord, notes], bar) => ({ part, chord, notes: notes.split(" "), last: bar === MELODY[ORDER[i]].length - 1 })),
);
export const SONG_BARS = SONG.length;

// Darbuka, one letter per sixteenth: D = düm (deep), T = tek (sharp), k = ka (soft)
const RHYTHM = "D-T---T-D---T-kk";
const FILL = "D-T-kkT-D-TkTkTT";

export interface MusicState {
  onRoof: boolean;
  progress: number; // 0 to 1
}

/** A plucked string: a short burst of noise that keeps circling and slowly softens (Karplus-Strong). */
function pluckedString(ctx: BaseAudioContext, frequency: number, seconds: number, sustain: number) {
  const rate = ctx.sampleRate;
  const size = Math.round(rate / frequency - 0.5);
  const ring = new Float32Array(size);
  let smooth = 0;
  for (let i = 0; i < size; i++) ring[i] = smooth = smooth * 0.4 + (Math.random() * 2 - 1) * 0.6;
  const average = ring.reduce((a, b) => a + b, 0) / size;
  const buffer = ctx.createBuffer(1, Math.floor(rate * seconds), rate);
  const out = buffer.getChannelData(0);
  let loudest = 0;
  for (let i = 0; i < out.length; i++) {
    const at = i % size;
    out[i] = (ring[at] - average) * Math.min(1, ((out.length - i) / out.length) * 4);
    loudest = Math.max(loudest, Math.abs(out[i]));
    ring[at] = average + ((ring[at] + ring[(at + 1) % size]) / 2 - average) * sustain;
  }
  for (let i = 0; i < out.length; i++) out[i] /= loudest;
  return { buffer, tune: (frequency * (size + 0.5)) / rate }; // corrects the rounding of size
}

export function createMusic(ctx: BaseAudioContext, output: AudioNode, volume: number) {
  const mix = ctx.createGain();
  mix.gain.value = volume;
  mix.connect(output);

  const hiss = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const fade = (level: number, start: number, seconds: number, attack = 0.003) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + attack);
    gain.gain.setTargetAtTime(0, start + attack, seconds / 4.5);
    gain.connect(mix);
    return gain;
  };

  const drum = (from: number, to: number, seconds: number, level: number, start: number) => {
    const source = ctx.createOscillator();
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(to, start + seconds * 0.6);
    source.connect(fade(level, start, seconds));
    source.start(start);
    source.stop(start + seconds);
  };

  const snap = (frequency: number, seconds: number, level: number, start: number) => {
    const source = ctx.createBufferSource();
    source.buffer = hiss;
    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = frequency;
    filter.Q.value = 0.9;
    source.connect(filter).connect(fade(level, start, seconds));
    source.start(start, Math.random() * 0.8, seconds);
  };

  const strings = new Map<string, ReturnType<typeof pluckedString>>();
  const pluck = (semitones: number, seconds: number, level: number, start: number, bass = false) => {
    const key = `${semitones} ${bass}`;
    let sound = strings.get(key);
    if (!sound) strings.set(key, (sound = pluckedString(ctx, pitch(semitones), bass ? 0.9 : 1.1, bass ? 0.99 : 0.997)));
    const source = ctx.createBufferSource();
    source.buffer = sound.buffer;
    source.playbackRate.value = sound.tune;
    source.connect(fade(level, start, seconds, 0.002));
    source.start(start);
    source.stop(start + seconds);
  };

  const pad = (chord: Chord, seconds: number, level: number, start: number) => {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(level, start + 0.15);
    gain.gain.setValueAtTime(level, start + seconds - 0.1);
    gain.gain.linearRampToValueAtTime(0, start + seconds + 0.1);
    filter.connect(gain).connect(mix);
    for (const semitones of CHORDS[chord].slice(1)) {
      const source = ctx.createOscillator();
      source.type = "sawtooth";
      source.frequency.value = pitch(semitones);
      source.detune.value = Math.random() * 10 - 5;
      source.connect(filter);
      source.start(start);
      source.stop(start + seconds + 0.12);
    }
  };

  const playSixteenth = (bar: number, place: number, start: number, length: number, onRoof: boolean) => {
    const { part, chord, notes, last } = SONG[bar % SONG_BARS];
    const quiet = part === "break";

    const beat = (last ? FILL : RHYTHM)[place];
    if (beat === "D") {
      drum(150, 62, 0.26, 0.55, start);
      snap(400, 0.04, 0.2, start);
    } else if (beat === "T") {
      drum(420, 330, 0.07, 0.22, start);
      snap(3200, 0.07, 0.5, start);
    } else if (beat === "k") snap(2400, 0.05, 0.22, start);
    if (!quiet && place % 4 === 0) drum(105, 45, 0.16, 0.35, start);
    if (!quiet && place % 4 === 2) snap(8000, 0.04, 0.16, start); // shaker
    if (onRoof && (place === 4 || place === 12)) snap(1500, 0.12, 0.6, start); // clap

    const bass = CHORDS[chord][0];
    if ([0, 3, 6, 8, 11, 14].includes(place)) {
      const jump = place === 6 || place === 14 ? 12 : 0;
      if (!quiet || place % 8 === 0) pluck(bass + jump, 0.42, 0.75, start, true);
    }
    if (place === 0 && part !== "intro") pad(chord, length * 16, part === "chorus" || quiet ? 0.045 : 0.03, start);

    const name = notes[Math.floor(place / 2)];
    if (name === "-") return;
    const semitones = NOTES[name];
    if (place % 2 === 0) {
      // How long until the next note, so held notes really ring
      let places = 1;
      while (notes[place / 2 + places] === "-") places++;
      pluck(semitones, Math.min(1, length * 2 * places + 0.25), 0.62, start);
      if (part === "chorus" || onRoof) pluck(semitones - 12, 0.35, 0.3, start);
    } else if (onRoof) pluck(semitones, 0.2, 0.3, start); // quick repeated strokes
  };

  let sixteenth = 0;
  let nextAt = ctx.currentTime + 0.1;
  let stopped = false;

  return {
    /** Call every frame. Plans the notes for the next moments, so a slow frame never causes a gap. */
    update({ onRoof, progress }: MusicState, ahead = 0.25) {
      if (stopped) return;
      const now = ctx.currentTime;
      if (nextAt < now) nextAt = now + 0.05; // after a long pause, carry on instead of rushing
      while (nextAt < now + ahead) {
        const length = 60 / (BEATS_PER_MINUTE * (progress > SPRINT_FROM ? SPRINT_TEMPO : 1)) / 4;
        playSixteenth(Math.floor(sixteenth / 16), sixteenth % 16, nextAt, length, onRoof);
        nextAt += length;
        sixteenth++;
      }
    },
    /** Drops the music for a moment, so a crash hits harder. */
    dip() {
      const now = ctx.currentTime;
      mix.gain.cancelScheduledValues(now);
      mix.gain.setTargetAtTime(volume * 0.2, now, 0.03);
      mix.gain.setTargetAtTime(volume, now + 0.7, 0.35);
    },
    stop() {
      stopped = true;
      mix.gain.cancelScheduledValues(ctx.currentTime);
      mix.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
    },
  };
}
