import type { Vec } from "../costume-rig.ts";
import {
  ball,
  bezier,
  costume,
  FINISH,
  lathe,
  mirror,
  rotate,
  span,
  tube,
  vec,
} from "../costume-shapes.ts";

// A little green alien: two ringed antennae, each ending in a glass bulb with
// a light inside, a third eye on a short stalk between them, and darker spots
// on its skin. The antennae are modeled standing still; the motion bends them
// (see costume-motion.ts, which shares the root and height below).

// The right antenna's spine, root to tip; the left mirrors it.
const ROOT = vec(13, -40, -4);
const STALK = [ROOT, vec(13.4, -49, -4), vec(17.4, -56.5, -4.5), vec(19.8, -64, -5)];
const TIP = bezier(STALK, 1);
const girth = (u: number) => 2.9 - 0.9 * u;
const RINGS = [0.14, 0.3, 0.46];
// How far up the stalk the bulb's glass begins, and where the stalk ends inside it.
const NECK = 0.72;
const BULB = 7.5;

const stalk = (() => {
  const us = span(0, NECK + 0.1, 12);
  return [
    // It starts inside the head, so its foot never shows.
    ...tube([vec(ROOT.x, ROOT.y + 3, ROOT.z), ROOT], [girth(0), girth(0)], 12),
    ...tube(
      us.map((u) => bezier(STALK, u)),
      us.map(girth),
      12,
    ),
  ];
})();

// A raised ring round the stalk: a short, fat stretch of it.
const ring = (at: number) => {
  const us = [at - 0.035, at - 0.014, at + 0.014, at + 0.035];
  return tube(
    us.map((u) => bezier(STALK, u)),
    us.map((u, i) => girth(u) + (i === 0 || i === 3 ? -0.2 : 0.75)),
    12,
  );
};

// The cup the bulb sits in, flaring out of the stalk under the glass.
const cup = (() => {
  const us = [NECK - 0.12, NECK - 0.07, NECK - 0.02, NECK + 0.02];
  return tube(
    us.map((u) => bezier(STALK, u)),
    [girth(NECK) - 0.1, girth(NECK) + 0.8, 3.5, 4.3],
    12,
  );
})();

// The socket each antenna grows from: a low collar on the head.
const socket = lathe(
  [
    [5.6, 0.3],
    [5.2, -1],
    [4, -1.9],
    [2.9, -2.2],
  ],
  ROOT,
  16,
);

// The third eye, looking at the viewer from a short stalk.
const EYE = vec(0, -53.5, -6);
const EYEBALL = 5.8;
/** A cap of a sphere about the eye's centre: `from` and `to` are angles from its pole. */
const cap = (radius: number, from: number, to: number, rows: number, sides = 16) =>
  lathe(
    span(from, to, rows).map((a): [number, number] => [
      a === 0 ? 0 : radius * Math.sin(a),
      -radius * Math.cos(a),
    ]),
    EYE,
    sides,
  );
// A cap's pole points up: lay it over to face the viewer.
const forward = (shapes: Vec[][]) => rotate(shapes, EYE, Math.PI / 2);

// Darker spots on the skin, on top of the head and across the back of it.
const spot = (c: [number, number], r: number, seed: number, on: "top" | "back") => [
  Array.from({ length: 20 }, (_, k) => {
    const a = (k / 20) * Math.PI * 2;
    const w = r * (0.9 + 0.12 * Math.sin(2 * a + seed) + 0.06 * Math.cos(3 * a + seed));
    const [u, v] = [c[0] + w * Math.cos(a), c[1] + w * Math.sin(a)];
    return on === "top" ? vec(u, -40.25, v) : vec(u, v, 40.25);
  }),
];

const { gloss: GLOSS, glass: GLASS } = FINISH;
const [SKIN, DARK] = ["#7ac23a", "#4f9a24"];

