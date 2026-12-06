import type { Vec } from "../costume-rig.ts";
import {
  blob,
  costume,
  FINISH,
  lathe,
  mirror,
  pair,
  rotate,
  span,
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// Dracula: a velvet cape collar lined in red satin that wraps the back of the
// head and climbs to a point on each side, a glossy bow tie under the chin and
// a gold medallion hanging from its knot.

/** Quads between successive rings of points; each ring is a closed loop unless `open`. */
function loft(rings: Vec[][], open = false) {
  const faces: Vec[][] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const [a, b] = [rings[i], rings[i + 1]];
    for (let k = 0; k < a.length - (open ? 1 : 0); k++) {
      const n = (k + 1) % a.length;
      faces.push([a[k], a[n], b[n], b[k]]);
    }
  }
  return faces;
}

// The collar, by angle round the head (0 straight behind, ±REACH at its front
// corners) and by `s`, root to rim. The motion bends it between the same root
// and rim radii (see `drac` in costume-motion.ts).
const REACH = 1.78;
const POINT = 1.5;
const BASE = 37.5;
const THICK = 0.7;

const root = (a: number) =>
  (Math.abs(Math.sin(a) / 45) ** 10 + Math.abs(Math.cos(a) / 41) ** 10) ** -0.1;
const rim = (a: number) => Math.hypot(68 * Math.sin(a), 10 + 49 * Math.cos(a));
/** How high the collar stands: low behind the head, tallest at its points. */
const rise = (a: number) => 30 + 52 * Math.min(1, Math.abs(a) / POINT) ** 1.7;
/** Past its points the collar is cut back in a slant down to the root. */
const cut = (a: number) =>
  Math.max(0.03, 1 - Math.max(0, (Math.abs(a) - POINT) / (REACH - POINT)) ** 1.3);

// Root to rim the collar swells out like a bowl, then flares at the top.
const bez = (p: number[], s: number) =>
  3 * p[0] * s * (1 - s) ** 2 + 3 * p[1] * s * s * (1 - s) + s ** 3;
function collarAt(a: number, s: number): Vec {
  const r = root(a) + (rim(a) - root(a)) * bez([0.52, 0.8], s);
  return vec(r * Math.sin(a), BASE - rise(a) * bez([0.04, 0.6], s), r * Math.cos(a));
}

/** The collar's surface, pushed `offset` out along its normal (in, if negative). */
function shell(a: number, s: number, offset: number): Vec {
  const p = collarAt(a, s);
  const [a0, a1] = [collarAt(a - 0.01, s), collarAt(a + 0.01, s)];
  const [s0, s1] = [collarAt(a, Math.max(0, s - 0.01)), collarAt(a, s + 0.01)];
  const u = vec(a1.x - a0.x, a1.y - a0.y, a1.z - a0.z);
  const v = vec(s1.x - s0.x, s1.y - s0.y, s1.z - s0.z);
  const n = vec(u.y * v.z - u.z * v.y, u.z * v.x - u.x * v.z, u.x * v.y - u.y * v.x);
  const k = -offset / (Math.hypot(n.x, n.y, n.z) || 1);
  return vec(p.x + n.x * k, p.y + n.y * k, p.z + n.z * k);
}

const AROUND = span(-REACH, REACH, 48);
const UP = span(0, 1, 12);
const sheet = (offset: number) =>
  loft(
    AROUND.map((a) => UP.map((s) => shell(a, s * cut(a), offset))),
    true,
  );

// Piping along the rim and down both cut edges.
const edge = AROUND.map((a) => collarAt(a, cut(a)));
const piping = tube(
  edge,
  edge.map(() => 1.15),
  6,
);
// A line of trim on the outside, just under the rim.
const trimLine = AROUND.map((a) => shell(a, 0.84 * cut(a), THICK));
const trim = tube(
  trimLine,
  trimLine.map(() => 0.55),
  5,
);
// A rolled seam where the collar meets the head.
const seamLine = AROUND.map((a) => collarAt(a, 0));
const seam = tube(
  seamLine,
  seamLine.map(() => 1.4),
  5,
);

