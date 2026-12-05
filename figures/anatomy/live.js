const DATA = __DATA__;
const {
  P,
  FACES,
  PIECES,
  STAGGER,
  SPRING,
  RIBBON,
  SPLIT,
  PITCH,
  EYE_Z,
  EYE_HX,
  MAX_PIXELS,
  BACKS,
  SHELLS,
} = DATA;
const stage = document.querySelector(".iso-stage");
const svg = stage.querySelector("svg");
const readout = document.querySelector("[data-readout]");
const status = document.querySelector("[data-status]");
const toolbar = document.querySelector(".lp-tools");
const still = matchMedia("(prefers-reduced-motion: reduce)");
const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
const embedded = window.parent !== window;
const SHELL_NAMES = Object.keys(SHELLS);

const nodes = {};
for (const name of STAGGER) nodes[name] = [...svg.querySelectorAll(`[data-piece="${name}"]`)];
const clips = Object.fromEntries(
  ["board", "display"].map((n) => [n, svg.querySelector(`#lp-in-${n} path`)]),
);
const matrixEl = svg.querySelector('[data-part="matrix"]');
const glassEl = svg.querySelector('[data-part="glass"]');
const ribbonEl = svg.querySelector('[data-part="ribbon"]');
const ringsEl = svg.querySelector('[data-part="rings"]');
const emitters = [...svg.querySelectorAll("[data-emitter]")];
const lenses = [...svg.querySelectorAll("[data-lens]")];
const hots = [...svg.querySelectorAll(".lp-hot")];
const faceHot = svg.querySelector('.lp-hot[data-tool="glass"]');

// Settings shared with the app and the about page through localStorage.
const load = (key, fallback, valid) => {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return valid(value) ? value : fallback;
  } catch {
    return fallback;
  }
};
const save = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};
const isBool = (v) => typeof v === "boolean";
const isShell = (v) => SHELL_NAMES.includes(v);
let ledsOn = load("lilpix:leds", true, isBool);
let follow = load("lilpix:follow", true, isBool);
let sound = load("lilpix:sound", true, isBool);
let shell = load("lilpix:shell", "graphite", isShell);

// The figure has no synth of its own: the page it's embedded in plays the sounds.
const tell = (message) => {
  if (!embedded) return;
  try {
    window.parent.postMessage({ lilpix: message }, location.origin);
  } catch {}
};
const faceSound = () => tell({ type: "face", name: FACES[face].name });
const cue = (name, pitch = 0) => tell({ type: "cue", cue: name, pitch });

const springs = Object.fromEntries(
  STAGGER.map((n) => [n, { x: 1, v: 0, target: 1, pending: null }]),
);
let open = true,
  face = 0,
  clock = 0,
  frame = 0,
  last = 0,
  visible = false,
  inside = false;
let touring = !still.matches,
  tourClock = -1.4,
  tourStep = 0,
  idleTimer = 0,
  blinkAt = 0;
let look = [0, 0];

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const hsl = (h) => `hsl(${(h * 360).toFixed(0)} 100% 50%)`;
function ledLevel({ mode, speed }, t, i) {
  switch (mode) {
    case "breathe":
      return 0.25 + 0.75 * (0.5 + 0.5 * Math.sin((t * speed + i * 0.15) * Math.PI * 2));
    case "blink":
      return (t * speed) % 1 < 0.5 ? 1 : 0.06;
    case "chase":
      return Math.floor(t * speed) % 3 === i ? 1 : 0.1;
    default:
      return 1;
  }
}
const litOf = (f) => [...f.left, ...f.right].join("").split("#").length - 1;

