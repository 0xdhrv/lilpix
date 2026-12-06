import { ball, bezier, costume, FINISH, lathe, pair, span, tube, vec } from "../costume-shapes.ts";

// A little devil: two lacquered horns that sweep out and back in to a dark
// point, ringed near the base, and a tail that curls up behind the head to a
// spade.

// The right horn's spine, base to tip; the left mirrors it.
const HORN = [vec(20, -38, 2), vec(36, -50, 2), vec(35, -70, 0), vec(21, -80, -3)];
const girth = (s: number) => 0.4 + 7.6 * (1 - s) ** 0.85;
// Where the red gives way to the dark tip.
const TIP = 0.62;
const RIDGES = [0.1, 0.2, 0.3];

const horn = (from: number, to: number, n: number) => {
  const s = span(from, to, n);
  return tube(
    s.map((u) => bezier(HORN, u)),
    s.map(girth),
    12,
  );
};

// A raised ring round the horn: a short, fat stretch of it.
const ridge = (at: number) => {
  const s = [at - 0.022, at - 0.008, at + 0.008, at + 0.022];
  return tube(
    s.map((u) => bezier(HORN, u)),
    s.map((u, i) => girth(u) + (i === 0 || i === 3 ? -0.2 : 0.9)),
    12,
  );
};

// The tail leaves the back of the head low down, swings out to the right and
// climbs to its spade.
const TAIL_BASE = vec(8, 30, 40);
const TAIL = [TAIL_BASE, vec(14, 52, 70), vec(62, 34, 62), vec(54, -6, 52)];
const TAIL_END = bezier(TAIL, 1);
const tail = span(0, 1, 18);

// The spade: a flattened arrowhead standing on the tail's end.
const flat = (a: number) => 1 / Math.hypot(Math.cos(a), Math.sin(a) / 0.34);
const SPADE: [number, number][] = [
  [0, -15],
  [2.6, -11],
  [6.4, -4],
  [7.4, 0],
  [5, 2.4],
  [1.4, 1.2],
];

export default costume({
  parts: { tail: { origin: [TAIL_BASE.x, TAIL_BASE.y, TAIL_BASE.z] } },
  pieces: [
    {
      color: "#d22a30",
      finish: FINISH.gloss,
      smooth: true,
      shapes: pair(horn(0, TIP, 12)),
    },
    {
      color: "#3c0a10",
      finish: FINISH.gloss,
      smooth: true,
      shapes: pair(horn(TIP, 1, 8)),
    },
    {
      color: "#8e1219",
      finish: FINISH.gloss,
      smooth: true,
      shapes: pair(RIDGES.flatMap(ridge)),
    },
    {
      part: "tail",
      color: "#b81f27",
      smooth: true,
      shapes: [
        ...tube(
          tail.map((u) => bezier(TAIL, u)),
          tail.map((u) => 2.6 - 1.1 * u),
          8,
        ),
        ...ball(TAIL_BASE, 2.6, 1, 4, 8),
      ],
    },
    {
      part: "tail",
      color: "#8e1219",
      finish: FINISH.gloss,
      smooth: true,
      shapes: lathe(SPADE, TAIL_END, 16, flat),
    },
  ],
});
