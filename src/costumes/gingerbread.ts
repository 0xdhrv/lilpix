import { box, prism } from "../costume-parts.ts";
import { ball, costume, FINISH, mirror, tube, vec } from "../costume-shapes.ts";

// Lil Gingerbread House: a gable over the head under a snowy roof, icing
// dripping off its eaves, sweets along the ridge, gumdrops over the LEDs and a
// smoking chimney.

const [RIDGE, SLOPE] = [-66, 0.7];
/** The underside of the roof, `x` across from the ridge. */
const roofline = (x: number) => RIDGE + SLOPE * Math.abs(x);

const slab = prism(
  [
    [0, RIDGE - 7],
    [54, roofline(54) - 7],
    [55.5, roofline(54) - 3],
    [54, roofline(54)],
    [0, RIDGE],
  ],
  -47,
  47,
);

// [x, length]: short over the LEDs, on the left.
const DRIPS = [
  [-50, 9],
  [-41, 5],
  [-32, 4],
  [-23, 7],
  [-14, 11],
  [-5, 7],
  [5, 12],
  [14, 7],
  [23, 11],
  [32, 7],
  [41, 13],
  [50, 9],
];
const drips = [-45.6, 45.6].flatMap((z) =>
  DRIPS.flatMap(([x, length]) => {
    const y = roofline(x);
    return [
      ...tube([vec(x, y - 3, z), vec(x, y + 1, z), vec(x, y + length, z)], [3.8, 2.8, 2.3], 12),
      ...ball(vec(x, y + length, z), 2.3, 1.1, 8, 12),
    ];
  }),
);

const sweets = [-38, -19, 0, 19, 38].map((z) => ball(vec(0, RIDGE - 9, z), 6, 1, 10, 16));

/** A gumdrop: a cube with its edges well rounded off. */
const gumdrop = (x: number) =>
  ball(vec(0, 0, 0), 1, 1, 14, 24).map((face) =>
    face.map((p) => {
      const k = (p.x ** 4 + p.y ** 4 + p.z ** 4) ** -0.25;
      return vec(x + 4.9 * k * p.x, -31.4 + 4.9 * k * p.y, -40.5 + 5 * k * p.z);
    }),
  );
const GUMDROPS: [number, string][] = [
  [-30.6, "#e0458f"],
  [-17.4, "#46b04a"],
  [-4.4, "#f0b92e"],
];

const biscuit = { color: "#96582c", finish: FINISH.matte };
const icing = { color: "#faf6f0", finish: FINISH.matte };
const boiled = { finish: FINISH.gloss, smooth: true };

export default costume({
  parts: { smoke: {} },
  pieces: [
    {
      ...biscuit,
      shapes: [
        ...prism(
          [
            [-41, -39],
            [41, -39],
            [0, RIDGE + 1],
          ],
          -40,
          40,
        ),
        ...box(vec(23, -80, 4), vec(33, -48, 16)),
      ],
    },
    {
      ...icing,
      shapes: [...slab, ...mirror(slab), ...box(vec(21.4, -84, 2.4), vec(34.6, -79, 17.6))],
    },
    { ...icing, smooth: true, shapes: drips },
    {
      color: "#3a2114",
      finish: FINISH.matte,
      shapes: box(vec(24.6, -84.3, 5.6), vec(31.4, -83.9, 14.4)),
    },
    { color: "#d8262f", ...boiled, shapes: sweets.filter((_, i) => i % 2 === 0).flat() },
    { color: "#3f9f48", ...boiled, shapes: sweets.filter((_, i) => i % 2 === 1).flat() },
    // Clear enough for the LEDs to light them.
    ...GUMDROPS.map(([x, color]) => ({ color, opacity: 0.78, ...boiled, shapes: gumdrop(x) })),
    // Filled in by the smoke motion (see costume-motion.ts).
    {
      part: "smoke",
      color: "#eceae6",
      opacity: 0.6,
      finish: FINISH.matte,
      smooth: true,
      shapes: [],
    },
  ],
});