// Face pixels in half-pixel units, the matrix's own pitch. On the glass they touch, as on the 3D bot.
function pixelsOf(f) {
  const out = [];
  const [lx, ly] = look;
  [f.left, f.right].forEach((rows, eye) => {
    const h = rows.length,
      w = rows[0].length;
    rows.forEach((row, r) =>
      [...row].forEach((cell, c) => {
        if (cell === "#" && out.length < MAX_PIXELS)
          out.push([EYE_HX[eye] + 2 * c - (w - 1) + lx, h - 1 - 2 * r + ly]);
      }),
    );
  });
  return out;
}
function drawFace() {
  const px = pixelsOf(FACES[face]);
  const rect = (x, y, s) =>
    `<rect x="${(x - s / 2).toFixed(2)}" y="${(y - s / 2).toFixed(2)}" width="${s}" height="${s}"/>`;
  matrixEl.innerHTML = px
    .map(([hx, hy]) =>
      [-0.5, 0.5]
        .map((dx) =>
          [-0.5, 0.5]
            .map((dy) => rect((hx + dx) * PITCH, -(EYE_Z + (hy + dy) * PITCH), 1.9))
            .join(""),
        )
        .join(""),
    )
    .join("");
  glassEl.innerHTML = px
    .map(([hx, hy]) => rect(hx * PITCH, -(EYE_Z + hy * PITCH), 2 * PITCH + 0.04))
    .join("");
}
// torph forces position: relative on its root, so morph an inner span, not the absolutely placed corner.
const readoutSpan = readout.appendChild(document.createElement("span"));
readout.firstChild.remove();
const readoutMorph = new torph.TextMorph({
  element: readoutSpan,
  duration: 450,
});
let readoutText = "";
function say() {
  const f = FACES[face];
  const text = `${f.name} · ${litOf(f)} of ${MAX_PIXELS} px · ${open ? "apart" : "assembled"}`;
  if (text === readoutText) return;
  readoutText = text;
  readoutMorph.update(text);
}

// The board's traces and the ribbon light up while the chip sends a new face.
let busyTimer = 0;
function busy() {
  if (still.matches) return;
  svg.setAttribute("data-busy", "");
  clearTimeout(busyTimer);
  busyTimer = setTimeout(() => svg.removeAttribute("data-busy"), 900);
}

function setOpen(next) {
  if (next === open) return;
  open = next;
  const value = open ? 1 : 0;
  const order = open ? STAGGER : [...STAGGER].reverse();
  const changing = order.filter(
    (n) => (springs[n].pending ? springs[n].pending.value : springs[n].target) !== value,
  );
  order.forEach((n) => (springs[n].pending = null));
  changing.forEach((n, i) => (springs[n].pending = { value, at: clock + i * SPRING.stagger }));
  say();
  sync();
  run();
}
function setFace(next, { quiet = false } = {}) {
  face = (next + FACES.length) % FACES.length;
  drawFace();
  blinkAt = 0.12;
  busy();
  say();
  if (!quiet) status.textContent = FACES[face].name;
  renderTip();
  run();
}

