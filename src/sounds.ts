import type { ExpressionName } from "./expressions.ts";

// A small chiptune synth on plain Web Audio. Every node a sound makes is
// stopped and disconnected when it ends; the reverb, pulse waves, noise and
// drive curve are built once and shared.

type Wave = "sine" | "triangle" | "sawtooth" | "square" | "pulse12" | "pulse25" | "noise";

type Note = {
  wave: Wave;
  /** Start pitch in Hz. Noise ignores it. */
  f?: number;
  /** Glide to this pitch over the note. */
  to?: number;
  /** Start, in seconds from the sound's start. */
  at: number;
  /** Seconds from peak to silence. */
  len: number;
  gain: number;
  attack?: number;
  /** -1 left to 1 right, or a sweep from one to the other. */
  pan?: number | [number, number];
  /** Rate in Hz and depth in cents. */
  vibrato?: [number, number];
  /** Rate in Hz and depth 0–1. */
  tremolo?: [number, number];
  filter?: { type: BiquadFilterType; f: number; to?: number; q?: number };
  drive?: boolean;
};

type Sound = { notes: Note[]; space: number };

const midi = (n: number) => 440 * 2 ** ((n - 69) / 12);

// Expressions, on the three LEDs' positions so arpeggios walk across them.
const LEFT = -0.35;
const RIGHT = 0.35;

// Rapid clicks climb this scale, so a run of faces sounds like it's getting excited.
const COMBO = [0, 2, 4, 5, 7];
const COMBO_WINDOW = 0.9;
const IDLE_SUSPEND_MS = 12_000;

type Graph = {
  ctx: AudioContext;
  dry: GainNode;
  wet: GainNode;
  pulse: Map<number, PeriodicWave>;
  noise: AudioBuffer;
  curve: Float32Array<ArrayBuffer>;
};

let graph: Graph | null = null;

function impulse(ctx: AudioContext, seconds: number) {
  const length = Math.ceil(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      // Damp the tail: later reflections lose their highs first.
      const damp = 0.2 + 0.75 * t;
      low = low * damp + (Math.random() * 2 - 1) * (1 - damp);
      data[i] = low * (1 - t) ** 3;
    }
  }
  return buffer;
}

function build(): Graph {
  const ctx = new AudioContext({ latencyHint: "interactive" });

  // Square waves alias above a few kHz; shelve them down, then limit so stacked
  // voices never clip.
  const shelf = ctx.createBiquadFilter();
  shelf.type = "highshelf";
  shelf.frequency.value = 4500;
  shelf.gain.value = -7;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -12;
  limiter.knee.value = 6;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.15;
  const master = ctx.createGain();
  master.gain.value = 0.9;
  shelf.connect(limiter).connect(master).connect(ctx.destination);

  const dry = ctx.createGain();
  dry.connect(shelf);
  const wet = ctx.createGain();
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse(ctx, 1.6);
  wet.connect(reverb).connect(shelf);

  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++)
    curve[i] = Math.tanh(6 * ((i / (curve.length - 1)) * 2 - 1));

  const g = { ctx, dry, wet, pulse: new Map(), noise, curve };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) void ctx.suspend();
  });
  return g;
}

// NES-style narrow pulses: thinner duty, more nasal.
function pulseWave(g: Graph, duty: number) {
  let wave = g.pulse.get(duty);
  if (!wave) {
    const n = 48;
    const real = new Float32Array(n);
    const imag = new Float32Array(n);
    for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty);
    wave = g.ctx.createPeriodicWave(real, imag);
    g.pulse.set(duty, wave);
  }
  return wave;
}

let suspendTimer: ReturnType<typeof setTimeout> | undefined;
function keepAwake(g: Graph, seconds: number) {
  clearTimeout(suspendTimer);
  // Whatever the state says: it can still read "running" while a suspend is
  // under way, which would silence this sound.
  void g.ctx.resume();
  suspendTimer = setTimeout(() => void g.ctx.suspend(), seconds * 1000 + IDLE_SUSPEND_MS);
}

type Voice = {
  out: GainNode;
  sources: AudioScheduledSourceNode[];
  live: number;
};

