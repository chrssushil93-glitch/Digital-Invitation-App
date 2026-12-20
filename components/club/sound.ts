"use client";
import type { Exp, SoundId } from "@/lib/club";

/**
 * Sound for The Midnight Club, made in the browser: a music-box arrangement of Auld Lang Syne (a
 * traditional, public-domain tune) and the effects (turnstile, seal, paper, pops, bells). Nothing plays
 * until the guest taps something (browsers require it, and it is polite). A host's own music and sounds
 * replace the built-in ones. The guest's on/off choice is kept on their device.
 */

export type Sfx =
  | "click" | "turnstile" | "creak" | "crack" | "paper" | "chime" | "pop" | "whoosh" | "clink"
  | "crank" | "ding" | "bell" | "miss" | "win" | "tick" | "firework" | "crackle" | "shuffle";

/** The built-in effect of each moment a host can give their own sound. */
export const BUILT_IN: Record<SoundId, Sfx> = { gate: "turnstile", seal: "crack", win: "win", miss: "miss", midnight: "bell" };
/** Which host sound (if any) stands in for a built-in effect. */
const MOMENT = Object.fromEntries(Object.entries(BUILT_IN).map(([id, sfx]) => [sfx, id])) as Partial<Record<Sfx, SoundId>>;

const PREF = "nm-club-sound";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let noiseBuf: AudioBuffer | null = null;
let on = true;
let chosen = false;
let wantMusic = false;
let custom: { music: string; sounds: Partial<Record<SoundId, string>> } = { music: "", sounds: {} };
let track: HTMLAudioElement | null = null;
/** Host music files that would not play here (gone, or a format this browser lacks): the tune stands in. */
const brokenMusic = new Set<string>();
/**
 * The host's moment sounds, fetched and decoded once the guest has tapped, so they play straight away and
 * also from a timer or an animation (a phone's browser lets a started AudioContext play at any time).
 */
const decoded = new Map<string, AudioBuffer | "loading" | "failed">();
let timer: ReturnType<typeof setInterval> | null = null;
let nextAt = 0;
let step = 0;
const listeners = new Set<() => void>();

function readPref() {
  try {
    const v = localStorage.getItem(PREF);
    if (v === "on" || v === "off") {
      on = v === "on";
      chosen = true;
    }
  } catch {
    /* private mode: the host's default stands */
  }
}
if (typeof window !== "undefined") readPref();

function emit() {
  listeners.forEach((f) => f());
}

function ensure(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.8;
    const comp = ctx.createDynamicsCompressor();
    master.connect(comp).connect(ctx.destination);
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.16;
    musicBus.connect(master);
    const len = ctx.sampleRate;
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    document.addEventListener("visibilitychange", () => {
      if (!ctx) return;
      if (document.hidden) {
        void ctx.suspend();
        track?.pause();
      } else if (on) {
        void ctx.resume();
        if (wantMusic && track) void track.play().catch(() => {});
      }
    });
  }
  return ctx;
}

// ---------------------------------------------------------------- the host's own files

function decode(c: AudioContext, data: ArrayBuffer): Promise<AudioBuffer> {
  // The callback form: older Safari has no promise form. Newer browsers return a promise as well.
  return new Promise((ok, fail) => {
    const p = c.decodeAudioData(data, ok, fail) as Promise<AudioBuffer> | undefined;
    p?.catch?.(() => {});
  });
}

/** Starts fetching the host's moment sounds this guest has not got yet (only once sound can play). */
function preload() {
  const c = ctx;
  if (!c || !on) return;
  for (const url of Object.values(custom.sounds)) {
    if (!url || decoded.has(url)) continue;
    decoded.set(url, "loading");
    fetch(url, { mode: "cors", credentials: "omit" })
      .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(`status ${r.status}`))))
      .then((data) => decode(c, data))
      .then((b) => decoded.set(url, b))
      .catch(() => decoded.set(url, "failed"));
  }
}

/** A host's moment sound; the built-in `fallback` plays instead when the file cannot (gone, or a format this browser lacks). */
function playFile(url: string, fallback: Sfx) {
  const b = decoded.get(url);
  if (ctx && master && b instanceof AudioBuffer) {
    const s = ctx.createBufferSource();
    s.buffer = b;
    const g = ctx.createGain();
    g.gain.value = 0.9;
    s.connect(g).connect(master);
    s.start(ctx.currentTime + 0.01);
    return;
  }
  // Not decoded yet, or it could not be: the browser's own player, which can start inside a tap.
  let fell = false;
  const instead = () => {
    if (fell) return;
    fell = true;
    synth(fallback);
  };
  const a = new Audio(url);
  a.volume = 0.8;
  a.addEventListener("error", instead, { once: true });
  void a.play().catch(instead);
  if (!b) preload();
}

