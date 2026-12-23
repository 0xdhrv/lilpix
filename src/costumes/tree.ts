import type { Vec } from "../costume-rig.ts";
import { around, bulb, sleeve } from "../costume-parts.ts";
import { costume, FINISH, lathe, span, tube, vec } from "../costume-shapes.ts";

// Lil Tree: the head is the tree. Tiers of scalloped boughs flare from it,
// clear of the face, over a trunk on a red stand; fairy lights hang along the
// tiers and a gold star stands on top.

const TOP = vec(0, 0, 0);
const STEPS = 160;

type Tier = { y: number; drop: number; flare: number; lobes: number; face?: boolean };
// `face`: this tier would cross the screen, so it stops either side of it.
const TRIM: Tier = { y: -41.2, drop: 3.4, flare: 1.6, lobes: 40 };
const TIERS: Tier[] = [
  { y: -13, drop: 11, flare: 6, lobes: 26, face: true },
  { y: 11, drop: 12, flare: 8, lobes: 26, face: true },
  { y: 33.4, drop: 15, flare: 12, lobes: 26 },
];

const scallop = (t: Tier, u: number) => Math.abs(Math.sin(u * t.lobes * Math.PI)) ** 0.6;
const onTier = (t: Tier, v: number, u: number) =>
  around(u, 0.3 + t.flare * v ** 1.3, t.y + t.drop * v * (0.78 + 0.22 * scallop(t, u)));
const clear = (p: Vec) => Math.abs(p.x) > 36.4 || p.z > 0;

const skirt = (t: Tier, rows: number[]) =>
  sleeve(rows, STEPS, (v, k) => onTier(t, v, k / STEPS)).filter(
    (face) => !t.face || face.every(clear),
  );
// The bottom tier's underside, closed in to the trunk.
const LAST = TIERS[2];
const under = sleeve([1, 0], STEPS, (v, k) => {
  const p = onTier(LAST, 1, k / STEPS);
  return v ? p : vec(0.1 * p.x, 44, 0.1 * p.z);
});

// A string of lights per tier, sagging between its bulbs.
const strings = TIERS.map((t) => {
  const count = 18;
  const at = (n: number) => {
    const sag = Math.abs(Math.sin(n * Math.PI));
    return around(n / count, 0.3 * t.flare + 1.6, t.y + t.drop * 0.16 + 2.2 * (1 - sag));
  };
  const wire = span(0, count, count * 8).map(at);
  const lit = (p: Vec) => !t.face || clear(p);
  return {
    wire: wire
      .slice(1)
      .flatMap((p, i) => (lit(p) && lit(wire[i]) ? tube([wire[i], p], [0.75, 0.75], 5) : [])),
    // Bulbs hang at the low points, lying out over the boughs.
    bulbs: Array.from({ length: count }, (_, n) => n)
      .filter((n) => lit(at(n)))
      .map((n) => {
        const [on, off] = [around(n / count, 0, 0), around(n / count, 1, 0)];
        const [x, y, z] = [0.75 * (off.x - on.x), 0.66, 0.75 * (off.z - on.z)];
        return bulb(at(n), vec(x, y, z), 3.8);
      }),
  };
});
const bulbs = strings.flatMap((s) => s.bulbs);
const LIGHTS = { glowA: "#ff3b3b", glowB: "#ffb02e", glowC: "#3f74ff" };

// The star: five points, raised to a ridge at the middle of each side.
const STAR = vec(0, -56.5, 0);
const RIM = Array.from({ length: 10 }, (_, k) => {
  const a = (k / 10) * Math.PI * 2 - Math.PI / 2;
  const r = k % 2 ? 5.8 : 13.4;
  return vec(STAR.x + r * Math.cos(a), STAR.y + r * Math.sin(a), STAR.z);
});
const face = (z: number) =>
  RIM.map((p, k) => [vec(STAR.x, STAR.y, STAR.z + z), p, RIM[(k + 1) % RIM.length]]);

const { matte: MATTE } = FINISH;

export default costume({
  parts: {
    star: { origin: [STAR.x, STAR.y, STAR.z], uniform: true },
    ...Object.fromEntries(Object.keys(LIGHTS).map((name) => [name, {}])),
  },
  pieces: [
    {
      color: "#2f7d4e",
      finish: MATTE,
      shapes: [TRIM, ...TIERS].flatMap((t) => skirt(t, span(0, 0.7, 4))),
    },
    {
      color: "#48a068",
      finish: MATTE,
      shapes: [TRIM, ...TIERS].flatMap((t) => skirt(t, [0.7, 0.85, 1])),
    },
    { color: "#184a2b", finish: MATTE, shapes: under },
    {
      color: "#6b4226",
      finish: MATTE,
      smooth: true,
      shapes: tube([vec(0, 42, 0), vec(0, 57, 0)], [7, 7.6], 16),
    },
    {
      color: "#c62d35",
      smooth: true,
      shapes: lathe(
        [
          [0, 55.6],
          [16, 55.6],
          [17.4, 57],
          [17.4, 58.6],
          [0, 58.6],
        ],
        TOP,
        32,
      ),
    },
    { color: "#122018", finish: MATTE, smooth: true, shapes: strings.flatMap((s) => s.wire) },
    { color: "#122018", finish: MATTE, smooth: true, shapes: bulbs.flatMap((b) => b.socket) },
    ...Object.entries(LIGHTS).map(([part, color], n) => ({
      part,
      color,
      smooth: true,
      shapes: bulbs.filter((_, k) => k % 3 === n).flatMap((b) => b.glass),
    })),
    {
      color: "#d79a2b",
      smooth: true,
      shapes: tube([vec(0, -39, 0), vec(0, -51, 0)], [3.4, 2.8], 12),
    },
    { part: "star", color: "#f2b632", shapes: [...face(-4), ...face(4)] },
  ],
});
