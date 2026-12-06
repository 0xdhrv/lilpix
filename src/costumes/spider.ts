import type { Vec } from "../costume-rig.ts";
import {
  ball,
  bezier,
  costume,
  FINISH,
  lathe,
  pair,
  rotate,
  span,
  tube,
  vec,
} from "../costume-shapes.ts";

// A spider hanging by its thread: the head is its front half, with a cluster
// of red eyes on top and a pair of fangs under the face; a glossy abdomen with
// a red hourglass on it swells out behind. The eight legs are built, jointed,
// by the motion (see costume-motion.ts).

// The abdomen, front to back along its length: a narrow waist at the head, a
// round belly, and the spinneret's nub at the tip.
const ABDOMEN = vec(0, 2, 60);
const BELLY: [number, number][] = [
  [7, -22],
  [13.5, -19.5],
  [20, -14],
  [24, -6],
  [25, 3],
  [23, 11.5],
  [17.8, 18],
  [10.4, 22],
  [4.4, 23.6],
  [2.5, 24.6],
  [2, 26.4],
  [0, 27.2],
];
// A little wider than it is tall.
const squat = (a: number) => 1 - 0.1 * Math.sin(a) ** 2;
// The profile is drawn standing up: lay it over, its foot to the back.
const lying = (shapes: Vec[][]) => rotate(shapes, ABDOMEN, Math.PI / 2);

/** The belly's radius at `y` along its length. */
function bellyAt(y: number) {
  const i = Math.max(
    1,
    BELLY.findIndex(([, v]) => v >= y),
  );
  const [[r0, y0], [r1, y1]] = [BELLY[i - 1], BELLY[i]];
  return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0);
}

// The hourglass, painted on top of the belly toward the back, where it shows
// from behind: two wedges tip to tip.
const hourglass = (() => {
  const [from, to, rows] = [0, 21, 10];
  const top = Math.PI / 2;
  const at = (y: number, a: number) => {
    const r = (bellyAt(y) + 0.3) * squat(a);
    return vec(ABDOMEN.x + r * Math.cos(a), ABDOMEN.y + y, ABDOMEN.z + r * Math.sin(a));
  };
  const faces: Vec[][] = [];
  // Each row is cut fine enough across to lie on the belly's curve.
  const row = (j: number) => {
    const y = from + ((to - from) * j) / rows;
    // As wide in units at either end, though the belly narrows to the back.
    const half = (1.2 + 8 * Math.abs((2 * j) / rows - 1) ** 1.3) / bellyAt(y);
    return span(-half, half, 8).map((a) => at(y, top + a));
  };
  for (let j = 0; j < rows; j++) {
    const [a, b] = [row(j), row(j + 1)];
    for (let k = 0; k < a.length - 1; k++) faces.push([a[k], a[k + 1], b[k + 1], b[k]]);
  }
  return faces;
})();

// Six more eyes along the front of the top of the head, over the two on the
// screen: [x, z, size].
const EYES: [number, number, number][] = [
  [6, -35, 4.6],
  [16, -34, 3.4],
  [24.5, -32, 2.5],
];

// A fang: a swollen base under the front edge, and a hook curving down and in.
const FANG = [vec(7, 39, -34), vec(8.5, 45, -36), vec(6.5, 50, -37.5), vec(2.6, 52, -38)];
const fang = (from: number, to: number, n: number) => {
  const us = span(from, to, n);
  return tube(
    us.map((u) => bezier(FANG, u)),
    us.map((u) => 0.3 + 2.7 * (1 - u) ** 0.8),
    10,
  );
};

const { gloss: GLOSS, matte: MATTE } = FINISH;

export default {
  ...costume({
    parts: {
      legL: {},
      legR: {},
      jointL: {},
      jointR: {},
      // Hinged where it meets the back of the head; one scale on every axis.
      abdomen: { origin: [ABDOMEN.x, ABDOMEN.y, 40], uniform: true },
    },
    pieces: [
      // Filled in by the motion: the legs' segments, and their joints.
      { part: "legL", color: "#3e3b50", shapes: [] },
      { part: "legR", color: "#3e3b50", shapes: [] },
      { part: "jointL", color: "#5d5978", shapes: [] },
      { part: "jointR", color: "#5d5978", shapes: [] },
      {
        part: "abdomen",
        color: "#2a2836",
        finish: GLOSS,
        smooth: true,
        shapes: lying(lathe(BELLY, ABDOMEN, 24, squat)),
      },
      {
        part: "abdomen",
        color: "#d21f3c",
        finish: GLOSS,
        smooth: true,
        shapes: lying(hourglass),
      },
      {
        color: "#c2182f",
        finish: GLOSS,
        smooth: true,
        shapes: pair(EYES.flatMap(([x, z, size]) => ball(vec(x, -40, z), size, 0.9, 6, 12))),
      },
      {
        color: "#26242f",
        finish: GLOSS,
        smooth: true,
        shapes: pair(fang(0, 0.62, 6)),
      },
      {
        color: "#e9e2d0",
        finish: GLOSS,
        smooth: true,
        shapes: pair(fang(0.62, 1, 4)),
      },
      // The dab of silk that holds the thread.
      {
        color: "#b9bccb",
        finish: MATTE,
        smooth: true,
        shapes: ball(vec(0, -40, 2), 2.4, 0.5, 4, 10),
      },
    ],
  }),
  // The thread it hangs by, in bot units: up from the top of the head.
  threads: [[0, 7.999, -0.3] as [number, number, number]],
};
