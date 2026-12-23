import { BEANIE_PARTS, beanie, plank } from "../costume-parts.ts";
import { costume, FINISH } from "../costume-shapes.ts";

// Lil Yav: out snowboarding in a pink bobble hat.

const BOARD: [number, number][] = [
  [-80, 29],
  [-75, 35.5],
  [-68, 40],
  [-58, 42],
  [-30, 42.4],
  [30, 42.4],
  [58, 42],
  [68, 40],
  [75, 35.5],
  [80, 29],
];

export default costume({
  parts: { ...BEANIE_PARTS, spray: {} },
  pieces: [
    ...beanie("#ee6fae", "#f48cc0"),
    { color: "#dfe3ec", finish: FINISH.matte, shapes: plank(BOARD, 0, 21, 1.6) },
    {
      color: "#8f97a8",
      finish: FINISH.matte,
      shapes: plank(
        BOARD.map(([x, y]) => [x, y + 1.6]),
        0,
        21.4,
        1.4,
      ),
    },
    // Filled in by the snow-spray motion (see costume-motion.ts).
    { part: "spray", color: "#f4f8ff", shapes: [] },
  ],
});