function play(sound: Sound, { transpose = 0, volume = 1, choke = false } = {}) {
  graph ??= build();
  const g = graph;
  const { ctx } = g;
  const t0 = ctx.currentTime + 0.005;
  const cents = transpose * 100 + (Math.random() * 2 - 1) * 8;

  const out = ctx.createGain();
  out.gain.value = volume;
  out.connect(g.dry);
  let send: GainNode | null = null;
  if (sound.space > 0) {
    send = ctx.createGain();
    send.gain.value = sound.space;
    out.connect(send).connect(g.wet);
  }
  const voice: Voice = { out, sources: [], live: 0 };
  let end = 0;

  for (const n of sound.notes) {
    const start = t0 + n.at;
    const peak = start + (n.attack ?? 0.004);
    const stop = peak + n.len;
    end = Math.max(end, stop);
    const nodes: AudioNode[] = [];
    const sources: AudioScheduledSourceNode[] = [];

    let src: AudioScheduledSourceNode;
    if (n.wave === "noise") {
      const buffer = ctx.createBufferSource();
      buffer.buffer = g.noise;
      buffer.loop = true;
      src = buffer;
    } else {
      const osc = ctx.createOscillator();
      if (n.wave === "pulse12") osc.setPeriodicWave(pulseWave(g, 0.125));
      else if (n.wave === "pulse25") osc.setPeriodicWave(pulseWave(g, 0.25));
      else osc.type = n.wave;
      const f = n.f ?? 440;
      osc.frequency.setValueAtTime(f, start);
      if (n.to) osc.frequency.exponentialRampToValueAtTime(n.to, stop);
      osc.detune.value = cents;
      if (n.vibrato) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = n.vibrato[0];
        const depth = ctx.createGain();
        depth.gain.value = n.vibrato[1];
        lfo.connect(depth).connect(osc.detune);
        sources.push(lfo);
        nodes.push(lfo, depth);
      }
      src = osc;
    }
    sources.push(src);
    nodes.push(src);

    let tail: AudioNode = src;
    if (n.filter) {
      const filter = ctx.createBiquadFilter();
      filter.type = n.filter.type;
      filter.Q.value = n.filter.q ?? 0.8;
      filter.frequency.setValueAtTime(n.filter.f, start);
      if (n.filter.to) filter.frequency.exponentialRampToValueAtTime(n.filter.to, stop);
      tail = tail.connect(filter);
      nodes.push(filter);
    }
    if (n.drive) {
      const shaper = ctx.createWaveShaper();
      shaper.curve = g.curve;
      shaper.oversample = "2x";
      tail = tail.connect(shaper);
      nodes.push(shaper);
    }

    const env = ctx.createGain();
    env.gain.setValueAtTime(0, start);
    env.gain.linearRampToValueAtTime(n.gain, peak);
    env.gain.setTargetAtTime(0, peak, n.len / 5);
    tail = tail.connect(env);
    nodes.push(env);

    if (n.tremolo) {
      const amp = ctx.createGain();
      amp.gain.value = 1 - n.tremolo[1] / 2;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = n.tremolo[0];
      const depth = ctx.createGain();
      depth.gain.value = n.tremolo[1] / 2;
      lfo.connect(depth).connect(amp.gain);
      tail = tail.connect(amp);
      sources.push(lfo);
      nodes.push(amp, lfo, depth);
    }

    if (n.pan !== undefined) {
      const panner = ctx.createStereoPanner();
      const [from, to] = typeof n.pan === "number" ? [n.pan, n.pan] : n.pan;
      panner.pan.setValueAtTime(from, start);
      if (to !== from) panner.pan.linearRampToValueAtTime(to, stop);
      tail = tail.connect(panner);
      nodes.push(panner);
    }
    tail.connect(out);

    for (const s of sources) {
      // Start noise somewhere random in the shared buffer so bursts don't repeat.
      if (s instanceof AudioBufferSourceNode) s.start(start, Math.random() * 0.9);
      else s.start(start);
      s.stop(stop + 0.05);
    }
    voice.live++;
    src.onended = () => {
      for (const node of nodes) node.disconnect();
      if (--voice.live === 0) {
        out.disconnect();
        send?.disconnect();
      }
    };
    voice.sources.push(...sources);
  }

  if (choke) {
    if (current) fade(current, ctx.currentTime);
    current = voice;
  }
  keepAwake(g, end - ctx.currentTime);
}

