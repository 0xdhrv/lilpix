import { roll } from "../costume-parts.ts";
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

// Lil Reindeer: stout forked antlers, cupped ears with a soft pink inside, and
// a wide red collar under the chin with a brass sleigh bell.

const unit = (x: number, y: number, z: number) => {
  const l = Math.hypot(x, y, z);
  return vec(x / l, y / l, z / l);
};

// The right antler: a stout beam that forks into two blunt prongs.
const prong = (curve: Vec[], from: number, to: number) => [
  ...tube(
    span(0, 1, 14).map((u) => bezier(curve, u)),
    span(from, to, 14),
    12,
  ),
  ...ball(bezier(curve, 1), to, 1, 8, 12),
];
const antler = [
  ...prong([vec(18, -38, 4), vec(19, -47, 4), vec(17, -54, 4), vec(16, -63, 4)], 5.2, 4),
  ...prong([vec(18.5, -46, 4), vec(21, -51, 4), vec(26, -55, 4), vec(31, -60, 4)], 4.6, 3.8),
];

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

// The sleigh bell hangs from a loop at the front and swings on it.
const HANG = vec(0, 41.5, -46);
const BELL = vec(HANG.x, HANG.y + 6.2, HANG.z);
const BELL_R = 7.2;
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

const fur = { finish: FINISH.matte, smooth: true };

export default costume({
  parts: {
    earL: { origin: [-EAR.x, EAR.y, EAR.z] },
    earR: { origin: [EAR.x, EAR.y, EAR.z] },
    bell: { origin: [HANG.x, HANG.y, HANG.z], uniform: true },
  },
  pieces: [
    { color: "#ead9b2", finish: FINISH.matte, smooth: true, shapes: pair(antler) },
    { part: "earR", color: "#a3704a", ...fur, shapes: ear },
    { part: "earR", color: "#e7b79f", ...fur, shapes: lining },
    { part: "earL", color: "#a3704a", ...fur, shapes: mirror(ear) },
    { part: "earL", color: "#e7b79f", ...fur, shapes: mirror(lining) },
    { color: "#cf2a33", ...fur, shapes: roll(39.5, 6.4, 3.6) },
    {
      part: "bell",
      color: "#f0bd3e",
      finish: FINISH.polished,
      smooth: true,
      shapes: [
        ...ball(BELL, BELL_R, 1, 12, 18),
        ...torus(BELL, BELL_R, 0.5, 24, 6),
        ...rotate(torus(HANG, 1.7, 0.5, 14, 6), HANG, Math.PI / 2),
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
