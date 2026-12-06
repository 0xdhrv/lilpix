import type { Vec } from "../costume-rig.ts";
import {
  blob,
  costume,
  FINISH,
  lathe,
  pair,
  rotate,
  span,
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// The head as a cast-iron cauldron: a thick rolled rim over a riveted band,
// a lug on each side for the bail handle, stubby feet, and a glossy brew that
// domes up and dribbles over the edge, on a fire of crossed logs and coals.
// The motion builds the handle and the bubbles, and throws up the embers.

const TAU = Math.PI * 2;

/**
 * The outline of a rounded rectangle about the head's middle, seen from
 * above, `out` units outside it: [x, z] points, round the corners.
 */
function oblong(hx: number, hz: number, r: number, out = 0, steps = 5) {
  const corners = [
    [hx - r, hz - r],
    [r - hx, hz - r],
    [r - hx, r - hz],
    [hx - r, r - hz],
  ];
  return corners.flatMap(([cx, cz], i) =>
    span(0, 1, steps).map((t) => {
      const a = ((i + t) * TAU) / 4;
      return [cx + (r + out) * Math.cos(a), cz + (r + out) * Math.sin(a)];
    }),
  );
}

/** A band running round an oblong: `section` is its profile as [out, y] points. */
function hoop(hx: number, hz: number, r: number, section: [number, number][], closed = false) {
  const rings = section.map(([out, y]) => oblong(hx, hz, r, out).map(([x, z]) => vec(x, y, z)));
  const faces: Vec[][] = [];
  const count = rings[0].length;
  for (let i = 0; i < rings.length - (closed ? 0 : 1); i++) {
    const [a, b] = [rings[i], rings[(i + 1) % rings.length]];
    for (let k = 0; k < count; k++) {
      const n = (k + 1) % count;
      faces.push([a[k], a[n], b[n], b[k]]);
    }
  }
  return faces;
}

// The rim: a fat roll standing proud of the body all round.
const RIM = { hx: 41.5, hz: 42.5, corner: 8, y: -44.6, r: 3.6 };
const roll = hoop(
  RIM.hx,
  RIM.hz,
  RIM.corner,
  span(0, TAU, 10)
    .slice(1)
    .map((a): [number, number] => [RIM.r * Math.cos(a), RIM.y + RIM.r * Math.sin(a)]),
  true,
);

// Under it, a band cast round the top of the body, studded with rivets.
const BAND = {
  hx: 40.2,
  hz: 40.9,
  corner: 3,
  top: -41.6,
  bottom: -36.3,
  proud: 0.9,
};
const band = hoop(BAND.hx, BAND.hz, BAND.corner, [
  [0, BAND.top],
  [BAND.proud, BAND.top + 0.6],
  [BAND.proud, BAND.bottom - 0.6],
  [0, BAND.bottom],
]);
const RIVET_Y = (BAND.top + BAND.bottom) / 2 - 0.2;
const rivet = (x: number, z: number) => blob(vec(x, RIVET_Y, z), 1.5, 1.5, 1.5, 3, 6);
const rivets = [
  ...span(-33, 33, 6).flatMap((x) =>
    [-1, 1].flatMap((side) => rivet(x, side * (BAND.hz + BAND.proud))),
  ),
  ...span(-30, 30, 4).flatMap((z) =>
    [-1, 1].flatMap((side) => rivet(side * (BAND.hx + BAND.proud), z)),
  ),
];

// The brew: highest in the middle (the motion's bubbles ride the same
// surface), in rings that darken toward the iron.
const brewHeight = (x: number, z: number) => -52 + 7 * Math.min(1, (x * x + z * z) / 900);
// Its shore, tucked under the rim: a squarish ring of points round the middle.
const SHORE = span(0, TAU, 48)
  .slice(1)
  .map((a) => {
    const r = (Math.abs(Math.cos(a) / 39.6) ** 10 + Math.abs(Math.sin(a) / 40.6) ** 10) ** -0.1;
    return [r * Math.cos(a), r * Math.sin(a)];
  });
function brew(from: number, to: number, rings: number) {
  const at = (t: number, k: number) => {
    const [x, z] = SHORE[k % SHORE.length].map((v) => v * t);
    return vec(x, brewHeight(x, z), z);
  };
  const faces: Vec[][] = [];
  span(from, to, rings)
    .slice(0, -1)
    .forEach((t, i, steps) => {
      const next = steps[i + 1] ?? to;
      for (let k = 0; k < SHORE.length; k++) {
        const quad = [at(t, k), at(t, k + 1), at(next, k + 1), at(next, k)];
        faces.push(t === 0 ? quad.slice(1) : quad);
      }
    });
  return faces;
}
// Froth that has gathered at the shore.
const froth = [
  [-30, -31, 2.6],
  [-24, -34, 1.7],
  [31, 26, 2.8],
  [34, 19, 1.6],
  [26, 33, 1.9],
  [-33, 12, 2.1],
].flatMap(([x, z, r]) => blob(vec(x, brewHeight(x, z) + 0.4 * r, z), r, 0.8 * r, r, 4, 8));

// Brew that has run over the rim. Each run is drawn in profile, as [out, y]
// points from inside the rim, over the roll and on down, then stood in place.
const over = (from: number, to: number, steps: number) =>
  span(from, to, steps).map((a): [number, number] => [
    (RIM.r + 0.5) * Math.sin(a),
    RIM.y - (RIM.r + 0.5) * Math.cos(a),
  ]);
function run(
  profile: [number, number][],
  girth: number,
  place: (out: number, y: number, across: number) => Vec,
) {
  const [out, y] = profile[profile.length - 1];
  return [
    ...tube(
      profile.map(([o, y]) => vec(o, y, 0)),
      profile.map((_, i) => girth - 0.07 * i),
      8,
    ),
    // The drop it ends in.
    ...blob(vec(out, y + 0.6, 0), 1.1 * girth, 1.4 * girth, 0.9 * girth, 6, 10),
  ].map((face) => face.map((p) => place(p.x, p.y, p.z)));
}
const drips = [
  // Over the front and down the iron.
  ...run(
    [...over(-1.1, 2.7, 7), [-0.2, -37.4], [-1.2, -33.5], [-1.3, -30]],
    1.9,
    (out, y, across) => vec(24 + across, y, -RIM.hz - out),
  ),
  // A shorter one over the left side, about to fall.
  ...run(over(-1.1, 2.4, 6), 1.6, (out, y, across) => vec(-RIM.hx - out, y, 12 + across)),
];

// The lugs: a boss on each side with a pin through it, capped. The handle's
// eyes turn on the pins; the motion builds the bail between them.
const PIVOT = vec(44.2, -31.5, 0);
const turned = (profile: [number, number][], at: Vec) =>
  rotate(lathe(profile, at, 12), at, 0, 0, Math.PI / 2);
const lug = [
  // Along the pin, out from the head: the boss, the pin and its cap.
  ...turned(
    [
      [3.7, 0],
      [3.5, -1],
      [1.7, -1.4],
      [1.7, -5.6],
      [2.9, -5.8],
      [2.7, -6.8],
      [0, -7.2],
    ],
    PIVOT,
  ),
];
const eye = rotate(
  torus(vec(PIVOT.x + 3.4, PIVOT.y, PIVOT.z), 3.3, 1.35, 14, 6),
  vec(PIVOT.x + 3.4, PIVOT.y, PIVOT.z),
  0,
  0,
  Math.PI / 2,
);

// Feet: a stub under each corner.
const FOOT: [number, number][] = [
  [5.4, -1],
  [5, 3],
  [3.9, 6.4],
  [2.6, 7.8],
  [0, 8.2],
];
const feet = [-1, 1].flatMap((x) =>
  [-1, 1].flatMap((z) => lathe(FOOT, vec(x * 29, 40, z * 27), 10)),
);

/** A log from `from` to `to`: its bark, and the sawn faces of its ends with their rings. */
function log(from: Vec, to: Vec, radius: number) {
  const axis = vec(to.x - from.x, to.y - from.y, to.z - from.z);
  const l = Math.hypot(axis.x, axis.z);
  // Across the log: level, and square to that.
  const u = vec(-axis.z / l, 0, axis.x / l);
  const length = Math.hypot(axis.x, axis.y, axis.z);
  const v = vec(
    (axis.y * u.z - axis.z * u.y) / length,
    (axis.z * u.x - axis.x * u.z) / length,
    (axis.x * u.y - axis.y * u.x) / length,
  );
  const ring = (t: number, r: number, k: number) => {
    const a = (k / 10) * TAU;
    const [c, s] = [r * Math.cos(a), r * Math.sin(a)];
    return vec(
      from.x + axis.x * t + u.x * c + v.x * s,
      from.y + axis.y * t + u.y * c + v.y * s,
      from.z + axis.z * t + u.z * c + v.z * s,
    );
  };
  const knobbly = (t: number, k: number) => radius * (1 + 0.07 * Math.sin(5 * t + 2.2 * k));
  const bark: Vec[][] = [];
  for (let i = 0; i < 5; i++) {
    for (let k = 0; k < 10; k++) {
      const at = (di: number, dk: number) => ring((i + di) / 5, knobbly(i + di, k + dk), k + dk);
      bark.push([at(0, 0), at(0, 1), at(1, 1), at(1, 0)]);
    }
  }
  const face = (t: number, scale: number, out: number) =>
    Array.from({ length: 10 }, (_, k) => ring(t + out / length, scale * knobbly(t * 5, k), k));
  return {
    bark,
    ends: [face(0, 1, 0), face(1, 1, 0)],
    heart: [face(0, 0.55, -0.15), face(1, 0.55, 0.15)],
  };
}
const logs = [
  log(vec(-23, 70.5, -15), vec(35, 63.5, 3), 3.6),
  log(vec(31, 70.8, -17), vec(-9, 64, 2), 3.4),
];

// Coals glowing where the logs cross, and a few gone out.
const coals = [
  [3, 70.6, -9, 3.2],
  [11, 70, -5, 2.8],
  [7, 71.2, -14, 2.6],
].flatMap(([x, y, z, r]) => blob(vec(x, y, z), r, 0.7 * r, r, 4, 8));
const cinders = [
  [-4, 71.6, -4, 2.4],
  [17, 71.4, -11, 2.6],
  [1, 71.8, -17, 2.1],
  [15, 71.8, 0, 2],
].flatMap(([x, y, z, r]) => blob(vec(x, y, z), r, 0.7 * r, r, 4, 8));

const flames = (path: string, color: string, opacity?: number) => ({
  path,
  color,
  ...(opacity !== undefined && { opacity }),
  at: [0, 0, 0] as [number, number, number],
  shift: [0, 13.035] as [number, number],
  part: "fire",
});

const IRON = "#3b3e46";
const { metal: METAL, gloss: GLOSS, matte: MATTE } = FINISH;

export default costume({
  parts: {
    // Rebuilt every frame by the motion.
    bubbles: {},
    handle: {},
    embers: {},
    fire: { origin: [0, 66, -6] },
    glowCoals: {},
  },
  pieces: [
    { part: "bubbles", color: "#c4ff6e", finish: GLOSS, shapes: [] },
    { part: "handle", color: "#4c505a", finish: METAL, shapes: [] },
    { part: "embers", color: "#ffbe50", shapes: [] },
    { color: IRON, finish: METAL, smooth: true, shapes: roll },
    { color: "#32353c", finish: METAL, smooth: true, shapes: band },
    { color: "#6a6f7b", finish: METAL, smooth: true, shapes: rivets },
    { color: IRON, finish: METAL, smooth: true, shapes: pair(lug) },
    { color: "#4c505a", finish: METAL, smooth: true, shapes: pair(eye) },
    { color: IRON, finish: METAL, smooth: true, shapes: feet },
    { color: "#74e222", finish: GLOSS, smooth: true, shapes: brew(0, 0.62, 8) },
    {
      color: "#52c41c",
      finish: GLOSS,
      smooth: true,
      shapes: brew(0.62, 0.86, 3),
    },
    { color: "#39961a", finish: GLOSS, smooth: true, shapes: brew(0.86, 1, 2) },
    { color: "#c4ff6e", finish: GLOSS, smooth: true, shapes: froth },
    { color: "#6fe024", finish: GLOSS, smooth: true, shapes: drips },
    {
      color: "#683e28",
      finish: MATTE,
      smooth: true,
      shapes: logs.flatMap((l) => l.bark),
    },
    { color: "#d6a86e", finish: MATTE, shapes: logs.flatMap((l) => l.ends) },
    { color: "#b0844f", finish: MATTE, shapes: logs.flatMap((l) => l.heart) },
    { color: "#2a1c15", finish: MATTE, smooth: true, shapes: cinders },
    { part: "glowCoals", color: "#ff7a26", smooth: true, shapes: coals },
  ],
  sprites: [
    flames(
      "M-4.69 51.83C-4.11 56.00 1.47 58.09 1.67 62.86C1.67 65.84 -0.88 67.18 -4.12 67.18C-7.37 67.18 -9.92 65.84 -9.92 62.86C-10.12 58.09 -5.27 56.00 -4.69 51.83ZM21.82 50.12C22.43 54.44 27.71 56.60 27.63 61.54C27.63 64.63 24.96 66.02 21.56 66.02C18.17 66.02 15.50 64.63 15.50 61.54C15.59 56.60 21.22 54.44 21.82 50.12ZM5.85 46.37C6.65 51.97 14.31 54.77 14.54 61.17C14.54 65.17 11.01 66.97 6.51 66.97C2.02 66.97 -1.51 65.17 -1.51 61.17C-1.75 54.77 5.05 51.97 5.85 46.37Z",
      "#ff541e",
      0.95,
    ),
    flames(
      "M-4.54 55.70C-4.14 58.71 -0.24 60.21 -0.11 63.65C-0.11 65.79 -1.90 66.76 -4.17 66.76C-6.44 66.76 -8.23 65.79 -8.23 63.65C-8.36 60.21 -4.95 58.71 -4.54 55.70ZM21.75 54.13C22.18 57.24 25.89 58.80 25.83 62.36C25.83 64.58 23.96 65.58 21.58 65.58C19.21 65.58 17.34 64.58 17.34 62.36C17.40 58.80 21.33 57.24 21.75 54.13ZM6.02 51.57C6.58 55.60 11.93 57.62 12.08 62.23C12.08 65.11 9.61 66.40 6.46 66.40C3.31 66.40 0.84 65.11 0.84 62.23C0.69 57.62 5.46 55.60 6.02 51.57Z",
      "#ffa42e",
    ),
    flames(
      "M-4.36 59.88C-4.13 61.63 -1.93 62.51 -1.87 64.51C-1.87 65.76 -2.89 66.33 -4.19 66.33C-5.49 66.33 -6.51 65.76 -6.51 64.51C-6.57 62.51 -4.59 61.63 -4.36 59.88ZM21.67 58.45C21.91 60.27 24.05 61.18 24.02 63.25C24.02 64.55 22.95 65.13 21.60 65.13C20.24 65.13 19.17 64.55 19.17 63.25C19.20 61.18 21.43 60.27 21.67 58.45ZM6.23 57.17C6.56 59.52 9.57 60.70 9.64 63.39C9.64 65.07 8.23 65.82 6.43 65.82C4.64 65.82 3.22 65.07 3.22 63.39C3.15 60.70 5.91 59.52 6.23 57.17Z",
      "#ffeea0",
    ),
  ],
});
