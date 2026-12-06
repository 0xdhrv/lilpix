import { ball, blob, costume, pair, span, tube, vec } from "../costume-shapes.ts";
import type { Vec } from "../costume-rig.ts";

// A bat: two big cupped ears with a rolled rim and pink, ridged insides, and a
// leathery wing on each side. The wings' membranes and finger bones are built
// by the motion as they flap; here they only get a root on the head's side.

export const FUR = "#604c80";
export const FUR_DARK = "#503e6e";
export const BONE = "#3e3056";
const PINK = "#f28cb1";
const PINK_DARK = "#d4668f";

// The right ear, leaning out and turned a little away from the middle.
const BASE = vec(20, -38, -29);
const [HEIGHT, WIDTH, CUP] = [25, 10.5, 0.5];
const LEAN = 0.2;
const TURN = 0.3;
const UP = vec(Math.sin(LEAN), -Math.cos(LEAN), 0.1);
const ACROSS = vec(Math.cos(TURN), 0, Math.sin(TURN));
const BACK = vec(-Math.sin(TURN), 0, Math.cos(TURN));

/** Half the ear's width at `u` of its height: widest low down, then a point. */
const outline = (u: number) => WIDTH * Math.sin(Math.PI * (0.27 + 0.73 * u)) ** 1.15;

/** A point of the ear's cup: `u` up it, `across` in units from its middle, `lift` toward the front. */
function onEar(u: number, across: number, lift = 0): Vec {
  const half = outline(u);
  const x = Math.max(-1, Math.min(1, across / (half || 1)));
  const depth = CUP * half * Math.sqrt(1 - x * x) - lift;
  return vec(
    BASE.x + UP.x * HEIGHT * u + ACROSS.x * across + BACK.x * depth,
    BASE.y + UP.y * HEIGHT * u + ACROSS.y * across + BACK.y * depth,
    BASE.z + UP.z * HEIGHT * u + ACROSS.z * across + BACK.z * depth,
  );
}

/** A patch of the cup `scale` of the ear's size, standing on its base. */
function patch(scale: number, top: number, lift: number, rows: number, cols: number) {
  const at = (i: number, k: number) => {
    const v = i / rows;
    const half = scale * outline(v);
    return onEar(top * v, -half * Math.cos((k / cols) * Math.PI), lift);
  };
  const faces: Vec[][] = [];
  for (let i = 0; i < rows; i++) {
    for (let k = 0; k < cols; k++) {
      const quad = [at(i, k), at(i, k + 1), at(i + 1, k + 1), at(i + 1, k)];
      faces.push(i === rows - 1 ? quad.slice(0, 3) : quad);
    }
  }
  return faces;
}

// The rim runs up one edge, over the tip and down the other.
const edge = [
  ...span(0, 1, 12).map((u) => onEar(u, -outline(u))),
  ...span(1, 0, 12)
    .slice(1)
    .map((u) => onEar(u, outline(u))),
];
const rim = tube(
  edge,
  edge.map((_, i) => 1.35 - 0.5 * Math.sin((Math.PI * i) / (edge.length - 1))),
  6,
);

// A fold across the inside of the ear.
const ridge = (v: number) => {
  const half = 0.6 * outline(v);
  const s = span(0.12, 0.88, 6);
  return tube(
    s.map((k) => onEar(0.8 * v, -half * Math.cos(k * Math.PI), 1.1)),
    s.map((k) => 0.25 + 0.4 * Math.sin(k * Math.PI)),
    5,
  );
};

/** The ears, for the bat hanging upside down too. */
export const EARS = {
  shell: pair(patch(1, 1, 0, 14, 10)),
  rim: pair(rim),
  inside: pair(patch(0.72, 0.8, 0.6, 10, 8)),
  ridges: pair([0.3, 0.5, 0.7].flatMap(ridge)),
};

/** The pieces of the ears, moved by `place`. */
export function ears(place: (shapes: Vec[][]) => Vec[][] = (shapes) => shapes) {
  return [
    { color: FUR, smooth: true, shapes: place(EARS.shell) },
    { color: FUR_DARK, smooth: true, shapes: place(EARS.rim) },
    { color: PINK, smooth: true, shapes: place(EARS.inside) },
    { color: PINK_DARK, smooth: true, shapes: place(EARS.ridges) },
  ];
}

/**
 * Where a wing grows from the head's side: a fleshy root down its seam, with
 * the shoulder's knuckle at `shoulder`.
 */
export function wingRoots(shoulder: number, root: number) {
  const middle = (shoulder + root) / 2;
  return pair([
    ...blob(vec(44, middle, 6), 2.4, Math.abs(root - shoulder) / 2 + 3, 3.4, 6, 8),
    ...ball(vec(44.6, shoulder, 6), 3, 1, 5, 8),
  ]);
}

export default costume({
  // Rebuilt every frame by the motion: the membranes, then their bones.
  parts: { wingL: {}, wingR: {}, bonesL: {}, bonesR: {} },
  pieces: [
    ...ears(),
    { color: FUR, smooth: true, shapes: wingRoots(-5, 10) },
    { part: "wingL", color: FUR, back: FUR_DARK, shapes: [] },
    { part: "wingR", color: FUR, back: FUR_DARK, shapes: [] },
    { part: "bonesL", color: BONE, shapes: [] },
    { part: "bonesR", color: BONE, shapes: [] },
  ],
});
