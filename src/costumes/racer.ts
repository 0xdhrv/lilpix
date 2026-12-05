import { SX, SY, type Vec } from "../costume-rig.ts";
import { ball, costume, tube, vec, type Finish } from "../costume-shapes.ts";

// The VRC driver's full-face helmet, worn over the whole head: a round, glossy
// shell, a brow that overhangs a big clear visor raked forward down to the chin
// bar and tapering back to a pivot on each side, a trapezoid groove over the
// brow and a lip at the back. The head shows through the glass, smaller than
// usual so it fits (see `head` in costumes.ts).
// Modeled in bot units (y up, z toward the viewer) and mapped to the logo's
// coordinates with one scale on every axis.

const DEG = Math.PI / 180;

// A near-round superellipsoid in a real helmet's proportions: a little taller
// than wide, longer front to back than either.
const [A, B, C] = [8.8, 10.3, 10.2];
const CY = 1;
const POWER = 2 / 2.4;
const NECK = 150;

const toLogo = (x: number, y: number, z: number) => vec(x / SX, -y / SY, -z / SX);
const curve = (v: number) => Math.sign(v) * Math.abs(v) ** POWER;
const ease = (x: number) => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

// The visor: a straight top edge under the brow, its bottom edge low at the
// chin and rising toward the pivots so it tapers, with rounded ends.
const VISOR = { phi: 78, top: 78 };
const GROW = 1.06;
const visorBottom = (phi: number) => 114 - 14 * ease((Math.abs(phi) - 20) / 58);

// The glass leans: in profile it runs straight from under the brow, set back,
// down and forward to the chin bar, the helmet's foremost point. The chin bar
// drops straight from there before it tucks under to the neck.
const RAKE = { top: 0.93, chin: 1.2, at: 114 };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const height = (theta: number) => curve(Math.cos(theta * DEG));
const depth = (theta: number) => curve(Math.sin(theta * DEG));

/** How far the front sits from the round shell, to put the visor on that line. */
function rake(theta: number, phi: number) {
  const down = (height(VISOR.top) - height(theta)) / (height(VISOR.top) - height(RAKE.at));
  const front =
    theta < VISOR.top
      ? lerp(RAKE.top / depth(VISOR.top), 1, ease((VISOR.top - theta) / 8))
      : theta < RAKE.at
        ? lerp(RAKE.top, RAKE.chin, down) / depth(theta)
        : RAKE.chin /
          lerp(depth(theta), depth(RAKE.at), ease((theta - RAKE.at) / (NECK - RAKE.at)));
  return lerp(1, front, ease(1 - Math.abs(phi) / 80));
}

/** How far the brow juts out over the visor's top edge, on the shell only. */
const brow = (theta: number, phi: number) =>
  1 + 0.055 * ease((theta - 56) / 20) * ease((86 - theta) / 8) * ease((96 - Math.abs(phi)) / 24);

/**
 * A point on the helmet: theta from the crown down, phi around from the front,
 * in degrees. The shell itself takes the brow; the visor tucks under it.
 */
function at(theta: number, phi: number, scale = 1, overhang = false): Vec {
  const [t, f] = [theta * DEG, phi * DEG];
  const out = rake(theta, phi);
  const k = scale * (overhang ? Math.max(1, out) * brow(theta, phi) : out);
  return toLogo(
    A * k * curve(Math.sin(t) * Math.sin(f)),
    CY + B * scale * curve(Math.cos(t)),
    C * k * curve(Math.sin(t) * Math.cos(f)),
  );
}

function visorShape(theta: number, phi: number) {
  const bottom = visorBottom(phi);
  const [mid, half] = [(VISOR.top + bottom) / 2, (bottom - VISOR.top) / 2];
  return Math.abs(phi / VISOR.phi) ** 6 + Math.abs((theta - mid) / half) ** 6;
}

const [DT, DP] = [2, 3];
const shell: Vec[][] = [];
const glass: Vec[][] = [];
const quad = (t: number, f: number) => {
  const q = [
    at(t, f, 1, true),
    at(t, f + DP, 1, true),
    at(t + DT, f + DP, 1, true),
    at(t + DT, f, 1, true),
  ];
  return t === 0 ? [q[0], q[2], q[3]] : q;
};
// The shell is open behind the visor, so the head shows through the glass.
for (let t = 0; t < NECK; t += DT) {
  for (let f = -180; f < 180; f += DP) {
    if (visorShape(t + DT / 2, f + DP / 2) >= 1) shell.push(quad(t, f));
  }
}

/** A point on the visor's outline, grown a little: u in [-1, 1] across, v in [-1, 1] down. */
function onVisor(u: number, v: number, grow = GROW): [number, number] {
  const phi = grow * VISOR.phi * u;
  const bottom = visorBottom(phi);
  const [mid, half] = [(VISOR.top + bottom) / 2, (bottom - VISOR.top) / 2];
  const reach = (1 - Math.abs(u) ** 6) ** (1 / 6);
  return [mid + grow * half * reach * v, phi];
}

// The glass follows the outline exactly, overlapping the opening a little.
const [ACROSS, DOWN] = [96, 16];
for (let i = 0; i < ACROSS; i++) {
  for (let j = 0; j < DOWN; j++) {
    const [u0, u1] = [-1 + (2 * i) / ACROSS, -1 + (2 * (i + 1)) / ACROSS];
    const [v0, v1] = [-1 + (2 * j) / DOWN, -1 + (2 * (j + 1)) / DOWN];
    const corners = [onVisor(u0, v0), onVisor(u1, v0), onVisor(u1, v1), onVisor(u0, v1)];
    glass.push(corners.map(([t, f]) => at(t, f, 1.01)));
  }
}

