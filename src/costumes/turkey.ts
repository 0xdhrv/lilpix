import type { Vec } from "../costume-rig.ts";
import { ball, bezier, blob, costume, FINISH, mirror, span, tube, vec } from "../costume-shapes.ts";

// A turkey: a fan of banded tail feathers behind the head, each with its
// quill, a rump where they meet, barred wings on the sides, and a hooked beak
// under the screen with a snood draped off it and a wattle hanging below.

const unit = (x: number, y: number, z: number) => {
  const l = Math.hypot(x, y, z);
  return vec(x / l, y / l, z / l);
};

// The tail fans out behind the head from here; costume-motion.ts spreads it.
const FAN = vec(0, -8, 46);
const FEATHERS = 13;
const SPREAD = 84 * (Math.PI / 180);
const [LENGTH, WIDTH, ROOT] = [70, 23, 6];

// Bands of color from the root out. Each band's edge is the feather's own
// outline, shrunk toward the root, so the fan reads as scalloped arcs.
const BANDS = [
  { color: "#d23f2a", rows: [0.06, 0.2, 0.34, 0.46] },
  { color: "#b8632a", rows: [0.46, 0.58, 0.7] },
  { color: "#5e3319", rows: [0.7, 0.8, 0.9] },
  { color: "#f1e2c2", rows: [0.9, 0.95, 1] },
];

// Where the blade gives way to the round tip, along the feather.
const BLADE = 0.72;

/**
 * The outline of a feather one unit long and one across: `t` runs from one
 * side of the root (-1) round the tip (0) to the other (1), as [along, across].
 */
function outline(t: number): [number, number] {
  const q = Math.abs(t);
  if (q <= 0.5) {
    const a = q * Math.PI;
    return [BLADE + (1 - BLADE) * Math.cos(a), 0.5 * Math.sign(t) * Math.sin(a)];
  }
  const u = BLADE * (1 - 1.9 * (q - 0.5));
  return [u, 0.5 * Math.sign(t) * Math.sin((u / BLADE) * (Math.PI / 2)) ** 0.6];
}
const EDGE = [-1, -0.75, -0.5, -0.38, -0.25, -0.12, 0, 0.12, 0.25, 0.38, 0.5, 0.75, 1];

/** A point of feather `i`: on its outline at `t`, shrunk toward the root by `k`. */
function onFeather(i: number, k: number, t: number) {
  const a = -SPREAD + (2 * SPREAD * i) / (FEATHERS - 1);
  const [s, c] = [Math.sin(a), Math.cos(a)];
  const [along, across] = outline(t);
  const [u, w] = [ROOT + k * along * LENGTH, k * across * WIDTH];
  // Ridged along the quill, and lapped over its neighbor like a shingle,
  // outward from the middle feather.
  const lap = Math.sign(i - (FEATHERS - 1) / 2) * 2.4 * across;
  const ridge = 1.6 * (1 - 2 * Math.abs(across));
  return vec(FAN.x + s * u + c * w, FAN.y - c * u + s * w, FAN.z + 1.6 + k * (lap - ridge));
}

const band = (rows: number[]) =>
  Array.from({ length: FEATHERS }, (_, i) => {
    const faces: Vec[][] = [];
    for (let r = 0; r < rows.length - 1; r++) {
      for (let e = 0; e < EDGE.length - 1; e++) {
        faces.push([
          onFeather(i, rows[r], EDGE[e]),
          onFeather(i, rows[r], EDGE[e + 1]),
          onFeather(i, rows[r + 1], EDGE[e + 1]),
          onFeather(i, rows[r + 1], EDGE[e]),
        ]);
      }
    }
    return faces;
  }).flat();

// The quill runs up the middle of each feather, proud of both faces.
const quills = Array.from({ length: FEATHERS }, (_, i) => {
  const ks = span(0, 0.95, 6);
  return tube(
    ks.map((k) => onFeather(i, k, 0)),
    ks.map((k) => 0.8 - 0.55 * k),
    5,
  );
}).flat();

/**
 * A wing feather from `base` along `dir`, `side` across it and bowed toward
 * `out`. Returns the stretch of it between two points along its length.
 */
function plume(base: Vec, dir: Vec, side: Vec, out: Vec, length: number, width: number) {
  const at = (u: number, w: number) => {
    const half = (width / 2) * Math.sin(Math.PI * u ** 0.7) ** 0.6 * w;
    const bow = 1.6 * (1 - w * w) * Math.sin(Math.PI * u);
    return vec(
      base.x + dir.x * u * length + side.x * half + out.x * bow,
      base.y + dir.y * u * length + side.y * half + out.y * bow,
      base.z + dir.z * u * length + side.z * half + out.z * bow,
    );
  };
  return (from: number, to: number) => {
    const us = span(from, to, Math.max(1, Math.round((to - from) * 10)));
    const faces: Vec[][] = [];
    for (let i = 0; i < us.length - 1; i++) {
      for (const w of [-1, 0]) {
        faces.push([at(us[i], w), at(us[i], w + 1), at(us[i + 1], w + 1), at(us[i + 1], w)]);
      }
    }
    return faces;
  };
}

