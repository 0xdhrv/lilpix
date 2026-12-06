import type { Vec } from "../costume-rig.ts";
import { ball, costume, FINISH, lathe, span, torus, tube, vec } from "../costume-shapes.ts";

// A witch's hat in soft felt: a wide brim that lifts at the sides, its rolled
// edge stitched round, and a tall crown that creases where it flops over to a
// crooked tip. A satin band with a polished buckle sits at its foot. The crown
// is one part, `cone`, which the motion sways from the band up.

const TAU = Math.PI * 2;
// The hat stands on the middle of the head's top.
const AXIS = vec(0, 0, 3);
const FLOOR = -41.6;

// The crown's spine, band to tip, and its radius at each point.
const SPINE = [
  vec(0, -40, 3),
  vec(0, -58, 3),
  vec(0, -66, 3),
  vec(1.4, -73.1, 3.4),
  vec(5.8, -78.9, 3.9),
  vec(12.6, -82.1, 4.5),
  vec(20.2, -82.5, 5.2),
  vec(26.8, -79.1, 6),
  vec(30.2, -73.9, 6.6),
  vec(29.4, -70.4, 6.9),
];
const GIRTH = [26.5, 20.5, 16.4, 12.4, 9.2, 6.8, 4.8, 3.1, 1.7, 0.7];

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** A smooth curve through the points (Catmull-Rom), at `u` counted in points. */
function through(points: Vec[], u: number) {
  const at = (i: number) => points[Math.min(points.length - 1, Math.max(0, i))];
  const i = Math.min(points.length - 2, Math.floor(u));
  const t = u - i;
  const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
  const mix = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - 3 * c + d - a) * t ** 3);
  return vec(mix(a.x, b.x, c.x, d.x), mix(a.y, b.y, c.y, d.y), mix(a.z, b.z, c.z, d.z));
}

/** The crown's radius at `u` along its spine, facing `a` round it: felt, so never quite round. */
function felt(u: number, a: number) {
  const i = Math.min(GIRTH.length - 2, Math.floor(u));
  const r = lerp(GIRTH[i], GIRTH[i + 1], u - i);
  // Soft dents up the cone, and folds across it where it bends over.
  const dents = 0.035 * Math.sin(3 * a + 1.1 * u) * smooth((u - 1.1) / 0.8) * smooth((7 - u) / 2);
  const folds = 0.07 * Math.sin(5.2 * u + 0.6) * smooth((u - 2) / 0.8) * smooth((8 - u) / 1.5);
  return r * (1 + dents + folds * (0.6 + 0.4 * Math.cos(a - 0.5)));
}

const [RINGS, SIDES] = [38, 24];
const crown: Vec[][] = [];
{
  const last = SPINE.length - 1;
  const ring = (i: number) => {
    const u = (i / RINGS) ** 0.85 * last;
    const [p, q] = [
      through(SPINE, Math.max(0, u - 0.05)),
      through(SPINE, Math.min(last, u + 0.05)),
    ];
    const c = through(SPINE, u);
    const l = Math.hypot(q.x - p.x, q.y - p.y);
    // Across the spine: one way in the plane it bends in, the other front to back.
    const [ux, uy] = [-(q.y - p.y) / l, (q.x - p.x) / l];
    return Array.from({ length: SIDES }, (_, k) => {
      const a = (k / SIDES) * TAU;
      const r = felt(u, a);
      return vec(c.x - ux * r * Math.cos(a), c.y - uy * r * Math.cos(a), c.z + r * Math.sin(a));
    });
  };
  for (let i = 0; i < RINGS; i++) {
    const [a, b] = [ring(i), ring(i + 1)];
    for (let k = 0; k < SIDES; k++) {
      const n = (k + 1) % SIDES;
      crown.push([a[k], a[n], b[n], b[k]]);
    }
  }
}
const TIP = SPINE[SPINE.length - 1];

// The brim: flat on the head, then lifting to its edge, most at the sides.
const BRIM = { inner: 20, x: 68, z: 57, thick: 1.5 };
const reach = (a: number) =>
  (1 + 0.02 * Math.sin(2 * a + 1)) / Math.hypot(Math.cos(a) / BRIM.x, Math.sin(a) / BRIM.z);
