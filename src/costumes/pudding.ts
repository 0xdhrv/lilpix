import type { Vec } from "../costume-rig.ts";
import { around, sleeve } from "../costume-parts.ts";
import { ball, blob, costume, FINISH, mirror, tube, vec } from "../costume-shapes.ts";

// Lil Pudding: a Christmas pudding studded with fruit, thick icing dripping
// off the top, and a sprig of holly.

// The icing in profile, from under its lip up over the top: [scale, out, y].
const ICING = [
  [0.95, 0, -38.4],
  [1, 2.6, -37.8],
  [1, 4.6, -40],
  [1, 5, -44],
  [1, 3.6, -48],
  [1, 0.6, -50.6],
  [0.9, 0, -51.8],
  [0.5, 0, -52.4],
  [0, 0, -52.4],
];
const icing = sleeve(
  ICING.map((_, i) => i),
  96,
  (i, k) => {
    const [scale, out, y] = ICING[i];
    const u = k / 96;
    return around(u, out + 0.7 * Math.sin(u * 60), y, scale);
  },
);

/** A drip down the head at `u` round it, ending at `y` in a fat drop. */
const drip = (u: number, y: number, r: number) => {
  const at = (h: number) => around(u, 1, h);
  return [
    ...tube([at(-42), at(-38), at(y - r), at(y)], [r * 1.5, r * 1.1, r * 0.9, r], 12),
    ...ball(at(y), r, 1.1, 8, 12),
  ];
};
// On the front they keep to the right, clear of the LEDs.
const drips = [
  drip(0.045, -28, 3.4),
  drip(0.088, -23.5, 4.2),
  drip(0.17, -26, 3.4),
  drip(0.25, -16, 4),
  drip(0.32, -28, 3.2),
  drip(0.43, -20, 4),
  drip(0.52, -28, 3.4),
  drip(0.6, -18, 4),
  drip(0.7, -26, 3.4),
  drip(0.79, -17, 4),
  drip(0.86, -28, 3.2),
].flat();

const fruit = (points: [number, number][]) =>
  points.flatMap(([x, y]) => [
    ...blob(vec(x, y, -40.3), 3.3, 2.5, 3, 8, 12),
    ...blob(vec(-x, 0.8 * y - 4, 40.3), 3.3, 2.5, 3, 8, 12),
  ]);
const sides = (points: [number, number][]) =>
  points.flatMap(([z, y]) =>
    [-44.2, 44.2].flatMap((x) => blob(vec(x, y, z), 1.6, 2.5, 4.4, 8, 12)),
  );

/** A holly leaf from the berry out to the right, creased down its midrib. */
const [DIR, SIDE] = [vec(0.84, -0.54, 0), vec(0.54, 0.84, 0)];
const EDGE = [
  [0, 0.1],
  [0.14, 0.42],
  [0.3, 0.32],
  [0.46, 0.56],
  [0.6, 0.36],
  [0.76, 0.46],
  [0.86, 0.22],
];
const leafAt = (u: number, w: number, lift = 0) =>
  vec(DIR.x * u * 31 + SIDE.x * w * 17, -53 + DIR.y * u * 31 + SIDE.y * w * 17, -2 - lift);
const half = (side: number): Vec[] => [
  leafAt(0, 0, 1),
  leafAt(0.5, 0, 2.5),
  leafAt(1, 0),
  ...EDGE.map(([u, w]) => leafAt(u, side * w)).reverse(),
];

export default costume({
  parts: { holly: { origin: [0, -52, 0], uniform: true } },
  pieces: [
    { color: "#fbf4e4", smooth: true, shapes: [...icing, ...drips] },
    {
      color: "#3d1c17",
      finish: FINISH.gloss,
      smooth: true,
      shapes: [
        ...fruit([
          [-39, -6],
          [38.4, -4],
          [38.6, 18],
          [-21, 36.2],
          [22, 36],
        ]),
        ...sides([
          [-22, 6],
          [12, -8],
          [20, 24],
        ]),
      ],
    },
    {
      color: "#d9973d",
      finish: FINISH.gloss,
      smooth: true,
      shapes: [
        ...fruit([
          [-39, 16],
          [1, 36.4],
        ]),
        ...sides([
          [-8, 26],
          [28, 4],
        ]),
      ],
    },
    { part: "holly", color: "#2f8a48", shapes: [half(1), ...mirror([half(-1)])] },
    { part: "holly", color: "#23703a", shapes: [half(-1), ...mirror([half(1)])] },
    {
      part: "holly",
      color: "#d8262f",
      finish: FINISH.gloss,
      smooth: true,
      shapes: ball(vec(0, -57, -5), 6.8, 1, 12, 18),
    },
  ],
});
