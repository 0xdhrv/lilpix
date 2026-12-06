import type { Vec } from "../costume-rig.ts";
import {
  ball,
  bezier,
  costume,
  FINISH,
  lathe,
  rotate,
  span,
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// Nimbu-mirchi for Kali Chaudas: a lemon and seven green chillies strung on a
// thread, hung from an iron hook on each side of the head to keep the evil eye
// away.

const CHILLIES = 7;
const X = 50;
const TOP = -36;
const LEMON = -18.5;
const FIRST = -7.5;
const STEP = 5.2;

// A lemon, stalk end up: [radius, y] from its centre, with a nipple below.
const LEMON_PROFILE: [number, number][] = [
  [0, -8],
  [1.3, -7.9],
  [2.3, -7.3],
  [3.9, -5.9],
  [5.2, -3.7],
  [5.9, -0.9],
  [5.8, 2],
  [4.9, 4.6],
  [3.4, 6.4],
  [2.2, 7.5],
  [1.6, 8.5],
  [1.1, 9.4],
  [0, 9.9],
];

// A chilli, hung by its cap from the origin: it swells below the cap, curves
// away and tapers to a point.
const POD = [vec(0, 0.6, 0), vec(0.2, 4.4, 0), vec(1.2, 9, 0), vec(4.4, 12.6, 0)];
const podGirth = (u: number) => 0.2 + 2.1 * Math.min(1, 0.55 + 3 * u) * (1 - u) ** 0.7;
const STALK = [vec(0, -0.4, 0), vec(-0.5, -1.8, 0), vec(-1.9, -2.9, 0)];
const chilli = (() => {
  const us = span(0, 1, 8);
  return {
    pod: [
      ...tube(
        us.map((u) => bezier(POD, u)),
        us.map(podGirth),
        8,
      ),
      ...ball(vec(0, 0.7, 0), podGirth(0), 0.6, 4, 8),
    ],
    // The cap sits over the pod's shoulder, with the stalk bent off it.
    cap: [
      ...lathe(
        [
          [0, -0.9],
          [1, -0.7],
          [1.7, 0.1],
          [1.9, 1.1],
        ],
        vec(0, 0, 0),
        8,
      ),
      ...tube(STALK, [0.7, 0.55, 0.45], 5),
    ],
  };
})();

function charm(s: number) {
  const at = (y: number) => vec(X * s, y, 0);
  // Each chilli leans away from the head, and they fan round the thread: one
  // to the front, one straight out, one to the back.
  const hang = (shapes: Vec[][], i: number) => {
    const O = vec(0, 0, 0);
    const lean = -0.34 - 0.08 * (i % 2);
    const fan = [-1.15, 0, 1.15][i % 3];
    const y = FIRST + STEP * i;
    return rotate(rotate(shapes, O, 0, 0, lean), O, 0, fan, 0).map((face) =>
      // Mirroring flips the winding: put it back for the left charm.
      (s < 0 ? [...face].reverse() : face).map((p) => vec(p.x * s + X * s, p.y + y, p.z)),
    );
  };
  const each = (shapes: Vec[][]) =>
    Array.from({ length: CHILLIES }, (_, i) => hang(shapes, i)).flat();
  const end = FIRST + STEP * (CHILLIES - 1) + 3.4;
  // The loop stands upright across the hook.
  const loop = rotate(torus(at(TOP), 1.5, 0.32, 14, 5), at(TOP), Math.PI / 2);
  return {
    hook: [
      ...tube(
        span(0, 1, 10).map((u) =>
          bezier(
            [vec(41 * s, -31, 0), vec(47 * s, -41.5, 0), vec(53.5 * s, -40.5, 0), at(-35.2)],
            u,
          ),
        ),
        span(0, 1, 10).map((u) => 1 - 0.35 * u),
        8,
      ),
      ...ball(at(-35.2), 0.9, 1, 4, 8),
    ],
    thread: [
      ...loop,
      ...tube([at(TOP + 1.4), at(end)], [0.4, 0.4], 6),
      ...ball(at(TOP + 1.8), 0.7, 1, 4, 6),
      ...ball(at(end), 0.8, 1, 4, 6),
      ...tube(
        [at(end), vec(X * s - 0.8, end + 2.2, 0.4), vec(X * s - 1.4, end + 4, 0)],
        [0.3, 0.25, 0.1],
        5,
      ),
      ...tube(
        [at(end), vec(X * s + 0.7, end + 2, -0.4), vec(X * s + 1.5, end + 3.4, 0)],
        [0.3, 0.25, 0.1],
        5,
      ),
    ],
    lemon: lathe(LEMON_PROFILE, at(LEMON), 16),
    calyx: lathe(
      [
        [0, -8.8],
        [1.2, -8.6],
        [2.2, -7.9],
        [2.9, -6.9],
      ],
      at(LEMON),
      10,
    ),
    chillies: each(chilli.pod),
    caps: each(chilli.cap),
  };
}

const [left, right] = [charm(-1), charm(1)];
const both = (key: keyof typeof left) => [
  { part: "charmL", smooth: true, shapes: left[key] },
  { part: "charmR", smooth: true, shapes: right[key] },
];

const { gloss: GLOSS, metal: METAL, matte: MATTE } = FINISH;

export default costume({
  parts: {
    charmL: { origin: [-X, TOP, 0], uniform: true },
    charmR: { origin: [X, TOP, 0], uniform: true },
  },
  pieces: [
    // The hooks stay put on the head; the charms swing from them.
    {
      color: "#6f6880",
      finish: METAL,
      smooth: true,
      shapes: [...left.hook, ...right.hook],
    },
    ...both("thread").map((p) => ({ ...p, color: "#ebe3cf", finish: MATTE })),
    ...both("lemon").map((p) => ({ ...p, color: "#e3de3f" })),
    ...both("calyx").map((p) => ({ ...p, color: "#6f8a22" })),
    ...both("chillies").map((p) => ({ ...p, color: "#2f9a2a", finish: GLOSS })),
    ...both("caps").map((p) => ({ ...p, color: "#5d6b1c" })),
  ],
});
