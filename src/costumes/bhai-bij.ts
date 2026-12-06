import type { Vec } from "../costume-rig.ts";
import {
  ball,
  bezier,
  blob,
  costume,
  FINISH,
  lathe,
  rotate,
  span,
  tube,
  vec,
} from "../costume-shapes.ts";

// A brother dressed for Bhai Bij: a safa wound in orange and red with gold
// zari along the red, its tail hanging down the back, a jewelled brooch and a
// feather kalgi at the front, and his sister's tilak, with grains of rice, on
// the forehead.

const TAU = Math.PI * 2;

type Wrap = { y: number; a: number; b: number; tilt: number; girth: number };
// One turn of cloth each, bottom to top, slanting opposite ways so they cross.
const WRAPS: Wrap[] = [
  { y: -40.5, a: 42, b: 43, tilt: 1.8, girth: 4.6 },
  { y: -45.6, a: 40, b: 41, tilt: -3.4, girth: 4.4 },
  { y: -50.2, a: 37, b: 38, tilt: 3.4, girth: 4.4 },
  { y: -54.8, a: 32.5, b: 33.5, tilt: -3, girth: 4.2 },
  { y: -58.8, a: 26.5, b: 27.5, tilt: 2, girth: 4 },
];
const STEPS = 36;

/** A point on a wrap's centre line: a rounded square round the head, on a slant. */
function onWrap({ y, a, b, tilt }: Wrap, t: number) {
  const [c, s] = [Math.cos(t), Math.sin(t)];
  const x = a * Math.sign(c) * Math.abs(c) ** 0.5;
  return vec(x, y + (tilt * x) / a, b * Math.sign(s) * Math.abs(s) ** 0.5);
}

/**
 * The frame across a wrap at `t`: `out` points away from the head, `up` along
 * the cloth's height.
 */
function across(w: Wrap, t: number) {
  const [p, a, b] = [onWrap(w, t), onWrap(w, t - 0.02), onWrap(w, t + 0.02)];
  const [tx, ty, tz] = [b.x - a.x, b.y - a.y, b.z - a.z];
  // Level and square to the wrap; whichever way that faces, turn it outward.
  const l = Math.hypot(tx, tz) || 1;
  const side = tz * p.x - tx * p.z < 0 ? -1 : 1;
  const out = vec((side * tz) / l, 0, (-side * tx) / l);
  const tl = Math.hypot(tx, ty, tz) || 1;
  const up = vec(
    (out.y * tz - out.z * ty) / tl,
    (out.z * tx - out.x * tz) / tl,
    (out.x * ty - out.y * tx) / tl,
  );
  return { p, out, up: up.y > 0 ? vec(-up.x, -up.y, -up.z) : up };
}

/** A closed tube round a wrap: `ring(t, angle)` is each point of its section. */
function hoop(sides: number, ring: (t: number, angle: number) => Vec) {
  const faces: Vec[][] = [];
  for (let i = 0; i < STEPS; i++) {
    for (let k = 0; k < sides; k++) {
      const [t0, t1] = [(i / STEPS) * TAU, (((i + 1) % STEPS) / STEPS) * TAU];
      const [a0, a1] = [(k / sides) * TAU, (((k + 1) % sides) / sides) * TAU];
      faces.push([ring(t0, a0), ring(t0, a1), ring(t1, a1), ring(t1, a0)]);
    }
  }
  return faces;
}

// The cloth: a roll a little taller than it is thick, uneven as cloth is.
const cloth = (w: Wrap, n: number) =>
  hoop(8, (t, angle) => {
    const { p, out, up } = across(w, t);
    const g = w.girth * (1 + 0.05 * Math.sin(5 * t + 2 * n));
    const [u, v] = [g * Math.cos(angle), 1.12 * g * Math.sin(angle)];
    return vec(p.x + out.x * u + up.x * v, p.y + out.y * u + up.y * v, p.z + out.z * u + up.z * v);
  });

// Zari: a gold cord riding on the outer, upper face of a wrap.
const zari = (w: Wrap, lift: number) =>
  hoop(4, (t, angle) => {
    const { p, out, up } = across(w, t);
    const [c, s] = [Math.cos(lift), Math.sin(lift)];
    const [u, v] = [
      (w.girth + 0.25) * c + 0.5 * Math.cos(angle),
      1.12 * (w.girth + 0.25) * s + 0.5 * Math.sin(angle),
    ];
    return vec(p.x + out.x * u + up.x * v, p.y + out.y * u + up.y * v, p.z + out.z * u + up.z * v);
  });

