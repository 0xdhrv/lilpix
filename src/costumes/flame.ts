import type { Vec } from "../costume-rig.ts";
import {
  ball,
  bezier,
  blob,
  costume,
  FINISH,
  lathe,
  rotate,
  span,
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// A candle: the head is the wax, melted at the top into a soft, uneven rim
// round a pool, with runs of wax down every side, a charred wick whose tip
// still glows when the flame is blown out, and a brass chamberstick under it
// all. The flame is live and the motion builds the smoke.

const TAU = Math.PI * 2;

/** Quads between successive closed rings; a ring whose points coincide makes triangles. */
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

/** The head's top from above, a rounded box, by angle. */
const outline = (a: number) =>
  (Math.abs(Math.cos(a) / 39.6) ** 8 + Math.abs(Math.sin(a) / 40.3) ** 8) ** -0.125;
/** The rim's crest: it has burnt lower on one side than the other. */
const crest = (a: number) => -45 + 1.7 * Math.sin(a + 0.8) + 0.9 * Math.sin(3 * a + 2);
/** How far the wax has sagged over the edge. */
const sag = (a: number) => -38.4 + 1.2 * Math.sin(4 * a + 1) + 0.8 * Math.sin(9 * a);

const AROUND = span(0, TAU, 80).slice(0, -1);
/** A ring round the top: a share of the outline plus a distance past it, at a height. */
const ring = (share: number, past: number, y: (a: number) => number) =>
  AROUND.map((a) => {
    const r = outline(a) * share + past;
    return vec(r * Math.cos(a), y(a), r * Math.sin(a));
  });

const POOL = -41.4;
// The pool creeps up the wick and up the rim's wall.
const pool = loft(
  [
    ring(0, 0, () => POOL - 0.9),
    ring(0.05, 0, () => POOL - 0.5),
    ring(0.14, 0, () => POOL),
    ring(0.7, 0, () => POOL),
    ring(0.84, 0, () => POOL - 0.4),
  ],
  true,
);
// The rim's inner wall, lit by the flame.
const wall = loft([
  ring(0.84, 0, () => POOL - 0.4),
  ring(0.88, 0, (a) => POOL - 0.4 + 0.45 * (crest(a) - POOL)),
  ring(0.91, 0, (a) => POOL - 0.4 + 0.85 * (crest(a) - POOL)),
  ring(0.94, 0, crest),
]);
// Its rounded top and the lip that hangs over the head's edge.
const rim = loft([
  ring(0.94, 0, crest),
  ring(0.98, 0, (a) => crest(a) + 0.3),
  ring(1, 1.1, (a) => crest(a) + 1.5),
  ring(1, 2, (a) => (crest(a) + sag(a)) / 2 - 0.6),
  ring(1, 2.1, (a) => sag(a) - 1),
  ring(1, 1.1, sag),
  ring(1, -0.3, (a) => sag(a) - 0.4),
]);

// A run of wax along a spine, from inside the rim: thin down its length,
// ending in a bead.
const girth = (s: number) => 1.1 - 1.1 * s + 1 * s * s + 0.4 * s ** 8;
function run(spine: Vec[], r: number) {
  const s = span(0, 1, 8);
  return [
    ...tube(
      s.map((u) => bezier(spine, u)),
      s.map((u) => r * girth(u)),
      8,
    ),
    ...ball(spine[3], r * girth(1), 1.2, 5, 8),
  ];
}
// Down the front (z -40) or the back (z 40), clear of the lights and the screen.
const facing = (z: number, x: number, to: number, r: number, drift = 0) =>
  run(
    [
      vec(x, -42.5, z * 0.98),
      vec(x, -38, z * 0.995),
      vec(x + drift, (to - 37) / 2, z * 1.006),
      vec(x + drift, to, z * 1.006),
    ],
    r,
  );
// Down a side, out over the ear's top edge.
const side = (x: number, z: number, to: number, r: number) =>
  run(
    [vec(x * 38.5, -42.5, z), vec(x * 42, -38.5, z), vec(x * 44.2, -33, z), vec(x * 44.2, to, z)],
    r,
  );
const runs = [
  ...facing(-40, 31, -25, 2.1, -0.6),
  ...facing(-40, 17, -31.5, 1.6),
  ...facing(-40, -37.4, -14, 1.4),
  ...facing(40, -24, -12, 2.3, 0.8),
  ...facing(40, -4, -27, 1.7),
  ...facing(40, 20, 2, 2.2, -1),
  ...side(1, -29, -12, 2.1),
  ...side(1, 31, -24, 1.7),
  ...side(-1, -10, -4, 2.3),
  ...side(-1, 22, -22, 1.8),
];

// The wick leans over to where the flame sits.
const WICK = [vec(0, POOL + 0.4, 0), vec(0, -44.5, 0), vec(0.5, -47.5, 0), vec(1.7, -50, 0)];
const wickLine = span(0, 1, 8).map((u) => bezier(WICK, u));
const wick = tube(
  wickLine,
  wickLine.map((_, i) => 0.85 - 0.03 * i),
  8,
);

// The chamberstick: a shallow brass dish with a rolled rim, standing on a
// foot, and a finger ring at its side. Profiles are [radius, depth below the
// candle's foot].
const DISH = vec(0, 40.2, 0);
const dish = lathe(
  [
    [0, 0],
    [30, 0],
    [43, -0.7],
    [50.5, -2.4],
    [53.4, -3.6],
    [55, -3.7],
    [56, -2.9],
    [55.4, -1.5],
    [50, 0.7],
    [40, 2.3],
    [26, 3.1],
    [24.5, 4.7],
    [0, 4.7],
  ],
  DISH,
  48,
);
const HANDLE = vec(61.5, 38.4, 0);
const handle = rotate(torus(HANDLE, 6.2, 1.3, 24, 8), HANDLE, Math.PI / 2);
// Wax that ran all the way down and set on the dish.
const spills = [
  ...blob(vec(30, 38.9, -36), 5.5, 0.9, 4, 5, 10),
  ...blob(vec(-36, 38.5, -33), 4, 0.8, 5, 5, 10),
];

const WAX = "#f4ead4";
const BRASS = "#cf9c3c";

export default costume({
  parts: {
    smoke: {},
    embers: {},
    flame: { origin: [1.6, -49.5, 0] },
    holder: { origin: [DISH.x, DISH.y, DISH.z], uniform: true },
  },
  pieces: [
    { part: "smoke", color: "#d6cfc4", opacity: 0.55, shapes: [] },
    { color: "#fac271", smooth: true, shapes: pool },
    { color: "#ffe2ae", smooth: true, shapes: wall },
    { color: WAX, smooth: true, shapes: [...rim, ...runs] },
    { color: "#2a201c", finish: FINISH.matte, smooth: true, shapes: wick },
    { part: "embers", color: "#ff7a2a", shapes: ball(WICK[3], 0.75, 1, 4, 8) },
    {
      part: "holder",
      color: BRASS,
      finish: FINISH.metal,
      smooth: true,
      shapes: dish,
    },
    {
      part: "holder",
      color: BRASS,
      finish: FINISH.polished,
      smooth: true,
      shapes: handle,
    },
    { part: "holder", color: WAX, smooth: true, shapes: spills },
  ],
  sprites: [
    {
      path: "M-0.6 -31.3C-0.2 -22.7 7.9 -18.1 8.1 -8.3C8.3 -1.0 4.7 2.3 0.0 2.3C-4.7 2.3 -8.4 -1.0 -8.6 -8.3C-8.8 -18.1 -1.5 -22.7 -0.6 -31.3Z",
      color: "#ff8422",
      at: [0, 0, 0],
      part: "flame",
    },
  ],
});
