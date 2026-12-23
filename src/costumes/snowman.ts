import { around, sleeve } from "../costume-parts.ts";
import { blob, costume, FINISH, lathe, span, vec } from "../costume-shapes.ts";

// Lil Snowy: a snowman in a small silk top hat with a red ribbon, and a red
// checked scarf under the chin, knotted at its left with two ends hanging.

const TAU = Math.PI * 2;
const TOP = vec(0, 0, 0);

const BRIM: [number, number][] = [
  [15, -39.6],
  [23, -39.8],
  [24.6, -41],
  [24.6, -42.2],
  [23, -43],
  [16.2, -43],
];
const CROWN: [number, number][] = [
  [15.6, -43],
  [15.4, -52],
  [15.8, -62],
  [16.6, -69],
  [16, -70],
  [0, -70],
];
const RIBBON: [number, number][] = [
  [16, -43],
  [16.4, -43.4],
  [16.2, -50.4],
  [15.6, -50.8],
];

// The scarf's checks: where two dark stripes cross it's darkest.
const CHECKS = ["#d63039", "#b3262e", "#8c1c24"];
const [AROUND, SIDES] = [104, 16];
const stripe = (i: number) => (Math.floor(i / 2) % 2 ? 1 : 0);
const checked = (faces: ReturnType<typeof sleeve>, sides: number, shade: number) =>
  faces.filter((_, n) => stripe(Math.floor(n / sides)) + stripe(n % sides) === shade);

const wrap = sleeve(span(0, 1, AROUND), SIDES, (u, k) => {
  const b = (k / SIDES) * TAU;
  return around(u, 4.2 * Math.cos(b), 39 + 6.8 * Math.sin(b));
});

const KNOT = vec(-43, 40, -43);
/** A hanging end: flat, `lean` across as it falls. */
const end = (lean: number, drop: number, back: number) =>
  sleeve(span(0, 1, 16), 8, (v, k) => {
    const b = (k / 8) * TAU;
    const wide = 3.6 + 2.6 * v;
    return vec(
      KNOT.x + lean * v + wide * Math.cos(b),
      KNOT.y + drop * v,
      KNOT.z + back + 1.4 * Math.sin(b),
    );
  });
const ends = [end(-7, 26, 0), end(6, 22, 2)];
// Close each end off with its last ring.
const hems = ends.map((faces) => faces.slice(-8).map((face) => face[3]));

const { gloss: GLOSS, matte: MATTE } = FINISH;
const silk = { part: "hat", finish: GLOSS, smooth: true };

export default costume({
  parts: {
    hat: { origin: [0, -40, 0], uniform: true },
    scarf: { origin: [KNOT.x, KNOT.y, KNOT.z] },
    snow: {},
  },
  pieces: [
    { ...silk, color: "#26262d", shapes: [...lathe(BRIM, TOP, 36), ...lathe(CROWN, TOP, 36)] },
    { ...silk, color: "#d63039", finish: MATTE, shapes: lathe(RIBBON, TOP, 36) },
    ...CHECKS.map((color, shade) => ({
      color,
      finish: MATTE,
      smooth: true,
      shapes: checked(wrap, SIDES, shade),
    })),
    ...CHECKS.map((color, shade) => ({
      part: "scarf",
      color,
      finish: MATTE,
      smooth: true,
      shapes: ends.flatMap((faces) => checked(faces, 8, shade)),
    })),
    { part: "scarf", color: CHECKS[1], finish: MATTE, shapes: hems },
    {
      part: "scarf",
      color: CHECKS[0],
      finish: MATTE,
      smooth: true,
      shapes: blob(KNOT, 7.4, 7, 5.4, 10, 16),
    },
    // Filled in by the falling-snow motion (see costume-motion.ts).
    { part: "snow", color: "#f4f8ff", shapes: [] },
  ],
});
