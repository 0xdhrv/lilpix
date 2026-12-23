import type { CostumeName } from "./costumes.ts";
import type { Pose, Rig, Vec } from "./costume-rig.ts";
import { HAT_ROOT, HAT_TIP } from "./costume-parts.ts";
import { ball, mapleLeaf, tube, vec } from "./costume-shapes.ts";

// Times are in milliseconds since the costume went on; positions and angles
// are in the logo's head coordinates (see costume-rig.ts). Meshes were captured
// at t = 0, so bending motions move vertices by the change since then.

type Motion = (t: number, rig: Rig) => Partial<Pose> | void;

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/** sin wave with a period in ms and a phase in turns. */
const wave = (t: number, period: number, phase = 0) => Math.sin((t / period + phase) * TAU);

/** Deterministic noise in [0, 1). */
function hash(n: number) {
  const v = 43758.5453 * Math.sin(127.1 * n + 311.7);
  return v - Math.floor(v);
}

/** Smooth value noise in [-1, 1]. */
function noise(x: number, seed = 0) {
  const i = Math.floor(x);
  const f = x - i;
  const a = 2 * hash(i + 101 * seed) - 1;
  const b = 2 * hash(i + 1 + 101 * seed) - 1;
  return a + (b - a) * f * f * (3 - 2 * f);
}

/** CSS cubic-bezier timing function. */
function bezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (a: number, b: number, t: number) =>
    3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3;
  return (x: number) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 24; i++) {
      const mid = (lo + hi) / 2;
      if (at(x1, x2, mid) < x) lo = mid;
      else hi = mid;
    }
    return at(y1, y2, (lo + hi) / 2);
  };
}

const ease = {
  out: bezier(0.22, 1, 0.36, 1),
  in: bezier(0.55, 0, 1, 0.45),
  inOut: bezier(0.65, 0, 0.35, 1),
  snap: bezier(0.2, 0, 0, 1),
};

/**
 * A pulse that repeats every `period` ms after `delay`: rises over `attack`,
 * holds, falls over `release`, each beat pushed later by up to `jitter` of the
 * spare time so it doesn't feel metronomic.
 */
function pulse(
  t: number,
  period: number,
  delay: number,
  attack: number,
  hold: number,
  release: number,
  jitter: number,
) {
  if (t < delay) return 0;
  const a = t - delay;
  const k = Math.floor(a / period);
  const x = a - k * period - hash(k) * jitter * (period - attack - hold - release);
  if (x < 0) return 0;
  if (x < attack) return ease.snap(x / attack);
  if (x < attack + hold) return 1;
  return 1 - ease.inOut(clamp01((x - attack - hold) / release));
}

function spring(
  rig: Rig,
  key: string,
  t: number,
  target: number,
  response: number,
  damping: number,
) {
  const s = rig.state;
  const omega = 4.3 / (Math.max(35, response) / 1000);
  let value = s[key] ?? target;
  let velocity = s[`${key}.v`] ?? 0;
  let left = Math.min(50, Math.max(0, t - (s[`${key}.t`] ?? t))) / 1000;
  while (left > 0) {
    const dt = Math.min(left, 1 / 240);
    velocity += (omega * omega * (target - value) - 2 * damping * omega * velocity) * dt;
    value += velocity * dt;
    left -= dt;
  }
  s[key] = value;
  s[`${key}.v`] = velocity;
  s[`${key}.t`] = t;
  return value;
}

export const growIn = (t: number) => ease.out(clamp01(t / 300));

function nutTurn(t: number) {
  const a = t - 1100;
  if (a < 0) return 0;
  const k = Math.floor(a / 3200);
  const x = a - k * 3200 - hash(7 * k + 3) * 0.4 * (3200 - 700);
  return (k + ease.out(clamp01(x / 380))) * (Math.PI / 3);
}

const FINGERS = [
  { len: 28, angle: 30, pull: 0.3 },
  { len: 24, angle: -8, pull: 0.3 },
  { len: 21, angle: -40, pull: 0.28 },
  { len: 17, angle: -82, pull: 0.26 },
];

/** The wing's joints in its own plane, x out from the shoulder and y up: the wrist and fingertips. */
function wingJoints(arm: number, finger: (i: number) => number, reach: number) {
  const wrist = { x: 15 * Math.cos(arm * DEG), y: 15 * Math.sin(arm * DEG) };
  const tips = FINGERS.map((f, i) => ({
    x: wrist.x + f.len * reach * Math.cos(finger(i) * DEG),
    y: wrist.y + f.len * reach * Math.sin(finger(i) * DEG),
  }));
  return { wrist, tips };
}

/** Puts the wing's plane on the head's side, swept back by `sweep` degrees. */
function wingPlane(side: number, sweep: number) {
  const a = sweep * DEG;
  return ({ x, y }: { x: number; y: number }) => {
    const out = Math.max(0, x);
    return vec(side * (44 + out * Math.cos(a)), -5 - y, 6 + out * Math.sin(a));
  };
}

/** The membrane: from the shoulder along the arm, scalloped from fingertip to fingertip. */
function wing(
  side: number,
  arm: number,
  finger: (i: number) => number,
  sweep: number,
  reach = 1,
): Vec[] {
  const { wrist, tips } = wingJoints(arm, finger, reach);
  const root = { x: 0, y: -15 };
  const outline = [{ x: 0, y: 0 }, wrist];
  tips.forEach((tip, i) => {
    const next = tips[i + 1] ?? root;
    const pull = FINGERS[i].pull;
    const cx = lerp((tip.x + next.x) / 2, wrist.x, pull);
    const cy = lerp((tip.y + next.y) / 2, wrist.y, pull);
    outline.push(tip);
    for (let k = 1; k < 8; k++) {
      const s = k / 8;
      outline.push({
        x: (1 - s) ** 2 * tip.x + 2 * (1 - s) * s * cx + s * s * next.x,
        y: (1 - s) ** 2 * tip.y + 2 * (1 - s) * s * cy + s * s * next.y,
      });
    }
  });
  outline.push(root);
  return outline.map(wingPlane(side, sweep));
}

/** The wing's bones, raised on both faces: the arm, a finger to each tip and a hooked thumb. */
function wingBones(
  side: number,
  arm: number,
  finger: (i: number) => number,
  sweep: number,
  reach = 1,
): Vec[][] {
  const { wrist, tips } = wingJoints(arm, finger, reach);
  const place = wingPlane(side, sweep);
  const bone = (from: { x: number; y: number }, to: { x: number; y: number }, r: number[]) =>
    tube(
      r.map((_, i) => {
        const s = i / (r.length - 1);
        return place({ x: lerp(from.x, to.x, s), y: lerp(from.y, to.y, s) });
      }),
      r,
    );
  // The thumb stands on the wrist, across the arm, and hooks forward.
  const [ux, uy] = [-Math.sin(arm * DEG), Math.cos(arm * DEG)];
  const thumb = [
    [0, 0, 1.3],
    [0.6, 3.4, 1.1],
    [2, 6, 0.7],
    [4.4, 7, 0.1],
  ];
  return [
    ...bone({ x: 0, y: 0 }, wrist, [2.1, 1.8, 1.7]),
    ...ball(place(wrist), 2.2, 1, 4, 6),
    ...tips.flatMap((tip, i) => bone(wrist, tip, [1.5 - 0.1 * i, 1.1, 0.8, 0.3])),
    ...tube(
      thumb.map(([along, up]) =>
        place({
          x: wrist.x + up * ux + along * uy,
          y: wrist.y + up * uy - along * ux,
        }),
      ),
      thumb.map(([, , r]) => r),
    ),
  ];
}

