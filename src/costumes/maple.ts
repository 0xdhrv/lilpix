import type { Vec } from "../costume-rig.ts";
import {
  ball,
  costume,
  FINISH,
  lathe,
  mapleLeaf,
  rotate,
  span,
  tube,
  vec,
} from "../costume-shapes.ts";

// An autumn crown: a wreath of two twined twigs round the top of the head,
// maple leaves standing out of it, each creased down its midrib and veined,
// with acorns and berries tucked between them. More leaves drift down past
// the head (costume-motion.ts).

const TAU = Math.PI * 2;
const COLORS = ["#d2452b", "#ea8a26", "#e9b73a", "#9c4a23"];

// The wreath: two twigs that weave over and under each other.
const WREATH = { radius: 31, y: -41.8, twists: 9, girth: 1.4 };
const onWreath = (a: number, phase = 0, out = 0) => {
  const weave = a * WREATH.twists + phase;
  const r = WREATH.radius + out + 1.3 * Math.cos(weave);
  return vec(r * Math.cos(a), WREATH.y + 1.1 * Math.sin(weave), r * Math.sin(a));
};
const twig = (phase: number) => {
  const path = span(0, TAU, 54).map((a) => onWreath(a, phase));
  return tube(
    path,
    path.map((_, i) => WREATH.girth * (1 + 0.12 * Math.sin(i * 1.7 + phase))),
    5,
  );
};

// The outline of a maple leaf two units tall, as [across, up]: the right half
// runs from the stem's notch to the tip, the left half back down again.
const OUTLINE = mapleLeaf(vec(0, 0, 0), vec(0, 1, 0), vec(1, 0, 0), 2)[0].map(
  (p): [number, number] => [p.x, p.y],
);
const TIP = 10;
// Veins, in the same units: the midrib, and three to the lobes on the right.
const MIDRIB: [number, number][] = [
  [0, 0.05],
  [0, 1.1],
  [0, 1.98],
];
const VEINS: [number, number][][] = [
  [
    [0, 0.4],
    [0.36, 0.42],
    [0.7, 0.42],
  ],
  [
    [0, 0.5],
    [0.5, 0.85],
    [0.96, 1.16],
  ],
  [
    [0, 1],
    [0.2, 1.3],
    [0.4, 1.54],
  ],
];

const cross = (a: Vec, b: Vec) =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);

/**
 * A maple leaf from `base`, `size` long along `up` and lying across `across`:
 * creased along its midrib by `fold`, its tip bent back by `curl`.
 */
function leaf(base: Vec, up: Vec, across: Vec, size: number, fold: number, curl: number) {
  const k = size / 2;
  const face = cross(up, across);
  const at = ([u, v]: [number, number]) => {
    const lift = fold * Math.abs(u) - curl * v * v;
    return vec(
      base.x + (across.x * u + up.x * v + face.x * lift) * k,
      base.y + (across.y * u + up.y * v + face.y * lift) * k,
      base.z + (across.z * u + up.z * v + face.z * lift) * k,
    );
  };
  const vein = (path: [number, number][], girth: number) =>
    tube(path.map(at), [girth, 0.7 * girth, 0.35 * girth], 3);
  return {
    blade: [OUTLINE.slice(0, TIP + 1).map(at), [...OUTLINE.slice(TIP), OUTLINE[0]].map(at)],
    veins: [
      ...vein(MIDRIB, 0.5),
      ...VEINS.flatMap((path) => [
        ...vein(path, 0.32),
        ...vein(
          path.map(([u, v]): [number, number] => [-u, v]),
          0.32,
        ),
      ]),
    ],
  };
}

/** A leaf growing out of the wreath at `a`, leaning out by `lean` and turned on its stem by `twist`. */
function sprout(a: number, lean: number, twist: number, size: number, out: number, color: number) {
  const [c, s] = [Math.cos(a), Math.sin(a)];
  const l = Math.hypot(lean, 1);
  const up = vec((c * lean) / l, -1 / l, (s * lean) / l);
  const flat = vec(-s, 0, c);
  const face = cross(up, flat);
  const across = vec(
    flat.x * Math.cos(twist) + face.x * Math.sin(twist),
    flat.y * Math.cos(twist) + face.y * Math.sin(twist),
    flat.z * Math.cos(twist) + face.z * Math.sin(twist),
  );
  const root = vec((WREATH.radius + out) * c, WREATH.y, (WREATH.radius + out) * s);
  const base = vec(root.x + up.x * 3.4, root.y + up.y * 3.4, root.z + up.z * 3.4);
  // The blade starts at the notch, a tenth of the leaf up from its base.
  const notch = vec(
    base.x + up.x * 0.1 * size,
    base.y + up.y * 0.1 * size,
    base.z + up.z * 0.1 * size,
  );
  return {
    color,
    ...leaf(base, up, across, size, 0.22 + 0.1 * Math.sin(7 * a), 0.07 + 0.04 * Math.cos(5 * a)),
    stem: tube([root, notch], [0.6, 0.45], 4),
  };
}

