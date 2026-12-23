import { floppyHat, HAT_TIP, sleeve } from "../costume-parts.ts";
import { ball, costume, FINISH, span, vec } from "../costume-shapes.ts";

// Lil Santa: a small felt hat that flops to the right, with a roll of fluffy
// fur round the brow and a tufted pompom. The head keeps the user's shell.

const TAU = Math.PI * 2;

// Tufts: how far the fur stands out at `a` round the hat and `b` round the roll.
const tuft = (a: number, b: number) =>
  0.5 * Math.sin(7 * a + 2 * Math.sin(3 * b)) * Math.sin(5 * b + 1.3) +
  0.3 * Math.sin(13 * a + 4 * b) +
  0.2 * Math.sin(17 * a - 3 * b + 0.7);

const fur = sleeve(span(0, TAU, 72), 12, (a, k) => {
  const b = (k / 12) * TAU;
  const thick = 5.6 * (1 + 0.14 * tuft(a, b));
  const r = 17.6 + thick * Math.cos(b);
  return vec(r * Math.cos(a), -44.6 - thick * Math.sin(b), r * Math.sin(a));
});

const pompom = ball(HAT_TIP, 6.8, 1, 10, 14).map((face) =>
  face.map((p) => {
    const [dx, dy, dz] = [p.x - HAT_TIP.x, p.y - HAT_TIP.y, p.z - HAT_TIP.z];
    const k = 1 + 0.1 * tuft(Math.atan2(dz, dx), Math.acos(Math.max(-1, Math.min(1, dy / 6.8))));
    return vec(HAT_TIP.x + dx * k, HAT_TIP.y + dy * k, HAT_TIP.z + dz * k);
  }),
);

const cloth = { finish: FINISH.matte, smooth: true };

export default costume({
  parts: { hat: {}, tip: { origin: [HAT_TIP.x, HAT_TIP.y, HAT_TIP.z] } },
  pieces: [
    { part: "hat", color: "#d8262f", ...cloth, shapes: floppyHat() },
    { color: "#fbf8f2", ...cloth, shapes: fur },
    { part: "tip", color: "#fbf8f2", ...cloth, shapes: pompom },
  ],
});
