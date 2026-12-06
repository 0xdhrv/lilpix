import type { Vec } from "../costume-rig.ts";
import { ball, bezier, blob, costume, FINISH, rotate, span, tube, vec } from "../costume-shapes.ts";

// A toran for the new year: marigolds strung along the top of the face, orange
// and yellow by turns, with mango leaves hanging between them and a short drop
// of flowers at each end. Fireworks go up behind it.

const Y = -41.5;
const Z = -42;
const FLOWERS = Array.from({ length: 15 }, (_, i) => vec(-42 + 6 * i, Y, Z));
// Between the LED slots, so the leaves don't hide them.
const LEAVES = [-38, -24, -10.9, 5, 19, 33];
// Where the string turns down at each end, and the flowers on that drop.
const DROP = { x: 46.5, flowers: [-35.5, -29.5], leaf: -25.5 };

/**
 * A marigold threaded on a string along x: a ball of petals, every other one
 * set in from its neighbours, so the bloom is ruffled all over. A darker heart
 * shows between the petals.
 */
function bloom(c: Vec, r: number, turn = 0) {
  const [rows, sides] = [6, 12];
  const at = (i: number, k: number) => {
    const a = (i / rows) * Math.PI;
    const b = ((k % sides) / sides) * Math.PI * 2 + turn;
    const pole = i === 0 || i === rows;
    const ruffle = pole ? 1 : 1 + ((i + k) % 2 ? 0.13 : -0.13);
    const out = r * ruffle * Math.sin(a);
    return vec(c.x - 0.84 * r * Math.cos(a), c.y + out * Math.cos(b), c.z + out * Math.sin(b));
  };
  const faces: Vec[][] = [];
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < sides; k++) {
      const quad = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
      faces.push(i === 0 ? [quad[0], quad[2], quad[3]] : i === rows - 1 ? quad.slice(0, 3) : quad);
    }
  }
  return faces;
}

const HEART = 0.98;
const heart = (c: Vec, r: number) => blob(c, 0.84 * HEART * r, HEART * r, HEART * r, 5, 10);

// A bloom on a drop hangs with the string going down through it.
const hung = (c: Vec, r: number, turn: number) => rotate(bloom(c, r, turn), c, 0, 0, Math.PI / 2);

/**
 * A mango leaf hanging from `base`: `length` long, creased down its midrib and
 * bowed a little toward the viewer.
 */
function mangoLeaf(base: Vec, length: number, width: number) {
  const spine = [
    base,
    vec(base.x, base.y + 0.35 * length, base.z - 1.8),
    vec(base.x, base.y + 0.72 * length, base.z - 2),
    vec(base.x, base.y + length, base.z - 0.6),
  ];
  const rows = span(0, 1, 10).map((u) => {
    const p = bezier(spine, u);
    const w = (width / 2) * Math.sin(Math.PI * (0.05 + 0.95 * u) ** 0.85) ** 0.8;
    // The edges sit back from the midrib, toward the head.
    const edge = (side: number) => vec(p.x + side * w, p.y, p.z + 0.3 * w);
    return { left: edge(-1), mid: p, right: edge(1) };
  });
  const blade: Vec[][] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    blade.push([a.left, a.mid, b.mid, b.left], [a.mid, a.right, b.right, b.mid]);
  }
  const rib = rows.filter((_, i) => i % 2 === 0).map((r) => vec(r.mid.x, r.mid.y, r.mid.z - 0.1));
  return {
    blade,
    rib: tube(
      rib,
      rib.map((_, i) => 0.4 - 0.05 * i),
      4,
    ),
    // A short stalk up into the garland.
    stalk: tube([vec(base.x, base.y - 1.6, base.z + 0.6), base], [0.45, 0.4], 5),
  };
}

const leaves = [
  ...LEAVES.map((x) => mangoLeaf(vec(x, Y + 1.6, Z - 0.6), 12.5, 6)),
  ...[-1, 1].map((s) => mangoLeaf(vec(DROP.x * s, DROP.leaf, Z), 9.5, 5)),
];

// The string shows only where it leaves the flowers: round each end and down.
const string = [-1, 1].flatMap((s) => {
  const path = [
    vec(40 * s, Y, Z),
    vec(44.5 * s, Y, Z),
    vec(DROP.x * s, Y + 2, Z),
    vec(DROP.x * s, Y + 5, Z),
    vec(DROP.x * s, DROP.leaf, Z),
  ];
  return [
    ...tube(
      path,
      path.map(() => 0.5),
      6,
    ),
    ...ball(path[4], 0.8, 1, 4, 6),
  ];
});

// The flowers of one color: every other one along the top, and one on each drop.
function flowers(odd: number, r: number) {
  const row = FLOWERS.filter((_, i) => i % 2 === odd);
  const drop = [-1, 1].map((s) => vec(DROP.x * s, DROP.flowers[1 - odd], Z));
  const small = r - 0.5;
  return {
    petals: [
      ...row.flatMap((c, i) => bloom(c, r, i + odd / 2)),
      ...drop.flatMap((c) => hung(c, small, odd)),
    ],
    hearts: [
      ...row.flatMap((c) => heart(c, r)),
      ...drop.flatMap((c) => rotate(heart(c, small), c, 0, 0, Math.PI / 2)),
    ],
  };
}
const [orange, yellow] = [flowers(0, 3.9), flowers(1, 3.6)];

const { gloss: GLOSS, matte: MATTE } = FINISH;

export default costume({
  parts: {
    // One scale on every axis, so the flowers stay round where they overhang the face.
    toran: { origin: [0, Y, Z], uniform: true },
    glowA: {},
    glowB: {},
    glowC: {},
  },
  pieces: [
    {
      part: "toran",
      color: "#d8c79a",
      finish: MATTE,
      smooth: true,
      shapes: string,
    },
    {
      part: "toran",
      // The paler underside faces the head; the darker top, facing out, is the `back`.
      color: "#6fae4a",
      back: "#3d8a2e",
      finish: GLOSS,
      smooth: true,
      shapes: leaves.flatMap((l) => l.blade),
    },
    {
      part: "toran",
      color: "#8fc65a",
      smooth: true,
      shapes: leaves.flatMap((l) => [...l.rib, ...l.stalk]),
    },
    { part: "toran", color: "#ff8a1c", finish: MATTE, smooth: true, shapes: orange.petals },
    { part: "toran", color: "#d55f0c", finish: MATTE, smooth: true, shapes: orange.hearts },
    { part: "toran", color: "#ffc21f", finish: MATTE, smooth: true, shapes: yellow.petals },
    { part: "toran", color: "#e39a08", finish: MATTE, smooth: true, shapes: yellow.hearts },
    // Filled in by the fireworks motion (see costume-motion.ts).
    { part: "glowA", color: "#ffcf4a", shapes: [] },
    { part: "glowB", color: "#ff5fa2", shapes: [] },
    { part: "glowC", color: "#5ce1ff", shapes: [] },
  ],
});
