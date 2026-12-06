import type { Vec } from "../costume-rig.ts";
import { ball, blob, costume, FINISH, rotate, span, torus, tube, vec } from "../costume-shapes.ts";

// A mummy: linen bandages wound round the head, level across the brow and
// under the screen, slanting over the top and round one corner, each lying on
// the ones before it, with frayed edges and stray threads, two loose ends
// fluttering off the left side and a safety pin holding the last turn.

const TAU = Math.PI * 2;

const unit = (v: Vec) => {
  const l = Math.hypot(v.x, v.y, v.z) || 1;
  return vec(v.x / l, v.y / l, v.z / l);
};
const cross = (a: Vec, b: Vec) =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const dot = (a: Vec, b: Vec) => a.x * b.x + a.y * b.y + a.z * b.z;
const add = (p: Vec, v: Vec, k: number) => vec(p.x + v.x * k, p.y + v.y * k, p.z + v.z * k);
/** Deterministic noise in [-1, 1]. */
const jitter = (n: number) => {
  const v = 43758.5453 * Math.sin(127.1 * n + 311.7);
  return 2 * (v - Math.floor(v)) - 1;
};

// What a bandage pulled tight lies on: the head's box and its ears, with the
// steps between them bridged. Each wall is [normal, distance from the middle].
const WALLS: [Vec, number][] = [-1, 1].flatMap((s): [Vec, number][] => [
  [vec(s, 0, 0), 44],
  [vec(0, s, 0), 40],
  [vec(0, 0, s), 40],
  [vec(0.6995 * s, 0.7147, 0), 56.08],
  [vec(0.6995 * s, -0.7147, 0), 56.08],
  [vec(0.5746 * s, 0, 0.8184), 55.32],
  [vec(0.5746 * s, 0, -0.8184), 55.32],
]);

type Band = {
  /** The band lies between two cuts through the head, square to this. */
  across: Vec;
  /** Where along `across` its middle is, and how wide it is. */
  at: number;
  width: number;
  /** How many bandages lie under it. */
  layer: number;
};

/** A point on the head's surface where the cut at `at` meets it, by angle round the cut. */
function onHead({ across, layer }: Band, at: number, angle: number, raise: number) {
  const n = unit(across);
  const side = unit(cross(n, Math.abs(n.y) > 0.9 ? vec(0, 0, 1) : vec(0, 1, 0)));
  const up = cross(n, side);
  const ray = add(add(vec(0, 0, 0), side, Math.cos(angle)), up, Math.sin(angle));
  const from = add(vec(0, 0, 0), n, at);
  const hits = WALLS.flatMap(([normal, distance]) => {
    const toward = dot(normal, ray);
    return toward < 1e-6 ? [] : [{ normal, t: (distance - dot(normal, from)) / toward }];
  });
  const reach = Math.min(...hits.map((h) => h.t));
  // Near an edge of the head the cloth turns the corner gradually.
  let out = vec(0, 0, 0);
  for (const { normal, t } of hits) out = add(out, normal, Math.max(0, 1 - (t - reach) / 2.5));
  return add(add(from, ray, reach), unit(out), raise + 0.55 * layer);
}

const STEPS = 112;
/** A band's cloth: its flat middle, and the two edges that roll down to the head. */
function wrap(band: Band, seed: number) {
  const middle: Vec[][] = [];
  const edges: Vec[][] = [];
  const half = band.width / 2;
  const row = (i: number) => {
    const angle = (i / STEPS) * TAU;
    // The edges wander a little: torn cloth, not tape.
    const fray = (k: number) => 0.3 * jitter(seed + 3.1 * (i % STEPS) + k);
    return [
      onHead(band, band.at - half + fray(0.2), angle, 0.1),
      onHead(band, band.at - half + 0.7 + fray(0.2), angle, 0.8),
      onHead(band, band.at + half - 0.7 + fray(0.7), angle, 0.8),
      onHead(band, band.at + half + fray(0.7), angle, 0.1),
    ];
  };
  for (let i = 0; i < STEPS; i++) {
    const [a, b] = [row(i), row(i + 1)];
    // Triangles, not quads: where a band turns a corner of the head it twists.
    const strip = (k: number) => [
      [a[k], b[k], b[k + 1]],
      [a[k], b[k + 1], a[k + 1]],
    ];
    edges.push(...strip(0), ...strip(2));
    middle.push(...strip(1));
  }
  return { middle, edges };
}

