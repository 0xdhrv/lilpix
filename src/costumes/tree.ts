import type { Vec } from "../costume-rig.ts";
import { ball, costume, FINISH, lathe, span, tube, vec } from "../costume-shapes.ts";

// A Christmas tree standing on the head: four tiers of boughs that flare out
// to upturned tips, a gold garland swagged round each tier with fairy lights
// in its dips, glass and metal baubles hanging from the tips, and a lit star
// in a gold frame on top. Modeled round, so every part maps with one scale.

const TAU = Math.PI * 2;
const FOOT: [number, number, number] = [0, -40, 0];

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

// Each tier tucks under the one above, its boughs a half step round from it.
const TIERS = [
  { r: 30, base: -45, apex: -62.5, lobes: 12 },
  { r: 24.4, base: -54, apex: -70, lobes: 10 },
  { r: 18.8, base: -62.5, apex: -77, lobes: 8 },
  { r: 13, base: -70, apex: -83.5, lobes: 6 },
];
type Tier = (typeof TIERS)[number];
const SIDES = 4;

const phase = (t: Tier) => (TIERS.indexOf(t) % 2) * Math.PI;
/** 1 along a bough's tip, -1 in the gap between two. */
const bough = (t: Tier, a: number) => Math.cos(t.lobes * a + phase(t));
/** Where round the tree a tier's `n`th tip points. */
const tipAngle = (t: Tier, n: number) => (n * TAU - phase(t)) / t.lobes;

/** A point on a tier's skirt: `v` from its apex out to the tips, `a` round the tree. */
function onTier(t: Tier, v: number, a: number) {
  const tip = bough(t, a);
  const reach = t.r * v * (1 - 0.13 * v * v * (1 - tip));
  // Steep under the tier above, flaring flat, the tips turned up a little.
  const drop = (t.base - t.apex) * v ** 0.67 - 1.4 * v ** 4 * tip;
  return vec(reach * Math.cos(a), t.apex + drop, reach * Math.sin(a));
}

const skirt = (t: Tier, rows: number[]) =>
  sleeve(rows, t.lobes * SIDES, (v, k) => onTier(t, v, (k / (t.lobes * SIDES)) * TAU));
// The underside, from the tips in to the trunk.
const under = (t: Tier) =>
  sleeve([1, 0], t.lobes * SIDES, (v, k) => {
    const a = (k / (t.lobes * SIDES)) * TAU;
    return v
      ? onTier(t, 1, a)
      : vec(0.45 * t.r * Math.cos(a), t.base + 2, 0.45 * t.r * Math.sin(a));
  });

const INNER = [0.04, 0.25, 0.45, 0.65, 0.82];
const TIPS = [0.82, 0.92, 1];

// The lower three tiers are dressed: a garland swagged from tip to tip, a
// bauble under every other tip and a fairy light in every other dip.
const DRESSED = TIERS.slice(0, 3);

/** A point on a tier's garland, `n` tips round: pinned at each tip, sagging between. */
function onGarland(t: Tier, n: number, out = 0.7) {
  const edge = onTier(t, 1, tipAngle(t, n));
  const [r, sag] = [Math.hypot(edge.x, edge.z), Math.sin(n * Math.PI) ** 2];
  const k = (r + out) / r;
  return vec(edge.x * k, edge.y + 0.5 + 2.4 * sag, edge.z * k);
}
const garland = DRESSED.flatMap((t) => {
  const path = span(0, t.lobes, t.lobes * 4).map((n) => onGarland(t, n));
  return tube(
    path,
    path.map(() => 0.6),
    4,
  );
});

// Each color of light glows in turn (costume-motion.ts).
const LIGHTS = ["glowA", "glowB", "glowC", "glowD"];
const COLORS = ["#ff3b3b", "#ffc93c", "#4fa8ff", "#f2f4ff"];
const lights = DRESSED.flatMap((t, row) =>
  Array.from({ length: t.lobes / 2 }, (_, k) =>
    ball(onGarland(t, 2 * k + (row === 2 ? 0.5 : 1.5), 1.6), 1.7, 1, 5, 8),
  ),
);

