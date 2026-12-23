import { box, cable } from "../costume-parts.ts";
import { costume, FINISH, lathe, pair, tube, vec } from "../costume-shapes.ts";

// Lil Light: one big blue fairy light, hung by its ribbed socket from a green
// cable, its glass lit from behind the screen.

const socket = lathe(
  [
    [22, -39.4],
    [22, -42.4],
    [18.4, -43.4],
    [18, -58.6],
    [16, -61.4],
    [0, -61.4],
  ],
  vec(0, 0, 0),
  36,
);
const ribs = Array.from({ length: 16 }, (_, k) => {
  const a = ((k + 0.5) / 16) * Math.PI * 2;
  const at = (y: number) => vec(18.2 * Math.cos(a), y, 18.2 * Math.sin(a));
  return tube([at(-46), at(-56)], [1.5, 1.5], 6);
}).flat();

const cables = pair([
  ...tube([vec(15, -51, 0), vec(26, -51.5, 0)], [5, 4.6], 14),
  ...cable([vec(24, -51.5, 0), vec(36, -53.5, 0), vec(56, -64, 0), vec(84, -82, 0)], 3, 30, 10),
]);

// Light spills onto the shell round the screen, below the LEDs, and dims
// toward the edge.
const RINGS = [36, 37.4, 38.8];
const spill = RINGS.slice(1).map((r, i) => {
  const [inner, z0, z1] = [RINGS[i], -40.5, -40.2];
  const [top, low, under, base] = [
    -18.4 - (inner - 36),
    -18.4 - (r - 36),
    32.6 + 2.2 * i,
    34.8 + 2.2 * i,
  ];
  return [
    ...box(vec(-r, low, z0), vec(r, top, z1)),
    ...box(vec(-r, under, z0), vec(r, base, z1)),
    ...box(vec(-r, top, z0), vec(-inner, under, z1)),
    ...box(vec(inner, top, z0), vec(r, under, z1)),
  ];
});

export default costume({
  parts: { glowSpill: {}, glowEdge: {} },
  pieces: [
    { color: "#2f6b3e", smooth: true, shapes: socket },
    { color: "#173a21", smooth: true, shapes: ribs },
    { color: "#2f6b3e", finish: FINISH.matte, smooth: true, shapes: cables },
    { part: "glowSpill", color: "#bee0ff", opacity: 0.85, shapes: spill[0] },
    { part: "glowEdge", color: "#82beff", opacity: 0.6, shapes: spill[1] },
  ],
});