// What each part does, here and on the bot.
const ledMode = () => {
  const { mode } = FACES[face].leds;
  return mode === "steady" ? "steady glow" : `${mode} pattern`;
};
const nextFace = (by = 1) => {
  setFace(face + by);
  faceSound();
};
let reel = 0;
const TOOLS = {
  switch: {
    name: "Click switch",
    ref: "SW1",
    about: () => "Every click on the bot presses this.",
    hint: () => "next face",
    act: () => {
      cue("click");
      nextFace();
    },
  },
  buzzer: {
    name: "Buzzer",
    ref: "BZ1",
    about: () => "Plays a short chiptune motif for each face. Play a few fast and they climb.",
    hint: () => (embedded && !sound ? "sound is off" : `play “${FACES[face].name}”`),
    act: () => {
      faceSound();
      if (still.matches) return;
      ringsEl.removeAttribute("data-on");
      void ringsEl.getBoundingClientRect();
      ringsEl.setAttribute("data-on", "");
    },
  },
  imu: {
    name: "Motion sensor",
    ref: "U3",
    about: () => "Tilt on a phone, the cursor on a desktop: the eyes follow either.",
    hint: () => `eyes follow ${follow ? "off" : "on"}`,
    act: () => setFollow(!follow),
  },
  mcu: {
    name: "Microcontroller",
    ref: "U1",
    about: () => "Draws the face, runs the LEDs and plays the sounds.",
    hint: () => "surprise me",
    act: () => {
      let next = face;
      while (next === face) next = Math.floor(Math.random() * FACES.length);
      setFace(next);
      faceSound();
    },
  },
  flash: {
    name: "Flash",
    ref: "U2",
    about: () =>
      `Holds ${FACES.length} faces, ${FACES.length} sounds and ${SHELL_NAMES.length} shell colours.`,
    hint: () => "flip through every face",
    act: () => {
      if (reel) return;
      if (still.matches) return nextFace();
      const start = face;
      let i = 0;
      const step = () => {
        i++;
        if (i > FACES.length) {
          reel = 0;
          setFace(start + 1);
          faceSound();
          return;
        }
        setFace(start + i, { quiet: true });
        cue("tick", i);
        reel = setTimeout(step, 80);
      };
      step();
    },
  },
  crystal: {
    name: "Crystal",
    ref: "Y1",
    about: () => "Keeps time for every blink and LED pattern.",
    hint: () => "blink",
    act: () => {
      blinkAt = 0.22;
      cue("tick", -12);
      run();
    },
  },
  regulator: {
    name: "Regulator",
    ref: "U4",
    about: () => "Holds every chip on a steady 3.3 V.",
  },
  connector: {
    name: "Flex connector",
    ref: "J1",
    about: () => "Each new face travels up this ribbon to the matrix.",
    hint: () => (open ? "close it up" : "take it apart"),
    act: () => toggleOpen(),
  },
  matrix: {
    name: "LED matrix",
    ref: "32 × 22",
    about: () =>
      `“${FACES[face].name}” lights ${litOf(FACES[face])} of ${MAX_PIXELS} pixels, each a 2 × 2 block.`,
    hint: () => "next face",
    act: () => nextFace(),
  },
  leds: {
    name: "RGB LEDs",
    ref: "D1–D3",
    about: () => `“${FACES[face].name}” sets a ${ledMode()}.`,
    hint: () => `LEDs ${ledsOn ? "off" : "on"}`,
    act: () => setLeds(!ledsOn),
  },
  driver: {
    name: "LED driver",
    ref: "U5",
    about: () => "Mixes each LED's colour and runs its pattern.",
    hint: () => `LEDs ${ledsOn ? "off" : "on"}`,
    act: () => setLeds(!ledsOn),
  },
  glass: {
    name: "Screen glass",
    ref: "",
    about: () => `Showing “${FACES[face].name}”.`,
    hint: () => "next face",
    act: () => nextFace(),
  },
  shell: {
    name: "Shell",
    ref: SHELLS[shell],
    about: () => `${SHELLS[shell]}. The bot wears the colour you pick here too.`,
    hint: () => "next colour",
    act: () => setShell(SHELL_NAMES[(SHELL_NAMES.indexOf(shell) + 1) % SHELL_NAMES.length]),
  },
};

function setLeds(on) {
  ledsOn = on;
  save("lilpix:leds", on);
  cue(on ? "on" : "off");
  sync();
  run();
}
function setFollow(on) {
  follow = on;
  save("lilpix:follow", on);
  cue(on ? "on" : "off", -5);
  if (!on) lookAt(0, 0);
  sync();
}
function setShell(name) {
  shell = name;
  document.body.dataset.shell = name;
  save("lilpix:shell", name);
  cue("pop", SHELL_NAMES.indexOf(name) * 2);
  sync();
}
function toggleOpen() {
  setOpen(!open);
  cue("swish", open ? 0 : -7);
}

// Tooltip for the part under the pointer or focus.
const tip = document.createElement("div");
tip.className = "lp-tip";
tip.setAttribute("aria-hidden", "true");
stage.append(tip);
let tipFor = null,
  tipTimer = 0;
