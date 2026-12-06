import type { Vec } from "../costume-rig.ts";
import { ball, bezier, costume, FINISH, span, torus, tube, vec } from "../costume-shapes.ts";
import { BONE, ears, FUR, FUR_DARK, wingRoots } from "./bat.ts";

// The bat asleep: hung by its feet from a knotty branch with a few glossy
// leaves, ears pointing down, wings folded at its sides. The costume is modeled
// the right way up; the head inside it is turned over (see costumes.ts).

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

// The branch runs left to right, thick end to thin, with a slow bend.
const BRANCH = [vec(-72, -50, -2), vec(-30, -57, -5), vec(22, -48, 1), vec(65, -58, -2)];
const girth = (s: number) => 5.2 - 3.1 * s;
// Knots: [where along, which way round, how wide], swellings in the bark.
const KNOTS = [
  [0.17, 70 * DEG, 0.045],
  [0.6, 20 * DEG, 0.04],
];

/** The branch's radius: fluted like bark, swollen at the knots. */
function bark(s: number, a: number) {
  let r = girth(s) * (1 + 0.06 * Math.sin(7 * a + 9 * s) + 0.03 * Math.sin(3 * a - 14 * s));
  for (const [at, facing, width] of KNOTS) {
    r += 1.5 * Math.exp(-(((s - at) / width) ** 2)) * Math.max(0, Math.cos(a - facing)) ** 2;
  }
  return r;
}

/** A point on the branch's skin: `a` round it from the top toward the front, `lift` off the bark. */
function onBranch(s: number, a: number, lift = 0): Vec {
  const c = bezier(BRANCH, s);
  const [p, q] = [bezier(BRANCH, s - 0.01), bezier(BRANCH, s + 0.01)];
  const l = Math.hypot(q.x - p.x, q.y - p.y, q.z - p.z);
  const [tx, ty, tz] = [(q.x - p.x) / l, (q.y - p.y) / l, (q.z - p.z) / l];
  // Across the branch: `up`, and `front` square to it.
  const ul = Math.hypot(tx, ty);
  const [ux, uy] = [ty / ul, -tx / ul];
  const [fx, fy, fz] = [-tz * uy, tz * ux, tx * uy - ty * ux];
  const r = bark(s, a) + lift;
  const [cos, sin] = [Math.cos(a) * r, Math.sin(a) * r];
  return vec(c.x + ux * cos + fx * sin, c.y + uy * cos + fy * sin, c.z + fz * sin);
}

const [ALONG, ROUND] = [32, 12];
const branch: Vec[][] = [];
for (let i = 0; i < ALONG; i++) {
  for (let k = 0; k < ROUND; k++) {
    const at = (di: number, dk: number) => onBranch((i + di) / ALONG, ((k + dk) / ROUND) * TAU);
    branch.push([at(0, 0), at(0, 1), at(1, 1), at(1, 0)]);
  }
}
// The thick end's sawn face, or a smaller ring of it standing just proud.
const sawn = (scale: number, out = 0) => {
  const c = bezier(BRANCH, 0);
  return Array.from({ length: ROUND }, (_, k) => {
    const p = onBranch(0, (k / ROUND) * TAU);
    return vec(
      c.x + (p.x - c.x) * scale - out,
      c.y + (p.y - c.y) * scale,
      c.z + (p.z - c.z) * scale,
    );
  });
};

// Furrows: dark seams running along the bark.
const furrow = (from: number, to: number, a: number) => {
  const s = span(from, to, 10);
  return tube(
    s.map((u, i) => onBranch(u, a + 0.25 * Math.sin(i), -0.1)),
    s.map((_, i) => 0.2 + 0.4 * Math.sin((Math.PI * i) / 10)),
    4,
  );
};
// The eye of each knot: a dark ring on its swelling.
const eye = ([at, facing, width]: number[]) =>
  torus(vec(0, 0, 0), 1, 0.22, 12, 4).map((face) =>
    face.map((p) => onBranch(at + 0.3 * width * p.x, facing + 0.45 * p.z, 0.1 + 1.9 * p.y)),
  );

