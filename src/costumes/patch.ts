import type { Vec } from "../costume-rig.ts";
import { bezier, costume, FINISH, rotate, span, tube, vec } from "../costume-shapes.ts";

// A jack-o'-lantern: the top of the head is cut out as a ribbed pumpkin lid
// with a twisted stem, a curling tendril and a leaf, propped open on its left
// edge so the candlelight inside shows. Modeled shut and flat, then tipped
// open about the hinge to the pose the motion starts from.

const TAU = Math.PI * 2;
const HINGE = vec(-27, -36.2, 0);
const TILT = 0.24;
const LIFT = 1.2;
const open = (shapes: Vec[][]) =>
  rotate(shapes, HINGE, 0, 0, -TILT).map((face) => face.map((p) => vec(p.x, p.y - LIFT, p.z)));

/** Quads between successive closed rings of points. */
function loft(rings: Vec[][]) {
  const faces: Vec[][] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    const [a, b] = [rings[i], rings[i + 1]];
    for (let k = 0; k < a.length; k++) {
      const n = (k + 1) % a.length;
      faces.push([a[k], a[n], b[n], b[k]]);
    }
  }
  return faces;
}

// The lid: a shallow dome of ten ribs, dipping to the stem at its middle.
const LID = vec(-1, -40, 0);
const RADIUS = 26;
const RIBS = 10;
const AROUND = span(0, TAU, RIBS * 8).slice(0, -1);
/** 1 on the crown of a rib, 0 in the crease between two. */
const rib = (a: number) => Math.abs(Math.sin((RIBS / 2) * a)) ** 0.55;

function skin(rho: number) {
  const dome = 7.6 * (1 - rho ** 2.6) ** 0.6 - 1.8 * Math.exp(-((rho / 0.22) ** 2));
  return AROUND.map((a) => {
    const crease = 1 - rib(a);
    const r = RADIUS * rho * (1 - 0.06 * crease * rho);
    const y = LID.y - dome + 1.5 * crease * Math.sin(Math.PI * Math.min(1, rho + 0.12)) ** 0.5;
    return vec(LID.x + r * Math.cos(a), y, LID.z + r * Math.sin(a));
  });
}

// The cut runs in under the skin, so the lid is a plug: its edge shows the flesh.
const PLUG = 0.84;
const DEEP = 3.6;
const ring = (scale: number, y: number) =>
  AROUND.map((a) =>
    vec(LID.x + RADIUS * scale * Math.cos(a), y, LID.z + RADIUS * scale * Math.sin(a)),
  );
const flesh = loft([skin(1), ring(PLUG, LID.y + DEEP)]);
const under = [ring(PLUG, LID.y + DEEP)];

// The stem: a fluted stalk that twists as it climbs, cut off square. It leans
// right on the flat lid, to stand about upright once the lid is tipped.
const STEM = [vec(-1, -45.4, 0), vec(-0.5, -52, 0), vec(1, -57, 0.5), vec(1.5, -62.5, 1)];
const stemRings = span(0, 1, 12).map((u) => {
  const c = bezier(STEM, u);
  const ahead = bezier(STEM, Math.min(1, u + 0.02));
  const behind = bezier(STEM, Math.max(0, u - 0.02));
  // The ring's plane leans with the spine; z stays its other axis.
  const lean = Math.atan2(ahead.x - behind.x, behind.y - ahead.y);
  const girth = 2.9 + 4.2 * (1 - u) ** 3 + 0.5 * u ** 4;
  return span(0, TAU, 30)
    .slice(0, -1)
    .map((t) => {
      const r = girth * (1 + 0.15 * Math.cos(6 * t + 3.4 * u));
      const across = r * Math.cos(t);
      return vec(
        c.x + across * Math.cos(lean),
        c.y + across * Math.sin(lean),
        c.z + r * Math.sin(t),
      );
    });
});

// The tendril leaves the foot of the stem and winds up into a tight curl.
const CURL = vec(-12, -57, -3);
const lead = [vec(-5, -47.5, -2), vec(-6.5, -49, -2.5), vec(-6.5, -53, -3), vec(-6.5, -57, -3)];
const tendril = [
  ...span(0, 1, 10).map((u) => bezier(lead, u)),
  ...span(0, 1, 34)
    .slice(1)
    .map((u) => {
      const [turn, r] = [-Math.PI * 3.5 * u, 5.5 * (1 - 0.8 * u)];
      return vec(CURL.x + r * Math.cos(turn), CURL.y + r * Math.sin(turn), CURL.z - 2.5 * u);
    }),
];

