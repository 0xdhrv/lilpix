import type { Vec } from "../costume-rig.ts";
import { ball, bezier, costume, FINISH, lathe, span, tube, vec } from "../costume-shapes.ts";

// Diwali: a clay diya burning on top of the head, its rim and belly painted,
// a cotton wick lying in the oil, and a string of colored lights hung round
// the top edge.

const TAU = Math.PI * 2;

// The diya's bowl, pinched to a spout along +x.
const spout = (a: number) => 1 + 0.5 * Math.max(0, Math.cos(a)) ** 6;
// A small foot, a shallow bowl and a thick rim, rolled over to the inside.
const BOWL: [number, number][] = [
  [6.5, -40],
  [8.1, -40.4],
  [8.7, -41.3],
  [10.2, -42.1],
  [14, -44.2],
  [17.5, -47.6],
  [19.8, -51],
  [20.8, -53.4],
  [20.4, -54.3],
  [19.4, -54.4],
  [18.6, -53.6],
  [17, -51.4],
  [14.5, -49.6],
];
// Paint, a hair proud of the clay: the rim, and a line round the belly.
const RIM: [number, number][] = [
  [20.6, -52.4],
  [21, -53.4],
  [20.55, -54.5],
  [19.35, -54.6],
  [18.5, -53.8],
];
const LINE: [number, number][] = [
  [14.4, -44.2],
  [15.1, -44.7],
  [15.6, -45.4],
];
// The oil brims in a low dome. (A dead flat pool, seen edge on, would be
// drawn through the bowl's wall: costume surfaces are nudged toward the eye.)
const OIL: [number, number][] = [
  [15.6, -50.4],
  [14.6, -51.1],
  [12, -51.7],
  [7, -52],
  [0, -52.05],
];
const TOP = vec(0, 0, 0);

// Dots of paint round the wall under the rim, big and small by turns.
const DOTS = 14;
const dots = (odd: number, size: number) =>
  Array.from({ length: DOTS }, (_, k) => k)
    .filter((k) => k % 2 === odd)
    .flatMap((k) => {
      const a = ((k + 0.5) / DOTS) * TAU;
      const r = 18.75 * spout(a);
      return ball(vec(r * Math.cos(a), -49.4, r * Math.sin(a)), size, 1, 4, 8);
    });

// The wick lies in the oil and rests its lit end on the spout.
const WICK = [vec(11, -52.2, 0), vec(19, -52, 0), vec(25, -53, 0), vec(29.2, -55.2, 0)];
const wick = (from: number, to: number, n: number) => {
  const s = span(from, to, n);
  return tube(
    s.map((u) => bezier(WICK, u)),
    s.map((u) => 1.1 - 0.3 * u),
    8,
  );
};

// The candle's flame outline, shrunk to a diya's.
const FLAME_OUTLINE =
  "M-0.6 -31.3C-0.2 -22.7 7.9 -18.1 8.1 -8.3C8.3 -1.0 4.7 2.3 0.0 2.3C-4.7 2.3 -8.4 -1.0 -8.6 -8.3C-8.8 -18.1 -1.5 -22.7 -0.6 -31.3Z";
const flamePath = FLAME_OUTLINE.replace(/-?\d+(\.\d+)?/g, (n) => (Number(n) * 0.62).toFixed(2));

// Along the sides the string drops to the tops of the ears (which stick out to
// ±44, from y -35.4), clear of them, so no bulb sinks into the shell.
const SAGS = 26;
const HOOKS = [
  vec(-40, -41, -42.5),
  vec(40, -41, -42.5),
  vec(46.5, -36.5, -38),
  vec(46.5, -36.5, 38),
  vec(40, -41, 42.5),
  vec(-40, -41, 42.5),
  vec(-46.5, -36.5, 38),
  vec(-46.5, -36.5, -38),
];
const SPANS = HOOKS.map((a, i) => {
  const b = HOOKS[(i + 1) % HOOKS.length];
  return { a, b, length: Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) };
});
const PERIMETER = SPANS.reduce((sum, s) => sum + s.length, 0);

