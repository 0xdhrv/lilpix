import type { Vec } from "../costume-rig.ts";
import {
  ball,
  bezier,
  costume,
  FINISH,
  mirror,
  pair,
  rotate,
  span,
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// A reindeer: branching antlers that pale to ivory at the points, cupped ears
// with a soft pink inside, a glowing red nose, and a red collar under the chin
// with brass studs and a sleigh bell.

const TAU = Math.PI * 2;

const unit = (x: number, y: number, z: number) => {
  const l = Math.hypot(x, y, z);
  return vec(x / l, y / l, z / l);
};

/** A closed sleeve of quads through `rows + 1` rings of `sides` points. */
function sleeve(rows: number, sides: number, at: (row: number, side: number) => Vec) {
  const faces: Vec[][] = [];
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      faces.push([at(i, k), at(i, n), at(i + 1, n), at(i + 1, k)]);
    }
  }
  return faces;
}

// The right antler: a beam that sweeps out and up, and three tines off it.
const BEAM = [vec(19, -38, 6), vec(20, -58, 9), vec(42, -62, 7), vec(41, -92, 2)];
const BRANCHES = [
  { curve: BEAM, girth: [3.9, 1.1], steps: 18, sides: 10 },
  {
    curve: [bezier(BEAM, 0.2), vec(16, -54, 2), vec(9, -60, -2), vec(8, -73, -4)],
    girth: [2.4, 0.8],
    steps: 10,
    sides: 8,
  },
  {
    curve: [bezier(BEAM, 0.5), vec(40, -63, 6), vec(51, -66, 5), vec(55, -79, 3)],
    girth: [2.3, 0.8],
    steps: 10,
    sides: 8,
  },
  {
    curve: [bezier(BEAM, 0.76), vec(33, -78, 4), vec(28, -84, 3), vec(28, -95, 2)],
    girth: [1.9, 0.7],
    steps: 8,
    sides: 8,
  },
];
// Where the brown fades to tan, and the tan to the ivory point.
const [FADE, POINT] = [0.48, 0.72];

/** A stretch of each branch, between `from` and `to` of its length. */
const antler = (from: number, to: number, tip = false) =>
  BRANCHES.flatMap(({ curve, girth: [thick, thin], steps, sides }) => {
    const s = span(from, to, Math.ceil(steps * (to - from)));
    return [
      ...tube(
        s.map((u) => bezier(curve, u)),
        s.map((u) => thick + (thin - thick) * u),
        sides,
      ),
      ...(tip ? ball(bezier(curve, 1), thin, 1, 4, sides) : []),
    ];
  });

// The burr: a knobbly ring where the antler leaves the head.
const burr = sleeve(14, 6, (i, k) => {
  const [a, b] = [(i / 14) * TAU, (k / 6) * TAU];
  const thick = 1.5 + 0.35 * Math.sin(5 * a);
  const r = 4.3 + thick * Math.cos(b);
  return vec(19 + r * Math.cos(a), -40.6 + thick * Math.sin(b), 6 + r * Math.sin(a));
});

// The right ear: a pointed cup, open to the front, with its pink lining.
const EAR = vec(42, -30, -12);
const [ALONG, ACROSS, BEHIND] = [
  unit(0.85, -0.42, 0.18),
  unit(0.42, 0.85, 0),
  unit(-0.15, 0.08, 0.9),
];
const [LONG, WIDE, DEEP] = [26, 14, 4];

/** A point on the ear: `u` along it, `w` across in [-1, 1], `lift` toward the viewer. */
function onEar(u: number, w: number, lift = 0) {
  const half = (WIDE / 2) * Math.sin(Math.PI * u ** 0.75) ** 0.85;
  const back = DEEP * (1 - w * w) * Math.sin(Math.PI * u) ** 0.6 - lift;
  return vec(
    EAR.x + ALONG.x * u * LONG + ACROSS.x * w * half + BEHIND.x * back,
    EAR.y + ALONG.y * u * LONG + ACROSS.y * w * half + BEHIND.y * back,
    EAR.z + ALONG.z * u * LONG + ACROSS.z * w * half + BEHIND.z * back,
  );
}

function earPatch(from: number, to: number, reach: number, lift: number) {
  const [us, ws] = [span(from, to, 10), span(-reach, reach, 6)];
  const faces: Vec[][] = [];
  for (let i = 0; i < 10; i++) {
    for (let j = 0; j < 6; j++) {
      faces.push([
        onEar(us[i], ws[j], lift),
        onEar(us[i], ws[j + 1], lift),
        onEar(us[i + 1], ws[j + 1], lift),
        onEar(us[i + 1], ws[j], lift),
      ]);
    }
  }
  return faces;
}

const ear = earPatch(0.02, 0.985, 1, 0);
const lining = earPatch(0.1, 0.86, 0.6, 0.5);

