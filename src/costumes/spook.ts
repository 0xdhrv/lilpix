import type { Vec } from "../costume-rig.ts";
import { costume, FINISH, span, tube, vec } from "../costume-shapes.ts";

// A ghost: the head is the top of a bedsheet whose skirt hangs from its lower
// edge, falling in soft folds to a wavy, rolled hem that trails off in a few
// wisps, under a longer veil of gauze. The motion blows the skirt about (see
// `spook` in costume-motion.ts); it's modeled as the wind leaves it at rest.

const TAU = Math.PI * 2;
// The skirt starts just inside the head's lower edge and hangs to about HEM.
const TOP = 33;
const HEM = 58;
// How far the wind has already pushed the hem toward -x.
const LEAN = 7;

/** The head's outline from above, a rounded box, by angle from the front. */
const outline = (a: number) =>
  (Math.abs(Math.sin(a) / 43.6) ** 8 + Math.abs(Math.cos(a) / 39.6) ** 8) ** -0.125;

/** Folds round the sheet, in [-1, 1]: a few broad ones with finer ones between. */
const folds = (a: number, seed: number) =>
  0.62 * Math.cos(9 * a + seed) + 0.38 * Math.cos(14 * a + 2.3 * seed + 1);

// Where the hem trails off into wisps, on the side the wind leaves by.
const WISPS = [
  { at: -1.25, drop: 9, width: 0.11 },
  { at: -2.05, drop: 12, width: 0.13 },
  { at: -2.75, drop: 7, width: 0.1 },
  { at: 2.6, drop: 8, width: 0.11 },
];

/** How low the hem hangs at this angle: it dips where a fold swings out. */
function hem(a: number, seed: number, wisps: number) {
  let y = HEM + 2.6 * folds(a, seed) + 1.4 * Math.cos(3 * a + seed);
  for (const w of WISPS) {
    const d = Math.atan2(Math.sin(a - w.at), Math.cos(a - w.at)) / w.width;
    y += wisps * w.drop * Math.exp(-d * d);
  }
  return y;
}

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/**
 * A point on a sheet: `a` round from the front, `n` from the head down to the
 * hem. `out` sets it off from the skirt, `longer` drops its hem.
 */
function sheetAt(a: number, n: number, seed: number, out: number, longer: number, wisps: number) {
  const flare = -0.6 + 3.2 * ease(n / 0.18) + 6.5 * n ** 1.5;
  const r = outline(a) + out * ease(n / 0.1) + flare + 3.6 * n ** 1.2 * folds(a, seed);
  const y = TOP + (hem(a, seed, wisps) + longer - TOP) * n;
  return vec(r * Math.sin(a) - LEAN * n * n * (2 - n), y, -r * Math.cos(a));
}

function sheet(around: number, down: number, at: (a: number, n: number) => Vec) {
  const faces: Vec[][] = [];
  const angle = (i: number) => (i / around) * TAU - Math.PI;
  for (let i = 0; i < around; i++) {
    for (let j = 0; j < down; j++) {
      const [n0, n1] = [j / down, (j + 1) / down];
      faces.push([at(angle(i), n0), at(angle(i + 1), n0), at(angle(i + 1), n1), at(angle(i), n1)]);
    }
  }
  return faces;
}

const skirtAt = (a: number, n: number) => sheetAt(a, n, 0.4, 0, 0, 1);
const veilAt = (a: number, n: number) => sheetAt(a, n, 0.4, 2.6, 5, 0.6);

// The hem is rolled over and sewn: a thin cord all the way round it.
const hemLine = span(-Math.PI, Math.PI, 120).map((a) => skirtAt(a, 1));

export default costume({
  parts: { skirt: {} },
  pieces: [
    {
      part: "skirt",
      color: "#ececf3",
      back: "#c4c4d2",
      smooth: true,
      shapes: sheet(120, 12, skirtAt),
    },
    {
      part: "skirt",
      color: "#fbfbff",
      finish: FINISH.matte,
      smooth: true,
      shapes: tube(
        hemLine,
        hemLine.map(() => 0.8),
        4,
      ),
    },
    {
      part: "skirt",
      color: "#ffffff",
      opacity: 0.5,
      finish: FINISH.matte,
      smooth: true,
      shapes: sheet(120, 8, veilAt),
    },
  ],
});
