import { roll } from "../costume-parts.ts";
import { blob, costume, lathe, pair, rotate, torus, tube, vec } from "../costume-shapes.ts";

// Lil Puffer: a down jacket. Quilted baffles bulge from the sides and the
// back, two more puff over the top, and the collar zips up under the chin.

const ROWS = [-27, -13.5, 0, 13.5, 27];
const baffles = [
  ...pair(ROWS.flatMap((y) => blob(vec(42, y, 0), 11, 7.6, 41, 12, 24))),
  ...ROWS.flatMap((y) => blob(vec(0, y, 38), 43, 7.6, 11, 12, 24)),
  ...pair(blob(vec(20.5, -40.5, 1), 23, 9.5, 40, 12, 24)),
];

const PULL = vec(0, 38, -46.6);
const slider = lathe(
  [
    [0, -4],
    [3, -3.6],
    [4.4, -1],
    [4.4, 2],
    [2.6, 4],
    [0, 4],
  ],
  PULL,
  8,
);

export default costume({
  parts: { pull: { origin: [PULL.x, PULL.y + 3, PULL.z - 3], uniform: true } },
  pieces: [
    { color: "#f3cb2c", smooth: true, shapes: baffles },
    { color: "#eebf22", smooth: true, shapes: roll(40.5, 7.6, 6, 96, 16) },
    // The zip's teeth, up from the slider.
    { color: "#6f5208", shapes: tube([vec(0, 32.6, -44), vec(0, 36, -46.6)], [2.2, 2.2], 6) },
    { color: "#8b909c", finish: { roughness: 0.38, metalness: 0.6 }, shapes: slider },
    {
      part: "pull",
      color: "#b9bec9",
      finish: { roughness: 0.3, metalness: 0.6 },
      smooth: true,
      shapes: [
        ...rotate(torus(vec(0, 42, -50), 1.8, 0.6, 14, 6), vec(0, 42, -50), Math.PI / 2),
        ...blob(vec(0, 48, -50), 3, 5.6, 1.4, 8, 12),
      ],
    },
  ],
});