// The bow tie's right wing: flat loops of satin, pinched at the knot and
// pleated near it, rounding off at the tip.
const BOW = vec(0, 44, -44.2);
const ROUND = span(0, Math.PI * 2, 16).slice(0, -1);
function wingRing(x: number, tall: number, deep: number, pleat: number) {
  return ROUND.map((t) => {
    const [c, s] = [Math.cos(t), Math.sin(t)];
    const fold = 1 + pleat * Math.cos(3 * Math.PI * s);
    return vec(x, BOW.y + tall * s, BOW.z - deep * c * fold);
  });
}
const wing = loft([
  ...span(0, 1, 12).map((u) =>
    wingRing(
      3 + 27 * u,
      3.4 + 8.4 * Math.sin((u * Math.PI) / 2) ** 0.8,
      1.9 + 1.7 * Math.sin(Math.PI * u) ** 0.7,
      0.3 * (1 - u),
    ),
  ),
  ...span(0, 1, 5)
    .slice(1)
    .map((u) => {
      const k = Math.max(0.04, Math.cos((u * Math.PI) / 2));
      return wingRing(30 + 2.4 * Math.sin((u * Math.PI) / 2), 11.8 * k, 1.9 * k, 0);
    }),
]);

// The medallion hangs face on: a coin with a raised rim, a ruby set in it.
const COIN = vec(0, 60.5, -43.2);
const coin = rotate(
  lathe(
    [
      [0, -1.2],
      [3.6, -1.2],
      [4.3, -0.7],
      [4.9, -1.5],
      [5.9, -1.5],
      [6.4, -0.9],
      [6.4, 0.6],
      [5.8, 1.2],
      [0, 1.2],
    ],
    COIN,
    24,
  ),
  COIN,
  Math.PI / 2,
);
const LOOP = vec(0, 52.6, -43.2);
const loop = rotate(torus(LOOP, 1.9, 0.55, 16, 6), LOOP, Math.PI / 2);

const { gloss: GLOSS, matte: MATTE, polished: POLISHED } = FINISH;

export default costume({
  parts: { collar: {} },
  pieces: [
    {
      part: "collar",
      color: "#3a2350",
      finish: MATTE,
      smooth: true,
      shapes: sheet(THICK),
    },
    {
      part: "collar",
      color: "#c2173a",
      finish: GLOSS,
      smooth: true,
      shapes: sheet(-THICK),
    },
    {
      part: "collar",
      color: "#6b4a8e",
      finish: GLOSS,
      smooth: true,
      shapes: [...piping, ...trim],
    },
    {
      part: "collar",
      color: "#2c1a3e",
      finish: MATTE,
      smooth: true,
      shapes: seam,
    },
    // A gold stud pins each front corner of the collar.
    {
      part: "collar",
      color: "#e9b949",
      finish: POLISHED,
      smooth: true,
      shapes: pair(blob(vec(46.6, BASE - 1, -8.6), 1.6, 2.6, 2.6, 6, 10)),
    },
    {
      color: "#e2244a",
      finish: GLOSS,
      smooth: true,
      shapes: [...wing, ...mirror(wing)],
    },
    {
      color: "#aa1436",
      finish: GLOSS,
      smooth: true,
      shapes: blob(vec(0, BOW.y, BOW.z - 0.4), 4.6, 6.2, 3.6, 8, 14),
    },
    {
      color: "#e9b949",
      finish: POLISHED,
      smooth: true,
      shapes: [...coin, ...loop],
    },
    {
      color: "#b0122e",
      finish: GLOSS,
      smooth: true,
      shapes: blob(vec(COIN.x, COIN.y, COIN.z - 0.9), 2.7, 2.7, 1.5, 6, 12),
    },
  ],
});