function flap(phase: number) {
  const e = phase - Math.floor(phase);
  return e < 0.45 ? Math.cos((Math.PI * e) / 0.45) : -Math.cos((Math.PI * (e - 0.45)) / 0.55);
}

/**
 * How much of the sway a point of Lil Witch's hat takes: none at the band,
 * a little up the cone, most where it flops over to the right, all at the tip.
 */
function hatWeight(p: Vec) {
  return 0.14 * smooth((-60 - p.y) / 14) + 0.86 * smooth(p.x / 30) * smooth((-66 - p.y) / 8);
}

const hatSway = (t: number) => ({
  x: 2 * wave(t, 3000),
  y: -1.2 * wave(t, 3000, 0.27),
});

const STRIPS = [
  {
    root: vec(-46.4, -21.6, 16),
    dir: [-0.86, 0.12, 0.5],
    length: 41,
    amp: 6.2,
    phase: 0,
  },
  {
    root: vec(-46.4, 21, 6),
    dir: [-0.9, 0.24, 0.38],
    length: 31,
    amp: 5,
    phase: 1.9,
  },
].map((s) => {
  const l = Math.hypot(...s.dir);
  return { ...s, dir: s.dir.map((v) => v / l) };
});

// Lil Spider's legs, left side (the right mirrors x): hip, then the knee and
// foot folded and stretched out.
const LEGS = [
  {
    root: [-44, -22, -20],
    knee: [-58, -44, -26, -63, -46, -29],
    foot: [-68, -24, -30, -84, -38, -37],
  },
  {
    root: [-44, -8, -7],
    knee: [-61, -24, -9, -66, -25, -10],
    foot: [-70, -6, -11, -84, -6, -13],
  },
  {
    root: [-44, 6, 7],
    knee: [-61, -6, 9, -68, -3, 10],
    foot: [-70, 12, 11, -80, 23, 13],
  },
  {
    root: [-44, 20, 20],
    knee: [-58, 12, 26, -65, 17, 29],
    foot: [-66, 30, 30, -72, 50, 37],
  },
];

// A leg's two segments, as radii at even steps from one joint to the next: the
// thigh swells past the hip, the shin tapers to a claw.
const THIGH = [2.5, 3.3, 3.1, 2.5, 2.1];
const SHIN = [2.1, 2.6, 2.2, 1.7, 1.3, 0.9, 0.25];
// How far down the shin the ankle sits.
const ANKLE = 0.62;

const between = (a: Vec, b: Vec, f: number) =>
  vec(lerp(a.x, b.x, f), lerp(a.y, b.y, f), lerp(a.z, b.z, f));

/** A straight, round limb from `a` to `b` with these radii along it. */
const limb = (a: Vec, b: Vec, radii: number[]) =>
  tube(
    radii.map((_, i) => between(a, b, i / (radii.length - 1))),
    radii,
    8,
  );

function rotateZ(p: Vec, angle: number, c: Vec) {
  const dx = p.x - c.x;
  const dy = p.y - c.y;
  return vec(
    c.x + dx * Math.cos(angle) - dy * Math.sin(angle),
    c.y + dx * Math.sin(angle) + dy * Math.cos(angle),
    p.z,
  );
}

function spiderHop(t: number) {
  const u = t - 1700;
  let bounce = 0;
  if (u >= 0) {
    const k = Math.floor(u / 6400);
    const s = u - 6400 * k - hash(k) * 0.25 * 4200;
    if (s >= 0 && s <= 1500)
      bounce = 4.6 * Math.exp(-s / 360) * Math.sin((TAU * s) / 560) * clamp01(s / 60);
  }
  return {
    lift: bounce + 1.2 * wave(t, 5200, 0.25),
    stretch: pulse(t, 6400, 1700, 700, 600, 900, 0.25),
  };
}

function splay(t: number) {
  const a = t - 1500;
  if (a < 0) return 0;
  const k = Math.floor(a / 4800);
  const x = a - k * 4800 - hash(k + 341) * 1200;
  if (x < 0) return 0;
  if (x < 380) return ease.inOut(x / 380);
  if (x < 1280) return 1;
  return 1 - ease.inOut(clamp01((x - 1280) / 600));
}

// Lil Alien's antennae (costumes/alien.ts): the right one's root, the left
// mirrors it, and the height they stand.
const ANTENNA = { x: 13, y: -40, z: -4, height: 24 };

/**
 * How one antenna sways at `t` (`e` is 0 for the left, 1 for the right): bends
 * a point about the root, `u` of the way, 0 at the root to 1 at the tip.
 */
function antenna(t: number, e: number) {
  const s = e === 0 ? -1 : 1;
  const roll = 0.42 * s * splay(t) + 0.12 * wave(t, 2800, 0.37 * e) + 0.04 * noise(t / 850, e + 1);
  const pitch = 0.07 * wave(t, 3400, 0.2 + 0.3 * e);
  return (p: Vec, u: number) => {
    let dx = p.x - ANTENNA.x * s;
    let dy = p.y - ANTENNA.y;
    let dz = p.z - ANTENNA.z;
    const r = roll * u;
    [dx, dy] = [dx * Math.cos(r) - dy * Math.sin(r), dx * Math.sin(r) + dy * Math.cos(r)];
    const q = pitch * u;
    [dy, dz] = [dy * Math.cos(q) - dz * Math.sin(q), dy * Math.sin(q) + dz * Math.cos(q)];
    p.x = ANTENNA.x * s + dx;
    p.y = ANTENNA.y + dy;
    p.z = ANTENNA.z + dz;
  };
}

// Lil Cauldron's brew bubbles: [x, z, radius, period, offset, swell time].
const BUBBLES = [
  [-16, -8, 4.2, 760, 120, 430],
  [8, 10, 3.6, 690, 260, 380],
  [20, -12, 3.2, 820, 400, 470],
  [-24, 14, 3, 720, 180, 400],
  [2, -18, 4.6, 900, 520, 560],
  [-6, 16, 3.4, 780, 330, 450],
  [24, 8, 2.8, 640, 90, 340],
  [-20, -20, 2.6, 700, 610, 380],
  [14, -24, 3, 740, 450, 410],
  [-12, 4, 3.8, 860, 700, 520],
  [16, 20, 2.6, 660, 560, 360],
  [-26, -2, 2.4, 620, 380, 330],
  [6, -4, 3.2, 800, 240, 460],
  [-2, 2, 6.4, 5200, 700, 1300],
];

const HANDLE = [
  [-47.6, -29.8],
  ...Array.from({ length: 19 }, (_, i) => {
    const a = Math.PI - (i / 18) * Math.PI;
    const c = Math.cos(a);
    return [47.6 * Math.sign(c) * Math.abs(c) ** (2 / 3), -48 - 27.5 * Math.sin(a) ** 1.5];
  }),
  [47.6, -29.8],
];