// The leaf grows from the stem up and to the right, its face to the viewer,
// cupped along the midrib and lobed round the edge.
const LEAF = { base: vec(1.5, -53.5, -1), length: 25, width: 20 };
const unit = (v: Vec) => {
  const l = Math.hypot(v.x, v.y, v.z);
  return vec(v.x / l, v.y / l, v.z / l);
};
const cross = (a: Vec, b: Vec) =>
  vec(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const ALONG = unit(vec(0.97, -0.2, -0.14));
const ACROSS = unit(cross(vec(-0.15, -0.3, -0.94), ALONG));
const FACE = cross(ALONG, ACROSS);
const half = (u: number) =>
  (LEAF.width / 2) *
  Math.sin(Math.PI * u ** 0.8) ** 0.55 *
  (1 + 0.16 * Math.cos(5.5 * Math.PI * u));
function leafAt(u: number, v: number, raise = 0) {
  const w = v * half(u);
  const h = raise + 0.02 * w * w - 4 * u * u + 1.2 * Math.sin(Math.PI * u);
  return vec(
    LEAF.base.x + ALONG.x * u * LEAF.length + ACROSS.x * w + FACE.x * h,
    LEAF.base.y + ALONG.y * u * LEAF.length + ACROSS.y * w + FACE.y * h,
    LEAF.base.z + ALONG.z * u * LEAF.length + ACROSS.z * w + FACE.z * h,
  );
}
const leaf: Vec[][] = [];
const [LONG, WIDE] = [16, 8];
for (let i = 0; i < LONG; i++) {
  for (let j = 0; j < WIDE; j++) {
    const [u0, u1] = [i / LONG, (i + 1) / LONG];
    const [v0, v1] = [(2 * j) / WIDE - 1, (2 * (j + 1)) / WIDE - 1];
    leaf.push([leafAt(u0, v0), leafAt(u1, v0), leafAt(u1, v1), leafAt(u0, v1)]);
  }
}
const vein = (v: number, from: number, to: number, girth: number) => {
  const s = span(from, to, 8);
  return tube(
    s.map((u) => leafAt(u, v * ((u - from) / (to - from)), 0.25)),
    s.map((u) => girth * (1.05 - (u - from) / (to - from))),
    5,
  );
};
const veins = [
  ...vein(0, 0, 0.97, 0.75),
  ...vein(0.8, 0.12, 0.6, 0.4),
  ...vein(-0.8, 0.12, 0.6, 0.4),
  ...vein(0.75, 0.38, 0.85, 0.35),
  ...vein(-0.75, 0.38, 0.85, 0.35),
];

// The light in the gap: from the hole in the head up to the lid's underside.
const HOLE = 0.8;
const cut = loft([ring(HOLE, LID.y - 0.3), ring(HOLE + 0.09, LID.y - 0.3)]);
const lit = open([ring(HOLE, LID.y + DEEP + 0.5)])[0].map((p) =>
  vec(p.x, Math.min(p.y, LID.y - 0.3), p.z),
);
const glow = [...loft([ring(HOLE, LID.y - 0.3), lit]), lit];

const MATTE = FINISH.matte;

export default costume({
  parts: {
    glow: { origin: [0, -40, 0], uniform: true },
    lid: { origin: [HINGE.x, HINGE.y, HINGE.z], uniform: true },
    // The hole's cut edge: on the head, but round like the lid.
    rim: { origin: [0, -40, 0], uniform: true },
  },
  pieces: [
    { part: "rim", color: "#f79a3c", finish: MATTE, shapes: cut },
    { part: "glow", color: "#ffb452", shapes: glow },
    {
      part: "lid",
      color: "#e26616",
      smooth: true,
      shapes: open(loft([1, 0.97, 0.9, 0.78, 0.62, 0.46, 0.32, 0.22, 0.14, 0.06].map(skin))),
    },
    {
      part: "lid",
      color: "#f79a3c",
      finish: MATTE,
      smooth: true,
      shapes: open(flesh),
    },
    { part: "lid", color: "#ffb658", finish: MATTE, shapes: open(under) },
    {
      part: "lid",
      color: "#4e7828",
      finish: MATTE,
      smooth: true,
      shapes: open(loft(stemRings)),
    },
    {
      part: "lid",
      color: "#baba72",
      finish: MATTE,
      shapes: open([stemRings.at(-1)!]),
    },
    {
      part: "lid",
      color: "#72be4c",
      smooth: true,
      shapes: open(
        tube(
          tendril,
          tendril.map((_, i) => 1 - 0.65 * (i / tendril.length)),
          8,
        ),
      ),
    },
    {
      part: "lid",
      color: "#6cbc48",
      back: "#4a8e32",
      smooth: true,
      shapes: open(leaf),
    },
    {
      part: "lid",
      color: "#4a8e32",
      smooth: true,
      shapes: open(veins),
    },
  ],
});
