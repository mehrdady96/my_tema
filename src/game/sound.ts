// All sounds, made in code: no audio files. Only for the ears: nothing here changes the race.
// Too loud, too quiet or annoying? Change the numbers in VOLUME. Set one to 0 to switch that sound off.
import type { VehicleKind } from "../shared/types.ts";
import { createMusic } from "./music.ts";

const VOLUME = {
  everything: 0.9,
  music: 0.2,
  steps: 0.22,
  jump: 0.4,
  land: 0.6,
  combo: 0.25,
  crash: 0.9,
  laneChange: 0.35,
  traffic: 0.25, // the steady rumble of the road
  bus: 0.07, // the Metrobüs engine when it is close
  horns: 0.05, // a distant horn now and then
  finish: 0.3,
};

// Each new roof in a combo plays the next note. They come from the music's own scale, starting on D.
const SCALE = [0, 4, 5, 7, 10, 12, 16, 17, 19, 22, 24];
const note = (steps: number, base = 293.66) => base * 2 ** (steps / 12);

export interface RoadState {
  speed: number; // of the player, metres per second
  standing: boolean;
  onRoof: boolean;
  busAhead: number; // metres, negative when the bus is behind
  busSpeed: number;
  progress: number; // of the player, 0 to 1
}

/** Works with a normal audio context in the game and an offline one in checks. */
export function createSound(ctx: BaseAudioContext, muted = false) {
  const master = ctx.createGain();
  const limiter = ctx.createDynamicsCompressor(); // keeps many sounds at once from distorting
  limiter.threshold.value = -12;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  master.gain.value = muted ? 0 : VOLUME.everything;
  master.connect(limiter).connect(ctx.destination);

  const hiss = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const samples = hiss.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  /** A volume that rises quickly and fades out. */
  const envelope = (volume: number, start: number, seconds: number, attack: number) => {
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + attack);
    gain.gain.setTargetAtTime(0, start + attack, seconds / 4.5);
    gain.connect(master);
    return gain;
  };

  const tone = (shape: OscillatorType, from: number, to: number, seconds: number, volume: number, delay = 0, attack = 0.006) => {
    if (volume <= 0) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createOscillator();
    source.type = shape;
    source.frequency.setValueAtTime(from, start);
    source.frequency.exponentialRampToValueAtTime(to, start + seconds);
    source.connect(envelope(volume, start, seconds, attack));
    source.start(start);
    source.stop(start + seconds);
  };

  const noise = (filter: BiquadFilterType, from: number, to: number, seconds: number, volume: number, delay = 0, attack = 0.004, sharp = 1) => {
    if (volume <= 0) return;
    const start = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = hiss;
    source.loop = true;
    const shape = ctx.createBiquadFilter();
    shape.type = filter;
    shape.Q.value = sharp;
    shape.frequency.setValueAtTime(from, start);
    shape.frequency.exponentialRampToValueAtTime(to, start + seconds);
    source.connect(shape).connect(envelope(volume, start, seconds, attack));
    source.start(start, Math.random());
    source.stop(start + seconds);
  };

  const horn = (volume: number, delay = 0, seconds = 0.22, pitch = 1) => {
    tone("square", 415 * pitch, 413 * pitch, seconds, volume * 0.5, delay, 0.015);
    tone("sawtooth", 523 * pitch, 521 * pitch, seconds, volume * 0.5, delay, 0.015);
  };

  const music = createMusic(ctx, master, VOLUME.music);

  // Sounds that play during the whole race
  const background = ctx.createGain();
  background.connect(master);
  const road = ctx.createBufferSource();
  road.buffer = hiss;
  road.loop = true;
  const roadTone = ctx.createBiquadFilter();
  roadTone.type = "lowpass";
  roadTone.frequency.value = 260;
  const roadVolume = ctx.createGain();
  roadVolume.gain.value = VOLUME.traffic;
  road.connect(roadTone).connect(roadVolume).connect(background);
  road.start();

  const engine = ctx.createOscillator();
  engine.type = "sawtooth";
  engine.frequency.value = 60;
  const engineTone = ctx.createBiquadFilter();
  engineTone.type = "lowpass";
  engineTone.frequency.value = 340;
  const engineVolume = ctx.createGain();
  engineVolume.gain.value = 0;
  const engineSide = ctx.createStereoPanner();
  engineSide.pan.value = -0.6; // the Metrobüs lane is on the left
  engine.connect(engineTone).connect(engineVolume).connect(engineSide).connect(background);
  engine.start();

  let stride = 0;
  let nextHorn = 5;
  const lastPlayed = new Map<string, number>();
  /** Stops the same sound from piling up, for example with ?fast=20. */
  const tooSoon = (name: string) => {
    if (ctx.currentTime - (lastPlayed.get(name) ?? -1) < 0.05) return true;
    lastPlayed.set(name, ctx.currentTime);
    return false;
  };

  return {
    jump(fromRoof: boolean) {
      if (tooSoon("jump")) return;
      noise("bandpass", 500, 2200, 0.22, VOLUME.jump, 0, 0.03);
      tone("sine", fromRoof ? 330 : 240, fromRoof ? 760 : 520, 0.18, VOLUME.jump * 0.8);
    },

    drop() {
      if (tooSoon("drop")) return;
      tone("sine", 900, 220, 0.16, VOLUME.jump * 0.6);
    },

    laneChange() {
      if (tooSoon("lane")) return;
      noise("bandpass", 1400, 700, 0.13, VOLUME.laneChange, 0, 0.03, 1.5);
    },

    /** roof is the vehicle landed on, or undefined for the road. Bigger vehicles sound deeper. */
    land(roof: VehicleKind | undefined, combo: number) {
      if (tooSoon("land")) return;
      if (!roof) {
        tone("sine", 130, 48, 0.16, VOLUME.land);
        noise("lowpass", 700, 200, 0.12, VOLUME.land * 0.6);
        return;
      }
      const size = roof === "truck" || roof === "cityBus" ? 0.6 : roof === "dolmus" ? 0.8 : 1;
      tone("sine", 210 * size, 80 * size, 0.18, VOLUME.land * 0.9);
      tone("triangle", 640 * size, 590 * size, 0.2, VOLUME.land * 0.22); // thin metal
      noise("bandpass", 1800 * size, 900 * size, 0.07, VOLUME.land * 0.6);
      const pitch = note(SCALE[Math.min(combo, SCALE.length) - 1] ?? 0);
      tone("triangle", pitch, pitch, 0.28, VOLUME.combo, 0.03);
      tone("sine", pitch * 2, pitch * 2, 0.2, VOLUME.combo * 0.4, 0.03);
    },

    crash() {
      if (tooSoon("crash")) return;
      music.dip();
      tone("sine", 170, 38, 0.35, VOLUME.crash);
      noise("lowpass", 4200, 300, 0.4, VOLUME.crash * 0.8);
      tone("square", 310, 270, 0.16, VOLUME.crash * 0.14);
      tone("triangle", 1130, 1040, 0.3, VOLUME.crash * 0.16, 0.02);
      horn(VOLUME.crash * 0.3, 0.32, 0.14); // an annoyed driver
      horn(VOLUME.crash * 0.3, 0.52, 0.34);
    },

    finish(won: boolean) {
      if (won) {
        [0, 4, 7, 12].forEach((step, i) => {
          tone("triangle", note(step, 523), note(step, 523), i === 3 ? 0.9 : 0.22, VOLUME.finish, i * 0.13);
          tone("square", note(step, 261.6), note(step, 261.6), i === 3 ? 0.7 : 0.18, VOLUME.finish * 0.25, i * 0.13);
        });
        tone("triangle", note(16, 523), note(16, 523), 0.9, VOLUME.finish * 0.7, 0.39);
      } else {
        [7, 4, 0].forEach((step, i) => tone("triangle", note(step, 262), note(step - 0.5, 262), i === 2 ? 0.7 : 0.26, VOLUME.finish, i * 0.24));
        horn(VOLUME.finish * 0.5, 0.95, 0.5, 0.55); // the Metrobüs says goodbye
      }
    },

    /** Call every frame. */
    update(dt: number, state: RoadState) {
      music.update(state);
      const now = ctx.currentTime;
      const near = Math.exp(-Math.abs(state.busAhead) / 22);
      engineVolume.gain.setTargetAtTime(VOLUME.bus * near, now, 0.12);
      engine.frequency.setTargetAtTime(38 + state.busSpeed * 1.7, now, 0.15);
      roadVolume.gain.setTargetAtTime(VOLUME.traffic * (0.6 + state.speed / 50), now, 0.2);

      const before = Math.floor(stride);
      stride += (state.speed * dt * 0.85) / Math.PI; // the same rhythm as the legs in runner.ts
      if (state.standing && Math.floor(stride) !== before && !tooSoon("step")) {
        if (state.onRoof) noise("bandpass", 1500, 1000, 0.05, VOLUME.steps, 0, 0.002, 3);
        else noise("lowpass", 520, 260, 0.06, VOLUME.steps * 1.4, 0, 0.002);
      }

      nextHorn -= dt;
      if (nextHorn <= 0) {
        nextHorn = 7 + Math.random() * 9;
        horn(VOLUME.horns, 0, 0.16, 0.8 + Math.random() * 0.4);
        if (Math.random() < 0.5) horn(VOLUME.horns, 0.24, 0.24, 0.9);
      }
    },

    mute(silent: boolean) {
      master.gain.setTargetAtTime(silent ? 0 : VOLUME.everything, ctx.currentTime, 0.02);
    },

    /** Fades out the music, the road and the engine. The finish sound keeps playing. */
    stop() {
      music.stop();
      background.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
      road.stop(ctx.currentTime + 1);
      engine.stop(ctx.currentTime + 1);
    },
  };
}

