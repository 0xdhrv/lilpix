import type { Vec } from "../costume-rig.ts";
import { ball, bezier, costume, FINISH, lathe, span, tube, vec } from "../costume-shapes.ts";

// An acorn: the head is the nut, under a domed cap shingled with scales, a
// curved stem with an oak leaf still on it, and the nut's polished point below.

const TAU = Math.PI * 2;
const TOP = vec(0, 0, 0);

// Squared off like the head, so the cap covers its corners.
const squircle = (a: number) => (Math.abs(Math.cos(a)) ** 4 + Math.abs(Math.sin(a)) ** 4) ** -0.25;

const cross = (a: Vec, b: Vec) =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const unit = (p: Vec) => {
  const l = Math.hypot(p.x, p.y, p.z);
  return vec(p.x / l, p.y / l, p.z / l);
};
const toward = (a: Vec, b: Vec) => unit(vec(b.x - a.x, b.y - a.y, b.z - a.z));

// The cap: a quarter ellipse from its crown down to the rim, then a lip that
// rolls under.
const DOME = { wide: 47.6, tall: 24, y: -35.5 };
const CAP: [number, number][] = [
  [40.5, -33.2],
  [45.4, -33.2],
  [47.1, -34.1],
  ...span(Math.PI / 2, 0, 10).map((phi): [number, number] => [
    DOME.wide * Math.sin(phi),
    DOME.y - DOME.tall * Math.cos(phi),
  ]),
];

/** A point on the dome: `phi` down from the crown, `a` round it. */
function onDome(phi: number, a: number) {
  const r = DOME.wide * Math.sin(phi) * squircle(a);
  return vec(r * Math.cos(a), DOME.y - DOME.tall * Math.cos(phi), r * Math.sin(a));
}

// How far down from the crown each row of scales sits, the rim's row first:
// evenly spaced along the dome's curve.
const [FIRST, PITCH, ROWS] = [4, 9.5, 6];
const rowAngles: number[] = [];
for (let phi = Math.PI / 2, run = 0; rowAngles.length < ROWS; phi -= 0.002) {
  if (run >= FIRST + PITCH * rowAngles.length) rowAngles.push(phi);
  run += 0.002 * Math.hypot(DOME.wide * Math.cos(phi), DOME.tall * Math.sin(phi));
}

// One scale: half a flattened teardrop lying on the dome, its point downhill
// and lifted, so each row laps over the one below like shingles.
const SCALE = { across: 6.6, along: 5.4, proud: 1.6, rings: 3, sides: 8 };
function scale(phi: number, a: number) {
  const e = 0.01;
  const across = toward(onDome(phi, a - e), onDome(phi, a + e));
  const down = toward(onDome(phi - e, a), onDome(phi + e, a));
  const out = cross(down, across);
  const c = onDome(phi, a);
  const at = (j: number, k: number) => {
    const [tilt, turn] = [(j / SCALE.rings) * (Math.PI / 2), (k / SCALE.sides) * TAU];
    const x = Math.sin(tilt) * Math.cos(turn) * SCALE.across;
    const y = Math.sin(tilt) * Math.sin(turn) * SCALE.along;
    const along = y > 0 ? 1.35 * y : 0.8 * y;
    const z = Math.cos(tilt) * SCALE.proud + 0.14 * along - 0.5;
    return vec(
      c.x + across.x * x + down.x * along + out.x * z,
      c.y + across.y * x + down.y * along + out.y * z,
      c.z + across.z * x + down.z * along + out.z * z,
    );
  };
  const faces: Vec[][] = [];
  for (let j = 0; j < SCALE.rings; j++) {
    for (let k = 0; k < SCALE.sides; k++) {
      const n = (k + 1) % SCALE.sides;
      faces.push(
        j === 0 ? [at(0, 0), at(1, n), at(1, k)] : [at(j, k), at(j, n), at(j + 1, n), at(j + 1, k)],
      );
    }
  }
  return faces;
}
// Each row is half a scale round from the last.
const scales = (odd: number) =>
  rowAngles.flatMap((phi, row) => {
    if (row % 2 !== odd) return [];
    const n = Math.round((TAU * DOME.wide * Math.sin(phi) * 1.08) / 12.5);
    return Array.from({ length: n }, (_, k) =>
      scale(phi, ((k + 0.5 * (row % 2)) / n) * TAU),
    ).flat();
  });

