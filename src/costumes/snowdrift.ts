import { blob, costume, FINISH, vec } from "../costume-shapes.ts";

// Lil Snowdrift: fresh snow heaped on the head, still falling.

const drift = [
  [0, -41.5, 0, 41, 5, 38],
  [-26, -45, -6, 15, 6.5, 26],
  [25, -45, 4, 16, 6.5, 28],
  [-9, -51, -4, 19, 9, 24],
  [10, -53, 2, 18, 9.5, 24],
  [1, -58, 0, 13, 7.5, 16],
].flatMap(([x, y, z, rx, ry, rz]) => blob(vec(x, y, z), rx, ry, rz, 12, 24));

export default costume({
  parts: { drift: { origin: [0, -40, 0] }, snow: {} },
  pieces: [
    { part: "drift", color: "#f3f6fb", finish: FINISH.matte, smooth: true, shapes: drift },
    // Filled in by the falling-snow motion (see costume-motion.ts).
    { part: "snow", color: "#f4f8ff", shapes: [] },
  ],
});
