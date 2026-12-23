import { bulb, cable } from "../costume-parts.ts";
import { costume, FINISH, vec } from "../costume-shapes.ts";

// Lil Tangle: caught up in a string of fairy lights, looped over the top and
// down both sides, clear of the face. The head keeps the user's shell.

const OVER = [
  vec(-36, -43, -28),
  vec(-22, -43, -28),
  vec(-6, -45, -30),
  vec(-1, -55, -28),
  vec(-6, -65, -26),
  vec(-14, -65, -24),
  vec(-18, -55, -24),
  vec(-10, -44, -24),
  vec(6, -43, -30),
  vec(18, -42.6, -40),
  vec(30, -34, -44),
  vec(41, -20, -43),
  vec(47, -4, -38),
  vec(46.4, 14, -34),
  vec(48, 32, -34),
  vec(50, 50, -34),
];
const LEFT = [
  vec(-40, -42.6, -10),
  vec(-47, -34, -20),
  vec(-51, -16, -26),
  vec(-47, 2, -28),
  vec(-54, 18, -30),
  vec(-64, 25, -32),
  vec(-69, 18, -34),
  vec(-63, 8, -36),
  vec(-52, 8, -34),
  vec(-47, 22, -28),
  vec(-47, 34, -20),
];
// Round the back, joining the two.
const BACK = [
  vec(-40, -42.6, -10),
  vec(-20, -43, 10),
  vec(4, -43, 30),
  vec(22, -30, 43.4),
  vec(8, 0, 43.4),
  vec(24, 26, 43.4),
  vec(46, 32, 34),
  vec(47, 34, 4),
  vec(48, 32, -34),
];

const unit = (x: number, y: number, z = 0) => {
  const l = Math.hypot(x, y, z);
  return vec(x / l, y / l, z / l);
};
const BULBS = {
  glowA: ["#ff4a40", bulb(vec(-7, -67, -25), unit(0.2, -1), 7)],
  glowB: [
    "#ffc62e",
    bulb(vec(-51, -14, -27), unit(-1, 0), 7),
    bulb(vec(50, 51, -34), unit(0.15, 1), 7),
  ],
  glowC: [
    "#4a86ff",
    bulb(vec(-36, -44, -28), unit(-0.3, -1), 7),
    bulb(vec(47, -2, -37), unit(1, 0), 7),
  ],
  glowD: ["#5fe070", bulb(vec(-67, 24, -33), unit(-0.7, 0.8), 7)],
  glowE: ["#f04aa8", bulb(vec(31, -34, -44), unit(0.6, -0.8, -0.2), 7)],
} as const;
const lit = Object.entries(BULBS).map(([part, [color, ...bulbs]]) => ({ part, color, bulbs }));

export default costume({
  parts: Object.fromEntries(lit.map(({ part }) => [part, {}])),
  pieces: [
    {
      color: "#3f7d49",
      finish: FINISH.matte,
      smooth: true,
      shapes: [OVER, LEFT, BACK].flatMap((path) => cable(path, 2.4, 140, 10)),
    },
    {
      color: "#1f4a2b",
      smooth: true,
      shapes: lit.flatMap(({ bulbs }) => bulbs.flatMap((b) => b.socket)),
    },
    ...lit.map(({ part, color, bulbs }) => ({
      part,
      color,
      smooth: true,
      shapes: bulbs.flatMap((b) => b.glass),
    })),
  ],
});