// The stem curls off to one side, and ends in a clean cut.
const STEM = [vec(0, -58.5, 0), vec(0.4, -65.5, 0), vec(3, -70.5, 0), vec(9, -72.5, 0)];
const stem = span(0, 1, 12);
const stemGirth = (u: number) => 3.1 - 1.5 * u ** 0.6 + 0.5 * u ** 6;

// An oak leaf, still on the stem: its right edge from stalk to tip, as
// [across, along] for a leaf one unit long.
const OAK: [number, number][] = [
  [0.03, 0.04],
  [0.17, 0.2],
  [0.1, 0.28],
  [0.25, 0.42],
  [0.13, 0.5],
  [0.26, 0.65],
  [0.14, 0.73],
  [0.2, 0.87],
  [0.07, 0.95],
];
const LEAF = { from: vec(0.5, -62.5, -1.5), along: unit(vec(-0.95, -0.2, -0.24)), length: 26 };
// Tipped up on its edge, so its face shows from the front.
const leafAcross = unit(cross(LEAF.along, vec(0, -0.62, -0.78)));
const leafFace = cross(leafAcross, LEAF.along);
const onLeaf = ([w, u]: [number, number]) => {
  // Creased down the midrib, and drooping toward its tip.
  const lift = (0.35 * Math.abs(w) - 0.22 * u * u) * LEAF.length;
  return vec(
    LEAF.from.x + (LEAF.along.x * u + leafAcross.x * w) * LEAF.length + leafFace.x * lift,
    LEAF.from.y + (LEAF.along.y * u + leafAcross.y * w) * LEAF.length + leafFace.y * lift,
    LEAF.from.z + (LEAF.along.z * u + leafAcross.z * w) * LEAF.length + leafFace.z * lift,
  );
};
const MIDRIB: [number, number][] = [
  [0, 0],
  [0, 0.5],
  [0, 1],
];
const oakLeaf = [
  [...MIDRIB, ...[...OAK].reverse()].map(onLeaf),
  [...MIDRIB, ...[...OAK].reverse().map(([w, u]): [number, number] => [-w, u])].map(onLeaf),
];

const { gloss: GLOSS, matte: MATTE } = FINISH;

export default costume({
  parts: { stem: { origin: [0, -58.5, 0] } },
  pieces: [
    {
      color: "#5f3b20",
      back: "#3e2614",
      finish: MATTE,
      smooth: true,
      shapes: lathe(CAP, TOP, 40, squircle),
    },
    { color: "#8c5b33", finish: MATTE, smooth: true, shapes: scales(0) },
    { color: "#7a4d2a", finish: MATTE, smooth: true, shapes: scales(1) },
    // A collar where the stem leaves the cap.
    {
      color: "#6b4424",
      finish: MATTE,
      smooth: true,
      shapes: lathe(
        [
          [7, -58.2],
          [5.6, -60],
          [3.6, -61.4],
          [2.6, -62],
        ],
        TOP,
        12,
      ),
    },
    {
      part: "stem",
      color: "#5a381d",
      finish: MATTE,
      smooth: true,
      shapes: tube(
        stem.map((u) => bezier(STEM, u)),
        stem.map(stemGirth),
        10,
      ),
    },
    {
      part: "stem",
      color: "#c79a62",
      finish: MATTE,
      smooth: true,
      shapes: ball(bezier(STEM, 1), stemGirth(1) * 0.96, 1, 4, 10),
    },
    { part: "stem", color: "#b8862f", back: "#9a6d24", shapes: oakLeaf },
    {
      part: "stem",
      color: "#e2c88a",
      finish: MATTE,
      shapes: tube(MIDRIB.map(onLeaf), [0.55, 0.4, 0.2], 4),
    },
    {
      color: "#a86e35",
      finish: GLOSS,
      smooth: true,
      shapes: lathe(
        [
          [13, 39.6],
          [11.4, 42],
          [7.4, 44.8],
          [3, 47],
          [1.1, 48.6],
          [0, 49.2],
        ],
        TOP,
        20,
      ),
    },
  ],
});