// Lil Slime's drips along the bottom edge: [x, size, swell, pull, rest, gravity, first, seed].
const DRIPS = [
  [-29.5, 1.1, 420, 130, 360, 1900, 1050, 11],
  [-16, 0.92, 250, 95, 260, 2500, 560, 12],
  [-1, 1.3, 640, 170, 400, 1600, 1250, 13],
  [14.5, 0.98, 320, 110, 300, 2200, 780, 14],
  [28.5, 1.15, 500, 140, 340, 1800, 1500, 15],
].map(([x, size, swell, pull, rest, gravity, first, seed]) => {
  let total = 0;
  const cycles = Array.from({ length: 64 }, (_, i) => {
    const r = (n: number) => (i === 0 ? 0.5 : hash(31.7 * seed + 7.3 * i + 1.91 * n));
    const c = {
      start: total,
      swell: swell * 2 ** (2 * r(0) - 1),
      pull: pull * 2 ** (0.45 * (2 * r(1) - 1)),
      rest: rest * 2 ** (2 * r(2) - 1),
      gravity: gravity * (0.8 + 0.4 * r(3)),
    };
    total += c.swell + c.pull + c.rest;
    return c;
  });
  return { x, size, first: first - cycles[0].swell - cycles[0].pull, cycles, total };
});

function drip(d: (typeof DRIPS)[number], t: number) {
  const S = d.size;
  const shapes: Vec[][] = [];
  const local = t - d.first;
  if (local < 0) return shapes;
  const m = local % d.total;
  const i = d.cycles.findLastIndex((c) => c.start <= m);
  const c = d.cycles[i];
  const u = m - c.start;
  let len: number;
  let r: number;
  let stretch = 1;
  if (u < c.swell) {
    const f = ease.inOut(u / c.swell);
    len = lerp(0.7 * S, 4.4 * S, f);
    r = lerp(1.3 * S, 3.1 * S, f);
  } else if (u < c.swell + c.pull) {
    const f = (u - c.swell) / c.pull;
    len = 4.4 * S + 8.6 * S * f * f;
    r = 3.1 * S * (1.04 - 0.1 * f * f);
    stretch = 1 + 0.4 * f * f;
  } else {
    const since = u - c.swell - c.pull;
    len = 0.7 * S + 3.85 * S * Math.exp(-since / 70) * Math.cos(0.04 * since);
    r = (0.9 + 0.4 * clamp01(since / 220)) * S;
  }
  shapes.push(...tube([vec(d.x, 39, -39), vec(d.x, 40 + len, -39)], [2.4 * S, r * 0.8], 10));
  shapes.push(...ball(vec(d.x, 40 + len, -39), r, stretch, 6, 10));
  const prev = u >= c.swell + c.pull ? c : d.cycles[(i - 1 + 64) % 64];
  const fall = (u >= c.swell + c.pull ? u - c.swell - c.pull : u + prev.rest) / 1000;
  if (fall < 0.7) {
    const y =
      40 + 13 * S + (2 * 8.6 * S * fall) / (prev.pull / 1000) + 0.5 * prev.gravity * fall * fall;
    const size = 3.1 * S * (1 - smooth((y - 62) / 14));
    if (size > 0.2)
      shapes.push(...ball(vec(d.x, y, -39), size, 1.3 + 0.3 * Math.exp(-fall / 0.14), 6, 10));
  }
  return shapes;
}

const brewHeight = (x: number, z: number) => -52 + 7 * Math.min(1, (x * x + z * z) / 900);

// Lil Potion's fizz: [x, radius, period, offset], rising in the brew.
const FIZZ = [
  [-38.6, 1.3, 2300, 0],
  [38.4, 1.1, 2700, 900],
  [-37.4, 0.9, 1900, 1500],
  [37.6, 1.4, 3100, 2100],
];

// Diwali lights, as [part, r, g, b]: each color twinkles in turn.
const BULBS = [
  ["glowA", 255, 194, 58],
  ["glowB", 255, 79, 134],
  ["glowC", 83, 224, 122],
  ["glowD", 79, 168, 255],
] as const;

// Bestu Varas fireworks: where each bursts, and how far into the show it first goes up.
const SHOW = 2700;
const BURSTS = [
  { x: -30, y: -68, z: 6, at: 0 },
  { x: 30, y: -62, z: -4, at: 900 },
  { x: 0, y: -76, z: 8, at: 1800 },
];
const SHELLS = ["glowA", "glowB", "glowC"];
// Directions the sparks fly, spread evenly over a sphere.
const SPARKS = Array.from({ length: 18 }, (_, i) => {
  const y = 1 - (2 * (i + 0.5)) / 18;
  const r = Math.sqrt(1 - y * y);
  const a = i * 2.39996;
  return vec(r * Math.cos(a), y, r * Math.sin(a));
});

function fireworks(t: number) {
  const shells: Vec[][][] = SHELLS.map(() => []);
  BURSTS.forEach((b, i) => {
    const local = t - 600 - b.at;
    if (local < 0) return;
    const k = Math.floor(local / SHOW);
    const m = local - k * SHOW;
    const x = b.x + (hash(7 * k + i) - 0.5) * 12;
    const y = b.y + (hash(13 * k + i + 3) - 0.5) * 6;
    if (m < 520) {
      for (let j = 0; j < 4; j++) {
        const f = ease.out(clamp01(m / 520 - 0.07 * j));
        const p = vec(lerp(0.3 * x, x, f), lerp(-44, y, f), b.z);
        shells[0].push(...ball(p, 1.3 - 0.25 * j, 1, 2, 4));
      }
    } else if (m < 1800) {
      const f = (m - 520) / 1280;
      const spread = 19 * ease.out(f);
      const fall = 9 * f * f;
      const r = 1.8 * (1 - f) ** 0.6;
      const shell = shells[(k + i) % SHELLS.length];
      for (const d of SPARKS) {
        const p = vec(x + d.x * spread, y + d.y * spread + fall, b.z + d.z * spread);
        shell.push(...ball(p, r, 1, 2, 4));
      }
    }
  });
  return shells;
}

// The turkey's tail fans out from here (see costumes/turkey.ts).
const FAN = vec(0, -8, 46);

/** The tail's spread, 1 at full display, folding in between strutting. */
function strut(t: number) {
  const show = pulse(t, 5600, 900, 420, 1500, 700, 0.35);
  return lerp(0.8, 1, show) + 0.012 * show * wave(t, 90);
}

// Maple leaves drifting down past the head: which part, where, and when.
const FALLING = Array.from({ length: 6 }, (_, i) => ({
  part: ["fallA", "fallB", "fallC"][i % 3],
  side: i % 2 ? 1 : -1,
  x: 52 + 9 * hash(i + 4),
  z: -24 + 48 * hash(i + 9),
  period: 6200 + 1800 * hash(i + 1),
  delay: 700 * i,
  size: 11 + 4 * hash(i + 2),
}));

function fallingLeaves(t: number) {
  const parts: Record<string, Vec[][]> = { fallA: [], fallB: [], fallC: [] };
  for (const [i, leaf] of FALLING.entries()) {
    const local = t - leaf.delay;
    if (local < 0) continue;
    const f = (local % leaf.period) / leaf.period;
    // Grow in at the top and shrink out at the bottom, rather than pop.
    const size = leaf.size * smooth(f / 0.12) * smooth((1 - f) / 0.12);
    if (size < 0.05) continue;
    const spin = local / 900 + i;
    const tumble = 0.9 * Math.sin(local / 700 + 2 * i);
    const up = vec(
      Math.sin(spin) * Math.cos(tumble),
      -Math.cos(spin) * Math.cos(tumble),
      Math.sin(tumble),
    );
    const across = vec(Math.cos(spin), Math.sin(spin), 0);
    const centre = vec(
      leaf.side * (leaf.x + 8 * Math.sin(f * TAU * 1.5 + i)),
      lerp(-96, 58, f),
      leaf.z,
    );
    // From its centre, so it tumbles about its middle.
    const base = vec(
      centre.x - (up.x * size) / 2,
      centre.y - (up.y * size) / 2,
      centre.z - (up.z * size) / 2,
    );
    parts[leaf.part].push(...mapleLeaf(base, up, across, size));
  }
  return parts;
}

