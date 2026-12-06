import type { Vec } from "../costume-rig.ts";
import { ball, blob, costume, FINISH, span, tube, vec } from "../costume-shapes.ts";

// Skull and crossbones: two long bones crossed behind the head, pinned where
// they meet so they can rattle, and a skull that has seen better days: a deep
// crack running over its top corner, a chip at its jaw and a suture across its
// crown.

// The bones cross at the pin, one behind the other; the motion rattles each
// about it.
const PIN = vec(0, -1, 0);
const LAYERS = { boneA: 46, boneB: 56 };
const SLANT = Math.atan2(60, 64);
const HALF = 71;
const shaft = (t: number) => 4.7 + 1.7 * Math.abs(t / HALF) ** 2.6;

const PITS = [
  [2.4, -1.2],
  [-2.2, 2.6],
];

function bone(slant: number, z: number) {
  const [dx, dy] = [Math.cos(slant), Math.sin(slant)];
  /** A point `t` along the bone, `across` it, and `out` toward the back. */
  const at = (t: number, across = 0, out = 0) =>
    vec(PIN.x + dx * t - dy * across, PIN.y + dy * t + dx * across, z + out);
  /** A point on the shaft's skin, `a` round it from the back. */
  const onShaft = (t: number, a: number, lift = 0) =>
    at(t, (shaft(t) + lift) * Math.sin(a), (shaft(t) + lift) * Math.cos(a));
  const along = span(-HALF, HALF, 16);
  const ends = [-1, 1].flatMap((end) => [-1, 1].map((side) => at(end * (HALF + 3), side * 5.9)));
  const line = (points: Vec[], r: number) =>
    tube(
      points,
      points.map((_, i) => (i === 0 || i === points.length - 1 ? 0.05 : r)),
      5,
    );
  return {
    bone: [
      ...tube(
        along.map((t) => at(t)),
        along.map(shaft),
        12,
      ),
      // Two knuckles at each end, a little flat front to back.
      ...ends.flatMap((c) => blob(c, 7.8, 7.8, 6.4, 8, 12)),
      // The shaft's ends, closed off inside them.
      ...[-HALF, HALF].flatMap((t) => ball(at(t), shaft(t), 1, 6, 12)),
    ],
    // The ridge a long bone carries down its back.
    ridge: tube(
      span(-0.72 * HALF, 0.72 * HALF, 12).map((t) => onShaft(t, 0.5, -0.35)),
      span(-1, 1, 12).map((u) => 0.9 * (1 - u * u) ** 0.5 + 0.05),
      6,
    ),
    marks: [
      // Hairline cracks, one on each face.
      ...line(
        [44, 49, 53, 58, 62, 66].map((t, i) => onShaft(t, 0.3 * (i % 2 ? 1 : -1), 0.05)),
        0.32,
      ),
      ...line(
        [-66, -62, -57, -53, -48].map((t, i) =>
          onShaft(t, Math.PI + 0.35 * (i % 2 ? 1 : -1), 0.05),
        ),
        0.32,
      ),
      // Pits in the knuckles.
      ...ends.flatMap((c, i) =>
        PITS.flatMap(([x, y], k) =>
          [-1, 1].flatMap((face) =>
            ball(vec(c.x + x, c.y + y, c.z + face * 6), 0.6 + 0.25 * ((i + k) % 2), 1, 3, 6),
          ),
        ),
      ),
    ],
  };
}

const boneA = bone(SLANT, LAYERS.boneA);
const boneB = bone(Math.PI - SLANT, LAYERS.boneB);

// Cracks are painted on in layers, each a hair above the last: a worn edge,
// the dark of the break, and the black at its heart.
const FRONT = -40.3;
const TOP = -40.3;
type Plane = (a: number, b: number, layer: number) => Vec;
const onFront: Plane = (x, y, layer) => vec(x, y, FRONT - 0.12 * layer);
const onTop: Plane = (x, z, layer) => vec(x, TOP - 0.12 * layer, z);