// Starting a face cuts the last one short, so fast clicks don't pile up into mush.
let current: Voice | null = null;
function fade(voice: Voice, now: number) {
  voice.out.gain.setTargetAtTime(0, now, 0.012);
  for (const s of voice.sources) {
    try {
      s.stop(now + 0.06);
    } catch {}
  }
}

const SOUNDS: Record<ExpressionName, () => Sound> = {
  neutral: () => ({
    notes: [
      {
        wave: "pulse25",
        f: midi(81),
        to: midi(80),
        at: 0,
        len: 0.07,
        gain: 0.2,
      },
      { wave: "sine", f: midi(93), at: 0, len: 0.04, gain: 0.06 },
    ],
    space: 0.05,
  }),

  happy: () => ({
    notes: [
      ...[72, 76, 79].map((n, i) => ({
        wave: "pulse25" as const,
        f: midi(n),
        at: i * 0.07,
        len: 0.09,
        gain: 0.18,
        pan: [LEFT, 0, RIGHT][i],
      })),
      {
        wave: "pulse25",
        f: midi(84),
        at: 0.21,
        len: 0.28,
        gain: 0.18,
        vibrato: [7, 14],
      },
      { wave: "triangle", f: midi(60), at: 0.21, len: 0.22, gain: 0.22 },
    ],
    space: 0.18,
  }),

  surprised: () => ({
    notes: [
      { wave: "sine", f: 300, to: 1400, at: 0, len: 0.2, gain: 0.32 },
      {
        wave: "pulse25",
        f: midi(88),
        at: 0.17,
        len: 0.05,
        gain: 0.14,
        pan: RIGHT,
      },
      {
        wave: "pulse25",
        f: midi(88),
        at: 0.24,
        len: 0.08,
        gain: 0.14,
        pan: RIGHT,
      },
    ],
    space: 0.12,
  }),

  sleepy: () => ({
    notes: [
      {
        wave: "triangle",
        f: 420,
        to: 150,
        at: 0,
        attack: 0.15,
        len: 0.85,
        gain: 0.34,
        vibrato: [3, 30],
        filter: { type: "lowpass", f: 1200, to: 500 },
      },
      ...[1.05, 1.45].map((at) => ({
        wave: "noise" as const,
        at,
        attack: 0.08,
        len: 0.22,
        gain: 0.05,
        filter: { type: "bandpass" as const, f: 1600, to: 900, q: 3 },
      })),
    ],
    space: 0.3,
  }),

  angry: () => ({
    notes: [
      ...[0, 0.2].flatMap((at, i) => [
        {
          wave: "sawtooth" as const,
          f: 98 - i * 6,
          at,
          len: 0.22,
          gain: 0.2,
          drive: true,
          filter: { type: "lowpass" as const, f: 1600, to: 300, q: 4 },
        },
        {
          wave: "sawtooth" as const,
          f: 104 - i * 6,
          at,
          len: 0.22,
          gain: 0.2,
          drive: true,
          filter: { type: "lowpass" as const, f: 1600, to: 300, q: 4 },
        },
      ]),
      {
        wave: "noise",
        at: 0,
        len: 0.08,
        gain: 0.14,
        filter: { type: "bandpass", f: 900, q: 1.5 },
      },
    ],
    space: 0,
  }),

  sad: () => ({
    notes: [
      {
        wave: "triangle",
        f: midi(67),
        at: 0,
        len: 0.26,
        gain: 0.28,
        pan: RIGHT,
      },
      { wave: "triangle", f: midi(63), at: 0.24, len: 0.26, gain: 0.28 },
      {
        wave: "triangle",
        f: midi(60),
        to: midi(59),
        at: 0.48,
        len: 0.75,
        gain: 0.3,
        pan: LEFT,
        vibrato: [5, 18],
      },
      {
        wave: "sine",
        f: midi(72),
        at: 0.48,
        len: 0.6,
        gain: 0.06,
        vibrato: [5, 18],
      },
    ],
    space: 0.32,
  }),

  love: () => ({
    notes: [
      { wave: "sine", f: 150, to: 55, at: 0, len: 0.13, gain: 0.6 },
      { wave: "sine", f: 150, to: 55, at: 0.16, len: 0.13, gain: 0.5 },
      ...[88, 91, 96].map((n, i) => ({
        wave: "triangle" as const,
        f: midi(n),
        at: 0.34 + i * 0.07,
        len: 0.25,
        gain: 0.16,
        pan: [LEFT, RIGHT, 0][i],
      })),
    ],
    space: 0.25,
  }),

  dizzy: () => {
    const way = Math.random() < 0.5 ? 1 : -1;
    return {
      notes: [
        {
          wave: "sine",
          f: 720,
          to: 420,
          at: 0,
          attack: 0.02,
          len: 0.75,
          gain: 0.3,
          vibrato: [9, 350],
          pan: [-0.6 * way, 0.6 * way],
        },
        {
          wave: "triangle",
          f: 360,
          to: 210,
          at: 0.05,
          attack: 0.02,
          len: 0.7,
          gain: 0.12,
          vibrato: [6, 200],
          pan: [0.6 * way, -0.6 * way],
        },
      ],
      space: 0.25,
    };
  },

  wink: () => ({
    notes: [
      { wave: "pulse25", f: midi(81), at: 0, len: 0.06, gain: 0.16 },
      {
        wave: "pulse12",
        f: midi(88),
        at: 0.07,
        len: 0.14,
        gain: 0.18,
        pan: RIGHT,
      },
      {
        wave: "noise",
        at: 0.07,
        len: 0.02,
        gain: 0.08,
        pan: RIGHT,
        filter: { type: "highpass", f: 4000 },
      },
    ],
    space: 0.1,
  }),

  laughing: () => {
    const has = 4 + Math.round(Math.random());
    return {
      notes: Array.from({ length: has }, (_, i) => ({
        wave: "pulse12" as const,
        f: midi(79 - i),
        to: midi(79 - i) * 0.85,
        at: i * 0.12,
        len: 0.08,
        gain: 0.2,
        pan: i % 2 ? LEFT / 2 : RIGHT / 2,
        filter: { type: "lowpass" as const, f: 3200 },
      })),
      space: 0.08,
    };
  },

  excited: () => ({
    notes: [
      ...[72, 76, 79, 84, 88, 91].map((n, i) => ({
        wave: "pulse25" as const,
        f: midi(n),
        at: i * 0.045,
        len: i === 5 ? 0.22 : 0.08,
        gain: 0.16,
        pan: -0.5 + i * 0.2,
        vibrato: i === 5 ? ([8, 16] as [number, number]) : undefined,
      })),
      {
        wave: "noise",
        at: 0.26,
        attack: 0.03,
        len: 0.25,
        gain: 0.04,
        filter: { type: "highpass", f: 6000 },
      },
    ],
    space: 0.2,
  }),

  crying: () => ({
    notes: [
      {
        wave: "triangle",
        f: 620,
        to: 300,
        at: 0,
        attack: 0.05,
        len: 0.85,
        gain: 0.3,
        vibrato: [7, 50],
        tremolo: [6, 0.6],
      },
      ...[0.98, 1.1].map((at) => ({
        wave: "noise" as const,
        at,
        attack: 0.02,
        len: 0.05,
        gain: 0.06,
        filter: { type: "bandpass" as const, f: 2600, q: 2 },
      })),
    ],
    space: 0.32,
  }),

  cool: () => ({
    notes: [
      {
        wave: "sawtooth",
        f: 82,
        to: 110,
        at: 0,
        len: 0.32,
        gain: 0.22,
        filter: { type: "lowpass", f: 500, to: 1400, q: 6 },
      },
      {
        wave: "triangle",
        f: midi(88),
        at: 0.3,
        len: 0.12,
        gain: 0.16,
        pan: LEFT,
      },
      {
        wave: "triangle",
        f: midi(95),
        at: 0.38,
        len: 0.35,
        gain: 0.16,
        pan: RIGHT,
        vibrato: [6, 12],
      },
    ],
    space: 0.18,
  }),

  confused: () => ({
    notes: [
      {
        wave: "sine",
        f: 320,
        to: 560,
        at: 0,
        len: 0.17,
        gain: 0.32,
        pan: LEFT,
      },
      {
        wave: "sine",
        f: 560,
        to: 380,
        at: 0.18,
        len: 0.2,
        gain: 0.28,
        pan: RIGHT,
      },
      {
        wave: "pulse12",
        f: midi(84),
        to: midi(88),
        at: 0.44,
        len: 0.08,
        gain: 0.1,
      },
    ],
    space: 0.1,
  }),

  skeptical: () => ({
    notes: [
      {
        wave: "triangle",
        f: 200,
        to: 170,
        at: 0,
        attack: 0.04,
        len: 0.4,
        gain: 0.38,
        tremolo: [12, 0.5],
        filter: { type: "lowpass", f: 800 },
      },
      {
        wave: "triangle",
        f: 170,
        to: 196,
        at: 0.42,
        attack: 0.02,
        len: 0.14,
        gain: 0.24,
        filter: { type: "lowpass", f: 800 },
      },
    ],
    space: 0.08,
  }),
};

