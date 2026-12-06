import type { Vec } from "../costume-rig.ts";
import { ball, costume, FINISH, rotate, span, tube, vec } from "../costume-shapes.ts";

// A slice of pumpkin pie with its tip toward the viewer and the crust at the
// back, propped up so its top faces the camera: a pastry shell that slopes out
// like its tin, a crimped rim, smooth custard dusted with nutmeg, and a piped
// swirl of cream.

const TAU = Math.PI * 2;
const TIP = vec(0, 0, -32);
const HALF = 25 * (Math.PI / 180);
const TILT = 0.3;
const TURN = 0.3;

// Heights: the underside, the top of the pastry base, the top of the custard.
const [BOTTOM, BASE, TOP] = [-40.2, -42.4, -50.5];
// How far out the shell reaches at its foot and at its rim, and the custard inside it.
const [FOOT, RIM, INSIDE] = [55, 60, 57];

/** A point of the slice: `r` out from the tip, `a` across it from the middle, at height `y`. */
const at = (r: number, a: number, y: number) =>
  vec(TIP.x + r * Math.sin(a), y, TIP.z + r * Math.cos(a));

const place = (shapes: Vec[][]) =>
  rotate(rotate(shapes, at(0, 0, BOTTOM), TILT), vec(0, 0, 0), 0, TURN, 0);

const ARC = span(-HALF, HALF, 16);

// The shell's wall slopes out from its foot to the rim.
const WALL: [number, number][] = [
  [FOOT, BOTTOM],
  [FOOT + 2.6, BOTTOM - 3],
  [RIM - 0.6, TOP + 2.6],
  [RIM, TOP],
];
const underside = [at(0, 0, BOTTOM), ...ARC.map((a) => at(FOOT, a, BOTTOM))];
const wall = WALL.slice(0, -1).flatMap(([r, y], i) => {
  const [nr, ny] = WALL[i + 1];
  return ARC.slice(0, -1).map((a, k) => [
    at(r, a, y),
    at(r, ARC[k + 1], y),
    at(nr, ARC[k + 1], ny),
    at(nr, a, ny),
  ]);
});

// The two cut faces: pastry along the bottom and up the back, custard above.
const cut = (outline: [number, number][]) =>
  [-HALF, HALF].map((a) => outline.map(([r, y]) => at(r, a, y)));
const cutPastry = cut([[0, BOTTOM], ...WALL, [INSIDE, TOP], [INSIDE - 3, BASE], [0, BASE]]);
const cutCustard = cut([
  [0, BASE],
  [INSIDE - 3, BASE],
  [INSIDE, TOP],
  [0, TOP],
]);

/** The custard's surface at `r` and `a`: sunk a little in the middle, faintly rippled. */
const skin = (r: number, a: number) =>
  TOP + 0.8 * Math.sin((Math.PI * r) / INSIDE) ** 2 + 0.2 * Math.sin(r / 3.5 + 7 * a);
const RINGS = span(0, INSIDE + 0.6, 7).slice(1);
const ACROSS = span(-HALF, HALF, 8);
const custard = [
  ...ACROSS.slice(0, -1).map((a, k) => [
    at(0, 0, TOP),
    at(RINGS[0], a, skin(RINGS[0], a)),
    at(RINGS[0], ACROSS[k + 1], skin(RINGS[0], ACROSS[k + 1])),
  ]),
  ...RINGS.slice(0, -1).flatMap((r, i) =>
    ACROSS.slice(0, -1).map((a, k) => {
      const [nr, na] = [RINGS[i + 1], ACROSS[k + 1]];
      return [
        at(r, a, skin(r, a)),
        at(r, na, skin(r, na)),
        at(nr, na, skin(nr, na)),
        at(nr, a, skin(nr, a)),
      ];
    }),
  ),
];

// The rim: a roll of pastry along the back, pinched into flutes.
const FLUTES = 9;
const rim = span(0, 1, 45);
const pinch = (u: number) => Math.cos(u * FLUTES * TAU);
const rimGirth = (u: number) => 2.8 + 0.8 * pinch(u);
const rimAt = (u: number) => at(RIM - 1.6 + 0.9 * pinch(u), -HALF + 2 * HALF * u, TOP - 0.9);

// A little nutmeg dusted over the custard.
const dust = Array.from({ length: 18 }, (_, k) => {
  const r = 15 + ((k * 37) % 38);
  const a = -HALF * 0.8 + ((k * 0.61) % 1) * 1.6 * HALF;
  const size = 0.55 + 0.35 * ((k * 0.37) % 1);
  return Array.from({ length: 5 }, (_, j) => {
    const b = (j / 5) * TAU + k;
    const c = at(r, a, 0);
    return vec(c.x + size * Math.cos(b), skin(r, a) - 0.25, c.z + size * Math.sin(b));
  });
});

// The cream: piped from a star nozzle, so its ridges twist as it rises to a
// tip that leans over.
const CREAM = vec(0, TOP + 0.6, 0);
const [LAYERS, SIDES, HEIGHT] = [16, 24, 17];
const onCream = (i: number, k: number) => {
  const h = i / LAYERS;
  const a = (k / SIDES) * TAU;
  const girth =
    (0.5 + 9.8 * (1 - h) ** 0.7 * (1 + 0.1 * Math.sin(h * TAU * 2.5))) * Math.min(1, 0.8 + 5 * h);
  const r = girth * (1 + 0.2 * Math.cos(6 * a + 9 * h));
  return vec(
    CREAM.x + 3 * h ** 3 + r * Math.cos(a),
    CREAM.y - HEIGHT * h ** 0.9,
    CREAM.z + r * Math.sin(a),
  );
};
const swirl: Vec[][] = [];
for (let i = 0; i < LAYERS - 1; i++) {
  for (let k = 0; k < SIDES; k++) {
    const n = (k + 1) % SIDES;
    swirl.push([onCream(i, k), onCream(i, n), onCream(i + 1, n), onCream(i + 1, k)]);
  }
}
const peak = vec(CREAM.x + 3.6, CREAM.y - HEIGHT, CREAM.z);
for (let k = 0; k < SIDES; k++) {
  swirl.push([onCream(LAYERS - 1, k), onCream(LAYERS - 1, (k + 1) % SIDES), peak]);
}

const [[cream]] = place([[CREAM]]);
const { matte: MATTE } = FINISH;

export default costume({
  parts: { cream: { origin: [cream.x, cream.y, cream.z] } },
  pieces: [
    { color: "#dba35c", finish: MATTE, smooth: true, shapes: place(wall) },
    { color: "#e3b272", finish: MATTE, shapes: place([underside, ...cutPastry]) },
    {
      color: "#c98338",
      finish: MATTE,
      smooth: true,
      shapes: place([
        ...tube(rim.map(rimAt), rim.map(rimGirth), 8),
        ...ball(rimAt(0), rimGirth(0), 1, 4, 8),
        ...ball(rimAt(1), rimGirth(1), 1, 4, 8),
      ]),
    },
    { color: "#c8601b", smooth: true, shapes: place(custard) },
    { color: "#d6722a", shapes: place(cutCustard) },
    { color: "#6f3613", finish: MATTE, shapes: place(dust) },
    { part: "cream", color: "#fffdf7", smooth: true, shapes: place(swirl) },
  ],
});