let shared: AudioContext | undefined;
const SAVED = "metrobus-muted";

/** Sound for one race, with a mute button (or the M key). Without audio support, the race runs silently. */
export function startRaceSound(): ReturnType<typeof createSound> | undefined {
  try {
    shared ??= new AudioContext();
  } catch (err) {
    console.warn("[game] no sound on this device", err);
    return undefined;
  }
  const ctx = shared;
  let muted = false;
  try {
    muted = localStorage.getItem(SAVED) === "1";
  } catch {} // storage can be blocked; then the choice is simply not remembered

  const sound = createSound(ctx, muted);
  const stopper = new AbortController();
  const { signal } = stopper;
  // Browsers only allow sound after a touch or key press, and phones can pause it again.
  const wake = () => {
    if (!document.hidden && ctx.state !== "running") void ctx.resume().catch(() => {});
  };
  wake();
  for (const type of ["pointerup", "touchend", "keydown"]) addEventListener(type, wake, { signal });
  document.addEventListener("visibilitychange", () => (document.hidden ? void ctx.suspend().catch(() => {}) : wake()), { signal });

  const button = document.createElement("button");
  button.style.cssText =
    "position:fixed;right:calc(12px + env(safe-area-inset-right,0px));bottom:calc(12px + env(safe-area-inset-bottom,0px));z-index:5;" +
    "width:48px;height:48px;border:0;border-radius:50%;background:#1b1b2299;color:#fff;font-size:22px;cursor:pointer";
  const show = () => {
    button.textContent = muted ? "🔇" : "🔊";
    button.ariaLabel = muted ? "Sesi aç" : "Sesi kapat";
  };
  const toggle = () => {
    muted = !muted;
    sound.mute(muted);
    show();
    try {
      localStorage.setItem(SAVED, muted ? "1" : "0");
    } catch {}
  };
  show();
  button.addEventListener("click", () => {
    toggle();
    button.blur(); // or Space would press the button instead of jumping
  });
  addEventListener("keydown", (event) => event.code === "KeyM" && !event.repeat && toggle(), { signal });
  document.body.append(button);

  return {
    ...sound,
    stop() {
      sound.stop();
      stopper.abort();
      button.remove();
    },
  };
}
