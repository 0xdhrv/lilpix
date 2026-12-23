import { around, sleeve } from "../costume-parts.ts";
import { costume, FINISH, lathe, span, vec } from "../costume-shapes.ts";

// Lil Frozen: the head as a block of ice, frosted at its edges, with light
// caught in streaks across it and icicles hanging all round.

/** Deterministic noise in [0, 1). */
const hash = (n: number) => {
  const v = 43758.5453 * Math.sin(127.1 * n + 311.7);
  return v - Math.floor(v);
};

const COUNT = 34;
const icicles = Array.from({ length: COUNT }, (_, i) => {
  const root = around((i + 0.3 * hash(i)) / COUNT, -2.6, 0);
  const [r, long] = [2.4 + 1.8 * hash(i + 50), 7 + 11 * hash(i + 90)];
  // Lumpy where the drips froze one over another.
  return lathe(
    span(0, 1, 10).map((v): [number, number] => [
      v === 1 ? 0 : r * (1 - v) ** 0.8 * (1 + 0.09 * Math.sin(v * 19)),
      35 + (5 + long) * v,
    ]),
    vec(root.x, 0, root.z),
    10,
  );
}).flat();

// Streaks lie just off the front, clear of the LEDs and the screen.
const Z = -40.4;
const streaks = [
  [vec(16, -39, Z), vec(24, -39, Z), vec(39, -24.5, Z), vec(39, -17, Z)],
  [vec(28, -39, Z), vec(31, -39, Z), vec(39, -31, Z), vec(39, -28.2, Z)],
  [vec(-39, 29, Z), vec(-39, 35, Z), vec(-34, 39, Z), vec(-26, 39, Z)],
  [vec(18, 33, Z), vec(23, 33, Z), vec(29, 39, Z), vec(24, 39, Z)],
];

// Rime: a crust of frost over the top, ragged where it creeps over the edge.
const RIME = [
  [0, 0, -41.2],
  [0.8, 0, -41.4],
  [0.97, 0, -41.1],
  [1, 0.5, -40],
  [1, 0.5, -38],
];
const rime = sleeve(
  RIME.map((_, i) => i),
  180,
  (i, k) => {
    const [scale, out, y] = RIME[i];
    const creep = i === 4 ? 2.6 * hash(k + 200) ** 2 : 0;
    return around(k / 180, out, y + creep, scale);
  },
);

export default costume({
  pieces: [
    {
      color: "#d5eefa",
      opacity: 0.88,
      finish: { roughness: 0.12, metalness: 0.2 },
      smooth: true,
      shapes: icicles,
    },
    { color: "#ffffff", opacity: 0.4, finish: FINISH.matte, shapes: streaks },
    { color: "#f4fbff", finish: FINISH.matte, smooth: true, shapes: rime },
  ],
});