const lift = (a: number) => 2.2 + 5.6 * Math.cos(a) ** 2 + 1.1 * Math.sin(3 * a + 0.7);
/** A point of the brim: `t` from the crown (0) to the edge (1), `a` round the hat, `drop` below its top. */
function onBrim(t: number, a: number, drop = 0) {
  const r = lerp(BRIM.inner, reach(a), t);
  const y = FLOOR - lift(a) * smooth((t - 0.45) / 0.55) ** 1.4 + drop;
  return vec(AXIS.x + r * Math.cos(a), y, AXIS.z + r * Math.sin(a));
}
const ROUND = 48;
function sheet(steps: number[], drop: number) {
  const faces: Vec[][] = [];
  for (let i = 0; i < steps.length - 1; i++) {
    for (let k = 0; k < ROUND; k++) {
      const [a, b] = [(k / ROUND) * TAU, ((k + 1) / ROUND) * TAU];
      faces.push([
        onBrim(steps[i], a, drop),
        onBrim(steps[i], b, drop),
        onBrim(steps[i + 1], b, drop),
        onBrim(steps[i + 1], a, drop),
      ]);
    }
  }
  return faces;
}
// The edge is rolled over: a welt all the way round.
const welt: Vec[][] = [];
for (let k = 0; k < ROUND; k++) {
  const ring = (a: number) => {
    const c = onBrim(1, a, BRIM.thick / 2);
    return span(0, TAU, 6).map((b) => {
      const out = 1.15 * Math.cos(b);
      return vec(c.x + out * Math.cos(a), c.y + 1.15 * Math.sin(b), c.z + out * Math.sin(a));
    });
  };
  const [a, b] = [ring((k / ROUND) * TAU), ring(((k + 1) / ROUND) * TAU)];
  for (let n = 0; n < 6; n++) welt.push([a[n], a[n + 1], b[n + 1], b[n]]);
}
// A row of stitches just inside it.
const STITCHES = 46;
const stitches = Array.from({ length: STITCHES }, (_, k) => {
  const a = (k / STITCHES) * TAU;
  const ends = [onBrim(0.94, a, -0.25), onBrim(0.94, a + 0.55 * (TAU / STITCHES), -0.25)];
  return tube(ends, [0.42, 0.42], 4);
}).flat();

// The band wraps the foot of the crown, piped at both edges.
const BAND = { top: -56.5, bottom: -42.6, proud: 0.7 };
const foot = (y: number) => lerp(GIRTH[0], GIRTH[1], (SPINE[0].y - y) / (SPINE[0].y - SPINE[1].y));
const band = lathe(
  span(BAND.top, BAND.bottom, 4).map((y): [number, number] => [foot(y) + BAND.proud, y]),
  AXIS,
  40,
);
const piping = [BAND.top, BAND.bottom].flatMap((y) =>
  torus(vec(AXIS.x, y, AXIS.z), foot(y) + BAND.proud, 0.75, 36, 5),
);

// The buckle: a rounded frame bent to the band, with a prong across it.
const BUCKLE = {
  y: (BAND.top + BAND.bottom) / 2,
  wide: 9,
  tall: 6.4,
  round: 2.4,
};
/** A point `x` across the front of the band at height `y`, `proud` of it. */
const onBand = (x: number, y: number, proud: number) =>
  vec(x, y, AXIS.z - Math.sqrt((foot(y) + BAND.proud + proud) ** 2 - x * x));
const frame = [
  ...span(0, BUCKLE.wide - BUCKLE.round, 4).map((x) => [x, -BUCKLE.tall]),
  ...span(-90, 0, 4)
    .slice(1)
    .map((d) => [
      BUCKLE.wide - BUCKLE.round + BUCKLE.round * Math.cos((d * Math.PI) / 180),
      -BUCKLE.tall + BUCKLE.round + BUCKLE.round * Math.sin((d * Math.PI) / 180),
    ]),
];
// A quarter of the frame, turned and flipped round the other three corners.
const loop = [
  ...frame,
  ...frame.map(([x, y]) => [x, -y]).reverse(),
  ...frame.map(([x, y]) => [-x, -y]).slice(1),
  ...frame.map(([x, y]) => [-x, y]).reverse(),
].map(([x, y]) => onBand(x, BUCKLE.y + y, 1.5));
const prong = span(-BUCKLE.wide, BUCKLE.wide + 0.6, 6).map((x) => onBand(x, BUCKLE.y, 2.5));

const FELT = "#31244a";
const { matte: MATTE, gloss: GLOSS, polished: POLISHED } = FINISH;

export default costume({
  parts: { cone: {} },
  pieces: [
    {
      part: "cone",
      color: FELT,
      finish: MATTE,
      smooth: true,
      shapes: [...crown, ...ball(TIP, 0.75, 1, 4, 8)],
    },
    {
      color: FELT,
      finish: MATTE,
      smooth: true,
      shapes: sheet(span(0, 1, 8), 0),
    },
    {
      color: "#3f2c5d",
      finish: MATTE,
      smooth: true,
      shapes: sheet(span(0.25, 1, 4), BRIM.thick),
    },
    {
      color: "#291e3d",
      finish: MATTE,
      smooth: true,
      shapes: welt,
    },
    { color: "#8f7bb8", finish: MATTE, shapes: stitches },
    { color: "#7c54c2", finish: GLOSS, smooth: true, shapes: band },
    { color: "#4f3391", finish: GLOSS, smooth: true, shapes: piping },
    {
      color: "#f6c85a",
      finish: POLISHED,
      smooth: true,
      shapes: [
        ...tube(
          loop,
          loop.map(() => 1.5),
          8,
        ),
        ...tube(
          prong,
          prong.map((_, i) => (i === prong.length - 1 ? 0.3 : 0.75)),
          6,
        ),
        ...ball(prong[0], 1.5, 1, 5, 8),
      ],
    },
  ],
});