// A twig climbs off the branch near its thin end and carries two leaves.
const TWIG = [onBranch(0.74, 0, -1), vec(37, -60, -3), vec(41, -65, -3), vec(47, -69, -4)];
const twig = span(0, 1, 8);
// A snapped-off stub on the thick end, cut pale.
const STUB = [onBranch(0.3, -20 * DEG, -1), vec(-37, -62.5, -1)];

/** A leaf from `base` along `dir`, `side` across it: two halves folded on a pale midrib. */
function frond(base: Vec, dir: Vec, side: Vec, length: number, width: number) {
  const normal = vec(
    dir.y * side.z - dir.z * side.y,
    dir.z * side.x - dir.x * side.z,
    dir.x * side.y - dir.y * side.x,
  );
  const [rows, cols] = [9, 4];
  const at = (i: number, k: number, lift = 0) => {
    const u = i / rows;
    const v = (k / cols) * 2 - 1;
    const half = (width / 2) * Math.sin(Math.PI * u ** 0.75) ** 0.8;
    // Folded up along the midrib, and drooping toward the tip.
    const h = 0.4 * Math.abs(v) * half - 0.18 * length * u * u + lift;
    return vec(
      base.x + dir.x * length * u + side.x * half * v + normal.x * h,
      base.y + dir.y * length * u + side.y * half * v + normal.y * h,
      base.z + dir.z * length * u + side.z * half * v + normal.z * h,
    );
  };
  const blade: Vec[][] = [];
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < cols; k++) {
      blade.push([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]);
    }
  }
  const spine = span(0, rows, rows).map((i) => at(i, cols / 2, 0.1));
  const rib = tube(
    spine,
    spine.map((_, i) => 0.55 - 0.045 * i),
    5,
  );
  // Side veins, from the midrib out toward each edge.
  const veins = [2, 4, 6].flatMap((i) =>
    [0, cols].map((k) => {
      const line = [at(i, cols / 2, 0.1), at(i + 0.7, (cols / 2 + k) / 2, 0.15), at(i + 1.2, k)];
      return tube(line, [0.3, 0.25, 0.08], 4);
    }),
  );
  return { blade, rib: [...rib, ...veins.flat()] };
}

const unit = (x: number, y: number, z: number) => {
  const l = Math.hypot(x, y, z);
  return vec(x / l, y / l, z / l);
};
const TWIG_END = bezier(TWIG, 1);
const TWIG_MID = bezier(TWIG, 0.5);
const leaves = [
  frond(TWIG_END, unit(0.5, -0.85, -0.1), unit(0.85, 0.5, 0.2), 20, 12),
  frond(TWIG_MID, unit(-0.8, -0.55, -0.2), unit(0.55, -0.8, 0.25), 15, 9.5),
  frond(bezier(BRANCH, 0.995), unit(0.45, 0.85, -0.25), unit(0.85, -0.45, 0.3), 17, 10.5),
];

/** How far along the branch it crosses `x`. */
function branchAt(x: number) {
  let [lo, hi] = [0, 1];
  for (let i = 0; i < 20; i++) {
    const mid = (lo + hi) / 2;
    if (bezier(BRANCH, mid).x < x) lo = mid;
    else hi = mid;
  }
  return lo;
}