const labelOf = (t) => [t.name, t.ref].filter(Boolean).join(", ");
function renderTip() {
  if (!tipFor) return;
  const t = TOOLS[tipFor.dataset.tool];
  tip.innerHTML = `<b>${t.name}</b>${t.ref ? `<span>${t.ref}</span>` : ""}<p>${t.about()}</p>${t.hint ? `<em>Click: ${t.hint()}</em>` : ""}`;
  placeTip();
}
function placeTip() {
  if (!tipFor) return;
  const s = stage.getBoundingClientRect();
  const r = tipFor.getBoundingClientRect();
  const half = Math.min(tip.offsetWidth / 2, s.width / 2);
  const x = clamp(r.left + r.width / 2 - s.left, half, s.width - half);
  const above = r.top - s.top;
  tip.style.transform =
    above > tip.offsetHeight + 12
      ? `translate(${x}px, ${above}px) translate(-50%, calc(-100% - 10px))`
      : `translate(${x}px, ${r.bottom - s.top}px) translate(-50%, 10px)`;
}
function showTip(el) {
  if (tipFor && tipFor !== el) tipFor.removeAttribute("data-on");
  tipFor = el;
  el.setAttribute("data-on", "");
  tip.setAttribute("data-on", "");
  renderTip();
}
function hideTip(el) {
  if (!tipFor || (el && el !== tipFor)) return;
  tipFor.removeAttribute("data-on");
  tipFor = null;
  tip.removeAttribute("data-on");
}

// Keep labels, buttons and the tooltip in step with the current settings.
const buttons = Object.fromEntries(
  [...toolbar.querySelectorAll("[data-do]")].map((b) => [b.dataset.do, b]),
);
const swatches = [...toolbar.querySelectorAll("[data-shell]")];
function sync() {
  TOOLS.shell.ref = SHELLS[shell];
  for (const el of hots) {
    const t = TOOLS[el.dataset.tool];
    el.setAttribute(
      "aria-label",
      `${labelOf(t)}. ${t.about()}${t.hint ? ` Activate: ${t.hint()}.` : ""}`,
    );
  }
  buttons.open.textContent = open ? "Assemble" : "Take apart";
  buttons.leds.setAttribute("aria-pressed", String(ledsOn));
  buttons.follow.setAttribute("aria-pressed", String(follow));
  buttons.sound.setAttribute("aria-pressed", String(sound));
  buttons.sound.hidden = !embedded;
  for (const s of swatches) s.setAttribute("aria-pressed", String(s.dataset.shell === shell));
  renderTip();
}

const quad = (y0, y1, x0, x1, z) =>
  pathOf(
    [iso([x0, y0, z], P), iso([x1, y0, z], P), iso([x1, y1, z], P), iso([x0, y1, z], P)],
    true,
  );