const same = (p: Vec, q?: Vec) => !!q && p.x === q.x && p.y === q.y && p.z === q.z;

/** A jagged ribbon through [a, b, width] points on a face, `grow` wider all along. */
function ribbon(points: number[][], plane: Plane, layer: number, scale = 1, grow = 0) {
  const sides = points.map(([a, b, w], i) => {
    const [pa, pb] = points[Math.max(0, i - 1)];
    const [qa, qb] = points[Math.min(points.length - 1, i + 1)];
    const l = Math.hypot(qa - pa, qb - pb);
    const half = w ? (w * scale) / 2 + grow : 0;
    const [na, nb] = [(-(qb - pb) / l) * half, ((qa - pa) / l) * half];
    return [plane(a + na, b + nb, layer), plane(a - na, b - nb, layer)];
  });
  const outline = [...sides.map(([left]) => left), ...sides.map(([, right]) => right).reverse()];
  // A crack ends in a point: one corner there, not two.
  return [outline.filter((p, i) => !same(p, outline[i - 1]))];
}

// Each crack: where it runs, as [across, down or back, width] to a point.
const CRACKS: [Plane, number[][]][] = [
  // Down the front from the top edge, with a spur.
  [
    onFront,
    [
      [29, -40.3, 3.4],
      [26, -35.5, 2.9],
      [30.5, -31.5, 2.6],
      [24.5, -27.5, 2],
      [27, -24, 1.3],
      [22.5, -19.5, 0],
    ],
  ],
  [
    onFront,
    [
      [29.6, -32.2, 1.5],
      [33.5, -29.5, 0.9],
      [35.5, -25.5, 0],
    ],
  ],
  // The same crack, carrying on over the top.
  [
    onTop,
    [
      [29, -40.3, 3.4],
      [32, -33, 2.6],
      [27.5, -26, 1.7],
      [30, -17, 0],
    ],
  ],
  // A chip at the jaw.
  [
    onFront,
    [
      [-31, 40.3, 2.4],
      [-28.5, 37, 1.4],
      [-30, 34.2, 0],
    ],
  ],
];
const cracks = (layer: number, scale: number, grow = 0) =>
  CRACKS.flatMap(([plane, points]) => ribbon(points, plane, layer, scale, grow));

// The suture: a fine zigzag seam across the crown, side to side.
const suture = span(-36, 22, 29).map((x, i) => [
  x,
  -6 + (i % 2 ? 1.7 : -1.7) + 2 * Math.sin(x / 9),
]);
const seam = suture.slice(0, -1).flatMap(([x, z], i) => {
  const [nx, nz] = suture[i + 1];
  return ribbon(
    [
      [x, z, 0.8],
      [nx, nz, 0.8],
    ],
    onTop,
    0,
  );
});

const { matte: MATTE, metal: METAL } = FINISH;

export default costume({
  parts: {
    boneA: { origin: [PIN.x, PIN.y, LAYERS.boneA] },
    boneB: { origin: [PIN.x, PIN.y, LAYERS.boneB] },
  },
  pieces: [
    ...(["boneA", "boneB"] as const).flatMap((part) => {
      const b = part === "boneA" ? boneA : boneB;
      return [
        { part, color: "#ece4d0", smooth: true, shapes: b.bone },
        { part, color: "#d8cdb2", smooth: true, shapes: b.ridge },
        { part, color: "#7d6f56", finish: MATTE, shapes: b.marks },
      ];
    }),
    // The pin they turn on.
    {
      color: "#77746e",
      finish: METAL,
      smooth: true,
      shapes: blob(vec(PIN.x, PIN.y, LAYERS.boneB + 5), 3.6, 3.6, 1.7, 6, 12),
    },
    { color: "#cdc2a4", finish: MATTE, shapes: cracks(0, 1, 0.8) },
    { color: "#4a3f2d", finish: MATTE, shapes: cracks(1, 1) },
    { color: "#15110b", finish: MATTE, shapes: cracks(2, 0.42) },
    { color: "#b9ad8f", finish: MATTE, shapes: seam },
  ],
});
