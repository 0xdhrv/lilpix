import type { Vec } from "../costume-rig.ts";
import { ball, bezier, costume, FINISH, vec } from "../costume-shapes.ts";

// A Santa hat: a felt cone that creases where it flops over, a roll of fluffy
// fur round the brow, a tufted pompom, and a sprig of holly tucked in the fur.

const TAU = Math.PI * 2;

// Squared off like the head, so the fur covers its corners.
const squircle = (a: number) => (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** -0.25;

/** A closed sleeve of quads through `rows + 1` rings of `sides` points. */
function sleeve(rows: number, sides: number, at: (row: number, side: number) => Vec) {
  const faces: Vec[][] = [];
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      faces.push([at(i, k), at(i, n), at(i + 1, n), at(i + 1, k)]);
    }
  }
  return faces;
}

// The hat rises from the fur, then flops over to the right and back.
const TIP = vec(35, -75, 10);
const SPINE = [vec(0, -42, 0), vec(0, -74, 0), vec(14, -92, 6), TIP];
const [STEPS, SIDES] = [40, 20];
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * The felt's radius at `s` along the spine, `a` round it (0 is the inside of
 * the bend): square at the brow, round above, creased where it folds over.
 */
function felt(s: number, a: number) {
  const girth = 2 + 34 * (1 - s) ** 1.15;
  const square = 1 + (squircle(a) - 1) * (1 - ease(s / 0.22));
  const inside = Math.max(0, Math.cos(a)) ** 1.5;
  const fold = ease((s - 0.3) / 0.12) * ease((0.9 - s) / 0.15);
  const crease = 0.2 * fold * inside * (0.5 + 0.5 * Math.sin(s * TAU * 6));
  const slack = 0.025 * Math.sin(3 * a + 9 * s) * ease(s / 0.2);
  return girth * square * (1 - crease + slack);
}

const hat = sleeve(STEPS, SIDES, (i, k) => {
  const s = i / STEPS;
  const p = bezier(SPINE, s);
  const [a, b] = [bezier(SPINE, Math.max(0, s - 0.01)), bezier(SPINE, Math.min(1, s + 0.01))];
  // The spine stays near the x-y plane, so `across` never degenerates.
  const t = vec(b.x - a.x, b.y - a.y, b.z - a.z);
  const l = Math.hypot(t.x, t.y, t.z);
  const flat = Math.hypot(t.x, t.y);
  const across = vec(-t.y / flat, t.x / flat, 0);
  const out = vec(
    (t.y * across.z - t.z * across.y) / l,
    (t.z * across.x - t.x * across.z) / l,
    (t.x * across.y - t.y * across.x) / l,
  );
  const angle = (k / SIDES) * TAU;
  const [c, d] = [felt(s, angle) * Math.cos(angle), felt(s, angle) * Math.sin(angle)];
  return vec(p.x + across.x * c + out.x * d, p.y + across.y * c + out.y * d, p.z + out.z * d);
});

// Tufts: how far the fur stands out at `a` round the head and `b` round the roll.
const tuft = (a: number, b: number) =>
  0.5 * Math.sin(7 * a + 2 * Math.sin(3 * b)) * Math.sin(5 * b + 1.3) +
  0.3 * Math.sin(13 * a + 4 * b) +
  0.2 * Math.sin(17 * a - 3 * b + 0.7);

// The fur: a fat roll round the top of the head, lumpy all over.
const FUR = { radius: 40, y: -42, thick: 6.6, around: 72, sides: 12 };
const fur = sleeve(FUR.around, FUR.sides, (i, k) => {
  const a = ((i % FUR.around) / FUR.around) * TAU;
  const b = (k / FUR.sides) * TAU;
  const thick = FUR.thick * (1 + 0.16 * tuft(a, b));
  const r = FUR.radius * squircle(a) + thick * Math.cos(b);
  return vec(r * Math.cos(a), FUR.y - thick * Math.sin(b), r * Math.sin(a));
});

// The pompom: a ball of the same fur.
const pompom = ball(TIP, 7.4, 1, 10, 14).map((face) =>
  face.map((p) => {
    const [dx, dy, dz] = [p.x - TIP.x, p.y - TIP.y, p.z - TIP.z];
    const k = 1 + 0.1 * tuft(Math.atan2(dz, dx), Math.acos(Math.max(-1, Math.min(1, dy / 7.4))));
    return vec(TIP.x + dx * k, TIP.y + dy * k, TIP.z + dz * k);
  }),
);

// A sprig of holly on the fur, front right: two leaves and three berries.
const SPRIG = vec(19, -46.5, -45.5);

/** A holly leaf from `base` along `dir`, creased down its midrib and spiked along both edges. */
function hollyLeaf(base: Vec, dir: Vec, side: Vec, length: number, width: number) {
  // The fold lifts the midrib off the leaf's plane, toward the viewer.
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
  const rib = [at(0, 0, 0.6), at(0.5, 0, 1.2), at(1, 0, 0)];
  const half = (sign: number) => edge.map(([u, w]) => at(u, sign * w * width));
  return [
    [...rib, ...half(1).reverse()],
    [...[...rib].reverse(), ...half(-1)],
  ];
}

const holly = [
  ...hollyLeaf(SPRIG, vec(0.96, -0.27, 0.02), vec(0.27, 0.96, 0), 14, 7),
  ...hollyLeaf(SPRIG, vec(-0.8, -0.57, 0.2), vec(0.58, -0.81, 0), 13, 6.5),
];
const berries = [vec(20.6, -45.6, -47.6), vec(17.4, -44.2, -47.8), vec(19.4, -42.4, -47.2)].flatMap(
  (c) => ball(c, 2.1, 1, 6, 10),
);

export default costume({
  parts: { hat: {}, pompom: { origin: [TIP.x, TIP.y, TIP.z] } },
  pieces: [
    {
      part: "hat",
      color: "#c8232b",
      finish: FINISH.matte,
      smooth: true,
      shapes: hat,
    },
    { color: "#fffaf1", finish: FINISH.matte, smooth: true, shapes: fur },
    {
      part: "pompom",
      color: "#fbf8f2",
      finish: FINISH.matte,
      smooth: true,
      shapes: pompom,
    },
    { color: "#2f8f4a", shapes: holly },
    { color: "#e02a2a", finish: FINISH.gloss, smooth: true, shapes: berries },
  ],
});
