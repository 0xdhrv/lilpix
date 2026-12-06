import type { Vec } from "../costume-rig.ts";
import { ball, costume, FINISH, lathe, mirror, rotate, tube, vec } from "../costume-shapes.ts";

// Frankenstein's monster: a threaded steel bolt through the neck with a washer
// and a hex nut on each side, a scar sewn shut across the brow and a second
// one stapled across the top.

// The bolt's right half, modeled standing on the head's side and laid over
// along +x: profiles are [radius, distance out from the ear].
const BOLT = vec(44, 14, 0);
const out = (profile: [number, number][], sides: number) =>
  rotate(
    lathe(
      profile.map(([r, d]): [number, number] => [r, -d]),
      BOLT,
      sides,
    ),
    BOLT,
    0,
    0,
    Math.PI / 2,
  );

const WASHER: [number, number][] = [
  [4.4, 0],
  [10.6, 0],
  [11.2, 0.6],
  [11.2, 1.5],
  [10.6, 2.1],
  [4.4, 2.1],
];

// The thread: a sawtooth all the way out to a chamfered end.
const THREAD_END = 19;
const thread: [number, number][] = [];
for (let d = 1.5; d < THREAD_END - 1.4; d += 0.75) {
  thread.push([thread.length % 2 ? 4.9 : 4, d]);
}
thread.push([4.4, THREAD_END - 1.2], [3.4, THREAD_END], [0, THREAD_END]);

// Six sides make the lathe a hex nut, chamfered on both faces.
const NUT: [number, number][] = [
  [5, 3.1],
  [9.6, 3.1],
  [10.8, 4.3],
  [10.8, 10.3],
  [9.6, 11.5],
  [5, 11.5],
];
// The round seat pressed into each face of the nut.
const SEAT: [number, number][] = [
  [5, 2.7],
  [8.4, 2.7],
  [8.4, 11.9],
  [5, 11.9],
];

// A scar on a face of the head: a raised seam from `a` to `b`, crossed by
// stitches that rise `lift` off the face along `up`.
function scar(a: Vec, b: Vec, up: Vec, count: number, reach: number, lift: number) {
  const along = vec(b.x - a.x, b.y - a.y, b.z - a.z);
  const length = Math.hypot(along.x, along.y, along.z);
  // Across the seam, in the face.
  const side = vec(
    (along.y * up.z - along.z * up.y) / length,
    (along.z * up.x - along.x * up.z) / length,
    (along.x * up.y - along.y * up.x) / length,
  );
  const at = (s: number, w: number, h: number) =>
    vec(
      a.x + along.x * s + side.x * w + up.x * h,
      a.y + along.y * s + side.y * w + up.y * h,
      a.z + along.z * s + side.z * w + up.z * h,
    );
  const seam = [0, 0.25, 0.5, 0.75, 1].map((s) => at(s, 0, 0.3));
  const stitches: Vec[][] = [];
  const holes: Vec[][] = [];
  for (let i = 0; i < count; i++) {
    const s = (i + 0.5) / count;
    // Each stitch leans a little, as if pulled tight by hand.
    const lean = 0.03 * (i % 2 ? 1 : -1);
    const arc = [-1, -0.8, -0.35, 0.35, 0.8, 1].map((w) =>
      at(s + lean * w, reach * w, lift * (1 - w ** 4)),
    );
    stitches.push(
      ...tube(
        arc,
        arc.map(() => 0.85),
        8,
      ),
    );
    for (const w of [-1, 1]) holes.push(...ball(at(s + lean * w, reach * w, 0.1), 1.4, 0.5, 3, 8));
  }
  return { seam: tube(seam, [0.7, 1.4, 1.5, 1.4, 0.7], 8), stitches, holes };
}

const FRONT = vec(0, 0, -1);
const TOP = vec(0, -1, 0);
const brow = scar(vec(36.5, -37.5, -40), vec(12.5, -24.5, -40), FRONT, 5, 4.4, 1.5);
const crown = scar(vec(-31, -40, -6), vec(-6, -40, 27), TOP, 4, 5, 1.7);

const { metal: METAL, matte: MATTE } = FINISH;

// Each side's bolt stays put while its nut turns (see the motion).
const bolts = [
  { side: "R", flip: (shapes: Vec[][]) => shapes },
  { side: "L", flip: mirror },
].flatMap(({ side, flip }) => [
  { part: `bolt${side}`, color: "#9299a4", finish: METAL, shapes: flip(out(WASHER, 24)) },
  {
    part: `bolt${side}`,
    color: "#b4bac4",
    finish: METAL,
    smooth: true,
    shapes: flip(out(thread, 16)),
  },
  { part: `nut${side}`, color: "#c9cfd8", finish: METAL, shapes: flip(out(NUT, 6)) },
  { part: `nut${side}`, color: "#9aa1ac", finish: METAL, shapes: flip(out(SEAT, 20)) },
]);

export default costume({
  parts: {
    nutR: { origin: [44, 14, 0], uniform: true },
    nutL: { origin: [-44, 14, 0], uniform: true },
    boltR: { origin: [44, 14, 0], uniform: true },
    boltL: { origin: [-44, 14, 0], uniform: true },
  },
  pieces: [
    { color: "#274517", finish: MATTE, smooth: true, shapes: [...brow.seam, ...crown.seam] },
    { color: "#12220c", finish: MATTE, smooth: true, shapes: brow.stitches },
    // The crown's scar is held with steel staples.
    { color: "#aab0ba", finish: METAL, smooth: true, shapes: crown.stitches },
    { color: "#0c1708", finish: MATTE, smooth: true, shapes: [...brow.holes, ...crown.holes] },
    ...bolts,
  ],
});
