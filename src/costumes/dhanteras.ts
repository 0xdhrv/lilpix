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

// A brass kalash for Dhanteras, standing on the head: a round pot with a
// studded belly, a sacred thread tied at its neck, mango leaves fanned out of
// its mouth and a coconut set on top, with gold coins circling it.

const TAU = Math.PI * 2;
const TOP = vec(0, 0, 0);

// Foot, belly, neck, and a flared mouth with a rolled lip.
const KALASH: [number, number][] = [
  [7.4, -40],
  [8.8, -40.6],
  [9, -41.7],
  [8.2, -42.6],
  [10.4, -43.6],
  [13.8, -45.6],
  [16.2, -48.6],
  [17, -52],
  [16.2, -55.4],
  [13.6, -58.4],
  [10.2, -60.4],
  [7.8, -61.6],
  [7.1, -63],
  [7.5, -64.4],
  [9.4, -65.6],
  [11.2, -66.2],
  [11.8, -67],
  [11.2, -67.7],
  [9.6, -67.2],
  [7.6, -66],
];
const NECK = -63;
// The belly's widest ring carries the studs, with a raised band either side.
const BELLY = { radius: 17, y: -52 };
const BANDS: [number, number][] = [
  [16.25, -48.6],
  [16.25, -55.4],
];
const STUDS = 18;

// A mango leaf: long and narrow, creased down its midrib, arching out of the
// pot's mouth and drooping at the tip. Spine as [distance from the axis, y].
const LEAF = [
  [5, -65.5],
  [12, -72.5],
  [20, -78],
  [27, -73],
].map(([r, y]) => vec(r, y, 0));
const LEAVES = 7;
const leafWidth = (u: number) => 5.4 * Math.sin(Math.PI * (0.04 + 0.96 * u) ** 0.8) ** 0.85;

function mangoLeaf(angle: number) {
  const [c, s] = [Math.cos(angle), Math.sin(angle)];
  const us = span(0, 1, 12);
  const rows = us.map((u) => {
    const p = bezier(LEAF, u);
    const q = bezier(LEAF, Math.min(1, u + 0.01));
    const o = bezier(LEAF, Math.max(0, u - 0.01));
    // The crease's normal in the leaf's own plane, pointing up and inward.
    const [tr, ty] = [q.x - o.x, q.y - o.y];
    const l = Math.hypot(tr, ty);
    const [nr, ny] = [ty / l, -tr / l];
    const w = leafWidth(u);
    const edge = (side: number): Vec => {
      const r = p.x + 0.3 * w * nr;
      const y = p.y + 0.3 * w * ny;
      return vec(r * c - side * w * s, y, r * s + side * w * c);
    };
    return { left: edge(-1), mid: vec(p.x * c, p.y, p.x * s), right: edge(1) };
  });
  const blade: Vec[][] = [];
  for (let i = 0; i < rows.length - 1; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    blade.push([a.left, a.mid, b.mid, b.left], [a.mid, a.right, b.right, b.mid]);
  }
  const rib = rows.filter((_, i) => i % 2 === 0 && i < rows.length - 1).map((r) => r.mid);
  return {
    blade,
    rib: tube(
      rib,
      rib.map((_, i) => 0.5 - 0.3 * (i / rib.length)),
      4,
    ),
  };
}

const leaves = Array.from({ length: LEAVES }, (_, k) => mangoLeaf((k / LEAVES) * TAU + 0.3));

// The coconut, husk on: an egg with three soft ridges, point up, and a tuft of
// fibre at the point.
const COCONUT = vec(0, -76, 0);
const HUSK: [number, number][] = span(0, 1, 12).map((u) => {
  const a = Math.PI * u;
  // Blunt at the bottom, drawn to a point at the top.
  return [8.4 * Math.sin(a) ** (u < 0.5 ? 1.25 : 0.9), -10.4 * Math.cos(a)];
});
HUSK[0][0] = 0;
HUSK[HUSK.length - 1][0] = 0;
const ridged = (a: number) => 1 + 0.05 * Math.cos(3 * a + 0.5);
const TUFT = vec(0, COCONUT.y - 10.2, 0);
const tuft = Array.from({ length: 6 }, (_, k) => {
  const a = (k / 6) * TAU + 0.4;
  const lean = k % 2 ? 2.4 : 1.2;
  const strand = [
    TUFT,
    vec(0.5 * lean * Math.cos(a), TUFT.y - 2.4, 0.5 * lean * Math.sin(a)),
    vec(lean * Math.cos(a), TUFT.y - 4.4 - (k % 3) * 0.5, lean * Math.sin(a)),
  ];
  return tube(strand, [0.75, 0.5, 0.12], 5);
}).flat();