const strip = (y0, y1, ends) => {
  if (y1 - y0 < 0.05) return "";
  const { x0, x1, z } = RIBBON;
  const line = (x) => pathOf([iso([x, y0, z], P), iso([x, y1, z], P)]);
  const across = (y) => pathOf([iso([x0, y, z], P), iso([x1, y, z], P)]);
  const caps = (ends[0] ? across(y0) : "") + (ends[1] ? across(y1) : "");
  return `<path class="lp-ribbon" d="${quad(y0, y1, x0, x1, z)}"/><path class="iso-line" data-tone="faint" d="${[24.5, 27, 29.5].map(line).join("")}"/><path class="iso-line" data-tone="hi" d="${line(x0) + line(x1) + caps}"/>`;
};
let ribbonKey = "";
function place() {
  for (const name of STAGGER) {
    const s = springs[name].x;
    const [dx, dy] = axisVector(P, [0, PIECES[name].move * s, 0]);
    const t = s ? `translate(${dx.toFixed(2)} ${dy.toFixed(2)})` : null;
    for (const el of nodes[name]) {
      if (t) el.setAttribute("transform", t);
      else el.removeAttribute("transform");
    }
    if (clips[name]) {
      const inside = BACKS[name] + PIECES[name].move * s < SPLIT;
      const host = nodes[name][1];
      if (inside) host.setAttribute("clip-path", `url(#lp-in-${name})`);
      else host.removeAttribute("clip-path");
      if (t)
        clips[name].setAttribute("transform", `translate(${(-dx).toFixed(2)} ${(-dy).toFixed(2)})`);
      else clips[name].removeAttribute("transform");
    }
  }
  const from = RIBBON.from + PIECES.board.move * springs.board.x;
  const to = RIBBON.to + PIECES.display.move * springs.display.x;
  // Only rebuild the ribbon when it moves, so its flow animation can run.
  const key = `${from.toFixed(2)}|${to.toFixed(2)}`;
  if (key === ribbonKey) return;
  ribbonKey = key;
  const split = Math.min(Math.max(from, SPLIT), to);
  ribbonEl.innerHTML = `<g clip-path="url(#lp-in-ribbon)">${strip(from, split, [true, split >= to])}</g>${strip(split, to, [split <= from, true])}`;
}
function leds(t) {
  const { leds: L } = FACES[face];
  const seen = 1 - smooth(0.02, 0.3, springs.cover.x);
  for (let i = 0; i < 3; i++) {
    if (!ledsOn) {
      emitters[i].style.fill = lenses[i].style.fill = "var(--lp-led-off)";
      emitters[i].style.fillOpacity = "1";
      lenses[i].style.fillOpacity = (0.7 * seen).toFixed(2);
      continue;
    }
    const color = L.mode === "rainbow" ? hsl((t * L.speed + i / 3) % 1) : L.colors[i];
    const level = still.matches ? 1 : ledLevel(L, t, i);
    emitters[i].style.fill = color;
    emitters[i].style.fillOpacity = (0.2 + 0.8 * level).toFixed(2);
    lenses[i].style.fill = color;
    lenses[i].style.fillOpacity = ((0.15 + 0.85 * level) * seen).toFixed(2);
  }
  glassEl.style.opacity = seen.toFixed(3);
  const shut = blinkAt > 0 || (!still.matches && t % 4 > 3.85);
  const sy = shut ? 0.1 : 1;
  const tr = `translate(0 ${-EYE_Z}) scale(1 ${sy}) translate(0 ${EYE_Z})`;
  matrixEl.setAttribute("transform", tr);
  glassEl.setAttribute("transform", tr);
}

function tick(now) {
  const dt = last ? Math.min((now - last) / 1000, 1 / 30) : 1 / 60;
  last = now;
  clock += dt;
  blinkAt = Math.max(0, blinkAt - dt);
  if (touring && !inside) {
    tourClock += dt;
    if (tourClock >= 2.4) {
      tourClock = 0;
      tourStep++;
      if (tourStep % 4 === 0) setOpen(!open);
      else setFace(face + 1, { quiet: true });
    }
  }
  let moving = false;
  for (const name of STAGGER) {
    const s = springs[name];
    if (s.pending && clock >= s.pending.at) {
      s.target = s.pending.value;
      s.pending = null;
    }
    if (still.matches) {
      s.x = s.target;
      s.v = 0;
    } else
      for (let i = 0; i < SPRING.substeps; i++) {
        const h = dt / SPRING.substeps;
        s.v += ((s.target - s.x) * SPRING.stiffness - s.v * SPRING.damping) * h;
        s.x += s.v * h;
      }
    if (Math.abs(s.target - s.x) < 5e-4 && Math.abs(s.v) < 5e-4) {
      s.x = s.target;
      s.v = 0;
    } else moving = true;
  }
  place();
  leds(clock);
  if (moving) placeTip();
  frame = visible ? requestAnimationFrame(tick) : 0;
}
function run() {
  if (!frame && visible) {
    last = 0;
    frame = requestAnimationFrame(tick);
  }
}
function takeOver() {
  touring = false;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    if (still.matches || inside || stage.contains(document.activeElement)) return takeOver();
    touring = true;
    tourClock = 0;
    run();
  }, 6000);
}

