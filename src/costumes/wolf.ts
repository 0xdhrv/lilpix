import type { Vec } from "../costume-rig.ts";
import { ball, costume, FINISH, lathe, mirror, pair, span, tube, vec } from "../costume-shapes.ts";

// A werewolf: tall pricked ears lined with pale fur, a shaggy ruff hanging
// from the chin in overlapping locks, sideburns bristling from the cheeks, a
// tuft on the brow and a pair of fangs. The motion pins the ears back and
// stretches the ruff when it howls.

const sub = (a: Vec, b: Vec) => vec(a.x - b.x, a.y - b.y, a.z - b.z);
const cross = (a: Vec, b: Vec) =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const unit = (a: Vec) => {
  const l = Math.hypot(a.x, a.y, a.z) || 1;
  return vec(a.x / l, a.y / l, a.z / l);
};

const [STEPS, SIDES] = [6, 6];
/**
 * A lock of fur from `root` to the point of its `tip`: widest where it grows,
 * lying flat against `face` (the way its broad side looks) and bowed by `curl`.
 */
function lock(root: Vec, tip: Vec, face: Vec, width: number, curl = vec(0, 0, 0), thick = 0.5) {
  const bend = vec(
    (root.x + tip.x) / 2 + curl.x,
    (root.y + tip.y) / 2 + curl.y,
    (root.z + tip.z) / 2 + curl.z,
  );
  const at = (s: number) =>
    vec(
      (1 - s) ** 2 * root.x + 2 * s * (1 - s) * bend.x + s * s * tip.x,
      (1 - s) ** 2 * root.y + 2 * s * (1 - s) * bend.y + s * s * tip.y,
      (1 - s) ** 2 * root.z + 2 * s * (1 - s) * bend.z + s * s * tip.z,
    );
  const rings = span(0, 1, STEPS).map((s) => {
    const c = at(s);
    const along = unit(sub(at(Math.min(1, s + 0.05)), at(Math.max(0, s - 0.05))));
    const side = unit(cross(along, face));
    const out = unit(cross(side, along));
    const half = width * (1 - s ** 1.35);
    return Array.from({ length: SIDES }, (_, k) => {
      const a = (k / SIDES) * Math.PI * 2;
      const [w, t] = [half * Math.cos(a), half * thick * Math.sin(a)];
      return vec(
        c.x + side.x * w + out.x * t,
        c.y + side.y * w + out.y * t,
        c.z + side.z * w + out.z * t,
      );
    });
  });
  const faces: Vec[][] = [];
  for (let i = 0; i < STEPS; i++) {
    for (let k = 0; k < SIDES; k++) {
      const n = (k + 1) % SIDES;
      const quad = [rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]];
      faces.push(i === STEPS - 1 ? quad.slice(0, 3) : quad);
    }
  }
  return faces;
}

/** A little unevenness, the same every time: -1 to 1 for lock `i` of a row. */
function stray(i: number, seed = 0) {
  const v = 43758.5453 * Math.sin(12.9898 * (i + 1) + 78.233 * (seed + 1));
  return 2 * (v - Math.floor(v)) - 1;
}

const FRONT = vec(0, 0, -1);
const CHIN = 40;

// The ruff, in three rows from the chin back, each longer and darker than
// the one before it, and longest under the middle.
type Row = {
  z: number;
  top: number;
  from: number;
  step: number;
  count: number;
  width: number;
};
const row = (
  { z, top, from, step, count, width }: Row,
  length: number,
  fan: number,
  seed: number,
) =>
  Array.from({ length: count }, (_, i) => {
    const x = from + step * i;
    // Long and short locks by turns, a little wild.
    const reach =
      length * (0.66 + 0.2 * (1 - Math.abs(x) / 45) + (i % 2 ? 0.14 : 0) + 0.1 * stray(i, seed));
    return lock(
      vec(x, top, z),
      vec(x * fan + 4 * stray(i, seed + 3), CHIN + reach, z - 1.5),
      FRONT,
      width * (1 + 0.15 * stray(i, seed + 5)),
      vec(3 * stray(i, seed + 9), 0, -1),
    );
  }).flat();
