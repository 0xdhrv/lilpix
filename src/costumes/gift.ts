import type { Vec } from "../costume-rig.ts";
import {
  bezier,
  blob,
  costume,
  FINISH,
  mirror,
  rotate,
  span,
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// A wrapped gift: satin ribbon round the head with a woven edge, a four-loop
// bow on top with notched tails, and a card tag on a string over the front.

/** An axis-aligned box between two corners. */
function box(a: Vec, b: Vec): Vec[][] {
  const p = (i: number, j: number, k: number) => vec(i ? b.x : a.x, j ? b.y : a.y, k ? b.z : a.z);
  return [
    [p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)],
    [p(0, 0, 1), p(0, 1, 1), p(1, 1, 1), p(1, 0, 1)],
    [p(0, 0, 0), p(0, 1, 0), p(0, 1, 1), p(0, 0, 1)],
    [p(1, 0, 0), p(1, 0, 1), p(1, 1, 1), p(1, 1, 0)],
    [p(0, 0, 0), p(0, 0, 1), p(1, 0, 1), p(1, 0, 0)],
    [p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)],
  ];
}

// Ribbon wraps the head both ways, over the top, down the back and both
// sides, but leaves the face clear. The ears stick out to ±44 from y -35.4.
// Each run is [x, y] to [x, y], the ribbon's width lying across z...
const W = 5;
const ACROSS_Z: [number, number, number, number][] = [
  [-40.6, -41.3, 40.6, -40],
  [39, -41.3, 44.2, -35.4],
  [-44.2, -41.3, -39, -35.4],
  [44, -35.4, 45.3, 38],
  [-45.3, -35.4, -44, 38],
];
// ...or [y, z] to [y, z], its width across x.
const ACROSS_X: [number, number, number, number][] = [
  [-41.3, -40.6, -40, 40.6],
  [-41.3, 40, 38, 41.3],
];
const ribbon = [
  ...ACROSS_Z.flatMap(([x0, y0, x1, y1]) => box(vec(x0, y0, -W), vec(x1, y1, W))),
  ...ACROSS_X.flatMap(([y0, z0, y1, z1]) => box(vec(-W, y0, z0), vec(W, y1, z1))),
];
// The woven edge: a narrow strip along both sides of every run, a little proud of it.
const [EDGE, PROUD] = [1, 0.3];
const selvage = [-1, 1].flatMap((s) => [
  ...ACROSS_Z.flatMap(([x0, y0, x1, y1]) =>
    box(vec(x0 - PROUD, y0 - PROUD, s * (W - EDGE)), vec(x1 + PROUD, y1 + PROUD, s * (W + 0.1))),
  ),
  ...ACROSS_X.flatMap(([y0, z0, y1, z1]) =>
    box(vec(s * (W - EDGE), y0 - PROUD, z0 - PROUD), vec(s * (W + 0.1), y1 + PROUD, z1 + PROUD)),
  ),
]);

const KNOT = vec(0, -45, 0);
const from = (dx: number, dy: number) => vec(KNOT.x + dx, KNOT.y + dy, KNOT.z);

/**
 * A loop of ribbon: a band following the curve out from the knot and back,
 * `reach` wide at its fullest, pinched at the knot and puffed across its width.
 */