/** Whether a point in front of the face is over the screen or the lights. */
const overFace = ({ x, y, z }: Vec) =>
  z < -39.9 &&
  ((Math.abs(x) < 36.5 && y > -19 && y < 33) || (x > -36 && x < 1 && y > -37 && y < -26));

/** Stray threads off a band's edges, curling away from the head. */
function threads(band: Band, seed: number, count: number) {
  const n = unit(band.across);
  return Array.from({ length: count }, (_, k) => {
    const angle = TAU * (0.5 + 0.5 * jitter(seed + 7.7 * k));
    const edge = jitter(seed + 2.3 * k) > 0 ? 1 : -1;
    const at = band.at + (edge * band.width) / 2;
    const length = 2.8 + 1.2 * jitter(seed + 5.1 * k);
    const line = [
      onHead(band, at, angle, 0.4),
      add(onHead(band, at, angle + 0.02, 1), n, edge * 0.55 * length),
      add(onHead(band, at, angle + 0.05, 1.8), n, edge * length),
    ];
    return line.some(overFace) ? [] : tube(line, [0.3, 0.22, 0.1], 5);
  }).flat();
}

// Wound in this order: two turns over the top, one under the screen, one
// across the brow, and the last round the top right corner.
const BANDS: Band[] = [
  { across: vec(0.25, 0, 1), at: -21.3, width: 9, layer: 0 },
  { across: vec(-0.3, 0.15, 1), at: 13.2, width: 9.5, layer: 1 },
  { across: vec(0.03, 1, 0.3), at: 23.9, width: 6, layer: 2 },
  { across: vec(0.02, 1, -0.056), at: -20.2, width: 6.8, layer: 3 },
  { across: vec(0.5, -0.84, 0.2), at: 30.7, width: 7, layer: 4 },
];
const wraps = BANDS.map((band, i) => wrap(band, 17 * i + 1));
const strays = BANDS.flatMap((band, i) => threads(band, 31 * i + 5, 5));

// The loose ends: the motion waves them along these lines (see STRIPS in
// costume-motion.ts), so they're modeled as its wave leaves them at rest.
const ENDS = [
  {
    root: vec(-46.4, -21.6, 16),
    dir: vec(-0.86, 0.12, 0.5),
    length: 41,
    amp: 6.2,
    phase: 0,
  },
  {
    root: vec(-46.4, 21, 6),
    dir: vec(-0.9, 0.24, 0.38),
    length: 31,
    amp: 5,
    phase: 1.9,
  },
];
// How far each of the five strands across a torn end hangs past the last.
const TORN = [0, -2.6, 0.5, -1.9, -0.4];
function looseEnd({ root, dir, length, amp, phase }: (typeof ENDS)[number], seed: number) {
  const along = unit(dir);
  const flat = unit(cross(along, vec(0, 0, 1)));
  const turn = cross(along, flat);
  const at = (i: number, v: number) => {
    const u = 2.3 * Math.PI * i + phase;
    const sway = 0.4 + amp * i;
    // The ribbon twists a quarter turn along its length and narrows to its end.
    const twist = 0.3 + 1.1 * i;
    const wide = v * (3.4 - 0.9 * i + 0.25 * jitter(seed + 9 * i + v));
    const p = add(root, along, length * i);
    return vec(
      p.x + wide * (flat.x * Math.cos(twist) + turn.x * Math.sin(twist)),
      p.y + wide * (flat.y * Math.cos(twist) + turn.y * Math.sin(twist)) + Math.sin(u) * sway,
      p.z +
        wide * (flat.z * Math.cos(twist) + turn.z * Math.sin(twist)) +
        0.45 * Math.cos(0.8 * u) * sway,
    );
  };
  const rows = span(0, 1, 18);
  const cols = [-1, -0.5, 0, 0.5, 1];
  const end = (k: number) => 1 + TORN[k] / length;
  const cloth: Vec[][] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < cols.length - 1; k++) {
      const last = i === rows.length - 2;
      cloth.push([
        at(rows[i], cols[k]),
        at(last ? end(k) : rows[i + 1], cols[k]),
        at(last ? end(k + 1) : rows[i + 1], cols[k + 1]),
        at(rows[i], cols[k + 1]),
      ]);
    }
  }
  const stray = [-0.8, 0.1, 0.9].flatMap((v, k) => {
    const from = at(end(2 * k) - 0.01, v);
    const to = at(end(2 * k) + (1.6 + 0.6 * k) / length, v + 0.25 * (k - 1));
    return tube(
      [from, vec((from.x + to.x) / 2, (from.y + to.y) / 2 + 0.5, to.z), to],
      [0.26, 0.2, 0.08],
      5,
    );
  });
  return { cloth, stray };
}
const ends = ENDS.map((end, i) => looseEnd(end, 13 * i + 2));