const ruff = {
  front: row({ z: -41.6, top: 36, from: -39, step: 7.8, count: 11, width: 5.6 }, 24, 1.15, 0),
  middle: row({ z: -31, top: 38.5, from: -36, step: 9, count: 9, width: 6.6 }, 30, 1.26, 1),
  back: row({ z: -19, top: 39, from: -39, step: 13, count: 7, width: 8.6 }, 30, 1.3, 2),
  // Round each side of the jaw, a few locks hang outward.
  sides: pair(
    [-34, -23, -12].flatMap((z, i) =>
      lock(
        vec(43, 36.5, z),
        vec(53 + 2 * stray(i, 7), 58 + 5 * stray(i, 8), z + 3),
        vec(1, 0, 0),
        6.5,
        vec(4, 0, 0),
      ),
    ),
  ),
};

// The fur at the jaw's edge that the ruff hangs from: a roll along the chin
// and back along both sides.
const CORNER = vec(44, 37.5, -40.5);
const jaw = [
  ...tube([vec(-CORNER.x, CORNER.y, -41.5), vec(CORNER.x, CORNER.y, -41.5)], [2.8, 2.8], 8),
  ...pair([
    ...tube(
      [CORNER, vec(CORNER.x, CORNER.y, -24), vec(CORNER.x, CORNER.y, -6)],
      [2.8, 2.8, 1.2],
      8,
    ),
    ...ball(CORNER, 2.9, 1, 6, 8),
  ]),
];

// The right sideburn: locks bristling out of the cheek, drooping more the
// lower they sit, in a front and a back layer.
const burn = (z: number, from: number, count: number, width: number, seed: number) =>
  Array.from({ length: count }, (_, i) => {
    const y = from + 9 * i;
    const out = 61 - 0.9 * (i - 1) ** 2 + 1.5 * stray(i, seed);
    return lock(
      vec(41.5, y, z),
      vec(out, y + 4 + 2.2 * i, z + 2),
      FRONT,
      width,
      vec(2, -3, 0),
      0.7,
    );
  }).flat();
const burns = {
  front: burn(-35.5, -9, 5, 4.9, 4),
  back: burn(-28.5, -4.5, 4, 5.4, 5),
};

// The right ear: a tall cupped triangle, leaning out and turned a little away
// from the middle.
const EAR = vec(22.5, -38.5, -10);
const [HEIGHT, WIDTH, CUP] = [27, 11.5, 0.42];
const [LEAN, TURN] = [0.13, 0.28];
const UP = vec(Math.sin(LEAN), -Math.cos(LEAN), 0.08);
const ACROSS = vec(Math.cos(TURN), 0, Math.sin(TURN));
const BACK = vec(-Math.sin(TURN), 0, Math.cos(TURN));
const outline = (u: number) => WIDTH * (1 - u ** 1.5) ** 0.9;

/** A point of the ear's cup: `u` up it, `across` in units from its middle, `lift` toward the front. */
function onEar(u: number, across: number, lift = 0): Vec {
  const half = outline(u);
  const x = Math.max(-1, Math.min(1, across / (half || 1)));
  const depth = CUP * half * Math.sqrt(1 - x * x) - lift;
  return vec(
    EAR.x + UP.x * HEIGHT * u + ACROSS.x * across + BACK.x * depth,
    EAR.y + UP.y * HEIGHT * u + ACROSS.y * across + BACK.y * depth,
    EAR.z + UP.z * HEIGHT * u + ACROSS.z * across + BACK.z * depth,
  );
}

