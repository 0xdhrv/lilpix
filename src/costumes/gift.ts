import type { Vec } from "../costume-rig.ts";
import { box } from "../costume-parts.ts";
import { bezier, blob, costume, FINISH, mirror, vec } from "../costume-shapes.ts";

// Lil Present: the head is a gold box, under a lid that overhangs it all
// round, with a big red satin bow on top.

const KNOT = vec(0, -49.5, 0);
const from = (dx: number, dy: number) => vec(KNOT.x + dx, KNOT.y + dy, KNOT.z);

/**
 * A loop of ribbon: a band following the curve out from the knot and back,
 * `reach` wide at its fullest, pinched at the knot and puffed across its width.
 */
function loop(curve: Vec[], z: number, reach: number) {
  const [ALONG, ACROSS] = [22, 4];
  const at = (i: number, j: number) => {
    const s = i / ALONG;
    const p = bezier(curve, s);
    const [a, b] = [bezier(curve, Math.max(0, s - 0.01)), bezier(curve, Math.min(1, s + 0.01))];
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    const w = (j / ACROSS) * 2 - 1;
    const full = Math.sin(Math.PI * s);
    const puff = 1.2 * (1 - w * w) * full;
    return vec(
      p.x - ((b.y - a.y) / l) * puff,
      p.y + ((b.x - a.x) / l) * puff,
      z + w * reach * (0.35 + 0.65 * full ** 0.6),
    );
  };
  const faces: Vec[][] = [];
  for (let i = 0; i < ALONG; i++) {
    for (let j = 0; j < ACROSS; j++) {
      faces.push([at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)]);
    }
  }
  return faces;
}
// The left of a pair, wound the same way round as the right.
const twin = (shapes: Vec[][]) => mirror(shapes).map((face) => [...face].reverse());

/** Twist shapes about the line from the knot along [dx, dy], to show a loop's face. */
function twist(shapes: Vec[][], dx: number, dy: number, angle: number) {
  const [kx, ky] = [dx / Math.hypot(dx, dy), dy / Math.hypot(dx, dy)];
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  return shapes.map((face) =>
    face.map((p) => {
      const [x, y, z] = [p.x - KNOT.x, p.y - KNOT.y, p.z - KNOT.z];
      const along = (kx * x + ky * y) * (1 - c);
      return vec(
        KNOT.x + x * c + ky * z * s + kx * along,
        KNOT.y + y * c - kx * z * s + ky * along,
        KNOT.z + z * c + (kx * y - ky * x) * s,
      );
    }),
  );
}

const loops = twist(loop([KNOT, from(46, 6), from(36, -42), KNOT], 0, 8.5), 30, -16, 0.6);

const satin = { part: "bow", finish: FINISH.gloss, smooth: true };

export default costume({
  parts: {
    lid: {},
    bow: { origin: [KNOT.x, -44.5, KNOT.z], uniform: true },
  },
  pieces: [
    // The lid stops short of the LEDs.
    { part: "lid", color: "#e6b53a", shapes: box(vec(-47.5, -44.5, -44), vec(47.5, -36.8, 44)) },
    { ...satin, color: "#d8262f", back: "#7d141b", shapes: [...loops, ...twin(loops)] },
    { ...satin, color: "#c4212a", shapes: blob(KNOT, 7, 6, 7, 10, 16) },
  ],
});