// A coin, lying flat: a raised rim round each face and a boss in the middle.
const COIN_RIM: [number, number][] = [
  [3.6, -0.4],
  [4.3, -0.8],
  [5, -0.5],
  [5, 0.5],
  [4.3, 0.8],
  [3.6, 0.4],
];
const COIN_FACE: [number, number][] = [
  [0, -0.4],
  [3.6, -0.4],
];
const COIN_BOSS: [number, number][] = [
  [0, -0.8],
  [1.3, -0.7],
  [1.9, -0.4],
];
const flip = (profile: [number, number][]) => profile.map(([r, y]): [number, number] => [r, -y]);

/** Stand a coin on its edge on the ring round the pot, turned by `tilt`. */
function coin(profiles: [number, number][][], angle: number, tilt: number, sides = 14) {
  const c = vec(34 * Math.cos(angle), -47, 34 * Math.sin(angle));
  const flat = profiles.flatMap((profile) => lathe(profile, c, sides));
  return rotate(flat, c, Math.PI / 2, -angle + tilt, 0);
}
const coins = (profiles: [number, number][][]) =>
  Array.from({ length: 7 }, (_, k) => coin(profiles, (k / 7) * TAU, 0.5 + 0.4 * k)).flat();

const { gloss: GLOSS, metal: METAL, polished: POLISHED, matte: MATTE } = FINISH;

export default costume({
  parts: {
    // One scale on every axis, so the pot is round from above.
    pot: { origin: [0, -40, 0], uniform: true },
    coins: { origin: [0, -47, 0], uniform: true },
  },
  pieces: [
    {
      part: "pot",
      color: "#dea535",
      finish: METAL,
      smooth: true,
      shapes: lathe(KALASH, TOP, 28),
    },
    {
      part: "pot",
      color: "#b0761c",
      finish: POLISHED,
      smooth: true,
      shapes: BANDS.flatMap(([r, y]) => torus(vec(0, y, 0), r, 0.45, 28, 4)),
    },
    {
      part: "pot",
      color: "#f0c24c",
      finish: POLISHED,
      smooth: true,
      shapes: Array.from({ length: STUDS }, (_, k) => {
        const a = ((k + 0.5) / STUDS) * TAU;
        const at = vec(BELLY.radius * Math.cos(a), BELLY.y, BELLY.radius * Math.sin(a));
        return ball(at, 1.25, 1, 3, 6);
      }).flat(),
    },
    // The thread, wound twice round the neck and knotted at the front.
    {
      part: "pot",
      color: "#c4302b",
      finish: MATTE,
      smooth: true,
      shapes: [
        ...torus(vec(0, NECK + 0.5, 0), 7.5, 0.7, 24, 5),
        ...ball(vec(0, NECK, -8.2), 1.2, 1, 4, 8),
        ...tube(
          [vec(0, NECK, -8.2), vec(-1.6, NECK + 2.6, -9), vec(-2, NECK + 5, -11)],
          [0.5, 0.45, 0.4],
          6,
        ),
        ...tube(
          [vec(0, NECK, -8.2), vec(1.4, NECK + 2.4, -9.2), vec(2.4, NECK + 4.2, -11.4)],
          [0.5, 0.45, 0.4],
          6,
        ),
      ],
    },
    {
      part: "pot",
      color: "#f2c230",
      finish: MATTE,
      smooth: true,
      shapes: torus(vec(0, NECK - 0.7, 0), 7.4, 0.6, 24, 5),
    },
    {
      part: "pot",
      // The paler underside is what shows from below; the top is the darker `back`.
      color: "#7cc260",
      back: "#3d9a3a",
      finish: GLOSS,
      smooth: true,
      shapes: leaves.flatMap((l) => l.blade),
    },
    {
      part: "pot",
      color: "#8cc152",
      smooth: true,
      shapes: leaves.flatMap((l) => l.rib),
    },
    {
      part: "pot",
      color: "#8a5a2b",
      finish: MATTE,
      smooth: true,
      shapes: lathe(HUSK, COCONUT, 18, ridged),
    },
    {
      part: "pot",
      color: "#b88a52",
      finish: MATTE,
      smooth: true,
      shapes: tuft,
    },
    {
      part: "coins",
      color: "#f3c94a",
      finish: POLISHED,
      smooth: true,
      shapes: coins([COIN_RIM, COIN_BOSS, flip(COIN_BOSS)]),
    },
    // The coins' flat faces, kept apart from the rims so their edges stay crisp.
    {
      part: "coins",
      color: "#dba932",
      finish: POLISHED,
      shapes: coins([COIN_FACE, flip(COIN_FACE)]),
    },
  ],
});
