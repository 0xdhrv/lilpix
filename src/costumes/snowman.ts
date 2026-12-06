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
  tube,
  vec,
} from "../costume-shapes.ts";

// A snowman: a silk top hat with a curled brim, a ribbon and a sprig of holly,
// a ridged carrot nose, knuckly twig arms, and a striped knitted scarf under
// the chin with a fringed end hanging at the front.

const TAU = Math.PI * 2;
const TOP = vec(0, 0, 0);

/** A sleeve of quads through the rings at each `along`, `sides` points round each. */
function sleeve(along: number[], sides: number, at: (u: number, side: number) => Vec) {
  const faces: Vec[][] = [];
  for (let i = 0; i < along.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      faces.push([at(along[i], k), at(along[i], n), at(along[i + 1], n), at(along[i + 1], k)]);
    }
  }
  return faces;
}

// The brim, from the lining that drops into the head out to its rolled edge
// and back over the top.
const BRIM: [number, number][] = [
  [17, -33],
  [17, -40.3],
  [30, -40.3],
  [33.6, -41],
  [35.5, -42.7],
  [35.5, -44.2],
  [34.4, -44.8],
  [33, -43.8],
  [30, -42.6],
  [21.2, -42.3],
];
// The crown: waisted, flaring to its top edge.
const CROWN: [number, number][] = [
  [21.2, -42.3],
  [20.7, -48],
  [20.4, -57],
  [20.8, -66],
  [21.9, -72.5],
  [22.3, -74.2],
  [21.6, -75],
];
const LID: [number, number][] = [
  [21.6, -75],
  [18.5, -74.5],
  [0, -74.3],
];
const BAND: [number, number][] = [
  [21.3, -42.5],
  [22, -42.7],
  [21.5, -50.3],
  [20.8, -50.5],
];
const piping = (y: number, r: number): [number, number][] => [
  [r, y + 0.6],
  [r + 0.55, y],
  [r, y - 0.6],
];

/** A holly leaf from `base` along `dir`, creased down its midrib and spiked along both edges. */
function hollyLeaf(base: Vec, dir: Vec, side: Vec, length: number, width: number) {
  const lift = vec(
    dir.y * side.z - dir.z * side.y,
    dir.z * side.x - dir.x * side.z,
    dir.x * side.y - dir.y * side.x,
  );
  const at = (u: number, w: number, h = 0) =>
    vec(
      base.x + dir.x * u * length + side.x * w + lift.x * h,
      base.y + dir.y * u * length + side.y * w + lift.y * h,
      base.z + dir.z * u * length + side.z * w + lift.z * h,
    );
  // Along the edge: a spike, a scallop, a spike, and so on to the tip.
  const edge = [
    [0.04, 0.12],
    [0.2, 0.5],
    [0.32, 0.3],
    [0.5, 0.5],
    [0.64, 0.28],
    [0.8, 0.4],
    [0.9, 0.16],
  ];
  const rib = [at(0, 0, 0.5), at(0.5, 0, 1), at(1, 0, 0)];
  const half = (sign: number) => edge.map(([u, w]) => at(u, sign * w * width));
  return [
    [...rib, ...half(1).reverse()],
    [...[...rib].reverse(), ...half(-1)],
  ];
}

// A sprig of holly tucked in the band, front right.
const HOLLY = vec(12, -47, -18.8);
const holly = [
  ...hollyLeaf(HOLLY, vec(0.86, -0.36, -0.36), vec(0.3, 0.93, -0.2), 13, 6.5),
  ...hollyLeaf(HOLLY, vec(0.1, -0.92, -0.38), vec(0.99, 0.1, 0), 12, 6),
];
const berries = [vec(10.4, -46, -20.6), vec(13.6, -45.2, -20.4), vec(11.8, -43.4, -20.8)].flatMap(
  (c) => ball(c, 1.8, 1, 6, 10),
);

// The hat sits at a jaunty tilt, raised so its low side clears the head.
const hatAt = vec(0, -40, 0);
const tilt = (shapes: Vec[][]) =>
  rotate(
    shapes.map((face) => face.map((p) => vec(p.x, p.y - 3, p.z))),
    hatAt,
    0,
    0,
    0.1,
  );