const BAUBLES = DRESSED.flatMap((t, row) =>
  Array.from({ length: t.lobes / 2 }, (_, k) => {
    const tip = onTier(t, 1, tipAngle(t, 2 * k + (row === 2 ? 1 : 0)));
    return vec(0.97 * tip.x, tip.y + 3.7, 0.97 * tip.z);
  }),
);
const BAUBLE_R = 2.5;
const baubles = (n: number) =>
  BAUBLES.filter((_, k) => k % 4 === n).flatMap((c) => ball(c, BAUBLE_R, 1, 5, 9));
const caps = BAUBLES.flatMap((c) =>
  lathe(
    [
      [0, -BAUBLE_R - 1.3],
      [0.9, -BAUBLE_R - 1.1],
      [0.9, -BAUBLE_R + 0.3],
    ],
    c,
    6,
  ),
);

// The star: a lit, faceted face in a gold frame, standing on a gold spike.
const STAR = vec(0, -90.5, 0);
const RIM = Array.from({ length: 10 }, (_, k) => {
  const a = (k / 10) * TAU - Math.PI / 2;
  const r = k % 2 ? 3.4 : 7.8;
  return vec(STAR.x + r * Math.cos(a), STAR.y + r * Math.sin(a), STAR.z);
});
const face = (z: number) =>
  RIM.map((p, k) => [vec(STAR.x, STAR.y, STAR.z + z), p, RIM[(k + 1) % RIM.length]]);
const frame = tube([...RIM, RIM[0], RIM[1]], RIM.map(() => 0.6).concat(0.6, 0.6), 5);

const { gloss: GLOSS, polished: POLISHED, matte: MATTE } = FINISH;
const part = { origin: FOOT, uniform: true };

export default costume({
  parts: {
    tree: part,
    star: { origin: [STAR.x, STAR.y, STAR.z], uniform: true },
    glowStar: { origin: [STAR.x, STAR.y, STAR.z], uniform: true },
    ...Object.fromEntries(LIGHTS.map((name) => [name, part])),
  },
  pieces: [
    {
      part: "tree",
      color: "#5b3a22",
      finish: MATTE,
      smooth: true,
      shapes: tube([vec(0, -39.5, 0), vec(0, -47, 0)], [4.6, 4.2], 10),
    },
    ...[0, 1].map((odd) => ({
      part: "tree",
      color: odd ? "#2c7a45" : "#236a3b",
      finish: MATTE,
      smooth: true,
      shapes: TIERS.filter((_, i) => i % 2 === odd).flatMap((t) => skirt(t, INNER)),
    })),
    {
      part: "tree",
      color: "#4b9a58",
      finish: MATTE,
      smooth: true,
      shapes: TIERS.flatMap((t) => skirt(t, TIPS)),
    },
    {
      part: "tree",
      color: "#184a2b",
      finish: MATTE,
      smooth: true,
      shapes: TIERS.flatMap(under),
    },
    {
      part: "tree",
      color: "#e9b93c",
      finish: POLISHED,
      smooth: true,
      shapes: [
        ...garland,
        ...caps,
        // The spike the star stands on.
        ...lathe(
          [
            [1.9, -82],
            [1.1, -84.5],
            [0.9, -87.5],
          ],
          vec(0, 0, 0),
          8,
        ),
      ],
    },
    ...LIGHTS.map((name, n) => ({
      part: name,
      color: COLORS[n],
      smooth: true,
      shapes: lights.filter((_, k) => k % LIGHTS.length === n).flat(),
    })),
    {
      part: "tree",
      color: "#d22a30",
      finish: GLOSS,
      smooth: true,
      shapes: baubles(0),
    },
    {
      part: "tree",
      color: "#e9b93c",
      finish: POLISHED,
      smooth: true,
      shapes: baubles(1),
    },
    {
      part: "tree",
      color: "#2f6fd0",
      finish: GLOSS,
      smooth: true,
      shapes: baubles(2),
    },
    {
      part: "tree",
      color: "#dfe3ea",
      finish: POLISHED,
      smooth: true,
      shapes: baubles(3),
    },
    {
      part: "glowStar",
      color: "#ffd24a",
      shapes: [...face(-2.2), ...face(2.2)],
    },
    {
      part: "star",
      color: "#e9b93c",
      finish: POLISHED,
      smooth: true,
      shapes: frame,
    },
  ],
});