const NOSE = vec(0, 36, -45);
// A glint on the nose, up and to the left, so it reads as round and wet.
const glint = rotate(ball(vec(NOSE.x, NOSE.y, NOSE.z - 6.2), 1.9, 0.6, 5, 10), NOSE, -0.6, -0.55);

// The collar hugs the underside of the head, squared off like it.
const COLLAR = { x: 36.5, z: 37.5, y: 43.6, tall: 3.3, thick: 1.4 };
const hug = (a: number) =>
  (Math.abs(Math.cos(a) / COLLAR.x) ** 6 + Math.abs(Math.sin(a) / COLLAR.z) ** 6) ** (-1 / 6);
const onCollar = (a: number, out: number, y = COLLAR.y) => {
  const r = hug(a) + out;
  return vec(r * Math.cos(a), y, r * Math.sin(a));
};
const collar = sleeve(48, 6, (i, k) => {
  const [a, b] = [((i % 48) / 48) * TAU, (k / 6) * TAU];
  return onCollar(a, COLLAR.thick * Math.cos(b), COLLAR.y + COLLAR.tall * Math.sin(b));
});

// Studs round the collar, leaving room for the bell at the front.
const STUDS = [
  ...[-26, -13, 13, 26].map((x) => [x, -COLLAR.z]),
  ...[-26, -13, 0, 13, 26].map((x) => [x, COLLAR.z]),
  ...[-24, -8, 8, 24].flatMap((z) => [
    [COLLAR.x, z],
    [-COLLAR.x, z],
  ]),
];
const studs = STUDS.flatMap(([x, z]) =>
  ball(onCollar(Math.atan2(z, x), COLLAR.thick - 0.2), 1.5, 1, 3, 6),
);

// The sleigh bell hangs from a loop at the front and swings on it.
const HANG = vec(0, 47.4, -39.6);
const BELL = vec(HANG.x, HANG.y + 6.2, HANG.z);
const BELL_R = 5;
// The slot: a cross cut into the bell's underside.
const slot = (turn: number) => {
  const arc = span(-1.15, 1.15, 10).map((a) =>
    vec(BELL.x + BELL_R * Math.sin(a), BELL.y + BELL_R * Math.cos(a), BELL.z),
  );
  return rotate(
    tube(
      arc,
      arc.map(() => 0.55),
      6,
    ),
    BELL,
    0,
    turn,
  );
};

export default costume({
  parts: {
    earL: { origin: [-EAR.x, EAR.y, EAR.z] },
    earR: { origin: [EAR.x, EAR.y, EAR.z] },
    glowNose: { origin: [NOSE.x, NOSE.y, NOSE.z] },
    glowGlint: {},
    bell: { origin: [HANG.x, HANG.y, HANG.z], uniform: true },
  },
  pieces: [
    { color: "#8a6440", smooth: true, shapes: pair(antler(0, FADE)) },
    { color: "#b9976a", smooth: true, shapes: pair(antler(FADE, POINT)) },
    { color: "#ecdcb8", smooth: true, shapes: pair(antler(POINT, 1, true)) },
    {
      color: "#6a4a2c",
      finish: FINISH.matte,
      smooth: true,
      shapes: pair(burr),
    },
    {
      part: "earR",
      color: "#7b5032",
      finish: FINISH.matte,
      smooth: true,
      shapes: ear,
    },
    {
      part: "earR",
      color: "#e3a48c",
      finish: FINISH.matte,
      smooth: true,
      shapes: lining,
    },
    {
      part: "earL",
      color: "#7b5032",
      finish: FINISH.matte,
      smooth: true,
      shapes: mirror(ear),
    },
    {
      part: "earL",
      color: "#e3a48c",
      finish: FINISH.matte,
      smooth: true,
      shapes: mirror(lining),
    },
    {
      part: "glowNose",
      color: "#ff3b30",
      smooth: true,
      shapes: ball(NOSE, 6.4, 0.92, 10, 16),
    },
    { part: "glowGlint", color: "#ffd9d2", smooth: true, shapes: glint },
    { color: "#b8232c", smooth: true, shapes: collar },
    { color: "#e9b93c", finish: FINISH.polished, smooth: true, shapes: studs },
    {
      part: "bell",
      color: "#e9b93c",
      finish: FINISH.polished,
      smooth: true,
      shapes: [
        ...ball(BELL, BELL_R, 1, 12, 18),
        ...torus(BELL, BELL_R, 0.5, 20, 5),
        ...rotate(torus(vec(HANG.x, HANG.y, HANG.z), 1.7, 0.5, 14, 6), HANG, Math.PI / 2),
      ],
    },
    {
      part: "bell",
      color: "#3a2608",
      finish: FINISH.matte,
      shapes: [...slot(0), ...slot(Math.PI / 2)],
    },
  ],
});
