import { BEANIE_PARTS, beanie, plank } from "../costume-parts.ts";
import { costume, FINISH } from "../costume-shapes.ts";

// Lil Woodie: out on a pair of wooden skis, tips curled up, in a blue bobble hat.

const SKI: [number, number][] = [
  [-76, 28],
  [-77, 31.5],
  [-75, 36],
  [-70, 40],
  [-62, 42],
  [-40, 42.4],
  [40, 42.4],
  [66, 42],
  [72, 41],
];
const SKIS = [-24, 18];

export default costume({
  parts: { ...BEANIE_PARTS, spray: {} },
  pieces: [
    ...beanie("#6f9df0", "#86b1f7"),
    { color: "#b5763d", finish: FINISH.matte, shapes: SKIS.flatMap((z) => plank(SKI, z, 9, 2)) },
    {
      color: "#6e4422",
      finish: FINISH.matte,
      shapes: SKIS.flatMap((z) =>
        plank(
          SKI.map(([x, y]) => [x, y + 2]),
          z,
          9.3,
          1.4,
        ),
      ),
    },
    // Filled in by the snow-spray motion (see costume-motion.ts).
    { part: "spray", color: "#f4f8ff", shapes: [] },
  ],
});