// ---------------------------------------------------------------- building blocks

function env(g: GainNode, t: number, peak: number, attack: number, decay: number) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + attack + decay);
}

function tone(freq: number, t: number, dur: number, peak: number, type: OscillatorType = "sine", out?: AudioNode, bend = 0) {
  if (!ctx || !master) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (bend) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq * bend), t + dur);
  env(g, t, peak, 0.004, dur);
  o.connect(g).connect(out ?? master);
  o.start(t);
  o.stop(t + dur + 0.05);
}

function noise(t: number, dur: number, peak: number, filter: BiquadFilterType, freq: number, q = 1) {
  if (!ctx || !master || !noiseBuf) return;
  const s = ctx.createBufferSource();
  s.buffer = noiseBuf;
  s.playbackRate.value = 0.7 + Math.random() * 0.6;
  const f = ctx.createBiquadFilter();
  f.type = filter;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  env(g, t, peak, 0.003, dur);
  s.connect(f).connect(g).connect(master);
  s.start(t, Math.random() * 0.5);
  s.stop(t + dur + 0.05);
}

/** One music-box tine: the note, a bright octave and a short metallic tick. */
function tine(freq: number, t: number, vel = 1) {
  if (!musicBus) return;
  tone(freq, t, 1.5, 0.5 * vel, "sine", musicBus);
  tone(freq * 2, t, 0.55, 0.16 * vel, "sine", musicBus);
  tone(freq * 4.02, t, 0.12, 0.05 * vel, "triangle", musicBus);
}

// ---------------------------------------------------------------- the tune

// Auld Lang Syne in F (tonic F5), as [semitones from the tonic, beats]; null is a rest.
const TUNE: [number | null, number][] = [
  [-5, 1],
  [0, 1.5], [0, 0.5], [0, 1], [4, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 1],
  [0, 1.5], [0, 0.5], [4, 1], [7, 1], [9, 3], [9, 1],
  [7, 1.5], [4, 0.5], [4, 1], [0, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 1],
  [0, 1.5], [-3, 0.5], [-3, 1], [-5, 1], [0, 3], [9, 1],
  [7, 1.5], [4, 0.5], [4, 1], [0, 1], [2, 1.5], [0, 0.5], [2, 1], [9, 1],
  [7, 1.5], [4, 0.5], [4, 1], [7, 1], [9, 3], [12, 1],
  [7, 1.5], [4, 0.5], [4, 1], [0, 1], [2, 1.5], [0, 0.5], [2, 1], [4, 1],
  [0, 1.5], [-3, 0.5], [-3, 1], [-5, 1], [0, 3], [null, 3],
];
const TONIC = 698.46;
const BEAT = 0.62;

function schedule() {
  if (!ctx) return;
  while (nextAt < ctx.currentTime + 0.3) {
    const [semi, beats] = TUNE[step % TUNE.length];
    if (semi !== null) {
      const f = TONIC * Math.pow(2, semi / 12);
      tine(f, nextAt, step % 2 ? 0.85 : 1);
      // A soft low note on long notes, like the comb's bass teeth.
      if (beats >= 1.5) tine(f / 4, nextAt, 0.35);
    }
    nextAt += beats * BEAT;
    step++;
  }
}

function startMusic() {
  if (!on || !wantMusic) return;
  const url = custom.music;
  if (url && !brokenMusic.has(url)) {
    if (!track) {
      const t = new Audio(url);
      t.loop = true;
      t.volume = 0.55;
      t.addEventListener("error", () => {
        brokenMusic.add(url);
        if (track !== t) return;
        track = null;
        startMusic();
      });
      track = t;
    }
    void track.play().catch(() => {});
    return;
  }
  startTune();
}

/** The music box, from the top. */
function startTune() {
  const c = ensure();
  if (!c || timer) return;
  nextAt = c.currentTime + 0.15;
  step = 0;
  timer = setInterval(schedule, 80);
  schedule();
}

function stopMusic() {
  if (timer) clearInterval(timer);
  timer = null;
  track?.pause();
}

// ---------------------------------------------------------------- effects

