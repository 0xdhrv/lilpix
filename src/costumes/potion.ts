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

// The head as a potion bottle: clear glass shoulders drawn up to a neck with a
// thick lip, stopped with a cork and tied round with twine that carries a
// paper tag. A window in each side shows how far up the brew stands, and the
// motion sends fizz up the front.

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// The glass in profile, from the head's top to inside the lip: [radius, y,
// squareness], square where it meets the head and round by the neck.
const GLASS = [
  [36.5, -39.6, 1],
  [36.3, -41.2, 1],
  [35, -43.6, 0.95],
  [32, -46.3, 0.85],
  [27.5, -48.9, 0.7],
  [22, -51, 0.5],
  [17, -52.6, 0.3],
  [13.6, -54, 0.12],
  [12.2, -55.6, 0],
  [12, -58, 0],
  [12, -62.4, 0],
  [12.6, -63.2, 0],
  [14.3, -64.2, 0],
  [15.1, -65.8, 0],
  [14.7, -67.4, 0],
  [13.4, -68.3, 0],
  [11.8, -68.5, 0],
  [10.8, -67.8, 0],
  [10.5, -66.2, 0],
];
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** How far a rounded square reaches at angle `a`, for one that reaches 1 along the axes. */
const square = (a: number) => (Math.abs(Math.cos(a)) ** 6 + Math.abs(Math.sin(a)) ** 6) ** (-1 / 6);

/** A point on the glass: `i` counts along its profile, `a` round it from the right, `lift` off it. */
function onGlass(i: number, a: number, lift = 0): Vec {
  const k = Math.min(GLASS.length - 2, Math.floor(i));
  const [r, y, squareness] = GLASS[k].map((v, n) => lerp(v, GLASS[k + 1][n], i - k));
  const reach = (r + lift) * lerp(1, square(a), squareness);
  return vec(reach * Math.cos(a), y - 0.4 * lift, reach * Math.sin(a));
}

const ROUND = 36;
const glass: Vec[][] = [];
for (let i = 0; i < GLASS.length - 1; i++) {
  for (let k = 0; k < ROUND; k++) {
    const [a, b] = [(k / ROUND) * TAU, ((k + 1) / ROUND) * TAU];
    glass.push([onGlass(i, a), onGlass(i, b), onGlass(i + 1, b), onGlass(i + 1, a)]);
  }
}

/** A streak of light on the glass: along its profile from `from` to `to`, between two angles. */
function glint(from: number, to: number, a: number, width: number) {
  const steps = span(from, to, 6);
  return steps.slice(0, -1).map((i, n) => {
    // Widest in the middle, drawn to a point at both ends.
    const half = (u: number) => (width / 2) * Math.sin(Math.PI * ((u - from) / (to - from))) ** 0.6;
    const next = steps[n + 1];
    return [
      onGlass(i, a - half(i), 0.3),
      onGlass(i, a + half(i), 0.3),
      onGlass(next, a + half(next), 0.3),
      onGlass(next, a - half(next), 0.3),
    ];
  });
}

// The cork: tapered into the neck, its top edge worn round, and pitted.
const CORK: [number, number][] = [
  [0, -79.8],
  [8.4, -79.8],
  [10.8, -79.2],
  [11.7, -77.8],
  [11.5, -74],
  [10.6, -66],
  [9.8, -57.5],
  [9, -56.4],
  [0, -56.4],
];
const corkRadius = (y: number) => lerp(11.6, 10.6, (y + 76) / 10);
const pits = Array.from({ length: 18 }, (_, i) => {
  const a = i * 2.4;
  const y = -77 + ((i * 3.7) % 8.5);
  const r = corkRadius(y) - 0.15;
  return blob(vec(r * Math.cos(a), y, r * Math.sin(a)), 0.75, 0.5 + 0.2 * (i % 3), 0.75, 3, 6);
}).flat();

// Twine, twice round the neck and knotted at the front.
const NECK = 12.9;
const KNOT = -74 * DEG;
const knot = vec(NECK * Math.cos(KNOT), -58, NECK * Math.sin(KNOT));
const twine = [
  ...torus(vec(0, -57, 0), NECK - 0.1, 0.95, 28, 6),
  ...torus(vec(0, -58.9, 0), NECK - 0.1, 0.95, 28, 6),
  ...blob(knot, 2, 1.7, 1.6, 5, 8),
  // The short end, left loose.
  ...tube(
    [knot, vec(knot.x - 2.6, -55.2, knot.z - 1.2), vec(knot.x - 5.2, -52.4, knot.z - 7.4)],
    [0.7, 0.6, 0.45],
    6,
  ),
];

// The long end runs down the shoulder and over the edge to the tag, which
// hangs on the front and swings from its eyelet.
const HOLE = vec(20.6, -36.6, -41.6);
const string = [
  knot,
  ...[
    [8, -72],
    [6, -67],
    [4, -64],
    [2.4, -62],
    [1, -61.5],
  ].map(([i, a]) => onGlass(i, a * DEG, 0.7)),
  vec(HOLE.x - 0.4, -40.6, -41),
  HOLE,
];
const TILT = 7 * DEG;
/** A point on the tag: `x` across and `y` down from its eyelet, `proud` of the head's front. */
const onTag = (x: number, y: number, proud = 0) =>
  vec(
    HOLE.x + x * Math.cos(TILT) - y * Math.sin(TILT),
    HOLE.y + x * Math.sin(TILT) + y * Math.cos(TILT),
    HOLE.z + 0.3 - proud,
  );