function loop(curve: Vec[], z: number, reach: number) {
  const [ALONG, ACROSS] = [22, 4];
  const at = (i: number, j: number) => {
    const s = i / ALONG;
    const p = bezier(curve, s);
    const [a, b] = [bezier(curve, Math.max(0, s - 0.01)), bezier(curve, Math.min(1, s + 0.01))];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    const w = (j / ACROSS) * 2 - 1;
    const full = Math.sin(Math.PI * s);
    const puff = 1.2 * (1 - w * w) * full;
    return vec(
      p.x - ((b.y - a.y) / l) * puff,
      p.y + ((b.x - a.x) / l) * puff,
      z + w * reach * (0.35 + 0.65 * full ** 0.6),
    );
  };
  const faces: Vec[][] = [];
  for (let i = 0; i < ALONG; i++) {
    for (let j = 0; j < ACROSS; j++) {
      faces.push([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
    }
  }
  return faces;
}
// The left of a pair, wound the same way round as the right.
const twin = (shapes: Vec[][]) => mirror(shapes).map((face) => [...face].reverse());

/** Twist shapes about the line from the knot along [dx, dy], to show a loop's face. */
function twist(shapes: Vec[][], dx: number, dy: number, angle: number) {
  const [kx, ky] = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return shapes.map((face) =>
    face.map((p) => {
      const [x, y, z] = [p.x - KNOT.x, p.y - KNOT.y, p.z - KNOT.z];
      const along = (kx * x + ky * y) * (1 - c);
      return vec(
        KNOT.x + x * c + ky * z * s + kx * along,
        KNOT.y + y * c - kx * z * s + ky * along,
        KNOT.z + z * c + (kx * y - ky * x) * s,
      );
    }),
  );
}

// Two wide loops tipped toward the viewer, two smaller ones standing up
// behind them and tipped away.
const wide = twist(loop([KNOT, from(40, 10), from(24, -38), KNOT], -1, 6.4), 25, -10, 0.6);
const tall = twist(loop([KNOT, from(25, -10), from(4, -36), KNOT], 1.5, 4.8), 10, -30, -0.55);

/** A tail: ribbon arching out of the knot to lie on the lid, cut to a V at its end. */
function tail(s: number) {
  const path = [
    vec(1.5 * s, -43.5, -2),
    vec(6 * s, -49, -10),
    vec(12 * s, -45, -20),
    vec(15 * s, -41.9, -29),
  ];
  // Across the ribbon: level, square to the way it runs.
  const [ax, az] = [0.89, 0.46 * s];
  const half = 3.3;
  const at = (u: number, w: number) => {
    const p = bezier(path, u);
    return vec(p.x + ax * w * half, p.y - 0.5 * (1 - w * w), p.z + az * w * half);
  };
  const us = span(0, 0.86, 12);
  const faces: Vec[][] = [];
  for (let i = 0; i < 12; i++) {
    for (const w of [-1, 0]) {
      faces.push([at(us[i], w), at(us[i], w + 1), at(us[i + 1], w + 1), at(us[i + 1], w)]);
    }
  }
  faces.push([at(0.86, -1), at(0.86, 0), at(1, -1)], [at(0.86, 0), at(0.86, 1), at(1, 1)]);
  return faces;
}

// The tag hangs by its eyelet against the front, clear of the screen.
const HOLE = vec(22, -36.5, -41.3);
const tagAt = (x: number, y: number, z = 0) => vec(HOLE.x + x, HOLE.y + y, HOLE.z + z);
const CARD: [number, number][] = [
  [-2.6, -2.6],
  [2.6, -2.6],
  [5.6, 0.8],
  [5.6, 13.6],
  [-5.6, 13.6],
  [-5.6, 0.8],
];
const card = [
  CARD.map(([x, y]) => tagAt(x, y, -0.3)),
  CARD.map(([x, y]) => tagAt(x, y, 0.3)),
  ...CARD.map(([x, y], i) => {
    const [nx, ny] = CARD[(i + 1) % CARD.length];
    return [tagAt(x, y, -0.3), tagAt(nx, ny, -0.3), tagAt(nx, ny, 0.3), tagAt(x, y, 0.3)];
  }),
];
// A heart, and two ruled lines for a name.
const heart = [
  span(0, Math.PI * 2, 20)
    .slice(1)
    .map((a) =>
      tagAt(
        0.115 * 16 * Math.sin(a) ** 3,
        4.6 -
          0.115 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
        -0.55,
      ),
    ),
];
const lines = [8.6, 11].map((y) => [
  tagAt(-3.6, y, -0.55),
  tagAt(3.6, y, -0.55),
  tagAt(3.6, y + 0.6, -0.55),
  tagAt(-3.6, y + 0.6, -0.55),
]);
const hang = (shapes: Vec[][]) => rotate(shapes, HOLE, 0, 0, 0.14);
const string = [
  vec(2, -44.5, -3),
  vec(9, -44, -20),
  vec(17, -42.6, -37),
  vec(20.5, -41, -41.6),
  HOLE,
];

const [GOLD, PALE, DEEP] = ["#f0c24b", "#f8dc86", "#c2902a"];
const { gloss: GLOSS, polished: POLISHED, matte: MATTE } = FINISH;

export default costume({
  parts: {
    bow: { origin: [KNOT.x, -41.3, KNOT.z], uniform: true },
    tag: { origin: [HOLE.x, HOLE.y, HOLE.z] },
  },
  pieces: [
    { color: GOLD, shapes: ribbon },
    { color: PALE, shapes: selvage },
    {
      part: "bow",
      color: GOLD,
      back: DEEP,
      finish: GLOSS,
      smooth: true,
      shapes: [...wide, ...twin(wide), ...tall, ...twin(tall)],
    },
    {
      part: "bow",
      color: "#e2ad32",
      finish: GLOSS,
      smooth: true,
      shapes: [...tail(1), ...twin(tail(1))],
    },
    {
      part: "bow",
      color: PALE,
      finish: GLOSS,
      smooth: true,
      shapes: blob(KNOT, 5, 4.6, 5.6, 8, 12),
    },
    {
      color: "#c8343a",
      finish: MATTE,
      smooth: true,
      shapes: tube(
        string,
        string.map(() => 0.4),
        5,
      ),
    },
    { part: "tag", color: "#f6ecd6", finish: MATTE, shapes: hang(card) },
    { part: "tag", color: "#c8343a", finish: MATTE, shapes: hang(heart) },
    { part: "tag", color: "#a2957c", finish: MATTE, shapes: hang(lines) },
    {
      part: "tag",
      color: PALE,
      finish: POLISHED,
      smooth: true,
      shapes: rotate(torus(HOLE, 1.2, 0.55, 12, 6), HOLE, Math.PI / 2),
    },
  ],
});