/** Bend a point of the hat about its root, the more the higher it is. */
function bendHat(p: Vec, angle: number) {
  const a = angle * clamp01((HAT_ROOT.y - p.y) / 34) ** 1.5;
  const [dx, dy] = [p.x - HAT_ROOT.x, p.y - HAT_ROOT.y];
  p.x = HAT_ROOT.x + dx * Math.cos(a) - dy * Math.sin(a);
  p.y = HAT_ROOT.y + dx * Math.sin(a) + dy * Math.cos(a);
}

/** Santa's and the elf's hat: it lags the head's roll, and carries what's on its tip. */
function flopHat(t: number, rig: Rig, target: number) {
  const bend = spring(rig, "hat", t, target + 0.05 * wave(t, 2700), 360, 0.12);
  rig.deform("hat", (p) => bendHat(p, bend));
  const tip = vec(HAT_TIP.x, HAT_TIP.y, HAT_TIP.z);
  bendHat(tip, bend);
  rig.shift("tip", tip.x - HAT_TIP.x, tip.y - HAT_TIP.y);
}

// Snowflakes drifting down past the head: where, and when.
const FLAKES = Array.from({ length: 14 }, (_, i) => ({
  x: (i % 2 ? 1 : -1) * (30 + 36 * hash(i + 21)),
  z: -30 + 60 * hash(i + 33),
  period: 5200 + 2400 * hash(i + 45),
  delay: 380 * i,
  size: 1.8 + 1.6 * hash(i + 57),
}));

function snowfall(t: number) {
  const flakes: Vec[][] = [];
  for (const [i, flake] of FLAKES.entries()) {
    const local = t - flake.delay;
    if (local < 0) continue;
    const f = (local % flake.period) / flake.period;
    const size = flake.size * smooth(f / 0.1) * smooth((1 - f) / 0.1);
    if (size < 0.05) continue;
    const x = flake.x + 6 * Math.sin(f * TAU + i);
    const y = lerp(-100, 60, f);
    const spin = local / 1400 + i;
    // Six points, facing the viewer.
    flakes.push(
      Array.from({ length: 12 }, (_, k) => {
        const a = spin + (k / 12) * TAU;
        const r = k % 2 ? 0.45 * size : size;
        return vec(x + r * Math.cos(a), y + r * Math.sin(a), flake.z);
      }),
    );
  }
  return flakes;
}

/** Glow colors that twinkle in turn, as [part, r, g, b]. */
type Lights = readonly (readonly [string, number, number, number])[];
const TREE_LIGHTS: Lights = [
  ["glowA", 255, 59, 59],
  ["glowB", 255, 176, 46],
  ["glowC", 63, 116, 255],
];
const TANGLE_LIGHTS: Lights = [
  ["glowA", 255, 74, 64],
  ["glowB", 255, 198, 46],
  ["glowC", 74, 134, 255],
  ["glowD", 95, 224, 112],
  ["glowE", 240, 74, 168],
];

function twinkle(t: number, rig: Rig, lights: Lights, period: number) {
  lights.forEach(([part, r, g, b], i) => {
    const k = 0.45 + 0.75 * smooth(0.5 + 0.7 * wave(t, period, -i / lights.length));
    rig.color(part, r * k, g * k, b * k);
  });
}

// Snow thrown up behind a board or skis, off to the right.
function spray(t: number, from: number, force: number) {
  const clumps: Vec[][] = [];
  for (let i = 0; i < 16; i++) {
    const period = 700 + 400 * hash(i + 5);
    const f = ((t + period * hash(i + 9)) % period) / period;
    const r = (1.2 + 2.6 * hash(i + 13)) * force * Math.sin(Math.PI * f) ** 0.6;
    if (r < 0.1) continue;
    const x = from + (16 + 14 * hash(i + 17)) * f;
    const y = 41 - (22 + 16 * hash(i + 21)) * f * (1.25 - f);
    clumps.push(...ball(vec(x, y, 26 * (hash(i + 25) - 0.5)), r, 1, 4, 7));
  }
  return clumps;
}

/** Yav and Woodie: leaning into turns, bobble hat wobbling, snow flying. */
function ride(t: number, rig: Rig, tail: number) {
  const carve = wave(t, 3400);
  // Now and then a little jump, with no snow thrown until it lands.
  const hop = pulse(t, 7000, 2600, 260, 160, 280, 0.3);
  rig.polygons("spray", spray(t, tail, (0.7 + 0.3 * Math.abs(carve)) * (1 - hop)));
  const roll = 0.06 * carve - 0.05 * hop;
  rig.turn("pompom", 0, 0, spring(rig, "pompom", t, -3 * roll + 0.3 * hop, 260, 0.12));
  return { roll, yaw: 0.05 * wave(t, 3400, 0.25), lift: -9 * hop + 0.35 * noise(t / 70) };
}

