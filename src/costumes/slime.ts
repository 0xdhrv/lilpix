import type { Vec } from "../costume-rig.ts";
import { ball, bezier, blob, costume, FINISH, span, tube, vec } from "../costume-shapes.ts";

// Slime: a thick puddle of goo over the top of the head, sagging over its
// edges in a fat lip and running down every side in rounded dribbles, a bead
// of it gathered along the bottom of the face where the drips fall from (the
// motion builds those), and a few bubbles on top.

const TAU = Math.PI * 2;

/** The head's top from above, a rounded box, by angle. */
const outline = (a: number) =>
  (Math.abs(Math.cos(a) / 39.8) ** 8 + Math.abs(Math.sin(a) / 40.4) ** 8) ** -0.125;
/** How low the lip sags at this angle; it stays clear of the lights on the front. */
const sag = (a: number) =>
  -37.6 +
  1.7 * Math.sin(3 * a + 0.5) +
  1.1 * Math.sin(7 * a + 2) -
  1.6 * Math.exp(-(((a - 4.45) / 0.3) ** 2));

// The puddle, middle to lip: [share of the outline, distance past it, height],
// then the lip tucking back under to the head.
const PUDDLE: [number, number, number][] = [
  [0, 0, -45.3],
  [0.2, 0, -45.25],
  [0.42, 0, -45.1],
  [0.64, 0, -44.8],
  [0.84, 0, -44.2],
  [0.95, 0, -43.4],
  [1, 0.9, -42.3],
  [1, 2.3, -40.8],
];
// Where the puddle's still middle ends and its glossy edge begins.
const SKIN = 6;
const AROUND = span(0, TAU, 80).slice(0, -1);
/** Slow swells across the puddle, so it isn't dead flat. */
const swell = (x: number, z: number) => 0.45 * Math.sin(0.085 * x + 1) * Math.cos(0.07 * z + 0.4);
const puddleRings = [
  ...PUDDLE.map(([share, past, y]) =>
    AROUND.map((a) => {
      const r = outline(a) * share + past;
      const [x, z] = [r * Math.cos(a), r * Math.sin(a)];
      return vec(x, y + swell(x, z), z);
    }),
  ),
  ...(
    [
      [2.9, -2.6],
      [2.5, -0.9],
      [1.2, 0],
      [-0.4, -0.5],
    ] as const
  ).map(([past, up]) =>
    AROUND.map((a) => {
      const r = outline(a) + past;
      return vec(r * Math.cos(a), sag(a) + up, r * Math.sin(a));
    }),
  ),
];
/** Quads between successive rings; a ring whose points coincide makes triangles. */
function loft(rings: Vec[][], pointed = false) {
  const faces: Vec[][] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const [a, b] = [rings[i], rings[i + 1]];
    for (let k = 0; k < a.length; k++) {
      const n = (k + 1) % a.length;
      faces.push(pointed && i === 0 ? [a[k], b[n], b[k]] : [a[k], a[n], b[n], b[k]]);
    }
  }
  return faces;
}
const pool = loft(puddleRings.slice(0, SKIN + 1), true);
const lip = loft(puddleRings.slice(SKIN));

// A dribble along a spine, from under the lip: thin down its length, swelling
// to a bead at the end.
const girth = (s: number) => 0.85 - 0.55 * s + 0.5 * s * s + 0.6 * s ** 8;
function run(spine: Vec[], r: number) {
  const s = span(0, 1, 8);
  const end = spine[3];
  return [
    ...tube(
      s.map((u) => bezier(spine, u)),
      s.map((u) => r * girth(u)),
      8,
    ),
    ...ball(end, r * girth(1), 1.15, 5, 8),
  ];
}

// Down the front (z -40) or the back (z 40), clear of the lights and the screen.
const facing = (z: number, x: number, to: number, r: number, drift = 0) =>
  run(
    [
      vec(x, -40.5, z * 1.01),
      vec(x, -37, z * 1.012),
      vec(x + drift, (to - 37) / 2, z * 1.008),
      vec(x + drift, to, z * 1.008),
    ],
    r,
  );
// Down a side, out over the ear's top edge.
const side = (x: number, z: number, to: number, r: number, drift = 0) =>
  run(
    [
      vec(x * 39.9, -40.5, z),
      vec(x * 41.5, -37.5, z),
      vec(x * 44.3, -33, z + drift),
      vec(x * 44.3, to, z + drift),
    ],
    r,
  );
const runs = [
  ...facing(-40, 33, -24, 2.5, -1),
  ...facing(-40, 22.5, -31, 2),
  ...facing(-40, 12, -26.5, 2.3, 0.6),
  ...facing(-40, 3.5, -33.5, 1.7),
  ...facing(-40, -37.6, -9, 1.5),
  ...facing(40, -26, -6, 2.8, 1),
  ...facing(40, -9, -24, 2.1),
  ...facing(40, 10, 9, 2.6, -1.5),
  ...facing(40, 27, -17, 2.3),
  ...side(1, -31, -4, 2.6, 1),
  ...side(1, 30, -19, 2.2),
  ...side(-1, -14, 6, 2.8, -1.5),
  ...side(-1, 13, -17, 2.2),
  ...side(-1, 30, -26, 1.9),
];

// The bead along the bottom of the face, fattest where each drip gathers.
const DRIPS = [-29.5, -16, -1, 14.5, 28.5];
const beadLine = span(-37, 37, 44).map((x) => vec(x, 40.3, -39.4));
const bead = [
  ...tube(
    beadLine,
    beadLine.map(
      ({ x }) =>
        1.7 +
        0.35 * Math.sin(0.4 * x + 1) +
        DRIPS.reduce((sum, d) => sum + 0.9 * Math.exp(-(((x - d) / 3.2) ** 2)), 0),
    ),
    8,
  ),
  ...ball(beadLine[0], 1.5, 1, 4, 8),
  ...ball(beadLine.at(-1)!, 1.9, 1, 4, 8),
];

// Bubbles, half sunk in the puddle: [x, z, radius].
const BUBBLES = [
  [-23, -12, 3.3],
  [-13, 14, 2.1],
  [9, -20, 2.7],
  [24, 9, 3.7],
  [4, 22, 1.8],
  [-28, 24, 1.5],
];

const GOO = "#72d444";

export default costume({
  parts: { drips: {}, goo: {} },
  pieces: [
    // The middle of the puddle lies still and dull; everything that runs is wet.
    { part: "goo", color: GOO, smooth: true, shapes: pool },
    { part: "drips", color: GOO, finish: FINISH.gloss, shapes: [] },
    {
      part: "goo",
      color: GOO,
      finish: FINISH.gloss,
      smooth: true,
      shapes: [...lip, ...runs, ...bead],
    },
    {
      color: "#b4f28c",
      opacity: 0.6,
      finish: FINISH.gloss,
      smooth: true,
      shapes: BUBBLES.flatMap(([x, z, r]) => blob(vec(x, -45, z), r, r, r / 0.75, 5, 10)),
    },
  ],
});
