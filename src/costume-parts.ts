import { CatmullRomCurve3, Vector3 } from "three";
import type { Vec } from "./costume-rig.ts";
import { ball, bezier, FINISH, lathe, span, tube, vec } from "./costume-shapes.ts";

// Made parts that several costumes share, in the logo's head coordinates (see
// costume-rig.ts): bands that hug the head, hats, light bulbs and cable.

const TAU = Math.PI * 2;

/** A sleeve of quads through the rings at each `along`, `sides` points round each. */
export function sleeve(along: number[], sides: number, at: (u: number, side: number) => Vec) {
  const faces: Vec[][] = [];
  for (let i = 0; i < along.length - 1; i++) {
    for (let k = 0; k < sides; k++) {
      const n = (k + 1) % sides;
      faces.push([at(along[i], k), at(along[i], n), at(along[i + 1], n), at(along[i + 1], k)]);
    }
  }
  return faces;
}

/** An axis-aligned box between two corners. */
export function box(a: Vec, b: Vec): Vec[][] {
  const p = (i: number, j: number, k: number) => vec(i ? b.x : a.x, j ? b.y : a.y, k ? b.z : a.z);
  return [
    [p(0, 0, 0), p(1, 0, 0), p(1, 1, 0), p(0, 1, 0)],
    [p(0, 0, 1), p(0, 1, 1), p(1, 1, 1), p(1, 0, 1)],
    [p(0, 0, 0), p(0, 1, 0), p(0, 1, 1), p(0, 0, 1)],
    [p(1, 0, 0), p(1, 0, 1), p(1, 1, 1), p(1, 1, 0)],
    [p(0, 0, 0), p(0, 0, 1), p(1, 0, 1), p(1, 0, 0)],
    [p(0, 1, 0), p(1, 1, 0), p(1, 1, 1), p(0, 1, 1)],
  ];
}

/** An outline in x and y, extruded from `z0` to `z1`. */
export function prism(outline: [number, number][], z0: number, z1: number): Vec[][] {
  return [
    outline.map(([x, y]) => vec(x, y, z0)),
    outline.map(([x, y]) => vec(x, y, z1)),
    ...outline.map(([x, y], i) => {
      const [nx, ny] = outline[(i + 1) % outline.length];
      return [vec(x, y, z0), vec(nx, ny, z0), vec(nx, ny, z1), vec(x, y, z1)];
    }),
  ];
}

// The head's footprint, ears included, with its corners rounded off.
const [HALF_X, HALF_Z, CORNER] = [44.2, 40.4, 5];
const [FLAT_X, FLAT_Z, TURN] = [2 * (HALF_X - CORNER), 2 * (HALF_Z - CORNER), (CORNER * TAU) / 4];
const PERIMETER = 2 * (FLAT_X + FLAT_Z) + 4 * TURN;

/**
 * A point on the head's footprint, `u` in [0, 1) round it from the middle of
 * the front toward +x, moved `out` from the head; `scale` shrinks it inward.
 */
export function around(u: number, out: number, y: number, scale = 1): Vec {
  let d = (((u % 1) + 1) % 1) * PERIMETER + FLAT_X / 2;
  // Four runs, each a flat and then a corner: front, right, back, left.
  let side = 0;
  for (;;) {
    const run = (side % 2 ? FLAT_Z : FLAT_X) + TURN;
    if (d < run) break;
    d -= run;
    side++;
  }
  const [flat, halfAlong, halfOut] = side % 2 ? [FLAT_Z, HALF_Z, HALF_X] : [FLAT_X, HALF_X, HALF_Z];
  const a = Math.max(0, d - flat) / CORNER;
  const along = Math.min(d, flat) - halfAlong + CORNER + (CORNER + out) * Math.sin(a);
  const away = halfOut - CORNER + (CORNER + out) * Math.cos(a);
  const [x, z] = [
    [along, -away],
    [away, along],
    [-along, away],
    [-away, -along],
  ][side % 4];
  return vec(x * scale, y, z * scale);
}

/** A padded roll hugging the head, `tall` and `thick` its half height and depth. */
export const roll = (y: number, tall: number, thick: number, steps = 96, sides = 12) =>
  sleeve(span(0, 1, steps), sides, (u, k) => {
    const b = (k / sides) * TAU;
    // Squarer than an ellipse, so it reads as a band rather than a tube.
    const soft = (v: number) => Math.sign(v) * Math.abs(v) ** 0.6;
    return around(u, thick * soft(Math.cos(b)), y + tall * soft(Math.sin(b)));
  });

/** A smooth cable through these points. */
export function cable(points: Vec[], radius: number, steps = 60, sides = 8) {
  const path = new CatmullRomCurve3(points.map((p) => new Vector3(p.x, p.y, p.z)))
    .getPoints(steps)
    .map((p) => vec(p.x, p.y, p.z));
  return tube(
    path,
    path.map(() => radius),
    sides,
  );
}

