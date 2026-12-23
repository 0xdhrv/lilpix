import { floppyHat, HAT_TIP, sleeve } from "../costume-parts.ts";
import { ball, costume, FINISH, rotate, span, torus, tube, vec } from "../costume-shapes.ts";

// Lil Elf: a green felt hat that flops to the right like Santa's, with a red
// zigzag brim and a brass bell on its tip. The head keeps the user's shell.

const TAU = Math.PI * 2;
const POINTS = 9;

// The brim stands a little off the felt, its top edge cut to points.
const brim = sleeve(span(0, 1, 5), POINTS * 8, (v, k) => {
  const a = (k / (POINTS * 8)) * TAU - TAU / 4;
  const cut = Math.abs(((((k / 8) % 1) + 1) % 1) - 0.5) * 2;
  const top = -45.5 - 9 * cut;
  const r = 20.6 + 1.6 * Math.sin(Math.PI * Math.min(1, v * 1.4)) - 1.6 * v * cut;
  return vec(r * Math.cos(a), -39.6 + (top + 39.6) * v, r * Math.sin(a));
});

const R = 6.8;
const slot = tube(
  span(-0.75, 0.75, 8).map((a) =>
    vec(HAT_TIP.x + R * Math.sin(a), HAT_TIP.y + 2, HAT_TIP.z - R * Math.cos(a)),
  ),
  Array.from({ length: 9 }, () => 0.7),
  6,
);
const felt = { finish: FINISH.matte, smooth: true };

export default costume({
  parts: { hat: {}, tip: { origin: [HAT_TIP.x, HAT_TIP.y, HAT_TIP.z], uniform: true } },
  pieces: [
    { part: "hat", color: "#36a04a", ...felt, shapes: floppyHat() },
    { color: "#d8262f", ...felt, shapes: brim },
    {
      part: "tip",
      color: "#f0bd3e",
      finish: FINISH.polished,
      smooth: true,
      shapes: [...ball(HAT_TIP, R, 1, 12, 18), ...rotate(torus(HAT_TIP, R, 0.5, 24, 6), HAT_TIP)],
    },
    { part: "tip", color: "#4a2f08", finish: FINISH.matte, shapes: slot },
  ],
});