// A foot: the leg comes up behind the branch, and three toes hook over the top
// of it, each ending in a claw at the front.
const TOES = [-2.5, 0, 2.5];
const GRIP = { from: -115 * DEG, to: 62 * DEG, claw: 112 * DEG };
/** A tube whose path loops over the branch, built on its side, where `tube` keeps its bearings. */
function hooked(points: Vec[], radii: number[], sides: number) {
  const turn = (p: Vec) => vec(p.z, p.y, p.x);
  return tube(points.map(turn), radii, sides).map((face) => face.map(turn));
}
function foot(x: number) {
  const along = (dx: number) => branchAt(x + dx);
  const ankle = onBranch(along(0), GRIP.from, 1.4);
  const toe = (dx: number) => {
    const a = span(GRIP.from, GRIP.to, 10);
    return hooked(
      a.map((w) => onBranch(along(dx * (0.45 + 0.55 * ((w - GRIP.from) / 3))), w, 0.7)),
      a.map((_, i) => 1.15 - 0.035 * i),
      6,
    );
  };
  const claw = (dx: number) => {
    const a = span(GRIP.to, GRIP.claw, 5);
    return hooked(
      a.map((w, i) => onBranch(along(dx), w, 0.7 + 0.12 * i)),
      a.map((_, i) => 0.8 - 0.15 * i),
      6,
    );
  };
  const leg = [vec(x, -38, 6), vec(x, -44, 7), ankle];
  return {
    skin: [...hooked(leg, [2, 1.6, 1.5], 8), ...ball(ankle, 2.1, 1, 5, 8), ...TOES.flatMap(toe)],
    claws: TOES.flatMap(claw),
  };
}
const feet = [-8, 8].map(foot);

const flipped = (shapes: Vec[][]) => shapes.map((face) => face.map((p) => vec(p.x, -p.y, p.z)));

const BARK = "#705038";
const { matte: MATTE, gloss: GLOSS } = FINISH;

export default costume({
  // Rebuilt every frame by the motion: the membranes, then their bones.
  parts: { wingR: {}, wingL: {}, bonesR: {}, bonesL: {} },
  pieces: [
    ...ears(flipped),
    { color: FUR, smooth: true, shapes: wingRoots(5, -10) },
    { part: "wingR", color: FUR, back: FUR_DARK, shapes: [] },
    { part: "wingL", color: FUR, back: FUR_DARK, shapes: [] },
    { part: "bonesR", color: BONE, shapes: [] },
    { part: "bonesL", color: BONE, shapes: [] },
    { color: BARK, finish: MATTE, smooth: true, shapes: branch },
    {
      color: "#4e3626",
      finish: MATTE,
      smooth: true,
      shapes: [
        ...furrow(0.04, 0.3, 50 * DEG),
        ...furrow(0.22, 0.52, 110 * DEG),
        ...furrow(0.36, 0.7, 30 * DEG),
        ...furrow(0.58, 0.9, 80 * DEG),
        ...furrow(0.1, 0.42, -40 * DEG),
        ...furrow(0.5, 0.82, -60 * DEG),
        ...KNOTS.flatMap(eye),
      ],
    },
    {
      color: BARK,
      finish: MATTE,
      smooth: true,
      shapes: [
        ...tube(
          twig.map((u) => bezier(TWIG, u)),
          twig.map((u) => 1.3 - 0.7 * u),
          8,
        ),
        ...ball(TWIG_END, 0.7, 1, 4, 8),
        ...ball(bezier(BRANCH, 1), girth(1), 1, 5, ROUND),
        ...tube(STUB, [1.9, 1.5], 8),
      ],
    },
    // Sawn wood: the thick end's face with its heart, and the stub's.
    { color: "#d6a86e", finish: MATTE, shapes: [sawn(1)] },
    { color: "#a97c4a", finish: MATTE, shapes: [sawn(0.5, 0.15)] },
    {
      color: "#d6a86e",
      finish: MATTE,
      smooth: true,
      shapes: ball(STUB[1], 1.45, 0.5, 4, 8),
    },
    {
      color: "#809c5c",
      finish: GLOSS,
      smooth: true,
      shapes: leaves.flatMap((l) => l.blade),
    },
    { color: "#a9c27c", smooth: true, shapes: leaves.flatMap((l) => l.rib) },
    { color: "#3e3056", smooth: true, shapes: feet.flatMap((f) => f.skin) },
    {
      color: "#1f1830",
      finish: GLOSS,
      smooth: true,
      shapes: feet.flatMap((f) => f.claws),
    },
  ],
});