/** A patch of the cup `scale` of the ear's size, standing on its base. */
function patch(scale: number, top: number, lift: number, rows: number, cols: number) {
  const at = (i: number, k: number) => {
    const v = i / rows;
    return onEar(top * v, -scale * outline(v) * Math.cos((k / cols) * Math.PI), lift);
  };
  const faces: Vec[][] = [];
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < cols; k++) {
      const quad = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
      faces.push(i === rows - 1 ? quad.slice(0, 3) : quad);
    }
  }
  return faces;
}

// The ear's thick edge: up one side, over the tip and down the other.
const edge = [
  ...span(0, 1, 10).map((u) => onEar(u, -outline(u))),
  ...span(1, 0, 10)
    .slice(1)
    .map((u) => onEar(u, outline(u))),
];
const ear = {
  shell: patch(1, 1, 0, 10, 8),
  rim: tube(
    edge,
    edge.map((_, i) => 1.9 - 0.8 * Math.sin((Math.PI * i) / (edge.length - 1))),
    6,
  ),
  inside: patch(0.7, 0.82, 0.7, 8, 6),
  // Pale fur growing up out of the ear.
  fur: [
    [-0.5, 0.46, 2.6],
    [0, 0.6, 3],
    [0.5, 0.42, 2.4],
    [-0.2, 0.3, 2],
    [0.25, 0.34, 2],
  ].flatMap(([a, u, width]) =>
    lock(
      onEar(0.02, a * 0.8 * WIDTH, 1.8),
      onEar(u, a * 0.45 * WIDTH, 2.6),
      vec(-BACK.x, 0, -BACK.z),
      width,
      vec(0, 0, -1.2),
      0.3,
    ),
  ),
};

// A tuft on the brow, between the ears.
const tuft = [
  [-5, -3, -50.5, 3.4],
  [0.5, 1.5, -53.5, 3.8],
  [5.5, 5, -50, 3.2],
  [-1, -5.5, -47, 2.8],
].flatMap(([x, tx, ty, width]) =>
  lock(vec(x, -38.5, -31), vec(tx * 1.6, ty, -40), FRONT, width, vec(0, -2, 3), 0.7),
);

// Fangs, set in the fur of the jaw under the screen.
const FANG: [number, number][] = [
  [0, -0.8],
  [1.5, -0.5],
  [2.2, 0.6],
  [2.05, 3.5],
  [1.3, 7.5],
  [0.5, 10],
  [0, 11],
];
const fangs = pair(lathe(FANG, vec(10, 36.2, -45), 12));

const [LIGHT, MID, DARK, DARKEST] = ["#643820", "#55301c", "#472817", "#3a2012"];
const { matte: MATTE } = FINISH;
const fur = (color: string, shapes: Vec[][], part?: string) => ({
  ...(part && { part }),
  color,
  finish: MATTE,
  smooth: true,
  shapes,
});

export default costume({
  parts: {
    ruff: {},
    burnR: { origin: [44, 12, -32] },
    burnL: { origin: [-44, 12, -32] },
    earL: {},
    earR: {},
  },
  pieces: [
    fur(DARKEST, ruff.back, "ruff"),
    fur(DARK, ruff.middle, "ruff"),
    fur(MID, ruff.sides, "ruff"),
    fur(LIGHT, ruff.front, "ruff"),
    fur(MID, jaw),
    fur(LIGHT, burns.front, "burnR"),
    fur(DARK, burns.back, "burnR"),
    fur(LIGHT, mirror(burns.front), "burnL"),
    fur(DARK, mirror(burns.back), "burnL"),
    ...(["earR", "earL"] as const).flatMap((part) => {
      const side = (shapes: Vec[][]) => (part === "earR" ? shapes : mirror(shapes));
      return [
        fur("#925430", side(ear.shell), part),
        fur("#7a4526", side(ear.rim), part),
        fur("#452515", side(ear.inside), part),
        fur("#e2c29c", side(ear.fur), part),
      ];
    }),
    fur("#7a4526", tuft),
    { color: "#fff8e8", smooth: true, shapes: fangs },
  ],
});