// A ring of big leaves leaning out, and smaller ones standing up inside it.
const OUTER = 10;
const INNER = 6;
const crown = [
  ...Array.from({ length: OUTER }, (_, k) =>
    sprout(
      (k / OUTER) * TAU + 0.2,
      0.55 + 0.25 * (k % 2) + 0.1 * Math.sin(3 * k),
      0.35 * Math.sin(2.3 * k + 1),
      24 - 3 * (k % 3),
      1,
      k % COLORS.length,
    ),
  ),
  ...Array.from({ length: INNER }, (_, k) =>
    sprout(
      ((k + 0.5) / INNER) * TAU + 0.5,
      0.15 + 0.12 * (k % 2),
      0.5 * Math.sin(1.7 * k + 2),
      16 + 2 * (k % 2),
      -1.5,
      (k + 2) % COLORS.length,
    ),
  ),
];

/** An acorn about `c`, cap up, then tipped over by `pitch` and `roll`. */
function acorn(c: Vec, pitch: number, roll: number) {
  const turn = (shapes: Vec[][]) => rotate(shapes, c, pitch, 0, roll);
  return {
    nut: turn(
      lathe(
        [
          [3.1, -1.4],
          [3.5, 0.5],
          [3, 2.7],
          [1.6, 4.3],
          [0, 5],
        ],
        c,
        12,
      ),
    ),
    cap: turn([
      ...lathe(
        [
          [3.4, -0.5],
          [4.1, -1.4],
          [3.8, -2.9],
          [2.3, -4.1],
          [0, -4.5],
        ],
        c,
        12,
      ),
      ...tube([vec(c.x, c.y - 4.2, c.z), vec(c.x + 0.5, c.y - 6.2, c.z)], [0.7, 0.5], 5),
    ]),
  };
}
const acorns = [
  acorn(onWreath(-1.05, 0, 3.4), -0.5, 1.2),
  acorn(onWreath(-2.35, 0, 3.4), -0.6, -1.1),
  acorn(onWreath(1.5, 0, 3.4), 0.9, 0.4),
];

// Sprays of three berries.
const berries = [-0.35, -1.7, -2.95, 2.3].flatMap((a) =>
  [
    [0, 0, 0],
    [0.09, -1.6, 0.6],
    [-0.08, -0.9, -0.8],
  ].flatMap(([da, dy, out]) => {
    const p = onWreath(a + da, 0, 2.4 + out);
    return ball(vec(p.x, p.y - 1 + dy, p.z), 1.7, 1, 5, 8);
  }),
);

const { gloss: GLOSS, matte: MATTE } = FINISH;

export default costume({
  parts: { crown: { origin: [0, -40, 0] }, fallA: {}, fallB: {}, fallC: {} },
  pieces: [
    { part: "crown", color: "#6b3a1c", finish: MATTE, smooth: true, shapes: twig(0) },
    { part: "crown", color: "#8a5632", finish: MATTE, smooth: true, shapes: twig(Math.PI) },
    ...COLORS.map((color, n) => ({
      part: "crown",
      color,
      shapes: crown.filter((c) => c.color === n).flatMap((c) => c.blade),
    })),
    { part: "crown", color: "#f4d9a2", finish: MATTE, shapes: crown.flatMap((c) => c.veins) },
    { part: "crown", color: "#6b3a1c", finish: MATTE, shapes: crown.flatMap((c) => c.stem) },
    {
      part: "crown",
      color: "#b97a3a",
      finish: GLOSS,
      smooth: true,
      shapes: acorns.flatMap((a) => a.nut),
    },
    {
      part: "crown",
      color: "#6f4a2a",
      finish: MATTE,
      smooth: true,
      shapes: acorns.flatMap((a) => a.cap),
    },
    { part: "crown", color: "#b3202a", finish: GLOSS, smooth: true, shapes: berries },
    // Filled in by the falling-leaves motion (see costume-motion.ts).
    { part: "fallA", color: COLORS[0], shapes: [] },
    { part: "fallB", color: COLORS[1], shapes: [] },
    { part: "fallC", color: COLORS[2], shapes: [] },
  ],
});
