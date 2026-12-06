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
  torus,
  tube,
  vec,
} from "../costume-shapes.ts";

// A cow dressed for Vagh Baras: horns painted red with brass caps, ears that
// flick, brown patches on the hide and a brass bell on a red cord under the
// chin.

// The right horn's spine, base to tip: out, up, and back in at the top.
const HORN = [vec(21, -38, 4), vec(33, -44, 5), vec(41, -59, 6), vec(30, -71, 4)];
const girth = (s: number) => 0.6 + 5 * (1 - s) ** 0.8;
// Where the paint gives way to the brass cap.
const CAP = 0.74;
const RIDGES = [0.18, 0.27, 0.36];

const horn = (from: number, to: number, n: number, extra = 0) => {
  const s = span(from, to, n);
  return tube(
    s.map((u) => bezier(HORN, u)),
    s.map((u) => girth(u) + extra),
    12,
  );
};

// A raised ring round the horn: a short, fat stretch of it.
const ring = (at: number, lift: number, half = 0.02) => {
  const s = [at - half, at - half * 0.4, at + half * 0.4, at + half];
  return tube(
    s.map((u) => bezier(HORN, u)),
    s.map((u, i) => girth(u) + (i === 0 || i === 3 ? -0.2 : lift)),
    12,
  );
};

// An ear: a cupped leaf sticking out of the side of the head and drooping a
// little. `u` runs root to tip, `q` across it from -1 to 1.
const EAR = { length: 23, width: 7, droop: 0.4 };
const half = (u: number) => EAR.width * Math.sin(Math.PI * (0.06 + 0.94 * u) ** 0.75) ** 0.7;
const thick = (u: number) => 1.9 - 1.2 * u;

/** A point on the ear's skin: `face` is -1 on the front, 1 on the back. */
function onEar(s: number, u: number, q: number, face: number, lift = 0): Vec {
  const [c, d] = [Math.cos(EAR.droop), Math.sin(EAR.droop)];
  const along = EAR.length * u - 3;
  const across = half(u) * q;
  // The edges curl toward the viewer, so the front is hollow.
  const z = face * (thick(u) * Math.sqrt(1 - q * q) + lift) - 0.32 * half(u) * q * q;
  return vec(s * (43 + along * c - across * d), -27 + along * d + across * c, 6 + z);
}

/** A sheet of the ear between two `u`s, `reach` of the way out to its edge. */
function earSkin(s: number, face: number, from: number, to: number, reach = 1, lift = 0) {
  const [us, qs] = [span(from, to, 12), span(-1, 1, 8)];
  // Narrow to a point at both ends when it doesn't cover the whole ear.
  const fit = (u: number) =>
    reach === 1 ? 1 : reach * Math.sin((Math.PI * (u - from)) / (to - from)) ** 0.6;
  const at = (i: number, k: number) => onEar(s, us[i], qs[k] * fit(us[i]), face, lift);
  const faces: Vec[][] = [];
  for (let i = 0; i < us.length - 1; i++) {
    for (let k = 0; k < qs.length - 1; k++) {
      const quad = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
      // Keep the winding facing out on either side of the head, front or back.
      faces.push(s * face > 0 ? quad : quad.reverse());
    }
  }
  return faces;
}

const ear = (s: number) => ({
  hide: [...earSkin(s, -1, 0, 1), ...earSkin(s, 1, 0, 1)],
  inner: earSkin(s, -1, 0.16, 0.9, 0.62, 0.25),
});

// A painted patch of hide: a wobbly blot on the front, top or back of the head.
const patch = (c: [number, number], r: number, seed: number, on: "front" | "top" | "back") => [
  Array.from({ length: 28 }, (_, k) => {
    const a = (k / 28) * Math.PI * 2;
    const w = r * (0.82 + 0.22 * Math.sin(3 * a + seed) + 0.09 * Math.cos(5 * a + 2 * seed));
    const [u, v] = [c[0] + w * Math.cos(a), c[1] + w * Math.sin(a)];
    return on === "top" ? vec(u, -40.25, v) : vec(u, v, on === "front" ? -40.25 : 40.25);
  }),
];

