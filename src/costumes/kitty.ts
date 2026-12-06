import type { Vec } from "../costume-rig.ts";
import {
  ball,
  bezier,
  blob,
  costume,
  FINISH,
  mirror,
  pair,
  rotate,
  span,
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// A black cat: two cupped ears, pink inside with tufts of pale fur, fine
// whiskers either side of the face, a red collar round the bottom of the head
// with a brass bell, and a tail that curls up behind.

const FUR = "#322e3e";

/** Quads across a grid of points, rows[i][k]. */
function grid(rows: Vec[][]) {
  const faces: Vec[][] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < rows[i].length - 1; k++) {
      faces.push([rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]]);
    }
  }
  return faces;
}

// The right ear: half a cone, open to the front, leaning out and a little
// forward as it rises. The motion twists it about its base (21, -8).
const EAR = { x: 21, z: -8, height: 20 };
/** A point on the ear: `a` round the back from its outer edge to its inner, `v` up it. */
function earAt(a: number, v: number, inset = 0) {
  const wide = 10.2 * (1 - v) ** 0.8 + 0.9 - inset;
  const deep = 5.4 * (1 - 0.72 * v) - inset;
  return vec(
    EAR.x + 2.4 * v + wide * Math.cos(a),
    -40 - EAR.height * v,
    EAR.z - 1.6 * v + deep * Math.sin(a),
  );
}
const ROUND = span(0, Math.PI, 14);
const cup = (inset: number, to: number) =>
  grid(span(0, to, 12).map((v) => ROUND.map((a) => earAt(a, v, inset))));
// A roll of fur along the ear's edge, up one side, over the tip and down the other.
const TIP = vec(EAR.x + 2.4, -40.9 - EAR.height, EAR.z - 1.6);
const edge = [
  ...span(0, 1, 12).map((v) => earAt(0, v)),
  TIP,
  ...span(1, 0, 12).map((v) => earAt(Math.PI, v)),
];
const rim = [
  ...tube(
    edge,
    edge.map(() => 1.15),
    8,
  ),
  ...ball(TIP, 1.25, 1, 5, 8),
];
// Tufts of pale fur inside the ear, rooted at its base.
const tufts = [
  [-4.2, 5.5, -1.4],
  [-1.5, 9, -0.5],
  [1.5, 8, 0.6],
  [4, 5, 1.3],
].flatMap(([x, tall, lean]) => {
  const root = vec(EAR.x + x, -40, EAR.z + 0.4);
  const mid = vec(root.x + 0.3 * lean, -40 - 0.55 * tall, EAR.z + 0.2);
  return tube([root, mid, vec(root.x + lean, -40 - tall, EAR.z - 0.6)], [1.1, 0.8, 0.12], 6);
});

// Whiskers on the right: fine, tapering, sprung from three pores beside the
// screen and drooping a little toward their tips.
const PORES = [-1.5, 3, 7.5].map((y) => vec(37.6, y, -40.6));
const whiskers = PORES.flatMap((root, i) => {
  const rise = (i - 1) * 6;
  const hair = [
    root,
    vec(46, root.y + 0.3 * rise - 0.8, -42.5),
    vec(57, root.y + 0.8 * rise - 0.6, -43.2),
    vec(67 - Math.abs(i - 1) * 2, root.y + 1.25 * rise + 1.4, -42.4),
  ];
  const s = span(0, 1, 10);
  return tube(
    s.map((u) => bezier(hair, u)),
    s.map((u) => 0.5 - 0.36 * u),
    6,
  );
});
const pores = PORES.flatMap((p) => blob(p, 1.1, 1.1, 0.7, 4, 8));

// The collar: a strap round the foot of the head.
const STRAP = { top: 35.9, bottom: 39.8 };
const AROUND = span(0, Math.PI * 2, 72).slice(0, -1);
const strapRing = (y: number, out: number) =>
  AROUND.map((a) => {
    const r =
      (Math.abs(Math.cos(a) / (39.5 + out)) ** 12 + Math.abs(Math.sin(a) / (40.2 + out)) ** 12) **
      (-1 / 12);
    return vec(r * Math.cos(a), y, r * Math.sin(a));
  });