const around = (n: number, f: (u: number) => [number, number]) =>
  Array.from({ length: n + 1 }, (_, i) => f((i / n) * Math.PI * 2));

// The visor's outline, grown or not: its edge, and the seal round the opening.
const visorOutline = (grow: number) =>
  around(128, (w) => {
    const [c, s] = [Math.cos(w), Math.sin(w)];
    return onVisor(Math.sign(c) * Math.abs(c) ** (1 / 3), Math.sign(s), grow);
  });

/** A rounded tube laid along the helmet through [theta, phi] points. */
function trim(
  path: [number, number][],
  radius: number,
  scale: number,
  sides = 6,
  overhang = false,
) {
  const points = path.map(([t, f]) => at(t, f, scale, overhang));
  return tube(
    points,
    points.map(() => radius / SX),
    sides,
  );
}

const lerpPath = (from: [number, number], to: [number, number], n: number) =>
  Array.from({ length: n + 1 }, (_, i): [number, number] => [
    from[0] + ((to[0] - from[0]) * i) / n,
    from[1] + ((to[1] - from[1]) * i) / n,
  ]);

// The groove over the brow: a trapezoid, narrow at the crown, wide at the visor.
const groove: [number, number][] = [
  ...lerpPath([VISOR.top - 4, -24], [36, -11], 30),
  ...lerpPath([36, -11], [34, 0], 10).slice(1),
  ...lerpPath([34, 0], [36, 11], 10).slice(1),
  ...lerpPath([36, 11], [VISOR.top - 4, 24], 30).slice(1),
];

// The roll round the neck opening. Built on a fixed frame (out from the
// helmet's axis, and up) rather than as a `tube`, whose frame flips where a
// level loop runs straight front to back and leaves the roll in broken pieces.
function neckRoll(radius: number, scale: number, sides = 10) {
  const r = radius / SX;
  const rings = around(96, (u) => [NECK - 1, u / DEG - 180] as [number, number]).map(([t, f]) => {
    const c = at(t, f, scale);
    const reach = Math.hypot(c.x, c.z) || 1;
    return Array.from({ length: sides }, (_, k) => {
      const b = (k / sides) * Math.PI * 2;
      const out = (r * Math.cos(b)) / reach;
      return vec(c.x + c.x * out, c.y + r * Math.sin(b), c.z + c.z * out);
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
// The neck opening, closed, so the helmet is solid from below.
const neckCap = [
  around(96, (u) => [NECK, u / DEG - 180])
    .slice(1)
    .map(([t, f]) => at(t, f, 0.97)),
];
const chinVent = (phi: number) => lerpPath([124, phi - 7], [124, phi + 7], 6);

// The lip at the back: a small wedge that kicks out from the shell and back in.
const LIP = { from: 146, to: 214, step: 4, top: 60, edge: 64, bottom: 67, kick: 1.035 };
const lip: Vec[][] = [];
const lipProfile = (phi: number) => [
  at(LIP.top, phi),
  at(LIP.edge, phi, LIP.kick),
  at(LIP.bottom, phi),
];
for (let f = LIP.from; f < LIP.to; f += LIP.step) {
  const [a, b] = [lipProfile(f), lipProfile(f + LIP.step)];
  lip.push([a[0], b[0], b[1], a[1]], [a[1], b[1], b[2], a[2]]);
}
lip.push(lipProfile(LIP.from), lipProfile(LIP.to).reverse());

const GLOSS: Finish = { roughness: 0.14, metalness: 0.35 };
const GLASS: Finish = { roughness: 0.04, metalness: 0.75 };
const MATTE: Finish = { roughness: 1, metalness: 0 };

export default costume({
  parts: { helmet: { uniform: true } },
  pieces: [
    { part: "helmet", color: "#141518", finish: GLOSS, smooth: true, shapes: shell },
    {
      part: "helmet",
      color: "#050506",
      finish: MATTE,
      smooth: true,
      shapes: trim(visorOutline(1), 0.4, 0.98, 8),
    },
    // Clear, lightly smoked glass: the head shows through it.
    { part: "helmet", color: "#7a838f", opacity: 0.3, finish: GLASS, smooth: true, shapes: glass },
    {
      part: "helmet",
      color: "#4a4d55",
      finish: GLOSS,
      smooth: true,
      shapes: trim(visorOutline(GROW), 0.12, 1.01, 6),
    },
    { part: "helmet", color: "#1b1c20", smooth: true, shapes: neckRoll(0.5, 0.98) },
    { part: "helmet", color: "#020203", finish: MATTE, shapes: neckCap },
    { part: "helmet", color: "#9da2aa", shapes: trim(groove, 0.11, 1.006, 6, true) },
    { part: "helmet", color: "#141518", finish: GLOSS, shapes: lip },
    {
      part: "helmet",
      color: "#050506",
      shapes: [...trim(chinVent(-11), 0.24, 1.004), ...trim(chinVent(11), 0.24, 1.004)],
    },
    {
      part: "helmet",
      color: "#3a3c42",
      finish: GLOSS,
      smooth: true,
      shapes: [-1, 1].flatMap((side) => ball(at(90, side * 84, 1.02), 0.55 / SX, 0.9, 6, 12)),
    },
  ],
});