// The carrot: a tapering root ringed with shallow ridges, a little bent.
const CARROT = [vec(0, 27, -40), vec(0.2, 27.2, -47), vec(0.8, 27.9, -54), vec(1.8, 29, -60)];
const carrot = span(0, 1, 16);
const girth = (u: number) => (0.5 + 3.3 * (1 - u) ** 0.8) * (1 + 0.07 * Math.sin(u * TAU * 6.5));

// The right arm: a twig from `ARM` with three fingers, swollen where they fork.
const ARM = vec(44, 12, 0);
const BOUGH = [ARM, vec(54, 6, 1), vec(63, -5, -1), vec(72, -17, 0)];
const TWIGS = [
  {
    curve: BOUGH,
    girth: [2.1, 0.8],
    steps: 12,
    sides: 8,
    knuckles: [0.34, 0.56, 0.8],
  },
  {
    curve: [bezier(BOUGH, 0.56), vec(60.5, -8, 0), vec(62, -14, 1), vec(60, -22, 1)],
    girth: [1.2, 0.55],
    steps: 6,
    sides: 6,
    knuckles: [0.5],
  },
  {
    curve: [bezier(BOUGH, 0.8), vec(71, -10, 0), vec(74, -9, -1), vec(77, -11, -1)],
    girth: [1, 0.5],
    steps: 5,
    sides: 6,
    knuckles: [],
  },
  {
    curve: [bezier(BOUGH, 0.34), vec(56, 7.5, -1), vec(58, 9.5, -2), vec(61, 10, -3)],
    girth: [1, 0.5],
    steps: 5,
    sides: 6,
    knuckles: [],
  },
];
const flip = (shapes: Vec[][], s: number) =>
  s > 0 ? shapes : shapes.map((face) => face.map((p) => vec(-p.x, p.y, p.z)));
const twig = (s: number) =>
  flip(
    TWIGS.flatMap(({ curve, girth: [thick, thin], steps, sides, knuckles }) => {
      const us = span(0, 1, steps);
      const knuckle = (u: number) =>
        knuckles.reduce((sum, at) => sum + 0.28 * Math.exp(-(((u - at) / 0.05) ** 2)), 1);
      return tube(
        us.map((u) => bezier(curve, u)),
        us.map((u) => (thick + (thin - thick) * u) * knuckle(u)),
        sides,
      );
    }),
    s,
  );
// Each twig ends in pale, freshly snapped wood.
const snapped = (s: number) =>
  flip(
    TWIGS.flatMap(({ curve, girth: [, thin] }) => ball(bezier(curve, 1), thin * 1.08, 1, 3, 6)),
    s,
  );

// The scarf wraps the underside of the head, squared off like it, and ribbed
// along its length like knitting.
const SCARF = {
  x: 37,
  z: 38,
  y: 44.8,
  tall: 5,
  thick: 3.6,
  around: 56,
  sides: 16,
};
const hug = (a: number) =>
  (Math.abs(Math.cos(a) / SCARF.x) ** 6 + Math.abs(Math.sin(a) / SCARF.z) ** 6) ** (-1 / 6);
const rib = (side: number, sides: number, ribs: number) =>
  1 + 0.09 * Math.cos((side / sides) * TAU * ribs);
const wrap = (from: number, to: number) =>
  sleeve(
    span(from, to, to - from).map((i) => (i / SCARF.around) * TAU),
    SCARF.sides,
    (a, k) => {
      const b = (k / SCARF.sides) * TAU;
      const r = hug(a) + SCARF.thick * rib(k, SCARF.sides, 8) * Math.cos(b);
      return vec(
        r * Math.cos(a),
        SCARF.y + SCARF.tall * rib(k, SCARF.sides, 8) * Math.sin(b),
        r * Math.sin(a),
      );
    },
  );
// Seven stitches to a stripe: five red, two cream.
const STRIPES = span(0, SCARF.around - 7, SCARF.around / 7 - 1);

// The end hangs from a knot at the front, a little to the left, and swings on it.
const KNOT = vec(-20, 45.5, -41.6);
const [END_SIDES, DROP] = [12, 24];
const onEnd = (v: number, k: number) => {
  const c = (k / END_SIDES) * TAU;
  const wide = (4.6 + 1.2 * v) * rib(k, END_SIDES, 6);
  return vec(
    KNOT.x - 2.5 * v + 1.2 * Math.sin(v * 4) + wide * Math.cos(c),
    KNOT.y + DROP * v,
    KNOT.z - 1.2 * Math.sin(Math.PI * v) + 1.5 * Math.sin(c),
  );
};
const end = (from: number, to: number) =>
  sleeve(span(from, to, Math.round((to - from) * 14)), END_SIDES, onEnd);