// The right wing: five feathers from the shoulder, the longest sweeping back,
// each shorter one lying over it and pointing further down.
const SHOULDER = vec(45.5, -18, -6);
const WING = [
  { lean: 1.1, length: 38 },
  { lean: 0.86, length: 36 },
  { lean: 0.62, length: 32 },
  { lean: 0.38, length: 27 },
  { lean: 0.14, length: 21 },
].map(({ lean, length }, n) => {
  const [dy, dz] = [Math.cos(lean), Math.sin(lean)];
  return plume(
    vec(SHOULDER.x + 0.7 * n, SHOULDER.y, SHOULDER.z),
    unit(0.12, dy, dz),
    vec(0, -dz, dy),
    vec(1, 0, 0),
    length,
    12,
  );
});
const wing = (from: number, to: number) => WING.flatMap((feather) => feather(from, to));
// The coverts: a smooth pad over the feathers' roots.
const coverts = blob(vec(SHOULDER.x + 1.4, SHOULDER.y + 5, SHOULDER.z + 5), 2.6, 9, 10, 8, 14);

// The beak: a stout cone under the screen, hooked down so it reads from the front.
const BEAK = [vec(0, 34.6, -39), vec(0, 34.4, -46), vec(0, 37, -50.5), vec(0, 43.5, -50)];
const beakGirth = (u: number) => 0.5 + 4.3 * (1 - u) ** 0.7;
const beak = (from: number, to: number, n: number) => {
  const us = span(from, to, n);
  return tube(
    us.map((u) => bezier(BEAK, u)),
    us.map(beakGirth),
    12,
  );
};

// The snood drapes off the top of the beak and down one side of it.
const SNOOD = [vec(-0.5, 31, -40.5), vec(3.5, 28.6, -47), vec(8, 32.5, -48.5), vec(7, 41.5, -45.5)];
const snood = span(0, 1, 12);
const snoodGirth = (u: number) => 1.1 + 0.6 * Math.sin(Math.PI * u ** 1.4);

// The wattle hangs under the chin, behind the beak's tip, and swings from there.
const CHIN = vec(-1, 39.6, -42);

const { gloss: GLOSS, matte: MATTE } = FINISH;
const RED = "#d8312a";

export default costume({
  parts: {
    tail: { origin: [FAN.x, FAN.y, FAN.z] },
    wattle: { origin: [CHIN.x, CHIN.y, CHIN.z] },
    wingL: { origin: [-44, -18, -6] },
    wingR: { origin: [44, -18, -6] },
  },
  pieces: [
    ...BANDS.map(({ color, rows }) => ({
      part: "tail",
      color,
      finish: MATTE,
      smooth: true,
      shapes: band(rows),
    })),
    { part: "tail", color: "#f6ecd2", finish: MATTE, smooth: true, shapes: quills },
    {
      color: "#6b4226",
      finish: MATTE,
      smooth: true,
      shapes: blob(vec(FAN.x, FAN.y + 3, FAN.z), 17, 15, 9, 10, 20),
    },
    ...[
      { color: "#7a4522", from: 0.03, to: 0.6 },
      { color: "#ecdcb8", from: 0.6, to: 0.72 },
      { color: "#472812", from: 0.72, to: 1 },
    ].flatMap(({ color, from, to }) => [
      { part: "wingR", color, finish: MATTE, smooth: true, shapes: wing(from, to) },
      { part: "wingL", color, finish: MATTE, smooth: true, shapes: mirror(wing(from, to)) },
    ]),
    { part: "wingR", color: "#8b5a35", finish: MATTE, smooth: true, shapes: coverts },
    { part: "wingL", color: "#8b5a35", finish: MATTE, smooth: true, shapes: mirror(coverts) },
    { color: "#e8a83a", smooth: true, shapes: beak(0, 0.6, 7) },
    {
      color: "#b9772a",
      smooth: true,
      shapes: [...beak(0.6, 1, 5), ...ball(bezier(BEAK, 1), beakGirth(1), 1, 4, 12)],
    },
    {
      color: RED,
      finish: GLOSS,
      smooth: true,
      shapes: [
        ...tube(
          snood.map((u) => bezier(SNOOD, u)),
          snood.map(snoodGirth),
          10,
        ),
        ...ball(bezier(SNOOD, 1), snoodGirth(1), 1, 5, 10),
      ],
    },
    {
      part: "wattle",
      color: RED,
      finish: GLOSS,
      smooth: true,
      shapes: [
        ...blob(vec(CHIN.x - 2.2, CHIN.y + 6.6, CHIN.z), 3.7, 7.2, 3.2, 8, 12),
        ...blob(vec(CHIN.x + 3, CHIN.y + 5.2, CHIN.z + 0.4), 3, 5.6, 2.7, 8, 12),
      ],
    },
  ],
});
