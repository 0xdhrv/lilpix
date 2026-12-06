import { positions, toBot, type PartInfo, type Vec } from "./costume-rig.ts";

// Low-poly shapes for costumes, in the logo's head coordinates (see
// costume-rig.ts): x right, y down, z away from the viewer. Each is a list of
// flat polygons; drawn unindexed, they get the logo's faceted look.

const TAU = Math.PI * 2;

/** Surface finish for a costume group: the default is the logo's satin plastic. */
export type Finish = { roughness: number; metalness: number };

/** Finishes costumes share, so one material looks the same on all of them. */
export const FINISH = {
  /** Lacquer, enamel, wet or polished things. */
  gloss: { roughness: 0.14, metalness: 0.35 },
  /** Brushed or cast metal: iron, steel, pewter. */
  metal: { roughness: 0.38, metalness: 0.85 },
  /** Polished metal: gold, brass, chrome. */
  polished: { roughness: 0.16, metalness: 1 },
  /** Glass; give the piece an `opacity` too. */
  glass: { roughness: 0.04, metalness: 0.75 },
  /** Cloth, felt, fur, paper, wood, rubber: no shine at all. */
  matte: { roughness: 1, metalness: 0 },
} satisfies Record<string, Finish>;

type Group = {
  /** Moving part this belongs to; its positions are relative to the part's pivot. */
  part?: string;
  color: string;
  back?: string;
  opacity?: number;
  finish?: Finish;
  /** Shade with shared normals instead of the logo's flat facets. */
  smooth?: boolean;
  positions: number[];
};
/**
 * A flat 2D shape (flames, sprouts, antenna tips): an SVG path in the logo's
 * units, drawn around its anchor or, if absolute, in head coordinates.
 */
type Sprite = {
  path: string;
  color: string;
  opacity?: number;
  at: [number, number, number];
  /** For paths drawn in head coordinates: moves them around the anchor. */
  shift?: [number, number];
  part?: string;
};
export type CostumeData = {
  parts?: Record<string, PartInfo>;
  groups: Group[];
  sprites: Sprite[];
  threads?: [number, number, number][];
};

export const vec = (x: number, y: number, z: number): Vec => ({ x, y, z });

/** A point on the cubic bezier through four control points, at s in [0, 1]. */
export function bezier([a, b, c, d]: Vec[], s: number) {
  const k = [(1 - s) ** 3, 3 * s * (1 - s) ** 2, 3 * s * s * (1 - s), s ** 3];
  return vec(
    k[0] * a.x + k[1] * b.x + k[2] * c.x + k[3] * d.x,
    k[0] * a.y + k[1] * b.y + k[2] * c.y + k[3] * d.y,
    k[0] * a.z + k[1] * b.z + k[2] * c.z + k[3] * d.z,
  );
}

/** n + 1 evenly spaced values from `from` to `to`. */
export const span = (from: number, to: number, n: number) =>
  Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n);

/** The shapes, flipped left to right. */
export const mirror = (shapes: Vec[][]) =>
  shapes.map((face) => face.map((p) => vec(-p.x, p.y, p.z)));

/** The shapes and their mirror image, for pairs: horns, ears, wings. */
export const pair = (shapes: Vec[][]) => [...shapes, ...mirror(shapes)];

export function tube(points: Vec[], radii: number[], sides = 6) {
  const rings = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)];
    const b = points[Math.min(points.length - 1, i + 1)];
    let tx = b.x - a.x;
    let ty = b.y - a.y;
    let tz = b.z - a.z;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tx /= tl;
    ty /= tl;
    tz /= tl;
    let ux = -ty;
    let uy = tx;
    let uz = 0;
    if (Math.hypot(ux, uy) < 0.1) [ux, uy, uz] = [0, -tz, ty];
    const ul = Math.hypot(ux, uy, uz) || 1;
    ux /= ul;
    uy /= ul;
    uz /= ul;
    const vx = ty * uz - tz * uy;
    const vy = tz * ux - tx * uz;
    const vz = tx * uy - ty * ux;
    return Array.from({ length: sides }, (_, k) => {
      const c = Math.cos((k / sides) * TAU) * radii[i];
      const s = Math.sin((k / sides) * TAU) * radii[i];
      return vec(p.x + ux * c + vx * s, p.y + uy * c + vy * s, p.z + uz * c + vz * s);
    });
  });
  const quads: Vec[][] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      quads.push([rings[i][k], rings[i][n], rings[i + 1][n], rings[i + 1][k]]);
    }
  }
  return quads;
}