// The tail of the cloth hangs from under the wraps down the back, in pleats.
const TAIL = { x: 12, top: -46, z: 41.4, width: 17, length: 48 };
// It narrows a little, drifts to one side and its pleats open toward the end.
const onTail = (u: number, q: number) =>
  vec(
    TAIL.x + q * (TAIL.width / 2) * (1 - 0.2 * u) + 3 * u * u,
    TAIL.top + TAIL.length * u + 1.2 * q * u,
    TAIL.z + (0.5 + 0.7 * u) * Math.cos(3 * Math.PI * q),
  );
function tailSheet(from: number, to: number) {
  const [us, qs] = [span(from, to, Math.max(1, Math.round((to - from) * 12))), span(-1, 1, 12)];
  const faces: Vec[][] = [];
  for (let i = 0; i < us.length - 1; i++) {
    for (let k = 0; k < qs.length - 1; k++) {
      faces.push([
        onTail(us[i], qs[k]),
        onTail(us[i], qs[k + 1]),
        onTail(us[i + 1], qs[k + 1]),
        onTail(us[i + 1], qs[k]),
      ]);
    }
  }
  return faces;
}
// Loose threads along the tail's end.
const fringe = span(-0.92, 0.92, 9).flatMap((q, i) => {
  const [a, b] = [onTail(1, q), onTail(1.07 + 0.015 * (i % 3), q)];
  return tube([a, b], [0.5, 0.25], 5);
});

// The brooch faces the viewer where the wraps cross: a scalloped gold plate,
// a ruby, and pearls round it.
const BROOCH = vec(0, -48.5, -46.4);
const facing = (shapes: Vec[][]) => rotate(shapes, BROOCH, Math.PI / 2);
const scallop = (a: number) => 1 + 0.07 * Math.cos(8 * a);
const PLATE: [number, number][] = [
  [0, -0.9],
  [3.3, -0.9],
  [4.7, -0.4],
  [5.2, 0.5],
  [4.6, 1.4],
];
const RUBY: [number, number][] = [
  [0, -2.7],
  [1.3, -2.5],
  [2.3, -1.8],
  [2.8, -0.8],
];
const pearls = Array.from({ length: 8 }, (_, k) => {
  const a = ((k + 0.5) / 8) * TAU;
  return ball(
    vec(BROOCH.x + 4 * Math.cos(a), BROOCH.y + 4 * Math.sin(a), BROOCH.z - 0.9),
    0.8,
    1,
    4,
    8,
  );
}).flat();

// The kalgi: a feather standing in a gold holder on the brooch, curling back
// over the turban.
const KALGI = vec(0, -52, -45);
const QUILL = [vec(0, -52.5, -46.2), vec(0.4, -62, -47), vec(2.5, -73, -44), vec(11, -77.5, -37)];
const ROWS = 16;
const feather = (() => {
  const rows = span(0, 1, ROWS).map((u, i) => {
    const p = bezier(QUILL, u);
    const [a, b] = [bezier(QUILL, Math.max(0, u - 0.02)), bezier(QUILL, Math.min(1, u + 0.02))];
    // Across the quill, in the plane that faces the viewer.
    const [tx, ty] = [b.x - a.x, b.y - a.y];
    const l = Math.hypot(tx, ty) || 1;
    // Every other barb stops short, so the edge is ragged.
    const w = 4.6 * Math.sin(Math.PI * (0.08 + 0.92 * u) ** 0.75) ** 0.6 * (i % 2 ? 0.86 : 1);
    const edge = (side: number) =>
      vec(p.x - (side * w * ty) / l, p.y + (side * w * tx) / l, p.z + 0.35 * w);
    return { left: edge(-1), mid: p, right: edge(1) };
  });
  const vane: Vec[][] = [];
  for (let i = 1; i < rows.length - 1; i++) {
    const [a, b] = [rows[i], rows[i + 1]];
    vane.push([a.left, a.mid, b.mid, b.left], [a.mid, a.right, b.right, b.mid]);
  }
  const shaft = rows.map((r) => vec(r.mid.x, r.mid.y, r.mid.z - 0.15));
  return {
    vane,
    quill: tube(
      shaft,
      shaft.map((_, i) => 0.6 - 0.45 * (i / ROWS)),
      6,
    ),
  };
})();

