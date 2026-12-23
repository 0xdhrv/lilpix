import type { Vec } from "../costume-rig.ts";
import { cable } from "../costume-parts.ts";
import { bezier, costume, FINISH, lathe, vec } from "../costume-shapes.ts";

// Lil Bauble: a glittery red bauble hung by a gold cap and ribbon from a fir
// branch.

const TAU = Math.PI * 2;
/** Deterministic noise in [0, 1). */
const hash = (n: number) => {
  const v = 43758.5453 * Math.sin(127.1 * n + 311.7);
  return v - Math.floor(v);
};

// Glitter: flecks laid flat on the head, each a small turned square.
const onScreen = (x: number, y: number) => Math.abs(x) < 37.5 && y > -20 && y < 34;
const onLeds = (x: number, y: number) => x < 2 && x > -37.5 && y > -38 && y < -25;
function flecks(count: number, seed: number, place: (a: number, b: number) => Vec) {
  return Array.from({ length: count }, (_, i): Vec[] | null => {
    const n = seed + i * 4;
    // Spread evenly (the R2 sequence), then nudged so no pattern shows.
    const at = (step: number, nudge: number) => (((i * step) % 1) * 2 - 1 + 0.05 * nudge) * 36.5;
    const [x, y] = [at(0.7548776662, hash(n)), at(0.5698402909, hash(n + 1))];
    // Every face but the front is clear all over.
    if (seed === 0 && (onScreen(x, y) || onLeds(x, y))) return null;
    const [size, turn] = [0.8 + 1.5 * hash(n + 2) ** 2, hash(n + 3) * TAU];
    return [0, 1, 2, 3].map((k) =>
      place(x + size * Math.cos(turn + (k * TAU) / 4), y + size * Math.sin(turn + (k * TAU) / 4)),
    );
  }).filter((face) => face !== null);
}
const glitter = [
  ...flecks(620, 0, (x, y) => vec(x, y, -40.3)),
  ...flecks(150, 5000, (x, y) => vec(x, y, 40.3)),
  // The sides are the ears, a little shorter than the head.
  ...flecks(150, 6000, (z, y) => vec(44.3, y * 0.86, z * 0.92)),
  ...flecks(150, 7000, (z, y) => vec(-44.3, y * 0.86, z * 0.92)),
  ...flecks(130, 8000, (x, z) => vec(x, -40.3, z)),
];
const every = (n: number, of: number) => glitter.filter((_, i) => i % of === n);

const cap = lathe(
  [
    [0, -51],
    [8.4, -51],
    [10, -50],
    [10.6, -43.4],
    [12.4, -42.6],
    [12.4, -39.6],
  ],
  vec(0, 0, 0),
  48,
  (a) => 1 + 0.02 * Math.cos(16 * a),
);
const ribbon = cable(
  [
    vec(-1, -49, 0),
    vec(-6, -62, 1),
    vec(-3, -75, 0),
    vec(3, -75, 0),
    vec(5, -62, -1),
    vec(1, -49, 0),
  ],
  1.3,
);

// The branch, and the twigs off it, thick with needles.
const BRANCH = [vec(-78, -64, 2), vec(-40, -66, 2), vec(0, -72, 0), vec(50, -82, 2)];
const TWIGS: [Vec[], number][] = [
  [BRANCH, 200],
  [[vec(-62, -65, 2), vec(-52, -72, 0), vec(-46, -78, 0), vec(-40, -86, -2)], 60],
  [[vec(-34, -67, 2), vec(-26, -72, 4), vec(-22, -78, 4), vec(-16, -84, 6)], 60],
  [[vec(10, -73, 0), vec(18, -80, 2), vec(22, -84, 2), vec(24, -91, 0)], 50],
  [[vec(16, -75, 0), vec(26, -74, 4), vec(34, -72, 4), vec(42, -68, 4)], 50],
];
const needles = TWIGS.flatMap(([curve, count], t) =>
  Array.from({ length: count }, (_, i) => {
    const u = 0.08 + (0.92 * i) / count;
    const [p, q] = [bezier(curve, u - 0.02), bezier(curve, u)];
    const l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
    const a = hash(i + 900 * t) * TAU;
    const reach = (7 + 3 * hash(i + 77)) * (1 - 0.35 * u);
    // Swept forward along the twig, and out from it all round.
    const [fx, fy] = [(q.x - p.x) / l, (q.y - p.y) / l];
    const [ox, oy, oz] = [-fy * Math.cos(a), fx * Math.cos(a), Math.sin(a)];
    const mid = 0.45 * reach;
    const wide = 0.75;
    return [
      vec(q.x, q.y, q.z),
      vec(
        q.x + (0.8 * fx + 0.6 * ox) * mid - fy * wide,
        q.y + (0.8 * fy + 0.6 * oy) * mid + fx * wide,
        q.z + 0.6 * oz * mid,
      ),
      vec(
        q.x + (0.8 * fx + 0.6 * ox) * reach,
        q.y + (0.8 * fy + 0.6 * oy) * reach,
        q.z + 0.6 * oz * reach,
      ),
      vec(
        q.x + (0.8 * fx + 0.6 * ox) * mid + fy * wide,
        q.y + (0.8 * fy + 0.6 * oy) * mid - fx * wide,
        q.z + 0.6 * oz * mid,
      ),
    ];
  }),
);

const GOLD = { finish: FINISH.polished, smooth: true };
const fleck = { roughness: 0.25, metalness: 0.5 };

export default costume({
  parts: { branch: { origin: [0, -73, 0], uniform: true }, glowSpark: {} },
  pieces: [
    { color: "#f0505c", finish: fleck, shapes: every(0, 3) },
    { color: "#8e1822", finish: fleck, shapes: every(1, 3) },
    { color: "#f59aa0", finish: fleck, shapes: every(2, 6) },
    { part: "glowSpark", color: "#ffb0b4", shapes: every(5, 24) },
    { color: "#e8b440", ...GOLD, shapes: [...cap, ...ribbon] },
    {
      part: "branch",
      color: "#5b3a26",
      finish: FINISH.matte,
      smooth: true,
      shapes: TWIGS.flatMap(([curve], t) =>
        cable(
          [0, 0.33, 0.66, 1].map((u) => bezier(curve, u)),
          t ? 0.9 : 2,
          20,
        ),
      ),
    },
    {
      part: "branch",
      color: "#2f7d4e",
      finish: FINISH.matte,
      shapes: needles.filter((_, i) => i % 3),
    },
    {
      part: "branch",
      color: "#5fb47c",
      finish: FINISH.matte,
      shapes: needles.filter((_, i) => i % 3 === 0),
    },
  ],
});
