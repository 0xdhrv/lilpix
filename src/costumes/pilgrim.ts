import { ball, costume, FINISH, lathe, span, tube, vec } from "../costume-shapes.ts";

// A pilgrim's capotain: a tall felt crown tapering to a soft shoulder, a broad
// brim bound at its edge, and a stitched leather band with a brass buckle.

const TAU = Math.PI * 2;
const TOP = vec(0, 0, 0);

// The brim, from underneath out round its edge and back up to the crown.
const BRIM: [number, number][] = [
  [16, -40.2],
  [35, -40.2],
  [38.2, -40.6],
  [39.2, -41.5],
  [38.4, -42.4],
  [35, -42.8],
  [24.4, -43.4],
];
const CROWN: [number, number][] = [
  [24.2, -43.2],
  [23.4, -50],
  [22.2, -60],
  [21, -70],
  [20.3, -72.8],
  [19, -74.3],
  [16.6, -75],
  [0, -75.3],
];
// A ribbon binding round the brim's edge.
const BINDING: [number, number][] = [
  [38, -40.3],
  [39.3, -40.7],
  [39.8, -41.5],
  [39.3, -42.3],
  [38, -42.7],
];

// The band slopes in with the crown.
const BAND = { low: -43.5, high: -51.7, wide: 24.9, narrow: 24 };
const bandAt = (y: number) =>
  BAND.wide + ((BAND.narrow - BAND.wide) * (y - BAND.low)) / (BAND.high - BAND.low);
const band: [number, number][] = [
  [bandAt(BAND.low) - 0.5, BAND.low + 0.2],
  [bandAt(BAND.low), BAND.low],
  [bandAt(BAND.high), BAND.high],
  [bandAt(BAND.high) - 0.5, BAND.high - 0.2],
];

// A row of stitches just inside each edge of the band.
const STITCHES = 40;
const stitches = [BAND.low - 1, BAND.high + 1].flatMap((y) =>
  Array.from({ length: STITCHES }, (_, k) => {
    const at = (turn: number, dy: number) => {
      const [a, r] = [((k + turn) / STITCHES) * TAU, bandAt(y) + 0.2];
      return vec(r * Math.cos(a), y + dy, r * Math.sin(a));
    };
    return [at(0.2, -0.3), at(0.8, -0.3), at(0.8, 0.3), at(0.2, 0.3)];
  }),
);

// The buckle: a rounded square frame on the front of the band, bent to its
// curve, with a prong across it.
const BUCKLE = { y: (BAND.low + BAND.high) / 2, wide: 6.4, tall: 5.6, round: 1.8, bar: 1 };
const onBuckle = (x: number, y: number, lift = 0) =>
  vec(x, BUCKLE.y + y, -Math.sqrt((bandAt(BUCKLE.y) + 1.1 + lift) ** 2 - x * x));
const corner = (x: number, y: number, from: number) =>
  span(from, from + Math.PI / 2, 3).map((a) =>
    onBuckle(
      x * (BUCKLE.wide - BUCKLE.round) + BUCKLE.round * Math.cos(a),
      y * (BUCKLE.tall - BUCKLE.round) + BUCKLE.round * Math.sin(a),
    ),
  );
const frame = [
  ...corner(1, 1, 0),
  ...corner(-1, 1, Math.PI / 2),
  ...corner(-1, -1, Math.PI),
  ...corner(1, -1, 1.5 * Math.PI),
];
const prong = [
  onBuckle(-BUCKLE.wide, 0, 0.5),
  onBuckle(0, 0, 0.9),
  onBuckle(BUCKLE.wide + 0.8, 0, 1),
];

const { matte: MATTE, polished: POLISHED } = FINISH;

export default costume({
  parts: { hat: { origin: [0, -40, 0] } },
  pieces: [
    { part: "hat", color: "#2c2826", finish: MATTE, smooth: true, shapes: lathe(BRIM, TOP, 32) },
    { part: "hat", color: "#2c2826", finish: MATTE, smooth: true, shapes: lathe(CROWN, TOP, 32) },
    { part: "hat", color: "#171413", smooth: true, shapes: lathe(BINDING, TOP, 32) },
    { part: "hat", color: "#141110", smooth: true, shapes: lathe(band, TOP, 32) },
    { part: "hat", color: "#d9c9a3", finish: MATTE, shapes: stitches },
    {
      part: "hat",
      color: "#dcb24c",
      finish: POLISHED,
      smooth: true,
      shapes: [
        ...tube(
          [...frame, frame[0], frame[1]],
          Array.from({ length: frame.length + 2 }, () => BUCKLE.bar),
          8,
        ),
        ...tube(prong, [0.75, 0.65, 0.45], 6),
        ...ball(prong[2], 0.45, 1, 3, 6),
      ],
    },
  ],
});