export function ball(c: Vec, r: number, sy = 1, rows = 5, sides = 8) {
  const faces: Vec[][] = [];
  const at = (i: number, k: number) => {
    const a = (i / rows) * Math.PI;
    const b = (k / sides) * TAU;
    return vec(
      c.x + r * Math.sin(a) * Math.cos(b),
      c.y - r * sy * Math.cos(a),
      c.z + r * Math.sin(a) * Math.sin(b),
    );
  };
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < sides; k++) {
      const quad = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
      // Collapse the zero-area edges at the poles to triangles.
      faces.push(i === 0 ? [quad[0], quad[2], quad[3]] : i === rows - 1 ? quad.slice(0, 3) : quad);
    }
  }
  return faces;
}

export function disc(c: Vec, r: number, sides = 8) {
  return Array.from({ length: sides }, (_, k) =>
    vec(c.x + r * Math.cos((k / sides) * TAU), c.y + r * Math.sin((k / sides) * TAU), c.z),
  );
}

export function blob(c: Vec, rx: number, ry: number, rz: number, rows = 5, sides = 8) {
  return ball(vec(0, 0, 0), 1, 1, rows, sides).map((face) =>
    face.map((p) => vec(c.x + p.x * rx, c.y + p.y * ry, c.z + p.z * rz)),
  );
}

/**
 * A surface of revolution about the vertical through `c`: `profile` is
 * [radius, y] pairs, top to bottom or either way. `stretch` scales the radius
 * by angle (0 points along +x), for shapes that aren't round.
 */
export function lathe(
  profile: [number, number][],
  c: Vec,
  sides = 12,
  stretch: (angle: number) => number = () => 1,
) {
  const rings = profile.map(([r, y]) =>
    Array.from({ length: sides }, (_, k) => {
      const a = (k / sides) * TAU;
      const s = r * stretch(a);
      return vec(c.x + s * Math.cos(a), c.y + y, c.z + s * Math.sin(a));
    }),
  );
  const faces: Vec[][] = [];
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      const [a, b] = [rings[i], rings[i + 1]];
      // A ring of radius 0 is a point: its quads collapse to triangles.
      if (profile[i][0] === 0) faces.push([a[k], b[n], b[k]]);
      else if (profile[i + 1][0] === 0) faces.push([a[k], a[n], b[k]]);
      else faces.push([a[k], a[n], b[n], b[k]]);
    }
  }
  return faces;
}

/**
 * A ring lying flat about the vertical through `c`: `radius` to the middle of
 * its tube, `thickness` the tube's radius. Rotate it to stand it up.
 */
export function torus(c: Vec, radius: number, thickness: number, segments = 24, sides = 8) {
  const at = (i: number, k: number) => {
    const [a, b] = [(i / segments) * TAU, (k / sides) * TAU];
    const r = radius + thickness * Math.cos(b);
    return vec(c.x + r * Math.cos(a), c.y + thickness * Math.sin(b), c.z + r * Math.sin(a));
  };
  const faces: Vec[][] = [];
  for (let i = 0; i < segments; i++) {
    for (let k = 0; k < sides; k++) {
      faces.push([at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)]);
    }
  }
  return faces;
}