/** A fairy light at `at`, pointing along the unit vector `dir`: its socket and its glass. */
export function bulb(at: Vec, dir: Vec, size: number) {
  const along = (d: number) => vec(at.x + dir.x * d, at.y + dir.y * d, at.z + dir.z * d);
  const GLASS = [
    [0.7, 0.36],
    [0.95, 0.52],
    [1.3, 0.6],
    [1.7, 0.52],
    [2.1, 0.32],
    [2.4, 0.12],
    [2.48, 0.01],
  ];
  return {
    socket: tube([along(-0.1 * size), along(0.85 * size)], [0.44 * size, 0.44 * size], 10),
    glass: tube(
      GLASS.map(([d]) => along(d * size)),
      GLASS.map(([, r]) => r * size),
      12,
    ),
  };
}

// A hat that flops over to the right, shared by Santa and the elf; its motion
// (costume-motion.ts) bends it about its root and carries what hangs off the tip.
export const HAT_ROOT = vec(0, -44, 0);
export const HAT_TIP = vec(24, -73, 3);
const HAT_SPINE = [HAT_ROOT, vec(0, -68, 0), vec(5, -88, 2), HAT_TIP];

const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** The hat's felt, creased on the inside of the bend. */
export const floppyHat = () =>
  sleeve(span(0, 1, 40), 20, (s, k) => {
    const p = bezier(HAT_SPINE, s);
    const [a, b] = [Math.max(0, s - 0.01), Math.min(1, s + 0.01)].map((u) => bezier(HAT_SPINE, u));
    const l = Math.hypot(b.x - a.x, b.y - a.y);
    const [tx, ty] = [(b.x - a.x) / l, (b.y - a.y) / l];
    const angle = (k / 20) * TAU;
    const fold = ease((s - 0.3) / 0.12) * ease((0.95 - s) / 0.15);
    const crease = 0.16 * fold * Math.max(0, Math.cos(angle)) * (0.5 + 0.5 * Math.sin(s * TAU * 6));
    const r = (3.5 + 14.5 * (1 - s) ** 0.9) * (1 - crease);
    return vec(
      p.x - ty * r * Math.cos(angle),
      p.y + tx * r * Math.cos(angle),
      p.z + r * Math.sin(angle),
    );
  });

/** A ribbed bobble hat with a white stripe, as pieces of the part `hat` and its `pompom`. */
export const BEANIE_TOP = vec(0, -68, 0);
export function beanie(color: string, cuff: string) {
  const TOP = vec(0, 0, 0);
  const RIBS = 24;
  const ribbed = (profile: [number, number][]) =>
    lathe(profile, TOP, RIBS * 4, (a) => 1 + 0.018 * Math.cos(RIBS * a));
  const dome = (from: number, to: number) =>
    ribbed(
      span(from, to, 8).map((v): [number, number] => {
        const a = (v * Math.PI) / 2;
        return [21.5 * Math.cos(a), -48 - 20.5 * Math.sin(a)];
      }),
    );
  const knit = { finish: FINISH.matte, smooth: true };
  return [
    { part: "hat", color, ...knit, shapes: [...dome(0, 0.16), ...dome(0.4, 1)] },
    { part: "hat", color: "#f6f5f2", ...knit, shapes: dome(0.16, 0.4) },
    {
      part: "hat",
      color: cuff,
      ...knit,
      shapes: ribbed([
        [20, -39.5],
        [23.4, -40],
        [24.8, -43],
        [24.6, -47],
        [23.2, -50],
        [21, -50.4],
      ]),
    },
    {
      part: "pompom",
      color: cuff,
      ...knit,
      shapes: ball(vec(0, -75, 0), 8.4, 1, 10, 16).map((face) =>
        face.map((p) => {
          const k = 1 + 0.05 * Math.sin(1.9 * p.x) * Math.sin(1.7 * p.y) * Math.cos(1.8 * p.z);
          return vec(p.x * k, -75 + (p.y + 75) * k, p.z * k);
        }),
      ),
    },
  ];
}
export const BEANIE_PARTS = {
  hat: { origin: [0, -40, 0] as [number, number, number], uniform: true },
  pompom: {
    origin: [BEANIE_TOP.x, BEANIE_TOP.y, BEANIE_TOP.z] as [number, number, number],
    uniform: true,
  },
};

/** A bent board: a path in x and y, swept `half` to each side of `z`. */
export function plank(path: [number, number][], z: number, half: number, thick: number) {
  const under = path.map(([x, y], i): [number, number] => {
    const [a, b] = [path[Math.max(0, i - 1)], path[Math.min(path.length - 1, i + 1)]];
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    return [x - ((b[1] - a[1]) / l) * thick, y + ((b[0] - a[0]) / l) * thick];
  });
  // Quad by quad: the whole outline is too thin and bent to triangulate well.
  return path
    .slice(1)
    .flatMap((_, i) => prism([path[i], path[i + 1], under[i + 1], under[i]], z - half, z + half));
}