// The safety pin lies on the last turn, over the brow: two wires from a
// coiled spring to a rounded clasp.
const PIN = vec(27.5, -29.5, -43.9);
const wire = (y: number, from: number, to: number) => {
  const line = [vec(PIN.x + from, PIN.y + y, PIN.z), vec(PIN.x + to, PIN.y + y, PIN.z)];
  return tube(line, [0.42, 0.42], 8);
};
const pin = rotate(
  [
    ...wire(-1.25, -5.4, 4.6),
    ...wire(1.25, -5.4, 4.6),
    ...rotate(
      torus(vec(PIN.x - 5.4, PIN.y, PIN.z), 1.25, 0.42, 16, 8),
      vec(PIN.x - 5.4, PIN.y, PIN.z),
      Math.PI / 2,
    ),
    ...ball(vec(PIN.x - 6.9, PIN.y - 1.25, PIN.z), 0.42, 1, 4, 8),
  ],
  PIN,
  0,
  0,
  -0.3,
);
const clasp = rotate(
  blob(vec(PIN.x + 5, PIN.y, PIN.z - 0.1), 1.7, 2.1, 0.95, 6, 12),
  PIN,
  0,
  0,
  -0.3,
);

const { matte: MATTE, polished: POLISHED } = FINISH;
// Each turn of linen is a little different, as if aged unevenly.
const LINEN = ["#eadfc2", "#f3ead3", "#ede2c6", "#f7f0dd", "#f0e6cd"];

export default costume({
  parts: {
    strip0: { origin: [ENDS[0].root.x, ENDS[0].root.y, ENDS[0].root.z] },
    strip1: { origin: [ENDS[1].root.x, ENDS[1].root.y, ENDS[1].root.z] },
  },
  pieces: [
    ...wraps.map(({ middle }, i) => ({
      color: LINEN[i],
      finish: MATTE,
      smooth: true,
      shapes: middle,
    })),
    {
      color: "#ab9869",
      finish: MATTE,
      smooth: true,
      shapes: wraps.flatMap(({ edges }) => edges),
    },
    { color: "#f6eed8", finish: MATTE, smooth: true, shapes: strays },
    ...ends.flatMap(({ cloth, stray }, i) => [
      {
        part: `strip${i}`,
        color: "#ecdfc2",
        back: "#c0ac86",
        finish: MATTE,
        smooth: true,
        shapes: cloth,
      },
      {
        part: `strip${i}`,
        color: "#f6eed8",
        finish: MATTE,
        smooth: true,
        shapes: stray,
      },
    ]),
    { color: "#c9ced6", finish: POLISHED, smooth: true, shapes: pin },
    { color: "#aeb4be", finish: POLISHED, smooth: true, shapes: clasp },
  ],
});