// The tilak: a streak of kumkum over the eyes, and three grains of rice on it.
const TILAK = vec(0, -22, -40.3);
const streak = [
  Array.from({ length: 16 }, (_, k) => {
    const a = (k / 16) * TAU;
    // Wider at the foot than at the head, like a thumb's stroke.
    const rx = 1.9 * (1 + 0.25 * Math.sin(a));
    return vec(TILAK.x + rx * Math.cos(a), TILAK.y + 4.4 * Math.sin(a), TILAK.z);
  }),
];
const RICE: [number, number, number][] = [
  [-0.5, -20.3, 0.5],
  [0.6, -22.5, -0.4],
  [-0.3, -24.6, 0.2],
];

const { gloss: GLOSS, metal: METAL, polished: POLISHED, matte: MATTE } = FINISH;
const [ORANGE, RED, GOLD] = ["#f28a1d", "#d4352b", "#e8b53c"];

export default costume({
  parts: {
    kalgi: { origin: [KALGI.x, KALGI.y, KALGI.z] },
    tail: { origin: [TAIL.x, TAIL.top, TAIL.z], uniform: true },
  },
  pieces: [
    {
      color: ORANGE,
      finish: MATTE,
      smooth: true,
      shapes: [
        ...[0, 2, 4].flatMap((n) => cloth(WRAPS[n], n)),
        // The crown of the head shows through the last turn, wrapped too.
        ...blob(vec(0, -58.5, 0), 25, 7.5, 26, 6, 14),
      ],
    },
    {
      color: RED,
      finish: MATTE,
      smooth: true,
      shapes: [1, 3].flatMap((n) => cloth(WRAPS[n], n)),
    },
    {
      color: GOLD,
      finish: POLISHED,
      smooth: true,
      shapes: [...zari(WRAPS[1], 0.5), ...zari(WRAPS[1], 0.95), ...zari(WRAPS[3], 0.7)],
    },
    {
      part: "tail",
      color: RED,
      finish: MATTE,
      smooth: true,
      shapes: tailSheet(0, 0.8),
    },
    // A band of zari near the end, and the last of the cloth below it.
    {
      part: "tail",
      color: GOLD,
      finish: METAL,
      smooth: true,
      shapes: tailSheet(0.8, 0.92),
    },
    {
      part: "tail",
      color: ORANGE,
      finish: MATTE,
      smooth: true,
      shapes: [...tailSheet(0.92, 1), ...fringe],
    },
    {
      color: GOLD,
      finish: METAL,
      smooth: true,
      shapes: facing(lathe(PLATE, BROOCH, 24, scallop)),
    },
    {
      color: "#c8102e",
      finish: GLOSS,
      smooth: true,
      shapes: facing(lathe(RUBY, BROOCH, 12)),
    },
    { color: "#fbf6ea", finish: GLOSS, smooth: true, shapes: pearls },
    { color: "#d1132b", finish: MATTE, shapes: streak },
    {
      color: "#fbf6ea",
      smooth: true,
      shapes: RICE.flatMap(([x, y, lean]) => {
        const c = vec(x, y, TILAK.z - 0.3);
        return rotate(blob(c, 0.6, 1.15, 0.45, 4, 6), c, 0, 0, lean);
      }),
    },
    // The feather's holder: a little gold cone it stands in.
    {
      part: "kalgi",
      color: GOLD,
      finish: POLISHED,
      smooth: true,
      shapes: [
        ...lathe(
          [
            [0.7, -4.6],
            [1.5, -3.8],
            [1.1, -1.4],
            [1.7, 0],
            [0, 0.6],
          ],
          vec(0, -52.4, -46.4),
          10,
        ),
        ...ball(vec(0, -53.8, -46.4), 1.5, 0.6, 4, 10),
      ],
    },
    {
      part: "kalgi",
      color: "#fffaf0",
      finish: MATTE,
      smooth: true,
      shapes: feather.vane,
    },
    { part: "kalgi", color: "#e3d8c0", smooth: true, shapes: feather.quill },
  ],
});