export const MOTIONS: Partial<Record<CostumeName, Motion>> = {
  racer: (t) => {
    // Idling on the grid, the engine hums through it; now and then it takes a
    // corner, leaning in, left then right.
    const rumble = 0.25 * noise(t / 45) + 0.15 * noise(t / 23, 1);
    const corner = pulse(t, 6000, 1500, 380, 700, 520, 0.3);
    const side = Math.floor((t - 1500) / 6000) % 2 === 0 ? 1 : -1;
    const roll = side * 0.09 * corner + 0.004 * noise(t / 60, 2);
    return { roll, yaw: side * 0.06 * corner, lift: rumble };
  },

  frank: (t, rig) => {
    rig.turn("nutR", nutTurn(t));
    rig.turn("nutL", nutTurn(t - 1600));
    return { roll: 0.016 * wave(t, 4600), lift: 0.5 * wave(t, 2300) };
  },

  drac: (t, rig) => {
    const breath = 1.3 * Math.sin((TAU * t) / 3800);
    rig.deform("collar", (p) => {
      const a = Math.max(-1.78, Math.min(1.78, Math.atan2(p.x, p.z)));
      const l = Math.abs(a) / 1.78;
      const root = Math.min(45 / Math.abs(Math.sin(a) || 1e-6), 41 / Math.abs(Math.cos(a) || 1e-6));
      const u = 68;
      const tip = Math.hypot(u * Math.sin(a), 10 + 0.72 * u * Math.cos(a));
      const s = clamp01((Math.hypot(p.x, p.z) - root) / Math.max(1, tip - root));
      const d = s * l * breath;
      p.x += d * Math.sin(a);
      p.y -= 1.5 * d;
      p.z += 0.72 * d * Math.cos(a);
    });
  },

  spook: (t, rig) => {
    const sheet = (time: number, x: number, nx: number, nz: number, s: number) => {
      const w = 0.5 - 0.5 * Math.cos(TAU * (12 * s + 0.0003 * time));
      const gust = 0.62 + 0.38 * noise(time / 1500, 7);
      const o = 0.5 - (0.5 * x) / 48.5;
      const front = Math.max(0, -nz);
      return {
        cx: nx * 0.8 * Math.sin(0.004 * time),
        cz: nz * 0.8 * Math.sin(0.004 * time),
        cy: (8 * w - 4) * front + 0.8 * Math.sin(2 * TAU * s + 0.0035 * time),
        gx: -13 * gust,
        gy: 10 * o * gust + 2.4 * Math.sin(10 * TAU * s + 0.006 * time) * front,
        gz: 2 * gust * o,
      };
    };
    rig.deform("skirt", (p) => {
      if (p.y <= 34.5) return;
      const n = clamp01((p.y - 35) / 23);
      const fold = n * n * (3 - 2 * n);
      const blow = n * n * (2 - n);
      const l = Math.hypot(p.x / 48.5, p.z / 44.5) || 1;
      const nx = p.x / 48.5 / l;
      const nz = p.z / 44.5 / l;
      const s = (Math.atan2(p.x, -p.z) / TAU + 1) % 1;
      const now = sheet(t, p.x, nx, nz, s);
      const rest = sheet(0, p.x, nx, nz, s);
      p.x += (now.cx - rest.cx) * fold + (now.gx - rest.gx) * blow;
      p.y += (now.cy + now.gy - rest.cy - rest.gy) * fold;
      p.z += (now.cz - rest.cz) * fold + (now.gz - rest.gz) * blow;
    });
    return {
      lift: 2.4 * Math.sin(0.0032 * t),
      roll: 0.035 * Math.sin(0.0021 * t),
    };
  },

  patch: (t, rig) => {
    const puff = pulse(t, 3500, 1500, 150, 60, 560, 0.5);
    const lift = spring(rig, "lid", t, 1.2 + 2.2 * puff, 260, 0.45) - 1.2;
    const tilt = spring(rig, "tilt", t, 0.24 + 0.08 * puff, 320, 0.55) - 0.24;
    rig.shift("lid", 0, -lift, 0);
    rig.turn("lid", -0.3 * tilt, 0, -tilt);
    const glow = clamp01(
      0.8 * clamp01(0.55 + 0.32 * noise(t / 150, 3) + 0.16 * noise(t / 55, 8)) + 0.4 * puff,
    );
    rig.color("glow", 255, lerp(150, 236, glow), lerp(40, 160, glow));
  },

  slime: (t, rig) => {
    const side = (time: number, y: number, a: number) =>
      0.4 * Math.sin(0.23 * y + a + time / 2100) + 0.25 * Math.sin(0.53 * y - time / 1500 + a);
    const bottom = (time: number, x: number) =>
      0.35 * Math.sin(0.21 * x + 1.3 + time / 2300) + 0.25 * Math.sin(0.47 * x + 0.4 - time / 1700);
    const top = (time: number, s: number) => 0.35 * wave(time, 2900, s > 0 ? 0 : 0.5);
    rig.polygons(
      "drips",
      DRIPS.flatMap((d) => drip(d, t)),
    );
    rig.deform("goo", (p) => {
      const s = Math.sign(p.x);
      if (Math.abs(p.x) > 43 && p.y > -33 && p.y < 36) {
        const a = s > 0 ? 0 : 2.1;
        p.x += s * (side(t, p.y, a) - side(0, p.y, a)) * smooth((42 - p.y) / 9);
      } else if (p.y > 39.5) {
        p.y += bottom(t, p.x) - bottom(0, p.x);
      } else if (p.y < -40 && Math.abs(p.x) > 16) {
        p.y -= (top(t, s) - top(0, s)) * smooth((Math.abs(p.x) - 16) / 22.5);
      }
    });
    return { lift: 0.8 * wave(t, 2600), roll: 0.022 * wave(t, 3700) };
  },

  kitty: (t, rig) => {
    const flick = spring(rig, "flick", t, pulse(t, 3400, 900, 55, 70, 150, 0.45), 120, 0.38);
    const yaw = -0.62 * flick;
    rig.deform("earR", (p) => {
      const w = clamp01((-40 - p.y) / 18);
      p.x += 3.6 * flick * w;
      p.y += 1.2 * flick * w;
      const dx = p.x - 21;
      const dz = p.z + 8;
      p.x = 21 + Math.cos(yaw) * dx + Math.sin(yaw) * dz;
      p.z = -8 - Math.sin(yaw) * dx + Math.cos(yaw) * dz;
    });
    // The tail sways lazily from its root.
    rig.turn("tail", 0, 0.12 * wave(t, 3400), 0.05 * wave(t, 2100, 0.3));
  },

  wrapped: (t, rig) => {
    STRIPS.forEach((strip, index) => {
      const name = `strip${index}`;
      const offset = (time: number, i: number) => {
        const u = 2.3 * Math.PI * i - 0.0048 * time + strip.phase;
        const h = 0.4 + strip.amp * i;
        return { y: Math.sin(u) * h, z: 0.45 * Math.cos(0.8 * u) * h };
      };
      rig.deform(name, (p) => {
        const [dx, dy, dz] = strip.dir;
        const i = clamp01(
          ((p.x - strip.root.x) * dx + (p.y - strip.root.y) * dy + (p.z - strip.root.z) * dz) /
            strip.length,
        );
        const now = offset(t, i);
        const rest = offset(0, i);
        p.y += now.y - rest.y;
        p.z += now.z - rest.z;
      });
      rig.turn(name, 0, 0, 0.04 * (wave(t, 3100, 0.4 * index) - wave(0, 3100, 0.4 * index)));
    });
    return { roll: 0.028 * wave(t, 3600), lift: 0.5 * wave(t, 1800) };
  },

  devil: (t, rig) => {
    // The tail swishes from its root.
    rig.turn("tail", 0, 0.16 * wave(t, 2200), 0.05 * wave(t, 1100));
    return { lift: 0.7 * wave(t, 3000) };
  },

  bat: (t, rig) => {
    const phase = 2.6733 + (t - 1220) / 260;
    const lean = (p: number) => 18 * flap(p) - 2;
    const raise = lean(phase);
    const flex = 0.5 * (lean(phase - 0.12) - raise);
    const e = phase - Math.floor(phase);
    const fan = 1 - 0.06 * (e < 0.45 ? 0 : Math.sin((Math.PI * (e - 0.45)) / 0.55));
    const sweep = 20 - 4 * flap(phase - 0.05);
    const arm = 30 + raise;
    const finger = (i: number) => arm + (FINGERS[i].angle - 30) * fan + flex * (1 - 0.15 * i);
    rig.polygons("wingR", [wing(1, arm, finger, sweep)]);
    rig.polygons("wingL", [wing(-1, arm, finger, sweep)]);
    rig.polygons("bonesR", wingBones(1, arm, finger, sweep));
    rig.polygons("bonesL", wingBones(-1, arm, finger, sweep));
    return { lift: 0.9 * flap(phase - 0.15) + 1.3 * wave(t - 1100, 2200) };
  },

  // Its wings are built the right way up, then turned over.
  "hanging-bat": (t, rig) => {
    const x = wave(t, 3800);
    const arm = 61.9 + 2.4 * x;
    const finger = (i: number) =>
      arm + (FINGERS[i].angle - 30) * 0.85 * (0.8 + 0.025 * x) + 1.6 * x * (1 - 0.15 * i);
    const sweep = 30 + 1.2 * x;
    const flip = (points: Vec[]) => points.map((p) => vec(-p.x, -p.y, p.z));
    rig.polygons("wingR", [flip(wing(-1, arm, finger, sweep, 0.895))]);
    rig.polygons("wingL", [flip(wing(1, arm, finger, sweep, 0.895))]);
    rig.polygons("bonesR", wingBones(-1, arm, finger, sweep, 0.895).map(flip));
    rig.polygons("bonesL", wingBones(1, arm, finger, sweep, 0.895).map(flip));
    return { roll: 0.035 * wave(t, 3400), lift: 0.5 * wave(t, 3800, 0.2) };
  },

  witch: (t, rig) => {
    const now = hatSway(t);
    const rest = hatSway(0);
    rig.deform("cone", (p) => {
      const w = hatWeight(p);
      p.x += w * (now.x - rest.x);
      p.y += w * (now.y - rest.y);
    });
  },

  skully: (t, rig) => {
    const rattle = pulse(t, 4400, 1500, 160, 520, 300, 0.35) * Math.sin(t / 85) * 0.09;
    rig.turn("boneA", 0, 0, rattle);
    rig.turn("boneB", 0, 0, rattle);
  },

  wolf: (t, rig) => {
    const howl = pulse(t, 6000, 700, 520, 900, 620, 0.3);
    const twitch = pulse(t + 2200, 3100, 1800, 60, 40, 170, 0.6) * (1 - howl);
    const flick = spring(rig, "flick", t, twitch, 110, 0.38);
    for (const [name, right] of [
      ["earL", false],
      ["earR", true],
    ] as const) {
      rig.deform(name, (p) => {
        const w = clamp01((-40 - p.y) / 25);
        if (right) p.x += 2.134 * flick * w;
        p.z += (3.659 * howl + (right ? 1.22 * flick : 0)) * w;
      });
    }
    rig.deform("ruff", (p) => {
      p.y = 40 + (p.y - 40) * (1 + 0.2 * howl);
    });
    rig.scale("burnL", 1 + 0.16 * howl, 1 - 0.05 * howl, 1);
    rig.scale("burnR", 1 + 0.16 * howl, 1 - 0.05 * howl, 1);
    return { pitch: -0.42 * howl, lift: -4 * howl };
  },

  spider: (t, rig) => {
    const { lift, stretch } = spiderHop(t);
    const flare = Math.max(-1, Math.min(1, lift / 5));
    const sag = (spring(rig, "sag", t, lift, 200, 0.4) - lift) * 2.2;
    for (const side of [-1, 1]) {
      const legs: Vec[][] = [];
      const joints: Vec[][] = [];
      LEGS.forEach((leg, i) => {
        const root = vec(leg.root[0], leg.root[1], leg.root[2]);
        const at = (k: number[]) =>
          vec(lerp(k[0], k[3], stretch), lerp(k[1], k[4], stretch), lerp(k[2], k[5], stretch));
        const hip = -0.1 * flare + 0.02 * Math.sin(TAU * (t / 5200 + 0.1 * i));
        const knee = rotateZ(at(leg.knee), hip, root);
        const foot = rotateZ(rotateZ(at(leg.foot), hip, root), 0.2 * flare, knee);
        knee.y += 0.6 * sag;
        foot.y += sag;
        const [a, b, c] = [root, knee, foot].map((p) => vec(side < 0 ? p.x : -p.x, p.y, p.z));
        legs.push(...limb(a, b, THIGH), ...limb(b, c, SHIN));
        // A ball at the hip, the knee and the ankle.
        joints.push(
          ...ball(a, 3.5, 1, 4, 8),
          ...ball(b, 2.8, 1, 4, 8),
          ...ball(between(b, c, ANKLE), 1.9, 1, 3, 6),
        );
      });
      rig.polygons(side < 0 ? "legL" : "legR", legs);
      rig.polygons(side < 0 ? "jointL" : "jointR", joints);
    }
    // The abdomen bobs a beat behind the hop.
    rig.turn("abdomen", 0.014 * sag + 0.02 * wave(t, 5200, 0.4), 0, 0);
    return { lift, roll: 0.045 * wave(t, 5200), yaw: 0.07 * wave(t, 7400) };
  },

  flame: (t, rig) => {
    let size = 1;
    let narrow = 1;
    const smoke: Vec[][] = [];
    if (t >= 1600) {
      const c = (t - 1600) % 4000;
      const e = (c - 340) / 950;
      if (e > 0 && e < 1) {
        const fade = 1 - ease.in(e);
        for (let n = 1; n <= 6; n++) {
          const s = n / 6;
          const rise = s * (6 + 20 * ease.out(e));
          const dx = Math.sin(4.5 * s - 4 * e) * (0.8 + 4 * s) * (0.4 + 0.6 * e) + 3 * s * e;
          const r = (0.5 + 1.4 * s) * fade * clamp01(6 * e);
          if (r > 0.1) smoke.push(...ball(vec(1.6 - dx, -50.5 - rise, 0), r, 1, 4, 8));
        }
      }
      const out = ease.in(clamp01((c - 60) / 360));
      const left = 1 - out;
      const relit = c - 1500;
      const flicker = 1 - 0.5 * Math.sin(c / 19) * out * left;
      size =
        relit >= 0 ? 1 - Math.exp(-relit / 120) * Math.cos((TAU * relit) / 360) : left * flicker;
      if (c < 1500) narrow = 0.55 + 0.45 * size;
      else narrow = size;
    }
    const stretch = 0.075 * noise(t / 260, 4) + 0.045 * noise(t / 96, 6);
    const shown = size < 0.05 ? 0 : 1;
    rig.scale("flame", shown * narrow * (1 - 0.5 * stretch), shown * size * (1 + stretch), 1);
    rig.polygons("smoke", smoke);
    return { lift: -0.7 * wave(t, 3800) };
  },

  cauldron: (t, rig) => {
    const flicker = 1 + 0.12 * noise(t / 230, 3) + 0.06 * noise(t / 90, 10);
    rig.scale("fire", 1, 0.96 + 0.04 * flicker, 1);
    // The big bubble's pop knocks the handle, which rattles back to rest.
    const e = t - 2000;
    const r = e < 0 ? 1e9 : e % 5200;
    const knock = r < 520 ? Math.sin((Math.PI * r) / 520) * (1 - r / 520) * 1.6 : 0;
    const lean = 16 * DEG + spring(rig, "rattle", t, 0.12 * knock, 140, 0.25);
    rig.polygons(
      "handle",
      tube(
        HANDLE.map(([x, y]) => {
          const d = y + 31.5;
          return vec(x, -31.5 + d * Math.cos(lean), -d * Math.sin(lean));
        }),
        HANDLE.map(() => 2.1),
        8,
      ),
    );
    const embers: Vec[][] = [];
    for (let o = 0; o < 5; o++) {
      const period = 1700 + 230 * o;
      const h = ((((t - 340 * o) % period) + period) % period) / period;
      const radius = 1.1 * Math.sin(Math.PI * h);
      if (radius < 0.15) continue;
      const x = (o - 2) * 9 + 6 * noise(t / 600, o + 20) * h;
      embers.push(...ball(vec(x, 62 - 14 * ease.out(h), -12), radius, 1, 3, 6));
    }
    rig.polygons("embers", embers);
    const bubbles: Vec[][] = [];
    BUBBLES.forEach(([x, z, r, period, at, grow], i) => {
      const m = (((t - at) % period) + period) % period;
      if (m >= grow + 70) return;
      const k = Math.floor((t - at) / period);
      const limit = 26 - r;
      const bx = Math.max(-limit, Math.min(limit, x + (hash(7 * k + 31 * i) - 0.5) * 9));
      const bz = Math.max(-limit, Math.min(limit, z + (hash(13 * k + 17 * i + 5) - 0.5) * 9));
      const swell = ease.out(Math.min(1, m / grow));
      const R = r * (0.35 + 0.65 * swell);
      const flat = m < grow ? 1 : 1 - ease.in(clamp01((m - grow) / 70));
      const sunk = 0.8 * R * (1 - swell);
      bubbles.push(...ball(vec(bx, brewHeight(bx, bz) + sunk, bz), R, flat, 5, 10));
    });
    rig.polygons("bubbles", bubbles);
    return {
      lift: -1.4 * wave(t, 3200),
      roll: 0.024 * wave(t, 3800) + 0.008 * wave(t, 1700, 0.3),
      pitch: 0.014 * wave(t, 3200, 0.25),
    };
  },

  potion: (t, rig) => {
    const fizz: Vec[][] = [];
    FIZZ.forEach(([x, r, period, at], i) => {
      const f = ((t + at) / period) % 1;
      const y = 30.5 - 56 * f;
      const radius = r * (0.6 + 0.4 * f);
      if (y - radius > -12.5) {
        fizz.push(...ball(vec(x + 0.8 * Math.sin(9 * f + i), y, -40.3), radius, 1, 4, 10));
      }
    });
    rig.polygons("fizz", fizz);
    const roll = 0.035 * wave(t, 5200);
    // The tag hangs from its eyelet and lags behind the bottle's sway.
    rig.turn("tag", 0, 0, spring(rig, "tag", t, -3 * roll, 380, 0.15));
    return { lift: 0.6 * wave(t, 3000), roll };
  },

  alien: (t, rig) => {
    // The bulbs' lights swell as the antennae splay.
    const light = 0.8 + 0.5 * splay(t) + 0.12 * wave(t, 1900);
    ["L", "R"].forEach((side, e) => {
      const bend = antenna(t, e);
      rig.deform(`stalk${side}`, (p) =>
        bend(p, clamp01((ANTENNA.y - p.y) / ANTENNA.height) ** 0.8),
      );
      // The bulb and its light ride the tip, unbent.
      rig.deform(`tip${side}`, (p) => bend(p, 1));
      rig.deform(`glow${side}`, (p) => bend(p, 1));
      rig.color(`glow${side}`, 255 * light, 138 * light, 196 * light);
    });
    // The third eye looks about.
    rig.turn("eye", 0.07 * wave(t, 3100, 0.4), 0.45 * noise(t / 1500, 7), 0.06 * wave(t, 2600));
  },

  "vagh-baras": (t, rig) => {
    for (const [part, s, delay] of [
      ["earL", -1, 1200],
      ["earR", 1, 2300],
    ] as const) {
      rig.turn(part, 0, 0, -0.4 * s * pulse(t, 4200, delay, 120, 60, 380, 0.4));
    }
    const roll = 0.025 * wave(t, 3400);
    rig.turn("bell", 0, 0, spring(rig, "bell", t, -6 * roll, 380, 0.12));
    return { roll, pitch: 0.02 * wave(t, 1700), lift: 0.6 * wave(t, 3400, 0.25) };
  },

  dhanteras: (t, rig) => {
    rig.turn("coins", 0, t / 2600, 0);
    rig.shift("coins", 0, 1.5 * wave(t, 2600));
    return { lift: 0.6 * wave(t, 3000), roll: 0.02 * wave(t, 4400) };
  },

  "kali-chaudas": (t, rig) => {
    const roll = 0.03 * wave(t, 4200);
    for (const [part, phase] of [
      ["charmL", 0],
      ["charmR", 0.35],
    ] as const) {
      rig.turn(part, 0.06 * wave(t, 2600, phase), 0, 0.1 * wave(t, 2100, phase) - 2 * roll);
    }
    return { roll, yaw: 0.06 * wave(t, 6100) };
  },

  diwali: (t, rig) => {
    BULBS.forEach(([part, r, g, b], i) => {
      const k = 0.4 + 1.4 * smooth(0.5 + 0.6 * wave(t, 2400, -i / 4));
      rig.color(part, r * k, g * k, b * k);
    });
    const stretch = 0.06 * noise(t / 240, 2) + 0.04 * noise(t / 90, 5);
    rig.scale("flame", 1 - 0.5 * stretch, 1 + stretch, 1);
    return { lift: -0.6 * wave(t, 3600) };
  },

  "bestu-varas": (t, rig) => {
    fireworks(t).forEach((sparks, i) => rig.polygons(SHELLS[i], sparks));
    return { lift: 0.5 * wave(t, 3000), roll: 0.015 * wave(t, 4600) };
  },

  "bhai-bij": (t, rig) => {
    rig.turn("kalgi", 0.08 * wave(t, 2300), 0, 0.1 * wave(t, 3100, 0.2));
    // The safa's tail lifts off the back of the head and settles again.
    rig.turn("tail", 0.05 + 0.04 * wave(t, 2900, 0.3), 0, 0.03 * wave(t, 3700));
    return { lift: 0.5 * wave(t, 3100), roll: 0.015 * wave(t, 5200) };
  },

  turkey: (t, rig) => {
    const spread = strut(t);
    rig.deform("tail", (p) => {
      const dx = p.x - FAN.x;
      const dy = p.y - FAN.y;
      const a = Math.atan2(dx, -dy) * spread;
      const r = Math.hypot(dx, dy);
      p.x = FAN.x + r * Math.sin(a);
      p.y = FAN.y - r * Math.cos(a);
    });
    // A double bob of the head: the gobble.
    const gobble =
      pulse(t, 4300, 1600, 90, 40, 160, 0.4) + 0.6 * pulse(t - 260, 4300, 1600, 90, 40, 160, 0.4);
    const pitch = 0.07 * gobble + 0.015 * wave(t, 3200);
    rig.turn("wattle", spring(rig, "wattle", t, -4 * pitch, 260, 0.15));
    const flap = 0.22 * (spread - 0.8) * 5;
    rig.turn("wingL", 0, 0, -flap);
    rig.turn("wingR", 0, 0, flap);
    return { pitch, lift: 0.5 * wave(t, 3200, 0.25) };
  },

  pilgrim: (t, rig) => {
    const tip = pulse(t, 6400, 1800, 280, 420, 560, 0.4);
    const roll = 0.02 * wave(t, 4800);
    rig.turn("hat", -0.22 * tip, 0, spring(rig, "hat", t, -2 * roll, 420, 0.2));
    rig.shift("hat", 0, -7 * tip);
    return { roll, pitch: 0.04 * tip, lift: 0.5 * wave(t, 3600) };
  },

  "pumpkin-pie": (t, rig) => {
    const lift = 1.2 * wave(t, 2800);
    const squash = spring(rig, "cream", t, 0.05 * wave(t, 2800, 0.15), 240, 0.18);
    rig.scale("cream", 1 + squash, 1 - 1.4 * squash, 1 + squash);
    return { lift, roll: 0.015 * wave(t, 5200) };
  },

  maple: (t, rig) => {
    for (const [part, leaves] of Object.entries(fallingLeaves(t))) rig.polygons(part, leaves);
    const roll = 0.025 * wave(t, 5400);
    rig.turn("crown", 0.02 * wave(t, 1900), 0, spring(rig, "crown", t, -1.5 * roll, 500, 0.25));
    return { roll, lift: 0.5 * wave(t, 3400) };
  },

  acorn: (t, rig) => {
    // Now and then it hops, and the stem whips after it.
    const hop = pulse(t, 4800, 1400, 220, 0, 380, 0.4);
    const roll = 0.02 * wave(t, 3900);
    const bend = spring(rig, "stem", t, -4 * roll + 0.35 * hop, 300, 0.12);
    rig.turn("stem", 0, 0, bend);
    return { roll, lift: -6 * hop + 0.4 * wave(t, 3900) };
  },

  santa: (t, rig) => {
    // Every so often a hearty ho ho ho: three bounces, each smaller.
    const ho = [0, 300, 600].reduce(
      (sum, delay, i) => sum + (1 - 0.25 * i) * pulse(t - delay, 6800, 1800, 110, 30, 160, 0.3),
      0,
    );
    const roll = 0.02 * wave(t, 4600);
    flopHat(t, rig, -3 * roll + 0.12 * ho);
    return { roll, lift: -3 * ho + 0.5 * wave(t, 3400) };
  },

  elf: (t, rig) => {
    // A quick skip to one side, then the other, jingling the bell.
    const skip =
      pulse(t, 5200, 1500, 140, 0, 220, 0.3) - pulse(t - 420, 5200, 1500, 140, 0, 220, 0.3);
    const roll = 0.07 * skip + 0.015 * wave(t, 4200);
    flopHat(t, rig, -3 * roll);
    return { roll, lift: -4 * Math.abs(skip) + 0.4 * wave(t, 3600) };
  },

  reindeer: (t, rig) => {
    // Each ear flicks on its own.
    for (const [part, side, delay] of [
      ["earL", -1, 900],
      ["earR", 1, 2600],
    ] as const) {
      const flick = pulse(t, 4400, delay, 90, 40, 220, 0.5);
      rig.turn(part, 0, 0, spring(rig, part, t, side * 0.35 * flick, 160, 0.2));
    }
    const roll = 0.015 * wave(t, 6100);
    // The sleigh bell hangs plumb as the head rolls, and jingles when an ear flicks.
    const jingle = 0.12 * pulse(t, 4400, 900, 90, 40, 220, 0.5);
    rig.turn("bell", 0, 0, spring(rig, "bell", t, -4 * roll + jingle, 380, 0.08));
    return {
      pitch: 0.03 * wave(t, 3800),
      lift: 0.6 * wave(t, 3800, 0.25),
      roll,
    };
  },

  snowman: (t, rig) => {
    rig.polygons("snow", snowfall(t));
    // Now and then it tips its hat.
    const hello = pulse(t, 7200, 1600, 260, 420, 400, 0.4);
    const roll = 0.02 * wave(t, 4400);
    rig.turn("hat", 0, 0, spring(rig, "hat", t, -2 * roll + 0.16 * hello, 420, 0.2));
    rig.shift("hat", 0, -5 * hello);
    rig.turn("scarf", 0, 0, spring(rig, "scarf", t, -3 * roll + 0.08 * hello, 520, 0.12));
    return { roll, lift: 0.5 * wave(t, 3600) };
  },

  tree: (t, rig) => {
    twinkle(t, rig, TREE_LIGHTS, 3100);
    rig.turn("star", 0, 0.5 * wave(t, 5200), 0);
    return { roll: 0.02 * wave(t, 5000), lift: 0.5 * wave(t, 3400) };
  },

  gift: (t, rig) => {
    // Every so often someone shakes it, trying to guess what's inside.
    const shake = pulse(t, 5600, 1400, 120, 700, 220, 0.4);
    const rattle = shake * wave(t, 170);
    const roll = 0.05 * rattle + 0.012 * wave(t, 4800);
    const pop = -1.6 * shake * (0.5 + 0.5 * wave(t, 140));
    rig.shift("lid", 0, pop);
    rig.shift("bow", 0, pop);
    rig.turn("bow", 0, 0, spring(rig, "bow", t, -2.5 * roll, 200, 0.12));
    return { roll, yaw: 0.04 * rattle, lift: -1.5 * shake + 0.4 * wave(t, 3600) };
  },

  bauble: (t, rig) => {
    // Hanging from the branch, it swings and slowly turns; the branch stays put.
    const roll = 0.045 * wave(t, 3600);
    const yaw = 0.09 * wave(t, 5900);
    rig.turn("branch", 0, -yaw, -roll);
    const k = 0.35 + 0.9 * Math.max(0, wave(t, 1300)) ** 3;
    rig.color("glowSpark", 255 * k, 176 * k, 180 * k);
    return { roll, yaw };
  },

  pudding: (t, rig) => {
    // A wobble, as if someone set the plate down.
    const plop = pulse(t, 6000, 1500, 90, 0, 200, 0.4);
    const roll = spring(rig, "wobble", t, 0.09 * plop, 240, 0.09) + 0.012 * wave(t, 4700);
    rig.turn("holly", 0, 0, spring(rig, "holly", t, -3 * roll, 260, 0.12));
    return { roll, lift: 0.4 * wave(t, 3700) };
  },

  gingerbread: (t, rig) => {
    const puffs: Vec[][] = [];
    for (let i = 0; i < 6; i++) {
      const local = t - i * 620;
      if (local < 0) continue;
      const f = (local % 3720) / 3720;
      const r = (1.4 + 3.4 * f) * smooth(f / 0.1) * smooth((1 - f) / 0.45);
      if (r < 0.1) continue;
      const x = 28 + 7 * f * f + 2.5 * Math.sin(f * 7 + i);
      puffs.push(...ball(vec(x, -85 - 26 * f, 10), r, 1, 7, 10));
    }
    rig.polygons("smoke", puffs);
    return { roll: 0.012 * wave(t, 5200), lift: 0.4 * wave(t, 3800) };
  },

  light: (t, rig) => {
    // A slow swell, with a flicker now and then as if the socket's loose.
    const flicker =
      pulse(t, 6400, 2200, 40, 60, 60, 0.5) + pulse(t - 260, 6400, 2200, 40, 40, 90, 0.5);
    const k = (0.9 + 0.1 * wave(t, 3000)) * (1 - 0.2 * clamp01(flicker));
    rig.color("glowSpill", 190 * k, 224 * k, 255 * k);
    rig.color("glowEdge", 130 * k, 190 * k, 255 * k);
    return { roll: 0.03 * wave(t, 4100) };
  },

  tangle: (t, rig) => {
    twinkle(t, rig, TANGLE_LIGHTS, 2600);
    // It wriggles, trying to get out.
    const wriggle = pulse(t, 6200, 1800, 160, 620, 260, 0.4) * wave(t, 310);
    return {
      roll: 0.035 * wriggle + 0.012 * wave(t, 4600),
      yaw: 0.06 * wriggle,
      lift: 0.4 * wave(t, 3500),
    };
  },

  frozen: (t) => {
    // Stiff with cold: a long stillness, then a shiver.
    const shiver = pulse(t, 5000, 1200, 120, 700, 300, 0.4);
    return { roll: 0.012 * shiver * wave(t, 90), yaw: 0.02 * shiver * wave(t, 110) };
  },

  snowdrift: (t, rig) => {
    rig.polygons("snow", snowfall(t));
    // The heap settles as the head bobs.
    const settle = 0.04 * wave(t, 3600, -0.15);
    rig.scale("drift", 1 - 0.3 * settle, 1 + settle, 1);
    return { roll: 0.015 * wave(t, 4900), lift: 0.6 * wave(t, 3600) };
  },

  puffer: (t, rig) => {
    const roll = 0.025 * wave(t, 4000);
    rig.turn("pull", 0, 0, spring(rig, "pull", t, -5 * roll, 340, 0.08));
    return { roll, lift: 0.7 * wave(t, 3200) };
  },

  yav: (t, rig) => ride(t, rig, 58),
  woodie: (t, rig) => ride(t, rig, 66),
};