const outline = (points: number[][], proud = 0) => [points.map(([x, y]) => onTag(x, y, proud))];
const tag = {
  paper: outline([
    [-2.6, -2.4],
    [2.6, -2.4],
    [5.6, 0.8],
    [5.6, 13.6],
    [-5.6, 13.6],
    [-5.6, 0.8],
  ]),
  // What's in the bottle: a drop, and two lines nobody can read.
  ink: [
    ...outline(
      [
        [0, 2.4],
        [1.5, 5],
        [1.9, 6.4],
        [1.2, 7.7],
        [0, 8.1],
        [-1.2, 7.7],
        [-1.9, 6.4],
        [-1.5, 5],
      ],
      0.12,
    ),
    ...[
      [9.6, 3.6],
      [11.3, 2.6],
    ].flatMap(([y, half]) =>
      outline(
        [
          [-half, y],
          [half, y],
          [half, y + 0.7],
          [-half, y + 0.7],
        ],
        0.12,
      ),
    ),
  ],
  eyelet: rotate(torus(HOLE, 1.15, 0.4, 12, 5), HOLE, Math.PI / 2),
};

// The windows: a pane let into each side of the head, with the brew standing
// part way up it.
const PANE = { x: 44.4, top: -32.4, bottom: 32.4, z: 33.6 };
const LEVEL = -13;
const flat = (x: number, top: number, bottom: number, from = -PANE.z, to = PANE.z) => [
  vec(x, top, from),
  vec(x, top, to),
  vec(x, bottom, to),
  vec(x, bottom, from),
];
const frame = [
  [-PANE.z, PANE.top],
  [PANE.z, PANE.top],
  [PANE.z, PANE.bottom],
  [-PANE.z, PANE.bottom],
].flatMap(([z, y], i, corners) => {
  const [nz, ny] = corners[(i + 1) % 4];
  return [
    ...tube([vec(PANE.x, y, z), vec(PANE.x, ny, nz)], [1.1, 1.1], 6),
    ...blob(vec(PANE.x, y, z), 1.1, 1.1, 1.1, 4, 6),
  ];
});
// Bubbles hanging in the brew behind the glass.
const beads = [
  [-22, 20, 1.6],
  [-16, 8, 1.1],
  [-25, -3, 0.9],
  [9, 24, 1.3],
  [15, 11, 0.9],
  [24, 2, 1.2],
  [2, -4, 0.8],
].flatMap(([z, y, r]) => blob(vec(PANE.x + 0.1, y, z), 0.35, r, r, 4, 8));
// Light across the pane: two slanting bars.
const shine = [
  [-30, -24, 5],
  [-21, -18, 2],
].map(([from, to, lean]) => [
  vec(PANE.x + 0.5, PANE.top + 4, from + lean),
  vec(PANE.x + 0.5, PANE.top + 4, to + lean),
  vec(PANE.x + 0.5, 14, to - lean),
  vec(PANE.x + 0.5, 14, from - lean),
]);

const { glass: GLASS_FINISH, gloss: GLOSS, matte: MATTE, polished: POLISHED } = FINISH;
const BREW = "#4ecb40";

export default costume({
  parts: {
    // Rebuilt every frame by the motion.
    fizz: {},
    tag: { origin: [HOLE.x, HOLE.y, HOLE.z] },
  },
  pieces: [
    { part: "fizz", color: "#d6ffba", finish: GLOSS, shapes: [] },
    // The windows, from the inside out: air, brew, the line where they meet.
    { color: "#262829", shapes: pair([flat(PANE.x, PANE.top, LEVEL)]) },
    {
      color: BREW,
      finish: GLOSS,
      shapes: pair([flat(PANE.x, LEVEL, PANE.bottom)]),
    },
    {
      color: "#c4ff96",
      finish: GLOSS,
      shapes: pair([flat(PANE.x + 0.1, LEVEL - 0.9, LEVEL + 0.7)]),
    },
    { color: "#b6f59b", finish: GLOSS, smooth: true, shapes: pair(beads) },
    {
      color: "#dfeee6",
      opacity: 0.2,
      finish: GLASS_FINISH,
      shapes: pair([flat(PANE.x + 0.4, PANE.top, PANE.bottom)]),
    },
    { color: "#ffffff", opacity: 0.16, shapes: pair(shine) },
    { color: "#2f9d2c", finish: GLOSS, smooth: true, shapes: pair(frame) },

    {
      color: "#c4945c",
      finish: MATTE,
      smooth: true,
      shapes: lathe(CORK, vec(0, 0, 0), 20),
    },
    { color: "#8f6a40", finish: MATTE, smooth: true, shapes: pits },
    {
      color: "#a9c4b6",
      opacity: 0.34,
      finish: GLASS_FINISH,
      smooth: true,
      shapes: glass,
    },
    {
      color: "#ffffff",
      opacity: 0.45,
      shapes: [...glint(1.2, 6.6, -52 * DEG, 0.16), ...glint(8.4, 10, -50 * DEG, 0.3)],
    },
    { color: "#c9a66b", finish: MATTE, smooth: true, shapes: twine },
    {
      color: "#c9a66b",
      finish: MATTE,
      smooth: true,
      shapes: tube(
        string,
        string.map(() => 0.5),
        6,
      ),
    },
    { part: "tag", color: "#efe3c8", finish: MATTE, shapes: tag.paper },
    { part: "tag", color: "#3f8f3a", finish: MATTE, shapes: tag.ink },
    {
      part: "tag",
      color: "#d9b25a",
      finish: POLISHED,
      smooth: true,
      shapes: tag.eyelet,
    },
  ],
});