const antenna = (name: string, side: (shapes: Vec[][]) => Vec[][]) => [
  { part: `stalk${name}`, color: SKIN, smooth: true, shapes: side(stalk) },
  {
    part: `stalk${name}`,
    color: DARK,
    finish: GLOSS,
    smooth: true,
    shapes: side([...RINGS.flatMap(ring), ...cup]),
  },
  // The light, and the glass round it.
  {
    part: `glow${name}`,
    color: "#ff8ac4",
    smooth: true,
    shapes: side(ball(TIP, 4.6, 1, 8, 12)),
  },
  {
    part: `tip${name}`,
    color: "#e85898",
    opacity: 0.38,
    finish: GLASS,
    smooth: true,
    shapes: side(ball(TIP, BULB, 1, 12, 20)),
  },
];

export default costume({
  parts: {
    // One scale on every axis each, so the stalks and bulbs are round.
    stalkL: { origin: [-ROOT.x, ROOT.y, ROOT.z], uniform: true },
    stalkR: { origin: [ROOT.x, ROOT.y, ROOT.z], uniform: true },
    tipL: { origin: [-TIP.x, TIP.y, TIP.z], uniform: true },
    tipR: { origin: [TIP.x, TIP.y, TIP.z], uniform: true },
    glowL: { origin: [-TIP.x, TIP.y, TIP.z], uniform: true },
    glowR: { origin: [TIP.x, TIP.y, TIP.z], uniform: true },
    eye: { origin: [EYE.x, -40, EYE.z], uniform: true },
  },
  pieces: [
    ...antenna("L", mirror),
    ...antenna("R", (shapes) => shapes),
    {
      color: DARK,
      finish: GLOSS,
      smooth: true,
      shapes: [...socket, ...mirror(socket)],
    },
    {
      color: "#84cf40",
      shapes: [
        ...spot([-27, 15], 5.5, 1, "top"),
        ...spot([25, 19], 4, 2.4, "top"),
        ...spot([31, -20], 3, 0.7, "top"),
        ...spot([-5, 26], 3.2, 3.3, "top"),
        ...spot([-18, -14], 7, 0.4, "back"),
        ...spot([12, 2], 4.5, 2, "back"),
        ...spot([24, -24], 3.2, 1.2, "back"),
        ...spot([-6, 22], 3.8, 3, "back"),
        ...spot([-28, 16], 2.6, 2.2, "back"),
      ],
    },
    {
      part: "eye",
      color: SKIN,
      smooth: true,
      shapes: tube(
        [vec(EYE.x, -37, EYE.z), vec(EYE.x, -43, EYE.z), vec(EYE.x, EYE.y + 3, EYE.z)],
        [3.4, 2.6, 2.9],
        12,
      ),
    },
    {
      part: "eye",
      color: DARK,
      finish: GLOSS,
      smooth: true,
      shapes: lathe(
        [
          [5, 0.3],
          [4.6, -0.9],
          [3.4, -1.7],
          [2.6, -1.9],
        ],
        vec(EYE.x, -40, EYE.z),
        16,
      ),
    },
    {
      part: "eye",
      color: "#f6f8ec",
      smooth: true,
      shapes: ball(EYE, EYEBALL, 1, 10, 16),
    },
    {
      part: "eye",
      color: "#e85898",
      finish: GLOSS,
      smooth: true,
      shapes: forward(cap(EYEBALL + 0.12, 0.26, 0.58, 3)),
    },
    {
      part: "eye",
      color: "#1a230f",
      finish: GLOSS,
      smooth: true,
      shapes: forward(cap(EYEBALL + 0.2, 0, 0.3, 3)),
    },
    // The lid: a hood of skin over the top and back of the eye.
    {
      part: "eye",
      color: SKIN,
      smooth: true,
      shapes: rotate(cap(EYEBALL + 0.35, 0, 1.25, 6), EYE, -0.5),
    },
  ],
});