// The bell hangs from a ring on a doubled cord, and swings about the knot.
const KNOT = vec(0, 40, -30);
const RING = vec(0, 45.6, -30);
const BELL = vec(0, 47.2, -30);
const BELL_PROFILE: [number, number][] = [
  [0, 0],
  [1.5, 0.15],
  [2.5, 0.9],
  [3.1, 2.4],
  [3.5, 4.6],
  [4.3, 6.8],
  [5.6, 8.6],
  [6.4, 9.6],
  [6.6, 10.3],
  [6.2, 10.8],
  [5.5, 10.5],
];
const BELL_BANDS = [3.4, 6.2].map((y): [number, number] => {
  const i = BELL_PROFILE.findIndex(([, v]) => v > y);
  const [[r0, y0], [r1, y1]] = [BELL_PROFILE[i - 1], BELL_PROFILE[i]];
  return [r0 + ((r1 - r0) * (y - y0)) / (y1 - y0), y];
});
const cord = (s: number) => {
  const path = [vec(3.2 * s, 37, -30), vec(2.6 * s, 41, -30), vec(1.2 * s, 44, -30), RING];
  return tube(
    path,
    path.map(() => 0.75),
    8,
  );
};

const { gloss: GLOSS, polished: POLISHED, matte: MATTE, metal: METAL } = FINISH;

export default costume({
  parts: {
    earL: { origin: [-43, -27, 6], uniform: true },
    earR: { origin: [43, -27, 6], uniform: true },
    bell: { origin: [KNOT.x, KNOT.y, KNOT.z], uniform: true },
  },
  pieces: [
    {
      color: "#d9542c",
      finish: GLOSS,
      smooth: true,
      shapes: pair(horn(0, CAP, 14)),
    },
    {
      color: "#a8371c",
      finish: GLOSS,
      smooth: true,
      shapes: pair(RIDGES.flatMap((at) => ring(at, 0.7))),
    },
    {
      color: "#f2c14e",
      finish: POLISHED,
      smooth: true,
      shapes: pair([
        ...horn(CAP, 1, 8, 0.25),
        ...ball(bezier(HORN, 1), 1.5, 1, 6, 10),
        ...ring(CAP, 0.9, 0.022),
        ...ring(0.07, 1, 0.03),
      ]),
    },
    {
      color: "#8a5a33",
      finish: MATTE,
      shapes: [
        ...patch([27, -29], 8, 1, "front"),
        ...patch([-12, 12], 10, 4, "top"),
        ...patch([14, -18], 5, 2.2, "top"),
        ...patch([-16, -8], 15, 0.6, "back"),
        ...patch([22, 22], 8, 3.1, "back"),
      ],
    },
    {
      part: "earL",
      color: "#a8703f",
      finish: MATTE,
      smooth: true,
      shapes: ear(-1).hide,
    },
    {
      part: "earR",
      color: "#a8703f",
      finish: MATTE,
      smooth: true,
      shapes: ear(1).hide,
    },
    {
      part: "earL",
      color: "#e9a3a0",
      finish: MATTE,
      smooth: true,
      shapes: ear(-1).inner,
    },
    {
      part: "earR",
      color: "#e9a3a0",
      finish: MATTE,
      smooth: true,
      shapes: ear(1).inner,
    },
    {
      part: "bell",
      color: "#c0322b",
      finish: MATTE,
      smooth: true,
      shapes: [...cord(-1), ...cord(1), ...ball(vec(0, 43.6, -30), 1.5, 0.8, 5, 10)],
    },
    {
      part: "bell",
      color: "#dca337",
      finish: POLISHED,
      smooth: true,
      shapes: [
        ...lathe(BELL_PROFILE, BELL, 24),
        // The ring stands upright, facing the viewer.
        ...rotate(torus(RING, 1.7, 0.5, 16, 8), RING, Math.PI / 2),
      ],
    },
    {
      part: "bell",
      color: "#a87a1f",
      finish: POLISHED,
      smooth: true,
      shapes: BELL_BANDS.flatMap(([r, y]) =>
        torus(vec(BELL.x, BELL.y + y, BELL.z), r, 0.32, 24, 6),
      ),
    },
    // The dark inside of the mouth, and the clapper hanging in it.
    {
      part: "bell",
      color: "#5a3d10",
      finish: MATTE,
      shapes: lathe(
        [
          [5.5, 10.5],
          [0, 8],
        ],
        BELL,
        24,
      ),
    },
    {
      part: "bell",
      color: "#6e4a16",
      finish: METAL,
      smooth: true,
      shapes: ball(vec(BELL.x, BELL.y + 11.2, BELL.z), 1.7, 1, 6, 10),
    },
  ],
});