// The eyes follow the cursor in whole matrix pixels, as far as the matrix allows.
function lookAt(x, y) {
  if (x === look[0] && y === look[1]) return;
  look = [x, y];
  drawFace();
}
stage.addEventListener("pointermove", (event) => {
  if (!follow || event.pointerType !== "mouse") return;
  const r = faceHot.getBoundingClientRect();
  const reach = Math.max(r.width, 40) * 1.5;
  lookAt(
    clamp(Math.round(((event.clientX - r.left - r.width / 2) / reach) * 2), -2, 2),
    clamp(Math.round((-(event.clientY - r.top - r.height / 2) / reach) * 2), -2, 2),
  );
});

new IntersectionObserver(
  (entries) => {
    visible = entries[entries.length - 1].isIntersecting;
    if (visible) run();
  },
  { rootMargin: "120px 0px" },
).observe(stage);
stage.addEventListener("pointerenter", () => {
  inside = true;
  takeOver();
});
stage.addEventListener("pointerleave", () => {
  inside = false;
  lookAt(0, 0);
  takeOver();
});
stage.addEventListener("click", () => {
  takeOver();
  toggleOpen();
  stage.focus({ preventScroll: true });
});
stage.addEventListener("keydown", (event) => {
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  const key = event.key;
  let handled = true;
  if ((key === " " || key === "Enter") && event.target === stage) toggleOpen();
  else if (key === "ArrowRight" || key === "ArrowDown") nextFace(1);
  else if (key === "ArrowLeft" || key === "ArrowUp") nextFace(-1);
  else if (/^[1-9]$/.test(key)) {
    setFace(Number(key) - 1);
    faceSound();
  } else if (key === "Escape") hideTip();
  else handled = false;
  if (handled) {
    event.preventDefault();
    takeOver();
  }
});

function use(el) {
  takeOver();
  TOOLS[el.dataset.tool].act?.();
  showTip(el);
  if (!finePointer.matches) {
    clearTimeout(tipTimer);
    tipTimer = setTimeout(() => hideTip(el), 2600);
  }
}
for (const el of hots) {
  el.addEventListener("pointerenter", () => finePointer.matches && showTip(el));
  el.addEventListener("pointerleave", () => hideTip(el));
  el.addEventListener("focus", () => {
    // Parts inside the shell come out when the keyboard reaches them.
    const piece = el.closest("[data-piece]")?.dataset.piece;
    if (!open && (piece === "board" || piece === "display")) setOpen(true);
    showTip(el);
  });
  el.addEventListener("blur", () => hideTip(el));
  el.addEventListener("click", (event) => {
    event.stopPropagation();
    use(el);
  });
  el.addEventListener("keydown", (event) => {
    if (event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    use(el);
  });
}

toolbar.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  takeOver();
  if (button.dataset.shell) return setShell(button.dataset.shell);
  switch (button.dataset.do) {
    case "open":
      return toggleOpen();
    case "prev":
      return nextFace(-1);
    case "next":
      return nextFace(1);
    case "leds":
      return setLeds(!ledsOn);
    case "follow":
      return setFollow(!follow);
    case "sound":
      sound = !sound;
      save("lilpix:sound", sound);
      if (sound) cue("on");
      return sync();
  }
});

addEventListener("storage", (event) => {
  if (event.key === null || event.key.startsWith("lilpix:")) {
    ledsOn = load("lilpix:leds", ledsOn, isBool);
    follow = load("lilpix:follow", follow, isBool);
    sound = load("lilpix:sound", sound, isBool);
    shell = load("lilpix:shell", shell, isShell);
    sync();
    run();
  }
});

drawFace();
place();
leds(0);
say();
sync();