/** Rotate shapes about `c`: about x, then y, then z, in radians. */
export function rotate(shapes: Vec[][], c: Vec, x = 0, y = 0, z = 0) {
  const [cx, sx, cy, sy, cz, sz] = [x, y, z].flatMap((a) => [Math.cos(a), Math.sin(a)]);
  return shapes.map((face) =>
    face.map((p) => {
      let dx = p.x - c.x;
      let dy = p.y - c.y;
      let dz = p.z - c.z;
      [dy, dz] = [dy * cx - dz * sx, dy * sx + dz * cx];
      [dx, dz] = [dx * cy + dz * sy, -dx * sy + dz * cy];
      [dx, dy] = [dx * cz - dy * sz, dx * sz + dy * cz];
      return vec(c.x + dx, c.y + dy, c.z + dz);
    }),
  );
}

/**
 * A flat leaf from `base` along `dir` (a unit vector), `length` long and
 * `width` across at its widest, lying in the plane of `dir` and `side`.
 */
export function leaf(base: Vec, dir: Vec, side: Vec, length: number, width: number, steps = 6) {
  const at = (u: number, w: number) =>
    vec(
      base.x + dir.x * u * length + side.x * w,
      base.y + dir.y * u * length + side.y * w,
      base.z + dir.z * u * length + side.z * w,
    );
  const edge = Array.from({ length: steps + 1 }, (_, i) => i / steps);
  const half = (u: number) => (width / 2) * Math.sin(Math.PI * u) ** 0.8;
  return [[...edge.map((u) => at(u, half(u))), ...[...edge].reverse().map((u) => at(u, -half(u)))]];
}

// Right half of a maple leaf, stem to tip, two units tall.
const MAPLE_HALF: [number, number][] = [
  [0.32, 0.08],
  [0.78, 0.4],
  [0.58, 0.6],
  [1.08, 0.98],
  [1.02, 1.42],
  [0.62, 1.22],
  [0.5, 1.18],
  [0.44, 1.58],
  [0.2, 1.52],
  [0, 2.05],
];
const MAPLE = [
  [0, 0.2],
  ...MAPLE_HALF,
  ...MAPLE_HALF.slice(0, -1)
    .reverse()
    .map(([u, v]) => [-u, v]),
] as [number, number][];

/** A flat maple leaf from `base`, `size` long along `up`, lying in the plane of `up` and `across`. */
export function mapleLeaf(base: Vec, up: Vec, across: Vec, size: number) {
  const k = size / 2;
  return [
    MAPLE.map(([u, v]) =>
      vec(
        base.x + (across.x * u + up.x * v) * k,
        base.y + (across.y * u + up.y * v) * k,
        base.z + (across.z * u + up.z * v) * k,
      ),
    ),
  ];
}

const ORIGIN: [number, number, number] = [0, 0, 0];

type PieceSpec = {
  color: string;
  part?: string;
  /** Color of the inside, for open shapes. */
  back?: string;
  opacity?: number;
  finish?: Finish;
  smooth?: boolean;
  shapes: Vec[][];
};

export function costume({
  parts = {},
  pieces,
  sprites = [],
}: {
  parts?: Record<string, { origin?: [number, number, number]; uniform?: boolean }>;
  pieces: PieceSpec[];
  sprites?: Sprite[];
}): CostumeData {
  const infos: Record<string, PartInfo> = {};
  for (const [name, { origin = ORIGIN, uniform }] of Object.entries(parts)) {
    infos[name] = { at: toBot(origin), origin, ...(uniform && { uniform }) };
  }
  const root: PartInfo = { at: ORIGIN, origin: ORIGIN };
  return {
    parts: infos,
    groups: pieces.map(({ color, part, back, opacity, finish, smooth, shapes }) => ({
      color,
      ...(part && { part }),
      ...(back && { back }),
      ...(opacity !== undefined && { opacity }),
      ...(finish && { finish }),
      ...(smooth && { smooth }),
      positions: positions(shapes, part ? infos[part] : root, smooth),
    })),
    sprites,
  };
}