const endCap = [Array.from({ length: END_SIDES }, (_, k) => onEnd(1, k))];
const hem = vec(KNOT.x - 2.5 + 1.2 * Math.sin(4), KNOT.y + DROP, KNOT.z);
const fringe = span(-4.6, 4.6, 5).flatMap((x, i) =>
  tube(
    [
      vec(hem.x + x, hem.y - 0.5, hem.z),
      vec(hem.x + 1.1 * x, hem.y + 3, hem.z - 0.4),
      vec(hem.x + 1.15 * x + (i % 2 ? 0.5 : -0.5), hem.y + 5.5, hem.z),
    ],
    [0.75, 0.7, 0.55],
    5,
  ),
);

const [RED, CREAM] = ["#b8222b", "#f3ead8"];
const { gloss: GLOSS, matte: MATTE } = FINISH;

export default costume({
  parts: {
    hat: { origin: [0, -40, 0] },
    armL: { origin: [-ARM.x, ARM.y, ARM.z] },
    armR: { origin: [ARM.x, ARM.y, ARM.z] },
    scarf: { origin: [KNOT.x, KNOT.y, KNOT.z] },
    snow: {},
  },
  pieces: [
    {
      part: "hat",
      color: "#1b1b20",
      finish: GLOSS,
      smooth: true,
      shapes: tilt(lathe(BRIM, TOP, 32)),
    },
    {
      part: "hat",
      color: "#1b1b20",
      finish: GLOSS,
      smooth: true,
      shapes: tilt(lathe(CROWN, TOP, 32)),
    },
    {
      part: "hat",
      color: "#232329",
      finish: GLOSS,
      smooth: true,
      shapes: tilt(lathe(LID, TOP, 32)),
    },
    {
      part: "hat",
      color: RED,
      smooth: true,
      shapes: tilt(lathe(BAND, TOP, 32)),
    },
    {
      part: "hat",
      color: "#8a151d",
      smooth: true,
      shapes: tilt([...lathe(piping(-43, 22), TOP, 32), ...lathe(piping(-50.2, 21.5), TOP, 32)]),
    },
    { part: "hat", color: "#2f8f4a", shapes: tilt(holly) },
    {
      part: "hat",
      color: "#d42a2a",
      finish: GLOSS,
      smooth: true,
      shapes: tilt(berries),
    },
    {
      color: "#f07a24",
      smooth: true,
      shapes: [
        ...tube(
          carrot.map((u) => bezier(CARROT, u)),
          carrot.map(girth),
          12,
        ),
        ...ball(bezier(CARROT, 1), girth(1), 1, 4, 12),
      ],
    },
    {
      part: "armL",
      color: "#5b3a22",
      finish: MATTE,
      smooth: true,
      shapes: twig(-1),
    },
    {
      part: "armR",
      color: "#5b3a22",
      finish: MATTE,
      smooth: true,
      shapes: twig(1),
    },
    {
      part: "armL",
      color: "#d6b98a",
      finish: MATTE,
      smooth: true,
      shapes: snapped(-1),
    },
    {
      part: "armR",
      color: "#d6b98a",
      finish: MATTE,
      smooth: true,
      shapes: snapped(1),
    },
    {
      color: RED,
      finish: MATTE,
      smooth: true,
      shapes: STRIPES.flatMap((i) => wrap(i, i + 5)),
    },
    {
      color: CREAM,
      finish: MATTE,
      smooth: true,
      shapes: STRIPES.flatMap((i) => wrap(i + 5, i + 7)),
    },
    {
      part: "scarf",
      color: RED,
      finish: MATTE,
      smooth: true,
      shapes: [
        ...blob(KNOT, 6.4, 4.6, 3.4, 6, 12),
        ...end(0, 0.5),
        ...end(0.64, 0.78),
        ...end(0.92, 1),
        ...endCap,
      ],
    },
    {
      part: "scarf",
      color: CREAM,
      finish: MATTE,
      smooth: true,
      shapes: [...end(0.5, 0.64), ...end(0.78, 0.92), ...fringe],
    },
    // Filled in by the falling-snow motion (see costume-motion.ts).
    { part: "snow", color: "#f4f8ff", shapes: [] },
  ],
});