/** The point `d` along the string, starting at the front-left corner. */
function along(d: number): Vec {
  d = ((d % PERIMETER) + PERIMETER) % PERIMETER;
  for (const { a, b, length } of SPANS) {
    if (d <= length) {
      const f = d / length;
      return vec(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, a.z + (b.z - a.z) * f);
    }
    d -= length;
  }
  return vec(HOOKS[0].x, HOOKS[0].y, HOOKS[0].z);
}

const sagAt = (d: number) => {
  const p = along(d);
  p.y += 3 * Math.sin((Math.PI * (d % (PERIMETER / SAGS))) / (PERIMETER / SAGS));
  return p;
};

const wire = Array.from({ length: SAGS * 4 + 1 }, (_, i) => sagAt((i / (SAGS * 4)) * PERIMETER));

// A bulb hangs from the wire by a socket: [radius, y] below the wire.
const SOCKET: [number, number][] = [
  [0, -0.1],
  [1, 0],
  [1.1, 1.5],
];
const BULB: [number, number][] = [
  [0.95, 1.4],
  [1.9, 2.8],
  [2.05, 4.2],
  [1.2, 5.6],
  [0, 6.1],
];
const hung = (profile: [number, number][], sides: number) => (i: number) =>
  lathe(profile, sagAt(((i + 0.5) / SAGS) * PERIMETER), sides);

// Bulbs take turns round four colors; each color twinkles as one part.
const BULBS = ["glowA", "glowB", "glowC", "glowD"];
const BULB_COLORS = ["#ffc23a", "#ff4f86", "#53e07a", "#4fa8ff"];

const bulbs = BULBS.map((part, n) => ({
  part,
  color: BULB_COLORS[n],
  shapes: Array.from({ length: SAGS / 4 + 1 }, (_, k) => 4 * k + n)
    .filter((i) => i < SAGS)
    .flatMap(hung(BULB, 7)),
}));

const { gloss: GLOSS, matte: MATTE } = FINISH;

export default costume({
  parts: {
    // One scale on every axis, so the bowl is as deep as it is wide.
    diya: { origin: [0, -40, 0], uniform: true },
    flame: { origin: [29, -54.2, 0] },
    ...Object.fromEntries(BULBS.map((b) => [b, {}])),
  },
  pieces: [
    {
      part: "diya",
      color: "#c0602e",
      finish: MATTE,
      smooth: true,
      shapes: lathe(BOWL, TOP, 36, spout),
    },
    {
      part: "diya",
      color: "#f2b632",
      finish: GLOSS,
      smooth: true,
      shapes: [...lathe(RIM, TOP, 36, spout), ...dots(0, 1.35)],
    },
    {
      part: "diya",
      color: "#f6ead0",
      smooth: true,
      shapes: [...lathe(LINE, TOP, 36, spout), ...dots(1, 0.9)],
    },
    {
      part: "diya",
      color: "#e2a23b",
      finish: GLOSS,
      smooth: true,
      shapes: lathe(OIL, TOP, 36, spout),
    },
    { part: "diya", color: "#efe3c8", finish: MATTE, smooth: true, shapes: wick(0, 0.86, 8) },
    // The wick's charred end, under the flame.
    {
      part: "diya",
      color: "#2b2118",
      finish: MATTE,
      smooth: true,
      shapes: [...wick(0.86, 1, 2), ...ball(bezier(WICK, 1), 0.8, 1, 4, 8)],
    },
    {
      color: "#2b2523",
      smooth: true,
      shapes: tube(
        wire,
        wire.map(() => 0.4),
        5,
      ),
    },
    {
      color: "#1f5a36",
      finish: GLOSS,
      smooth: true,
      shapes: Array.from({ length: SAGS }, (_, i) => i).flatMap(hung(SOCKET, 6)),
    },
    ...bulbs,
  ],
  sprites: [{ path: flamePath, color: "#ff8422", at: [0, 0, 0], part: "flame" }],
});