const strapRings = [
  strapRing(STRAP.top, 0),
  strapRing(STRAP.top + 0.5, 1),
  strapRing(STRAP.bottom - 0.5, 1),
  strapRing(STRAP.bottom, 0),
];
const strap = strapRings
  .slice(0, -1)
  .flatMap((ring, i) =>
    ring.map((p, k) => [
      p,
      ring[(k + 1) % ring.length],
      strapRings[i + 1][(k + 1) % ring.length],
      strapRings[i + 1][k],
    ]),
  );

// The bell hangs under the chin from a ring on the strap: a ball with a band
// round its middle and a slot cut across the bottom.
const BELL = vec(0, 46.6, -42.6);
const HOOP = vec(0, 41, -42.4);
const hoop = rotate(torus(HOOP, 1.9, 0.5, 14, 6), HOOP, Math.PI / 2);
const band = torus(BELL, 4.7, 0.45, 24, 6);
const slot = span(-0.38, 0.38, 8).map((a) =>
  vec(BELL.x, BELL.y + 4.5 * Math.cos(a * Math.PI), BELL.z + 4.5 * Math.sin(a * Math.PI)),
);
const slit = [
  ...tube(
    slot,
    slot.map(() => 0.5),
    6,
  ),
  ...ball(slot[0], 0.95, 1, 4, 8),
  ...ball(slot.at(-1)!, 0.95, 1, 4, 8),
];

// The tail leaves the back of the head low down, swings out to the left and
// climbs to a curl at its tip.
const TAIL_BASE = vec(-10, 30, 40);
const TAIL = [
  [TAIL_BASE, vec(-16, 44, 70), vec(-66, 42, 62), vec(-62, 6, 54)],
  [vec(-62, 6, 54), vec(-60, -18, 49), vec(-45, -24, 46), vec(-47, -9, 46)],
];
const tailLine = [
  ...span(0, 1, 16).map((u) => bezier(TAIL[0], u)),
  ...span(0, 1, 10)
    .slice(1)
    .map((u) => bezier(TAIL[1], u)),
];
const tail = [
  ...tube(
    tailLine,
    tailLine.map((_, i) => 3.7 - 1.1 * (i / (tailLine.length - 1)) ** 2),
    10,
  ),
  ...ball(TAIL_BASE, 3.7, 1, 4, 10),
  ...ball(tailLine.at(-1)!, 2.6, 1, 6, 10),
];

const { matte: MATTE, polished: POLISHED } = FINISH;
const ear = [
  { color: FUR, finish: MATTE, shapes: [...cup(0, 1), ...rim] },
  { color: "#f28cb1", finish: MATTE, shapes: cup(0.7, 0.9) },
  { color: "#cfc9de", finish: MATTE, shapes: tufts },
];

export default costume({
  parts: {
    earR: {},
    tail: { origin: [TAIL_BASE.x, TAIL_BASE.y, TAIL_BASE.z] },
  },
  pieces: [
    ...ear.map((piece) => ({ ...piece, part: "earR", smooth: true })),
    ...ear.map((piece) => ({
      ...piece,
      smooth: true,
      shapes: mirror(piece.shapes),
    })),
    { color: "#c9cfe4", smooth: true, shapes: pair(whiskers) },
    { color: "#1b1824", finish: MATTE, smooth: true, shapes: pair(pores) },
    { color: "#c8283e", finish: MATTE, smooth: true, shapes: strap },
    {
      color: "#f2c14a",
      finish: POLISHED,
      smooth: true,
      shapes: [...ball(BELL, 4.4, 1, 8, 16), ...band, ...hoop],
    },
    { color: "#2a1c08", finish: MATTE, smooth: true, shapes: slit },
    { part: "tail", color: FUR, finish: MATTE, smooth: true, shapes: tail },
  ],
});