let lastAt = -Infinity;
let streak = 0;

/** Plays a face's motif. Faces played in quick succession climb in pitch. */
export function playExpression(name: ExpressionName) {
  const now = performance.now() / 1000;
  streak = now - lastAt < COMBO_WINDOW ? Math.min(streak + 1, COMBO.length - 1) : 0;
  lastAt = now;
  play(SOUNDS[name](), { transpose: COMBO[streak], choke: true });
}

export type Cue = "on" | "off" | "pop" | "swish" | "tick" | "click";

const CUES: Record<Cue, (pitch: number) => Sound> = {
  on: (p) => ({
    notes: [
      { wave: "pulse25", f: midi(76 + p), at: 0, len: 0.04, gain: 0.12 },
      { wave: "pulse25", f: midi(83 + p), at: 0.05, len: 0.07, gain: 0.12 },
    ],
    space: 0.05,
  }),
  off: (p) => ({
    notes: [
      { wave: "pulse25", f: midi(83 + p), at: 0, len: 0.04, gain: 0.12 },
      { wave: "pulse25", f: midi(76 + p), at: 0.05, len: 0.07, gain: 0.12 },
    ],
    space: 0.05,
  }),
  pop: (p) => ({
    notes: [
      {
        wave: "sine",
        f: midi(72 + p),
        to: midi(84 + p),
        at: 0,
        len: 0.06,
        gain: 0.25,
      },
      { wave: "pulse12", f: midi(91 + p), at: 0.05, len: 0.05, gain: 0.06 },
    ],
    space: 0.08,
  }),
  swish: (p) => ({
    notes: [
      {
        wave: "noise",
        at: 0,
        attack: 0.05,
        len: 0.12,
        gain: 0.1,
        pan: [LEFT, RIGHT],
        filter: { type: "bandpass", f: 700, to: 3500, q: 1.4 },
      },
      {
        wave: "sine",
        f: midi(79 + p),
        to: midi(91 + p),
        at: 0.1,
        len: 0.05,
        gain: 0.16,
      },
    ],
    space: 0.12,
  }),
  tick: (p) => ({
    notes: [{ wave: "pulse12", f: midi(84 + p), at: 0, len: 0.025, gain: 0.08 }],
    space: 0,
  }),
  click: (p) => ({
    notes: [
      {
        wave: "noise",
        at: 0,
        len: 0.012,
        gain: 0.12,
        filter: { type: "highpass", f: 2500 },
      },
      {
        wave: "sine",
        f: 1400 * 2 ** (p / 12),
        to: 700,
        at: 0,
        len: 0.03,
        gain: 0.12,
      },
    ],
    space: 0,
  }),
};

export const isCue = (value: unknown): value is Cue =>
  typeof value === "string" && Object.hasOwn(CUES, value);

/** Short interface sounds. `pitch` shifts the cue in semitones. */
export function playCue(cue: Cue, pitch = 0) {
  play(CUES[cue](pitch), { volume: 0.8 });
}