function synth(name: Sfx) {
  const c = ensure();
  if (!c || !master) return;
  const t = c.currentTime + 0.01;
  switch (name) {
    case "click":
      noise(t, 0.03, 0.5, "bandpass", 2400, 4);
      break;
    case "tick":
      noise(t, 0.02, 0.35, "highpass", 4000);
      break;
    case "turnstile":
      [0, 0.09, 0.18].forEach((d) => noise(t + d, 0.04, 0.55, "bandpass", 1900 + d * 2000, 5));
      tone(90, t + 0.26, 0.18, 0.5, "triangle", undefined, 0.6);
      break;
    case "creak":
      tone(180, t, 0.9, 0.08, "sawtooth", undefined, 1.6);
      tone(120, t + 0.15, 0.8, 0.05, "sawtooth", undefined, 1.4);
      break;
    case "crack":
      noise(t, 0.12, 0.8, "bandpass", 1300, 2);
      [0.03, 0.07, 0.12, 0.16].forEach((d) => noise(t + d, 0.025, 0.4, "highpass", 3000));
      break;
    case "paper":
      for (let i = 0; i < 7; i++) noise(t + i * 0.06 + Math.random() * 0.03, 0.08, 0.22, "highpass", 2500 + Math.random() * 2000);
      break;
    case "chime":
      tine(TONIC * 1.5, t, 1);
      tine(TONIC * 2, t + 0.12, 0.9);
      break;
    case "pop":
      noise(t, 0.06, 0.9, "lowpass", 1800);
      tone(420, t, 0.08, 0.4, "triangle", undefined, 0.4);
      break;
    case "whoosh":
      noise(t, 0.35, 0.3, "bandpass", 900, 0.7);
      break;
    case "clink":
      tone(2600, t, 0.4, 0.25, "sine");
      tone(3900, t, 0.25, 0.12, "sine");
      break;
    case "crank":
      for (let i = 0; i < 6; i++) noise(t + i * 0.05, 0.03, 0.35, "bandpass", 1200, 6);
      break;
    case "ding":
      tone(1568, t, 0.9, 0.35, "sine");
      tone(3136, t, 0.4, 0.1, "sine");
      break;
    case "bell":
      [1, 2.76, 5.4].forEach((m, i) => tone(392 * m, t, 2.8 - i * 0.6, 0.35 / (i + 1), "sine"));
      break;
    case "miss":
      tone(330, t, 0.25, 0.25, "triangle", undefined, 0.7);
      tone(247, t + 0.18, 0.35, 0.22, "triangle", undefined, 0.7);
      break;
    case "win":
      [0, 4, 7, 12].forEach((s, i) => tine(TONIC * Math.pow(2, s / 12), t + i * 0.09, 0.9));
      break;
    case "firework":
      noise(t, 0.5, 0.5, "lowpass", 700);
      for (let i = 0; i < 9; i++) noise(t + 0.2 + Math.random() * 0.5, 0.03, 0.25, "highpass", 3500);
      break;
    case "crackle":
      // A willow's sparks dying out: dry little snaps, thinning over a second and a half.
      for (let i = 0; i < 22; i++) {
        const d = Math.pow(Math.random(), 1.6) * 1.5;
        noise(t + 0.15 + d, 0.012 + Math.random() * 0.012, 0.2 * (1 - d / 1.8), "highpass", 3800 + Math.random() * 2500);
      }
      break;
    case "shuffle":
      for (let i = 0; i < 10; i++) noise(t + i * 0.035, 0.03, 0.25, "bandpass", 2600, 3);
      break;
  }
}

// ---------------------------------------------------------------- the public face

export const sound = {
  /** The host's settings: their default (when the guest has not chosen), their music and sounds. */
  configure(a: Exp["audio"]) {
    if (!chosen) on = a.on;
    const changed = custom.music !== a.music;
    custom = { music: a.music, sounds: a.sounds };
    // New music (or back to the tune): whatever plays stops, and the new one starts if music is wanted.
    if (changed) {
      stopMusic();
      track = null;
      if (wantMusic) startMusic();
    }
    preload();
    emit();
  },
  /** Call from a tap or key press: browsers only let sound start from one. */
  unlock() {
    const c = ensure();
    if (c && c.state === "suspended" && on) void c.resume();
    preload();
  },
  isOn: () => on,
  setOn(v: boolean) {
    on = v;
    chosen = true;
    try {
      localStorage.setItem(PREF, v ? "on" : "off");
    } catch {
      /* not kept */
    }
    if (v) {
      sound.unlock();
      startMusic();
    } else stopMusic();
    emit();
  },
  subscribe(f: () => void) {
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  },
  /** Background music on (when sound is on) or off. */
  music(play: boolean) {
    wantMusic = play;
    if (play) startMusic();
    else stopMusic();
  },
  /** The dashboard: a built-in effect, whatever the guest's settings say (call from a tap). */
  sample(name: Sfx) {
    const c = ensure();
    if (!c) return;
    if (c.state === "suspended") void c.resume();
    synth(name);
  },
  /** The dashboard: the built-in tune on or off (call from a tap). */
  tune(play: boolean) {
    if (!play) {
      stopMusic();
      return;
    }
    const c = ensure();
    if (c?.state === "suspended") void c.resume();
    startTune();
  },
  sfx(name: Sfx) {
    if (!on) return;
    const moment = MOMENT[name];
    const url = moment ? custom.sounds[moment] : "";
    if (url) playFile(url, name);
    else synth(name);
  },
};
